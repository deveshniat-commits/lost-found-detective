import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { INITIAL_SAMPLE_REPORTS, ITEM_CATEGORIES } from '../../data/mockData';
import { useRealtimeReports } from '../../hooks/useRealtimeReports';
import {
  getSavedReportKeys,
  searchPublicReports,
  toggleSavedReport,
} from '../../services/discoveryService';
import { parseSmartDiscoveryQuery } from '../../services/googleAiFeaturesService';
import { getPublicGuestReports } from '../../services/publicGuestReportService';
import type {
  DiscoverySortOption,
  ItemCategory,
  LiveReportStatus,
  PublicDiscoveryItem,
  ReportType,
} from '../../types';
import { DiscoveryClusterMap } from '../maps/DiscoveryClusterMap';
import { Button, buttonClassNames } from '../ui/Button';
import { Card } from '../ui/Card';
import { DiscoveryFilterBar } from './DiscoveryFilterBar';
import { DiscoveryItemCard } from './DiscoveryItemCard';
import { SampleItemCard } from './SampleItemCard';

const PAGE_SIZE = 9;

interface DiscoveryCatalogProps {
  heading?: string;
  subheading?: string;
}

export function DiscoveryCatalog({
  heading = 'Browse & Discover Lost & Found Items',
  subheading = 'Search live Supabase reports across categories, approximate locations, and dates.',
}: DiscoveryCatalogProps) {
  const { isAuthenticated } = useAuth();
  const [searchParams] = useSearchParams();

  const initialTypeParam = searchParams.get('type');
  const initialCategoryParam = searchParams.get('category');

  // Search & Filter states
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [reportType, setReportType] = useState<'all' | ReportType>(() =>
    initialTypeParam === 'lost' || initialTypeParam === 'found'
      ? initialTypeParam
      : 'all'
  );
  const [category, setCategory] = useState<'all' | ItemCategory>(() =>
    initialCategoryParam &&
    ITEM_CATEGORIES.includes(initialCategoryParam as ItemCategory)
      ? (initialCategoryParam as ItemCategory)
      : 'all'
  );
  const [locationFilter, setLocationFilter] = useState('');
  const [debouncedLocation, setDebouncedLocation] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LiveReportStatus>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sort, setSort] = useState<DiscoverySortOption>('newest');

  // Distance & manual map location
  const [referencePoint, setReferencePoint] = useState<{
    lat: number;
    lng: number;
    label: string;
  } | null>(null);
  const [maxDistanceKm, setMaxDistanceKm] = useState<string>('');
  const [selectingMapRef, setSelectingMapRef] = useState(false);
  const [areaSearch, setAreaSearch] = useState('');
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  // View & Pagination
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'map'>('grid');
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [page, setPage] = useState(1);

  // Data state
  const [items, setItems] = useState<PublicDiscoveryItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [migrationMissing, setMigrationMissing] = useState(false);

  // Authenticated bookmarks
  const [savedKeys, setSavedKeys] = useState<Set<string>>(new Set());
  const [savedOnly, setSavedOnly] = useState(false);

  // Google Gemini natural-language search
  const [aiSearching, setAiSearching] = useState(false);
  const [aiSearchNote, setAiSearchNote] = useState<string | null>(null);
  const [listeningVoice, setListeningVoice] = useState(false);
  const [guestRevision, setGuestRevision] = useState(0);
  const [bookmarkError, setBookmarkError] = useState<string | null>(null);

  // Debounce search and location inputs
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedLocation(locationFilter);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [locationFilter]);

  // Load saved bookmarks when authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      setSavedKeys(new Set());
      setSavedOnly(false);
      return;
    }
    void getSavedReportKeys().then(setSavedKeys);
  }, [isAuthenticated]);

  const fetchDiscovery = useCallback(async () => {
    setLoading(true);
    setError(null);

    const parsedDistance = maxDistanceKm ? Number(maxDistanceKm) : null;

    const result = await searchPublicReports({
      reportType,
      search: debouncedSearch,
      category,
      location: debouncedLocation,
      status: statusFilter,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      sort,
      refLat: referencePoint?.lat ?? null,
      refLng: referencePoint?.lng ?? null,
      maxDistanceKm:
        parsedDistance && !Number.isNaN(parsedDistance) ? parsedDistance : null,
      page,
      pageSize: viewMode === 'map' ? 50 : PAGE_SIZE,
    });

    setItems(result.items);
    setTotalCount(result.totalCount);
    setMigrationMissing(Boolean(result.migrationMissing));
    setError(result.error);
    setLoading(false);
  }, [
    reportType,
    debouncedSearch,
    category,
    debouncedLocation,
    statusFilter,
    dateFrom,
    dateTo,
    sort,
    referencePoint,
    maxDistanceKm,
    page,
    viewMode,
  ]);

  useEffect(() => {
    void fetchDiscovery();
  }, [fetchDiscovery]);

  const handleRealtimeChange = useCallback(() => {
    setGuestRevision((v) => v + 1);
    void fetchDiscovery();
  }, [fetchDiscovery]);

  const { isRealtimeLive, lastSyncedAt } = useRealtimeReports(handleRealtimeChange);

  const displayedItems = useMemo(() => {
    const guestItems = getPublicGuestReports().filter((g) => {
      if (reportType !== 'all' && g.report_type !== reportType) return false;
      if (category !== 'all' && g.category !== category) return false;
      const q = debouncedSearch.trim().toLowerCase();
      if (
        q &&
        !g.item_name.toLowerCase().includes(q) &&
        !g.description.toLowerCase().includes(q) &&
        !g.case_id.toLowerCase().includes(q)
      ) {
        return false;
      }
      const loc = debouncedLocation.trim().toLowerCase();
      if (loc && !g.location_summary.toLowerCase().includes(loc)) return false;
      if (dateFrom && g.event_date < dateFrom) return false;
      if (dateTo && g.event_date > dateTo) return false;
      return true;
    });
    const combined = [...guestItems, ...items];
    if (!savedOnly) return combined;
    return combined.filter((item) =>
      savedKeys.has(`${item.report_type}:${item.id}`)
    );
  }, [
    items,
    savedOnly,
    savedKeys,
    guestRevision,
    reportType,
    category,
    debouncedSearch,
    debouncedLocation,
    dateFrom,
    dateTo,
  ]);

  const filteredSampleItems = useMemo(() => {
    if (displayedItems.length > 0 || savedOnly) return [];
    const q = debouncedSearch.trim().toLowerCase();
    const loc = debouncedLocation.trim().toLowerCase();

    const filtered = INITIAL_SAMPLE_REPORTS.filter((sample) => {
      if (reportType !== 'all' && sample.type !== reportType) return false;
      if (category !== 'all' && sample.category !== category) return false;
      if (
        q &&
        !sample.itemName.toLowerCase().includes(q) &&
        !sample.description.toLowerCase().includes(q) &&
        !sample.category.toLowerCase().includes(q) &&
        !sample.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (loc && !sample.location.toLowerCase().includes(loc)) return false;
      if (dateFrom && sample.date < dateFrom) return false;
      if (dateTo && sample.date > dateTo) return false;
      return true;
    });

    return [...filtered].sort((a, b) =>
      sort === 'oldest'
        ? a.date.localeCompare(b.date)
        : b.date.localeCompare(a.date)
    );
  }, [
    displayedItems.length,
    savedOnly,
    reportType,
    category,
    debouncedSearch,
    debouncedLocation,
    dateFrom,
    dateTo,
    sort,
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const hasActiveFilters =
    searchInput.trim() !== '' ||
    reportType !== 'all' ||
    category !== 'all' ||
    locationFilter.trim() !== '' ||
    statusFilter !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '' ||
    referencePoint !== null ||
    maxDistanceKm !== '' ||
    savedOnly;

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setReportType('all');
    setCategory('all');
    setLocationFilter('');
    setDebouncedLocation('');
    setStatusFilter('all');
    setDateFrom('');
    setDateTo('');
    setSort('newest');
    setReferencePoint(null);
    setMaxDistanceKm('');
    setSelectingMapRef(false);
    setAreaSearch('');
    setGeoStatus(null);
    setSavedOnly(false);
    setPage(1);
  };

  const handleManualAreaLookup = async () => {
    const q = areaSearch.trim();
    if (!q) return;
    setGeoStatus('Searching OpenStreetMap...');
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
      );
      const results = (await response.json()) as Array<{
        lat: string;
        lon: string;
        display_name: string;
      }>;
      if (results.length === 0) {
        setGeoStatus('No matching area found. Try clicking on Map View directly.');
        return;
      }
      setReferencePoint({
        lat: Number(Number(results[0].lat).toFixed(4)),
        lng: Number(Number(results[0].lon).toFixed(4)),
        label: results[0].display_name.split(',').slice(0, 2).join(', '),
      });
      setSort('distance');
      setPage(1);
      setGeoStatus(null);
    } catch {
      setGeoStatus('Area lookup unavailable. Switch to Map View to click a center manually.');
    }
  };

  // Only request geolocation when user explicitly clicks the button
  const handleAskUserGeolocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('Browser geolocation is unavailable. Use manual area search or Map View.');
      return;
    }
    setGeoStatus('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setReferencePoint({
          lat: Number(pos.coords.latitude.toFixed(3)),
          lng: Number(pos.coords.longitude.toFixed(3)),
          label: 'Your approximate area',
        });
        setSort('distance');
        setPage(1);
        setGeoStatus(null);
      },
      () => {
        setGeoStatus(
          'Location permission declined. You can search an area or click Map View manually.'
        );
      }
    );
  };

  const handleToggleBookmark = async (item: PublicDiscoveryItem) => {
    setBookmarkError(null);
    const key = `${item.report_type}:${item.id}`;
    const currentlySaved = savedKeys.has(key);
    const res = await toggleSavedReport(item.report_type, item.id, currentlySaved);
    if (res.error) {
      setBookmarkError(res.error);
      return;
    }
    setSavedKeys((prev) => {
      const next = new Set(prev);
      if (res.saved) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  const handleAiSmartSearch = async () => {
    const trimmed = searchInput.trim();
    if (trimmed.length < 3 || aiSearching) return;
    setAiSearching(true);
    setAiSearchNote(null);
    const res = await parseSmartDiscoveryQuery(trimmed);
    setAiSearching(false);
    if (!res.filters) {
      setAiSearchNote(res.error || 'Google Gemini search is unavailable right now.');
      return;
    }

    const f = res.filters;
    setSearchInput(f.search);
    setDebouncedSearch(f.search);
    setReportType(f.reportType);
    setCategory(f.category);
    setLocationFilter(f.location);
    setDebouncedLocation(f.location);
    setDateFrom(f.dateFrom);
    setPage(1);
    setAiSearchNote(`Google Gemini: ${f.explanation}`);
  };

  const handleVoiceSearch = () => {
    if (typeof window === 'undefined') return;
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (typeof SpeechRec !== 'function') {
      setAiSearchNote(
        'Voice Search uses Google/Chrome Web Speech API, which is not supported in this browser.'
      );
      return;
    }

    type SpeechRecognitionInstance = {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    };

    const recognition = new (SpeechRec as new () => SpeechRecognitionInstance)();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setListeningVoice(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim() || '';
      if (transcript) {
        setSearchInput(transcript);
        setAiSearchNote(`Voice captured: "${transcript}" — click Gemini AI or wait to filter.`);
      }
    };
    recognition.onerror = () => {
      setListeningVoice(false);
    };
    recognition.onend = () => {
      setListeningVoice(false);
    };
    recognition.start();
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
            {heading}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{subheading}</p>
        </div>
        <div
          className="flex flex-wrap items-center gap-3 text-sm font-medium text-slate-600"
          role="status"
          aria-live="polite"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
            </span>
            {isRealtimeLive ? 'Realtime Connected' : `Live Sync (${lastSyncedAt})`}
          </span>
          {loading ? (
            'Searching...'
          ) : (
            <>
              <span className="font-semibold text-slate-900">{totalCount}</span>{' '}
              {totalCount === 1 ? 'report' : 'reports'} found
            </>
          )}
        </div>
      </div>

      <DiscoveryFilterBar
        reportType={reportType}
        onReportTypeChange={(tab) => {
          setReportType(tab);
          setPage(1);
        }}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        onVoiceSearch={handleVoiceSearch}
        listeningVoice={listeningVoice}
        onAiSmartSearch={() => void handleAiSmartSearch()}
        aiSearching={aiSearching}
        aiSearchNote={aiSearchNote}
        onDismissAiNote={() => setAiSearchNote(null)}
        sort={sort}
        onSortChange={(next) => {
          setSort(next);
          setPage(1);
        }}
        filtersOpen={filtersOpen}
        onToggleFilters={() => setFiltersOpen((prev) => !prev)}
        category={category}
        onCategoryChange={(next) => {
          setCategory(next);
          setPage(1);
        }}
        locationFilter={locationFilter}
        onLocationFilterChange={setLocationFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={(next) => {
          setStatusFilter(next);
          setPage(1);
        }}
        dateFrom={dateFrom}
        onDateFromChange={(next) => {
          setDateFrom(next);
          setPage(1);
        }}
        dateTo={dateTo}
        onDateToChange={(next) => {
          setDateTo(next);
          setPage(1);
        }}
        areaSearch={areaSearch}
        onAreaSearchChange={setAreaSearch}
        onManualAreaLookup={() => void handleManualAreaLookup()}
        maxDistanceKm={maxDistanceKm}
        onMaxDistanceKmChange={(next) => {
          setMaxDistanceKm(next);
          setPage(1);
        }}
        referencePoint={referencePoint}
        selectingMapRef={selectingMapRef}
        onToggleMapSelect={() => {
          setViewMode('map');
          setSelectingMapRef((prev) => !prev);
        }}
        onAskGeolocation={handleAskUserGeolocation}
        geoStatus={geoStatus}
        isAuthenticated={isAuthenticated}
        savedOnly={savedOnly}
        savedCount={savedKeys.size}
        onToggleSavedOnly={() => setSavedOnly((prev) => !prev)}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleClearFilters}
      />

      {bookmarkError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
        >
          {bookmarkError}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">
              {migrationMissing
                ? 'Database Discovery Migration Needed'
                : 'Unable to Load Public Reports'}
            </p>
            <p className="mt-0.5 text-amber-900">{error}</p>
          </div>
        </div>
      )}

      {/* Results Area */}
      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading reports">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx} padding="none" className="overflow-hidden">
              <div className="aspect-[16/10] animate-pulse bg-slate-200" />
              <div className="space-y-3 p-5">
                <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                <div className="h-9 w-full animate-pulse rounded-xl bg-slate-200" />
              </div>
            </Card>
          ))}
        </div>
      ) : viewMode === 'map' ? (
        <DiscoveryClusterMap
          items={displayedItems}
          referencePoint={
            referencePoint
              ? { lat: referencePoint.lat, lng: referencePoint.lng }
              : null
          }
          selectingReferencePoint={selectingMapRef}
          onSelectReferencePoint={(lat, lng) => {
            setReferencePoint({ lat, lng, label: 'Selected map point' });
            setSelectingMapRef(false);
            setSort('distance');
            setPage(1);
          }}
        />
      ) : displayedItems.length === 0 ? (
        <div className="space-y-5">
          <Card className="border-blue-200 bg-blue-50/60 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-[#0B1437]">
                  {hasActiveFilters
                    ? 'No matching public reports found — showing filtered Sample Showcase data'
                    : 'No matching public reports found — showing Sample Showcase Listings'}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {hasActiveFilters
                    ? 'No live Supabase submissions matched those filters yet. Explore matching sample cards below or clear filters.'
                    : 'Live community submissions will appear here once posted. Explore clearly labelled sample listings below.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {hasActiveFilters && (
                  <Button variant="outline" size="sm" onClick={handleClearFilters}>
                    Clear All Filters
                  </Button>
                )}
                <Link
                  to="/dashboard/report-lost"
                  className={buttonClassNames({ variant: 'primary', size: 'sm' })}
                >
                  Report Lost Item
                </Link>
                <Link
                  to="/dashboard/report-found"
                  className={buttonClassNames({ variant: 'violet', size: 'sm' })}
                >
                  Report Found Item
                </Link>
              </div>
            </div>
          </Card>

          {filteredSampleItems.length === 0 ? (
            <Card className="py-12 text-center">
              <p className="text-base font-semibold text-slate-900">
                No matching public reports or sample items found
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Try clearing or broadening your search, category, or date range filters.
              </p>
              {hasActiveFilters && (
                <div className="mt-4">
                  <Button variant="outline" onClick={handleClearFilters}>
                    Clear All Filters
                  </Button>
                </div>
              )}
            </Card>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSampleItems.map((sample) => (
                <SampleItemCard
                  key={sample.id}
                  sample={sample}
                  headingLevel="h2"
                  showIdAndTime
                />
              ))}
            </div>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {displayedItems.map((item) => {
            const key = `${item.report_type}:${item.id}`;
            return (
              <DiscoveryItemCard
                key={key}
                item={item}
                mode="grid"
                isAuthenticated={isAuthenticated}
                isSaved={savedKeys.has(key)}
                onToggleBookmark={(target) => void handleToggleBookmark(target)}
              />
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {displayedItems.map((item) => {
            const key = `${item.report_type}:${item.id}`;
            return (
              <DiscoveryItemCard
                key={key}
                item={item}
                mode="list"
                isAuthenticated={isAuthenticated}
                isSaved={savedKeys.has(key)}
                onToggleBookmark={(target) => void handleToggleBookmark(target)}
              />
            );
          })}
        </div>
      )}

      {/* Server-Side Pagination Controls */}
      {!loading && viewMode !== 'map' && totalCount > PAGE_SIZE && (
        <div className="flex items-center justify-between border-t border-slate-200 pt-4">
          <p className="text-xs text-slate-600">
            Page <span className="font-semibold text-slate-900">{page}</span> of{' '}
            {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              leftIcon={<ChevronLeft className="h-4 w-4" />}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              rightIcon={<ChevronRight className="h-4 w-4" />}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
