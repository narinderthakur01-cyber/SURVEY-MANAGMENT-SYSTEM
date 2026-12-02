import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { SupervisorDashboard } from './pages/supervisor/SupervisorDashboard';
import { SurveyListPage } from './pages/admin/SurveyListPage';
import { SurveyBuilderPage } from './pages/admin/SurveyBuilderPage';
import { AdminTaskManagementPage } from './pages/admin/AdminTaskManagementPage';
import { LiveTrackingPage } from './pages/admin/LiveTrackingPage';
import { WorkerTaskDashboard } from './pages/worker/WorkerTaskDashboard';
import { TaskExecutionPage } from './pages/worker/TaskExecutionPage';
import { PublicSurveyPage } from './pages/public/PublicSurveyPage';
import { LandingPage } from './pages/public/LandingPage';
import { ResponsesPage } from './pages/admin/ResponsesPage';
import { AnalyticsPage } from './pages/admin/AnalyticsPage';
import { AuditSettingsPage } from './pages/admin/AuditSettingsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { Loader2 } from 'lucide-react';

// Dynamic redirect component based on user role
const RootRedirect: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuthStore();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0C1311]">
        <Loader2 className="w-8 h-8 text-[#BCE378] animate-spin" />
      </div>
    );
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
      <Routes>
        {/* Public Login Route */}
        <Route path="/login" element={<LoginPage />} />

        {/* Public Respondent Survey Route */}
        <Route path="/s/:slug" element={<PublicSurveyPage />} />

        {/* Surveys List Route (Admin & Supervisor) */}
        <Route
          path="/admin/surveys"
          element={
            <ProtectedRoute allowedRoles={['ADMIN', 'SUPERVISOR']}>
              <Layout>
                <SurveyListPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Survey Builder Route (Admin & authorized Supervisor) */}
        <Route
          path="/admin/surveys/:surveyId/builder"
          element={
            <ProtectedRoute allowedRoles={['ADMIN', 'SUPERVISOR']}>
              <Layout>
                <SurveyBuilderPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Responses & Quality Flags (Admin & Supervisor) */}
        <Route
          path="/admin/responses"
          element={
            <ProtectedRoute allowedRoles={['ADMIN', 'SUPERVISOR']}>
              <Layout>
                <ResponsesPage />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/supervisor/responses"
          element={
            <ProtectedRoute allowedRoles={['SUPERVISOR', 'ADMIN']}>
              <Layout>
                <ResponsesPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Analytics & Reports (Admin & Supervisor) */}
        <Route
          path="/admin/analytics"
          element={
            <ProtectedRoute allowedRoles={['ADMIN', 'SUPERVISOR']}>
              <Layout>
                <AnalyticsPage />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/supervisor/analytics"
          element={
            <ProtectedRoute allowedRoles={['SUPERVISOR', 'ADMIN']}>
              <Layout>
                <AnalyticsPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Audit & Settings (Admin Only) */}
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

        {/* Notifications (All Authenticated Roles) */}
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

        {/* Tasks Management Route (Admin & Supervisor) */}
        <Route
          path="/admin/tasks"
          element={
            <ProtectedRoute allowedRoles={['ADMIN', 'SUPERVISOR']}>
              <Layout>
                <AdminTaskManagementPage />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/supervisor/tasks"
          element={
            <ProtectedRoute allowedRoles={['SUPERVISOR', 'ADMIN']}>
              <Layout>
                <AdminTaskManagementPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Live Tracking Map (Admin & Supervisor) */}
        <Route
          path="/admin/tracking"
          element={
            <ProtectedRoute allowedRoles={['ADMIN', 'SUPERVISOR']}>
              <Layout>
                <LiveTrackingPage />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/supervisor/tracking"
          element={
            <ProtectedRoute allowedRoles={['SUPERVISOR', 'ADMIN']}>
              <Layout>
                <LiveTrackingPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Worker Tasks Portal & Survey Execution */}
        <Route
          path="/worker/tasks"
          element={
            <ProtectedRoute allowedRoles={['WORKER', 'SUPERVISOR', 'ADMIN']}>
              <Layout>
                <WorkerTaskDashboard />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/worker/tasks/:taskId/execute"
          element={
            <ProtectedRoute allowedRoles={['WORKER', 'SUPERVISOR', 'ADMIN']}>
              <Layout>
                <TaskExecutionPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Admin Portal */}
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

        {/* Supervisor Portal */}
        <Route
          path="/supervisor"
          element={
            <ProtectedRoute allowedRoles={['SUPERVISOR', 'ADMIN']}>
              <Layout>
                <SupervisorDashboard />
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Worker Portal */}
        <Route
          path="/worker"
          element={
            <ProtectedRoute allowedRoles={['WORKER', 'SUPERVISOR', 'ADMIN']}>
              <Layout>
                <WorkerTaskDashboard />
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Access Denied Route */}
        <Route path="/unauthorized" element={<UnauthorizedPage />} />

        {/* Public 3D Landing Page */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/landing" element={<LandingPage />} />

        {/* Dynamic Authenticated Redirect */}
        <Route path="/app" element={<RootRedirect />} />

        {/* Fallback Route */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
