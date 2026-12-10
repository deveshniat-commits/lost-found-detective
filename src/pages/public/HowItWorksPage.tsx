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

const STEPS = [
  {
    number: '01',
    title: 'Submit a Lost or Found Report',
    description:
      'Complete our structured intake form with category, brand, colour, detailed description, photographs, and an approximate OpenStreetMap location.',
    icon: FileText,
    tag: 'Structured Intake',
  },
  {
    number: '02',
    title: 'Automated Gemini AI Analysis',
    description:
      'Our server-side AI pipeline inspects uploaded photographs and descriptions to extract visual facts, keywords, and synonyms while keeping your original report intact.',
    icon: Cpu,
    tag: 'Gemini Vision',
  },
  {
    number: '03',
    title: 'Weighted Candidate Matching',
    description:
      'Eligible opposite-type reports are scored transparently across visual attributes (35%), characteristics (25%), descriptions (20%), location (10%), and date/time (10%).',
    icon: SearchCheck,
    tag: 'Smart Matching',
  },
  {
    number: '04',
    title: 'Community Discovery & Sightings',
    description:
      'Search public listings with privacy-generalized map clusters and submit secure sighting tips directly to report owners.',
    icon: BellRing,
    tag: 'Community',
  },
  {
    number: '05',
    title: 'Ownership Verification & Handover',
    description:
      'Both parties review candidate evidence and verify hidden identifying features before arranging a safe, privacy-preserving handover.',
    icon: Lock,
    tag: 'Verified Recovery',
  },
];

export function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-3xl text-center">
        <Badge variant="violet">Platform Workflow</Badge>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1437] sm:text-4xl">
          How Lost &amp; Found Detective Works
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Every stage is designed to reduce friction for finders and give owners a
          structured, reliable path back to their belongings.
        </p>
      </div>

      <div className="mx-auto mt-10 max-w-4xl space-y-5">
        {STEPS.map((step) => {
          const Icon = step.icon;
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
                  <Badge variant="blue">{step.tag}</Badge>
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
              Ready to report or search an item?
            </h3>
            <p className="mt-1 text-sm text-slate-300">
              File a lost or found report or browse live community listings.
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
