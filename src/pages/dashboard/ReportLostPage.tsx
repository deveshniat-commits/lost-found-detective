import { LostItemForm } from '../../components/forms/LostItemForm';

export function ReportLostPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
          Report a Lost Item
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Provide clear item details, last seen location, and optional identifying
          features to help recovery.
        </p>
      </div>

      <LostItemForm />
    </div>
  );
}
