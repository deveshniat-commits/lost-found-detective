import { supabase } from '../lib/supabase';
import type { ReportAIAnalysis, ReportType } from '../types';

const AI_API_ENDPOINT =
  import.meta.env.VITE_AI_API_URL?.trim() || '/api/analyze-report';

function isMissingAITableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    msg.includes('could not find the table')
  );
}

export async function triggerReportAIAnalysis(params: {
  reportType: ReportType;
  reportId: string;
  forceRetry?: boolean;
}): Promise<{ analysis: ReportAIAnalysis | null; error: string | null }> {
  if (!supabase) {
    return { analysis: null, error: 'Supabase is not configured.' };
  }

  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (sessionErr || !accessToken) {
    return { analysis: null, error: 'Authentication required for AI analysis.' };
  }

  try {
    const response = await fetch(AI_API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        report_type: params.reportType,
        report_id: params.reportId,
        force_retry: Boolean(params.forceRetry),
      }),
    });

    const contentType = response.headers.get('Content-Type') || '';
    if (!contentType.includes('application/json')) {
      return {
        analysis: null,
        error:
          'Server AI endpoint is not deployed at this origin yet. Report was saved safely.',
      };
    }

    const payload = (await response.json()) as {
      analysis?: ReportAIAnalysis | null;
      error?: string;
    };

    if (!response.ok) {
      return {
        analysis: payload.analysis ?? null,
        error:
          payload.error ||
          `AI analysis failed (${response.status}). You can retry later from My Reports.`,
      };
    }

    return {
      analysis: payload.analysis ?? null,
      error: null,
    };
  } catch {
    return {
      analysis: null,
      error:
        'Unable to reach server AI analysis API right now. Your report is saved and analysis can be retried later.',
    };
  }
}

export async function getReportAIAnalysis(
  reportType: ReportType,
  reportId: string
): Promise<{
  data: ReportAIAnalysis | null;
  error: string | null;
  migrationMissing?: boolean;
}> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('report_ai_analyses')
    .select('*')
    .eq('report_type', reportType)
    .eq('report_id', reportId)
    .maybeSingle();

  if (error) {
    if (isMissingAITableError(error)) {
      return {
        data: null,
        migrationMissing: true,
        error:
          'Phase 5 AI analysis table (report_ai_analyses) is not created on Supabase yet.',
      };
    }
    return { data: null, error: error.message };
  }

  return { data: (data as ReportAIAnalysis | null) ?? null, error: null };
}

export async function getUserAIAnalyses(): Promise<{
  map: Map<string, ReportAIAnalysis>;
  error: string | null;
  migrationMissing?: boolean;
}> {
  const map = new Map<string, ReportAIAnalysis>();
  if (!supabase) {
    return { map, error: 'Supabase is not configured.' };
  }

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return { map, error: null };
  }

  const { data, error } = await supabase
    .from('report_ai_analyses')
    .select('*')
    .eq('user_id', userData.user.id)
    .order('updated_at', { ascending: false });

  if (error) {
    if (isMissingAITableError(error)) {
      return {
        map,
        migrationMissing: true,
        error: null,
      };
    }
    return { map, error: error.message };
  }

  for (const row of (data || []) as ReportAIAnalysis[]) {
    map.set(`${row.report_type}:${row.report_id}`, row);
  }

  return { map, error: null };
}
