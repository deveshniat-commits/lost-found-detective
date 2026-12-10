import {
  CANONICAL_ITEM_CATEGORIES,
  type CanonicalItemCategory,
} from '../../shared/categories';
import { DEFAULT_GEMINI_MODEL } from '../../shared/geminiAnalyzer';
import type { PagesFunctionEnv } from './analyze-report';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
export const MAX_IMAGE_BASE64_CHARS = 8_500_000; // ~6.2 MB raw binary
export const MAX_IMAGE_REQUEST_BYTES = 9_000_000;

export function normalizeCanonicalCategory(raw: unknown): CanonicalItemCategory {
  const value = String(raw || '').trim();
  return CANONICAL_ITEM_CATEGORIES.includes(value as CanonicalItemCategory)
    ? (value as CanonicalItemCategory)
    : 'Other';
}

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Sanitize free-form user text before interpolating into model prompts. */
export function sanitizePromptText(value: unknown, maxLength = 400): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

export class SlidingWindowRateLimiter {
  private readonly log = new Map<string, number[]>();

  constructor(
    private readonly windowMs: number,
    private readonly maxRequests: number
  ) {}

  check(key: string): boolean {
    const now = Date.now();
    const windowStart = now - this.windowMs;

    // Prune stale keys periodically to prevent unbounded memory growth in long-lived isolates
    if (this.log.size > 500) {
      for (const [k, timestamps] of this.log.entries()) {
        if (!timestamps.some((ts) => ts > windowStart)) {
          this.log.delete(k);
        }
      }
    }

    const recent = (this.log.get(key) || []).filter((ts) => ts > windowStart);
    if (recent.length >= this.maxRequests) {
      this.log.set(key, recent);
      return false;
    }
    recent.push(now);
    this.log.set(key, recent);
    return true;
  }

  reset(): void {
    this.log.clear();
  }
}

export interface VerifiedReportRequestContext {
  geminiApiKey: string;
  geminiModel: string;
  supabaseUrl: string;
  supabaseKey: string;
  bearerToken: string;
  userId: string;
  reportId: string;
  reportType: 'lost' | 'found';
  forceRetry: boolean;
}

export const MAX_STANDARD_JSON_BYTES = 16_384;

export function getClientRateKey(request: Request): string {
  return (
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'public-visitor'
  );
}

export async function readBoundedJsonBody<T = Record<string, unknown>>(
  request: Request,
  maxBytes = MAX_STANDARD_JSON_BYTES
): Promise<{ ok: true; body: T } | { ok: false; response: Response }> {
  const contentLengthHeader = request.headers.get('Content-Length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return {
        ok: false,
        response: jsonResponse(
          { error: 'Request payload exceeds maximum allowed size.' },
          413
        ),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: jsonResponse({ error: 'Unable to read request body.' }, 400),
    };
  }

  if (rawText.length > maxBytes) {
    return {
      ok: false,
      response: jsonResponse(
        { error: 'Request payload exceeds maximum allowed size.' },
        413
      ),
    };
  }

  try {
    const parsed = JSON.parse(rawText) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        response: jsonResponse({ error: 'JSON body must be an object.' }, 400),
      };
    }
    return { ok: true, body: parsed as T };
  } catch {
    return {
      ok: false,
      response: jsonResponse({ error: 'Invalid JSON request body.' }, 400),
    };
  }
}

