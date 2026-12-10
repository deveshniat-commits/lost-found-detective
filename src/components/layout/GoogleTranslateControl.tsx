import { ExternalLink, Languages, Loader2 } from 'lucide-react';
import { WEBSITE_LANGUAGES, useTranslation } from '../../context/LanguageContext';

export function GoogleTranslateControl({ compact = false }: { compact?: boolean }) {
  const { language, translating, setLanguage, getGoogleTranslatePageUrl } =
    useTranslation();

  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="relative inline-flex items-center">
        {translating ? (
          <Loader2
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 animate-spin text-blue-600"
          />
        ) : (
          <Languages
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-blue-600"
          />
        )}
        <select
          aria-label="Google Multilingual Translate Language"
          value={language}
          onChange={(e) => void setLanguage(e.target.value)}
          className="h-9 rounded-lg border border-slate-300 bg-white pr-2 pl-8 text-xs font-medium text-slate-800 transition-colors hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 cursor-pointer"
        >
          {WEBSITE_LANGUAGES.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {compact ? lang.label : lang.nativeLabel}
            </option>
          ))}
        </select>
      </div>

      {language !== 'en' && (
        <a
          href={getGoogleTranslatePageUrl()}
          target="_blank"
          rel="noopener noreferrer"
          title="Open entire page in Google Translate"
          aria-label="Open full page in Google Translate"
          className="inline-flex h-9 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 text-xs font-medium text-blue-800 hover:bg-blue-100"
        >
          <span className="hidden xl:inline">Google Translate</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
