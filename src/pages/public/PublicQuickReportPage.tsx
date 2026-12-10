import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  Navigation,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { LiveReportForm } from '../../components/forms/LiveReportForm';
import { Badge } from '../../components/ui/Badge';
import { Button, buttonClassNames } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormField, SelectInput, TextArea, TextInput } from '../../components/ui/FormFields';
import { useAuth } from '../../context/AuthContext';
import { ITEM_CATEGORIES } from '../../data/mockData';
import {
  generateSmartReportDraft,
  runGeminiDetectiveScan,
  type GeminiDetectiveResult,
} from '../../services/googleAiFeaturesService';
import { savePublicGuestReport } from '../../services/publicGuestReportService';
import { validateReportImageFile } from '../../services/storageService';
import type { ItemCategory, PublicDiscoveryItem, ReportType } from '../../types';
import {
  buildGoogleCalendarReminderUrl,
  buildGoogleMapsAreaUrl,
} from '../../utils/googleLinks';

export function PublicQuickReportPage({ reportType }: { reportType: ReportType }) {
  const { isAuthenticated } = useAuth();
  const isLost = reportType === 'lost';

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ItemCategory | ''>('');
  const [brand, setBrand] = useState('');
  const [colour, setColour] = useState('');
  const [description, setDescription] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 37.7749,
    lng: -122.4194,
  });
  const [eventDate, setEventDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [approximateTime, setApproximateTime] = useState('12:00');

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [smartFilling, setSmartFilling] = useState(false);
  const [smartFillNote, setSmartFillNote] = useState<string | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [submittedItem, setSubmittedItem] = useState<PublicDiscoveryItem | null>(null);
  const [detectiveScan, setDetectiveScan] = useState<GeminiDetectiveResult | null>(null);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  if (isAuthenticated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <LiveReportForm reportType={reportType} />
      </div>
    );
  }

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateReportImageFile(file);
    if (!check.valid) {
      setError(check.error || 'Unsupported image file.');
      return;
    }
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setError(null);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setSmartFillNote(null);
  };

  const handleSmartFill = async () => {
    if (!photoFile || smartFilling) return;
    setSmartFilling(true);
    setSmartFillNote(null);
    const res = await generateSmartReportDraft({ file: photoFile, reportType });
    setSmartFilling(false);
    if (!res.draft) {
      setSmartFillNote(res.error || 'Google Gemini Smart Fill is unavailable right now.');
      return;
    }
    const d = res.draft;
    setItemName((prev) => prev.trim() || d.item_name);
    setCategory((prev) => prev || d.category);
    setBrand((prev) => prev.trim() || d.brand);
    setColour((prev) => prev.trim() || d.colour);
    setDescription((prev) => prev.trim() || d.description);
    setSmartFillNote(
      `Google Gemini (${res.model || 'gemini-2.5-flash'}) pre-filled details from your photo!`
    );
  };

  const handleDetectLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('Browser geolocation unavailable. Enter an approximate area manually.');
      return;
    }
    setGeoStatus('Detecting approximate coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(3));
        const lng = Number(pos.coords.longitude.toFixed(3));
        setCoords({ lat, lng });
        if (!locationLabel.trim()) {
          setLocationLabel(`Approximate Area (${lat}, ${lng})`);
        }
        setGeoStatus(`Approximate location locked (${lat}, ${lng}).`);
      },
      () => {
        setGeoStatus('Location permission declined. Type an area name manually.');
      }
    );
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!itemName.trim() || itemName.trim().length < 3) {
      setError('Please enter an item name (at least 3 characters).');
      return;
    }
    if (!category) {
      setError('Please select a category.');
      return;
    }
    if (!description.trim() || description.trim().length < 10) {
      setError('Please add a brief description (at least 10 characters).');
      return;
    }
    if (!locationLabel.trim()) {
      setError('Please enter or auto-detect an approximate location.');
      return;
    }

    setSubmitting(true);
    const created = savePublicGuestReport({
      report_type: reportType,
      item_name: itemName,
      category,
      brand,
      colour: colour.trim() || 'Unspecified',
      description,
      location_summary: locationLabel,
      approx_latitude: coords.lat,
      approx_longitude: coords.lng,
      event_date: eventDate,
      approximate_time: approximateTime,
    });

    const scanRes = await runGeminiDetectiveScan({
      reportType,
      itemName,
      category,
      location: locationLabel,
      description,
      file: photoFile,
    });

    setSubmitting(false);
    setSubmittedItem(created);
    setDetectiveScan(scanRes.data);
  };

  if (submittedItem) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
        <Card className="border-emerald-200 bg-emerald-50/70 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-1 h-6 w-6 shrink-0 text-emerald-600" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="emerald" dot>
                    Published Publicly (Real-Time)
                  </Badge>
                  <Badge variant="navy" className="font-mono">
                    {submittedItem.case_id}
                  </Badge>
                </div>
                <h1 className="mt-2 text-2xl font-bold text-[#0B1437]">
                  {submittedItem.item_name}
                </h1>
                <p className="mt-1 text-sm text-emerald-950">
                  Live across Browse &amp; Discover in this session with zero login required.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/browse"
              className={buttonClassNames({ variant: 'primary', size: 'sm' })}
            >
              View Live on Browse Page
            </Link>
            <a
              href={buildGoogleMapsAreaUrl(
                submittedItem.approx_latitude,
                submittedItem.approx_longitude
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClassNames({ variant: 'outline', size: 'sm' })}
            >
              Open Area in Google Maps
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href={buildGoogleCalendarReminderUrl({
                title: `Lost & Found Check: ${submittedItem.item_name} (${submittedItem.case_id})`,
                details: submittedItem.description,
                location: submittedItem.location_summary,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClassNames({ variant: 'outline', size: 'sm' })}
            >
              Google Calendar Follow-Up
            </a>
          </div>
        </Card>

        {detectiveScan && (
          <Card className="space-y-3 border-violet-200">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 text-base font-bold text-[#0B1437]">
                <Sparkles className="h-4 w-4 text-violet-600" />
                Instant Google Gemini Match Scan ({detectiveScan.live_matches.length}{' '}
                matches)
              </h2>
              <Badge variant="violet">{detectiveScan.model || 'gemini-2.5-flash'}</Badge>
            </div>
            {detectiveScan.live_matches.length === 0 ? (
              <p className="text-sm text-slate-600">
                Scanned {detectiveScan.evaluated_live_count} active community listings in
                Supabase — no direct matches yet, keep checking Browse as new reports arrive!
              </p>
            ) : (
              <div className="space-y-2">
                {detectiveScan.live_matches.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
                  >
                    <div>
                      <span className="font-mono text-xs font-semibold text-blue-700">
                        {m.case_id}
                      </span>{' '}
                      <strong className="text-slate-900">{m.item_name}</strong>
                      <p className="text-xs text-slate-600">{m.reason}</p>
                    </div>
                    <Badge variant="emerald">{m.match_score}% Match</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isLost ? 'rose' : 'emerald'} dot>
              {isLost ? 'Lost Item Express Intake' : 'Found Item Express Intake'}
            </Badge>
            <Badge variant="violet">No Login Required</Badge>
          </div>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0B1437]">
            {isLost ? 'Report a Lost Item Instantly' : 'Report a Found Item Instantly'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Post immediately with Google Gemini Vision Smart Fill and real-time match scanning —
            or{' '}
            <Link to="/login" className="font-semibold text-blue-700 hover:underline">
              sign in optionally
            </Link>{' '}
            to sync across devices.
          </p>
        </div>
      </div>

      <Card>
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {/* Optional Photo + Gemini Smart Fill */}
          <div className="rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50/70 via-white to-blue-50/70 p-4 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1437]">
                  <Sparkles className="h-4 w-4 text-violet-600" />
                  Google Gemini Vision Smart Fill (Public)
                </p>
                <p className="text-xs text-slate-600">
                  Upload a photo and let Google Gemini fill item details automatically.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <label
                  className={buttonClassNames({
                    variant: 'outline',
                    size: 'sm',
                    className:
                      'focus-within:ring-2 focus-within:ring-blue-600 focus-within:ring-offset-2',
                  })}
                >
                  <ImagePlus className="h-4 w-4 text-blue-600" />
                  <span>{photoFile ? 'Change Photo' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoChange}
                    className="sr-only"
                  />
                </label>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!photoFile || smartFilling}
                  onClick={handleSmartFill}
                >
                  {smartFilling ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-violet-400" />
                  )}
                  {smartFilling ? 'Analyzing...' : 'Auto-Fill with Gemini'}
                </Button>
              </div>
            </div>

            {photoPreview && (
              <div className="relative w-40 overflow-hidden rounded-xl border border-slate-200">
                <img
                  src={photoPreview}
                  alt="Uploaded preview"
                  className="h-28 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (photoPreview) URL.revokeObjectURL(photoPreview);
                    setPhotoFile(null);
                    setPhotoPreview(null);
                  }}
                  aria-label="Remove photo"
                  className="absolute top-1.5 right-1.5 rounded bg-white/95 p-1 text-rose-700 shadow-xs cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {smartFillNote && (
              <p role="status" aria-live="polite" className="text-xs font-medium text-violet-800">
                {smartFillNote}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="quick-item-name" label="Item Name" required>
              <TextInput
                id="quick-item-name"
                placeholder="e.g., Black Leather Wallet"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
              />
            </FormField>

            <FormField id="quick-category" label="Category" required>
              <SelectInput
                id="quick-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory | '')}
              >
                <option value="">Select category...</option>
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="quick-brand" label="Brand (Optional)">
              <TextInput
                id="quick-brand"
                placeholder="e.g., Apple, Nike, Fossil"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              />
            </FormField>
            <FormField id="quick-colour" label="Primary Colour">
              <TextInput
                id="quick-colour"
                placeholder="e.g., Navy Blue"
                value={colour}
                onChange={(e) => setColour(e.target.value)}
              />
            </FormField>
          </div>

          <FormField id="quick-description" label="Detailed Description" required>
            <TextArea
              id="quick-description"
              placeholder="Describe key features, stickers, scratches, or circumstances..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FormField
                id="quick-location"
                label={isLost ? 'Last Seen Area' : 'Found Area'}
                required
                hint={geoStatus || 'General area or transit stop only (never private street numbers).'}
              >
                <div className="flex gap-2">
                  <TextInput
                    id="quick-location"
                    placeholder="e.g., Union Station Concourse"
                    value={locationLabel}
                    onChange={(e) => setLocationLabel(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleDetectLocation}
                    leftIcon={<Navigation className="h-4 w-4 text-blue-600" />}
                    className="shrink-0"
                  >
                    Auto-Detect
                  </Button>
                </div>
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
              <FormField id="quick-date" label="Date">
                <TextInput
                  id="quick-date"
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
              </FormField>
              <FormField id="quick-time" label="Approx. Time">
                <TextInput
                  id="quick-time"
                  type="time"
                  value={approximateTime}
                  onChange={(e) => setApproximateTime(e.target.value)}
                />
              </FormField>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <a
              href={buildGoogleMapsAreaUrl(coords.lat, coords.lng)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
            >
              Preview Area in Google Maps
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <Button
              type="submit"
              variant={isLost ? 'primary' : 'violet'}
              disabled={submitting}
              leftIcon={
                submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )
              }
            >
              {submitting
                ? 'Publishing & Scanning with Gemini...'
                : isLost
                ? 'Publish Lost Report & Scan Matches'
                : 'Publish Found Report & Scan Matches'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
