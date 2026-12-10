import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetSession = vi.fn();
const mockGetUser = vi.fn();
const mockRpc = vi.fn();
const mockSightingInsert = vi.fn();
const mockBookmarkInsert = vi.fn();
const mockBookmarkDelete = vi.fn();
const mockSavedSelect = vi.fn();
const mockSightingsSelect = vi.fn();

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
    from: (table: string) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: {
                    id: 'user-b',
                    full_name: 'Account B',
                    email: 'b@example.com',
                    avatar_url: null,
                    role: 'user',
                    created_at: '2026-12-10T00:00:00Z',
                    updated_at: '2026-12-10T00:00:00Z',
                  },
                  error: null,
                }),
            }),
          }),
        };
      }

      if (table === 'saved_reports') {
        return {
          select: () => ({
            eq: () => mockSavedSelect(),
          }),
          insert: (payload: unknown) => mockBookmarkInsert(payload),
          delete: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => mockBookmarkDelete(),
              }),
            }),
          }),
        };
      }

      if (table === 'report_sightings') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: () => mockSightingsSelect(),
              }),
            }),
          }),
          insert: (payload: unknown) => ({
            select: () => ({
              single: () => mockSightingInsert(payload),
            }),
          }),
        };
      }

      return {
        select: () => ({
          eq: () => ({
            order: () => Promise.resolve({ data: [], error: null }),
          }),
        }),
      };
    },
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

import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import {
  getPublicGuestReports,
  savePublicGuestReport,
} from '../services/publicGuestReportService';

vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

