import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  LogOut,
  Save,
  Shield,
  User as UserIcon,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormField, TextInput } from '../../components/ui/FormFields';
import { useAuth } from '../../context/AuthContext';

export function ProfileSettingsPage() {
  const {
    user,
    profile,
    isProfileLoading,
    profileError,
    migrationMissing,
    updateProfile,
    uploadAvatar,
    signOut,
  } = useAuth();
  const navigate = useNavigate();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const resolvedEmail = profile?.email || user?.email || '';
  const resolvedRole = profile?.role || 'user';
  const resolvedAvatarUrl = profile?.avatar_url || null;
  const resolvedInitialName =
    profile?.full_name ||
    (typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : '') ||
    resolvedEmail.split('@')[0] ||
    '';

  const [fullName, setFullName] = useState(resolvedInitialName);
  const [nameError, setNameError] = useState<string | undefined>();
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    setFullName(resolvedInitialName);
  }, [resolvedInitialName]);

  const handleSaveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaveMessage(null);
    setActionError(null);

    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      setNameError('Full name must be at least 2 characters.');
      return;
    }

    setNameError(undefined);
    setSaving(true);
    const result = await updateProfile({ full_name: trimmed });
    setSaving(false);

    if (!result.success) {
      setActionError(result.error || 'Failed to update profile.');
      return;
    }

    setSaveMessage('Your profile has been updated.');
  };

  const handleAvatarSelected = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSaveMessage(null);
    setActionError(null);
    setUploadingAvatar(true);
    const result = await uploadAvatar(file);
    setUploadingAvatar(false);
    event.target.value = '';

    if (!result.success) {
      setActionError(result.error || 'Unable to upload avatar.');
      return;
    }

    setSaveMessage('Avatar updated successfully.');
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
            Profile Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your account profile, avatar, and session.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          leftIcon={<LogOut className="h-4 w-4" />}
          onClick={handleSignOut}
        >
          Sign Out
        </Button>
      </div>

      {(migrationMissing || profileError) && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">
              {migrationMissing
                ? 'Supabase Profiles Table Migration Needed'
                : 'Profile Sync Notice'}
            </p>
            <p className="mt-0.5 text-amber-800">{profileError}</p>
          </div>
        </div>
      )}

      {saveMessage && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <p className="font-medium">{saveMessage}</p>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          {actionError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Avatar & Account Metadata Card */}
        <Card className="lg:col-span-4">
          <div className="flex flex-col items-center text-center">
            <div className="relative">
              {resolvedAvatarUrl ? (
                <img
                  src={resolvedAvatarUrl}
                  alt={fullName || 'User avatar'}
                  className="h-24 w-24 rounded-2xl border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-[#0B1437] text-white">
                  <UserIcon className="h-10 w-10" />
                </div>
              )}
            </div>

            <h2 className="mt-4 text-lg font-semibold text-slate-900">
              {fullName || 'Account User'}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">{resolvedEmail}</p>

            <div className="mt-3 flex items-center gap-2">
              <Badge variant={resolvedRole === 'admin' ? 'navy' : 'blue'}>
                Role: {resolvedRole}
              </Badge>
            </div>

            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              aria-label="Upload avatar image"
              onChange={handleAvatarSelected}
              className="sr-only"
            />

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-5"
              disabled={uploadingAvatar || migrationMissing}
              leftIcon={<Camera className="h-4 w-4" />}
              onClick={() => avatarInputRef.current?.click()}
            >
              {uploadingAvatar ? 'Uploading Avatar...' : 'Update Avatar'}
            </Button>
            <p className="mt-2 text-xs text-slate-500">
              PNG, JPG, or WebP up to 2 MB when Supabase storage is enabled.
            </p>
          </div>
        </Card>

        {/* Editable Profile Form */}
        <Card className="lg:col-span-8">
          <form onSubmit={handleSaveProfile} noValidate className="space-y-5">
            <FormField
              id="profile-full-name"
              label="Full Name"
              required
              error={nameError}
            >
              <TextInput
                id="profile-full-name"
                value={fullName}
                hasError={Boolean(nameError)}
                disabled={isProfileLoading}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (nameError) setNameError(undefined);
                }}
              />
            </FormField>

            <FormField
              id="profile-email-readonly"
              label="Account Email"
              hint="Your authenticated email address is managed by Supabase Auth."
            >
              <TextInput
                id="profile-email-readonly"
                type="email"
                value={resolvedEmail}
                disabled
                readOnly
              />
            </FormField>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-semibold text-slate-900">
                    Account Role
                  </span>
                </div>
                <Badge variant={resolvedRole === 'admin' ? 'navy' : 'neutral'}>
                  {resolvedRole}
                </Badge>
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                Role assignments are enforced by database security policies and cannot
                be modified from client profile settings.
              </p>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4">
              <Button
                type="submit"
                variant="primary"
                disabled={saving || isProfileLoading || migrationMissing}
                leftIcon={<Save className="h-4 w-4" />}
              >
                {saving ? 'Saving Changes...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
