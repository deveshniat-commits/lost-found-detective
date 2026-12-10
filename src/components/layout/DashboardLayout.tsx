import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  FileSearch,
  FolderKanban,
  GitCompareArrows,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  PackageSearch,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../utils/cn';
import { Badge } from '../ui/Badge';
import { Logo } from '../ui/Logo';

export function DashboardLayout() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const displayName =
    profile?.full_name ||
    (typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : '') ||
    user?.email?.split('@')[0] ||
    'Authenticated User';
  const displayEmail = profile?.email || user?.email || '';
  const displayRole = profile?.role || 'user';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const navItems = [
    { to: '/dashboard', label: 'Dashboard Overview', icon: LayoutDashboard, end: true },
    { to: '/dashboard/report-lost', label: 'Report Lost Item', icon: PackageSearch },
    { to: '/dashboard/report-found', label: 'Report Found Item', icon: PackageCheck },
    { to: '/dashboard/my-reports', label: 'My Reports', icon: FolderKanban },
    { to: '/dashboard/matches', label: 'AI Matches', icon: GitCompareArrows },
    { to: '/dashboard/browse', label: 'Browse Items', icon: FileSearch },
    {
      to: '/dashboard/notifications',
      label: 'Notifications',
      icon: Bell,
    },
    { to: '/dashboard/settings', label: 'Profile Settings', icon: Settings },
    ...(isAdmin
      ? [{ to: '/dashboard/admin', label: 'Admin Console', icon: ShieldCheck }]
      : []),
  ];

  const handleSignOut = async () => {
    await signOut();
    setSidebarOpen(false);
    navigate('/login', { replace: true });
  };

  useEffect(() => {
    if (!sidebarOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [sidebarOpen]);

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Dashboard Navigation">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-linear-to-r from-blue-600 to-violet-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              )
            }
          >
            {({ isActive }) => (
              <span className="flex items-center gap-3">
                <Icon
                  aria-hidden="true"
                  className={cn(
                    'h-4.5 w-4.5',
                    isActive ? 'text-white' : 'text-slate-600'
                  )}
                />
                <span>{item.label}</span>
              </span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#dashboard-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#0B1437] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to dashboard content
      </a>
      {/* Desktop Sidebar */}
      <aside aria-label="Dashboard sidebar" className="hidden w-72 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <Link to="/" aria-label="Lost and Found Detective Home">
            <Logo />
          </Link>
        </div>

        <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Signed In
            </span>
            <Badge variant={displayRole === 'admin' ? 'navy' : 'blue'}>
              {displayRole}
            </Badge>
          </div>
          <p className="mt-1 truncate text-sm font-medium text-slate-900">
            {displayName}
          </p>
          <p className="truncate text-xs text-slate-500">{displayEmail}</p>
        </div>

        {renderNavLinks()}

        <div className="space-y-2 border-t border-slate-200 p-4">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4 text-slate-500" />
            <span>Back to Public Site</span>
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div
          id="dashboard-mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard navigation menu"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <Link to="/" onClick={() => setSidebarOpen(false)}>
                <Logo />
              </Link>
              <button
                type="button"
                aria-label="Close sidebar"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(() => setSidebarOpen(false))}
            <div className="space-y-2 border-t border-slate-200 p-4">
              <Link
                to="/"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700"
              >
                <ArrowLeft className="h-4 w-4 text-slate-500" />
                <span>Back to Public Site</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-rose-600 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open dashboard menu"
              aria-expanded={sidebarOpen}
              aria-controls="dashboard-mobile-drawer"
              className="inline-flex items-center justify-center rounded-lg p-2 text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#0B1437]">
                Detective Dashboard
              </span>
              <Badge variant="blue" className="hidden sm:inline-flex">
                Authenticated
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/dashboard/notifications"
              className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-slate-50"
              aria-label="View notifications"
            >
              <Bell className="h-4.5 w-4.5" />
            </Link>

            <Link
              to="/dashboard/settings"
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 transition-colors hover:bg-slate-100"
            >
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={displayName}
                  className="h-7 w-7 rounded-lg object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0B1437] text-xs font-bold text-white">
                  {initials || 'U'}
                </div>
              )}
              <span className="hidden text-sm font-medium text-slate-800 sm:inline">
                {displayName}
              </span>
            </Link>
          </div>
        </header>

        <main id="dashboard-main-content" tabIndex={-1} className="flex-1 p-4 focus:outline-none sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
