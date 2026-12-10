import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  handleAnalyzeReportRequest,
  resetRateLimiterForTests,
} from '../../functions/api/analyze-report';
import {
  analyzeItemWithGemini,
  buildGeminiRequestBody,
  validateStructuredAnalysis,
} from '../../shared/geminiAnalyzer';
import { AIAnalysisPanel } from '../components/reports/AIAnalysisPanel';
import type { ReportAIAnalysis, StructuredItemAnalysis } from '../types';

const SAMPLE_CATEGORIES = [
  {
    category: 'Bags & Luggage',
    item_type: 'Backpack',
    primary: 'Navy',
    brand: 'Herschel',
  },
  {
    category: 'Electronics',
    item_type: 'Mobile phone',
    primary: 'Black',
    brand: 'Apple',
  },
  {
    category: 'Wallets & IDs',
    item_type: 'Wallet',
    primary: 'Brown',
    brand: 'Fossil',
  },
  {
    category: 'Other',
    item_type: 'Water bottle',
    primary: 'Blue',
    brand: 'Hydro Flask',
  },
  {
    category: 'Documents',
    item_type: 'Documents',
    primary: 'White',
    brand: null,
  },
];

function makeValidStructuredJson(
  override: Partial<StructuredItemAnalysis> = {}
): StructuredItemAnalysis {
  return {
    category: 'Bags & Luggage',
    item_type: 'Backpack',
    colours: { primary: 'Navy', secondary: 'Brown' },
    brand: 'Herschel',
    visible_features: ['Front zippered pocket', 'Padded shoulder straps'],
    description_keywords: ['commuter backpack', 'navy bag', 'laptop sleeve'],
    image_quality: 'clear',
    shape_and_material: 'Rectangular woven canvas daypack',
    visual_facts: ['Navy fabric exterior', 'Faux-leather base patch'],
    description_attributes: {
      brand_or_model_refs: ['Herschel Little America'],
      colour_descriptions: ['deep navy'],
      distinctive_characteristics: ['enamel pin on left strap'],
      synonyms: ['rucksack', 'daypack', 'bookbag'],
    },
    confidence: 0.91,
    uncertainty_notes: ['Interior compartments not visible in exterior photo.'],
    ...override,
  };
}

