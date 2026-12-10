import { DEFAULT_GEMINI_MODEL } from '../../shared/geminiAnalyzer';
import {
  callGeminiJsonGenerateContent,
  getClientRateKey,
  jsonResponse,
  readBoundedJsonBody,
  SlidingWindowRateLimiter,
} from './_shared';
import type { PagesFunctionEnv } from './analyze-report';

const translateRateLimiter = new SlidingWindowRateLimiter(60_000, 20);

export const SUPPORTED_WEBSITE_LANGUAGES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi',
  ta: 'Tamil',
  te: 'Telugu',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  ar: 'Arabic',
  ja: 'Japanese',
  'zh-CN': 'Chinese (Simplified)',
};

export async function handleTranslateUiRequest(params: {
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
      { error: 'Google Gemini translation is not configured on the server.' },
      503
    );
  }

  if (!translateRateLimiter.check(getClientRateKey(request))) {
    return jsonResponse(
      { error: 'Rate limit exceeded. Please wait before translating again.' },
      429,
      { 'Retry-After': '60' }
    );
  }

  const bodyResult = await readBoundedJsonBody<{
    target_language?: unknown;
    strings?: unknown;
  }>(request, 24_576);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const targetLang =
    typeof bodyResult.body.target_language === 'string'
      ? bodyResult.body.target_language.trim()
      : '';
  const langName = SUPPORTED_WEBSITE_LANGUAGES[targetLang];
  if (!langName || targetLang === 'en') {
    return jsonResponse(
      { error: 'Unsupported target language code.' },
      400
    );
  }

  const rawStrings = bodyResult.body.strings;
  if (!Array.isArray(rawStrings) || rawStrings.length === 0 || rawStrings.length > 40) {
    return jsonResponse(
      { error: 'Provide an array of 1 to 40 UI strings to translate.' },
      400
    );
  }

  const cleanStrings = rawStrings
    .filter((s): s is string => typeof s === 'string')
    .map((s) => s.trim().slice(0, 320))
    .filter(Boolean);

  if (cleanStrings.length === 0) {
    return jsonResponse({ error: 'No valid text entries provided.' }, 400);
  }

  const prompt = [
    `Translate each numbered UI phrase for a Lost & Found Detective web application cleanly into ${langName} (${targetLang}).`,
    'Preserve brand names like "Lost & Found Detective" and "Google Gemini". Keep translations concise and natural.',
    'Input array:',
    JSON.stringify(cleanStrings),
    'Return ONLY a JSON object with field "translations": string[] in the exact same order and length as the input array.',
  ].join('\n');

  const geminiResult = await callGeminiJsonGenerateContent({
    apiKey: geminiApiKey,
    model: geminiModel,
    parts: [{ text: prompt }],
    timeoutMs: 12_000,
    fetchImpl,
    label: 'Google Gemini Translation',
  });

  if (!geminiResult.ok) {
    return geminiResult.response;
  }

  const rawList = Array.isArray(geminiResult.data.translations)
    ? geminiResult.data.translations
    : [];

  const translations: Record<string, string> = {};
  cleanStrings.forEach((src, idx) => {
    const candidate = rawList[idx];
    if (typeof candidate === 'string' && candidate.trim()) {
      translations[src] = candidate.trim();
    }
  });

  return jsonResponse({
    target_language: targetLang,
    translations,
    model: geminiModel,
  });
}