export async function verifySupabaseBearerUser(params: {
  request: Request;
  supabaseUrl: string;
  supabaseKey: string;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: true; bearerToken: string; userId: string } | { ok: false; response: Response }> {
  const { request, supabaseUrl, supabaseKey, fetchImpl = fetch } = params;

  const authHeader = request.headers.get('Authorization') || '';
  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  if (!bearerToken) {
    return {
      ok: false,
      response: jsonResponse(
        { error: 'Unauthorized: missing Bearer token.' },
        401
      ),
    };
  }

  const userRes = await fetchImpl(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${bearerToken}`,
    },
  });

  if (!userRes.ok) {
    return {
      ok: false,
      response: jsonResponse(
        { error: 'Unauthorized: invalid or expired session.' },
        401
      ),
    };
  }

  const authUser = (await userRes.json()) as { id?: string };
  if (!authUser.id) {
    return {
      ok: false,
      response: jsonResponse(
        { error: 'Unauthorized: unable to verify user identity.' },
        401
      ),
    };
  }

  return { ok: true, bearerToken, userId: authUser.id };
}

export function parseGeminiJsonPayload(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return JSON.parse(fenced ? fenced[1].trim() : trimmed);
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function callGeminiJsonGenerateContent(params: {
  apiKey: string;
  model: string;
  parts: Array<Record<string, unknown>>;
  timeoutMs?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  fetchImpl?: typeof fetch;
  label: string;
}): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; response: Response }> {
  const {
    apiKey,
    model,
    parts,
    timeoutMs = 15_000,
    maxRetries = 2,
    retryDelayMs = 450,
    fetchImpl = fetch,
    label,
  } = params;

  const cleanModel = (model || DEFAULT_GEMINI_MODEL).replace(/^models\//, '');
  const modelCandidates = [
    cleanModel,
    cleanModel,
    cleanModel === 'gemini-2.5-flash' ? 'gemini-flash-latest' : 'gemini-2.5-flash',
  ];

  const payloadBody = JSON.stringify({
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
    },
  });

  let lastStatus = 502;
  let lastErrorMessage = `Unable to complete ${label}.`;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const attemptModel = modelCandidates[attempt] || cleanModel;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      attemptModel
    )}:generateContent`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        signal: controller.signal,
        body: payloadBody,
      });

      clearTimeout(timeoutId);

      if (!res.ok) {
        const isTransient = res.status === 429 || res.status >= 500;
        lastStatus = res.status === 429 ? 429 : res.status === 503 ? 503 : 502;
        lastErrorMessage =
          res.status === 503
            ? `${label} is temporarily busy (Google Gemini 503). Please retry in a moment.`
            : res.status === 429
            ? `${label} rate limit reached on Google Gemini (429). Please retry shortly.`
            : `${label} returned ${res.status}.`;

        if (isTransient && attempt < maxRetries) {
          await sleepMs(retryDelayMs * Math.pow(2, attempt));
          continue;
        }

        return {
          ok: false,
          response: jsonResponse({ error: lastErrorMessage }, lastStatus),
        };
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = parseGeminiJsonPayload(rawText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          ok: false,
          response: jsonResponse(
            { error: `${label} returned an invalid response structure.` },
            502
          ),
        };
      }
      return { ok: true, data: parsed as Record<string, unknown> };
    } catch (err) {
      clearTimeout(timeoutId);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      lastStatus = isAbort ? 504 : 502;
      lastErrorMessage = isAbort
        ? `${label} timed out.`
        : `Unable to complete ${label}.`;

      if (attempt < maxRetries) {
        await sleepMs(retryDelayMs * Math.pow(2, attempt));
        continue;
      }
    }
  }

  return {
    ok: false,
    response: jsonResponse({ error: lastErrorMessage }, lastStatus),
  };
}

export async function authenticateReportApiRequest(params: {
  request: Request;
  env: PagesFunctionEnv;
  rateLimiter: SlidingWindowRateLimiter;
  rateLimitMessage: string;
  missingConfigMessage: string;
  fetchImpl?: typeof fetch;
}): Promise<
  | { ok: true; ctx: VerifiedReportRequestContext }
  | { ok: false; response: Response }
> {
  const {
    request,
    env,
    rateLimiter,
    rateLimitMessage,
    missingConfigMessage,
    fetchImpl = fetch,
  } = params;

  if (request.method === 'OPTIONS') {
    return { ok: false, response: new Response(null, { status: 204 }) };
  }

  if (request.method !== 'POST') {
    return {
      ok: false,
      response: jsonResponse({ error: 'Method not allowed. Use POST.' }, 405),
    };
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
    return {
      ok: false,
      response: jsonResponse({ error: missingConfigMessage }, 503),
    };
  }

  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ') || !authHeader.slice(7).trim()) {
    return {
      ok: false,
      response: jsonResponse(
        { error: 'Unauthorized: missing Bearer token.' },
        401
      ),
    };
  }

  const bodyResult = await readBoundedJsonBody<{
    report_id?: unknown;
    report_type?: unknown;
    force_retry?: unknown;
  }>(request);
  if (!bodyResult.ok) {
    return bodyResult;
  }
  const body = bodyResult.body;

  const reportId =
    typeof body.report_id === 'string' ? body.report_id.trim() : '';
  const reportType =
    body.report_type === 'lost' || body.report_type === 'found'
      ? body.report_type
      : null;
  const forceRetry = body.force_retry === true;

  if (!UUID_REGEX.test(reportId) || !reportType) {
    return {
      ok: false,
      response: jsonResponse(
        {
          error:
            'Invalid request: valid UUID "report_id" and "report_type" ("lost" | "found") are required.',
        },
        400
      ),
    };
  }

  const userAuth = await verifySupabaseBearerUser({
    request,
    supabaseUrl,
    supabaseKey,
    fetchImpl,
  });
  if (!userAuth.ok) {
    return userAuth;
  }

  if (!rateLimiter.check(userAuth.userId)) {
    return {
      ok: false,
      response: jsonResponse({ error: rateLimitMessage }, 429, {
        'Retry-After': '60',
      }),
    };
  }

  return {
    ok: true,
    ctx: {
      geminiApiKey,
      geminiModel,
      supabaseUrl,
      supabaseKey,
      bearerToken: userAuth.bearerToken,
      userId: userAuth.userId,
      reportId,
      reportType,
      forceRetry,
    },
  };
}
