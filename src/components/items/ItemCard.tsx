import { Calendar, Clock, MapPin, Tag } from 'lucide-react';
import type { ItemReport } from '../../types';
import { formatDisplayDate, getReportTypeLabel, getStatusLabel } from '../../utils/formatters';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface ItemCardProps {
  item: ItemReport;
  onViewDetails: (item: ItemReport) => void;
}

const STATUS_BADGE_MAP: Record<ItemReport['status'], BadgeVariant> = {
  active: 'blue',
  under_review: 'amber',
  pending_verification: 'violet',
  resolved: 'emerald',
};

export function ItemCard({ item, onViewDetails }: ItemCardProps) {
  return (
    <Card hoverable padding="none" className="flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <img
          src={item.imageUrl}
          alt={item.imageAlt}
          className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
        />
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <Badge variant={item.type === 'lost' ? 'rose' : 'emerald'} dot>
            {getReportTypeLabel(item.type)}
          </Badge>
          <Badge variant={item.isSample ? 'navy' : 'violet'}>
            {item.isSample ? 'Sample Data' : 'Your Demo Report'}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
            <Tag className="h-3.5 w-3.5 text-slate-400" />
            {item.category}
          </span>
          <Badge variant={STATUS_BADGE_MAP[item.status]}>
            {getStatusLabel(item.status)}
          </Badge>
        </div>

        <h3 className="line-clamp-1 text-base font-semibold text-slate-900">
          {item.itemName}
        </h3>
        <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-slate-600">
          {item.description}
        </p>

        <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3.5 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" />
            <span className="truncate">{item.location}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {formatDisplayDate(item.date)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              {item.approximateTime}
            </span>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          fullWidth
          className="mt-4"
          onClick={() => onViewDetails(item)}
        >
          View Details
        </Button>
      </div>
    </Card>
  );
}
