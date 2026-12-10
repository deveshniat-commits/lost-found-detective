import { supabase } from '../lib/supabase';
import type { ReportMatchItem, ReportType } from '../types';
import { getSignedReportImageUrl } from './storageService';

const MATCH_API_ENDPOINT =
  import.meta.env.VITE_MATCH_API_URL?.trim() || '/api/match-report';

function isMissingPhase6Error(error: { code?: string; message?: string } | null): boolean {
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

const PHASE6_MIGRATION_HINT =
  'Phase 6 matching tables/functions are not installed on Supabase yet. Apply supabase/migrations/202612100005_phase6_agentic_matching.sql in the Supabase SQL Editor.';

export async function getMyReportMatches(): Promise<{
  data: ReportMatchItem[];
  error: string | null;
  migrationMissing?: boolean;
}> {
  if (!supabase) {
    return { data: [], error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('get_my_report_matches');

  if (error) {
    if (isMissingPhase6Error(error)) {
      return {
        data: [],
        error: PHASE6_MIGRATION_HINT,
        migrationMissing: true,
      };
    }
    return { data: [], error: error.message };
  }

  const rows = Array.isArray(data) ? (data as ReportMatchItem[]) : [];
  const hydrated = await Promise.all(
    rows.map(async (row) => ({
      ...row,
      counterpart_main_image_url: await getSignedReportImageUrl(
        row.counterpart_main_image_path
      ),
    }))
  );

  return { data: hydrated, error: null };
}

export async function triggerReportMatching(params: {
  reportType: ReportType;
  reportId: string;
}): Promise<{
  matchesFound: number;
  error: string | null;
}> {
  if (!supabase) {
    return { matchesFound: 0, error: 'Supabase is not configured.' };
  }

  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (sessionErr || !accessToken) {
    return { matchesFound: 0, error: 'Authentication required to run matching.' };
  }

  try {
    const response = await fetch(MATCH_API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        report_type: params.reportType,
        report_id: params.reportId,
      }),
    });

    const contentType = response.headers.get('Content-Type') || '';
    if (!contentType.includes('application/json')) {
      return {
        matchesFound: 0,
        error: 'Server matching endpoint is not deployed at this origin yet.',
      };
    }

    const payload = (await response.json()) as {
      matches?: unknown[];
      error?: string;
    };

    if (!response.ok) {
      return {
        matchesFound: 0,
        error: payload.error || `Matching request failed (${response.status}).`,
      };
    }

    return {
      matchesFound: Array.isArray(payload.matches) ? payload.matches.length : 0,
      error: null,
    };
  } catch {
    return {
      matchesFound: 0,
      error: 'Unable to reach the server matching endpoint right now.',
    };
  }
}

export async function respondToMatch(
  matchId: string,
  decision: 'accepted' | 'rejected'
): Promise<{ error: string | null }> {
  if (!supabase) {
    return { error: 'Supabase is not configured.' };
  }

  const { error } = await supabase.rpc('respond_to_match', {
    p_match_id: matchId,
    p_decision: decision,
  });

  if (error) {
    return { error: error.message };
  }

  return { error: null };
}
