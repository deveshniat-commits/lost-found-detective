import { supabase } from '../lib/supabase';
import type {
  CreateFoundReportInput,
  CreateLostReportInput,
  FoundReport,
  ItemCategory,
  LiveReport,
  LiveReportStatus,
  LostReport,
  PublicReportListing,
  ReportAIAnalysis,
  ReportType,
  UpdateReportInput,
} from '../types';
import { triggerReportAIAnalysis } from './aiAnalysisService';
import { broadcastLiveReportsUpdated } from './publicGuestReportService';
import {
  deleteReportImages,
  getSignedReportImageUrls,
  uploadReportImage,
} from './storageService';

export interface ServiceResult<T> {
  data: T | null;
  error: string | null;
  migrationMissing?: boolean;
  aiAnalysis?: ReportAIAnalysis | null;
  aiAnalysisError?: string | null;
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('could not find the function')
  );
}

function migrationMissingMessage(): string {
  return 'Phase 3 database tables/functions are not installed on Supabase yet. Apply supabase/migrations/202612100002_create_lost_found_reports.sql in the Supabase SQL Editor.';
}

async function getAuthenticatedUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user.id;
}

async function hydrateReportImageUrls<T extends { main_image_path: string; additional_image_paths: string[] }>(
  row: T
): Promise<T & { main_image_url: string | null; additional_image_urls: string[] }> {
  const additionalPaths = row.additional_image_paths || [];
  const urlMap = await getSignedReportImageUrls([
    row.main_image_path,
    ...additionalPaths,
  ]);
  const mainUrl = row.main_image_path ? urlMap[row.main_image_path] ?? null : null;
  const additionalUrls = additionalPaths
    .map((p) => urlMap[p] ?? null)
    .filter((u): u is string => Boolean(u));
  return {
    ...row,
    main_image_url: mainUrl,
    additional_image_urls: additionalUrls,
  };
}

