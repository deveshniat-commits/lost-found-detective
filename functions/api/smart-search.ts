import { DEFAULT_GEMINI_MODEL } from '../../shared/geminiAnalyzer';
import {
  callGeminiJsonGenerateContent,
  jsonResponse,
  readBoundedJsonBody,
  SlidingWindowRateLimiter,
} from './_shared';
import type { PagesFunctionEnv } from './analyze-report';

const searchRateLimiter = new SlidingWindowRateLimiter(60_000, 20);

const ALLOWED_CATEGORIES = [
  'all',
  'Electronics',
  'Bags & Backpacks',
  'Wallets & IDs',
  'Keys & Access Cards',
  'Jewelry & Watches',
  'Clothing & Accessories',
  'Documents & Books',
  'Bottles & Everyday Gear',
  'Other',
] as const;

export async function handleSmartSearchRequest(params: {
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
      { error: 'Google Gemini search assistant is not configured on the server.' },
      503
    );
  }

  const clientIp =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'anonymous';

  if (!searchRateLimiter.check(clientIp)) {
    return jsonResponse(
      { error: 'Too many AI search requests. Please wait a moment.' },
      429,
      { 'Retry-After': '60' }
    );
  }

  const bodyResult = await readBoundedJsonBody<{ query?: unknown }>(request, 4096);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const query =
    typeof bodyResult.body.query === 'string'
      ? bodyResult.body.query.trim()
      : '';
  if (query.length < 3 || query.length > 300) {
    return jsonResponse(
      { error: 'Please enter a search query between 3 and 300 characters.' },
      400
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const prompt = [
    `Today's date is ${todayIso}.`,
    'Convert this natural-language lost-and-found search query into structured filters.',
    `Query: "${query.replace(/"/g, '\\"')}"`,
    `Allowed categories: ${ALLOWED_CATEGORIES.join(', ')}.`,
    'Return ONLY a JSON object with:',
    '- search: short keyword phrase for item/brand/colour (empty string if none)',
    '- reportType: "all" | "lost" | "found"',
    '- category: one of the allowed categories (default "all")',
    '- location: place/area keyword if mentioned (empty string if none)',
    '- dateFrom: YYYY-MM-DD if a relative/exact date is mentioned (empty string if none)',
    '- explanation: 1 concise sentence explaining what filters were applied',
  ].join('\n');

  const geminiResult = await callGeminiJsonGenerateContent({
    apiKey: geminiApiKey,
    model: geminiModel,
    parts: [{ text: prompt }],
    timeoutMs: 12_000,
    fetchImpl,
    label: 'Google Gemini search',
  });

  if (!geminiResult.ok) {
    return geminiResult.response;
  }

  const parsed = geminiResult.data;
  const rawReportType = String(parsed.reportType || 'all');
  const reportType =
    rawReportType === 'lost' || rawReportType === 'found' ? rawReportType : 'all';

  const rawCategory = String(parsed.category || 'all');
  const category = ALLOWED_CATEGORIES.includes(
    rawCategory as (typeof ALLOWED_CATEGORIES)[number]
  )
    ? rawCategory
    : 'all';

  const dateFromRaw = String(parsed.dateFrom || '').trim();
  const dateFrom = /^\d{4}-\d{2}-\d{2}$/.test(dateFromRaw) ? dateFromRaw : '';

  return jsonResponse({
    filters: {
      search: String(parsed.search || '').trim().slice(0, 120),
      reportType,
      category,
      location: String(parsed.location || '').trim().slice(0, 100),
      dateFrom,
      explanation:
        String(parsed.explanation || '').trim().slice(0, 200) ||
        'Filters extracted by Google Gemini.',
    },
    model: geminiModel,
  });
}