function renderAt(route: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

const SAMPLE_PUBLIC_ITEMS = [
  {
    id: 'rep-1',
    report_type: 'lost',
    case_id: 'LF-L-2026-00001',
    item_name: 'Sony WH-1000XM5 Headphones',
    category: 'Electronics',
    description: 'Matte black over-ear wireless headphones in carrying case.',
    main_image_path: 'user-a/lost/xm5.jpg',
    brand: 'Sony',
    colour: 'Black',
    location_summary: 'Central Library',
    approx_latitude: 37.77,
    approx_longitude: -122.42,
    event_date: '2026-12-09',
    approximate_time: '16:00',
    status: 'open',
    created_at: '2026-12-10T08:00:00Z',
    distance_km: null,
    total_count: 15,
  },
  {
    id: 'rep-2',
    report_type: 'found',
    case_id: 'LF-F-2026-00002',
    item_name: 'Leather Cardholder',
    category: 'Wallets & IDs',
    description: 'Slim brown leather cardholder turned in at station desk.',
    main_image_path: 'user-b/found/wallet.jpg',
    brand: 'Bellroy',
    colour: 'Brown',
    location_summary: 'Union Metro Station',
    approx_latitude: 37.78,
    approx_longitude: -122.41,
    event_date: '2026-12-09',
    approximate_time: '09:30',
    status: 'under_review',
    created_at: '2026-12-10T07:00:00Z',
    distance_km: null,
    total_count: 15,
  },
];

describe('Phase 4 — Live Browse, Search, Map, Pagination & Sightings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null });
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    mockSavedSelect.mockResolvedValue({ data: [], error: null });
    mockSightingsSelect.mockResolvedValue({ data: [], error: null });
    mockBookmarkInsert.mockResolvedValue({ error: null });
    mockBookmarkDelete.mockResolvedValue({ error: null });
  });

  it('calls server-side search_public_reports RPC with combined filters, sort, and pagination', async () => {
    const user = userEvent.setup();
    mockRpc.mockResolvedValue({ data: SAMPLE_PUBLIC_ITEMS, error: null });

    renderAt('/browse');

    expect(
      await screen.findByText('Sony WH-1000XM5 Headphones')
    ).toBeInTheDocument();
    expect(screen.getByText('LF-L-2026-00001')).toBeInTheDocument();

    // Switch to Lost Items tab, filter Category + Status + Sort Oldest + Search
    await user.click(screen.getByRole('tab', { name: /Lost Items/i }));
    await user.selectOptions(screen.getByLabelText(/^Category$/i), 'Electronics');
    await user.selectOptions(screen.getByLabelText(/^Report Status$/i), 'open');
    await user.selectOptions(screen.getByLabelText(/Sort reports/i), 'oldest');
    await user.type(screen.getByLabelText(/Search public reports/i), 'Sony');

    await waitFor(() => {
      const lastCall = mockRpc.mock.calls[mockRpc.mock.calls.length - 1];
      expect(lastCall[0]).toBe('search_public_reports');
      expect(lastCall[1]).toEqual(
        expect.objectContaining({
          p_report_type: 'lost',
          p_category: 'Electronics',
          p_status: 'open',
          p_sort: 'oldest',
          p_search: 'Sony',
        })
      );
    });

    // Pagination Next -> page 2
    await user.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      const lastCall = mockRpc.mock.calls[mockRpc.mock.calls.length - 1];
      expect(lastCall[1]).toEqual(expect.objectContaining({ p_page: 2 }));
    });
  });

  it('switches between Grid, List, and Map views cleanly', async () => {
    const user = userEvent.setup();
    mockRpc.mockResolvedValue({ data: SAMPLE_PUBLIC_ITEMS, error: null });

    renderAt('/browse');
    expect(await screen.findByText('Sony WH-1000XM5 Headphones')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /List view/i }));
    expect(screen.getByText('Leather Cardholder')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Map view/i }));
    expect(
      screen.getByLabelText(/Approximate report locations cluster map/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Exact residential addresses are never displayed/i)
    ).toBeInTheDocument();
  });

  it('renders public item detail with related reports and allows authenticated sighting submission without reporter_id', async () => {
    const user = userEvent.setup();
    const authUser = { id: 'user-b', email: 'b@example.com' };
    mockGetSession.mockResolvedValue({
      data: { session: { access_token: 'jwt', user: authUser } },
      error: null,
    });
    mockGetUser.mockResolvedValue({ data: { user: authUser }, error: null });

    mockRpc.mockImplementation((fn: string) => {
      if (fn === 'get_public_report_detail') {
        return Promise.resolve({
          data: [
            {
              ...SAMPLE_PUBLIC_ITEMS[0],
              is_owner: false,
            },
          ],
          error: null,
        });
      }
      return Promise.resolve({ data: [SAMPLE_PUBLIC_ITEMS[1]], error: null });
    });

    mockSightingInsert.mockResolvedValueOnce({
      data: {
        id: 'sight-1',
        report_type: 'lost',
        report_id: 'rep-1',
        reporter_id: 'user-b',
        sighting_location: 'North Courtyard Bench',
        approx_latitude: 37.77,
        approx_longitude: -122.42,
        sighting_date: '2026-12-10',
        approximate_time: '12:15',
        details: 'Spotted black Sony case sitting near the library steps.',
        created_at: '2026-12-10T12:20:00Z',
      },
      error: null,
    });

    renderAt('/items/lost/rep-1');

    expect(
      await screen.findByRole('heading', { name: 'Sony WH-1000XM5 Headphones' })
    ).toBeInTheDocument();
    expect(screen.getByText('LF-L-2026-00001')).toBeInTheDocument();
    expect(screen.getByText('Leather Cardholder')).toBeInTheDocument();

    // Bookmark button works
    await user.click(screen.getByRole('button', { name: /Save Report/i }));
    await waitFor(() => {
      expect(mockBookmarkInsert).toHaveBeenCalledWith({
        report_type: 'lost',
        report_id: 'rep-1',
      });
    });

    // Submit a sighting
    await user.click(screen.getByRole('button', { name: /Report a Sighting/i }));
    await user.type(
      screen.getByLabelText(/Approximate Sighting Location/i),
      'North Courtyard Bench'
    );
    await user.type(screen.getByLabelText(/Sighting Date/i), '2026-12-10');
    await user.type(screen.getByLabelText(/Approximate Time/i), '12:15');
    await user.type(
      screen.getByLabelText(/Sighting Details/i),
      'Spotted black Sony case sitting near the library steps.'
    );
    await user.click(screen.getByRole('button', { name: /Submit Sighting/i }));

    await waitFor(() => {
      expect(mockSightingInsert).toHaveBeenCalledTimes(1);
    });
    const inserted = mockSightingInsert.mock.calls[0][0] as Record<string, unknown>;
    expect(inserted).not.toHaveProperty('reporter_id');
    expect(
      await screen.findByText(/Your sighting has been recorded securely/i)
    ).toBeInTheDocument();
  });

  it('requires authentication to report a sighting and blocks unauthenticated access to private dashboard detail', async () => {
    mockRpc.mockResolvedValueOnce({
      data: [{ ...SAMPLE_PUBLIC_ITEMS[0], is_owner: false }],
      error: null,
    });

    const { unmount } = renderAt('/items/lost/rep-1');
    expect(
      await screen.findByRole('link', { name: /Sign In to Report a Sighting/i })
    ).toBeInTheDocument();
    unmount();

    // Private report route redirects unauthenticated users to /login
    renderAt('/dashboard/reports/lost/rep-1');
    expect(
      await screen.findByRole('heading', { name: /Welcome Back/i })
    ).toBeInTheDocument();
  });

  it('displays clearly labelled Sample Showcase cards on /browse when live database has 0 reports and filters them interactively', async () => {
    const user = userEvent.setup();
    mockRpc.mockResolvedValue({ data: [], error: null });

    renderAt('/browse');

    expect(
      await screen.findByText(/showing Sample Showcase Listings/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText('AirPods Pro (2nd Gen) in White Case')
    ).toBeInTheDocument();
    expect(screen.getByText('Brown Leather Bifold Wallet')).toBeInTheDocument();

    // Filtering sample showcase interactively by category
    await user.selectOptions(screen.getByLabelText(/^Category$/i), 'Wallets & IDs');
    expect(
      screen.queryByText('AirPods Pro (2nd Gen) in White Case')
    ).not.toBeInTheDocument();
    expect(screen.getByText('Brown Leather Bifold Wallet')).toBeInTheDocument();
  });

  it('persists public guest reports in localStorage with rounded coordinates and tolerates corrupted storage', () => {
    window.localStorage.clear();
    const created = savePublicGuestReport({
      report_type: 'found',
      item_name: '  Silver Fountain Pen  ',
      category: 'Other',
      description: '  Found near lecture hall desk  ',
      brand: ' Parker ',
      colour: ' Silver ',
      location_summary: ' Lecture Hall A ',
      approx_latitude: 37.7749123,
      approx_longitude: -122.4194876,
      event_date: '2026-12-10',
      approximate_time: '11:30',
    });

    expect(created.case_id).toMatch(/^PUB-F-\d{4}-0001$/);
    expect(created.approx_latitude).toBe(37.775);
    expect(created.approx_longitude).toBe(-122.419);
    expect(created.brand).toBe('Parker');

    const loaded = getPublicGuestReports();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].item_name).toBe('Silver Fountain Pen');

    window.localStorage.setItem('lfd_public_community_reports', '{corrupted-json');
    expect(getPublicGuestReports()).toEqual([]);
    window.localStorage.clear();
  });
});
