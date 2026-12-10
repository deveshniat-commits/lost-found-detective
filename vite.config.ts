import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

interface DevApiEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
}

const DEV_API_ROUTES: Record<string, { modulePath: string; exportName: string }> = {
  '/api/analyze-report': {
    modulePath: '/functions/api/analyze-report.ts',
    exportName: 'handleAnalyzeReportRequest',
  },
  '/api/match-report': {
    modulePath: '/functions/api/match-report.ts',
    exportName: 'handleMatchReportRequest',
  },
  '/api/smart-draft': {
    modulePath: '/functions/api/smart-draft.ts',
    exportName: 'handleSmartDraftRequest',
  },
  '/api/smart-search': {
    modulePath: '/functions/api/smart-search.ts',
    exportName: 'handleSmartSearchRequest',
  },
  '/api/gemini-detective': {
    modulePath: '/functions/api/gemini-detective.ts',
    exportName: 'handleGeminiDetectiveRequest',
  },
  '/api/translate-ui': {
    modulePath: '/functions/api/translate-ui.ts',
    exportName: 'handleTranslateUiRequest',
  },
};

function loadDevVars(): DevApiEnv {
  const env: Record<string, string> = {};
  const devVarsPath = path.resolve(process.cwd(), '.dev.vars');
  if (fs.existsSync(devVarsPath)) {
    const content = fs.readFileSync(devVarsPath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx > 0) {
        env[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim();
      }
    }
  }
  return {
    GEMINI_API_KEY: env.GEMINI_API_KEY || process.env.GEMINI_API_KEY,
    GEMINI_MODEL: env.GEMINI_MODEL || process.env.GEMINI_MODEL,
    SUPABASE_URL: env.SUPABASE_URL || process.env.SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY:
      env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY,
  };
}

function readNodeRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function devServerApiPlugin(): Plugin {
  return {
    name: 'lfd-dev-api-functions',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const urlPath = (req.url || '').split('?')[0];
        const route = DEV_API_ROUTES[urlPath];
        if (!route) {
          next();
          return;
        }

        try {
          const method = req.method || 'GET';
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === 'string') headers.set(k, v);
            else if (Array.isArray(v)) headers.set(k, v.join(', '));
          }

          const body =
            method !== 'GET' && method !== 'HEAD'
              ? await readNodeRequestBody(req)
              : undefined;

          const webRequest = new Request(`http://localhost${req.url || urlPath}`, {
            method,
            headers,
            body,
          });

          const mod = await server.ssrLoadModule(route.modulePath);
          const handler = mod[route.exportName] as (ctx: {
            request: Request;
            env: DevApiEnv;
          }) => Promise<Response>;
          const webResponse = await handler({
            request: webRequest,
            env: loadDevVars(),
          });

          res.statusCode = webResponse.status;
          webResponse.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          const text = await webResponse.text();
          res.end(text);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error:
                err instanceof Error
                  ? err.message
                  : 'Local dev API middleware failed.',
            })
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), devServerApiPlugin()],
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/leaflet')) {
            return 'vendor-leaflet';
          }
          if (id.includes('node_modules/@supabase')) {
            return 'vendor-supabase';
          }
          if (id.includes('node_modules/framer-motion')) {
            return 'vendor-motion';
          }
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/react-router')
          ) {
            return 'vendor-react';
          }
          return undefined;
        },
      },
    },
  },
});
