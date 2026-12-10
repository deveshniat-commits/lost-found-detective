import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetSession = vi.fn();
const mockGetUser = vi.fn();
const mockUpload = vi.fn();
const mockRemove = vi.fn();
const mockCreateSignedUrl = vi.fn();
const mockLostInsert = vi.fn();
const mockFoundInsert = vi.fn();
const mockLostSelectOrder = vi.fn();
const mockFoundSelectOrder = vi.fn();
const mockSingleReport = vi.fn();
const mockDeleteEq = vi.fn();
const mockUpdatePayload = vi.fn();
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
    rpc: (name: string) => mockRpc(name),
    from: (table: string) => {
      if (table === 'profiles') {
        return {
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
        };
      }

      if (table === 'report_ai_analyses') {
        return {
          select: () => ({
            eq: () => ({
              order: () => Promise.resolve({ data: [], error: null }),
              maybeSingle: () => Promise.resolve({ data: null, error: null }),
            }),
          }),
        };
      }

      return {
        insert: (payload: unknown) => {
          if (table === 'lost_reports') {
            return {
              select: () => ({
                single: () => mockLostInsert(payload),
              }),
            };
          }
          return {
            select: () => ({
              single: () => mockFoundInsert(payload),
            }),
          };
        },
        select: () => ({
          eq: (_col: string, _val: string) => ({
            order: () =>
              table === 'lost_reports'
                ? mockLostSelectOrder()
                : mockFoundSelectOrder(),
            maybeSingle: () => mockSingleReport(),
          }),
        }),
        update: (payload: unknown) => {
          mockUpdatePayload(payload);
          return {
            eq: () => ({
              eq: () => ({
                select: () => ({
                  single: () => mockSingleReport(),
                }),
              }),
            }),
          };
        },
        delete: () => ({
          eq: () => ({
            eq: () => mockDeleteEq(),
          }),
        }),
      };
    },
    storage: {
      from: () => ({
        upload: (path: string, file: File, opts: unknown) =>
          mockUpload(path, file, opts),
        createSignedUrl: (path: string) => mockCreateSignedUrl(path),
        remove: (paths: string[]) => mockRemove(paths),
      }),
    },
  },
}));

import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { DemoAppProvider } from '../context/DemoAppContext';
import {
  createLostReport,
  getPublicListings,
  updateReportStatus,
} from '../services/reportService';
import { validateReportImageFile } from '../services/storageService';

vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
vi.spyOn(globalThis, 'fetch').mockResolvedValue(
  new Response(JSON.stringify({ error: 'Offline test' }), {
    status: 503,
    headers: { 'Content-Type': 'application/json' },
  })
);

function renderAt(route: string) {
  return render(
    <AuthProvider>
      <DemoAppProvider>
        <MemoryRouter initialEntries={[route]}>
          <AppRoutes />
        </MemoryRouter>
      </DemoAppProvider>
    </AuthProvider>
  );
}

const AUTH_SESSION = {
  access_token: 'jwt',
  user: {
    id: 'user-a',
    email: 'a@example.com',
    user_metadata: { full_name: 'Account A' },
  },
};

