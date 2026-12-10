import {
  BellRing,
  CheckCircle2,
  Cpu,
  FileText,
  Lock,
  SearchCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { buttonClassNames } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DemoBanner } from '../../components/ui/DemoBanner';

const STEPS = [
  {
    number: '01',
    title: 'Submit a Lost or Found Report',
    description:
      'Fill out our guided intake form with item category, clear description, approximate time, location, and an optional local photo.',
    icon: FileText,
    status: 'Available in Phase 1 UI',
  },
  {
    number: '02',
    title: 'Explore Community Listings',
    description:
      'Filter items by type (lost vs. found), category, status, and keywords across the responsive catalog.',
    icon: SearchCheck,
    status: 'Available in Phase 1 UI',
  },
  {
    number: '03',
    title: 'AI Similarity Matching (Upcoming)',
    description:
      'In later phases, backend AI pipelines will evaluate descriptions, photos, and spatial/time overlap to surface candidate matches.',
    icon: Cpu,
    status: 'Planned for Phase 2+',
  },
  {
    number: '04',
    title: 'Instant Recovery Alerts (Upcoming)',
    description:
      'Receive real-time notifications in-app or through connected messaging channels when potential matches appear.',
    icon: BellRing,
    status: 'Planned for Phase 2+',
  },
  {
    number: '05',
    title: 'Ownership Verification & Handover',
    description:
      'Confirm private identifying features (such as scratches, lock-screen notes, or contents) before arranging a safe pickup.',
    icon: Lock,
    status: 'UI Preview Ready',
  },
];

export function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-3xl text-center">
        <Badge variant="violet">Platform Architecture &amp; Flow</Badge>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1437] sm:text-4xl">
          How Lost &amp; Found Detective Works
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Every stage is designed to reduce friction for finders and give owners a
          structured, reliable path back to their belongings.
        </p>
      </div>

      <DemoBanner
        className="mx-auto mt-8 max-w-4xl"
        title="Phase 1 Implementation Transparency"
        message="Steps 1 and 2 run interactively in local browser state today. Automated AI matching, cloud database storage, and external notifications are intentionally reserved for later phases."
      />

      <div className="mx-auto mt-10 max-w-4xl space-y-5">
        {STEPS.map((step) => {
          const Icon = step.icon;
          const isReady = step.status.includes('Phase 1');
          return (
            <Card key={step.number} className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-blue-600 to-violet-600 text-white shadow-sm">
                <Icon className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold tracking-widest text-blue-600 uppercase">
                    Step {step.number}
                  </span>
                  <Badge variant={isReady ? 'emerald' : 'violet'}>
                    {step.status}
                  </Badge>
                </div>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">
                  {step.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {step.description}
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="mx-auto mt-12 max-w-4xl border-slate-200 bg-slate-900 text-white">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-bold">
              <CheckCircle2 className="h-5 w-5 text-blue-400" />
              Ready to try the intake forms?
            </h3>
            <p className="mt-1 text-sm text-slate-300">
              Test reporting a lost or found item inside the interactive Phase 1
              dashboard.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/dashboard/report-lost"
              className={buttonClassNames({ variant: 'primary', size: 'md' })}
            >
              Report Lost
            </Link>
            <Link
              to="/dashboard/report-found"
              className={buttonClassNames({ variant: 'violet', size: 'md' })}
            >
              Report Found
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
