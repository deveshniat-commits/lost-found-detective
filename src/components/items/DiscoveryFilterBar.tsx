import {
  Bookmark,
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
} from 'lucide-react';
import { ITEM_CATEGORIES } from '../../data/mockData';
import type {
  DiscoverySortOption,
  ItemCategory,
  LiveReportStatus,
  ReportType,
} from '../../types';
import { cn } from '../../utils/cn';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { FormField, SelectInput, TextInput } from '../ui/FormFields';

interface DiscoveryFilterBarProps {
  reportType: 'all' | ReportType;
  onReportTypeChange: (next: 'all' | ReportType) => void;
  viewMode: 'grid' | 'list' | 'map';
  onViewModeChange: (next: 'grid' | 'list' | 'map') => void;
  searchInput: string;
  onSearchInputChange: (next: string) => void;
  onVoiceSearch: () => void;
  listeningVoice: boolean;
  onAiSmartSearch: () => void;
  aiSearching: boolean;
  aiSearchNote: string | null;
  onDismissAiNote: () => void;
  sort: DiscoverySortOption;
  onSortChange: (next: DiscoverySortOption) => void;
  filtersOpen: boolean;
  onToggleFilters: () => void;
  category: 'all' | ItemCategory;
  onCategoryChange: (next: 'all' | ItemCategory) => void;
  locationFilter: string;
  onLocationFilterChange: (next: string) => void;
  statusFilter: 'all' | LiveReportStatus;
  onStatusFilterChange: (next: 'all' | LiveReportStatus) => void;
  dateFrom: string;
  onDateFromChange: (next: string) => void;
  dateTo: string;
  onDateToChange: (next: string) => void;
  areaSearch: string;
  onAreaSearchChange: (next: string) => void;
  onManualAreaLookup: () => void;
  maxDistanceKm: string;
  onMaxDistanceKmChange: (next: string) => void;
  referencePoint: { lat: number; lng: number; label: string } | null;
  selectingMapRef: boolean;
  onToggleMapSelect: () => void;
  onAskGeolocation: () => void;
  geoStatus: string | null;
  isAuthenticated: boolean;
  savedOnly: boolean;
  savedCount: number;
  onToggleSavedOnly: () => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

export function DiscoveryFilterBar({
  reportType,
  onReportTypeChange,
  viewMode,
  onViewModeChange,
  searchInput,
  onSearchInputChange,
  onVoiceSearch,
  listeningVoice,
  onAiSmartSearch,
  aiSearching,
  aiSearchNote,
  onDismissAiNote,
  sort,
  onSortChange,
  filtersOpen,
  onToggleFilters,
  category,
  onCategoryChange,
  locationFilter,
  onLocationFilterChange,
  statusFilter,
  onStatusFilterChange,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  areaSearch,
  onAreaSearchChange,
  onManualAreaLookup,
  maxDistanceKm,
  onMaxDistanceKmChange,
  referencePoint,
  selectingMapRef,
  onToggleMapSelect,
  onAskGeolocation,
  geoStatus,
  isAuthenticated,
  savedOnly,
  savedCount,
  onToggleSavedOnly,
  hasActiveFilters,
  onClearFilters,
}: DiscoveryFilterBarProps) {
  return (
    <Card padding="sm" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Report type tabs"
        >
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
              onClick={() => onReportTypeChange(tab)}
            >
              {tab === 'all'
                ? 'All Reports'
                : tab === 'lost'
                ? 'Lost Items'
                : 'Found Items'}
            </Button>
          ))}
        </div>

        <div
          role="group"
          aria-label="View mode"
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1"
        >
          {(
            [
              { id: 'grid', label: 'Grid', aria: 'Grid view', Icon: LayoutGrid },
              { id: 'list', label: 'List', aria: 'List view', Icon: List },
              { id: 'map', label: 'Map', aria: 'Map view', Icon: MapIcon },
            ] as const
          ).map(({ id, label, aria, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onViewModeChange(id)}
              aria-label={aria}
              aria-pressed={viewMode === id}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer',
                viewMode === id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Search & Sort Row */}
      <div className="grid gap-3 md:grid-cols-12">
        <div className="flex gap-2 md:col-span-6">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500"
            />
            <TextInput
              aria-label="Search public reports"
              placeholder="Search item, brand, Case ID, or ask Gemini (e.g. 'black wallet near station')..."
              value={searchInput}
              onChange={(e) => onSearchInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchInput.trim().split(/\s+/).length >= 4) {
                  onAiSmartSearch();
                }
              }}
              className="pl-10"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onVoiceSearch}
            disabled={listeningVoice}
            aria-label={
              listeningVoice ? 'Listening for voice search' : 'Voice search with Web Speech'
            }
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
            onClick={onAiSmartSearch}
            title="Use Google Gemini to convert natural language into structured filters"
            className="shrink-0"
          >
            <Sparkles className="h-4 w-4 text-violet-300" aria-hidden="true" />
            <span className="hidden sm:inline">
              {aiSearching ? 'Thinking...' : 'Gemini AI'}
            </span>
          </Button>
        </div>

        <div className="md:col-span-3">
          <SelectInput
            aria-label="Sort reports"
            value={sort}
            onChange={(e) => onSortChange(e.target.value as DiscoverySortOption)}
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
            aria-expanded={filtersOpen}
            leftIcon={<SlidersHorizontal className="h-4 w-4" />}
            onClick={onToggleFilters}
          >
            {filtersOpen ? 'Hide Filters' : 'Show Filters'}
          </Button>
        </div>
      </div>

      {aiSearchNote && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50/70 px-3.5 py-2 text-xs text-violet-900"
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Sparkles className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
            {aiSearchNote}
          </span>
          <button
            type="button"
            onClick={onDismissAiNote}
            className="font-semibold text-violet-800 hover:text-violet-950 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {filtersOpen && (
        <div className="space-y-4 border-t border-slate-100 pt-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <FormField id="filter-category" label="Category">
              <SelectInput
                id="filter-category"
                value={category}
                onChange={(e) => onCategoryChange(e.target.value as 'all' | ItemCategory)}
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
                onChange={(e) => onLocationFilterChange(e.target.value)}
              />
            </FormField>

            <FormField id="filter-status" label="Report Status">
              <SelectInput
                id="filter-status"
                value={statusFilter}
                onChange={(e) =>
                  onStatusFilterChange(e.target.value as 'all' | LiveReportStatus)
                }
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
                onChange={(e) => onDateFromChange(e.target.value)}
              />
            </FormField>

            <FormField id="filter-date-to" label="To Date">
              <TextInput
                id="filter-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => onDateToChange(e.target.value)}
              />
            </FormField>
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 lg:flex-row lg:items-end lg:justify-between">
            <div className="grid flex-1 gap-3 sm:grid-cols-3">
              <FormField id="distance-area-search" label="Distance Center Area">
                <div className="flex gap-1.5">
                  <TextInput
                    id="distance-area-search"
                    placeholder="City, station, or campus..."
                    value={areaSearch}
                    onChange={(e) => onAreaSearchChange(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!areaSearch.trim()}
                    onClick={onManualAreaLookup}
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
                  onChange={(e) => onMaxDistanceKmChange(e.target.value)}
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
                  onClick={onToggleMapSelect}
                >
                  {selectingMapRef ? 'Click Map...' : 'Pick on Map'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<Navigation className="h-3.5 w-3.5" />}
                  onClick={onAskGeolocation}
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
                  aria-pressed={savedOnly}
                  leftIcon={<Bookmark className="h-3.5 w-3.5" />}
                  onClick={onToggleSavedOnly}
                >
                  Saved ({savedCount})
                </Button>
              )}
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={onClearFilters}
                >
                  Clear Filters
                </Button>
              )}
            </div>
          </div>

          {referencePoint && (
            <p className="text-xs font-medium text-blue-700" role="status">
              Distance center active: {referencePoint.label} ({referencePoint.lat},{' '}
              {referencePoint.lng})
            </p>
          )}
          {geoStatus && (
            <p className="text-xs text-slate-600" role="status" aria-live="polite">
              {geoStatus}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
