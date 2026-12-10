import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Languages,
  Loader2,
  MapPin,
  Navigation,
  Palette,
  Search,
  Send,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { LocationPicker } from '../../components/maps/LocationPicker';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button, buttonClassNames } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormField, TextArea, TextInput } from '../../components/ui/FormFields';
import { useAuth } from '../../context/AuthContext';
import {
  getPublicReportDetail,
  getRelatedPublicReports,
  getSavedReportKeys,
  getSightingsForReport,
  submitReportSighting,
  toggleSavedReport,
} from '../../services/discoveryService';
import type {
  LiveReportStatus,
  PublicDiscoveryItem,
  PublicReportDetail,
  ReportSighting,
  ReportType,
} from '../../types';
import { formatDisplayDate, getReportTypeLabel, getStatusLabel } from '../../utils/formatters';
import {
  buildGoogleCalendarReminderUrl,
  buildGoogleMapsAreaUrl,
  buildGoogleMapsDirectionsUrl,
  buildGoogleTranslateUrl,
  buildGoogleWebSearchUrl,
} from '../../utils/googleLinks';

const STATUS_BADGE_MAP: Record<LiveReportStatus, BadgeVariant> = {
  open: 'blue',
  under_review: 'amber',
  matched_pending_verification: 'violet',
  recovered: 'emerald',
  closed: 'neutral',
};

interface SightingErrors {
  location?: string;
  date?: string;
  time?: string;
  details?: string;
}

