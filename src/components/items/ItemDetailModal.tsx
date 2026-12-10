import { useState } from 'react';
import { Calendar, Clock, MapPin, ShieldAlert, Tag, User } from 'lucide-react';
import type { ItemReport } from '../../types';
import { formatDisplayDate, getReportTypeLabel, getStatusLabel } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { DemoBanner } from '../ui/DemoBanner';
import { Modal } from '../ui/Modal';

interface ItemDetailModalProps {
  item: ItemReport | null;
  onClose: () => void;
}

export function ItemDetailModal({ item, onClose }: ItemDetailModalProps) {
  const [showContactPreview, setShowContactPreview] = useState(false);

  const handleClose = () => {
    setShowContactPreview(false);
    onClose();
  };

  return (
    <Modal
      open={Boolean(item)}
      onClose={handleClose}
      title={item?.itemName ?? 'Item Details'}
      description={
        item
          ? `${item.isSample ? 'Illustrative sample listing' : 'Local Phase 1 demo submission'} • ID ${item.id}`
          : undefined
      }
      maxWidthClass="max-w-2xl"
    >
      {item && (
        <div className="space-y-5">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <img
              src={item.imageUrl}
              alt={item.imageAlt}
              className="aspect-video w-full object-cover"
            />
            <div className="absolute top-3 left-3 flex flex-wrap gap-2">
              <Badge variant={item.type === 'lost' ? 'rose' : 'emerald'} dot>
                {getReportTypeLabel(item.type)}
              </Badge>
              <Badge variant={item.isSample ? 'navy' : 'violet'}>
                {item.isSample ? 'Sample Listing' : 'Local Demo Submission'}
              </Badge>
              <Badge variant="blue">{getStatusLabel(item.status)}</Badge>
            </div>
          </div>

          <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 text-sm">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {item.type === 'lost' ? 'Last Seen Location' : 'Found Location'}
                </p>
                <p className="font-medium text-slate-900">{item.location}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-sm">
              <Tag className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" />
              <div>
                <p className="text-xs font-medium text-slate-500">Category</p>
                <p className="font-medium text-slate-900">{item.category}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-sm">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <p className="text-xs font-medium text-slate-500">Date &amp; Time</p>
                <p className="font-medium text-slate-900">
                  {formatDisplayDate(item.date)} ({item.approximateTime})
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-sm">
              <User className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <p className="text-xs font-medium text-slate-500">Listed By</p>
                <p className="font-medium text-slate-900">{item.reportedBy}</p>
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900">Description</h4>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              {item.description}
            </p>
          </div>

          {item.additionalNotes && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Clock className="h-4 w-4 text-violet-600" />
                {item.type === 'lost' ? 'Identifying Features' : 'Finder Observations'}
              </h4>
              <p className="mt-1 text-sm text-slate-600">{item.additionalNotes}</p>
            </div>
          )}

          {showContactPreview && (
            <DemoBanner
              variant="violet"
              title="Backend Messaging Not Connected Yet (Phase 1)"
              message="In later phases, verified users will exchange masked handover messages and ownership verification prompts here. In Phase 1, listings use local demo data only."
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldAlert className="h-4 w-4 text-slate-400" />
              <span>AI similarity scoring will be integrated in Phase 2+.</span>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={handleClose}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => setShowContactPreview(true)}
              >
                {item.type === 'found'
                  ? 'Request Claim Info (Demo)'
                  : 'Report Sighting (Demo)'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
