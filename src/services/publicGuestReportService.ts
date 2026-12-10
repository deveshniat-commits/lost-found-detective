import type { ItemCategory, PublicDiscoveryItem, ReportType } from '../types';

const STORAGE_KEY = 'lfd_public_community_reports';
const BROADCAST_CHANNEL_NAME = 'lfd-live-reports';

export interface PublicGuestReportInput {
  report_type: ReportType;
  item_name: string;
  category: ItemCategory;
  description: string;
  brand?: string;
  colour: string;
  location_summary: string;
  approx_latitude: number;
  approx_longitude: number;
  event_date: string;
  approximate_time: string;
}

export function broadcastLiveReportsUpdated(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('lfd:reports-updated'));
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    channel.postMessage({ type: 'reports-updated', at: Date.now() });
    channel.close();
  }
}

export function getPublicGuestReports(): PublicDiscoveryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as PublicDiscoveryItem[]) : [];
  } catch {
    return [];
  }
}

export function savePublicGuestReport(
  input: PublicGuestReportInput
): PublicDiscoveryItem {
  const year = new Date().getFullYear();
  const existing = getPublicGuestReports();
  const prefix = input.report_type === 'lost' ? 'PUB-L' : 'PUB-F';
  const seq = String(existing.length + 1).padStart(4, '0');
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `pub-${Date.now()}`;

  const created: PublicDiscoveryItem = {
    id,
    report_type: input.report_type,
    case_id: `${prefix}-${year}-${seq}`,
    item_name: input.item_name.trim(),
    category: input.category,
    description: input.description.trim(),
    main_image_path: '',
    main_image_url: '/samples/placeholder-item.svg',
    brand: input.brand?.trim() || null,
    colour: input.colour.trim(),
    location_summary: input.location_summary.trim(),
    approx_latitude: Number(input.approx_latitude.toFixed(3)),
    approx_longitude: Number(input.approx_longitude.toFixed(3)),
    event_date: input.event_date,
    approximate_time: input.approximate_time,
    status: 'open',
    created_at: new Date().toISOString(),
    distance_km: null,
  };

  if (typeof window !== 'undefined') {
    const next = [created, ...existing].slice(0, 25);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    broadcastLiveReportsUpdated();
  }

  return created;
}
