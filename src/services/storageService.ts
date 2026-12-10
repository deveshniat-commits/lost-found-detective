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

export async function getSignedReportImageUrl(
  path: string | null | undefined
): Promise<string | null> {
  if (!supabase || !path) return null;
  const { data, error } = await supabase.storage
    .from(REPORT_IMAGES_BUCKET)
    .createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function deleteReportImages(paths: string[]): Promise<void> {
  const validPaths = paths.filter((p) => Boolean(p && p.trim()));
  if (!supabase || validPaths.length === 0) return;
  await supabase.storage.from(REPORT_IMAGES_BUCKET).remove(validPaths);
}
