import { lazy, Suspense, useEffect, type ComponentType } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import {
  AdminRoute,
  ProtectedRoute,
  PublicOnlyRoute,
} from './components/auth/RouteGuards';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { PublicLayout } from './components/layout/PublicLayout';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { NotFoundPage } from './pages/NotFoundPage';
import { LandingPage } from './pages/public/LandingPage';

function lazyNamed<
  TModule extends Record<string, unknown>,
  TKey extends keyof TModule,
>(loader: () => Promise<TModule>, exportName: TKey) {
  type Comp = TModule[TKey] extends ComponentType<infer P>
    ? ComponentType<P>
    : ComponentType;
  return lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] as Comp };
  });
}

const AdminPage = lazyNamed(() => import('./pages/dashboard/AdminPage'), 'AdminPage');
const DashboardBrowsePage = lazyNamed(
  () => import('./pages/dashboard/DashboardBrowsePage'),
  'DashboardBrowsePage'
);
const DashboardOverviewPage = lazyNamed(
  () => import('./pages/dashboard/DashboardOverviewPage'),
  'DashboardOverviewPage'
);
const EditReportPage = lazyNamed(
  () => import('./pages/dashboard/EditReportPage'),
  'EditReportPage'
);
const MatchesPage = lazyNamed(() => import('./pages/dashboard/MatchesPage'), 'MatchesPage');
const MyReportsPage = lazyNamed(
  () => import('./pages/dashboard/MyReportsPage'),
  'MyReportsPage'
);
const NotificationsPage = lazyNamed(
  () => import('./pages/dashboard/NotificationsPage'),
  'NotificationsPage'
);
const ProfileSettingsPage = lazyNamed(
  () => import('./pages/dashboard/ProfileSettingsPage'),
  'ProfileSettingsPage'
);
const ReportDetailPage = lazyNamed(
  () => import('./pages/dashboard/ReportDetailPage'),
  'ReportDetailPage'
);
const ReportFoundPage = lazyNamed(
  () => import('./pages/dashboard/ReportFoundPage'),
  'ReportFoundPage'
);
const ReportLostPage = lazyNamed(
  () => import('./pages/dashboard/ReportLostPage'),
  'ReportLostPage'
);
const BrowseItemsPage = lazyNamed(
  () => import('./pages/public/BrowseItemsPage'),
  'BrowseItemsPage'
);
const AIDetectivePage = lazyNamed(
  () => import('./pages/public/AIDetectivePage'),
  'AIDetectivePage'
);
const PublicQuickReportPage = lazyNamed(
  () => import('./pages/public/PublicQuickReportPage'),
  'PublicQuickReportPage'
);
const ContactPage = lazyNamed(() => import('./pages/public/ContactPage'), 'ContactPage');
const ForgotPasswordPage = lazyNamed(
  () => import('./pages/public/ForgotPasswordPage'),
  'ForgotPasswordPage'
);
const HowItWorksPage = lazyNamed(
  () => import('./pages/public/HowItWorksPage'),
  'HowItWorksPage'
);
const LoginPage = lazyNamed(() => import('./pages/public/LoginPage'), 'LoginPage');
const PublicItemDetailPage = lazyNamed(
  () => import('./pages/public/PublicItemDetailPage'),
  'PublicItemDetailPage'
);
const RegisterPage = lazyNamed(() => import('./pages/public/RegisterPage'), 'RegisterPage');
const ResetPasswordPage = lazyNamed(
  () => import('./pages/public/ResetPasswordPage'),
  'ResetPasswordPage'
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-8">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function AppRoutes() {
  return (
    <LanguageProvider>
      <Suspense fallback={<RouteLoadingFallback />}>
        <ScrollToTop />
        <Routes>
        {/* Public Routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/browse" element={<BrowseItemsPage />} />
          <Route path="/ai-detective" element={<AIDetectivePage />} />
          <Route path="/items/:type/:id" element={<PublicItemDetailPage />} />
          <Route path="/contact" element={<ContactPage />} />

          {/* Guest-only Auth Routes */}
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          </Route>

          {/* Recovery link target remains reachable during recovery session */}
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          <Route
            path="/report-lost"
            element={<PublicQuickReportPage reportType="lost" />}
          />
          <Route
            path="/report-found"
            element={<PublicQuickReportPage reportType="found" />}
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Protected Dashboard Routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<DashboardOverviewPage />} />
            <Route path="report-lost" element={<ReportLostPage />} />
            <Route path="report-found" element={<ReportFoundPage />} />
            <Route path="my-reports" element={<MyReportsPage />} />
            <Route path="matches" element={<MatchesPage />} />
            <Route path="reports/:type/:id" element={<ReportDetailPage />} />
            <Route path="reports/:type/:id/edit" element={<EditReportPage />} />
            <Route path="browse" element={<DashboardBrowsePage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<ProfileSettingsPage />} />

            {/* Admin-only Route */}
            <Route element={<AdminRoute />}>
              <Route path="admin" element={<AdminPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
      </Suspense>
    </LanguageProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ErrorBoundary>
          <AppRoutes />
        </ErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
  );
}
