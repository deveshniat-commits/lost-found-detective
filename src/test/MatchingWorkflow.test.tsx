import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetSession = vi.fn();
const mockGetUser = vi.fn();
const mockRpc = vi.fn();

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  getRememberSessionPreference: () => true,
  setRememberSessionPreference: vi.fn(),
  supabase: {
    auth: {
      getSession: () => mockGetSession(),
      getUser: () => mockGetUser(),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
    rpc: (fn: string, params?: unknown) => mockRpc(fn, params),
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () =>
            Promise.resolve({
              data: {
                id: 'user-a',
                full_name: 'Account A',
                email: 'a@example.com',
                avatar_url: null,
                role: 'user',
                created_at: '2026-12-10T00:00:00Z',
                updated_at: '2026-12-10T00:00:00Z',
              },
              error: null,
            }),
        }),
      }),
    }),
    storage: {
      from: () => ({
        createSignedUrl: (path: string) =>
          Promise.resolve({
            data: { signedUrl: `https://signed.local/${path}` },
            error: null,
          }),
      }),
    },
  },
}));

import {
  handleMatchReportRequest,
  resetMatchRateLimiterForTests,
} from '../../functions/api/match-report';
import {
  comparePairWithGemini,
  computeWeightedMatchScore,
  type MatchCandidateRecord,
} from '../../shared/matchingEngine';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

function makeRecord(override: Partial<MatchCandidateRecord> = {}): MatchCandidateRecord {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    report_type: 'lost',
    user_id: 'user-a',
    case_id: 'LF-L-2026-00001',
    item_name: 'Navy Commuter Backpack',
    category: 'Bags & Luggage',
    brand: 'Herschel',
    colour: 'Navy',
    description: 'Deep navy commuter backpack with padded laptop pocket and front zip.',
    traits: 'Geometric pin on strap',
    location_label: 'Engineering Hall',
    latitude: 37.7749,
    longitude: -122.4194,
    event_date: '2026-12-09',
    approximate_time: '14:15',
    analysis: {
      category: 'Bags & Luggage',
      item_type: 'Backpack',
      colours: { primary: 'Navy', secondary: 'Brown' },
      brand: 'Herschel',
      visible_features: ['Front zippered pocket', 'Padded shoulder straps'],
      description_keywords: ['commuter', 'backpack', 'laptop', 'navy'],
      image_quality: 'clear',
      shape_and_material: 'Rectangular woven canvas backpack',
      visual_facts: ['Navy canvas exterior', 'Brown strap accents'],
      description_attributes: {
        brand_or_model_refs: ['Herschel'],
        colour_descriptions: ['deep navy'],
        distinctive_characteristics: ['enamel pin'],
        synonyms: ['daypack', 'rucksack'],
      },
      confidence: 0.9,
      uncertainty_notes: [],
    },
    ...override,
  };
}

