import { supabase } from '../lib/supabase';
import type { ReportType } from '../types';

export const REPORT_IMAGES_BUCKET = 'report-images';
export const MAX_REPORT_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_REPORT_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

export function validateReportImageFile(file: File): ImageValidationResult {
  if (
    !ALLOWED_REPORT_IMAGE_TYPES.includes(
      file.type as (typeof ALLOWED_REPORT_IMAGE_TYPES)[number]
    )
  ) {
    return {
      valid: false,
      error: `"${file.name}" must be a JPEG, PNG, or WEBP image.`,
    };
  }

  if (file.size > MAX_REPORT_IMAGE_BYTES) {
    return {
      valid: false,
      error: `"${file.name}" exceeds the 10 MB maximum size limit.`,
    };
  }

  return { valid: true };
}

function sanitizeFileName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9._-]/g, '-').slice(0, 64) || 'image';
}

function uploadViaSignedUrlWithProgress(
  signedUrl: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof XMLHttpRequest === 'undefined') {
      reject(new Error('XHR unavailable'));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl, true);
    xhr.setRequestHeader('Content-Type', file.type);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`Image upload failed with status ${xhr.status}.`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading image.'));
    xhr.send(file);
  });
}

export async function uploadReportImage(params: {
  userId: string;
  reportType: ReportType;
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<{ path: string; error?: never } | { path?: never; error: string }> {
  if (!supabase) {
    return { error: 'Supabase is not configured.' };
  }

  const validation = validateReportImageFile(params.file);
  if (!validation.valid) {
    return { error: validation.error || 'Invalid image file.' };
  }

  const uniquePart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const objectPath = `${params.userId}/${params.reportType}/${uniquePart}-${sanitizeFileName(params.file.name)}`;

  params.onProgress?.(5);

  const storageBucket = supabase.storage.from(REPORT_IMAGES_BUCKET);

  if (typeof storageBucket.createSignedUploadUrl === 'function') {
    const { data: signedData, error: signedErr } =
      await storageBucket.createSignedUploadUrl(objectPath);

    if (!signedErr && signedData?.signedUrl) {
      try {
        await uploadViaSignedUrlWithProgress(
          signedData.signedUrl,
          params.file,
          params.onProgress
        );
        return { path: objectPath };
      } catch {
        // Fall through to standard upload if XHR to signed URL is unavailable (e.g., test env)
      }
    }
  }

  const { error: uploadError } = await storageBucket.upload(objectPath, params.file, {
    contentType: params.file.type,
    upsert: false,
  });

  if (uploadError) {
    const lower = uploadError.message.toLowerCase();
    if (lower.includes('bucket') || lower.includes('not found')) {
      return {
        error:
          'The private "report-images" storage bucket is not configured on Supabase yet. Apply the Phase 3 SQL migration first.',
      };
    }
    return { error: uploadError.message };
  }

  params.onProgress?.(100);
  return { path: objectPath };
}

const SIGNED_URL_EXPIRES_SECONDS = 3600;
const SIGNED_URL_CACHE_TTL_MS = 45 * 60 * 1000;
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();
const inflightSignedUrls = new Map<string, Promise<string | null>>();

function getCachedSignedUrl(path: string): string | null {
  const cached = signedUrlCache.get(path);
  if (!cached) return null;
  if (Date.now() >= cached.expiresAt) {
    signedUrlCache.delete(path);
    return null;
  }
  return cached.url;
}

function setCachedSignedUrl(path: string, url: string): void {
  if (signedUrlCache.size > 300) {
    const oldestKey = signedUrlCache.keys().next().value;
    if (oldestKey) signedUrlCache.delete(oldestKey);
  }
  signedUrlCache.set(path, {
    url,
    expiresAt: Date.now() + SIGNED_URL_CACHE_TTL_MS,
  });
}

export async function getSignedReportImageUrl(
  path: string | null | undefined
): Promise<string | null> {
  if (!supabase || !path) return null;
  const cached = getCachedSignedUrl(path);
  if (cached) return cached;

  const inflight = inflightSignedUrls.get(path);
  if (inflight) return inflight;

  const request = (async () => {
    const { data, error } = await supabase.storage
      .from(REPORT_IMAGES_BUCKET)
      .createSignedUrl(path, SIGNED_URL_EXPIRES_SECONDS);
    if (error || !data?.signedUrl) return null;
    setCachedSignedUrl(path, data.signedUrl);
    return data.signedUrl;
  })().finally(() => {
    inflightSignedUrls.delete(path);
  });

  inflightSignedUrls.set(path, request);
  return request;
}

export async function getSignedReportImageUrls(
  paths: Array<string | null | undefined>
): Promise<Record<string, string | null>> {
  const result: Record<string, string | null> = {};
  if (!supabase) return result;

  const missing: string[] = [];
  for (const path of paths) {
    if (!path) continue;
    const cached = getCachedSignedUrl(path);
    if (cached) {
      result[path] = cached;
    } else if (!missing.includes(path)) {
      missing.push(path);
    }
  }

  if (missing.length === 0) return result;

  const bucket = supabase.storage.from(REPORT_IMAGES_BUCKET);
  if (missing.length > 1 && typeof bucket.createSignedUrls === 'function') {
    const { data, error } = await bucket.createSignedUrls(
      missing,
      SIGNED_URL_EXPIRES_SECONDS
    );
    if (!error && Array.isArray(data)) {
      for (const entry of data) {
        if (entry.path && entry.signedUrl && !entry.error) {
          setCachedSignedUrl(entry.path, entry.signedUrl);
          result[entry.path] = entry.signedUrl;
        }
      }
      for (const path of missing) {
        if (!(path in result)) result[path] = null;
      }
      return result;
    }
  }

  await Promise.all(
    missing.map(async (path) => {
      result[path] = await getSignedReportImageUrl(path);
    })
  );
  return result;
}

export async function deleteReportImages(paths: string[]): Promise<void> {
  const validPaths = paths.filter((p) => Boolean(p && p.trim()));
  if (!supabase || validPaths.length === 0) return;
  for (const path of validPaths) {
    signedUrlCache.delete(path);
  }
  await supabase.storage.from(REPORT_IMAGES_BUCKET).remove(validPaths);
}
