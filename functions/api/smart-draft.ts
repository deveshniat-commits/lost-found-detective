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
  verifySupabaseBearerUser,
} from './_shared';
import type { PagesFunctionEnv } from './analyze-report';

const draftRateLimiter = new SlidingWindowRateLimiter(60_000, 10);

export async function handleSmartDraftRequest(params: {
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
      { error: 'Google Gemini Smart Fill is not configured on the server.' },
      503
    );
  }

  const supabaseUrl = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const supabaseKey = (
    env.SUPABASE_PUBLISHABLE_KEY ||
    env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();

  // Authenticate by user ID if signed in, or allow public visitors via IP rate limiting (zero login wall)
  let rateKey = `ip:${getClientRateKey(request)}`;
  const authHeader = request.headers.get('Authorization') || '';
  if (authHeader.startsWith('Bearer ') && authHeader.slice(7).trim()) {
    if (!supabaseUrl || !supabaseKey) {
      return jsonResponse(
        { error: 'Supabase verification configuration is missing.' },
        503
      );
    }
    const userAuth = await verifySupabaseBearerUser({
      request,
      supabaseUrl,
      supabaseKey,
      fetchImpl,
    });
    if (!userAuth.ok) {
      return userAuth.response;
    }
    rateKey = `user:${userAuth.userId}`;
  }

  if (!draftRateLimiter.check(rateKey)) {
    return jsonResponse(
      {
        error:
          'Rate limit exceeded. Please wait before using Gemini Smart Fill again.',
      },
      429,
      { 'Retry-After': '60' }
    );
  }

  const bodyResult = await readBoundedJsonBody<{
    image_base64?: unknown;
    image_mime_type?: unknown;
    report_type?: unknown;
  }>(request, MAX_IMAGE_REQUEST_BYTES);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const imageBase64 =
    typeof bodyResult.body.image_base64 === 'string'
      ? bodyResult.body.image_base64.trim()
      : '';
  const mimeType =
    typeof bodyResult.body.image_mime_type === 'string'
      ? bodyResult.body.image_mime_type.trim()
      : '';
  const reportType = bodyResult.body.report_type === 'found' ? 'found' : 'lost';

  if (
    !imageBase64 ||
    imageBase64.length > MAX_IMAGE_BASE64_CHARS ||
    !ALLOWED_IMAGE_MIME_TYPES.has(mimeType)
  ) {
    return jsonResponse(
      { error: 'A valid JPEG, PNG, or WEBP image (under 6 MB) is required.' },
      400
    );
  }

  const prompt = [
    `You are helping a user draft a ${reportType} item report from their photograph.`,
    'Inspect ONLY what is clearly visible in the image. Never invent invisible serial numbers, contents, or obscured logos.',
    `Choose category strictly from: ${CANONICAL_ITEM_CATEGORIES.join(', ')}.`,
    'Return ONLY a JSON object with:',
    '- item_name: concise title (3-6 words)',
    '- category: one of the allowed categories',
    '- brand: visible brand/logo or null if unclear',
    '- colour: primary (and optional secondary) colour',
    '- description: objective 1-2 sentence visual description',
    '- traits_or_characteristics: comma-separated visible distinguishing marks, stickers, wear, or shape',
    '- confidence: number 0..1',
  ].join('\n');

  const geminiResult = await callGeminiJsonGenerateContent({
    apiKey: geminiApiKey,
    model: geminiModel,
    parts: [
      { text: prompt },
      { inlineData: { mimeType, data: imageBase64 } },
    ],
    timeoutMs: 18_000,
    fetchImpl,
    label: 'Google Gemini Smart Fill',
  });

  if (!geminiResult.ok) {
    return geminiResult.response;
  }

  const parsed = geminiResult.data;
  const category = normalizeCanonicalCategory(parsed.category);

  return jsonResponse({
    draft: {
      item_name: String(parsed.item_name || '').trim().slice(0, 120),
      category,
      brand:
        typeof parsed.brand === 'string' &&
        parsed.brand.trim() &&
        parsed.brand.trim().toLowerCase() !== 'null'
          ? parsed.brand.trim().slice(0, 80)
          : '',
      colour: String(parsed.colour || '').trim().slice(0, 60),
      description: String(parsed.description || '').trim().slice(0, 600),
      traits_or_characteristics: String(parsed.traits_or_characteristics || '')
        .trim()
        .slice(0, 300),
      confidence: Math.max(0, Math.min(1, Number(parsed.confidence) || 0.7)),
    },
    model: geminiModel,
  });
}
