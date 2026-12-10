import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Cpu,
  FileText,
  Key,
  Languages,
  Laptop,
  Loader2,
  MapPin,
  Mic,
  PackageCheck,
  PackageSearch,
  Search,
  ShieldCheck,
  Shirt,
  Sparkles,
  Tag,
  Users,
  Wallet,
  Watch,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { buttonClassNames } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { SampleItemCard } from '../../components/items/SampleItemCard';
import { INITIAL_SAMPLE_REPORTS } from '../../data/mockData';
import { useTranslation } from '../../context/LanguageContext';
import { useRealtimeReports } from '../../hooks/useRealtimeReports';
import { searchPublicReports } from '../../services/discoveryService';
import { getPublicGuestReports } from '../../services/publicGuestReportService';
import type { PublicDiscoveryItem } from '../../types';
import { formatDisplayDate, getReportTypeLabel } from '../../utils/formatters';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'File a Structured Report',
    description:
      'Log a lost or found item with clear details, approximate map area, date, time, and photographs.',
    icon: PackageSearch,
    accent: 'bg-blue-50 text-blue-600',
  },
  {
    step: '02',
    title: 'Gemini AI & Weighted Matching',
    description:
      'Our backend analyzes uploaded photographs and descriptions, then scores candidate matches transparently across 5 dimensions.',
    icon: Cpu,
    accent: 'bg-violet-50 text-violet-600',
  },
  {
    step: '03',
    title: 'Safe Community Verification',
    description:
      'Owners review candidate evidence and verify hidden identifying features before coordinating a secure handover.',
    icon: ShieldCheck,
    accent: 'bg-emerald-50 text-emerald-600',
  },
];

const CATEGORY_SHOWCASE = [
  { name: 'Electronics', desc: 'Phones, laptops, earbuds, chargers', icon: Laptop, tint: 'bg-blue-50 text-blue-700' },
  { name: 'Wallets & IDs', desc: 'Wallets, transit cards, student IDs', icon: Wallet, tint: 'bg-amber-50 text-amber-800' },
  { name: 'Keys', desc: 'House keys, keyfobs, lanyard sets', icon: Key, tint: 'bg-emerald-50 text-emerald-800' },
  { name: 'Bags & Luggage', desc: 'Backpacks, totes, laptop sleeves', icon: Briefcase, tint: 'bg-violet-50 text-violet-700' },
  { name: 'Accessories', desc: 'Watches, glasses, bottles, jewelry', icon: Watch, tint: 'bg-rose-50 text-rose-700' },
  { name: 'Documents', desc: 'Notebooks, folders, folders & passes', icon: FileText, tint: 'bg-indigo-50 text-indigo-700' },
  { name: 'Clothing', desc: 'Jackets, hoodies, scarves, caps', icon: Shirt, tint: 'bg-sky-50 text-sky-700' },
  { name: 'Other', desc: 'Umbrellas, sports gear, misc items', icon: PackageSearch, tint: 'bg-slate-100 text-slate-700' },
] as const;

const GOOGLE_STACK_FEATURES = [
  {
    title: 'Google Gemini Vision',
    badge: 'gemini-2.5-flash',
    description:
      'Auto-fills report details from uploaded photos and extracts factual visual traits without fabricating details.',
    icon: Sparkles,
    href: '/ai-detective',
  },
  {
    title: 'Gemini Natural-Language Search',
    badge: 'Smart Query',
    description:
      'Converts conversational prompts like "black wallet lost near station" into structured database filters.',
    icon: Search,
    href: '/browse',
  },
  {
    title: 'Google Multilingual Translate',
    badge: '10 Languages',
    description:
      'Translate site navigation and open any report or listing cleanly in Hindi, Tamil, Telugu, Spanish, French, and more.',
    icon: Languages,
    href: '/browse',
  },
  {
    title: 'Web Speech Voice Search',
    badge: 'Hands-Free',
    description:
      'Speak your lost or found query directly into the Browse bar using Chrome / Google Web Speech recognition.',
    icon: Mic,
    href: '/browse',
  },
  {
    title: 'Google Maps & Directions',
    badge: 'Safe Zones',
    description:
      'Jump from approximate report coordinates straight into Google Maps area view and walking directions.',
    icon: MapPin,
    href: '/browse',
  },
  {
    title: 'Google Calendar Reminders',
    badge: '1-Click Schedule',
    description:
      'Schedule match verification follow-ups and transit desk check-ins directly on your Google Calendar.',
    icon: Calendar,
    href: '/ai-detective',
  },
] as const;

