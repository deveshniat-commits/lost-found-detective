import { DEFAULT_GEMINI_MODEL } from '../../shared/geminiAnalyzer';
import type { PagesFunctionEnv } from './analyze-report';

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

  let body: { report_id?: unknown; report_type?: unknown; force_retry?: unknown };
  try {
    body = (await request.json()) as {
      report_id?: unknown;
      report_type?: unknown;
      force_retry?: unknown;
    };
  } catch {
    return {
      ok: false,
      response: jsonResponse({ error: 'Invalid JSON request body.' }, 400),
    };
  }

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

  if (!rateLimiter.check(authUser.id)) {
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
      bearerToken,
      userId: authUser.id,
      reportId,
      reportType,
      forceRetry,
    },
  };
}
