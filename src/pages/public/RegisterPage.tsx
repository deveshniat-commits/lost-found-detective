import React, { useState } from 'react';
import { CheckCircle2, MailCheck, UserPlus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DemoBanner } from '../../components/ui/DemoBanner';
import { FormField, PasswordInput, TextInput } from '../../components/ui/FormFields';
import { useAuth } from '../../context/AuthContext';

interface RegisterErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function RegisterPage() {
  const { signUp, resendVerificationEmail, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setResendStatus(null);

    const nextErrors: RegisterErrors = {};
    if (!fullName.trim() || fullName.trim().length < 2) {
      nextErrors.fullName = 'Please enter your full name (at least 2 characters).';
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password || password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    const result = await signUp({
      fullName,
      email,
      password,
    });
    setSubmitting(false);

    if (!result.success) {
      setSubmitError(result.error || 'Could not create your account.');
      return;
    }

    if (result.needsEmailVerification) {
      setVerificationEmail(email.trim().toLowerCase());
      return;
    }

    navigate('/dashboard', { replace: true });
  };

  const handleResendVerification = async () => {
    if (!verificationEmail) return;
    setResending(true);
    setResendStatus(null);
    const result = await resendVerificationEmail(verificationEmail);
    setResending(false);
    setResendStatus(
      result.success
        ? 'A new verification email has been sent.'
        : result.error || 'Failed to resend verification email.'
    );
  };

  return (
    <div className="bg-hero-mesh flex min-h-[calc(100vh-14rem)] items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <Badge variant="violet">Create Account</Badge>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1437]">
            Create Your Account
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Register with email verification to access your recovery workspace.
          </p>
        </div>

        <Card>
          {!isConfigured && (
            <DemoBanner
              className="mb-5"
              variant="violet"
              title="Supabase Environment Not Configured"
              message="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local to enable user registration."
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

          {verificationEmail ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-semibold">Verify Your Email Address</p>
                  <p className="mt-1 text-emerald-800">
                    We sent a verification link to{' '}
                    <span className="font-semibold">{verificationEmail}</span>. Click
                    the link in your inbox, then return to sign in.
                  </p>
                </div>
              </div>

              {resendStatus && (
                <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-medium text-blue-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600" />
                  <span>{resendStatus}</span>
                </div>
              )}

              <div className="flex flex-col gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  fullWidth
                  disabled={resending}
                  onClick={handleResendVerification}
                >
                  {resending ? 'Resending Email...' : 'Resend Verification Email'}
                </Button>
                <Link
                  to="/login"
                  className="inline-flex h-10.5 w-full items-center justify-center rounded-xl bg-blue-600 px-4.5 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Go to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <FormField
                id="register-name"
                label="Full Name"
                required
                error={errors.fullName}
              >
                <TextInput
                  id="register-name"
                  autoComplete="name"
                  placeholder="Alex Rivera"
                  value={fullName}
                  hasError={Boolean(errors.fullName)}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
                  }}
                />
              </FormField>

              <FormField
                id="register-email"
                label="Email Address"
                required
                error={errors.email}
              >
                <TextInput
                  id="register-email"
                  type="email"
                  autoComplete="email"
                  placeholder="alex@example.com"
                  value={email}
                  hasError={Boolean(errors.email)}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                />
              </FormField>

              <FormField
                id="register-password"
                label="Password"
                required
                error={errors.password}
                hint="Minimum 8 characters."
              >
                <PasswordInput
                  id="register-password"
                  autoComplete="new-password"
                  placeholder="Create a strong password"
                  value={password}
                  hasError={Boolean(errors.password)}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                />
              </FormField>

              <FormField
                id="register-confirm"
                label="Confirm Password"
                required
                error={errors.confirmPassword}
              >
                <PasswordInput
                  id="register-confirm"
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  hasError={Boolean(errors.confirmPassword)}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (errors.confirmPassword) {
                      setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                    }
                  }}
                />
              </FormField>

              <Button
                type="submit"
                variant="violet"
                fullWidth
                disabled={submitting || !isConfigured}
                leftIcon={<UserPlus className="h-4 w-4" />}
              >
                {submitting ? 'Creating Account...' : 'Create Account'}
              </Button>
            </form>
          )}

          <p className="mt-5 border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-700">
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
