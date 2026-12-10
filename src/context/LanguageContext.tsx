import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

export interface LanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
}

export const WEBSITE_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी (Hindi)' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ் (Tamil)' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు (Telugu)' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español (Spanish)' },
  { code: 'fr', label: 'French', nativeLabel: 'Français (French)' },
  { code: 'de', label: 'German', nativeLabel: 'Deutsch (German)' },
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية (Arabic)' },
  { code: 'ja', label: 'Japanese', nativeLabel: '日本語 (Japanese)' },
  { code: 'zh-CN', label: 'Chinese', nativeLabel: '中文 (Chinese)' },
];

const STATIC_DICTIONARY: Record<string, Record<string, string>> = {
  hi: {
    Home: 'होम',
    'Browse Items': 'आइटम देखें',
    'AI Detective': 'AI डिटेक्टिव',
    'Report Lost': 'खोया रिपोर्ट करें',
    'Report Found': 'मिला रिपोर्ट करें',
    'How It Works': 'यह कैसे काम करता है',
    'Report Lost Item': 'खोया हुआ सामान रिपोर्ट करें',
    'Report Found Item': 'मिला हुआ सामान रिपोर्ट करें',
    'Try AI Detective': 'AI डिटेक्टिव आज़माएं',
    'Browse Listings': 'लिस्टिंग देखें',
    'Recently Reported Items': 'हाल ही में रिपोर्ट किए गए आइटम',
    'Browse by Category': 'श्रेणी के अनुसार खोजें',
    'Powered by Google Services': 'Google सेवाओं द्वारा संचालित',
    'Frequently Asked Questions': 'अक्सर पूछे जाने वाले प्रश्न',
  },
  ta: {
    Home: 'முகப்பு',
    'Browse Items': 'பொருட்களைத் தேடு',
    'AI Detective': 'AI துப்பறிவாளர்',
    'Report Lost': 'தொலைந்ததை பதிவிடு',
    'Report Found': 'கிடைத்ததை பதிவிடு',
    'How It Works': 'எப்படி செயல்படுகிறது',
    'Report Lost Item': 'தொலைந்த பொருளைப் பதிவிடு',
    'Report Found Item': 'கிடைத்த பொருளைப் பதிவிடு',
    'Try AI Detective': 'AI துப்பறிவாளர்',
    'Browse Listings': 'பட்டியல்களைப் பார்',
    'Recently Reported Items': 'சமீபத்தில் பதிவான பொருட்கள்',
    'Browse by Category': 'வகையின் அடிப்படையில் தேடு',
    'Powered by Google Services': 'Google சேவைகளால் இயக்கப்படுகிறது',
    'Frequently Asked Questions': 'அடிக்கடி கேட்கப்படும் கேள்விகள்',
  },
  te: {
    Home: 'హోమ్',
    'Browse Items': 'వస్తువులు చూడండి',
    'AI Detective': 'AI డిటెక్టివ్',
    'Report Lost': 'పోయినవి నమోదు',
    'Report Found': 'దొరికినవి నమోదు',
    'How It Works': 'ఎలా పనిచేస్తుంది',
    'Report Lost Item': 'పోయిన వస్తువు నమోదు చేయండి',
    'Report Found Item': 'దొరికిన వస్తువు నమోదు చేయండి',
    'Try AI Detective': 'AI డిటెక్టివ్ ప్రయత్నించండి',
    'Browse Listings': 'లిస్టింగ్స్ చూడండి',
    'Recently Reported Items': 'ఇటీవల నమోదైన వస్తువులు',
    'Browse by Category': 'వర్గం వారీగా చూడండి',
    'Powered by Google Services': 'Google సేవల ద్వారా శక్తివంతం',
    'Frequently Asked Questions': 'తరచుగా అడిగే ప్రశ్నలు',
  },
  es: {
    Home: 'Inicio',
    'Browse Items': 'Explorar Artículos',
    'AI Detective': 'Detective IA',
    'Report Lost': 'Reportar Perdido',
    'Report Found': 'Reportar Encontrado',
    'How It Works': 'Cómo Funciona',
    'Report Lost Item': 'Reportar Artículo Perdido',
    'Report Found Item': 'Reportar Artículo Encontrado',
    'Try AI Detective': 'Probar Detective IA',
    'Browse Listings': 'Ver Listados',
    'Recently Reported Items': 'Artículos Reportados Recientemente',
    'Browse by Category': 'Explorar por Categoría',
    'Powered by Google Services': 'Impulsado por Servicios de Google',
    'Frequently Asked Questions': 'Preguntas Frecuentes',
  },
  fr: {
    Home: 'Accueil',
    'Browse Items': 'Parcourir',
    'AI Detective': 'Détective IA',
    'Report Lost': 'Signaler Perdu',
    'Report Found': 'Signaler Trouvé',
    'How It Works': 'Comment ça Marche',
    'Report Lost Item': 'Signaler un Objet Perdu',
    'Report Found Item': 'Signaler un Objet Trouvé',
    'Try AI Detective': 'Essayer Détective IA',
    'Browse Listings': 'Voir les Annonces',
    'Recently Reported Items': 'Objets Signalés Récemment',
    'Browse by Category': 'Parcourir par Catégorie',
    'Powered by Google Services': 'Propulsé par les Services Google',
    'Frequently Asked Questions': 'Questions Fréquentes',
  },
};