function mapLostRow(row: Record<string, unknown>): LostReport {
  return {
    id: String(row.id),
    case_id: String(row.case_id),
    user_id: String(row.user_id),
    report_type: 'lost',
    item_name: String(row.item_name),
    category: String(row.category) as ItemCategory,
    description: String(row.description),
    main_image_path: String(row.main_image_path),
    additional_image_paths: Array.isArray(row.additional_image_paths)
      ? row.additional_image_paths.map(String)
      : [],
    brand: typeof row.brand === 'string' && row.brand ? row.brand : null,
    colour: String(row.colour),
    distinguishing_features: String(row.distinguishing_features),
    last_seen_location: String(row.last_seen_location),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    date_lost: String(row.date_lost),
    approximate_time: String(row.approximate_time),
    additional_notes:
      typeof row.additional_notes === 'string' && row.additional_notes
        ? row.additional_notes
        : null,
    status: String(row.status) as LiveReportStatus,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapFoundRow(row: Record<string, unknown>): FoundReport {
  return {
    id: String(row.id),
    case_id: String(row.case_id),
    user_id: String(row.user_id),
    report_type: 'found',
    item_name: String(row.item_name),
    category: String(row.category) as ItemCategory,
    description: String(row.description),
    main_image_path: String(row.main_image_path),
    additional_image_paths: Array.isArray(row.additional_image_paths)
      ? row.additional_image_paths.map(String)
      : [],
    brand: typeof row.brand === 'string' && row.brand ? row.brand : null,
    colour: String(row.colour),
    visible_characteristics: String(row.visible_characteristics),
    found_location: String(row.found_location),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    date_found: String(row.date_found),
    approximate_time: String(row.approximate_time),
    additional_observations:
      typeof row.additional_observations === 'string' && row.additional_observations
        ? row.additional_observations
        : null,
    status: String(row.status) as LiveReportStatus,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

async function uploadReportPhotoSet(params: {
  userId: string;
  reportType: ReportType;
  mainFile: File;
  additionalFiles: File[];
  onProgress?: (percent: number, label: string) => void;
}): Promise<
  | { mainPath: string; additionalPaths: string[]; error?: never }
  | { mainPath?: never; additionalPaths?: never; error: string }
> {
  const totalCount = 1 + params.additionalFiles.length;
  const uploadedPaths: string[] = [];

  const mainRes = await uploadReportImage({
    userId: params.userId,
    reportType: params.reportType,
    file: params.mainFile,
    onProgress: (p) =>
      params.onProgress?.(
        Math.round(p / totalCount),
        `Uploading main photo (1/${totalCount})...`
      ),
  });

  if (mainRes.error || !mainRes.path) {
    return { error: mainRes.error || 'Failed to upload main photograph.' };
  }
  uploadedPaths.push(mainRes.path);

  const additionalFiles = params.additionalFiles;
  if (additionalFiles.length === 0) {
    return { mainPath: mainRes.path, additionalPaths: [] };
  }

  let completedAdditional = 0;
  const additionalResults = await Promise.all(
    additionalFiles.map((file) =>
      uploadReportImage({
        userId: params.userId,
        reportType: params.reportType,
        file,
        onProgress: (p) => {
          const overall =
            ((1 + completedAdditional + p / 100) / totalCount) * 100;
          params.onProgress?.(
            Math.min(99, Math.round(overall)),
            `Uploading additional photos (${additionalFiles.length})...`
          );
        },
      }).then((res) => {
        if (!res.error && res.path) {
          completedAdditional += 1;
        }
        return res;
      })
    )
  );

  const succeededAdditional = additionalResults
    .map((r) => r.path)
    .filter((p): p is string => Boolean(p));
  const firstFailure = additionalResults.find((r) => r.error || !r.path);

  if (firstFailure) {
    // Clean up already uploaded images so storage doesn't leak orphans on failure
    await deleteReportImages([...uploadedPaths, ...succeededAdditional]);
    return { error: firstFailure.error || 'Failed to upload additional photograph.' };
  }

  return { mainPath: mainRes.path, additionalPaths: succeededAdditional };
}

function buildReportDbPayload(
  type: ReportType,
  fields: {
    item_name: string;
    category: ItemCategory;
    description: string;
    main_image_path: string;
    additional_image_paths: string[];
    brand?: string | null;
    colour: string;
    traits_or_characteristics: string;
    location_label: string;
    latitude: number;
    longitude: number;
    event_date: string;
    approximate_time: string;
    notes_or_observations?: string | null;
  }
): Record<string, unknown> {
  const common = {
    item_name: fields.item_name.trim(),
    category: fields.category,
    description: fields.description.trim(),
    main_image_path: fields.main_image_path,
    additional_image_paths: fields.additional_image_paths,
    brand: fields.brand?.trim() || null,
    colour: fields.colour.trim(),
    latitude: fields.latitude,
    longitude: fields.longitude,
    approximate_time: fields.approximate_time.trim(),
  };

  if (type === 'lost') {
    return {
      ...common,
      distinguishing_features: fields.traits_or_characteristics.trim(),
      last_seen_location: fields.location_label.trim(),
      date_lost: fields.event_date,
      additional_notes: fields.notes_or_observations?.trim() || null,
    };
  }

  return {
    ...common,
    visible_characteristics: fields.traits_or_characteristics.trim(),
    found_location: fields.location_label.trim(),
    date_found: fields.event_date,
    additional_observations: fields.notes_or_observations?.trim() || null,
  };
}

export async function createLostReport(
  input: CreateLostReportInput,
  onProgress?: (percent: number, label: string) => void
): Promise<ServiceResult<LostReport>> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { data: null, error: 'You must be signed in to submit a lost report.' };
  }

  if (
    !Number.isFinite(input.latitude) ||
    input.latitude < -90 ||
    input.latitude > 90 ||
    !Number.isFinite(input.longitude) ||
    input.longitude < -180 ||
    input.longitude > 180
  ) {
    return {
      data: null,
      error: 'Invalid coordinates: latitude must be -90..90 and longitude must be -180..180.',
    };
  }

  const uploadResult = await uploadReportPhotoSet({
    userId,
    reportType: 'lost',
    mainFile: input.main_image_file,
    additionalFiles: input.additional_image_files || [],
    onProgress,
  });

  if (uploadResult.error || !uploadResult.mainPath) {
    return { data: null, error: uploadResult.error || 'Image upload failed.' };
  }

  onProgress?.(95, 'Saving lost report record...');

  // Never send user_id, case_id, or status from frontend; DB triggers enforce them safely.
  const { data, error } = await supabase
    .from('lost_reports')
    .insert(
      buildReportDbPayload('lost', {
        item_name: input.item_name,
        category: input.category,
        description: input.description,
        main_image_path: uploadResult.mainPath,
        additional_image_paths: uploadResult.additionalPaths,
        brand: input.brand,
        colour: input.colour,
        traits_or_characteristics: input.distinguishing_features,
        location_label: input.last_seen_location,
        latitude: input.latitude,
        longitude: input.longitude,
        event_date: input.date_lost,
        approximate_time: input.approximate_time,
        notes_or_observations: input.additional_notes,
      })
    )
    .select('*')
    .single();

  if (error || !data) {
    await deleteReportImages([uploadResult.mainPath, ...uploadResult.additionalPaths]);
    if (isMissingTableError(error)) {
      return { data: null, error: migrationMissingMessage(), migrationMissing: true };
    }
    return { data: null, error: error?.message || 'Failed to save lost report.' };
  }

  onProgress?.(98, 'Triggering server-side AI analysis...');
  const hydrated = await hydrateReportImageUrls(
    mapLostRow(data as Record<string, unknown>)
  );

  // Trigger Gemini AI analysis automatically; never fail report creation if AI is unavailable.
  const aiResult = await triggerReportAIAnalysis({
    reportType: 'lost',
    reportId: hydrated.id,
  });

  broadcastLiveReportsUpdated();
  onProgress?.(100, 'Complete');
  return {
    data: hydrated,
    error: null,
    aiAnalysis: aiResult.analysis,
    aiAnalysisError: aiResult.error,
  };
}

export async function createFoundReport(
  input: CreateFoundReportInput,
  onProgress?: (percent: number, label: string) => void
): Promise<ServiceResult<FoundReport>> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { data: null, error: 'You must be signed in to submit a found report.' };
  }

  if (
    !Number.isFinite(input.latitude) ||
    input.latitude < -90 ||
    input.latitude > 90 ||
    !Number.isFinite(input.longitude) ||
    input.longitude < -180 ||
    input.longitude > 180
  ) {
    return {
      data: null,
      error: 'Invalid coordinates: latitude must be -90..90 and longitude must be -180..180.',
    };
  }

  const uploadResult = await uploadReportPhotoSet({
    userId,
    reportType: 'found',
    mainFile: input.main_image_file,
    additionalFiles: input.additional_image_files || [],
    onProgress,
  });

  if (uploadResult.error || !uploadResult.mainPath) {
    return { data: null, error: uploadResult.error || 'Image upload failed.' };
  }

  onProgress?.(95, 'Saving found report record...');

  const { data, error } = await supabase
    .from('found_reports')
    .insert(
      buildReportDbPayload('found', {
        item_name: input.item_name,
        category: input.category,
        description: input.description,
        main_image_path: uploadResult.mainPath,
        additional_image_paths: uploadResult.additionalPaths,
        brand: input.brand,
        colour: input.colour,
        traits_or_characteristics: input.visible_characteristics,
        location_label: input.found_location,
        latitude: input.latitude,
        longitude: input.longitude,
        event_date: input.date_found,
        approximate_time: input.approximate_time,
        notes_or_observations: input.additional_observations,
      })
    )
    .select('*')
    .single();

  if (error || !data) {
    await deleteReportImages([uploadResult.mainPath, ...uploadResult.additionalPaths]);
    if (isMissingTableError(error)) {
      return { data: null, error: migrationMissingMessage(), migrationMissing: true };
    }
    return { data: null, error: error?.message || 'Failed to save found report.' };
  }

  onProgress?.(98, 'Triggering server-side AI analysis...');
  const hydrated = await hydrateReportImageUrls(
    mapFoundRow(data as Record<string, unknown>)
  );

  // Trigger Gemini AI analysis automatically; never fail report creation if AI is unavailable.
  const aiResult = await triggerReportAIAnalysis({
    reportType: 'found',
    reportId: hydrated.id,
  });

  broadcastLiveReportsUpdated();
  onProgress?.(100, 'Complete');
  return {
    data: hydrated,
    error: null,
    aiAnalysis: aiResult.analysis,
    aiAnalysisError: aiResult.error,
  };
}

