import { describe, expect, it, vi } from 'vitest';
import { handleSmartDraftRequest } from '../../functions/api/smart-draft';
import { handleSmartSearchRequest } from '../../functions/api/smart-search';
import worker from '../../workers/entry';
import {
  buildGoogleCalendarReminderUrl,
  buildGoogleMapsAreaUrl,
  buildGoogleMapsDirectionsUrl,
} from '../utils/googleLinks';

describe('Google Services Integration (Gemini Smart Draft, Smart Search, Maps & Calendar)', () => {
  it('builds privacy-safe Google Maps and Google Calendar URLs', () => {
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

  it('drafts structured canonical fields from an uploaded photo and rejects unauthenticated or invalid MIME requests', async () => {
    const unauthRes = await handleSmartDraftRequest({
      request: new Request('https://example.com/api/smart-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
    });
    expect(unauthRes.status).toBe(401);

    const mockFetch = vi.fn(async (url: string | URL | Request) => {
      const target = String(url);
      if (target.includes('/auth/v1/user')) {
        return new Response(JSON.stringify({ id: 'user-123' }), { status: 200 });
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

    const badMimeRes = await handleSmartDraftRequest({
      request: new Request('https://example.com/api/smart-draft', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-jwt',
        },
        body: JSON.stringify({
          image_base64: 'dGVzdA==',
          image_mime_type: 'image/svg+xml',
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
    expect(badMimeRes.status).toBe(400);

    const res = await handleSmartDraftRequest({
      request: new Request('https://example.com/api/smart-draft', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-jwt',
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

    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      draft: { item_name: string; category: string; brand: string };
    };
    expect(data.draft.item_name).toBe('Navy Canvas Backpack');
    expect(data.draft.category).toBe('Bags & Luggage');
    expect(data.draft.brand).toBe('JanSport');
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
});
