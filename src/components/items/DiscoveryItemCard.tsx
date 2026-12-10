import { Bookmark, Calendar, Clock, MapPin, Tag } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PublicDiscoveryItem } from '../../types';
import { cn } from '../../utils/cn';
import {
  formatDisplayDate,
  getReportTypeLabel,
  getStatusBadgeVariant,
  getStatusLabel,
} from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Button, buttonClassNames } from '../ui/Button';
import { Card } from '../ui/Card';

interface DiscoveryItemCardProps {
  item: PublicDiscoveryItem;
  mode: 'grid' | 'list';
  isAuthenticated: boolean;
  isSaved: boolean;
  onToggleBookmark: (item: PublicDiscoveryItem) => void;
}

export function DiscoveryItemCard({
  item,
  mode,
  isAuthenticated,
  isSaved,
  onToggleBookmark,
}: DiscoveryItemCardProps) {
  const detailPath = `/items/${item.report_type}/${item.id}`;
  const statusVariant = getStatusBadgeVariant(item.status);

  if (mode === 'list') {
    return (
      <Card padding="sm" hoverable>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <img
              src={item.main_image_url || '/samples/placeholder-item.svg'}
              alt={item.item_name}
              className="h-24 w-32 shrink-0 rounded-xl border border-slate-200 bg-slate-100 object-cover"
            />
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={item.report_type === 'lost' ? 'rose' : 'emerald'}
                  dot
                >
                  {getReportTypeLabel(item.report_type)}
                </Badge>
                <Badge variant="navy" className="font-mono">
                  {item.case_id}
                </Badge>
                <Badge variant={statusVariant}>{getStatusLabel(item.status)}</Badge>
              </div>
              <h2 className="truncate text-base font-semibold text-slate-900">
                {item.item_name}
              </h2>
              <p className="line-clamp-1 text-sm text-slate-600">{item.description}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                  {item.location_summary}
                  {item.distance_km !== null ? ` (${item.distance_km} km)` : ''}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  {formatDisplayDate(item.event_date)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isAuthenticated && (
              <Button
                type="button"
                variant={isSaved ? 'violet' : 'outline'}
                size="sm"
                aria-label={isSaved ? 'Remove bookmark' : 'Bookmark report'}
                aria-pressed={isSaved}
                onClick={() => onToggleBookmark(item)}
              >
                <Bookmark
                  className="h-4 w-4"
                  fill={isSaved ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
              </Button>
            )}
            <Link
              to={detailPath}
              className={buttonClassNames({ variant: 'primary', size: 'sm' })}
            >
              View Details
            </Link>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card hoverable padding="none" className="flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <img
          src={item.main_image_url || '/samples/placeholder-item.svg'}
          alt={item.item_name}
          className="h-full w-full object-cover"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <Badge
            variant={item.report_type === 'lost' ? 'rose' : 'emerald'}
            dot
          >
            {getReportTypeLabel(item.report_type)}
          </Badge>
          <Badge variant="navy" className="font-mono">
            {item.case_id}
          </Badge>
        </div>

        {isAuthenticated && (
          <button
            type="button"
            aria-label={isSaved ? 'Remove bookmark' : 'Bookmark report'}
            aria-pressed={isSaved}
            onClick={() => onToggleBookmark(item)}
            className={cn(
              'absolute top-3 right-3 rounded-lg p-2 shadow-sm transition-colors cursor-pointer',
              isSaved
                ? 'bg-violet-600 text-white'
                : 'bg-white/95 text-slate-700 hover:bg-white'
            )}
          >
            <Bookmark
              className="h-4 w-4"
              fill={isSaved ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
            <Tag className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            {item.category}
            {item.brand ? ` • ${item.brand}` : ''}
          </span>
          <Badge variant={statusVariant}>{getStatusLabel(item.status)}</Badge>
        </div>

        <h2 className="line-clamp-1 text-base font-semibold text-slate-900">
          {item.item_name}
        </h2>
        <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-slate-600">
          {item.description}
        </p>

        <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3.5 text-xs text-slate-600">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden="true" />
              <span className="truncate">{item.location_summary}</span>
            </span>
            {item.distance_km !== null && (
              <span className="shrink-0 font-semibold text-blue-600">
                {item.distance_km} km
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {formatDisplayDate(item.event_date)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {item.approximate_time}
            </span>
          </div>
        </div>

        <Link
          to={detailPath}
          className={buttonClassNames({
            variant: 'outline',
            size: 'sm',
            fullWidth: true,
            className: 'mt-4',
          })}
        >
          View Item Details
        </Link>
      </div>
    </Card>
  );
}