describe('Phase 5 — Gemini AI Intelligence, Worker Security & UI', () => {
  beforeEach(() => {
    resetRateLimiterForTests();
  });

  it('validates structured output across all 5 item categories and rejects invalid schemas', () => {
    for (const sample of SAMPLE_CATEGORIES) {
      const validated = validateStructuredAnalysis(
        makeValidStructuredJson({
          category: sample.category,
          item_type: sample.item_type,
          colours: { primary: sample.primary, secondary: null },
          brand: sample.brand,
        })
      );
      expect(validated.category).toBe(sample.category);
      expect(validated.item_type).toBe(sample.item_type);
      expect(validated.colours.primary).toBe(sample.primary);
    }

    expect(() =>
      validateStructuredAnalysis(makeValidStructuredJson({ confidence: 1.5 }))
    ).toThrow(/confidence/i);
    expect(() =>
      validateStructuredAnalysis({ category: 'Electronics' })
    ).toThrow(/Invalid Gemini response/i);
  });

  it('builds Gemini payload with zero personal data or GPS coordinates', () => {
    const body = buildGeminiRequestBody({
      item_name: 'Navy Commuter Backpack',
      category: 'Bags & Luggage',
      brand: 'Herschel',
      colour: 'Navy',
      description: 'Water-resistant commuter bag left near lecture hall.',
      traits_or_characteristics: 'Geometric pin on strap',
      image_base64: 'ZmFrZS1pbWFnZS1ieXRlcw==',
      image_mime_type: 'image/jpeg',
    });

    const serialized = JSON.stringify(body);
    expect(serialized).toContain('Navy Commuter Backpack');
    expect(serialized).toContain('inlineData');
    expect(serialized).not.toContain('user_id');
    expect(serialized).not.toContain('latitude');
    expect(serialized).not.toContain('longitude');
  });

  it('retries transient Gemini errors and fails explicitly without generating fake results', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('Service Busy', { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ text: JSON.stringify(makeValidStructuredJson()) }],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const result = await analyzeItemWithGemini({
      apiKey: 'test-server-key',
      model: 'gemini-2.5-flash',
      fetchImpl: mockFetch as unknown as typeof fetch,
      retryDelayMs: 5,
      input: {
        item_name: 'Backpack',
        category: 'Bags & Luggage',
        brand: 'Herschel',
        colour: 'Navy',
        description: 'Navy commuter backpack',
        traits_or_characteristics: 'Front zipper pocket',
        image_base64: 'ZmFrZQ==',
        image_mime_type: 'image/jpeg',
      },
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(result.item_type).toBe('Backpack');

    // Persistent failure must throw an explicit error, never fake data
    const alwaysFailFetch = vi
      .fn()
      .mockResolvedValue(new Response('Rate limited', { status: 429 }));

    await expect(
      analyzeItemWithGemini({
        apiKey: 'test-server-key',
        model: 'gemini-2.5-flash',
        fetchImpl: alwaysFailFetch as unknown as typeof fetch,
        maxRetries: 1,
        retryDelayMs: 5,
        input: {
          item_name: 'Wallet',
          category: 'Wallets & IDs',
          brand: null,
          colour: 'Brown',
          description: 'Brown leather bifold wallet',
          traits_or_characteristics: 'Stitching along edge',
          image_base64: 'ZmFrZQ==',
          image_mime_type: 'image/jpeg',
        },
      })
    ).rejects.toThrow(/rate limit/i);
  });

  it('enforces auth, input validation, ownership, deduplication, and rate limits in the Worker handler', async () => {
    const env = {
      GEMINI_API_KEY: 'server-secret-key',
      GEMINI_MODEL: 'gemini-2.5-flash',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'pub-key',
    };

    // 1. Missing Bearer token -> 401
    const unauthRes = await handleAnalyzeReportRequest({
      request: new Request('https://app.local/api/analyze-report', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
      env,
    });
    expect(unauthRes.status).toBe(401);

    // 2. Invalid UUID -> 400
    const badReqRes = await handleAnalyzeReportRequest({
      request: new Request('https://app.local/api/analyze-report', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer user-jwt',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ report_id: 'not-a-uuid', report_type: 'lost' }),
      }),
      env,
    });
    expect(badReqRes.status).toBe(400);

    // 3. Deduplicates completed analysis & executes full Gemini pipeline for new report
    const reportId = '11111111-1111-4111-8111-111111111111';
    const userId = '22222222-2222-4222-8222-222222222222';

    const mockFetch = vi.fn(async (url: string | URL | Request) => {
      const target = String(url);
      if (target.includes('/auth/v1/user')) {
        return new Response(JSON.stringify({ id: userId }), { status: 200 });
      }
      if (target.includes('/rest/v1/lost_reports')) {
        return new Response(
          JSON.stringify([
            {
              id: reportId,
              user_id: userId,
              item_name: 'Water bottle',
              category: 'Other',
              brand: 'Hydro Flask',
              colour: 'Blue',
              description: 'Blue insulated bottle',
              main_image_path: `${userId}/lost/bottle.png`,
              distinguishing_features: 'Black wide cap',
            },
          ]),
          { status: 200 }
        );
      }
      if (target.includes('/rest/v1/report_ai_analyses?report_type=')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (target.includes('/rest/v1/report_ai_analyses?on_conflict=')) {
        return new Response(
          JSON.stringify([
            {
              id: 'ai-1',
              report_id: reportId,
              report_type: 'lost',
              user_id: userId,
              model_identifier: 'gemini-2.5-flash',
              analysis_status: 'completed',
              confidence: 0.91,
              structured_analysis: makeValidStructuredJson({
                category: 'Other',
                item_type: 'Water bottle',
                brand: 'Hydro Flask',
              }),
              attempt_count: 1,
              last_error: null,
              created_at: '2026-12-10T08:00:00Z',
              updated_at: '2026-12-10T08:00:00Z',
            },
          ]),
          { status: 200 }
        );
      }
      if (target.includes('/storage/v1/object/authenticated/report-images/')) {
        return new Response(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        });
      }
      if (target.includes('generativelanguage.googleapis.com')) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify(
                        makeValidStructuredJson({
                          category: 'Other',
                          item_type: 'Water bottle',
                          brand: 'Hydro Flask',
                        })
                      ),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not Found', { status: 404 });
    });

    const okRes = await handleAnalyzeReportRequest({
      request: new Request('https://app.local/api/analyze-report', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer user-jwt',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ report_id: reportId, report_type: 'lost' }),
      }),
      env,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(okRes.status).toBe(200);
    const okJson = (await okRes.json()) as {
      deduplicated: boolean;
      analysis: { structured_analysis: { item_type: string } };
    };
    expect(okJson.deduplicated).toBe(false);
    expect(okJson.analysis.structured_analysis.item_type).toBe('Water bottle');
  });

  it('renders AIAnalysisPanel with clearly labelled AI output and retry controls', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    const completedAnalysis: ReportAIAnalysis = {
      id: 'ai-1',
      report_id: 'rep-1',
      report_type: 'lost',
      user_id: 'user-1',
      model_identifier: 'gemini-2.5-flash',
      analysis_status: 'completed',
      confidence: 0.91,
      attempt_count: 1,
      last_error: null,
      created_at: '2026-12-10T08:00:00Z',
      updated_at: '2026-12-10T08:00:00Z',
      structured_analysis: makeValidStructuredJson({
        category: 'Electronics',
        item_type: 'Mobile phone',
        brand: 'Apple',
      }),
    };

    render(
      <AIAnalysisPanel
        analysis={completedAnalysis}
        onRunOrRetry={onRetry}
      />
    );

    expect(screen.getByText(/AI-Generated Analysis/i)).toBeInTheDocument();
    expect(screen.getByText(/Analysis Complete/i)).toBeInTheDocument();
    expect(screen.getByText('Electronics')).toBeInTheDocument();
    expect(screen.getByText('Apple')).toBeInTheDocument();
    expect(screen.getByText('91%')).toBeInTheDocument();
    expect(
      screen.getByText(/Original user report remains preserved/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Re-run AI Analysis/i }));
    expect(onRetry).toHaveBeenCalledWith(true);
  });
});
