import { ShieldCheck } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../../context/AuthContext';

export function AdminPage() {
  const { profile, user } = useAuth();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
            Admin Console
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Protected administrative view accessible only to verified admin profiles.
          </p>
        </div>
        <Badge variant="navy">Verified Admin</Badge>
      </div>

      <Card>
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Role Verification Active
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Signed in as <span className="font-medium">{profile?.email || user?.email}</span>{' '}
              with database role <span className="font-mono font-semibold">{profile?.role}</span>.
              Moderation and AI matching tools will be added in later phases.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
