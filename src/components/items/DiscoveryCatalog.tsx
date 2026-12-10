import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutGrid,
  List,
  Map as MapIcon,
  MapPin,
  Mic,
  MicOff,
  Navigation,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
} from 'lucide-react';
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
import { cn } from '../../utils/cn';
import { formatDisplayDate, getReportTypeLabel, getStatusLabel } from '../../utils/formatters';
import { DiscoveryClusterMap } from '../maps/DiscoveryClusterMap';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button, buttonClassNames } from '../ui/Button';
import { Card } from '../ui/Card';
import { FormField, SelectInput, TextInput } from '../ui/FormFields';
import { SampleItemCard } from './SampleItemCard';

const STATUS_BADGE_MAP: Record<LiveReportStatus, BadgeVariant> = {
  open: 'blue',
  under_review: 'amber',
  matched_pending_verification: 'violet',
  recovered: 'emerald',
  closed: 'neutral',
};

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
        <div className="flex flex-wrap items-center gap-3 text-sm font-medium text-slate-600">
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

      {/* Tabs + View Switcher + Search Bar */}
      <Card padding="sm" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Lost / Found Tabs */}
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Report type tabs">
            {(['all', 'lost', 'found'] as const).map((tab) => (
              <Button
                key={tab}
                role="tab"
                aria-selected={reportType === tab}
                variant={
                  reportType === tab
                    ? tab === 'found'
                      ? 'violet'
                      : tab === 'lost'
                      ? 'primary'
                      : 'secondary'
                    : 'outline'
                }
                size="sm"
                onClick={() => {
                  setReportType(tab);
                  setPage(1);
                }}
              >
                {tab === 'all'
                  ? 'All Reports'
                  : tab === 'lost'
                  ? 'Lost Items'
                  : 'Found Items'}
              </Button>
            ))}
          </div>

          {/* Grid / List / Map Switcher */}
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer',
                viewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer',
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              aria-label="Map view"
              aria-pressed={viewMode === 'map'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer',
                viewMode === 'map'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Map</span>
            </button>
          </div>
        </div>

        {/* Search & Sort Row */}
        <div className="grid gap-3 md:grid-cols-12">
          <div className="flex gap-2 md:col-span-6">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <TextInput
                aria-label="Search public reports"
                placeholder="Search item, brand, Case ID, or ask Gemini (e.g. 'black wallet near station')..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchInput.trim().split(/\s+/).length >= 4) {
                    void handleAiSmartSearch();
                  }
                }}
                className="pl-10"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleVoiceSearch}
              disabled={listeningVoice}
              aria-label={listeningVoice ? 'Listening for voice search' : 'Voice search with Web Speech'}
              title="Voice Search (Google / Web Speech)"
              className="shrink-0"
            >
              {listeningVoice ? (
                <MicOff className="h-4 w-4 text-rose-600" aria-hidden="true" />
              ) : (
                <Mic className="h-4 w-4 text-blue-600" aria-hidden="true" />
              )}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={searchInput.trim().length < 3 || aiSearching}
              onClick={handleAiSmartSearch}
              title="Use Google Gemini to convert natural language into structured filters"
              className="shrink-0"
            >
              <Sparkles className="h-4 w-4 text-violet-600" />
              <span className="hidden sm:inline">
                {aiSearching ? 'Thinking...' : 'Gemini AI'}
              </span>
            </Button>
          </div>

          <div className="md:col-span-3">
            <SelectInput
              aria-label="Sort reports"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as DiscoverySortOption);
                setPage(1);
              }}
            >
              <option value="newest">Sort: Newest First</option>
              <option value="oldest">Sort: Oldest First</option>
              <option value="distance" disabled={!referencePoint}>
                Sort: Nearest Distance {!referencePoint ? '(Set Area First)' : ''}
              </option>
            </SelectInput>
          </div>

          <div className="flex items-center gap-2 md:col-span-3">
            <Button
              type="button"
              variant="outline"
              fullWidth
              leftIcon={<SlidersHorizontal className="h-4 w-4" />}
              onClick={() => setFiltersOpen((prev) => !prev)}
            >
              {filtersOpen ? 'Hide Filters' : 'Show Filters'}
            </Button>
          </div>
        </div>

        {aiSearchNote && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50/70 px-3.5 py-2 text-xs text-violet-900">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Sparkles className="h-3.5 w-3.5 text-violet-600" />
              {aiSearchNote}
            </span>
            <button
              type="button"
              onClick={() => setAiSearchNote(null)}
              className="text-violet-700 hover:text-violet-900 font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Filter Panel */}
        {filtersOpen && (
          <div className="space-y-4 border-t border-slate-100 pt-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <FormField id="filter-category" label="Category">
                <SelectInput
                  id="filter-category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value as 'all' | ItemCategory);
                    setPage(1);
                  }}
                >
                  <option value="all">All Categories</option>
                  {ITEM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </SelectInput>
              </FormField>

              <FormField id="filter-location" label="Location Keyword">
                <TextInput
                  id="filter-location"
                  placeholder="e.g., Library, Metro"
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                />
              </FormField>

              <FormField id="filter-status" label="Report Status">
                <SelectInput
                  id="filter-status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as 'all' | LiveReportStatus);
                    setPage(1);
                  }}
                >
                  <option value="all">All Active Statuses</option>
                  <option value="open">Open</option>
                  <option value="under_review">Under Review</option>
                  <option value="matched_pending_verification">
                    Pending Verification
                  </option>
                </SelectInput>
              </FormField>

              <FormField id="filter-date-from" label="From Date">
                <TextInput
                  id="filter-date-from"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                />
              </FormField>

              <FormField id="filter-date-to" label="To Date">
                <TextInput
                  id="filter-date-to"
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                />
              </FormField>
            </div>

            {/* Distance & Manual Location Controls */}
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 lg:flex-row lg:items-end lg:justify-between">
              <div className="grid flex-1 gap-3 sm:grid-cols-3">
                <FormField id="distance-area-search" label="Distance Center Area">
                  <div className="flex gap-1.5">
                    <TextInput
                      id="distance-area-search"
                      placeholder="City, station, or campus..."
                      value={areaSearch}
                      onChange={(e) => setAreaSearch(e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!areaSearch.trim()}
                      onClick={() => void handleManualAreaLookup()}
                    >
                      Set
                    </Button>
                  </div>
                </FormField>

                <FormField id="distance-radius" label="Max Distance">
                  <SelectInput
                    id="distance-radius"
                    value={maxDistanceKm}
                    disabled={!referencePoint}
                    onChange={(e) => {
                      setMaxDistanceKm(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Any Distance</option>
                    <option value="5">Within 5 km</option>
                    <option value="10">Within 10 km</option>
                    <option value="25">Within 25 km</option>
                    <option value="50">Within 50 km</option>
                  </SelectInput>
                </FormField>

                <div className="flex flex-wrap items-end gap-2">
                  <Button
                    type="button"
                    variant={selectingMapRef ? 'primary' : 'outline'}
                    size="sm"
                    leftIcon={<MapPin className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setViewMode('map');
                      setSelectingMapRef((prev) => !prev);
                    }}
                  >
                    {selectingMapRef ? 'Click Map...' : 'Pick on Map'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={<Navigation className="h-3.5 w-3.5" />}
                    onClick={handleAskUserGeolocation}
                  >
                    Use My Location
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isAuthenticated && (
                  <Button
                    type="button"
                    variant={savedOnly ? 'violet' : 'outline'}
                    size="sm"
                    leftIcon={<Bookmark className="h-3.5 w-3.5" />}
                    onClick={() => setSavedOnly((prev) => !prev)}
                  >
                    Saved ({savedKeys.size})
                  </Button>
                )}
                {hasActiveFilters && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                    onClick={handleClearFilters}
                  >
                    Clear Filters
                  </Button>
                )}
              </div>
            </div>

            {referencePoint && (
              <p className="text-xs font-medium text-blue-700">
                Distance center active: {referencePoint.label} ({referencePoint.lat},{' '}
                {referencePoint.lng})
              </p>
            )}
            {geoStatus && <p className="text-xs text-slate-600">{geoStatus}</p>}
          </div>
        )}
      </Card>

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
            const isSaved = savedKeys.has(key);

            return (
              <Card
                key={key}
                hoverable
                padding="none"
                className="flex h-full flex-col overflow-hidden"
              >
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
                      onClick={() => void handleToggleBookmark(item)}
                      className={cn(
                        'absolute top-3 right-3 rounded-lg p-2 shadow-sm transition-colors cursor-pointer',
                        isSaved
                          ? 'bg-violet-600 text-white'
                          : 'bg-white/90 text-slate-600 hover:bg-white'
                      )}
                    >
                      <Bookmark
                        className="h-4 w-4"
                        fill={isSaved ? 'currentColor' : 'none'}
                      />
                    </button>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                      <Tag className="h-3.5 w-3.5 text-slate-400" />
                      {item.category}
                      {item.brand ? ` • ${item.brand}` : ''}
                    </span>
                    <Badge variant={STATUS_BADGE_MAP[item.status]}>
                      {getStatusLabel(item.status)}
                    </Badge>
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
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                        <span className="truncate">{item.location_summary}</span>
                      </span>
                      {item.distance_km !== null && (
                        <span className="shrink-0 font-semibold text-blue-600">
                          {item.distance_km} km
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDisplayDate(item.event_date)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" />
                        {item.approximate_time}
                      </span>
                    </div>
                  </div>

                  <Link
                    to={`/items/${item.report_type}/${item.id}`}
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
          })}
        </div>
      ) : (
        /* List View */
        <div className="space-y-4">
          {displayedItems.map((item) => {
            const key = `${item.report_type}:${item.id}`;
            const isSaved = savedKeys.has(key);

            return (
              <Card key={key} padding="sm" hoverable>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-4 min-w-0">
                    <img
                      src={item.main_image_url || '/samples/placeholder-item.svg'}
                      alt={item.item_name}
                      className="h-24 w-32 shrink-0 rounded-xl border border-slate-200 object-cover bg-slate-100"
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
                        <Badge variant={STATUS_BADGE_MAP[item.status]}>
                          {getStatusLabel(item.status)}
                        </Badge>
                      </div>
                      <h2 className="truncate text-base font-semibold text-slate-900">
                        {item.item_name}
                      </h2>
                      <p className="line-clamp-1 text-sm text-slate-600">
                        {item.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-blue-600" />
                          {item.location_summary}
                          {item.distance_km !== null ? ` (${item.distance_km} km)` : ''}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatDisplayDate(item.event_date)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isAuthenticated && (
                      <Button
                        type="button"
                        variant={isSaved ? 'violet' : 'outline'}
                        size="sm"
                        aria-label={isSaved ? 'Remove bookmark' : 'Bookmark report'}
                        onClick={() => void handleToggleBookmark(item)}
                      >
                        <Bookmark
                          className="h-4 w-4"
                          fill={isSaved ? 'currentColor' : 'none'}
                        />
                      </Button>
                    )}
                    <Link
                      to={`/items/${item.report_type}/${item.id}`}
                      className={buttonClassNames({ variant: 'primary', size: 'sm' })}
                    >
                      View Details
                    </Link>
                  </div>
                </div>
              </Card>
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
