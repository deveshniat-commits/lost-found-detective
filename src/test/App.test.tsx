import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetSession = vi.fn();
const mockOnAuthStateChange = vi.fn();
const mockProfileSelectSingle = vi.fn();
const mockGetUser = vi.fn();

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  getRememberSessionPreference: () => true,
  setRememberSessionPreference: vi.fn(),
  supabase: {
    auth: {
      getSession: () => mockGetSession(),
      getUser: () => mockGetUser(),
      onAuthStateChange: (cb: unknown) => {
        mockOnAuthStateChange(cb);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      resend: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      updateUser: vi.fn(),
    },
    rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
    from: (table: string) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () => mockProfileSelectSingle(),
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
        upload: vi.fn(),
        createSignedUrl: vi.fn().mockResolvedValue({ data: { signedUrl: '' }, error: null }),
        remove: vi.fn(),
      }),
    },
  },
}));

import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { DemoAppProvider } from '../context/DemoAppContext';

vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

function renderAtRoute(initialRoute: string) {
  return render(
    <AuthProvider>
      <DemoAppProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <AppRoutes />
        </MemoryRouter>
      </DemoAppProvider>
    </AuthProvider>
  );
}

describe('Lost & Found Detective — Phase 1-3 Routing & Smoke Regression', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'alex@example.com' } },
      error: null,
    });
    mockGetSession.mockResolvedValue({
      data: {
        session: {
          access_token: 'test-token',
          user: {
            id: 'user-1',
            email: 'alex@example.com',
            user_metadata: { full_name: 'Alex Rivera' },
          },
        },
      },
      error: null,
    });
    mockProfileSelectSingle.mockResolvedValue({
      data: {
        id: 'user-1',
        full_name: 'Alex Rivera',
        email: 'alex@example.com',
        avatar_url: null,
        role: 'user',
        created_at: '2026-12-10T00:00:00Z',
        updated_at: '2026-12-10T00:00:00Z',
      },
      error: null,
    });
  });

  it('renders the Landing Page with key sections and Report CTAs', async () => {
    mockGetSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    renderAtRoute('/');
    expect(await screen.findByText(/Intelligent Recovery/i)).toBeInTheDocument();
    expect(
      screen.getAllByRole('link', { name: /Report Lost Item/i }).length
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByRole('link', { name: /Report Found Item/i }).length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Recently Reported Sample Items/i)).toBeInTheDocument();
    expect(screen.getByText(/Why AI-Powered Matching Changes Recovery/i)).toBeInTheDocument();
  });

  it('renders all public pages cleanly', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null });
    const routes: Array<[string, RegExp]> = [
      ['/how-it-works', /How Lost & Found Detective Works/i],
      ['/browse', /Browse & Search Lost & Found Items/i],
      ['/contact', /Contact Lost & Found Detective/i],
      ['/login', /Welcome Back/i],
      ['/register', /Create Your Account/i],
      ['/forgot-password', /Forgot Password/i],
    ];

    for (const [route, headingRegex] of routes) {
      const { unmount } = renderAtRoute(route);
      expect(
        await screen.findByRole('heading', { name: headingRegex })
      ).toBeInTheDocument();
      unmount();
    }
  });

  it('renders all 7 authenticated dashboard pages cleanly', async () => {
    const routes: Array<[string, RegExp]> = [
      ['/dashboard', /Dashboard Overview/i],
      ['/dashboard/report-lost', /Report a Lost Item/i],
      ['/dashboard/report-found', /Report a Found Item/i],
      ['/dashboard/my-reports', /My Reports/i],
      ['/dashboard/browse', /^Browse Items$/i],
      ['/dashboard/notifications', /Notifications/i],
      ['/dashboard/settings', /Profile Settings/i],
    ];

    for (const [route, headingRegex] of routes) {
      const { unmount } = renderAtRoute(route);
      expect(
        await screen.findByRole('heading', { name: headingRegex })
      ).toBeInTheDocument();
      unmount();
    }
  });

  it('validates Lost Item Form and shows clear error messages on empty submit', async () => {
    const user = userEvent.setup();
    renderAtRoute('/dashboard/report-lost');

    const submitButton = await screen.findByRole('button', {
      name: /Submit Lost Report/i,
    });
    await user.click(submitButton);

    expect(screen.getByText(/Item name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/Please select a category/i)).toBeInTheDocument();
    expect(screen.getByText(/Detailed description is required/i)).toBeInTheDocument();
    expect(screen.getByText(/Colour is required/i)).toBeInTheDocument();
    expect(screen.getByText(/Distinguishing features are required/i)).toBeInTheDocument();
    expect(screen.getByText(/Please upload a main photograph/i)).toBeInTheDocument();
    expect(screen.getByText(/select coordinates on the map/i)).toBeInTheDocument();
    expect(screen.getByText(/Date lost is required/i)).toBeInTheDocument();
    expect(screen.getByText(/Approximate time is required/i)).toBeInTheDocument();
  });

  it('renders live Browse discovery state cleanly with empty results', async () => {
    mockGetSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    renderAtRoute('/browse');

    expect(
      await screen.findByText(/No matching public reports found/i)
    ).toBeInTheDocument();
  });
});
