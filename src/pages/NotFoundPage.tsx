import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonClassNames } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-16">
      <Card className="max-w-md text-center">
        <p className="text-sm font-bold tracking-widest text-violet-600 uppercase">
          404 — Page Not Found
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[#0B1437]">
          We couldn&apos;t find that route
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Return to the home page or jump directly into the dashboard preview.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/" className={buttonClassNames({ variant: 'primary', size: 'sm' })}>
            <ArrowLeft className="h-4 w-4" />
            <span>Back Home</span>
          </Link>
          <Link
            to="/dashboard"
            className={buttonClassNames({ variant: 'outline', size: 'sm' })}
          >
            Dashboard Overview
          </Link>
        </div>
      </Card>
    </div>
  );
}