const ILLUSTRATIVE_STORIES = [
  {
    tag: 'Illustrative Case Study • Electronics',
    title: 'AirPods Pro Reunited at Central Library',
    summary:
      'Matched by distinctive navy carabiner and hinge scuff via Gemini Vision within hours of submission — private case serial verified prior to handover.',
    metric: '92% Visual + Text Alignment',
  },
  {
    tag: 'Illustrative Case Study • Transit',
    title: 'Leather Bifold Wallet Secured at Platform 2',
    summary:
      'Finder logged an approximate transit zone with zero personal address leaks; owner confirmed obscured transit card details cleanly.',
    metric: '< 90 sec Guided Intake',
  },
  {
    tag: 'Illustrative Case Study • Multilingual',
    title: 'Cross-Language Campus Recovery',
    summary:
      'Visiting commuter searched and translated listing details using Google Multilingual Translate and scheduled desk pickup via Google Calendar.',
    metric: '10 Supported Languages',
  },
] as const;

const FAQ_ITEMS = [
  {
    q: 'Do I need to create an account or log in to use Lost & Found Detective?',
    a: 'No mandatory sign-in is required. Anyone can browse listings, launch Google Gemini Recovery Detective, use Gemini Smart Fill, and publish quick public reports immediately. Signing in with email or Google is optional for cross-device cloud history and owner match workflows.',
  },
  {
    q: 'How does Google Gemini AI avoid inventing fake details?',
    a: 'Our server-side Gemini prompts and schema validation strictly separate observed visual facts from user text, set unclear attributes like obscured logos to null, and never generate synthetic matches if eligible live listings do not exist.',
  },
  {
    q: 'Are personal phone numbers, emails, or home addresses visible publicly?',
    a: 'Never. Public listings only expose generalized (~1 km) approximate map coordinates, item category/description, and non-PII clues. Private ownership traits and contact details are kept protected under Supabase Row-Level Security.',
  },
  {
    q: 'How does Google Multilingual Translate work on the website?',
    a: 'Use the language selector in the top bar to switch interface copy immediately using Google Gemini translation + built-in dictionaries, or launch full-page Google Translate and per-item translation links directly.',
  },
] as const;

