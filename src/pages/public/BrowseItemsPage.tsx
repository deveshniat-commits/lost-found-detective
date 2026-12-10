import { DiscoveryCatalog } from '../../components/items/DiscoveryCatalog';

export function BrowseItemsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <DiscoveryCatalog
        heading="Browse & Search Lost & Found Items"
        subheading="Search live reports stored in Supabase across categories, approximate locations, and date ranges."
      />
    </div>
  );
}
