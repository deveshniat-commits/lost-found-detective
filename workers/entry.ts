import {
  handleAnalyzeReportRequest,
  type PagesFunctionEnv,
} from '../functions/api/analyze-report';
import { handleMatchReportRequest } from '../functions/api/match-report';

interface WorkerEnv extends PagesFunctionEnv {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
}

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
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
    } else {
      response = await env.ASSETS.fetch(request);
    }

    return withSecurityHeaders(response);
  },
};