describe('Phase 6 — Agentic AI Matching Workflow & Weighted Scoring', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetMatchRateLimiterForTests();
    mockGetSession.mockResolvedValue({
      data: {
        session: {
          access_token: 'jwt',
          user: { id: 'user-a', email: 'a@example.com' },
        },
      },
      error: null,
    });
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-a', email: 'a@example.com' } },
      error: null,
    });
  });

  it('computes high-priority weighted score and normalizes missing attributes as unknown without penalty', () => {
    const lost = makeRecord();
    const foundStrong = makeRecord({
      id: '33333333-3333-4333-8333-333333333333',
      report_type: 'found',
      user_id: 'user-b',
      case_id: 'LF-F-2026-00001',
      latitude: 37.776,
      longitude: -122.418,
      event_date: '2026-12-09',
      approximate_time: '15:00',
    });

    const fullScore = computeWeightedMatchScore({
      lostReport: lost,
      foundReport: foundStrong,
      geminiVisualAlignment: 0.92,
    });
    expect(fullScore.totalScore).toBeGreaterThanOrEqual(0.78);
    expect(fullScore.confidenceTier).toBe('high_priority');
    expect(fullScore.breakdown.unknown_dimensions).toHaveLength(0);

    // Now remove coordinates and brand on found report: missing data is unknown, not penalized as mismatch
    const foundMissingMeta = makeRecord({
      id: '44444444-4444-4444-8444-444444444444',
      report_type: 'found',
      user_id: 'user-b',
      brand: null,
      latitude: null,
      longitude: null,
      analysis: {
        ...lost.analysis!,
        brand: null,
      },
    });

    const partialScore = computeWeightedMatchScore({
      lostReport: lost,
      foundReport: foundMissingMeta,
      geminiVisualAlignment: 0.92,
    });

    expect(partialScore.breakdown.location_proximity.status).toBe('unknown');
    expect(partialScore.breakdown.unknown_dimensions).toContain('location_proximity');
    expect(partialScore.breakdown.available_evidence_ratio).toBe(0.9);
    // Score remains high instead of dropping by 10% for missing location
    expect(partialScore.totalScore).toBeGreaterThanOrEqual(0.78);
  });

  it('orchestrates server-side matching, excludes same owner, calls Gemini reasoning, and saves LF-M match records', async () => {
    const lostId = '11111111-1111-4111-8111-111111111111';
    const foundOtherId = '22222222-2222-4222-8222-222222222222';
    const userA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const userB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    const mockFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const target = String(url);
      if (target.includes('/auth/v1/user')) {
        return new Response(JSON.stringify({ id: userA }), { status: 200 });
      }
      if (target.includes('/rest/v1/lost_reports')) {
        return new Response(
          JSON.stringify([
            {
              id: lostId,
              user_id: userA,
              case_id: 'LF-L-2026-00001',
              item_name: 'Navy Commuter Backpack',
              category: 'Bags & Luggage',
              brand: 'Herschel',
              colour: 'Navy',
              description: 'Deep navy commuter backpack with padded laptop pocket.',
              distinguishing_features: 'Geometric pin on strap',
              last_seen_location: 'Engineering Hall',
              latitude: 37.7749,
              longitude: -122.4194,
              date_lost: '2026-12-09',
              approximate_time: '14:15',
            },
          ]),
          { status: 200 }
        );
      }
      if (target.includes('/rest/v1/report_ai_analyses')) {
        return new Response(
          JSON.stringify([
            {
              analysis_status: 'completed',
              structured_analysis: makeRecord().analysis,
            },
          ]),
          { status: 200 }
        );
      }
      if (target.includes('/rest/v1/rpc/get_eligible_matching_candidates')) {
        return new Response(
          JSON.stringify([
            // Same-owner candidate (defense-in-depth must still exclude)
            {
              candidate_id: '99999999-9999-4999-8999-999999999999',
              candidate_type: 'found',
              candidate_user_id: userA,
              case_id: 'LF-F-2026-00099',
              item_name: 'Navy Commuter Backpack',
              category: 'Bags & Luggage',
              brand: 'Herschel',
              colour: 'Navy',
              description: 'Same owner report',
              traits: 'Pin',
              location_label: 'Engineering Hall',
              approx_latitude: 37.77,
              approx_longitude: -122.42,
              event_date: '2026-12-09',
              approximate_time: '14:15',
              structured_analysis: makeRecord().analysis,
            },
            // Eligible opposite-owner candidate
            {
              candidate_id: foundOtherId,
              candidate_type: 'found',
              candidate_user_id: userB,
              case_id: 'LF-F-2026-00001',
              item_name: 'Navy Backpack',
              category: 'Bags & Luggage',
              brand: 'Herschel',
              colour: 'Navy',
              description: 'Navy commuter daypack left in lecture room.',
              traits: 'Front zippered pocket',
              location_label: 'Engineering Hall Room 204',
              approx_latitude: 37.77,
              approx_longitude: -122.42,
              event_date: '2026-12-09',
              approximate_time: '15:00',
              structured_analysis: makeRecord().analysis,
            },
          ]),
          { status: 200 }
        );
      }
      if (target.includes('generativelanguage.googleapis.com')) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        visual_attribute_alignment: 0.88,
                        summary: 'Strong category, colour, and visual trait alignment.',
                        matching_evidence: ['Both are navy Herschel backpacks'],
                        discrepancies: [],
                        missing_or_unknown: ['Enamel pin visibility'],
                        suggested_verification_questions: [
                          'Describe the pin attached to the strap.',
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
      }
      if (target.includes('/rest/v1/rpc/save_report_match_candidates')) {
        const parsedBody = JSON.parse(String(init?.body || '{}')) as {
          p_candidates: Array<{ candidate_id: string }>;
        };
        expect(parsedBody.p_candidates).toHaveLength(1);
        expect(parsedBody.p_candidates[0].candidate_id).toBe(foundOtherId);

        return new Response(
          JSON.stringify([
            {
              id: 'match-1',
              match_code: 'LF-M-2026-00001',
              lost_report_id: lostId,
              found_report_id: foundOtherId,
              total_score: 0.91,
              confidence_tier: 'high_priority',
              match_status: 'candidate',
            },
          ]),
          { status: 200 }
        );
      }
      return new Response('Not Found', { status: 404 });
    });

    const response = await handleMatchReportRequest({
      request: new Request('https://app.local/api/match-report', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer user-jwt',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ report_id: lostId, report_type: 'lost' }),
      }),
      env: {
        GEMINI_API_KEY: 'server-key',
        GEMINI_MODEL: 'gemini-2.5-flash',
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_PUBLISHABLE_KEY: 'pub-key',
      },
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(response.status).toBe(200);
    const json = (await response.json()) as {
      matches: Array<{ match_code: string; confidence_tier: string }>;
    };
    expect(json.matches).toHaveLength(1);
    expect(json.matches[0].match_code).toBe('LF-M-2026-00001');
    expect(json.matches[0].confidence_tier).toBe('high_priority');
  });

  it('renders MatchesPage with breakdown bars, unknown-attribute transparency, and verification request action', async () => {
    const user = userEvent.setup();
    const score = computeWeightedMatchScore({
      lostReport: makeRecord(),
      foundReport: makeRecord({
        id: 'found-1',
        report_type: 'found',
        user_id: 'user-b',
        latitude: null,
        longitude: null,
      }),
      geminiVisualAlignment: 0.89,
    });

    mockRpc.mockImplementation((fn: string) => {
      if (fn === 'get_my_report_matches') {
        return Promise.resolve({
          data: [
            {
              id: 'match-1',
              match_code: 'LF-M-2026-00001',
              lost_report_id: 'lost-1',
              found_report_id: 'found-1',
              total_score: score.totalScore,
              confidence_tier: score.confidenceTier || 'high_priority',
              score_breakdown: score.breakdown,
              ai_reasoning: {
                visual_attribute_alignment: 0.89,
                summary: 'High alignment in colour, brand, and canvas daypack features.',
                matching_evidence: ['Navy canvas daypack', 'Herschel brand'],
                discrepancies: [],
                missing_or_unknown: ['Found GPS coordinates missing'],
                suggested_verification_questions: ['What pin is on the strap?'],
              },
              model_identifier: 'gemini-2.5-flash',
              match_status: 'candidate',
              lost_owner_decision: 'pending',
              found_owner_decision: 'pending',
              viewer_role: 'lost_owner',
              my_decision: 'pending',
              my_case_id: 'LF-L-2026-00001',
              my_item_name: 'Navy Commuter Backpack',
              counterpart_case_id: 'LF-F-2026-00001',
              counterpart_item_name: 'Navy Backpack',
              counterpart_category: 'Bags & Luggage',
              counterpart_colour: 'Navy',
              counterpart_brand: 'Herschel',
              counterpart_location_summary: 'Engineering Hall',
              counterpart_event_date: '2026-12-09',
              counterpart_main_image_path: 'user-b/found/bag.jpg',
              created_at: '2026-12-10T08:00:00Z',
              updated_at: '2026-12-10T08:00:00Z',
            },
          ],
          error: null,
        });
      }
      if (fn === 'respond_to_match') {
        return Promise.resolve({ data: { id: 'match-1' }, error: null });
      }
      return Promise.resolve({ data: [], error: null });
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard/matches']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(
      await screen.findByRole('heading', { name: /AI Match Candidates/i })
    ).toBeInTheDocument();
    expect(await screen.findByText('LF-M-2026-00001')).toBeInTheDocument();
    expect(screen.getByText(/Unknown \(Not Penalized\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Request Verification/i }));

    await waitFor(() => {
      expect(mockRpc).toHaveBeenCalledWith('respond_to_match', {
        p_match_id: 'match-1',
        p_decision: 'accepted',
      });
    });
    expect(
      await screen.findByText(/Ownership remains unverified/i)
    ).toBeInTheDocument();
  });

  it('rejects malformed JSON from Gemini match comparison explicitly instead of crashing on uncaught SyntaxError', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: '{not-valid-json' }],
              },
            },
          ],
        }),
        { status: 200 }
      )
    );

    await expect(
      comparePairWithGemini({
        apiKey: 'test-key',
        model: 'gemini-2.5-flash',
        lostReport: makeRecord({ report_type: 'lost' }),
        foundReport: makeRecord({ id: 'found-2', report_type: 'found' }),
        fetchImpl: mockFetch as unknown as typeof fetch,
      })
    ).rejects.toThrow('Gemini match comparison returned invalid JSON.');
  });
});