export function PublicItemDetailPage() {
  const { type, id } = useParams<{ type: string; id: string }>();
  const location = useLocation();
  const { isAuthenticated } = useAuth();

  const reportType: ReportType | null =
    type === 'lost' || type === 'found' ? type : null;

  const [detail, setDetail] = useState<PublicReportDetail | null>(null);
  const [related, setRelated] = useState<PublicDiscoveryItem[]>([]);
  const [sightings, setSightings] = useState<ReportSighting[]>([]);
  const [isSaved, setIsSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sighting form state
  const [sightingOpen, setSightingOpen] = useState(false);
  const [sightingLocation, setSightingLocation] = useState('');
  const [sightingDate, setSightingDate] = useState('');
  const [sightingTime, setSightingTime] = useState('');
  const [sightingDetails, setSightingDetails] = useState('');
  const [sightingErrors, setSightingErrors] = useState<SightingErrors>({});
  const [submittingSighting, setSubmittingSighting] = useState(false);
  const [sightingMessage, setSightingMessage] = useState<string | null>(null);
  const [sightingError, setSightingError] = useState<string | null>(null);

  useEffect(() => {
    if (!reportType || !id) {
      setError('Invalid report URL.');
      setLoading(false);
      return;
    }

    let mounted = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      const res = await getPublicReportDetail(reportType, id);
      if (!mounted) return;

      if (res.error || !res.data) {
        setError(res.error || 'Report not found.');
        setLoading(false);
        return;
      }

      setDetail(res.data);

      const [relatedItems, savedKeys, visibleSightings] = await Promise.all([
        getRelatedPublicReports(reportType, id, res.data.category),
        isAuthenticated ? getSavedReportKeys() : Promise.resolve(new Set<string>()),
        isAuthenticated
          ? getSightingsForReport(reportType, id)
          : Promise.resolve({ data: [], error: null }),
      ]);

      if (!mounted) return;
      setRelated(relatedItems);
      setIsSaved(savedKeys.has(`${reportType}:${id}`));
      setSightings(visibleSightings.data);
      setLoading(false);
    };

    void load();
    return () => {
      mounted = false;
    };
  }, [reportType, id, isAuthenticated]);

  const handleToggleBookmark = async () => {
    if (!detail) return;
    const res = await toggleSavedReport(detail.report_type, detail.id, isSaved);
    if (!res.error) {
      setIsSaved(res.saved);
    }
  };

  const handleSightingSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (!detail) return;
    setSightingMessage(null);
    setSightingError(null);

    const nextErrors: SightingErrors = {};
    if (sightingLocation.trim().length < 3) {
      nextErrors.location = 'Please describe the approximate sighting location.';
    }
    if (!sightingDate) {
      nextErrors.date = 'Sighting date is required.';
    }
    if (!sightingTime.trim()) {
      nextErrors.time = 'Approximate time is required.';
    }
    if (sightingDetails.trim().length < 10) {
      nextErrors.details = 'Please provide at least 10 characters of helpful context.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setSightingErrors(nextErrors);
      return;
    }

    setSightingErrors({});
    setSubmittingSighting(true);
    const res = await submitReportSighting({
      report_type: detail.report_type,
      report_id: detail.id,
      sighting_location: sightingLocation,
      approx_latitude: detail.approx_latitude,
      approx_longitude: detail.approx_longitude,
      sighting_date: sightingDate,
      approximate_time: sightingTime,
      details: sightingDetails,
    });
    setSubmittingSighting(false);

    if (res.error || !res.data) {
      setSightingError(res.error || 'Could not submit sighting.');
      return;
    }

    setSightings((prev) => [res.data!, ...prev]);
    setSightingLocation('');
    setSightingDate('');
    setSightingTime('');
    setSightingDetails('');
    setSightingOpen(false);
    setSightingMessage(
      'Your sighting has been recorded securely and made visible only to you and the report owner.'
    );
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <Card className="flex items-center justify-center gap-3 py-16 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          <span>Loading public item report...</span>
        </Card>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <Card className="py-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            {error || 'Report unavailable'}
          </p>
          <div className="mt-4">
            <Link
              to="/browse"
              className={buttonClassNames({ variant: 'outline', size: 'sm' })}
            >
              Back to Browse Items
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            to="/browse"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Browse Items</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={detail.report_type === 'lost' ? 'rose' : 'emerald'}
              dot
            >
              {getReportTypeLabel(detail.report_type)}
            </Badge>
            <Badge variant="navy" className="font-mono">
              {detail.case_id}
            </Badge>
            <Badge variant={STATUS_BADGE_MAP[detail.status]}>
              {getStatusLabel(detail.status)}
            </Badge>
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1437] sm:text-3xl">
            {detail.item_name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAuthenticated && (
            <Button
              type="button"
              variant={isSaved ? 'violet' : 'outline'}
              size="sm"
              leftIcon={
                <Bookmark
                  className="h-4 w-4"
                  fill={isSaved ? 'currentColor' : 'none'}
                />
              }
              onClick={() => void handleToggleBookmark()}
            >
              {isSaved ? 'Saved' : 'Save Report'}
            </Button>
          )}

          {detail.is_owner && (
            <Link
              to={`/dashboard/reports/${detail.report_type}/${detail.id}`}
              className={buttonClassNames({ variant: 'secondary', size: 'sm' })}
            >
              Manage My Report
            </Link>
          )}

          {isAuthenticated ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Eye className="h-4 w-4" />}
              onClick={() => setSightingOpen((prev) => !prev)}
            >
              {sightingOpen ? 'Hide Sighting Form' : 'Report a Sighting'}
            </Button>
          ) : (
            <Link
              to="/login"
              state={{ from: location }}
              className={buttonClassNames({ variant: 'primary', size: 'sm' })}
            >
              Sign In to Report a Sighting
            </Link>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="overflow-hidden lg:col-span-5" padding="none">
          <div className="aspect-[4/3] w-full bg-slate-100">
            <img
              src={detail.main_image_url || '/samples/placeholder-item.svg'}
              alt={detail.item_name}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Reporter contact details, private clues, and additional private photos are hidden.
            </span>
          </div>
        </Card>

        <Card className="space-y-5 lg:col-span-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 text-sm">
              <Tag className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <div>
                <p className="text-xs font-medium text-slate-500">Category &amp; Brand</p>
                <p className="font-medium text-slate-900">
                  {detail.category}
                  {detail.brand ? ` • ${detail.brand}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-sm">
              <Palette className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" />
              <div>
                <p className="text-xs font-medium text-slate-500">Colour</p>
                <p className="font-medium text-slate-900">{detail.colour}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-sm">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Approximate Location
                </p>
                <p className="font-medium text-slate-900">
                  {detail.location_summary}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-sm">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Report Date &amp; Time
                </p>
                <p className="font-medium text-slate-900">
                  {formatDisplayDate(detail.event_date)} ({detail.approximate_time})
                </p>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-slate-900">Description</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {detail.description}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={buildGoogleMapsAreaUrl(detail.approx_latitude, detail.approx_longitude)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClassNames({ variant: 'outline', size: 'sm' })}
            >
              <ExternalLink className="h-3.5 w-3.5 text-blue-600" />
              Open Area in Google Maps
            </a>
            <a
              href={buildGoogleMapsDirectionsUrl(detail.approx_latitude, detail.approx_longitude)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClassNames({ variant: 'outline', size: 'sm' })}
            >
              <Navigation className="h-3.5 w-3.5 text-emerald-600" />
              Google Maps Directions
            </a>
            <a
              href={buildGoogleCalendarReminderUrl({
                title: `Lost & Found Follow-Up: ${detail.item_name} (${detail.case_id})`,
                details: `Follow up on ${detail.case_id} (${detail.category}) near ${detail.location_summary}.`,
                location: detail.location_summary,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClassNames({ variant: 'outline', size: 'sm' })}
            >
              <Calendar className="h-3.5 w-3.5 text-violet-600" />
              Add Follow-Up to Google Calendar
            </a>
            <a
              href={buildGoogleTranslateUrl(
                `${detail.item_name}. ${detail.description}`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClassNames({ variant: 'outline', size: 'sm' })}
            >
              <Languages className="h-3.5 w-3.5 text-blue-600" />
              Google Translate
            </a>
            <a
              href={buildGoogleWebSearchUrl(
                `${detail.brand ? `${detail.brand} ` : ''}${detail.item_name}`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClassNames({ variant: 'outline', size: 'sm' })}
            >
              <Search className="h-3.5 w-3.5 text-slate-600" />
              Search Item on Google
            </a>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              Listed {formatDisplayDate(detail.created_at)}
            </span>
            <span>Case {detail.case_id}</span>
          </div>
        </Card>
      </div>

      {/* Sighting Submission Feedback & Form */}
      {sightingMessage && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <p>{sightingMessage}</p>
        </div>
      )}

      {sightingOpen && isAuthenticated && (
        <Card className="border-blue-200">
          <h2 className="text-lg font-semibold text-[#0B1437]">
            Report a Possible Sighting for {detail.case_id}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Your sighting is stored securely in Supabase and visible only to you and
            the report owner. Do not enter private contact details or residential
            addresses.
          </p>

          {sightingError && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
            >
              {sightingError}
            </div>
          )}

          <form onSubmit={handleSightingSubmit} noValidate className="mt-4 space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <FormField
                id="sighting-location"
                label="Approximate Sighting Location"
                required
                error={sightingErrors.location}
              >
                <TextInput
                  id="sighting-location"
                  placeholder="e.g., Central Station East Gate"
                  value={sightingLocation}
                  hasError={Boolean(sightingErrors.location)}
                  onChange={(e) => {
                    setSightingLocation(e.target.value);
                    if (sightingErrors.location) {
                      setSightingErrors((prev) => ({ ...prev, location: undefined }));
                    }
                  }}
                />
              </FormField>

              <FormField
                id="sighting-date"
                label="Sighting Date"
                required
                error={sightingErrors.date}
              >
                <TextInput
                  id="sighting-date"
                  type="date"
                  value={sightingDate}
                  hasError={Boolean(sightingErrors.date)}
                  onChange={(e) => {
                    setSightingDate(e.target.value);
                    if (sightingErrors.date) {
                      setSightingErrors((prev) => ({ ...prev, date: undefined }));
                    }
                  }}
                />
              </FormField>

              <FormField
                id="sighting-time"
                label="Approximate Time"
                required
                error={sightingErrors.time}
              >
                <TextInput
                  id="sighting-time"
                  type="time"
                  value={sightingTime}
                  hasError={Boolean(sightingErrors.time)}
                  onChange={(e) => {
                    setSightingTime(e.target.value);
                    if (sightingErrors.time) {
                      setSightingErrors((prev) => ({ ...prev, time: undefined }));
                    }
                  }}
                />
              </FormField>
            </div>

            <FormField
              id="sighting-details"
              label="Sighting Details"
              required
              error={sightingErrors.details}
            >
              <TextArea
                id="sighting-details"
                placeholder="Describe where you saw the item or where it was turned in (no phone/email needed)..."
                value={sightingDetails}
                hasError={Boolean(sightingErrors.details)}
                onChange={(e) => {
                  setSightingDetails(e.target.value);
                  if (sightingErrors.details) {
                    setSightingErrors((prev) => ({ ...prev, details: undefined }));
                  }
                }}
              />
            </FormField>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSightingOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={submittingSighting}
                leftIcon={<Send className="h-4 w-4" />}
              >
                {submittingSighting ? 'Submitting...' : 'Submit Sighting'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Sightings visible only to reporter & report owner */}
      {isAuthenticated && sightings.length > 0 && (
        <Card>
          <h2 className="text-base font-semibold text-slate-900">
            Recorded Sightings ({sightings.length})
          </h2>
          <div className="mt-3 divide-y divide-slate-100">
            {sightings.map((s) => (
              <div key={s.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-800">
                    {s.sighting_location}
                  </span>
                  <span>
                    {formatDisplayDate(s.sighting_date)} ({s.approximate_time})
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{s.details}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Read-only Approximate Map */}
      <LocationPicker
        idPrefix="public-detail-map"
        locationLabel={detail.location_summary}
        locationFieldTitle="Approximate Area"
        latitude={detail.approx_latitude}
        longitude={detail.approx_longitude}
        confirmed
        readOnly
        onChange={() => {}}
      />

      {/* Related Public Reports */}
      {related.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-[#0B1437]">
            Related Public Reports in {detail.category}
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <Card key={`${item.report_type}:${item.id}`} hoverable padding="sm">
                <div className="flex items-center justify-between gap-2">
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
                <h3 className="mt-2.5 truncate text-sm font-semibold text-slate-900">
                  {item.item_name}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                  {item.location_summary} • {formatDisplayDate(item.event_date)}
                </p>
                <Link
                  to={`/items/${item.report_type}/${item.id}`}
                  className={buttonClassNames({
                    variant: 'outline',
                    size: 'sm',
                    fullWidth: true,
                    className: 'mt-3',
                  })}
                >
                  View Item
                </Link>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
