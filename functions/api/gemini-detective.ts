import { CANONICAL_ITEM_CATEGORIES } from '../../shared/categories';
import { DEFAULT_GEMINI_MODEL } from '../../shared/geminiAnalyzer';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  callGeminiJsonGenerateContent,
  getClientRateKey,
  jsonResponse,
  MAX_IMAGE_BASE64_CHARS,
  MAX_IMAGE_REQUEST_BYTES,
  normalizeCanonicalCategory,
  readBoundedJsonBody,
  SlidingWindowRateLimiter,
} from './_shared';
import type { PagesFunctionEnv } from './analyze-report';

const detectiveRateLimiter = new SlidingWindowRateLimiter(60_000, 12);

interface PublicCandidateSummary {
  id: string;
  report_type: 'lost' | 'found';
  case_id: string;
  item_name: string;
  category: string;
  description: string;
  colour: string;
  location_summary: string;
  event_date: string;
}

async function fetchPublicLiveCandidates(params: {
  supabaseUrl: string;
  supabaseKey: string;
  oppositeType: 'lost' | 'found';
  category?: string;
  fetchImpl: typeof fetch;
}): Promise<PublicCandidateSummary[]> {
  const { supabaseUrl, supabaseKey, oppositeType, category, fetchImpl } = params;
  if (!supabaseUrl || !supabaseKey) return [];

  try {
    const res = await fetchImpl(
      `${supabaseUrl}/rest/v1/rpc/search_public_reports`,
      {
        method: 'POST',
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          p_report_type: oppositeType,
          p_category:
            category &&
            CANONICAL_ITEM_CATEGORIES.includes(
              category as (typeof CANONICAL_ITEM_CATEGORIES)[number]
            )
              ? category
              : 'all',
          p_status: 'all',
          p_sort: 'newest',
          p_page: 1,
          p_page_size: 8,
        }),
      }
    );

    if (!res.ok) return [];
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(rows)) return [];

    return rows.map((r) => ({
      id: String(r.id || ''),
      report_type: r.report_type === 'found' ? 'found' : 'lost',
      case_id: String(r.case_id || ''),
      item_name: String(r.item_name || ''),
      category: String(r.category || ''),
      description: String(r.description || '').slice(0, 220),
      colour: String(r.colour || ''),
      location_summary: String(r.location_summary || ''),
      event_date: String(r.event_date || ''),
    }));
  } catch {
    return [];
  }
}

