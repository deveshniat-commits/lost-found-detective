import { useMemo, useState } from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { ITEM_CATEGORIES } from '../../data/mockData';
import type { ItemCategory, ItemReport, ReportStatus, ReportType } from '../../types';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { DemoBanner } from '../ui/DemoBanner';
import { SelectInput, TextInput } from '../ui/FormFields';
import { ItemCard } from './ItemCard';
import { ItemDetailModal } from './ItemDetailModal';

interface BrowseCatalogProps {
  items: ItemReport[];
  heading?: string;
  subheading?: string;
}

export function BrowseCatalog({
  items,
  heading = 'Browse Reported Items',
  subheading = 'Explore sample lost and found listings across categories and locations.',
}: BrowseCatalogProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ReportType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ItemCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all');
  const [selectedItem, setSelectedItem] = useState<ItemReport | null>(null);

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!normalizedQuery) return true;
      return (
        item.itemName.toLowerCase().includes(normalizedQuery) ||
        item.description.toLowerCase().includes(normalizedQuery) ||
        item.location.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [items, query, typeFilter, categoryFilter, statusFilter]);

  const hasActiveFilters =
    query.trim() !== '' ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    statusFilter !== 'all';

  const resetFilters = () => {
    setQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
            {heading}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{subheading}</p>
        </div>
        <div className="text-sm font-medium text-slate-600">
          Showing <span className="font-semibold text-slate-900">{filteredItems.length}</span> of{' '}
          {items.length} listings
        </div>
      </div>

      <DemoBanner
        title="Sample & Local Demo Catalog"
        message="Preloaded cards are clearly badged as Sample Data for Phase 1 demonstration—not actual user submissions. Reports you submit during this session appear here locally."
      />

      <Card padding="sm" className="bg-white/90">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <TextInput
              aria-label="Search items"
              placeholder="Search by item name, location, or description..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          <div className="md:col-span-2">
            <SelectInput
              aria-label="Filter by report type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | ReportType)}
            >
              <option value="all">All Types</option>
              <option value="lost">Lost Only</option>
              <option value="found">Found Only</option>
            </SelectInput>
          </div>

          <div className="md:col-span-3">
            <SelectInput
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | ItemCategory)
              }
            >
              <option value="all">All Categories</option>
              {ITEM_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </SelectInput>
          </div>

          <div className="md:col-span-2">
            <SelectInput
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | ReportStatus)
              }
            >
              <option value="all">All Statuses</option>
              <option value="active">Open Listing</option>
              <option value="under_review">Under Review</option>
              <option value="pending_verification">Pending Verification</option>
              <option value="resolved">Resolved</option>
            </SelectInput>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Filter className="h-3.5 w-3.5" />
              Active filters applied
            </span>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={resetFilters}
            >
              Reset Filters
            </Button>
          </div>
        )}
      </Card>

      {filteredItems.length === 0 ? (
        <Card className="py-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            No listings match your current filters
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Try clearing a category filter or searching with broader keywords.
          </p>
          <div className="mt-4">
            <Button variant="outline" onClick={resetFilters}>
              Clear All Filters
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              onViewDetails={(selected) => setSelectedItem(selected)}
            />
          ))}
        </div>
      )}

      <ItemDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
      />
    </div>
  );
}