export const TRANSLATABLE_CORE_PHRASES = [
  'Home',
  'Browse Items',
  'AI Detective',
  'Report Lost',
  'Report Found',
  'How It Works',
  'Report Lost Item',
  'Report Found Item',
  'Try AI Detective',
  'Browse Listings',
  'Recently Reported Items',
  'Browse by Category',
  'Powered by Google Services',
  'Frequently Asked Questions',
  'Lost & Found Detective is open to everyone — report items in seconds without mandatory sign-up, search by voice or natural language, and run real-time Google Gemini Vision match scans.',
  'Why AI-Powered Matching Changes Recovery',
  'Start Recovering Lost Belongings Today',
];

interface LanguageContextValue {
  language: string;
  translating: boolean;
  setLanguage: (langCode: string) => Promise<void>;
  t: (englishText: string) => string;
  getGoogleTranslatePageUrl: () => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

const STORAGE_LANG_KEY = 'lfd_website_lang';

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<string>(() => {
    if (typeof window === 'undefined') return 'en';
    return window.localStorage.getItem(STORAGE_LANG_KEY) || 'en';
  });
  const [translating, setTranslating] = useState(false);
  const [dynamicMap, setDynamicMap] = useState<Record<string, Record<string, string>>>({});

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  const setLanguage = useCallback(
    async (langCode: string) => {
      const normalized = WEBSITE_LANGUAGES.some((l) => l.code === langCode)
        ? langCode
        : 'en';
      setLanguageState(normalized);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(STORAGE_LANG_KEY, normalized);
      }

      if (normalized === 'en' || dynamicMap[normalized]) {
        return;
      }

      setTranslating(true);
      try {
        const res = await fetch('/api/translate-ui', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            target_language: normalized,
            strings: TRANSLATABLE_CORE_PHRASES,
          }),
        });
        if (res.ok) {
          const payload = (await res.json()) as {
            translations?: Record<string, string>;
          };
          if (payload.translations) {
            setDynamicMap((prev) => ({
              ...prev,
              [normalized]: payload.translations!,
            }));
          }
        }
      } catch {
        // Fallback to static dictionary silently if server endpoint unavailable
      } finally {
        setTranslating(false);
      }
    },
    [dynamicMap]
  );

  const t = useCallback(
    (englishText: string): string => {
      if (language === 'en') return englishText;
      return (
        dynamicMap[language]?.[englishText] ||
        STATIC_DICTIONARY[language]?.[englishText] ||
        englishText
      );
    },
    [language, dynamicMap]
  );

  const getGoogleTranslatePageUrl = useCallback((): string => {
    const currentUrl =
      typeof window !== 'undefined'
        ? window.location.href
        : 'https://lost-found-detective.workers.dev';
    const target = language === 'en' ? 'hi' : language;
    return `https://translate.google.com/translate?sl=auto&tl=${encodeURIComponent(
      target
    )}&u=${encodeURIComponent(currentUrl)}`;
  }, [language]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      translating,
      setLanguage,
      t,
      getGoogleTranslatePageUrl,
    }),
    [language, translating, setLanguage, t, getGoogleTranslatePageUrl]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

const DEFAULT_FALLBACK: LanguageContextValue = {
  language: 'en',
  translating: false,
  setLanguage: async () => {},
  t: (s) => s,
  getGoogleTranslatePageUrl: () => 'https://translate.google.com',
};

export function useTranslation(): LanguageContextValue {
  return useContext(LanguageContext) ?? DEFAULT_FALLBACK;
}