describe('Phase 3 — Live Lost & Found Reporting, Storage, Map & Security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({ data: { session: AUTH_SESSION }, error: null });
    mockGetUser.mockResolvedValue({ data: { user: AUTH_SESSION.user }, error: null });
    mockUpload.mockResolvedValue({ error: null });
    mockRemove.mockResolvedValue({ error: null });
    mockCreateSignedUrl.mockImplementation((p: string) =>
      Promise.resolve({ data: { signedUrl: `https://signed.local/${p}` }, error: null })
    );
    mockLostSelectOrder.mockResolvedValue({ data: [], error: null });
    mockFoundSelectOrder.mockResolvedValue({ data: [], error: null });
    mockDeleteEq.mockResolvedValue({ error: null });
    mockRpc.mockResolvedValue({ data: [], error: null });
  });

  it('validates report image MIME types and 10 MB size limit', () => {
    const jpeg = new File(['abc'], 'photo.jpg', { type: 'image/jpeg' });
    const png = new File(['abc'], 'photo.png', { type: 'image/png' });
    const webp = new File(['abc'], 'photo.webp', { type: 'image/webp' });
    const gif = new File(['abc'], 'anim.gif', { type: 'image/gif' });
    const huge = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'huge.png', {
      type: 'image/png',
    });

    expect(validateReportImageFile(jpeg).valid).toBe(true);
    expect(validateReportImageFile(png).valid).toBe(true);
    expect(validateReportImageFile(webp).valid).toBe(true);
    expect(validateReportImageFile(gif).valid).toBe(false);
    expect(validateReportImageFile(huge).valid).toBe(false);
  });

  it('submits a complete Found Report to Supabase Storage + DB without frontend user_id or case_id', async () => {
    const user = userEvent.setup();
    mockFoundInsert.mockResolvedValueOnce({
      data: {
        id: 'found-uuid-1',
        case_id: 'LF-F-2026-00001',
        user_id: 'user-a',
        item_name: 'Blue Hydro Flask',
        category: 'Other',
        description: '32oz cobalt blue insulated bottle left near main gym lobby.',
        main_image_path: 'user-a/found/123-bottle.jpg',
        additional_image_paths: [],
        brand: 'Hydro Flask',
        colour: 'Cobalt Blue',
        visible_characteristics: 'Black wide-mouth cap, small dent near base',
        found_location: 'Recreation Center Lobby',
        latitude: 37.7749,
        longitude: -122.4194,
        date_found: '2026-12-09',
        approximate_time: '11:15',
        additional_observations: 'Left at front desk',
        status: 'open',
        created_at: '2026-12-10T08:00:00Z',
        updated_at: '2026-12-10T08:00:00Z',
      },
      error: null,
    });

    renderAt('/dashboard/report-found');

    await user.type(await screen.findByLabelText(/Item Name/i), 'Blue Hydro Flask');
    await user.selectOptions(screen.getByLabelText(/Category/i), 'Other');
    await user.type(screen.getByLabelText(/Brand/i), 'Hydro Flask');
    await user.type(screen.getByLabelText(/Colour/i), 'Cobalt Blue');
    await user.type(
      screen.getByLabelText(/Detailed Description/i),
      '32oz cobalt blue insulated bottle left near main gym lobby.'
    );
    await user.type(
      screen.getByLabelText(/Visible Characteristics/i),
      'Black wide-mouth cap, small dent near base'
    );

    const fileInput = document.getElementById('found-report-main-photo') as HTMLInputElement;
    const validFile = new File(['image-bytes'], 'bottle.jpg', { type: 'image/jpeg' });
    await user.upload(fileInput, validFile);

    await user.type(screen.getByLabelText(/Found Location/i), 'Recreation Center Lobby');
    await user.type(screen.getByLabelText(/Latitude/i), '37.7749');
    await user.type(screen.getByLabelText(/Longitude/i), '-122.4194');
    await user.click(screen.getByRole('button', { name: /Confirm Location/i }));

    await user.type(screen.getByLabelText(/Date Found/i), '2026-12-09');
    await user.type(screen.getByLabelText(/Approximate Time/i), '11:15');
    await user.type(screen.getByLabelText(/Additional Observations/i), 'Left at front desk');

    await user.click(screen.getByRole('button', { name: /Submit Found Report/i }));

    await waitFor(() => {
      expect(mockUpload).toHaveBeenCalledTimes(1);
      expect(mockFoundInsert).toHaveBeenCalledTimes(1);
    });

    // Security check: frontend must never supply user_id, case_id, or status
    const insertedPayload = mockFoundInsert.mock.calls[0][0] as Record<string, unknown>;
    expect(insertedPayload).not.toHaveProperty('user_id');
    expect(insertedPayload).not.toHaveProperty('case_id');
    expect(insertedPayload).not.toHaveProperty('status');

    expect(
      await screen.findByText(/LF-F-2026-00001/i)
    ).toBeInTheDocument();
  }, 15000);

  it('displays Lost & Found tabs, Case IDs, and delete confirmation in My Reports', async () => {
    const user = userEvent.setup();
    mockLostSelectOrder.mockResolvedValueOnce({
      data: [
        {
          id: 'lost-1',
          case_id: 'LF-L-2026-00001',
          user_id: 'user-a',
          item_name: 'AirPods Pro Case',
          category: 'Electronics',
          description: 'White charging case with faint scuff near hinge.',
          main_image_path: 'user-a/lost/airpods.jpg',
          additional_image_paths: [],
          brand: 'Apple',
          colour: 'White',
          distinguishing_features: 'Navy carabiner clip',
          last_seen_location: 'Central Library',
          latitude: 37.77,
          longitude: -122.41,
          date_lost: '2026-12-09',
          approximate_time: '15:00',
          additional_notes: null,
          status: 'open',
          created_at: '2026-12-10T08:00:00Z',
          updated_at: '2026-12-10T08:00:00Z',
        },
      ],
      error: null,
    });
    mockFoundSelectOrder.mockResolvedValueOnce({
      data: [
        {
          id: 'found-1',
          case_id: 'LF-F-2026-00002',
          user_id: 'user-a',
          item_name: 'Silver Keychain',
          category: 'Keys',
          description: 'Three silver keys on a blue fob found on patio bench.',
          main_image_path: 'user-a/found/keys.jpg',
          additional_image_paths: [],
          brand: null,
          colour: 'Silver',
          visible_characteristics: 'Blue plastic tag',
          found_location: 'Westside Coffee',
          latitude: 37.78,
          longitude: -122.42,
          date_found: '2026-12-09',
          approximate_time: '10:30',
          additional_observations: null,
          status: 'open',
          created_at: '2026-12-10T08:00:00Z',
          updated_at: '2026-12-10T08:00:00Z',
        },
      ],
      error: null,
    });

    renderAt('/dashboard/my-reports');

    expect(await screen.findByText('LF-L-2026-00001')).toBeInTheDocument();
    expect(screen.getByText('AirPods Pro Case')).toBeInTheDocument();

    // Switch to Found Reports tab
    await user.click(screen.getByRole('button', { name: /Found Reports \(1\)/i }));
    expect(await screen.findByText('LF-F-2026-00002')).toBeInTheDocument();
    expect(screen.getByText('Silver Keychain')).toBeInTheDocument();

    // Delete report
    mockSingleReport.mockResolvedValueOnce({
      data: {
        id: 'found-1',
        case_id: 'LF-F-2026-00002',
        user_id: 'user-a',
        item_name: 'Silver Keychain',
        category: 'Keys',
        description: 'Three silver keys on a blue fob found on patio bench.',
        main_image_path: 'user-a/found/keys.jpg',
        additional_image_paths: [],
        brand: null,
        colour: 'Silver',
        visible_characteristics: 'Blue plastic tag',
        found_location: 'Westside Coffee',
        latitude: 37.78,
        longitude: -122.42,
        date_found: '2026-12-09',
        approximate_time: '10:30',
        additional_observations: null,
        status: 'open',
        created_at: '2026-12-10T08:00:00Z',
        updated_at: '2026-12-10T08:00:00Z',
      },
      error: null,
    });

    await user.click(screen.getByRole('button', { name: /Delete/i }));
    await user.click(screen.getByRole('button', { name: /Delete Permanently/i }));

    await waitFor(() => {
      expect(mockDeleteEq).toHaveBeenCalled();
      expect(mockRemove).toHaveBeenCalledWith(['user-a/found/keys.jpg']);
    });
  });

  it('prevents marking an item recovered without the match verification workflow', async () => {
    mockSingleReport.mockResolvedValueOnce({
      data: {
        id: 'lost-1',
        case_id: 'LF-L-2026-00001',
        user_id: 'user-a',
        item_name: 'AirPods Pro Case',
        category: 'Electronics',
        description: 'White charging case',
        main_image_path: 'user-a/lost/airpods.jpg',
        additional_image_paths: [],
        brand: 'Apple',
        colour: 'White',
        distinguishing_features: 'Sticker',
        last_seen_location: 'Library',
        latitude: 37.77,
        longitude: -122.41,
        date_lost: '2026-12-09',
        approximate_time: '15:00',
        additional_notes: null,
        status: 'open',
        created_at: '2026-12-10T08:00:00Z',
        updated_at: '2026-12-10T08:00:00Z',
      },
      error: null,
    });

    const result = await updateReportStatus('lost', 'lost-1', 'recovered');
    expect(result.data).toBeNull();
    expect(result.error).toMatch(/without completing the match verification workflow/i);
    expect(mockUpdatePayload).not.toHaveBeenCalled();
  });

  it('fetches public listings via sanitized RPC without exposing private fields', async () => {
    mockRpc.mockResolvedValueOnce({
      data: [
        {
          id: 'pub-1',
          report_type: 'lost',
          case_id: 'LF-L-2026-00001',
          item_name: 'Navy Backpack',
          category: 'Bags & Luggage',
          description: 'Water-resistant commuter backpack.',
          brand: null,
          colour: 'Navy',
          location_summary: 'Engineering Hall',
          approx_latitude: 37.77,
          approx_longitude: -122.42,
          event_date: '2026-12-09',
          approximate_time: '14:00',
          status: 'open',
          created_at: '2026-12-10T08:00:00Z',
        },
      ],
      error: null,
    });

    const res = await getPublicListings();
    expect(mockRpc).toHaveBeenCalledWith('get_public_report_listings');
    expect(res.data).toHaveLength(1);
    expect(res.data?.[0]).not.toHaveProperty('user_id');
    expect(res.data?.[0]).not.toHaveProperty('email');
    expect(res.data?.[0]).not.toHaveProperty('distinguishing_features');
  });

  it('rejects out-of-range latitude/longitude before uploading or hitting Postgres check constraints', async () => {
    const file = new File(['abc'], 'item.jpg', { type: 'image/jpeg' });
    const res = await createLostReport({
      item_name: 'Sample Item',
      category: 'Other',
      description: 'Detailed description of sample lost item.',
      main_image_file: file,
      colour: 'Black',
      distinguishing_features: 'Scratch on corner',
      last_seen_location: 'Central Library',
      latitude: 120.5,
      longitude: -122.4,
      date_lost: '2026-12-09',
      approximate_time: '12:00',
    });

    expect(res.data).toBeNull();
    expect(res.error).toMatch(/Invalid coordinates/i);
    expect(mockUpload).not.toHaveBeenCalled();
    expect(mockLostInsert).not.toHaveBeenCalled();
  });

  it('auto-detects approximate coordinates when user clicks Auto-Detect Location', async () => {
    const user = userEvent.setup();
    const mockGetCurrentPosition = vi.fn((success: PositionCallback) => {
      success({
        coords: {
          latitude: 12.9716,
          longitude: 77.5946,
          accuracy: 50,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      });
    });

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: mockGetCurrentPosition },
    });

    renderAt('/dashboard/report-lost');
    const detectBtn = await screen.findByRole('button', {
      name: /Auto-Detect Location/i,
    });
    await user.click(detectBtn);

    expect(mockGetCurrentPosition).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.getByLabelText(/Latitude/i)).toHaveValue(12.9716);
      expect(screen.getByLabelText(/Longitude/i)).toHaveValue(77.5946);
    });
  });
});