export async function handleGeminiDetectiveRequest(params: {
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
  if (!geminiApiKey) {
    return jsonResponse(
      {
        error:
          'Google Gemini Recovery Detective is not configured on the server. Set GEMINI_API_KEY in Cloudflare Worker Runtime Variables & Secrets (or .dev.vars locally).',
      },
      503
    );
  }

  const clientKey = getClientRateKey(request);
  if (!detectiveRateLimiter.check(clientKey)) {
    return jsonResponse(
      { error: 'Rate limit exceeded. Please wait a minute before scanning again.' },
      429,
      { 'Retry-After': '60' }
    );
  }

  const bodyResult = await readBoundedJsonBody<{
    report_type?: unknown;
    item_name?: unknown;
    category?: unknown;
    location?: unknown;
    description?: unknown;
    image_base64?: unknown;
    image_mime_type?: unknown;
  }>(request, MAX_IMAGE_REQUEST_BYTES);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const body = bodyResult.body;
  const reportType = body.report_type === 'found' ? 'found' : 'lost';
  const itemName = typeof body.item_name === 'string' ? body.item_name.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const location = typeof body.location === 'string' ? body.location.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const imageBase64 = typeof body.image_base64 === 'string' ? body.image_base64.trim() : '';
  const imageMime =
    typeof body.image_mime_type === 'string' ? body.image_mime_type.trim() : '';

  if (!description && !itemName && !imageBase64) {
    return jsonResponse(
      { error: 'Provide an item description, name, or photograph for Gemini analysis.' },
      400
    );
  }

  if (
    imageBase64 &&
    (imageBase64.length > MAX_IMAGE_BASE64_CHARS ||
      !ALLOWED_IMAGE_MIME_TYPES.has(imageMime))
  ) {
    return jsonResponse(
      { error: 'Image must be a valid JPEG, PNG, or WEBP under 6 MB.' },
      400
    );
  }

  const supabaseUrl = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const supabaseKey = (
    env.SUPABASE_PUBLISHABLE_KEY ||
    env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();

  const oppositeType = reportType === 'lost' ? 'found' : 'lost';
  const liveCandidates = await fetchPublicLiveCandidates({
    supabaseUrl,
    supabaseKey,
    oppositeType,
    category,
    fetchImpl,
  });

  const prompt = [
    `You are the Google Gemini Live Recovery Detective for a Lost & Found community platform.`,
    `A visitor is looking for matches for a ${reportType} item (compare against active ${oppositeType} community listings).`,
    `User input: item="${itemName || 'Unspecified'}", category="${category || 'Any'}", location="${location || 'Unspecified'}", description="${description || 'See attached photo'}".`,
    `Allowed categories: ${CANONICAL_ITEM_CATEGORIES.join(', ')}.`,
    liveCandidates.length > 0
      ? `Active live ${oppositeType} listings in Supabase:\n${JSON.stringify(liveCandidates)}`
      : `There are currently 0 live ${oppositeType} listings in Supabase to compare against.`,
    'Return ONLY a JSON object with:',
    '- identification: { item_name, category (one of allowed categories), brand (string or null), colour, summary, key_attributes (string[]), google_search_query (short query to look up product model) }',
    '- live_matches: array of matching candidates from the provided live listings only (empty array if none or if live listings array is empty), each with { id, case_id, report_type, item_name, match_score (integer 0..100), reason, verification_tip }',
    '- recovery_steps: 3 concise practical next steps tailored to this item and location',
  ].join('\n');

  const parts: Array<Record<string, unknown>> = [{ text: prompt }];
  if (imageBase64) {
    parts.push({
      inlineData: {
        mimeType: imageMime,
        data: imageBase64,
      },
    });
  }

  const geminiResult = await callGeminiJsonGenerateContent({
    apiKey: geminiApiKey,
    model: geminiModel,
    parts,
    timeoutMs: 18_000,
    fetchImpl,
    label: 'Google Gemini Recovery Detective',
  });

  if (!geminiResult.ok) {
    return geminiResult.response;
  }

  const data = geminiResult.data;
  const rawIdent =
    data.identification && typeof data.identification === 'object'
      ? (data.identification as Record<string, unknown>)
      : {};

  const normalizedCategory = normalizeCanonicalCategory(rawIdent.category);

  const validCandidateIds = new Set(liveCandidates.map((c) => c.id));
  const rawMatches = Array.isArray(data.live_matches) ? data.live_matches : [];
  const matches = rawMatches
    .filter(
      (m): m is Record<string, unknown> =>
        Boolean(m && typeof m === 'object' && validCandidateIds.has(String((m as Record<string, unknown>).id || '')))
    )
    .map((m) => {
      const candidate = liveCandidates.find((c) => c.id === String(m.id))!;
      return {
        id: candidate.id,
        case_id: candidate.case_id,
        report_type: candidate.report_type,
        item_name: candidate.item_name,
        location_summary: candidate.location_summary,
        event_date: candidate.event_date,
        match_score: Math.max(0, Math.min(100, Math.round(Number(m.match_score) || 50))),
        reason: String(m.reason || '').slice(0, 220),
        verification_tip: String(m.verification_tip || '').slice(0, 180),
      };
    })
    .sort((a, b) => b.match_score - a.match_score)
    .slice(0, 5);

  const recoverySteps = Array.isArray(data.recovery_steps)
    ? data.recovery_steps
        .filter((s): s is string => typeof s === 'string')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4)
    : [];

  return jsonResponse({
    identification: {
      item_name: String(rawIdent.item_name || itemName || 'Unidentified Item').trim().slice(0, 120),
      category: normalizedCategory,
      brand:
        typeof rawIdent.brand === 'string' &&
        rawIdent.brand.trim() &&
        rawIdent.brand.trim().toLowerCase() !== 'null'
          ? rawIdent.brand.trim().slice(0, 80)
          : null,
      colour: String(rawIdent.colour || '').trim().slice(0, 60),
      summary: String(rawIdent.summary || '').trim().slice(0, 400),
      key_attributes: Array.isArray(rawIdent.key_attributes)
        ? rawIdent.key_attributes
            .filter((k): k is string => typeof k === 'string')
            .map((k) => k.trim())
            .filter(Boolean)
            .slice(0, 6)
        : [],
      google_search_query: String(rawIdent.google_search_query || itemName || '').trim().slice(0, 120),
    },
    live_matches: matches,
    evaluated_live_count: liveCandidates.length,
    recovery_steps: recoverySteps,
    model: geminiModel,
  });
}
