import {
  Briefcase,
  Calendar,
  Cpu,
  FileText,
  Key,
  Languages,
  Laptop,
  MapPin,
  Mic,
  PackageSearch,
  Search,
  ShieldCheck,
  Shirt,
  Sparkles,
  Wallet,
  Watch,
} from 'lucide-react';

export const HOW_IT_WORKS_STEPS = [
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
] as const;

export const CATEGORY_SHOWCASE = [
  {
    name: 'Electronics',
    desc: 'Phones, laptops, earbuds, chargers',
    icon: Laptop,
    tint: 'bg-blue-50 text-blue-700',
  },
  {
    name: 'Wallets & IDs',
    desc: 'Wallets, transit cards, student IDs',
    icon: Wallet,
    tint: 'bg-amber-50 text-amber-800',
  },
  {
    name: 'Keys',
    desc: 'House keys, keyfobs, lanyard sets',
    icon: Key,
    tint: 'bg-emerald-50 text-emerald-800',
  },
  {
    name: 'Bags & Luggage',
    desc: 'Backpacks, totes, laptop sleeves',
    icon: Briefcase,
    tint: 'bg-violet-50 text-violet-700',
  },
  {
    name: 'Accessories',
    desc: 'Watches, glasses, bottles, jewelry',
    icon: Watch,
    tint: 'bg-rose-50 text-rose-700',
  },
  {
    name: 'Documents',
    desc: 'Notebooks, folders & study passes',
    icon: FileText,
    tint: 'bg-indigo-50 text-indigo-700',
  },
  {
    name: 'Clothing',
    desc: 'Jackets, hoodies, scarves, caps',
    icon: Shirt,
    tint: 'bg-sky-50 text-sky-700',
  },
  {
    name: 'Other',
    desc: 'Umbrellas, sports gear, misc items',
    icon: PackageSearch,
    tint: 'bg-slate-100 text-slate-700',
  },
] as const;

export const GOOGLE_STACK_FEATURES = [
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

export const ILLUSTRATIVE_STORIES = [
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

export const FAQ_ITEMS = [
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
