import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  MapPin,
  PackageCheck,
  PackageSearch,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ItemCard } from '../../components/items/ItemCard';
import { ItemDetailModal } from '../../components/items/ItemDetailModal';
import { Badge } from '../../components/ui/Badge';
import { buttonClassNames } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useDemoApp } from '../../context/DemoAppContext';
import { PLATFORM_SAMPLE_STATS } from '../../data/mockData';
import type { ItemReport } from '../../types';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'File a Structured Report',
    description:
      'Log a lost or found item with clear details, approximate time, location, and an optional local photo.',
    icon: PackageSearch,
    accent: 'bg-blue-50 text-blue-600',
  },
  {
    step: '02',
    title: 'Upcoming AI Semantic Indexing',
    description:
      'In Phase 2+, multimodal embeddings will compare descriptions, categories, locations, and visual attributes.',
    icon: Cpu,
    accent: 'bg-violet-50 text-violet-600',
  },
  {
    step: '03',
    title: 'Safe Community Verification',
    description:
      'Owners verify hidden identifying features before coordinating a secure, privacy-preserving handover.',
    icon: ShieldCheck,
    accent: 'bg-emerald-50 text-emerald-600',
  },
];

export function LandingPage() {
  const { reports } = useDemoApp();
  const [selectedItem, setSelectedItem] = useState<ItemReport | null>(null);

  const recentSampleItems = reports.slice(0, 3);

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-hero-mesh relative overflow-hidden border-b border-slate-200/70">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="lg:col-span-7"
            >
              <Badge variant="violet" dot className="mb-5">
                Phase 1 Frontend Preview • Sample Data Only
              </Badge>

              <h1 className="text-4xl font-extrabold tracking-tight text-[#0B1437] sm:text-5xl lg:text-6xl">
                Reunite Lost Belongings with{' '}
                <span className="bg-linear-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">
                  Intelligent Recovery
                </span>
              </h1>

              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
                Lost &amp; Found Detective organizes lost and found reports with
                structured metadata, clean community browsing, and a roadmap built
                for upcoming AI-powered matching.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/dashboard/report-lost"
                  className={buttonClassNames({ variant: 'primary', size: 'lg' })}
                >
                  <PackageSearch className="h-5 w-5" />
                  <span>Report Lost Item</span>
                </Link>
                <Link
                  to="/dashboard/report-found"
                  className={buttonClassNames({ variant: 'violet', size: 'lg' })}
                >
                  <PackageCheck className="h-5 w-5" />
                  <span>Report Found Item</span>
                </Link>
                <Link
                  to="/browse"
                  className={buttonClassNames({ variant: 'outline', size: 'lg' })}
                >
                  <span>Browse Sample Listings</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-blue-600" />
                  Guided Lost &amp; Found Intake
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-violet-600" />
                  Privacy-First Verification Flow
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  AI Matching Planned (Phase 2+)
                </span>
              </div>
            </motion.div>

            {/* Hero Preview Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <Card className="border-slate-200/90 bg-white/95 p-6 shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-blue-600 uppercase">
                      Illustrative Preview
                    </p>
                    <h2 className="mt-0.5 text-lg font-bold text-[#0B1437]">
                      Structured Case Intake
                    </h2>
                  </div>
                  <Badge variant="navy">Demo UI</Badge>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900">
                        AirPods Pro (2nd Gen)
                      </span>
                      <Badge variant="rose">Lost Sample</Badge>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                      <MapPin className="h-3.5 w-3.5 text-blue-600" />
                      Central Library — North Courtyard
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900">
                        Brown Leather Bifold Wallet
                      </span>
                      <Badge variant="emerald">Found Sample</Badge>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                      <MapPin className="h-3.5 w-3.5 text-violet-600" />
                      Union Metro Station — Platform 2
                    </p>
                  </div>

                  <div className="rounded-xl border border-violet-200 bg-violet-50/70 p-3.5 text-xs text-violet-950">
                    <p className="font-semibold">Phase 1 Scope Note</p>
                    <p className="mt-0.5 text-violet-800">
                      Live database persistence, user auth, and automated AI matching
                      will be activated in subsequent phases.
                    </p>
                  </div>
                </div>
              </Card>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Platform Statistics (Clearly Labelled Sample/Demo Data) */}
      <section className="border-b border-slate-200/80 bg-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold tracking-wider text-slate-500 uppercase">
              Platform Benchmarks &amp; Sample/Demo Metrics
            </h2>
            <Badge variant="neutral">Clearly Labelled Sample Data</Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PLATFORM_SAMPLE_STATS.map((stat) => (
              <Card key={stat.label} padding="sm" className="bg-slate-50/70">
                <p className="text-3xl font-extrabold tracking-tight text-[#0B1437]">
                  {stat.value}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {stat.label}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">{stat.detail}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="blue">Workflow Overview</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1437] sm:text-4xl">
              How Lost &amp; Found Detective Works
            </h2>
            <p className="mt-3 text-base text-slate-600">
              A three-stage recovery flow built for speed, accuracy, and trustworthy
              handovers.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.step} hoverable className="flex flex-col">
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-bold tracking-widest text-slate-400">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </Card>
              );
            })}
          </div>

          <div className="mt-8 text-center">
            <Link
              to="/how-it-works"
              className={buttonClassNames({ variant: 'outline', size: 'md' })}
            >
              <span>Explore Detailed Workflow</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Recently Reported Sample Items */}
      <section className="border-y border-slate-200/80 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Badge variant="navy">Sample Showcase</Badge>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1437]">
                Recently Reported Sample Items
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Illustrative sample listings showing how lost and found cards appear.
                These are demonstration entries, not live user submissions.
              </p>
            </div>
            <Link
              to="/browse"
              className={buttonClassNames({ variant: 'primary', size: 'md' })}
            >
              <span>View All Sample Listings</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {recentSampleItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                onViewDetails={(selected) => setSelectedItem(selected)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* AI-Powered Matching Explanation */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="bg-navy-gradient overflow-hidden rounded-3xl p-8 text-white shadow-xl sm:p-12">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  Planned AI Architecture (Phase 2+)
                </span>
                <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                  Why AI-Powered Matching Changes Recovery
                </h2>
                <p className="mt-4 text-base leading-relaxed text-slate-300">
                  Manual keyword search misses everyday phrasing differences—like
                  &ldquo;slate earbuds&rdquo; versus &ldquo;dark wireless headphones&rdquo;.
                  Our upcoming AI engine is designed to compare structured attributes,
                  spatial proximity, time windows, and visual cues without exposing
                  private identifying details.
                </p>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-sm font-semibold text-white">
                      Cross-Modal Attribute Signals
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      Pairs text descriptions, category metadata, and item photos into a
                      unified candidate shortlist.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-sm font-semibold text-white">
                      Zero Fake Scores in Phase 1
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      Phase 1 focuses purely on clean UX and structured intake; live AI
                      inference connects in later phases.
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-sm">
                  <h3 className="text-base font-semibold text-white">
                    Planned Matching Pipeline
                  </h3>
                  <ol className="mt-4 space-y-3 text-sm text-slate-200">
                    <li className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-500 text-xs font-bold text-white">
                        1
                      </span>
                      <span>Normalize category, location zone, and date window</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-500 text-xs font-bold text-white">
                        2
                      </span>
                      <span>Analyze visual &amp; semantic similarity in backend</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-white">
                        3
                      </span>
                      <span>Notify reporter for private ownership verification</span>
                    </li>
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Community Recovery Section */}
      <section className="border-t border-slate-200/80 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Badge variant="blue">Community Recovery</Badge>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1437]">
                Built for Campuses, Transit Hubs &amp; Local Neighborhoods
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-600">
                Good Samaritans often want a fast, safe way to log found items without
                sharing personal contact details publicly. Lost &amp; Found Detective
                gives finders and owners one structured workspace.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              <Card className="bg-slate-50/80">
                <Users className="h-6 w-6 text-blue-600" />
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  Community-First Transparency
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Clear status badges show whether a listing is open, under review,
                  pending verification, or resolved.
                </p>
              </Card>
              <Card className="bg-slate-50/80">
                <ShieldCheck className="h-6 w-6 text-violet-600" />
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  Hidden Identifier Protection
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Dedicated fields capture optional identifying traits so real owners
                  can confirm ownership before pickup.
                </p>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <Card className="border-blue-200/80 bg-linear-to-r from-blue-50 via-white to-violet-50 p-8 text-center sm:p-12">
            <h2 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
              Try the Phase 1 Recovery Workspace
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Test the lost and found submission forms, browse sample listings, and
              explore the responsive dashboard UI locally in your browser.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/dashboard"
                className={buttonClassNames({ variant: 'primary', size: 'lg' })}
              >
                Open Dashboard Overview
              </Link>
              <Link
                to="/dashboard/report-lost"
                className={buttonClassNames({ variant: 'outline', size: 'lg' })}
              >
                Test Lost Item Form
              </Link>
            </div>
          </Card>
        </div>
      </section>

      <ItemDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
      />
    </div>
  );
}
