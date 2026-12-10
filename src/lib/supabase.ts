import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';

const REMEMBER_SESSION_KEY = 'lfd_remember_session';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export function getRememberSessionPreference(): boolean {
  if (typeof window === 'undefined') return true;
  const stored = window.localStorage.getItem(REMEMBER_SESSION_KEY);
  return stored === null ? true : stored === 'true';
}

export function setRememberSessionPreference(remember: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(REMEMBER_SESSION_KEY, String(remember));
}

function createAdaptiveAuthStorage(): SupportedStorage {
  const memoryFallback = new Map<string, string>();

  const getActiveStorage = (): Storage | null => {
    if (typeof window === 'undefined') return null;
    try {
      return getRememberSessionPreference()
        ? window.localStorage
        : window.sessionStorage;
    } catch {
      return null;
    }
  };

  return {
    getItem: (key: string) => {
      if (typeof window === 'undefined') {
        return memoryFallback.get(key) ?? null;
      }
      try {
        // Check preferred storage first, then secondary storage so active sessions survive reload
        return (
          window.localStorage.getItem(key) ??
          window.sessionStorage.getItem(key) ??
          null
        );
      } catch {
        return memoryFallback.get(key) ?? null;
      }
    },
    setItem: (key: string, value: string) => {
      const storage = getActiveStorage();
      if (!storage) {
        memoryFallback.set(key, value);
        return;
      }
      try {
        storage.setItem(key, value);
        const otherStorage =
          storage === window.localStorage
            ? window.sessionStorage
            : window.localStorage;
        otherStorage.removeItem(key);
      } catch {
        memoryFallback.set(key, value);
      }
    },
    removeItem: (key: string) => {
      memoryFallback.delete(key);
      if (typeof window === 'undefined') return;
      try {
        window.localStorage.removeItem(key);
        window.sessionStorage.removeItem(key);
      } catch {
        // Ignore storage errors in restricted environments
      }
    },
  };
}

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: createAdaptiveAuthStorage(),
      },
    })
  : null;
