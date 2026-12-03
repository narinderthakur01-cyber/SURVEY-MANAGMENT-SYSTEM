import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { Loader2 } from 'lucide-react';

const ExhibitionPage = lazy(() =>
  import('./pages/public/ExhibitionPage').then((m) => ({ default: m.ExhibitionPage }))
);
const LandingPage = lazy(() =>
  import('./pages/public/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const PublicSurveyPage = lazy(() =>
  import('./pages/public/PublicSurveyPage').then((m) => ({ default: m.PublicSurveyPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const AdminDashboard = lazy(() =>
  import('./pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const SupervisorDashboard = lazy(() =>
  import('./pages/supervisor/SupervisorDashboard').then((m) => ({ default: m.SupervisorDashboard }))
);
const SurveyListPage = lazy(() =>
  import('./pages/admin/SurveyListPage').then((m) => ({ default: m.SurveyListPage }))
);
const SurveyBuilderPage = lazy(() =>
  import('./pages/admin/SurveyBuilderPage').then((m) => ({ default: m.SurveyBuilderPage }))
);
const AdminTaskManagementPage = lazy(() =>
  import('./pages/admin/AdminTaskManagementPage').then((m) => ({ default: m.AdminTaskManagementPage }))
);
const LiveTrackingPage = lazy(() =>
  import('./pages/admin/LiveTrackingPage').then((m) => ({ default: m.LiveTrackingPage }))
);
const WorkerTaskDashboard = lazy(() =>
  import('./pages/worker/WorkerTaskDashboard').then((m) => ({ default: m.WorkerTaskDashboard }))
);
const TaskExecutionPage = lazy(() =>
  import('./pages/worker/TaskExecutionPage').then((m) => ({ default: m.TaskExecutionPage }))
);
const ResponsesPage = lazy(() =>
  import('./pages/admin/ResponsesPage').then((m) => ({ default: m.ResponsesPage }))
);
const AnalyticsPage = lazy(() =>
  import('./pages/admin/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const AuditSettingsPage = lazy(() =>
  import('./pages/admin/AuditSettingsPage').then((m) => ({ default: m.AuditSettingsPage }))
);
const NotificationsPage = lazy(() =>
  import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const SupportTicketsPage = lazy(() =>
  import('./pages/SupportTicketsPage').then((m) => ({ default: m.SupportTicketsPage }))
);

const PageLoader: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg-base)]">
    <Loader2 className="w-8 h-8 text-[var(--color-accent-primary)] animate-spin" />
  </div>
);

const RootRedirect: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuthStore();

  if (isLoading) {
    return <PageLoader />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  switch (user.role?.name) {
    case 'ADMIN':
      return <Navigate to="/admin" replace />;
    case 'SUPERVISOR':
      return <Navigate to="/supervisor" replace />;
    case 'WORKER':
      return <Navigate to="/worker" replace />;
    default:
      return <Navigate to="/login" replace />;
  }
};

export default function App() {
  const { initAuth } = useAuthStore();

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/s/:slug" element={<PublicSurveyPage />} />

          <Route
            path="/admin/surveys"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Layout>
                  <SurveyListPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/supervisor/surveys"
            element={
              <ProtectedRoute allowedRoles={['SUPERVISOR']}>
                <Layout>
                  <SurveyListPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/surveys/:surveyId/builder"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Layout>
                  <SurveyBuilderPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/supervisor/surveys/:surveyId/builder"
            element={
              <ProtectedRoute allowedRoles={['SUPERVISOR']}>
                <Layout>
                  <SurveyBuilderPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/responses"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Layout>
                  <ResponsesPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/supervisor/responses"
            element={
              <ProtectedRoute allowedRoles={['SUPERVISOR']}>
                <Layout>
                  <ResponsesPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/analytics"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Layout>
                  <AnalyticsPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/supervisor/analytics"
            element={
              <ProtectedRoute allowedRoles={['SUPERVISOR']}>
                <Layout>
                  <AnalyticsPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/audit"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Layout>
                  <AuditSettingsPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/support"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Layout>
                  <SupportTicketsPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/support"
            element={
              <ProtectedRoute allowedRoles={['ADMIN', 'SUPERVISOR', 'WORKER']}>
                <Layout>
                  <SupportTicketsPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/notifications"
            element={
              <ProtectedRoute allowedRoles={['ADMIN', 'SUPERVISOR', 'WORKER']}>
                <Layout>
                  <NotificationsPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/tasks"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Layout>
                  <AdminTaskManagementPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/supervisor/tasks"
            element={
              <ProtectedRoute allowedRoles={['SUPERVISOR']}>
                <Layout>
                  <AdminTaskManagementPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/tracking"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Layout>
                  <LiveTrackingPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/supervisor/tracking"
            element={
              <ProtectedRoute allowedRoles={['SUPERVISOR']}>
                <Layout>
                  <LiveTrackingPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/worker/tasks"
            element={
              <ProtectedRoute allowedRoles={['WORKER']}>
                <Layout>
                  <WorkerTaskDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/worker/tasks/:taskId/execute"
            element={
              <ProtectedRoute allowedRoles={['WORKER']}>
                <Layout>
                  <TaskExecutionPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Layout>
                  <AdminDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/supervisor"
            element={
              <ProtectedRoute allowedRoles={['SUPERVISOR']}>
                <Layout>
                  <SupervisorDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/worker"
            element={
              <ProtectedRoute allowedRoles={['WORKER']}>
                <Layout>
                  <WorkerTaskDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route path="/unauthorized" element={<UnauthorizedPage />} />
          <Route path="/" element={<ExhibitionPage />} />
          <Route path="/exhibition" element={<ExhibitionPage />} />
          <Route path="/world" element={<LandingPage />} />
          <Route path="/landing" element={<LandingPage />} />
          <Route path="/app" element={<RootRedirect />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