export async function getUserLostReports(): Promise<ServiceResult<LostReport[]>> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { data: null, error: 'Not authenticated.' };
  }

  const { data, error } = await supabase
    .from('lost_reports')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    if (isMissingTableError(error)) {
      return { data: [], error: migrationMissingMessage(), migrationMissing: true };
    }
    return { data: null, error: error.message };
  }

  const hydrated = await Promise.all(
    (data || []).map((row) => hydrateReportImageUrls(mapLostRow(row as Record<string, unknown>)))
  );
  return { data: hydrated, error: null };
}

export async function getUserFoundReports(): Promise<ServiceResult<FoundReport[]>> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { data: null, error: 'Not authenticated.' };
  }

  const { data, error } = await supabase
    .from('found_reports')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    if (isMissingTableError(error)) {
      return { data: [], error: migrationMissingMessage(), migrationMissing: true };
    }
    return { data: null, error: error.message };
  }

  const hydrated = await Promise.all(
    (data || []).map((row) => hydrateReportImageUrls(mapFoundRow(row as Record<string, unknown>)))
  );
  return { data: hydrated, error: null };
}

export async function getReportById(
  type: ReportType,
  id: string
): Promise<ServiceResult<LiveReport>> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const table = type === 'lost' ? 'lost_reports' : 'found_reports';
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) {
      return { data: null, error: migrationMissingMessage(), migrationMissing: true };
    }
    return { data: null, error: error.message };
  }

  if (!data) {
    return { data: null, error: 'Report not found or you do not have permission to view it.' };
  }

  const mapped =
    type === 'lost'
      ? mapLostRow(data as Record<string, unknown>)
      : mapFoundRow(data as Record<string, unknown>);
  const hydrated = await hydrateReportImageUrls(mapped);
  return { data: hydrated, error: null };
}