export function LandingPage() {
  const { t } = useTranslation();
  const [recentItems, setRecentItems] = useState<PublicDiscoveryItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [lostCount, setLostCount] = useState(0);
  const [foundCount, setFoundCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadLiveOverview = useCallback(async () => {
    setLoading(true);
    const [allRes, lostRes, foundRes] = await Promise.all([
      searchPublicReports({ page: 1, pageSize: 3 }),
      searchPublicReports({ reportType: 'lost', page: 1, pageSize: 1, includeSignedUrls: false }),
      searchPublicReports({ reportType: 'found', page: 1, pageSize: 1, includeSignedUrls: false }),
    ]);
    const guestReports = getPublicGuestReports();
    const guestLost = guestReports.filter((r) => r.report_type === 'lost').length;
    const guestFound = guestReports.filter((r) => r.report_type === 'found').length;
    setRecentItems([...guestReports.slice(0, 3), ...allRes.items].slice(0, 6));
    setTotalCount(allRes.totalCount + guestReports.length);
    setLostCount(lostRes.totalCount + guestLost);
    setFoundCount(foundRes.totalCount + guestFound);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadLiveOverview();
  }, [loadLiveOverview]);

  const { isRealtimeLive } = useRealtimeReports(loadLiveOverview);

  const liveStats = [
    {
      label: 'Active Public Listings',
      value: loading ? '—' : String(totalCount),
      detail: 'Live verified database count',
    },
    {
      label: 'Open Lost Reports',
      value: loading ? '—' : String(lostCount),
      detail: 'Currently seeking owners',
    },
    {
      label: 'Open Found Reports',
      value: loading ? '—' : String(foundCount),
      detail: 'Reported by community finders',
    },
    {
      label: 'AI Analysis Engine',
      value: 'Gemini 2.5',
      detail: 'Multimodal vision & matching',
    },
  ];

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
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <Badge variant="violet" dot>
                  AI-Powered Lost &amp; Found Recovery
                </Badge>
                <Badge variant="emerald" dot>
                  {isRealtimeLive ? 'Realtime Live Sync' : 'Public Access • No Login Needed'}
                </Badge>
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-[#0B1437] sm:text-5xl lg:text-6xl">
                Reunite Lost Belongings with{' '}
                <span className="bg-linear-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">
                  Intelligent Recovery
                </span>
              </h1>

              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
                {t(
                  'Lost & Found Detective is open to everyone — report items in seconds without mandatory sign-up, search by voice or natural language, and run real-time Google Gemini Vision match scans.'
                )}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/report-lost"
                  className={buttonClassNames({ variant: 'primary', size: 'lg' })}
                >
                  <PackageSearch className="h-5 w-5" aria-hidden="true" />
                  <span>{t('Report Lost Item')}</span>
                </Link>
                <Link
                  to="/report-found"
                  className={buttonClassNames({ variant: 'violet', size: 'lg' })}
                >
                  <PackageCheck className="h-5 w-5" aria-hidden="true" />
                  <span>{t('Report Found Item')}</span>
                </Link>
                <Link
                  to="/ai-detective"
                  className={buttonClassNames({ variant: 'secondary', size: 'lg' })}
                >
                  <Sparkles className="h-5 w-5 text-violet-300" aria-hidden="true" />
                  <span>{t('Try AI Detective')}</span>
                </Link>
                <Link
                  to="/browse"
                  className={buttonClassNames({ variant: 'outline', size: 'lg' })}
                >
                  <span>{t('Browse Listings')}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-blue-600" />
                  Gemini Vision Auto-Fill
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-violet-600" />
                  Voice &amp; Natural-Language Search
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Google Maps, Calendar &amp; Translate
                </span>
              </div>
            </motion.div>

            {/* Live Activity Card */}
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
                      Live Platform Feed
                    </p>
                    <h2 className="mt-0.5 text-lg font-bold text-[#0B1437]">
                      Latest Public Reports
                    </h2>
                  </div>
                  <Badge variant="emerald" dot>
                    Live
                  </Badge>
                </div>

                <div className="mt-4 space-y-3">
                  {loading ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                      <span>Loading live reports...</span>
                    </div>
                  ) : recentItems.length === 0 ? (
                    INITIAL_SAMPLE_REPORTS.slice(0, 2).map((sample) => (
                      <Link
                        key={sample.id}
                        to="/browse"
                        className="block rounded-xl border border-slate-200 bg-slate-50 p-3.5 transition-colors hover:border-blue-300 hover:bg-blue-50/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900">
                            {sample.itemName}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="neutral">Sample</Badge>
                            <Badge
                              variant={sample.type === 'lost' ? 'rose' : 'emerald'}
                            >
                              {sample.type === 'lost' ? 'Lost' : 'Found'}
                            </Badge>
                          </div>
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                          <span className="truncate">{sample.location}</span>
                        </p>
                      </Link>
                    ))
                  ) : (
                    recentItems.slice(0, 2).map((item) => (
                      <Link
                        key={`${item.report_type}:${item.id}`}
                        to={`/items/${item.report_type}/${item.id}`}
                        className="block rounded-xl border border-slate-200 bg-slate-50 p-3.5 transition-colors hover:border-blue-300 hover:bg-blue-50/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900">
                            {item.item_name}
                          </span>
                          <Badge
                            variant={
                              item.report_type === 'lost' ? 'rose' : 'emerald'
                            }
                          >
                            {getReportTypeLabel(item.report_type)}
                          </Badge>
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                          <span className="truncate">{item.location_summary}</span>
                        </p>
                      </Link>
                    ))
                  )}

                  <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-slate-700">
                    <p className="font-semibold text-[#0B1437]">
                      Privacy-Protected Coordinates
                    </p>
                    <p className="mt-0.5 text-slate-600">
                      Public listings generalize map locations (~1 km) and protect
                      private contact details and verification clues.
                    </p>
                  </div>
                </div>
              </Card>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Live Platform Statistics */}
      <section className="border-b border-slate-200/80 bg-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold tracking-wider text-slate-500 uppercase">
              Live Platform Overview
            </h2>
            <Badge variant="blue" dot>
              Real-Time Database
            </Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {liveStats.map((stat) => (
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

      {/* Recently Reported Live Items */}
      <section className="border-y border-slate-200/80 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Badge variant="navy">Public Discovery</Badge>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1437]">
                Recently Reported Items
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Browse active lost and found reports submitted by the community.
              </p>
            </div>
            <Link
              to="/browse"
              className={buttonClassNames({ variant: 'primary', size: 'md' })}
            >
              <span>Browse All Listings</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <Card key={n} padding="none" className="overflow-hidden">
                  <div className="aspect-[16/10] animate-pulse bg-slate-200" />
                  <div className="space-y-3 p-5">
                    <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
                    <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
                  </div>
                </Card>
              ))}
            </div>
          ) : recentItems.length === 0 ? (
            <div className="mt-10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-950">
                <span>
                  Showing <strong>Sample Showcase Listings</strong> while waiting for the first live community submissions.
                </span>
                <div className="flex gap-2">
                  <Link
                    to="/dashboard/report-lost"
                    className="font-semibold text-blue-700 hover:underline"
                  >
                    Report Lost Item →
                  </Link>
                  <Link
                    to="/dashboard/report-found"
                    className="font-semibold text-violet-700 hover:underline"
                  >
                    Report Found Item →
                  </Link>
                </div>
              </div>

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {INITIAL_SAMPLE_REPORTS.slice(0, 6).map((sample) => (
                  <SampleItemCard key={sample.id} sample={sample} headingLevel="h3" />
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {recentItems.map((item) => (
                <Card
                  key={`${item.report_type}:${item.id}`}
                  hoverable
                  padding="none"
                  className="flex h-full flex-col overflow-hidden"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                    <img
                      src={item.main_image_url || '/samples/placeholder-item.svg'}
                      alt={item.item_name}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      <Badge
                        variant={item.report_type === 'lost' ? 'rose' : 'emerald'}
                        dot
                      >
                        {getReportTypeLabel(item.report_type)}
                      </Badge>
                      <Badge variant="navy" className="font-mono">
                        {item.case_id}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                      <Tag className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        {item.category}
                        {item.brand ? ` • ${item.brand}` : ''}
                      </span>
                    </div>
                    <h3 className="line-clamp-1 text-base font-semibold text-slate-900">
                      {item.item_name}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-slate-600">
                      {item.description}
                    </p>
                    <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3.5 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5 truncate">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                        <span className="truncate">{item.location_summary}</span>
                      </p>
                      <p className="flex items-center gap-1.5 text-slate-500">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>{formatDisplayDate(item.event_date)}</span>
                      </p>
                    </div>
                    <Link
                      to={`/items/${item.report_type}/${item.id}`}
                      className={buttonClassNames({
                        variant: 'outline',
                        size: 'sm',
                        fullWidth: true,
                        className: 'mt-4',
                      })}
                    >
                      View Details
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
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
                  AI-Assisted Matching Engine
                </span>
                <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                  Why AI-Powered Matching Changes Recovery
                </h2>
                <p className="mt-4 text-base leading-relaxed text-slate-300">
                  Manual keyword search misses everyday phrasing differences—like
                  &ldquo;slate earbuds&rdquo; versus &ldquo;dark wireless headphones&rdquo;.
                  Our matching engine combines Gemini visual and description analysis
                  with deterministic distance and date scoring to surface relevant
                  candidates without exposing private identifying details.
                </p>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-sm font-semibold text-white">
                      Weighted Evidence Scoring
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      Evaluates visual traits (35%), characteristics (25%),
                      descriptions (20%), location (10%), and date/time (10%).
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-sm font-semibold text-white">
                      Human-Verified Ownership
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      Candidates never auto-verify ownership—both parties confirm
                      details before handover.
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-sm">
                  <h3 className="text-base font-semibold text-white">
                    Automated Matching Pipeline
                  </h3>
                  <ol className="mt-4 space-y-3 text-sm text-slate-200">
                    <li className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-500 text-xs font-bold text-white">
                        1
                      </span>
                      <span>Extract visual attributes &amp; keywords via Gemini AI</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-500 text-xs font-bold text-white">
                        2
                      </span>
                      <span>Score eligible opposite-type reports deterministically</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-white">
                        3
                      </span>
                      <span>Present transparent candidate matches for owner review</span>
                    </li>
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Browse by Category Showcase */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Badge variant="blue">Quick Category Access</Badge>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1437]">
                {t('Browse by Category')}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Jump straight into filtered community listings across all 8 canonical item categories.
              </p>
            </div>
            <Link
              to="/browse"
              className="text-sm font-semibold text-blue-700 hover:underline"
            >
              View All Categories →
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORY_SHOWCASE.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.name}
                  to={`/browse?category=${encodeURIComponent(cat.name)}`}
                  className="group block rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                >
                  <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${cat.tint}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-[#0B1437] group-hover:text-blue-700">
                    {cat.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">{cat.desc}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Powered by Google Services */}
      <section className="border-y border-slate-200/80 bg-slate-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="violet">Google Ecosystem Architecture</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1437]">
              {t('Powered by Google Services')}
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Practical, deeply integrated Google AI and productivity workflows available to every visitor.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {GOOGLE_STACK_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <Link
                  key={feat.title}
                  to={feat.href}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 transition-all hover:border-violet-300 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <Badge variant="navy">{feat.badge}</Badge>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#0B1437]">{feat.title}</h3>
                  <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-600">
                    {feat.description}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Community Recovery Section */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Badge variant="blue">Community Recovery</Badge>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1437]">
                Built for Campuses, Transit Hubs &amp; Local Neighborhoods
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-600">
                Good Samaritans need a fast, safe way to log found items without
                sharing personal contact details publicly. Lost &amp; Found Detective
                gives finders and owners one secure recovery workspace.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              <Card className="bg-slate-50/80">
                <Users className="h-6 w-6 text-blue-600" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  Community Sightings &amp; Map Discovery
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Browse clustered OpenStreetMap zones and submit secure sightings on
                  public listings.
                </p>
              </Card>
              <Card className="bg-slate-50/80">
                <ShieldCheck className="h-6 w-6 text-violet-600" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  Hidden Identifier Protection
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Private distinguishing traits and secondary photographs stay
                  protected for owner verification.
                </p>
              </Card>
            </div>
          </div>

          {/* Illustrative Case Highlights */}
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {ILLUSTRATIVE_STORIES.map((story) => (
              <Card key={story.title} className="flex flex-col justify-between border-slate-200 bg-slate-50/70">
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-blue-700 uppercase">
                    {story.tag}
                  </p>
                  <h3 className="mt-2 text-base font-bold text-[#0B1437]">
                    {story.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {story.summary}
                  </p>
                </div>
                <div className="mt-4 border-t border-slate-200 pt-3">
                  <Badge variant="emerald">{story.metric}</Badge>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Accessible FAQ Section */}
      <section className="border-t border-slate-200/80 bg-slate-50 py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <Badge variant="navy">Quick Answers</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1437]">
              {t('Frequently Asked Questions')}
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {FAQ_ITEMS.map((faq) => (
              <details
                key={faq.q}
                className="group rounded-2xl border border-slate-200 bg-white px-5 py-4 open:border-blue-300 open:shadow-sm"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-[#0B1437] sm:text-base">
                  <span>{faq.q}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="mt-3 border-t border-slate-100 pt-3 text-sm leading-relaxed text-slate-600">
                  {faq.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <Card className="border-blue-200/80 bg-linear-to-r from-blue-50 via-white to-violet-50 p-8 text-center sm:p-12">
            <h2 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
              {t('Start Recovering Lost Belongings Today')}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              File a lost or found report in seconds without logging in, run live Google Gemini AI matching, or explore community zones.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/report-lost"
                className={buttonClassNames({ variant: 'primary', size: 'lg' })}
              >
                {t('Report Lost Item')}
              </Link>
              <Link
                to="/ai-detective"
                className={buttonClassNames({ variant: 'secondary', size: 'lg' })}
              >
                {t('Try AI Detective')}
              </Link>
              <Link
                to="/browse"
                className={buttonClassNames({ variant: 'outline', size: 'lg' })}
              >
                Browse Public Items
              </Link>
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}
