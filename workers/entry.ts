import {
  handleAnalyzeReportRequest,
  type PagesFunctionEnv,
} from '../functions/api/analyze-report';
import { handleMatchReportRequest } from '../functions/api/match-report';
import { handleSmartDraftRequest } from '../functions/api/smart-draft';
import { handleSmartSearchRequest } from '../functions/api/smart-search';
import { handleGeminiDetectiveRequest } from '../functions/api/gemini-detective';
import { handleTranslateUiRequest } from '../functions/api/translate-ui';

interface WorkerEnv extends PagesFunctionEnv {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
}

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https://*.supabase.co https://*.tile.openstreetmap.org",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://nominatim.openstreetmap.org",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Permitted-Cross-Domain-Policies': 'none',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self)',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(key)) {
      headers.set(key, value);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    let response: Response;
    if (url.pathname === '/api/analyze-report') {
      response = await handleAnalyzeReportRequest({ request, env });
    } else if (url.pathname === '/api/match-report') {
      response = await handleMatchReportRequest({ request, env });
    } else if (url.pathname === '/api/smart-draft') {
      response = await handleSmartDraftRequest({ request, env });
    } else if (url.pathname === '/api/smart-search') {
      response = await handleSmartSearchRequest({ request, env });
    } else if (url.pathname === '/api/gemini-detective') {
      response = await handleGeminiDetectiveRequest({ request, env });
    } else if (url.pathname === '/api/translate-ui') {
      response = await handleTranslateUiRequest({ request, env });
    } else {
      response = await env.ASSETS.fetch(request);
    }

    return withSecurityHeaders(response);
  },
};
