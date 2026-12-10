import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, KeyRound } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button, buttonClassNames } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormField, PasswordInput } from '../../components/ui/FormFields';
import { useAuth } from '../../context/AuthContext';

interface ResetErrors {
  password?: string;
  confirmPassword?: string;
}

export function ResetPasswordPage() {
  const {
    isAuthenticated,
    isLoading,
    isPasswordRecovery,
    updatePassword,
  } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<ResetErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [updated, setUpdated] = useState(false);

  const linkError = useMemo(() => {
    const searchParams = new URLSearchParams(location.search);
    const hashParams = new URLSearchParams(
      location.hash.startsWith('#') ? location.hash.slice(1) : location.hash
    );
    const errorCode =
      searchParams.get('error_code') || hashParams.get('error_code');
    const errorDescription =
      searchParams.get('error_description') || hashParams.get('error_description');
    const error = searchParams.get('error') || hashParams.get('error');

    if (errorCode || error) {
      if (errorCode === 'otp_expired' || errorDescription?.toLowerCase().includes('expired')) {
        return 'This password reset link has expired. Please request a new reset email.';
      }
      return (
        errorDescription ||
        'This password reset link is invalid or has already been used.'
      );
    }
    return null;
  }, [location.hash, location.search]);

  const canResetPassword = !linkError && (isAuthenticated || isPasswordRecovery);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    const nextErrors: ResetErrors = {};
    if (!password || password.length < 8) {
      nextErrors.password = 'New password must be at least 8 characters.';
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
    const result = await updatePassword(password);
    setSubmitting(false);

    if (!result.success) {
      setSubmitError(result.error || 'Failed to update password.');
      return;
    }

    setUpdated(true);
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="bg-hero-mesh flex min-h-[calc(100vh-14rem)] items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <Badge variant="violet">Password Recovery</Badge>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1437]">
            Reset Password
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Choose a strong new password for your Lost &amp; Found Detective account.
          </p>
        </div>

        <Card>
          {isLoading ? (
            <p className="py-6 text-center text-sm text-slate-600">
              Validating recovery session...
            </p>
          ) : updated ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-semibold">Password Updated</p>
                  <p className="mt-1 text-emerald-800">
                    Your password has been changed successfully.
                  </p>
                </div>
              </div>
              <Button
                variant="primary"
                fullWidth
                onClick={() => navigate('/dashboard')}
              >
                Continue to Dashboard
              </Button>
            </div>
          ) : !canResetPassword ? (
            <div className="space-y-4">
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
              >
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold">Reset Link Expired or Missing</p>
                  <p className="mt-1 text-amber-800">
                    {linkError ||
                      'Your password recovery session is missing or has expired. Please request a fresh reset link.'}
                  </p>
                </div>
              </div>
              <Link
                to="/forgot-password"
                className={buttonClassNames({
                  variant: 'primary',
                  fullWidth: true,
                })}
              >
                Request New Reset Link
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {submitError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
                >
                  {submitError}
                </div>
              )}

              <FormField
                id="reset-password"
                label="New Password"
                required
                error={errors.password}
                hint="Minimum 8 characters."
              >
                <PasswordInput
                  id="reset-password"
                  autoComplete="new-password"
                  placeholder="Enter a new password"
                  value={password}
                  hasError={Boolean(errors.password)}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) {
                      setErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                />
              </FormField>

              <FormField
                id="reset-confirm-password"
                label="Confirm New Password"
                required
                error={errors.confirmPassword}
              >
                <PasswordInput
                  id="reset-confirm-password"
                  autoComplete="new-password"
                  placeholder="Re-enter your new password"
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
                variant="primary"
                fullWidth
                disabled={submitting}
                leftIcon={<KeyRound className="h-4 w-4" />}
              >
                {submitting ? 'Updating Password...' : 'Update Password'}
              </Button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
