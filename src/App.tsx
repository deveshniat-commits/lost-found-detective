import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  AdminRoute,
  ProtectedRoute,
  PublicOnlyRoute,
} from './components/auth/RouteGuards';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { PublicLayout } from './components/layout/PublicLayout';
import { AuthProvider } from './context/AuthContext';
import { DemoAppProvider } from './context/DemoAppContext';
import { NotFoundPage } from './pages/NotFoundPage';
import { AdminPage } from './pages/dashboard/AdminPage';
import { DashboardBrowsePage } from './pages/dashboard/DashboardBrowsePage';
import { DashboardOverviewPage } from './pages/dashboard/DashboardOverviewPage';
import { EditReportPage } from './pages/dashboard/EditReportPage';
import { MatchesPage } from './pages/dashboard/MatchesPage';
import { MyReportsPage } from './pages/dashboard/MyReportsPage';
import { NotificationsPage } from './pages/dashboard/NotificationsPage';
import { ProfileSettingsPage } from './pages/dashboard/ProfileSettingsPage';
import { ReportDetailPage } from './pages/dashboard/ReportDetailPage';
import { ReportFoundPage } from './pages/dashboard/ReportFoundPage';
import { ReportLostPage } from './pages/dashboard/ReportLostPage';
import { BrowseItemsPage } from './pages/public/BrowseItemsPage';
import { ContactPage } from './pages/public/ContactPage';
import { ForgotPasswordPage } from './pages/public/ForgotPasswordPage';
import { HowItWorksPage } from './pages/public/HowItWorksPage';
import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/public/LoginPage';
import { PublicItemDetailPage } from './pages/public/PublicItemDetailPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { ResetPasswordPage } from './pages/public/ResetPasswordPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function AppRoutes() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        {/* Public Routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/browse" element={<BrowseItemsPage />} />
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
            element={<Navigate to="/dashboard/report-lost" replace />}
          />
          <Route
            path="/report-found"
            element={<Navigate to="/dashboard/report-found" replace />}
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
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <DemoAppProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </DemoAppProvider>
    </AuthProvider>
  );
}