export async function updateOwnReport(
  type: ReportType,
  id: string,
  input: UpdateReportInput,
  onProgress?: (percent: number, label: string) => void
): Promise<ServiceResult<LiveReport>> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { data: null, error: 'You must be signed in to edit a report.' };
  }

  const existing = await getReportById(type, id);
  if (existing.error || !existing.data) {
    return { data: null, error: existing.error || 'Report not found.' };
  }

  let nextMainPath = existing.data.main_image_path;
  const newlyUploaded: string[] = [];
  const toDeleteAfterSave: string[] = [];

  if (input.new_main_image_file) {
    const res = await uploadReportImage({
      userId,
      reportType: type,
      file: input.new_main_image_file,
      onProgress: (p) => onProgress?.(Math.round(p * 0.5), 'Uploading replacement main photo...'),
    });
    if (res.error || !res.path) {
      return { data: null, error: res.error || 'Main photo upload failed.' };
    }
    newlyUploaded.push(res.path);
    toDeleteAfterSave.push(existing.data.main_image_path);
    nextMainPath = res.path;
  }

  const keptAdditional =
    input.kept_additional_image_paths ?? existing.data.additional_image_paths;
  for (const oldPath of existing.data.additional_image_paths) {
    if (!keptAdditional.includes(oldPath)) {
      toDeleteAfterSave.push(oldPath);
    }
  }

  const newAdditionalFiles = input.new_additional_image_files || [];
  let uploadedAdditional: string[] = [];
  if (newAdditionalFiles.length > 0) {
    const results = await Promise.all(
      newAdditionalFiles.map((file) =>
        uploadReportImage({
          userId,
          reportType: type,
          file,
          onProgress: (p) =>
            onProgress?.(
              50 + Math.round(p * 0.4),
              `Uploading additional photos (${newAdditionalFiles.length})...`
            ),
        })
      )
    );
    const succeeded = results
      .map((r) => r.path)
      .filter((p): p is string => Boolean(p));
    const failure = results.find((r) => r.error || !r.path);
    if (failure) {
      await deleteReportImages([...newlyUploaded, ...succeeded]);
      return { data: null, error: failure.error || 'Additional photo upload failed.' };
    }
    newlyUploaded.push(...succeeded);
    uploadedAdditional = succeeded;
  }

  const nextAdditionalPaths = [...keptAdditional, ...uploadedAdditional];

  onProgress?.(95, 'Saving report updates...');

  const table = type === 'lost' ? 'lost_reports' : 'found_reports';
  const payload = buildReportDbPayload(type, {
    item_name: input.item_name,
    category: input.category,
    description: input.description,
    main_image_path: nextMainPath,
    additional_image_paths: nextAdditionalPaths,
    brand: input.brand,
    colour: input.colour,
    traits_or_characteristics: input.traits_or_characteristics,
    location_label: input.location_label,
    latitude: input.latitude,
    longitude: input.longitude,
    event_date: input.event_date,
    approximate_time: input.approximate_time,
    notes_or_observations: input.notes_or_observations,
  });

  const { data, error } = await supabase
    .from(table)
    .update(payload)
    .eq('id', id)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error || !data) {
    await deleteReportImages(newlyUploaded);
    return { data: null, error: error?.message || 'Failed to update report.' };
  }

  await deleteReportImages(toDeleteAfterSave);
  broadcastLiveReportsUpdated();
  onProgress?.(100, 'Complete');

  const mapped =
    type === 'lost'
      ? mapLostRow(data as Record<string, unknown>)
      : mapFoundRow(data as Record<string, unknown>);
  broadcastLiveReportsUpdated();
  return { data: await hydrateReportImageUrls(mapped), error: null };
}

