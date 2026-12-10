import { DEFAULT_GEMINI_MODEL, type StructuredItemAnalysis } from '../../shared/geminiAnalyzer';
import {
  comparePairWithGemini,
  computeWeightedMatchScore,
  DEFAULT_MATCH_THRESHOLDS,
  DEFAULT_MATCH_WEIGHTS,
  type MatchAIReasoning,
  type MatchCandidateRecord,
} from '../../shared/matchingEngine';
import type { PagesFunctionEnv } from './analyze-report';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 15;
const matchRateLog = new Map<string, number[]>();

export function resetMatchRateLimiterForTests() {
  matchRateLog.clear();
}

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_WINDOW_MS;
  const recent = (matchRateLog.get(userId) || []).filter((ts) => ts > windowStart);
  if (recent.length >= RATE_MAX) {
    matchRateLog.set(userId, recent);
    return false;
  }
  recent.push(now);
  matchRateLog.set(userId, recent);
  return true;
}

function jsonResponse(body: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export async function runMatchingOrchestration(params: {
  supabaseUrl: string;
  supabaseKey: string;
  bearerToken: string;
  userId: string;
  reportType: 'lost' | 'found';
  reportId: string;
  geminiApiKey: string;
  geminiModel: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  matches: Array<Record<string, unknown>>;
  evaluatedCount: number;
  shortlistedCount: number;
  error?: string;
  status?: number;
}> {
  const {
    supabaseUrl,
    supabaseKey,
    bearerToken,
    userId,
    reportType,
    reportId,
    geminiApiKey,
    geminiModel,
    fetchImpl = fetch,
  } = params;

  const supabaseHeaders = {
    apikey: supabaseKey,
    Authorization: `Bearer ${bearerToken}`,
    'Content-Type': 'application/json',
  };

  // 1. Load source report
  const sourceTable = reportType === 'lost' ? 'lost_reports' : 'found_reports';
  const sourceRes = await fetchImpl(
    `${supabaseUrl}/rest/v1/${sourceTable}?id=eq.${encodeURIComponent(reportId)}&select=*`,
    { headers: supabaseHeaders }
  );
  if (!sourceRes.ok) {
    return {
      matches: [],
      evaluatedCount: 0,
      shortlistedCount: 0,
      error: 'Unable to load source report.',
      status: 502,
    };
  }
  const sourceRows = (await sourceRes.json()) as Array<Record<string, unknown>>;
  if (sourceRows.length === 0 || String(sourceRows[0].user_id) !== userId) {
    return {
      matches: [],
      evaluatedCount: 0,
      shortlistedCount: 0,
      error: 'Forbidden or not found: you do not own this report.',
      status: 404,
    };
  }
  const srcRow = sourceRows[0];

  // 2. Load Phase 5 AI analysis for source report
  const aiRes = await fetchImpl(
    `${supabaseUrl}/rest/v1/report_ai_analyses?report_type=eq.${reportType}&report_id=eq.${encodeURIComponent(reportId)}&select=*`,
    { headers: supabaseHeaders }
  );
  const aiRows = aiRes.ok
    ? ((await aiRes.json()) as Array<Record<string, unknown>>)
    : [];
  const sourceAnalysisRow = aiRows[0];
  if (
    !sourceAnalysisRow ||
    String(sourceAnalysisRow.analysis_status) !== 'completed' ||
    !sourceAnalysisRow.structured_analysis
  ) {
    return {
      matches: [],
      evaluatedCount: 0,
      shortlistedCount: 0,
      error: 'Phase 5 AI analysis must be completed before running matching.',
      status: 409,
    };
  }

  const sourceRecord: MatchCandidateRecord = {
    id: String(srcRow.id),
    report_type: reportType,
    user_id: String(srcRow.user_id),
    case_id: String(srcRow.case_id),
    item_name: String(srcRow.item_name),
    category: String(srcRow.category),
    brand: typeof srcRow.brand === 'string' ? srcRow.brand : null,
    colour: String(srcRow.colour || ''),
    description: String(srcRow.description || ''),
    traits: String(
      reportType === 'lost'
        ? srcRow.distinguishing_features || ''
        : srcRow.visible_characteristics || ''
    ),
    location_label: String(
      reportType === 'lost'
        ? srcRow.last_seen_location || ''
        : srcRow.found_location || ''
    ),
    latitude:
      srcRow.latitude !== null && srcRow.latitude !== undefined
        ? Number(srcRow.latitude)
        : null,
    longitude:
      srcRow.longitude !== null && srcRow.longitude !== undefined
        ? Number(srcRow.longitude)
        : null,
    event_date: String(
      reportType === 'lost' ? srcRow.date_lost || '' : srcRow.date_found || ''
    ),
    approximate_time: String(srcRow.approximate_time || ''),
    analysis: sourceAnalysisRow.structured_analysis as StructuredItemAnalysis,
  };

  // 3. Fetch eligible opposite-type reports via Postgres RPC (excludes same owner, inactive, recovered, rejected)
  const candRes = await fetchImpl(
    `${supabaseUrl}/rest/v1/rpc/get_eligible_matching_candidates`,
    {
      method: 'POST',
      headers: supabaseHeaders,
      body: JSON.stringify({
        p_source_type: reportType,
        p_source_id: reportId,
        p_limit: 40,
      }),
    }
  );

  if (!candRes.ok) {
    const errText = await candRes.text().catch(() => '');
    return {
      matches: [],
      evaluatedCount: 0,
      shortlistedCount: 0,
      error: `Failed to retrieve eligible matching candidates: ${errText.slice(0, 140)}`,
      status: 502,
    };
  }

  const rawCandidates = (await candRes.json()) as Array<Record<string, unknown>>;
  if (rawCandidates.length === 0) {
    return { matches: [], evaluatedCount: 0, shortlistedCount: 0 };
  }

  const candidates: MatchCandidateRecord[] = rawCandidates
    .filter((row) => String(row.candidate_user_id) !== userId)
    .map((row) => ({
      id: String(row.candidate_id),
      report_type: (row.candidate_type === 'lost' ? 'lost' : 'found') as
        | 'lost'
        | 'found',
      user_id: String(row.candidate_user_id),
      case_id: String(row.case_id),
      item_name: String(row.item_name),
      category: String(row.category),
      brand: typeof row.brand === 'string' ? row.brand : null,
      colour: String(row.colour || ''),
      description: String(row.description || ''),
      traits: String(row.traits || ''),
      location_label: String(row.location_label || ''),
      latitude:
        row.approx_latitude !== null && row.approx_latitude !== undefined
          ? Number(row.approx_latitude)
          : null,
      longitude:
        row.approx_longitude !== null && row.approx_longitude !== undefined
          ? Number(row.approx_longitude)
          : null,
      event_date: String(row.event_date || ''),
      approximate_time: String(row.approximate_time || ''),
      analysis: (row.structured_analysis as StructuredItemAnalysis | null) ?? null,
    }));

  // 4. Deterministic prefilter so unrelated records are excluded before Gemini comparison
  const preScored = candidates
    .map((candidate) => {
      const lost = reportType === 'lost' ? sourceRecord : candidate;
      const found = reportType === 'found' ? sourceRecord : candidate;
      const baseline = computeWeightedMatchScore({
        lostReport: lost,
        foundReport: found,
        weights: DEFAULT_MATCH_WEIGHTS,
        thresholds: DEFAULT_MATCH_THRESHOLDS,
      });
      const sameCategory =
        lost.category.trim().toLowerCase() === found.category.trim().toLowerCase();
      return { candidate, baselineScore: baseline.totalScore, sameCategory };
    })
    .filter((item) => item.sameCategory || item.baselineScore >= 0.25)
    .sort((a, b) => b.baselineScore - a.baselineScore)
    .slice(0, 5);

  if (preScored.length === 0) {
    return {
      matches: [],
      evaluatedCount: candidates.length,
      shortlistedCount: 0,
    };
  }

  // 5. Gemini structured comparison + deterministic final weighted scoring
  const candidatesToSave: Array<Record<string, unknown>> = [];

  for (const { candidate } of preScored) {
    const lost = reportType === 'lost' ? sourceRecord : candidate;
    const found = reportType === 'found' ? sourceRecord : candidate;

    let reasoning: MatchAIReasoning;
    try {
      reasoning = await comparePairWithGemini({
        apiKey: geminiApiKey,
        model: geminiModel,
        lostReport: lost,
        foundReport: found,
        fetchImpl,
      });
    } catch {
      reasoning = {
        visual_attribute_alignment: null,
        summary:
          'Deterministic score computed; Gemini pair reasoning was temporarily unavailable.',
        matching_evidence: [],
        discrepancies: [],
        missing_or_unknown: ['AI reasoning temporarily unavailable'],
        suggested_verification_questions: [],
      };
    }

    const finalResult = computeWeightedMatchScore({
      lostReport: lost,
      foundReport: found,
      geminiVisualAlignment: reasoning.visual_attribute_alignment,
      weights: DEFAULT_MATCH_WEIGHTS,
      thresholds: DEFAULT_MATCH_THRESHOLDS,
    });

    if (!finalResult.confidenceTier) {
      continue;
    }

    candidatesToSave.push({
      candidate_id: candidate.id,
      total_score: finalResult.totalScore,
      confidence_tier: finalResult.confidenceTier,
      score_breakdown: finalResult.breakdown,
      ai_reasoning: reasoning,
    });
  }

  if (candidatesToSave.length === 0) {
    return {
      matches: [],
      evaluatedCount: candidates.length,
      shortlistedCount: preScored.length,
    };
  }

  // 6. Save idempotent match records via RPC
  const saveRes = await fetchImpl(
    `${supabaseUrl}/rest/v1/rpc/save_report_match_candidates`,
    {
      method: 'POST',
      headers: supabaseHeaders,
      body: JSON.stringify({
        p_source_type: reportType,
        p_source_id: reportId,
        p_model_identifier: geminiModel,
        p_candidates: candidatesToSave,
      }),
    }
  );

  if (!saveRes.ok) {
    const errText = await saveRes.text().catch(() => '');
    return {
      matches: [],
      evaluatedCount: candidates.length,
      shortlistedCount: preScored.length,
      error: `Failed to store match records: ${errText.slice(0, 140)}`,
      status: 502,
    };
  }

  const savedMatches = (await saveRes.json()) as Array<Record<string, unknown>>;
  return {
    matches: savedMatches,
    evaluatedCount: candidates.length,
    shortlistedCount: preScored.length,
  };
}

export async function handleMatchReportRequest(params: {
  request: Request;
  env: PagesFunctionEnv;
  fetchImpl?: typeof fetch;
}): Promise<Response> {
  const { request, env, fetchImpl = fetch } = params;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use POST.' }, 405);
  }

  const geminiApiKey = env.GEMINI_API_KEY?.trim() || '';
  const geminiModel = env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const supabaseUrl = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const supabaseKey = (
    env.SUPABASE_PUBLISHABLE_KEY ||
    env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();

  if (!geminiApiKey || !supabaseUrl || !supabaseKey) {
    return jsonResponse(
      { error: 'Server matching endpoint is missing required configuration.' },
      503
    );
  }

  const authHeader = request.headers.get('Authorization') || '';
  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  if (!bearerToken) {
    return jsonResponse({ error: 'Unauthorized: missing Bearer token.' }, 401);
  }

  let body: { report_id?: unknown; report_type?: unknown };
  try {
    body = (await request.json()) as {
      report_id?: unknown;
      report_type?: unknown;
    };
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const reportId = typeof body.report_id === 'string' ? body.report_id.trim() : '';
  const reportType =
    body.report_type === 'lost' || body.report_type === 'found'
      ? body.report_type
      : null;

  if (!UUID_REGEX.test(reportId) || !reportType) {
    return jsonResponse(
      {
        error:
          'Invalid request: valid UUID "report_id" and "report_type" ("lost" | "found") are required.',
      },
      400
    );
  }

  const userRes = await fetchImpl(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${bearerToken}`,
    },
  });

  if (!userRes.ok) {
    return jsonResponse({ error: 'Unauthorized: invalid or expired session.' }, 401);
  }

  const authUser = (await userRes.json()) as { id?: string };
  if (!authUser.id) {
    return jsonResponse({ error: 'Unauthorized: user identity missing.' }, 401);
  }

  if (!checkRateLimit(authUser.id)) {
    return jsonResponse(
      { error: 'Rate limit exceeded. Please wait before running matching again.' },
      429,
      { 'Retry-After': '60' }
    );
  }

  const outcome = await runMatchingOrchestration({
    supabaseUrl,
    supabaseKey,
    bearerToken,
    userId: authUser.id,
    reportType,
    reportId,
    geminiApiKey,
    geminiModel,
    fetchImpl,
  });

  if (outcome.error) {
    return jsonResponse({ error: outcome.error }, outcome.status || 502);
  }

  return jsonResponse(
    {
      matches: outcome.matches,
      evaluated_count: outcome.evaluatedCount,
      shortlisted_count: outcome.shortlistedCount,
    },
    200
  );
}

export const onRequest = async (context: {
  request: Request;
  env: PagesFunctionEnv;
}) => handleMatchReportRequest({ request: context.request, env: context.env });
