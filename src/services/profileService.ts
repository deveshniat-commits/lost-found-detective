import { supabase } from '../lib/supabase';
import type { UpdateProfileInput, UserProfile, UserRole } from '../types';

const PROFILE_COLUMNS = 'id, full_name, email, avatar_url, role, created_at, updated_at';
const AVATAR_BUCKET = 'avatars';
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

export interface ProfileFetchResult {
  profile: UserProfile | null;
  error: string | null;
  migrationMissing?: boolean;
}

export interface ProfileMutationResult {
  profile: UserProfile | null;
  error: string | null;
}

export interface AvatarUploadResult {
  avatarUrl: string | null;
  error: string | null;
  storageUnavailable?: boolean;
}

function normalizeRole(value: unknown): UserRole {
  return value === 'admin' ? 'admin' : 'user';
}

function mapProfileRow(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id ?? ''),
    full_name: String(row.full_name ?? ''),
    email: String(row.email ?? ''),
    avatar_url: typeof row.avatar_url === 'string' && row.avatar_url ? row.avatar_url : null,
    role: normalizeRole(row.role),
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
  };
}

export async function getProfileByUserId(userId: string): Promise<ProfileFetchResult> {
  if (!supabase) {
    return {
      profile: null,
      error: 'Supabase is not configured. Add credentials to .env.local.',
    };
  }

  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    const isMissingTable =
      error.code === 'PGRST205' ||
      error.code === '42P01' ||
      error.message.toLowerCase().includes('could not find the table');

    if (isMissingTable) {
      return {
        profile: null,
        migrationMissing: true,
        error:
          'The profiles table has not been created on Supabase yet. Apply the Phase 2 SQL migration to enable full database profile sync.',
      };
    }

    return {
      profile: null,
      error: error.message || 'Unable to load user profile.',
    };
  }

  if (!data) {
    return {
      profile: null,
      error: null,
    };
  }

  return {
    profile: mapProfileRow(data as Record<string, unknown>),
    error: null,
  };
}

export async function updateOwnProfile(
  userId: string,
  input: UpdateProfileInput
): Promise<ProfileMutationResult> {
  if (!supabase) {
    return {
      profile: null,
      error: 'Supabase is not configured. Add credentials to .env.local.',
    };
  }

  const trimmedName = input.full_name.trim();
  if (trimmedName.length < 2) {
    return {
      profile: null,
      error: 'Full name must be at least 2 characters.',
    };
  }

  // Strictly whitelist mutable profile fields; role is NEVER writable by clients.
  const sanitizedUpdate: { full_name: string; avatar_url?: string | null } = {
    full_name: trimmedName,
  };
  if (input.avatar_url !== undefined) {
    sanitizedUpdate.avatar_url = input.avatar_url;
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(sanitizedUpdate)
    .eq('id', userId)
    .select(PROFILE_COLUMNS)
    .single();

  if (error) {
    return {
      profile: null,
      error: error.message || 'Failed to update profile.',
    };
  }

  // Keep auth user metadata full_name aligned without ever setting role metadata.
  await supabase.auth.updateUser({
    data: { full_name: trimmedName },
  });

  return {
    profile: mapProfileRow(data as Record<string, unknown>),
    error: null,
  };
}

export async function uploadProfileAvatar(
  userId: string,
  file: File
): Promise<AvatarUploadResult> {
  if (!supabase) {
    return {
      avatarUrl: null,
      error: 'Supabase is not configured. Add credentials to .env.local.',
    };
  }

  if (!file.type.startsWith('image/')) {
    return {
      avatarUrl: null,
      error: 'Please select an image file (PNG, JPG, or WebP).',
    };
  }

  if (file.size > MAX_AVATAR_BYTES) {
    return {
      avatarUrl: null,
      error: 'Avatar image must be 2 MB or smaller.',
    };
  }

  const ext = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'png';
  const filePath = `${userId}/avatar-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true,
    });

  if (uploadError) {
    const msg = uploadError.message.toLowerCase();
    const bucketMissing =
      msg.includes('bucket') ||
      msg.includes('not found') ||
      msg.includes('row-level security');
    return {
      avatarUrl: null,
      storageUnavailable: bucketMissing,
      error: bucketMissing
        ? 'Avatar storage bucket ("avatars") is not configured or accessible yet. Apply the Phase 2 migration in Supabase first.'
        : uploadError.message,
    };
  }

  const { data: publicUrlData } = supabase.storage
    .from(AVATAR_BUCKET)
    .getPublicUrl(filePath);

  return {
    avatarUrl: publicUrlData.publicUrl,
    error: null,
  };
}
