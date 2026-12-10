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

export async function generateSmartReportDraft(params: {
  file: File;
  reportType: ReportType;
}): Promise<{ draft: SmartDraftSuggestion | null; model?: string; error?: string }> {
  if (!supabase) {
    return { draft: null, error: 'Supabase session is not configured.' };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const accessToken = session?.access_token;
  if (!accessToken) {
    return { draft: null, error: 'Please sign in to use Google Gemini Smart Fill.' };
  }

  try {
    const imageBase64 = await fileToBase64(params.file);
    const response = await fetch('/api/smart-draft', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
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
