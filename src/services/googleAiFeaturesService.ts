import { supabase } from '../lib/supabase';
import type { ItemCategory, ReportType } from '../types';

export interface SmartDraftSuggestion {
  item_name: string;
  category: ItemCategory;
  brand: string;
  colour: string;
  description: string;
  traits_or_characteristics: string;
  confidence: number;
}

export interface SmartSearchFilters {
  search: string;
  reportType: 'all' | ReportType;
  category: 'all' | ItemCategory;
  location: string;
  dateFrom: string;
  explanation: string;
}

export interface GeminiDetectiveMatch {
  id: string;
  case_id: string;
  report_type: ReportType;
  item_name: string;
  location_summary: string;
  event_date: string;
  match_score: number;
  reason: string;
  verification_tip: string;
}

export interface GeminiDetectiveResult {
  identification: {
    item_name: string;
    category: ItemCategory;
    brand: string | null;
    colour: string;
    summary: string;
    key_attributes: string[];
    google_search_query: string;
  };
  live_matches: GeminiDetectiveMatch[];
  evaluated_live_count: number;
  recovery_steps: string[];
  model?: string;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });
}

async function getOptionalAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token || null;
  } catch {
    return null;
  }
}

export async function generateSmartReportDraft(params: {
  file: File;
  reportType: ReportType;
}): Promise<{ draft: SmartDraftSuggestion | null; model?: string; error?: string }> {
  try {
    const accessToken = await getOptionalAccessToken();
    const imageBase64 = await fileToBase64(params.file);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch('/api/smart-draft', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        image_base64: imageBase64,
        image_mime_type: params.file.type,
        report_type: params.reportType,
      }),
    });

    const payload = (await response.json().catch(() => ({}))) as {
      draft?: SmartDraftSuggestion;
      model?: string;
      error?: string;
    };

    if (!response.ok || !payload.draft) {
      return {
        draft: null,
        error:
          payload.error || 'Google Gemini Smart Fill is unavailable right now.',
      };
    }

    return { draft: payload.draft, model: payload.model };
  } catch (err) {
    return {
      draft: null,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to reach Google Gemini Smart Fill.',
    };
  }
}

export async function parseSmartDiscoveryQuery(
  query: string
): Promise<{ filters: SmartSearchFilters | null; model?: string; error?: string }> {
  try {
    const response = await fetch('/api/smart-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });

    const payload = (await response.json().catch(() => ({}))) as {
      filters?: SmartSearchFilters;
      model?: string;
      error?: string;
    };

    if (!response.ok || !payload.filters) {
      return {
        filters: null,
        error: payload.error || 'Google Gemini search is unavailable right now.',
      };
    }

    return { filters: payload.filters, model: payload.model };
  } catch (err) {
    return {
      filters: null,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to reach Google Gemini search.',
    };
  }
}

export async function runGeminiDetectiveScan(params: {
  reportType: ReportType;
  itemName?: string;
  category?: string;
  location?: string;
  description?: string;
  file?: File | null;
}): Promise<{ data: GeminiDetectiveResult | null; error?: string }> {
  try {
    let imageBase64: string | undefined;
    let imageMimeType: string | undefined;

    if (params.file) {
      imageBase64 = await fileToBase64(params.file);
      imageMimeType = params.file.type;
    }

    const response = await fetch('/api/gemini-detective', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        report_type: params.reportType,
        item_name: params.itemName,
        category: params.category,
        location: params.location,
        description: params.description,
        image_base64: imageBase64,
        image_mime_type: imageMimeType,
      }),
    });

    const payload = (await response.json().catch(() => ({}))) as
      | (GeminiDetectiveResult & { error?: string })
      | { error?: string };

    if (!response.ok || !('identification' in payload)) {
      return {
        data: null,
        error:
          payload.error ||
          'Google Gemini Recovery Detective is unavailable right now.',
      };
    }

    return { data: payload };
  } catch (err) {
    return {
      data: null,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to reach Google Gemini Recovery Detective.',
    };
  }
}
