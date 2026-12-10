import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetSession = vi.fn();
const mockSignUp = vi.fn();
const mockSignInWithPassword = vi.fn();
const mockSignOut = vi.fn();
const mockResetPasswordForEmail = vi.fn();
const mockUpdateUser = vi.fn();
const mockSetRememberPref = vi.fn();
const mockProfileSelectMaybeSingle = vi.fn();
const mockProfileUpdate = vi.fn();
const mockProfileUpdateSingle = vi.fn();

let authChangeCallback:
  | ((event: string, session: unknown) => void)
  | null = null;

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  getRememberSessionPreference: () => true,
  setRememberSessionPreference: (val: boolean) => mockSetRememberPref(val),
  supabase: {
    auth: {
      getSession: () => mockGetSession(),
      getUser: () =>
        Promise.resolve({
          data: { user: SAMPLE_SESSION.user },
          error: null,
        }),
      onAuthStateChange: (cb: (event: string, session: unknown) => void) => {
        authChangeCallback = cb;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
      signUp: (args: unknown) => mockSignUp(args),
      signInWithPassword: (args: unknown) => mockSignInWithPassword(args),
      signOut: () => mockSignOut(),
      resend: vi.fn().mockResolvedValue({ error: null }),
      resetPasswordForEmail: (email: string, opts: unknown) =>
        mockResetPasswordForEmail(email, opts),
      updateUser: (args: unknown) => mockUpdateUser(args),
    },
    from: (table: string) => {
      if (table !== 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              order: () => Promise.resolve({ data: [], error: null }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () => mockProfileSelectMaybeSingle(),
          }),
        }),
        update: (payload: unknown) => {
          mockProfileUpdate(payload);
          return {
            eq: () => ({
              select: () => ({
                single: () => mockProfileUpdateSingle(),
              }),
            }),
          };
        },
      };
    },
    storage: {
      from: () => ({
        upload: vi.fn(),
        getPublicUrl: vi.fn(),
      }),
    },
  },
}));

import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { DemoAppProvider } from '../context/DemoAppContext';
import { updateOwnProfile } from '../services/profileService';
import type { UpdateProfileInput } from '../types';

vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

