import { supabase } from '../lib/supabase';
import type {
  CreateSightingInput,
  ItemCategory,
  LiveReportStatus,
  PublicDiscoveryItem,
  PublicDiscoveryQuery,
  PublicDiscoveryResult,
  PublicReportDetail,
  ReportSighting,
  ReportType,
} from '../types';
import {
  getSignedReportImageUrl,
  getSignedReportImageUrls,
} from './storageService';
import { getPublicGuestReports } from './publicGuestReportService';

function isMissingPhase4Function(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === 'PGRST202' ||
    error.code === 'PGRST205' ||
    error.code === '42883' ||
    error.code === '42P01' ||
    msg.includes('could not find the function') ||
    msg.includes('could not find the table')
  );
}

const PHASE4_MIGRATION_HINT =
  'Phase 4 discovery database functions/tables are not installed on Supabase yet. Apply supabase/migrations/202612100003_phase4_discovery_sightings.sql in the Supabase SQL Editor.';

function mapDiscoveryRow(row: Record<string, unknown>): PublicDiscoveryItem {
  return {
    id: String(row.id),
    report_type: String(row.report_type) as ReportType,
    case_id: String(row.case_id),
    item_name: String(row.item_name),
    category: String(row.category) as ItemCategory,
    description: String(row.description),
    main_image_path: String(row.main_image_path ?? ''),
    main_image_url: null,
    brand: typeof row.brand === 'string' && row.brand ? row.brand : null,
    colour: String(row.colour ?? ''),
    location_summary: String(row.location_summary ?? ''),
    approx_latitude: Number(row.approx_latitude),
    approx_longitude: Number(row.approx_longitude),
    event_date: String(row.event_date),
    approximate_time: String(row.approximate_time ?? ''),
    status: String(row.status) as LiveReportStatus,
    created_at: String(row.created_at),
    distance_km:
      row.distance_km !== null && row.distance_km !== undefined
        ? Number(row.distance_km)
        : null,
  };
}

export async function searchPublicReports(
  query: PublicDiscoveryQuery = {}
): Promise<PublicDiscoveryResult> {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.max(1, Math.min(query.pageSize ?? 9, 50));

  if (!supabase) {
    return {
      items: [],
      totalCount: 0,
      page,
      pageSize,
      error: 'Supabase is not configured.',
    };
  }

  const { data, error } = await supabase.rpc('search_public_reports', {
    p_report_type: query.reportType ?? 'all',
    p_search: query.search?.trim() || null,
    p_category: query.category ?? 'all',
    p_location: query.location?.trim() || null,
    p_status: query.status ?? 'all',
    p_date_from: query.dateFrom || null,
    p_date_to: query.dateTo || null,
    p_sort: query.sort ?? 'newest',
    p_ref_lat: query.refLat ?? null,
    p_ref_lng: query.refLng ?? null,
    p_max_distance_km: query.maxDistanceKm ?? null,
    p_page: page,
    p_page_size: pageSize,
  });

  if (error) {
    if (isMissingPhase4Function(error)) {
      return {
        items: [],
        totalCount: 0,
        page,
        pageSize,
        error: PHASE4_MIGRATION_HINT,
        migrationMissing: true,
      };
    }
    return {
      items: [],
      totalCount: 0,
      page,
      pageSize,
      error: error.message || 'Unable to load public listings.',
    };
  }

  const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  const totalCount = rows.length > 0 ? Number(rows[0].total_count ?? rows.length) : 0;

  const mappedRows = rows.map(mapDiscoveryRow);
  const signedUrlMap =
    query.includeSignedUrls === false
      ? {}
      : await getSignedReportImageUrls(
          mappedRows.map((item) => item.main_image_path)
        );
  const items = mappedRows.map((item) => ({
    ...item,
    main_image_url: item.main_image_path
      ? signedUrlMap[item.main_image_path] ?? null
      : null,
  }));

  return {
    items,
    totalCount,
    page,
    pageSize,
    error: null,
  };
}

