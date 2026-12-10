import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  setRememberSessionPreference,
  supabase,
} from '../lib/supabase';
import {
  getProfileByUserId,
  updateOwnProfile,
  uploadProfileAvatar,
} from '../services/profileService';
import type { UpdateProfileInput, UserProfile } from '../types';

export interface AuthActionResult {
  success: boolean;
  error?: string;
  needsEmailVerification?: boolean;
  duplicateEmail?: boolean;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  isLoading: boolean;
  isProfileLoading: boolean;
  profileError: string | null;
  migrationMissing: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isConfigured: boolean;
  isPasswordRecovery: boolean;
  signUp: (params: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<AuthActionResult>;
  resendVerificationEmail: (email: string) => Promise<AuthActionResult>;
  signIn: (params: {
    email: string;
    password: string;
    rememberSession: boolean;
  }) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  sendPasswordResetEmail: (email: string) => Promise<AuthActionResult>;
  updatePassword: (newPassword: string) => Promise<AuthActionResult>;
  refreshProfile: () => Promise<void>;
  updateProfile: (input: UpdateProfileInput) => Promise<AuthActionResult>;
  uploadAvatar: (file: File) => Promise<{
    success: boolean;
    avatarUrl?: string;
    error?: string;
    storageUnavailable?: boolean;
  }>;
  clearPasswordRecoveryFlag: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function mapAuthErrorMessage(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address using the link sent to your inbox before signing in.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'An account with this email address already exists. Please sign in or reset your password.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment before trying again.';
  }
  if (lower.includes('expired') || lower.includes('invalid') && lower.includes('token')) {
    return 'This verification or recovery link has expired or is invalid. Please request a new one.';
  }
  return rawMessage;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);
  const [isProfileLoading, setIsProfileLoading] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [migrationMissing, setMigrationMissing] = useState<boolean>(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);

