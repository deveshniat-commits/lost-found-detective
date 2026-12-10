import { analyzeItemWithGemini } from '../../shared/geminiAnalyzer';
import {
  authenticateReportApiRequest,
  jsonResponse,
  SlidingWindowRateLimiter,
} from './_shared';
import { runMatchingOrchestration } from './match-report';

export interface PagesFunctionEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}

const analyzeRateLimiter = new SlidingWindowRateLimiter(60_000, 10);

export function resetRateLimiterForTests() {
  analyzeRateLimiter.reset();
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export async function handleAnalyzeReportRequest(params: {
  request: Request;
  env: PagesFunctionEnv;
  fetchImpl?: typeof fetch;
}): Promise<Response> {
  const { request, env, fetchImpl = fetch } = params;

  const auth = await authenticateReportApiRequest({
    request,
    env,
    rateLimiter: analyzeRateLimiter,
    rateLimitMessage:
      'Rate limit exceeded. Please wait before requesting another analysis.',
    missingConfigMessage:
      'Server AI analyzer is missing required environment configuration (GEMINI_API_KEY or Supabase config).',
    fetchImpl,
  });

  if (!auth.ok) {
    return auth.response;
  }

  const {
    geminiApiKey,
    geminiModel,
    supabaseUrl,
    supabaseKey,
    bearerToken,
    userId,
    reportId,
    reportType,
    forceRetry,
  } = auth.ctx;

  const supabaseHeaders = {
    apikey: supabaseKey,
    Authorization: `Bearer ${bearerToken}`,
    'Content-Type': 'application/json',
  };

  // 2. Fetch report with caller's JWT (RLS enforces ownership)
  const reportTable = reportType === 'lost' ? 'lost_reports' : 'found_reports';
  const reportRes = await fetchImpl(
    `${supabaseUrl}/rest/v1/${reportTable}?id=eq.${encodeURIComponent(reportId)}&select=id,user_id,item_name,category,brand,colour,description,main_image_path,${
      reportType === 'lost' ? 'distinguishing_features' : 'visible_characteristics'
    }`,
    { headers: supabaseHeaders }
  );

  if (!reportRes.ok) {
    return jsonResponse(
      { error: 'Unable to load report from Supabase.' },
      reportRes.status === 404 ? 404 : 502
    );
  }

  const reportRows = (await reportRes.json()) as Array<Record<string, unknown>>;
  if (reportRows.length === 0) {
    return jsonResponse(
      { error: 'Forbidden or not found: you do not own this report.' },
      404
    );
  }

  const report = reportRows[0];
  if (String(report.user_id) !== userId) {
    return jsonResponse({ error: 'Forbidden: report ownership mismatch.' }, 403);
  }

  const mainImagePath = String(report.main_image_path || '');
  if (!mainImagePath || !mainImagePath.startsWith(`${userId}/`)) {
    return jsonResponse(
      { error: 'Invalid or unauthorized report image reference.' },
      403
    );
  }

  // 3. Check existing AI analysis row to prevent duplicate processing
  const existingRes = await fetchImpl(
    `${supabaseUrl}/rest/v1/report_ai_analyses?report_type=eq.${reportType}&report_id=eq.${encodeURIComponent(reportId)}&select=*`,
    { headers: supabaseHeaders }
  );

  let existingAnalysis: Record<string, unknown> | null = null;
  if (existingRes.ok) {
    const existingRows = (await existingRes.json()) as Array<Record<string, unknown>>;
    existingAnalysis = existingRows[0] || null;
  }

  if (existingAnalysis) {
    const currentStatus = String(existingAnalysis.analysis_status);
    if (currentStatus === 'completed' && !forceRetry) {
      return jsonResponse({ analysis: existingAnalysis, deduplicated: true }, 200);
    }

    if (currentStatus === 'processing') {
      const updatedMs = new Date(String(existingAnalysis.updated_at || '')).getTime();
      if (!Number.isNaN(updatedMs) && Date.now() - updatedMs < 60_000) {
        return jsonResponse(
          { error: 'AI analysis is already in progress for this report.' },
          409
        );
      }
    }
  }

  const nextAttempt = Number(existingAnalysis?.attempt_count || 0) + 1;

  // Helper to upsert analysis status in Supabase
  const saveAnalysisRecord = async (payload: Record<string, unknown>) => {
    const upsertRes = await fetchImpl(
      `${supabaseUrl}/rest/v1/report_ai_analyses?on_conflict=report_type,report_id`,
      {
        method: 'POST',
        headers: {
          ...supabaseHeaders,
          Prefer: 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify({
          report_id: reportId,
          report_type: reportType,
          model_identifier: geminiModel,
          ...payload,
        }),
      }
    );

    if (!upsertRes.ok) {
      const txt = await upsertRes.text().catch(() => '');
      throw new Error(`Failed to persist AI analysis (${upsertRes.status}): ${txt.slice(0, 160)}`);
    }

    const savedRows = (await upsertRes.json()) as Array<Record<string, unknown>>;
    return savedRows[0];
  };

  try {
    await saveAnalysisRecord({
      analysis_status: 'processing',
      attempt_count: nextAttempt,
      last_error: null,
    });
  } catch (dbErr) {
    return jsonResponse(
      {
        error:
          dbErr instanceof Error
            ? dbErr.message
            : 'Database is not ready for AI analysis.',
      },
      503
    );
  }

  // 4. Fetch image bytes securely from private Supabase Storage using caller's JWT
  const encodedPath = mainImagePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const imageRes = await fetchImpl(
    `${supabaseUrl}/storage/v1/object/authenticated/report-images/${encodedPath}`,
    {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${bearerToken}`,
      },
    }
  );

  if (!imageRes.ok) {
    const msg = 'Unable to retrieve uploaded report image from private storage.';
    await saveAnalysisRecord({
      analysis_status: 'failed',
      attempt_count: nextAttempt,
      last_error: msg,
    }).catch(() => {});
    return jsonResponse({ error: msg }, 502);
  }

  const contentTypeHeader = (imageRes.headers.get('Content-Type') || 'image/jpeg')
    .split(';')[0]
    .trim()
    .toLowerCase();

  const imageMime: 'image/jpeg' | 'image/png' | 'image/webp' | null =
    contentTypeHeader === 'image/jpeg' || contentTypeHeader === 'image/jpg'
      ? 'image/jpeg'
      : contentTypeHeader === 'image/png'
      ? 'image/png'
      : contentTypeHeader === 'image/webp'
      ? 'image/webp'
      : null;

  if (!imageMime) {
    const msg = `Unsupported image format "${contentTypeHeader}".`;
    await saveAnalysisRecord({
      analysis_status: 'failed',
      attempt_count: nextAttempt,
      last_error: msg,
    }).catch(() => {});
    return jsonResponse({ error: msg }, 400);
  }

  const imageBuffer = await imageRes.arrayBuffer();
  if (imageBuffer.byteLength === 0 || imageBuffer.byteLength > 10 * 1024 * 1024) {
    const msg = 'Report image is empty or exceeds the 10 MB limit.';
    await saveAnalysisRecord({
      analysis_status: 'failed',
      attempt_count: nextAttempt,
      last_error: msg,
    }).catch(() => {});
    return jsonResponse({ error: msg }, 400);
  }

  // 5. Call Google Gemini Vision API server-side (zero PII sent)
  try {
    const structured = await analyzeItemWithGemini({
      apiKey: geminiApiKey,
      model: geminiModel,
      fetchImpl,
      input: {
        item_name: String(report.item_name || ''),
        category: String(report.category || ''),
        brand: typeof report.brand === 'string' ? report.brand : null,
        colour: String(report.colour || ''),
        description: String(report.description || ''),
        traits_or_characteristics: String(
          reportType === 'lost'
            ? report.distinguishing_features || ''
            : report.visible_characteristics || ''
        ),
        image_base64: arrayBufferToBase64(imageBuffer),
        image_mime_type: imageMime,
      },
    });

    const saved = await saveAnalysisRecord({
      analysis_status: 'completed',
      structured_analysis: structured,
      confidence: structured.confidence,
      attempt_count: nextAttempt,
      last_error: null,
    });

    // Automatically trigger Phase 6 agentic matching workflow on successful AI analysis
    let matchingWarning: string | undefined;
    const matchOutcome = await runMatchingOrchestration({
      supabaseUrl,
      supabaseKey,
      bearerToken,
      userId,
      reportType,
      reportId,
      geminiApiKey,
      geminiModel,
      fetchImpl,
    }).catch((err) => {
      matchingWarning =
        err instanceof Error && err.message
          ? `Matching orchestration deferred: ${err.message}`
          : 'Matching orchestration encountered a transient error and will retry on next run.';
      return {
        matches: [],
        evaluatedCount: 0,
        shortlistedCount: 0,
      };
    });

    return jsonResponse(
      {
        analysis: saved,
        deduplicated: false,
        matches_found: matchOutcome.matches.length,
        ...(matchingWarning ? { matching_warning: matchingWarning } : {}),
      },
      200
    );
  } catch (geminiErr) {
    const errorMessage =
      geminiErr instanceof Error
        ? geminiErr.message
        : 'Gemini AI analysis failed.';
    const failedRow = await saveAnalysisRecord({
      analysis_status: 'failed',
      attempt_count: nextAttempt,
      last_error: errorMessage,
    }).catch(() => null);

    const status = errorMessage.toLowerCase().includes('rate limit') ? 429 : 502;
    return jsonResponse(
      { error: errorMessage, analysis: failedRow },
      status
    );
  }
}

export const onRequest = async (context: {
  request: Request;
  env: PagesFunctionEnv;
}) => handleAnalyzeReportRequest({ request: context.request, env: context.env });