export async function getPublicReportDetail(
  reportType: ReportType,
  reportId: string
): Promise<{
  data: PublicReportDetail | null;
  error: string | null;
  migrationMissing?: boolean;
}> {
  const guestMatch = getPublicGuestReports().find(
    (g) => g.report_type === reportType && g.id === reportId
  );
  if (guestMatch) {
    return {
      data: {
        ...guestMatch,
        is_owner: false,
      },
      error: null,
    };
  }

  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('get_public_report_detail', {
    p_report_type: reportType,
    p_report_id: reportId,
  });

  if (error) {
    if (isMissingPhase4Function(error)) {
      return { data: null, error: PHASE4_MIGRATION_HINT, migrationMissing: true };
    }
    return { data: null, error: error.message };
  }

  const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  if (rows.length === 0) {
    return {
      data: null,
      error: 'Report not found or is not publicly available.',
    };
  }

  const row = rows[0];
  const mainImagePath = String(row.main_image_path ?? '');
  const mainImageUrl = await getSignedReportImageUrl(mainImagePath);

  return {
    data: {
      id: String(row.id),
      report_type: String(row.report_type) as ReportType,
      case_id: String(row.case_id),
      item_name: String(row.item_name),
      category: String(row.category) as ItemCategory,
      description: String(row.description),
      main_image_path: mainImagePath,
      main_image_url: mainImageUrl,
      brand: typeof row.brand === 'string' && row.brand ? row.brand : null,
      colour: String(row.colour ?? ''),
      location_summary: String(row.location_summary ?? ''),
      approx_latitude: Number(row.approx_latitude),
      approx_longitude: Number(row.approx_longitude),
      event_date: String(row.event_date),
      approximate_time: String(row.approximate_time ?? ''),
      status: String(row.status) as LiveReportStatus,
      created_at: String(row.created_at),
      is_owner: Boolean(row.is_owner),
    },
    error: null,
  };
}

export async function getRelatedPublicReports(
  reportType: ReportType,
  reportId: string,
  category: ItemCategory
): Promise<PublicDiscoveryItem[]> {
  const result = await searchPublicReports({
    category,
    page: 1,
    pageSize: 6,
  });

  if (result.error) return [];
  return result.items
    .filter((item) => !(item.id === reportId && item.report_type === reportType))
    .slice(0, 3);
}

export async function submitReportSighting(
  input: CreateSightingInput
): Promise<{ data: ReportSighting | null; error: string | null }> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) {
    return {
      data: null,
      error: 'Please sign in to submit a sighting.',
    };
  }

  // Never send reporter_id from frontend; DB trigger sets reporter_id := auth.uid()
  const { data, error } = await supabase
    .from('report_sightings')
    .insert({
      report_type: input.report_type,
      report_id: input.report_id,
      sighting_location: input.sighting_location.trim(),
      approx_latitude: input.approx_latitude ?? null,
      approx_longitude: input.approx_longitude ?? null,
      sighting_date: input.sighting_date,
      approximate_time: input.approximate_time.trim(),
      details: input.details.trim(),
    })
    .select('*')
    .single();

  if (error || !data) {
    if (isMissingPhase4Function(error)) {
      return { data: null, error: PHASE4_MIGRATION_HINT };
    }
    return { data: null, error: error?.message || 'Failed to submit sighting.' };
  }

  return { data: data as ReportSighting, error: null };
}

export async function getSightingsForReport(
  reportType: ReportType,
  reportId: string
): Promise<{ data: ReportSighting[]; error: string | null }> {
  if (!supabase) return { data: [], error: null };

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { data: [], error: null };

  const { data, error } = await supabase
    .from('report_sightings')
    .select('*')
    .eq('report_type', reportType)
    .eq('report_id', reportId)
    .order('created_at', { ascending: false });

  if (error) {
    if (isMissingPhase4Function(error)) return { data: [], error: null };
    return { data: [], error: error.message };
  }

  return { data: (data || []) as ReportSighting[], error: null };
}

export async function getSavedReportKeys(): Promise<Set<string>> {
  if (!supabase) return new Set();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return new Set();

  const { data, error } = await supabase
    .from('saved_reports')
    .select('report_type, report_id')
    .eq('user_id', userData.user.id);

  if (error || !Array.isArray(data)) return new Set();

  return new Set(
    data.map((row) => `${String(row.report_type)}:${String(row.report_id)}`)
  );
}

export async function toggleSavedReport(
  reportType: ReportType,
  reportId: string,
  currentlySaved: boolean
): Promise<{ saved: boolean; error: string | null }> {
  if (!supabase) {
    return { saved: currentlySaved, error: 'Supabase is not configured.' };
  }

  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) {
    return { saved: currentlySaved, error: 'Sign in to bookmark reports.' };
  }

  if (currentlySaved) {
    const { error } = await supabase
      .from('saved_reports')
      .delete()
      .eq('user_id', userData.user.id)
      .eq('report_type', reportType)
      .eq('report_id', reportId);

    if (error) {
      return { saved: currentlySaved, error: error.message };
    }
    return { saved: false, error: null };
  }

  const { error } = await supabase.from('saved_reports').insert({
    report_type: reportType,
    report_id: reportId,
  });

  if (error) {
    if (isMissingPhase4Function(error)) {
      return { saved: currentlySaved, error: PHASE4_MIGRATION_HINT };
    }
    return { saved: currentlySaved, error: error.message };
  }
  return { saved: true, error: null };
}
