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

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/analyze-report') {
      return handleAnalyzeReportRequest({ request, env });
    }

    if (url.pathname === '/api/match-report') {
      return handleMatchReportRequest({ request, env });
    }

    return env.ASSETS.fetch(request);
  },
};