function renderApp(initialRoute: string) {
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

const SAMPLE_SESSION = {
  access_token: 'jwt-token',
  user: {
    id: 'uid-123',
    email: 'user@example.com',
    user_metadata: { full_name: 'Jordan Lee' },
  },
};

const SAMPLE_USER_PROFILE = {
  id: 'uid-123',
  full_name: 'Jordan Lee',
  email: 'user@example.com',
  avatar_url: null,
  role: 'user',
  created_at: '2026-12-10T00:00:00Z',
  updated_at: '2026-12-10T00:00:00Z',
};

describe('Phase 2 — Supabase Authentication, Profiles & Security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authChangeCallback = null;
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null });
    mockSignOut.mockResolvedValue({ error: null });
    mockUpdateUser.mockResolvedValue({ data: { user: SAMPLE_SESSION.user }, error: null });
    mockProfileSelectMaybeSingle.mockResolvedValue({
      data: SAMPLE_USER_PROFILE,
      error: null,
    });
  });

  it('handles registration with metadata, password toggle, email verification, and duplicate email', async () => {
    const user = userEvent.setup();
    mockSignUp.mockResolvedValueOnce({
      data: { user: { id: 'u1', identities: [{ id: '1' }] }, session: null },
      error: null,
    });

    const { unmount: unmountFirst } = renderApp('/register');

    const nameInput = await screen.findByLabelText(/Full Name/i);
    const emailInput = screen.getByLabelText(/Email Address/i);
    const passwordInput = screen.getByLabelText(/^Password/i);
    const confirmInput = screen.getByLabelText(/Confirm Password/i);

    // Toggle password visibility
    expect(passwordInput).toHaveAttribute('type', 'password');
    const toggleButtons = screen.getAllByRole('button', { name: /Show password/i });
    await user.click(toggleButtons[0]);
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.type(nameInput, 'Jordan Lee');
    await user.type(emailInput, 'Jordan@Example.com');
    await user.type(passwordInput, 'StrongPass123!');
    await user.type(confirmInput, 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    expect(mockSignUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'jordan@example.com',
        options: expect.objectContaining({
          data: { full_name: 'Jordan Lee' },
        }),
      })
    );
    expect(
      await screen.findByText(/Verify Your Email Address/i)
    ).toBeInTheDocument();
    unmountFirst();

    // Test duplicate email handling via empty identities array
    mockSignUp.mockResolvedValueOnce({
      data: { user: { id: 'u1', identities: [] }, session: null },
      error: null,
    });
    const { unmount } = renderApp('/register');
    await user.type(await screen.findByLabelText(/Full Name/i), 'Jordan Lee');
    await user.type(screen.getByLabelText(/Email Address/i), 'jordan@example.com');
    await user.type(screen.getByLabelText(/^Password/i), 'StrongPass123!');
    await user.type(screen.getByLabelText(/Confirm Password/i), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    expect(
      await screen.findByText(/An account with this email address already exists/i)
    ).toBeInTheDocument();
    unmount();
  });

  it('handles login invalid credentials, remember session, and successful login redirect', async () => {
    const user = userEvent.setup();
    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { message: 'Invalid login credentials' },
    });

    renderApp('/login');

    await user.type(await screen.findByLabelText(/Email Address/i), 'user@example.com');
    await user.type(screen.getByLabelText(/^Password/i), 'wrongpass');
    await user.click(screen.getByLabelText(/Remember session/i));
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(mockSetRememberPref).toHaveBeenCalledWith(false);
    expect(
      await screen.findByText(/Invalid email or password/i)
    ).toBeInTheDocument();

    // Now simulate valid login
    mockSignInWithPassword.mockImplementationOnce(async () => {
      authChangeCallback?.('SIGNED_IN', SAMPLE_SESSION);
      return { data: { user: SAMPLE_SESSION.user, session: SAMPLE_SESSION }, error: null };
    });

    await user.clear(screen.getByLabelText(/^Password/i));
    await user.type(screen.getByLabelText(/^Password/i), 'CorrectPass123!');
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(
      await screen.findByRole('heading', { name: /Dashboard Overview/i })
    ).toBeInTheDocument();
  });

  it('redirects unauthenticated users from protected routes to login and restores authenticated sessions without bouncing', async () => {
    // 1. Unauthenticated access to /dashboard -> /login
    const { unmount: unmountUnauth } = renderApp('/dashboard');
    expect(
      await screen.findByRole('heading', { name: /Welcome Back/i })
    ).toBeInTheDocument();
    unmountUnauth();

    // 2. Session restoration while loading, then landing on /dashboard
    let resolveSession: ((value: unknown) => void) | undefined;
    mockGetSession.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSession = resolve;
        })
    );

    const { unmount: unmountRestore } = renderApp('/dashboard');
    expect(screen.getByText(/Restoring your session/i)).toBeInTheDocument();

    resolveSession?.({ data: { session: SAMPLE_SESSION }, error: null });
    expect(
      await screen.findByRole('heading', { name: /Dashboard Overview/i })
    ).toBeInTheDocument();
    unmountRestore();

    // 3. Authenticated users visiting /login are redirected to /dashboard (not unnecessarily kept on login)
    mockGetSession.mockResolvedValueOnce({ data: { session: SAMPLE_SESSION }, error: null });
    renderApp('/login');
    expect(
      await screen.findByRole('heading', { name: /Dashboard Overview/i })
    ).toBeInTheDocument();
  });

  it('logs out cleanly and redirects to login', async () => {
    const user = userEvent.setup();
    mockGetSession.mockResolvedValueOnce({ data: { session: SAMPLE_SESSION }, error: null });
    mockSignOut.mockImplementationOnce(async () => {
      authChangeCallback?.('SIGNED_OUT', null);
      return { error: null };
    });

    renderApp('/dashboard/settings');
    expect(
      await screen.findByRole('heading', { name: /Profile Settings/i })
    ).toBeInTheDocument();

    const signOutButtons = screen.getAllByRole('button', { name: /Sign Out/i });
    await user.click(signOutButtons[0]);

    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalled();
    });
    expect(
      await screen.findByRole('heading', { name: /Welcome Back/i })
    ).toBeInTheDocument();
  });

  it('allows profile editing of full name without exposing or allowing role changes', async () => {
    const user = userEvent.setup();
    mockGetSession.mockResolvedValueOnce({ data: { session: SAMPLE_SESSION }, error: null });
    mockProfileUpdateSingle.mockResolvedValueOnce({
      data: { ...SAMPLE_USER_PROFILE, full_name: 'Jordan Updated' },
      error: null,
    });

    renderApp('/dashboard/settings');

    const nameField = await screen.findByLabelText(/Full Name/i);
    expect(screen.getByLabelText(/Account Email/i)).toBeDisabled();
    expect(screen.getAllByText(/^user$/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByLabelText(/Role/i)).not.toBeInTheDocument();

    await user.clear(nameField);
    await user.type(nameField, 'Jordan Updated');
    await user.click(screen.getByRole('button', { name: /Save Changes/i }));

    expect(mockProfileUpdate).toHaveBeenCalledWith({ full_name: 'Jordan Updated' });
    expect(
      await screen.findByText(/Your profile has been updated/i)
    ).toBeInTheDocument();
  });

  it('handles password recovery request, expired reset links, and valid password reset', async () => {
    const user = userEvent.setup();
    mockResetPasswordForEmail.mockResolvedValueOnce({ error: null });

    // 1. Forgot password
    renderApp('/forgot-password');
    await user.type(await screen.findByLabelText(/Email Address/i), 'user@example.com');
    await user.click(screen.getByRole('button', { name: /Send Reset Link/i }));
    expect(mockResetPasswordForEmail).toHaveBeenCalledWith(
      'user@example.com',
      expect.objectContaining({ redirectTo: expect.stringContaining('/reset-password') })
    );
    expect(await screen.findByText(/Reset Link Requested/i)).toBeInTheDocument();

    // 2. Expired link handling
    renderApp('/reset-password?error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
    expect(
      await screen.findByText(/Reset Link Expired or Missing/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Request New Reset Link/i })
    ).toBeInTheDocument();

    // 3. Valid recovery session
    mockGetSession.mockResolvedValueOnce({ data: { session: SAMPLE_SESSION }, error: null });
    renderApp('/reset-password');
    await user.type(await screen.findByLabelText(/^New Password/i), 'NewStrongPass123!');
    await user.type(screen.getByLabelText(/Confirm New Password/i), 'NewStrongPass123!');
    await user.click(screen.getByRole('button', { name: /Update Password/i }));

    expect(mockUpdateUser).toHaveBeenCalledWith({ password: 'NewStrongPass123!' });
    expect(await screen.findByText(/Password Updated/i)).toBeInTheDocument();
  });

  it('blocks non-admin users from admin routes and allows verified admins', async () => {
    // Standard user blocked with 403 Unauthorized
    mockGetSession.mockResolvedValueOnce({ data: { session: SAMPLE_SESSION }, error: null });
    mockProfileSelectMaybeSingle.mockResolvedValueOnce({
      data: { ...SAMPLE_USER_PROFILE, role: 'user' },
      error: null,
    });

    const { unmount } = renderApp('/dashboard/admin');
    expect(
      await screen.findByRole('heading', { name: /Administrator Access Required/i })
    ).toBeInTheDocument();
    unmount();

    // Verified admin allowed
    mockGetSession.mockResolvedValueOnce({ data: { session: SAMPLE_SESSION }, error: null });
    mockProfileSelectMaybeSingle.mockResolvedValueOnce({
      data: { ...SAMPLE_USER_PROFILE, role: 'admin' },
      error: null,
    });

    renderApp('/dashboard/admin');
    expect(
      await screen.findByRole('heading', { name: /Admin Console/i })
    ).toBeInTheDocument();
  });

  it('prevents role escalation in profileService even if a malicious caller injects role', async () => {
    mockProfileUpdateSingle.mockResolvedValueOnce({
      data: SAMPLE_USER_PROFILE,
      error: null,
    });

    const tamperedInput = {
      full_name: 'Jordan Lee',
      role: 'admin',
    } as unknown as UpdateProfileInput;

    await updateOwnProfile('uid-123', tamperedInput);

    // Payload sent to Supabase must strictly omit `role`
    expect(mockProfileUpdate).toHaveBeenCalledWith({ full_name: 'Jordan Lee' });
  });
});
