import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DemoBanner } from '../../components/ui/DemoBanner';
import { FormField, TextInput } from '../../components/ui/FormFields';
import { useAuth } from '../../context/AuthContext';

export function ForgotPasswordPage() {
  const { sendPasswordResetEmail, isConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError('Please enter a valid email address.');
      return;
    }

    setEmailError(undefined);
    setSubmitting(true);
    const result = await sendPasswordResetEmail(email);
    setSubmitting(false);

    if (!result.success) {
      setSubmitError(result.error || 'Unable to send password reset email.');
      return;
    }

    setSentEmail(email.trim().toLowerCase());
  };

  return (
    <div className="bg-hero-mesh flex min-h-[calc(100vh-14rem)] items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <Badge variant="violet">Account Recovery</Badge>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1437]">
            Forgot Password
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Enter your account email and we&apos;ll send a secure password reset link.
          </p>
        </div>

        <Card>
          {!isConfigured && (
            <DemoBanner
              className="mb-5"
              variant="violet"
              title="Supabase Environment Not Configured"
              message="Please configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local to enable password recovery."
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

          {sentEmail ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-semibold">Reset Link Requested</p>
                  <p className="mt-1 text-emerald-800">
                    If an account exists for <span className="font-medium">{sentEmail}</span>,
                    a password recovery link has been sent to that inbox.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                fullWidth
                onClick={() => {
                  setSentEmail(null);
                  setEmail('');
                }}
              >
                Send Another Reset Email
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <FormField
                id="forgot-email"
                label="Email Address"
                required
                error={emailError}
              >
                <TextInput
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  hasError={Boolean(emailError)}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(undefined);
                  }}
                />
              </FormField>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                disabled={submitting || !isConfigured}
                leftIcon={<Mail className="h-4 w-4" />}
              >
                {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
              </Button>
            </form>
          )}

          <div className="mt-5 border-t border-slate-100 pt-4 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
