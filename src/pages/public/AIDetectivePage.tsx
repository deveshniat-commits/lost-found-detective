import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Cpu,
  ExternalLink,
  ImagePlus,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button, buttonClassNames } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormField, SelectInput, TextArea, TextInput } from '../../components/ui/FormFields';
import { ITEM_CATEGORIES } from '../../data/mockData';
import {
  runGeminiDetectiveScan,
  type GeminiDetectiveResult,
} from '../../services/googleAiFeaturesService';
import { validateReportImageFile } from '../../services/storageService';
import type { ItemCategory, ReportType } from '../../types';
import {
  buildGoogleCalendarReminderUrl,
  buildGoogleWebSearchUrl,
} from '../../utils/googleLinks';

export function AIDetectivePage() {
  const [reportType, setReportType] = useState<ReportType>('lost');
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ItemCategory | ''>('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeminiDetectiveResult | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    const check = validateReportImageFile(selected);
    if (!check.valid) {
      setError(check.error || 'Unsupported image file.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setError(null);
  };

  const handleClearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
  };

  const runScan = async () => {
    setError(null);

    if (!file && !itemName.trim() && !description.trim()) {
      setError('Upload a photo or describe your item so Google Gemini can inspect it.');
      return;
    }

    setScanning(true);
    const res = await runGeminiDetectiveScan({
      reportType,
      itemName: itemName.trim() || undefined,
      category: category || undefined,
      location: location.trim() || undefined,
      description: description.trim() || undefined,
      file,
    });
    setScanning(false);

    if (!res.data) {
      setError(res.error || 'Unable to run Gemini Detective scan.');
      return;
    }

    setResult(res.data);
  };

  const handleScan = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void runScan();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-[#0B1437] via-[#13204D] to-[#1D2F6B] p-8 text-white shadow-xl sm:p-10">
        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="violet" className="border-violet-400/30 bg-violet-500/20 text-violet-100">
              Google Gemini 2.5 Flash • Public Access
            </Badge>
            <Badge variant="emerald" dot className="border-emerald-400/30 bg-emerald-500/20 text-emerald-100">
              No Login Required
            </Badge>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Live Google Gemini Recovery Detective
          </h1>
          <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
            Upload a photo or describe a lost or found item. Google Gemini extracts objective
            visual attributes and scans active live Supabase community reports in real time.
          </p>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Intake Panel */}
        <Card className="space-y-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-[#0B1437]">1. Item Evidence</h2>
            <div
              role="group"
              aria-label="Item report type"
              className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
            >
              {(['lost', 'found'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={reportType === mode}
                  onClick={() => setReportType(mode)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize cursor-pointer transition-colors ${
                    reportType === mode
                      ? mode === 'lost'
                        ? 'bg-blue-600 text-white'
                        : 'bg-violet-600 text-white'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleScan} noValidate className="space-y-4">
            <FormField
              id="detective-photo"
              label="Item Photo (Optional with text)"
              hint="JPEG, PNG, or WEBP. Sent securely server-side to Gemini Vision."
            >
              {previewUrl ? (
                <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <img
                    src={previewUrl}
                    alt="Uploaded item for Gemini Detective"
                    className="h-44 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={handleClearFile}
                    aria-label="Remove photo"
                    className="absolute top-2.5 right-2.5 rounded-lg bg-white/95 p-1.5 text-rose-700 shadow-sm hover:bg-white cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="detective-photo"
                  className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/40"
                >
                  <ImagePlus className="h-6 w-6 text-blue-600" aria-hidden="true" />
                  <span className="mt-2 text-xs font-semibold text-slate-800">
                    Click to upload photo for Gemini Vision
                  </span>
                  <input
                    id="detective-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileSelect}
                    className="sr-only"
                  />
                </label>
              )}
            </FormField>

            <FormField id="detective-name" label="Item Name (Optional)">
              <TextInput
                id="detective-name"
                placeholder="e.g., Navy JanSport Backpack"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
              />
            </FormField>

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="detective-category" label="Category">
                <SelectInput
                  id="detective-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ItemCategory | '')}
                >
                  <option value="">Auto-detect</option>
                  {ITEM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </SelectInput>
              </FormField>

              <FormField id="detective-location" label="Approximate Area">
                <TextInput
                  id="detective-location"
                  placeholder="e.g., Central Library"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </FormField>
            </div>

            <FormField id="detective-description" label="Description or Visual Clues">
              <TextArea
                id="detective-description"
                placeholder="Describe colour, brand, stickers, scratches, or where it was seen..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </FormField>

            {error && (
              <div
                role="alert"
                className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
              >
                <p>{error}</p>
                <button
                  type="button"
                  onClick={() => void runScan()}
                  disabled={scanning}
                  className="inline-flex items-center gap-1 font-semibold text-rose-900 underline hover:text-rose-700 cursor-pointer"
                >
                  Retry Gemini Scan
                </button>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              fullWidth
              disabled={scanning}
              leftIcon={
                scanning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )
              }
            >
              {scanning ? 'Scanning Live Database with Gemini...' : 'Run Real-Time Gemini Scan'}
            </Button>
          </form>
        </Card>

        {/* Results Panel */}
        <div className="space-y-6 lg:col-span-7">
          {!result ? (
            <Card className="flex h-full min-h-[380px] flex-col items-center justify-center border-dashed p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                <Cpu className="h-7 w-7" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-[#0B1437]">
                Instant AI Identification &amp; Live Match Scan
              </h2>
              <p className="mt-2 max-w-md text-sm text-slate-600">
                Submit a photo or clues on the left to extract item traits with Google Gemini,
                compare against active live community listings, and get instant recovery actions.
              </p>
            </Card>
          ) : (
            <>
              <Card className="space-y-4 border-violet-200 bg-gradient-to-br from-white to-violet-50/40">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-violet-600" aria-hidden="true" />
                    <h2 className="text-lg font-bold text-[#0B1437]">
                      Google Gemini Identification
                    </h2>
                  </div>
                  <Badge variant="violet">{result.model || 'gemini-2.5-flash'}</Badge>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase">Item</p>
                    <p className="mt-0.5 text-sm font-bold text-[#0B1437]">
                      {result.identification.item_name}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase">Category</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {result.identification.category}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase">
                      Colour / Brand
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {[result.identification.colour, result.identification.brand]
                        .filter(Boolean)
                        .join(' • ') || 'Observed'}
                    </p>
                  </div>
                </div>

                {result.identification.summary && (
                  <p className="text-sm text-slate-700">{result.identification.summary}</p>
                )}

                {result.identification.key_attributes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {result.identification.key_attributes.map((attr) => (
                      <Badge key={attr} variant="blue">
                        {attr}
                      </Badge>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {result.identification.google_search_query && (
                    <a
                      href={buildGoogleWebSearchUrl(
                        result.identification.google_search_query
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonClassNames({ variant: 'outline', size: 'sm' })}
                    >
                      <Search className="h-3.5 w-3.5 text-blue-600" />
                      Look Up Model on Google
                      <ExternalLink className="h-3 w-3 text-slate-400" />
                    </a>
                  )}
                  <a
                    href={buildGoogleCalendarReminderUrl({
                      title: `Lost & Found Check-In: ${result.identification.item_name}`,
                      details: result.identification.summary || 'Re-check community listings.',
                      location: location || undefined,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonClassNames({ variant: 'outline', size: 'sm' })}
                  >
                    <Calendar className="h-3.5 w-3.5 text-violet-600" />
                    Schedule Google Calendar Follow-Up
                  </a>
                </div>
              </Card>

              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-[#0B1437]">
                    Live Community Matches ({result.live_matches.length})
                  </h2>
                  <span className="text-xs text-slate-500">
                    Scanned {result.evaluated_live_count} active Supabase listings
                  </span>
                </div>

                {result.live_matches.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                    <p className="font-medium text-slate-900">
                      No strong live opposite-type matches found right now.
                    </p>
                    <p className="mt-1 text-xs">
                      You can post a quick public report right away without signing in so
                      others can spot a match in real time.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        to={reportType === 'lost' ? '/report-lost' : '/report-found'}
                        className={buttonClassNames({ variant: 'primary', size: 'sm' })}
                      >
                        Post Public {reportType === 'lost' ? 'Lost' : 'Found'} Listing
                      </Link>
                      <Link
                        to="/browse"
                        className={buttonClassNames({ variant: 'outline', size: 'sm' })}
                      >
                        Browse All Listings
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {result.live_matches.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="navy" className="font-mono">
                              {m.case_id}
                            </Badge>
                            <span className="font-bold text-[#0B1437]">{m.item_name}</span>
                          </div>
                          <Badge variant={m.match_score >= 70 ? 'emerald' : 'amber'}>
                            {m.match_score}% Match
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-700">{m.reason}</p>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-blue-600" />
                            {m.location_summary}
                          </span>
                          <Link
                            to={`/items/${m.report_type}/${m.id}`}
                            className="font-semibold text-blue-700 hover:underline"
                          >
                            View Full Listing →
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {result.recovery_steps.length > 0 && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900 uppercase">
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      Recommended Next Steps
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-emerald-950">
                      {result.recovery_steps.map((step) => (
                        <li key={step} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
