import { useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from '../../context/LanguageContext';
import { cn } from '../../utils/cn';
import { Badge } from '../ui/Badge';
import { Button, buttonClassNames } from '../ui/Button';
import { Logo } from '../ui/Logo';
import { GoogleTranslateControl } from './GoogleTranslateControl';

const PUBLIC_NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/browse', label: 'Browse Items' },
  { to: '/ai-detective', label: 'AI Detective' },
  { to: '/report-lost', label: 'Report Lost' },
  { to: '/report-found', label: 'Report Found' },
  { to: '/how-it-works', label: 'How It Works' },
];

export function PublicLayout() {
  const { isAuthenticated, profile, user, signOut } = useAuth();
  const { t } = useTranslation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const displayName =
    profile?.full_name ||
    (typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : '') ||
    user?.email?.split('@')[0] ||
    'Account';

  const handleSignOut = async () => {
    await signOut();
    setMobileMenuOpen(false);
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#0B1437] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link to="/" aria-label="Lost and Found Detective Home">
              <Logo />
            </Link>
            <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
              {PUBLIC_NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    )
                  }
                >
                  {t(link.label)}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="hidden items-center gap-2.5 md:flex">
            <GoogleTranslateControl compact />
            {isAuthenticated ? (
              <>
                <Badge variant="blue">{displayName}</Badge>
                <Link
                  to="/dashboard"
                  className={buttonClassNames({ variant: 'secondary', size: 'sm' })}
                >
                  Dashboard
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<LogOut className="h-4 w-4" />}
                  onClick={handleSignOut}
                >
                  Sign Out
                </Button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className={buttonClassNames({ variant: 'ghost', size: 'sm' })}
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className={buttonClassNames({ variant: 'outline', size: 'sm' })}
                >
                  Register
                </Link>
                <Link
                  to="/dashboard"
                  className={buttonClassNames({ variant: 'secondary', size: 'sm' })}
                >
                  Dashboard
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="inline-flex items-center justify-center rounded-lg p-2 text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600 md:hidden cursor-pointer"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-nav"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div id="mobile-primary-nav" className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Mobile Primary">
              {PUBLIC_NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'rounded-lg px-3 py-2.5 text-sm font-medium',
                      isActive
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-700 hover:bg-slate-100'
                    )
                  }
                >
                  {t(link.label)}
                </NavLink>
              ))}
            </nav>
            <div className="mt-3 border-t border-slate-100 pt-3">
              <GoogleTranslateControl />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
              {isAuthenticated ? (
                <>
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className={buttonClassNames({ variant: 'secondary', size: 'sm' })}
                  >
                    Dashboard
                  </Link>
                  <Button variant="outline" size="sm" onClick={handleSignOut}>
                    Sign Out
                  </Button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className={buttonClassNames({ variant: 'outline', size: 'sm' })}
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className={buttonClassNames({ variant: 'primary', size: 'sm' })}
                  >
                    Register
                  </Link>
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className={buttonClassNames({
                      variant: 'secondary',
                      size: 'sm',
                      className: 'col-span-2',
                    })}
                  >
                    Dashboard
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-[#0B1437] text-slate-200">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-4">
            <div className="md:col-span-2">
              <Logo inverted />
              <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-200">
                A structured lost-and-found recovery platform designed to reunite people
                with lost belongings through clear reporting and upcoming AI-assisted matching.
              </p>
              <div className="mt-4 inline-flex items-center rounded-full border border-blue-400/30 bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-100">
                AI-Powered Lost &amp; Found Recovery
              </div>
            </div>

            <nav aria-label="Footer Public Pages">
              <h2 className="text-sm font-semibold tracking-wide text-white uppercase">
                Public Pages
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link to="/" className="hover:text-white transition-colors">
                    Landing Page
                  </Link>
                </li>
                <li>
                  <Link to="/how-it-works" className="hover:text-white transition-colors">
                    How It Works
                  </Link>
                </li>
                <li>
                  <Link to="/browse" className="hover:text-white transition-colors">
                    Browse Items
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-white transition-colors">
                    Contact
                  </Link>
                </li>
              </ul>
            </nav>

            <nav aria-label="Footer Workspace Links">
              <h2 className="text-sm font-semibold tracking-wide text-white uppercase">
                Account &amp; Workspace
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link to="/dashboard" className="hover:text-white transition-colors">
                    Dashboard Overview
                  </Link>
                </li>
                <li>
                  <Link
                    to="/report-lost"
                    className="hover:text-white transition-colors"
                  >
                    Report Lost Item
                  </Link>
                </li>
                <li>
                  <Link
                    to="/report-found"
                    className="hover:text-white transition-colors"
                  >
                    Report Found Item
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-white transition-colors">
                    Sign In / Register
                  </Link>
                </li>
              </ul>
            </nav>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-white/15 pt-6 text-xs text-slate-300 sm:flex-row sm:items-center">
            <p>
              © {new Date().getFullYear()} Lost &amp; Found Detective.
            </p>
            <p>
              Protected dashboard routes and user profiles powered by Supabase.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
