import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { handleGeminiDetectiveRequest } from '../../functions/api/gemini-detective';
import { handleSmartDraftRequest } from '../../functions/api/smart-draft';
import { handleSmartSearchRequest } from '../../functions/api/smart-search';
import { handleTranslateUiRequest } from '../../functions/api/translate-ui';
import worker from '../../workers/entry';
import {
  normalizeCanonicalCategory,
  sanitizePromptText,
} from '../../functions/api/_shared';
import { getStatusBadgeVariant } from '../utils/formatters';
import { GoogleTranslateControl } from '../components/layout/GoogleTranslateControl';
import { LanguageProvider, useTranslation } from '../context/LanguageContext';
import {
  buildGoogleCalendarReminderUrl,
  buildGoogleMapsAreaUrl,
  buildGoogleMapsDirectionsUrl,
  buildGoogleTranslateUrl,
  buildGoogleWebSearchUrl,
} from '../utils/googleLinks';

describe('Google Services Integration (Gemini Detective, Smart Draft, Smart Search, Maps, Calendar, Translate & Search)', () => {
  it('builds privacy-safe Google Maps, Calendar, Translate, and Web Search URLs', () => {
    const mapUrl = buildGoogleMapsAreaUrl(37.774929, -122.419416);
    expect(mapUrl).toContain('https://www.google.com/maps/search/?api=1&query=');
    expect(mapUrl).toContain('37.7749');

    const dirUrl = buildGoogleMapsDirectionsUrl(37.774929, -122.419416);
    expect(dirUrl).toContain('https://www.google.com/maps/dir/?api=1&destination=');

    const calUrl = buildGoogleCalendarReminderUrl({
      title: 'Follow-Up: Black Wallet',
      details: 'Check lost and found desk',
      location: 'Central Station',
    });
    expect(calUrl).toContain('https://calendar.google.com/calendar/render');
    expect(calUrl).toContain('action=TEMPLATE');
    expect(calUrl).toContain('Follow-Up%3A+Black+Wallet');

    const translateUrl = buildGoogleTranslateUrl('Blue backpack left on shuttle');
    expect(translateUrl).toContain('https://translate.google.com/');
    expect(translateUrl).toContain('Blue%20backpack');

    const searchUrl = buildGoogleWebSearchUrl('Sony WH-1000XM5 black');
    expect(searchUrl).toBe('https://www.google.com/search?q=Sony%20WH-1000XM5%20black');
  });

  it('parses natural-language discovery queries via Google Gemini smart-search API using header auth', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      search: 'black leather wallet',
                      reportType: 'lost',
                      category: 'Wallets & IDs',
                      location: 'Central Station',
                      dateFrom: '2026-12-09',
                      explanation:
                        'Searching lost Wallets & IDs matching "black leather wallet" near Central Station.',
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const res = await handleSmartSearchRequest({
      request: new Request('https://example.com/api/smart-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: 'black leather wallet lost near central station yesterday',
        }),
      }),
      env: { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-2.5-flash' },
      fetchImpl: mockFetch,
    });

    expect(res.status).toBe(200);
    const [calledUrl, calledInit] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).not.toContain('key=');
    expect((calledInit.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'test-key'
    );

    const data = (await res.json()) as {
      filters: { reportType: string; category: string; location: string };
    };
    expect(data.filters.reportType).toBe('lost');
    expect(data.filters.category).toBe('Wallets & IDs');
    expect(data.filters.location).toBe('Central Station');
  });

  it('validates smart-search inputs (short query 400, oversized payload 413, GET 405)', async () => {
    const getRes = await handleSmartSearchRequest({
      request: new Request('https://example.com/api/smart-search', { method: 'GET' }),
      env: { GEMINI_API_KEY: 'test-key' },
    });
    expect(getRes.status).toBe(405);

    const shortRes = await handleSmartSearchRequest({
      request: new Request('https://example.com/api/smart-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: 'ab' }),
      }),
      env: { GEMINI_API_KEY: 'test-key' },
    });
    expect(shortRes.status).toBe(400);

    const oversizedRes = await handleSmartSearchRequest({
      request: new Request('https://example.com/api/smart-search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': '999999',
        },
        body: JSON.stringify({ query: 'hello' }),
      }),
      env: { GEMINI_API_KEY: 'test-key' },
    });
    expect(oversizedRes.status).toBe(413);
  });

  it('allows public Smart Draft without forced login, rejects invalid Bearer tokens, and validates MIME types', async () => {
    const mockFetch = vi.fn(async (url: string | URL | Request) => {
      const target = String(url);
      if (target.includes('/auth/v1/user')) {
        return new Response(JSON.stringify({ error: 'bad token' }), { status: 401 });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      item_name: 'Navy Canvas Backpack',
                      category: 'Bags & Luggage',
                      brand: 'JanSport',
                      colour: 'Navy Blue',
                      description: 'A navy canvas backpack with front zippered pocket.',
                      traits_or_characteristics: 'White logo patch, silver zipper pulls',
                      confidence: 0.91,
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 }
      );
    });

    // If a Bearer token IS sent, invalid token still gets 401
    const badAuthRes = await handleSmartDraftRequest({
      request: new Request('https://example.com/api/smart-draft', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer invalid-jwt',
        },
        body: JSON.stringify({
          image_base64: 'dGVzdA==',
          image_mime_type: 'image/jpeg',
          report_type: 'lost',
        }),
      }),
      env: {
        GEMINI_API_KEY: 'test-key',
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      },
      fetchImpl: mockFetch as typeof fetch,
    });
    expect(badAuthRes.status).toBe(401);

    // Invalid MIME -> 400
    const badMimeRes = await handleSmartDraftRequest({
      request: new Request('https://example.com/api/smart-draft', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '203.0.113.10',
        },
        body: JSON.stringify({
          image_base64: 'dGVzdA==',
          image_mime_type: 'image/svg+xml',
          report_type: 'lost',
        }),
      }),
      env: { GEMINI_API_KEY: 'test-key' },
      fetchImpl: mockFetch as typeof fetch,
    });
    expect(badMimeRes.status).toBe(400);

    // Public no-login Smart Draft works cleanly via IP rate limit
    const publicRes = await handleSmartDraftRequest({
      request: new Request('https://example.com/api/smart-draft', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '203.0.113.10',
        },
        body: JSON.stringify({
          image_base64: 'dGVzdA==',
          image_mime_type: 'image/jpeg',
          report_type: 'lost',
        }),
      }),
      env: { GEMINI_API_KEY: 'test-key' },
      fetchImpl: mockFetch as typeof fetch,
    });

    expect(publicRes.status).toBe(200);
    const data = (await publicRes.json()) as {
      draft: { item_name: string; category: string; brand: string };
    };
    expect(data.draft.item_name).toBe('Navy Canvas Backpack');
    expect(data.draft.category).toBe('Bags & Luggage');
    expect(data.draft.brand).toBe('JanSport');
  });

  it('runs public Gemini Recovery Detective scans against live Supabase reports without login', async () => {
    const mockFetch = vi.fn(async (url: string | URL | Request) => {
      const target = String(url);
      if (target.includes('/rpc/search_public_reports')) {
        return new Response(
          JSON.stringify([
            {
              id: 'found-1',
              report_type: 'found',
              case_id: 'LF-F-2026-00001',
              item_name: 'Sony WH-1000XM5 Headphones',
              category: 'Electronics',
              description: 'Matte black Sony headphones turned in near library.',
              colour: 'Black',
              location_summary: 'Central Library',
              event_date: '2026-12-09',
            },
          ]),
          { status: 200 }
        );
      }

      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      identification: {
                        item_name: 'Black Over-Ear Headphones',
                        category: 'Electronics',
                        brand: 'Sony',
                        colour: 'Black',
                        summary: 'Matte black wireless noise-cancelling headphones.',
                        key_attributes: ['matte black', 'over-ear'],
                        google_search_query: 'Sony WH-1000XM5 black',
                      },
                      live_matches: [
                        {
                          id: 'found-1',
                          case_id: 'LF-F-2026-00001',
                          report_type: 'found',
                          item_name: 'Sony WH-1000XM5 Headphones',
                          match_score: 92,
                          reason: 'Exact colour, category, and library location alignment.',
                          verification_tip: 'Confirm serial sticker inside earcup.',
                        },
                      ],
                      recovery_steps: [
                        'Open the matched listing and verify ownership details.',
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 }
      );
    });

    const res = await handleGeminiDetectiveRequest({
      request: new Request('https://example.com/api/gemini-detective', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '203.0.113.55',
        },
        body: JSON.stringify({
          report_type: 'lost',
          item_name: 'Black Sony headphones',
          location: 'Central Library',
          description: 'Lost my black wireless headphones near the library',
        }),
      }),
      env: {
        GEMINI_API_KEY: 'test-key',
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      },
      fetchImpl: mockFetch as typeof fetch,
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      identification: { item_name: string; category: string };
      live_matches: Array<{ id: string; match_score: number }>;
      evaluated_live_count: number;
    };
    expect(data.identification.category).toBe('Electronics');
    expect(data.evaluated_live_count).toBe(1);
    expect(data.live_matches[0].id).toBe('found-1');
    expect(data.live_matches[0].match_score).toBe(92);
  });

  it('retries transient 503 Gemini responses automatically in AI Detective before succeeding', async () => {
    let geminiCalls = 0;
    const mockFetch = vi.fn(async (url: string | URL | Request) => {
      const target = String(url);
      if (target.includes('/rpc/search_public_reports')) {
        return new Response('[]', { status: 200 });
      }
      geminiCalls++;
      if (geminiCalls === 1) {
        return new Response(JSON.stringify({ error: { message: 'Overloaded' } }), {
          status: 503,
        });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      identification: {
                        item_name: 'Recovered Item After Retry',
                        category: 'Other',
                        brand: null,
                        colour: 'Black',
                        summary: 'Succeeded on retry.',
                        key_attributes: ['matte'],
                        google_search_query: 'item',
                      },
                      live_matches: [],
                      recovery_steps: ['Check desk.'],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 }
      );
    });

    const res = await handleGeminiDetectiveRequest({
      request: new Request('https://example.com/api/gemini-detective', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '203.0.113.77',
        },
        body: JSON.stringify({
          report_type: 'lost',
          description: 'Black tripod left near library',
        }),
      }),
      env: { GEMINI_API_KEY: 'test-key' },
      fetchImpl: mockFetch as typeof fetch,
    });

    expect(geminiCalls).toBe(2);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      identification: { item_name: string };
    };
    expect(body.identification.item_name).toBe('Recovered Item After Retry');
  });

  it('attaches CSP, HSTS, COOP, and nosniff security headers on Worker responses', async () => {
    const assetResponse = await worker.fetch(
      new Request('https://example.com/'),
      {
        ASSETS: {
          fetch: async () => new Response('<html></html>', { status: 200 }),
        },
      }
    );

    expect(assetResponse.status).toBe(200);
    expect(assetResponse.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(assetResponse.headers.get('X-Frame-Options')).toBe('DENY');
    expect(assetResponse.headers.get('Content-Security-Policy')).toContain(
      "frame-ancestors 'none'"
    );
    expect(assetResponse.headers.get('Strict-Transport-Security')).toContain(
      'max-age=31536000'
    );

    const apiResponse = await worker.fetch(
      new Request('https://example.com/api/smart-search', { method: 'GET' }),
      {
        ASSETS: {
          fetch: async () => new Response('not used', { status: 404 }),
        },
      }
    );
    expect(apiResponse.status).toBe(405);
    expect(apiResponse.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(apiResponse.headers.get('Cache-Control')).toBe('no-store');
  });

  it('translates website UI phrases via Google Gemini translate-ui API and GoogleTranslateControl', async () => {
    const res = await handleTranslateUiRequest({
      request: new Request('https://example.com/api/translate-ui', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_language: 'hi',
          strings: ['Report Lost Item', 'Browse Items'],
        }),
      }),
      env: { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-2.5-flash' },
      fetchImpl: vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        translations: ['खोया हुआ सामान रिपोर्ट करें', 'आइटम देखें'],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 }
        )
      ),
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      translations: Record<string, string>;
    };
    expect(data.translations['Report Lost Item']).toBe('खोया हुआ सामान रिपोर्ट करें');

    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ translations: { Home: 'Inicio' } }), { status: 200 })
    );

    function Harness() {
      const { t } = useTranslation();
      return (
        <div>
          <GoogleTranslateControl />
          <span>{t('Home')}</span>
        </div>
      );
    }

    render(
      <LanguageProvider>
        <Harness />
      </LanguageProvider>
    );

    expect(screen.getByText('Home')).toBeInTheDocument();
    await user.selectOptions(
      screen.getByLabelText(/Google Multilingual Translate Language/i),
      'es'
    );
    expect(await screen.findByText('Inicio')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Open full page in Google Translate/i })
    ).toHaveAttribute('href', expect.stringContaining('translate.google.com/translate'));

    expect(sanitizePromptText('Hello\n\x00world `test`', 30)).toBe("Hello world 'test'");
    expect(normalizeCanonicalCategory('UnknownTag')).toBe('Other');
    expect(normalizeCanonicalCategory('Electronics')).toBe('Electronics');
    expect(getStatusBadgeVariant('matched_pending_verification')).toBe('violet');
    expect(getStatusBadgeVariant('recovered')).toBe('emerald');

    fetchSpy.mockRestore();
  });
});
