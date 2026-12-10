import type { BadgeVariant } from '../components/ui/Badge';
import type { LiveReportStatus, ReportStatus, ReportType } from '../types';

export const STATUS_BADGE_MAP: Record<LiveReportStatus, BadgeVariant> = {
  open: 'blue',
  under_review: 'amber',
  matched_pending_verification: 'violet',
  recovered: 'emerald',
  closed: 'neutral',
};

export function getStatusBadgeVariant(status: LiveReportStatus): BadgeVariant {
  return STATUS_BADGE_MAP[status] ?? 'neutral';
}

export function formatDisplayDate(dateString: string): string {
  if (!dateString) return 'Date not specified';
  const parsed = new Date(
    dateString.includes('T') ? dateString : `${dateString}T00:00:00`
  );
  if (Number.isNaN(parsed.getTime())) return dateString;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

export function getStatusLabel(status: ReportStatus | LiveReportStatus): string {
  switch (status) {
    case 'active':
      return 'Open Listing';
    case 'open':
      return 'Open';
    case 'under_review':
      return 'Under Review';
    case 'pending_verification':
    case 'matched_pending_verification':
      return 'Pending Verification';
    case 'resolved':
      return 'Resolved';
    case 'recovered':
      return 'Recovered';
    case 'closed':
      return 'Closed';
  }
}

export function getReportTypeLabel(type: ReportType): string {
  return type === 'lost' ? 'Lost Item' : 'Found Item';
}