export async function deleteOwnReport(
  type: ReportType,
  id: string
): Promise<ServiceResult<boolean>> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { data: null, error: 'You must be signed in to delete a report.' };
  }

  const existing = await getReportById(type, id);
  const pathsToDelete = existing.data
    ? [existing.data.main_image_path, ...existing.data.additional_image_paths]
    : [];

  const table = type === 'lost' ? 'lost_reports' : 'found_reports';
  const { error } = await supabase
    .from(table)
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) {
    return { data: null, error: error.message };
  }

  await deleteReportImages(pathsToDelete);
  broadcastLiveReportsUpdated();
  return { data: true, error: null };
}

export async function updateReportStatus(
  type: ReportType,
  id: string,
  nextStatus: LiveReportStatus
): Promise<ServiceResult<LiveReport>> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { data: null, error: 'You must be signed in to update report status.' };
  }

  // Enforce recovery workflow security client-side in addition to DB trigger
  if (nextStatus === 'recovered') {
    const current = await getReportById(type, id);
    if (
      !current.data ||
      current.data.status !== 'matched_pending_verification'
    ) {
      return {
        data: null,
        error:
          'Items cannot be marked recovered without completing the match verification workflow.',
      };
    }
  }

  if (nextStatus !== 'open' && nextStatus !== 'closed' && nextStatus !== 'recovered') {
    return {
      data: null,
      error: 'This status transition is restricted to automated review workflows.',
    };
  }

  const table = type === 'lost' ? 'lost_reports' : 'found_reports';
  const { data, error } = await supabase
    .from(table)
    .update({ status: nextStatus })
    .eq('id', id)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error || !data) {
    return { data: null, error: error?.message || 'Failed to update report status.' };
  }

  const mapped =
    type === 'lost'
      ? mapLostRow(data as Record<string, unknown>)
      : mapFoundRow(data as Record<string, unknown>);
  broadcastLiveReportsUpdated();
  return { data: await hydrateReportImageUrls(mapped), error: null };
}

export async function getPublicListings(): Promise<
  ServiceResult<PublicReportListing[]>
> {
  if (!supabase) {
    return { data: [], error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('get_public_report_listings');

  if (error) {
    if (isMissingTableError(error)) {
      return { data: [], error: migrationMissingMessage(), migrationMissing: true };
    }
    return { data: [], error: error.message };
  }

  return {
    data: (data || []) as PublicReportListing[],
    error: null,
  };
}
