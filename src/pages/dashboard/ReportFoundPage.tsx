import { FoundItemForm } from '../../components/forms/FoundItemForm';

export function ReportFoundPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
          Report a Found Item
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Log an item you discovered so its rightful owner can identify and reclaim it
          safely.
        </p>
      </div>

      <FoundItemForm />
    </div>
  );
}