  const loadProfile = useCallback(async (userId: string) => {
    setIsProfileLoading(true);
    const result = await getProfileByUserId(userId);
    setProfile(result.profile);
    setProfileError(result.error);
    setMigrationMissing(Boolean(result.migrationMissing));
    setIsProfileLoading(false);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    const initSession = async () => {
      try {
        const { data, error } = await supabase!.auth.getSession();
        if (!isMounted) return;
        if (error) {
          setSession(null);
          setUser(null);
          setProfile(null);
        } else {
          setSession(data.session);
          setUser(data.session?.user ?? null);
          if (data.session?.user) {
            await loadProfile(data.session.user.id);
          }
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    void initSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }

      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession?.user) {
        // Defer DB fetch outside auth callback lock
        setTimeout(() => {
          if (isMounted) {
            void loadProfile(nextSession.user.id);
          }
        }, 0);
      } else {
        setProfile(null);
        setProfileError(null);
        setMigrationMissing(false);
      }

      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signUp = useCallback(async ({
    fullName,
    email,
    password,
  }: {
    fullName: string;
    email: string;
    password: string;
  }): Promise<AuthActionResult> => {
    if (!supabase) {
      return {
        success: false,
        error: 'Supabase is not configured. Please set environment variables in .env.local.',
      };
    }

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    const { data, error } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        // Save full_name in auth metadata; database trigger assigns role='user'.
        data: {
          full_name: trimmedName,
        },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });

    if (error) {
      const mapped = mapAuthErrorMessage(error.message);
      return {
        success: false,
        error: mapped,
        duplicateEmail: error.message.toLowerCase().includes('already'),
      };
    }

    // Supabase returns an empty identities array when signing up with an already-registered email
    if (
      data.user &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      return {
        success: false,
        duplicateEmail: true,
        error:
          'An account with this email address already exists. Please sign in or use Forgot Password.',
      };
    }

    // Do NOT manually insert into public.profiles here; the database trigger handles it.
    const needsEmailVerification = !data.session;
    return {
      success: true,
      needsEmailVerification,
    };
  }, []);

  const resendVerificationEmail = useCallback(async (email: string): Promise<AuthActionResult> => {
    if (!supabase) {
      return {
        success: false,
        error: 'Supabase is not configured.',
      };
    }

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });

    if (error) {
      return { success: false, error: mapAuthErrorMessage(error.message) };
    }
    return { success: true };
  }, []);

  const signIn = useCallback(async ({
    email,
    password,
    rememberSession,
  }: {
    email: string;
    password: string;
    rememberSession: boolean;
  }): Promise<AuthActionResult> => {
    if (!supabase) {
      return {
        success: false,
        error: 'Supabase is not configured. Please set environment variables in .env.local.',
      };
    }

    setRememberSessionPreference(rememberSession);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      return {
        success: false,
        error: mapAuthErrorMessage(error.message),
      };
    }

    if (data.user) {
      await loadProfile(data.user.id);
    }

    return { success: true };
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setProfileError(null);
    setIsPasswordRecovery(false);
  }, []);

  const sendPasswordResetEmail = useCallback(async (email: string): Promise<AuthActionResult> => {
    if (!supabase) {
      return {
        success: false,
        error: 'Supabase is not configured. Please set environment variables in .env.local.',
      };
    }

    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      {
        redirectTo: `${window.location.origin}/reset-password`,
      }
    );

    if (error) {
      return {
        success: false,
        error: mapAuthErrorMessage(error.message),
      };
    }

    return { success: true };
  }, []);

  const updatePassword = useCallback(async (newPassword: string): Promise<AuthActionResult> => {
    if (!supabase) {
      return {
        success: false,
        error: 'Supabase is not configured.',
      };
    }

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      return {
        success: false,
        error: mapAuthErrorMessage(error.message),
      };
    }

    setIsPasswordRecovery(false);
    return { success: true };
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await loadProfile(user.id);
    }
  }, [loadProfile, user]);

  const updateProfile = useCallback(async (
    input: UpdateProfileInput
  ): Promise<AuthActionResult> => {
    if (!user) {
      return { success: false, error: 'You must be signed in to update your profile.' };
    }

    const result = await updateOwnProfile(user.id, input);
    if (result.error || !result.profile) {
      return {
        success: false,
        error: result.error || 'Could not update profile.',
      };
    }

    setProfile(result.profile);
    setProfileError(null);
    return { success: true };
  }, [user]);

  const uploadAvatar = useCallback(async (file: File) => {
    if (!user) {
      return {
        success: false,
        error: 'You must be signed in to upload an avatar.',
      };
    }

    const uploadResult = await uploadProfileAvatar(user.id, file);
    if (uploadResult.error || !uploadResult.avatarUrl) {
      return {
        success: false,
        error: uploadResult.error || 'Avatar upload failed.',
        storageUnavailable: uploadResult.storageUnavailable,
      };
    }

    const updateResult = await updateOwnProfile(user.id, {
      full_name:
        profile?.full_name ||
        (user.user_metadata?.full_name as string | undefined) ||
        user.email?.split('@')[0] ||
        'User',
      avatar_url: uploadResult.avatarUrl,
    });

    if (updateResult.error || !updateResult.profile) {
      return {
        success: false,
        error: updateResult.error || 'Avatar uploaded but profile record update failed.',
      };
    }

    setProfile(updateResult.profile);
    return {
      success: true,
      avatarUrl: uploadResult.avatarUrl,
    };
  }, [profile?.full_name, user]);

  const clearPasswordRecoveryFlag = useCallback(() => setIsPasswordRecovery(false), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      profile,
      isLoading,
      isProfileLoading,
      profileError,
      migrationMissing,
      isAuthenticated: Boolean(session && user),
      // Strictly derived from database profile row; never from user metadata
      isAdmin: profile?.role === 'admin',
      isConfigured: isSupabaseConfigured,
      isPasswordRecovery,
      signUp,
      resendVerificationEmail,
      signIn,
      signOut,
      sendPasswordResetEmail,
      updatePassword,
      refreshProfile,
      updateProfile,
      uploadAvatar,
      clearPasswordRecoveryFlag,
    }),
    [
      user,
      session,
      profile,
      isLoading,
      isProfileLoading,
      profileError,
      migrationMissing,
      isPasswordRecovery,
      signUp,
      resendVerificationEmail,
      signIn,
      signOut,
      sendPasswordResetEmail,
      updatePassword,
      refreshProfile,
      updateProfile,
      uploadAvatar,
      clearPasswordRecoveryFlag,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
