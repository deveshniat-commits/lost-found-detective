import React, { useState } from 'react';
import { CheckCircle2, LogIn } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DemoBanner } from '../../components/ui/DemoBanner';
import { FormField, PasswordInput, TextInput } from '../../components/ui/FormFields';
import { useAuth } from '../../context/AuthContext';
import { getRememberSessionPreference, supabase } from '../../lib/supabase';

interface LoginErrors {
  email?: string;
  password?: string;
}

export function LoginPage() {
  const { signIn, isConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberSession, setRememberSession] = useState<boolean>(() =>
    getRememberSessionPreference()
  );
  const [errors, setErrors] = useState<LoginErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    if (!supabase || !isConfigured) return;
    setSubmitError(null);
    setGoogleLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    });
    if (error) {
      setGoogleLoading(false);
      setSubmitError(
        error.message ||
          'Google Sign-In is not enabled on this Supabase project yet. Use email & password or enable Google OAuth in Supabase Auth.'
      );
    }
  };

  const destination =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ||
    '/dashboard';

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setSuccessMessage(null);

    const nextErrors: LoginErrors = {};
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password || password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    const result = await signIn({
      email,
      password,
      rememberSession,
    });
    setSubmitting(false);

    if (!result.success) {
      setSubmitError(result.error || 'Unable to sign in. Please try again.');
      return;
    }

    setSuccessMessage('Signed in successfully. Redirecting to your dashboard...');
    navigate(destination, { replace: true });
  };

  return (
    <div className="bg-hero-mesh flex min-h-[calc(100vh-14rem)] items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <Badge variant="blue">Secure Authentication</Badge>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1437]">
            Welcome Back
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Sign in to access your Lost &amp; Found Detective dashboard.
          </p>
        </div>

        <Card>
          {!isConfigured && (
            <DemoBanner
              className="mb-5"
              variant="violet"
              title="Supabase Environment Not Configured"
              message="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local to enable authentication."
            />
          )}

          {submitError && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
            >
              {submitError}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mb-5 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900"
            >
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField id="login-email" label="Email Address" required error={errors.email}>
              <TextInput
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                hasError={Boolean(errors.email)}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                }}
              />
            </FormField>

            <FormField
              id="login-password"
              label="Password"
              required
              error={errors.password}
            >
              <PasswordInput
                id="login-password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                hasError={Boolean(errors.password)}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                }}
              />
            </FormField>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Remember session</span>
              </label>

              <Link
                to="/forgot-password"
                className="text-sm font-medium text-blue-600 hover:text-blue-700"
              >
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              fullWidth
              disabled={submitting || !isConfigured}
              leftIcon={<LogIn className="h-4 w-4" />}
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </Button>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-slate-400">or</span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              fullWidth
              disabled={googleLoading || !isConfigured}
              onClick={handleGoogleSignIn}
            >
              {googleLoading ? 'Connecting to Google...' : 'Continue with Google'}
            </Button>
          </form>

          <p className="mt-5 border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="font-semibold text-blue-600 hover:text-blue-700">
              Create an account
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
