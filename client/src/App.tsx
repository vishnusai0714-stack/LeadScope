import { Suspense, lazy } from 'react';
import {
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom';
import { useAuth } from './hooks/useAuth.js';
import { AppShell } from './components/layout/AppShell.js';
import { SetAccessTokenProvider } from './hooks/useAuth.js';
import { publicRegistrationEnabled } from './lib/runtime-config.js';

const Login = lazy(() => import('./pages/Login.tsx'));
const Register = lazy(() => import('./pages/Register.tsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.tsx'));
const Profile = lazy(() => import('./pages/Profile.tsx'));
const UserManagement = lazy(() => import('./pages/UserManagement.tsx'));
const UserDetails = lazy(() => import('./pages/UserDetails.tsx'));
const NewUser = lazy(() => import('./pages/NewUser.tsx'));
const NotFound = lazy(() => import('./pages/NotFound.tsx'));
const Unauthorized = lazy(() => import('./pages/Unauthorized.tsx'));
const LeadsDashboard = lazy(() => import('./pages/LeadsDashboard.tsx'));
const AddLead = lazy(() => import('./pages/AddLead.tsx'));
const LeadDetails = lazy(() => import('./pages/LeadDetails.tsx'));
const LeadEdit = lazy(() => import('./pages/LeadEdit.tsx'));
const PipelinePage = lazy(() => import('./pages/PipelinePage.tsx'));
const FollowUpsPage = lazy(() => import('./pages/FollowUpsPage.tsx'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage.tsx'));

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  return user ? <Navigate to="/dashboard" replace /> : <>{children}</>;
}

function PrivateRoute({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: ('ADMIN' | 'RESEARCHER')[];
}) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role as any)) {
    return <Navigate to="/unauthorized" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <SetAccessTokenProvider>
      <Suspense fallback={null}>
        <Routes>
            <Route
              path="/login"
              element={
                <PublicRoute>
                  <Login />
                </PublicRoute>
              }
            />
            <Route
              path="/register"
              element={
                publicRegistrationEnabled ? (
                  <PublicRoute>
                    <Register />
                  </PublicRoute>
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/dashboard"
              element={
                <PrivateRoute roles={['ADMIN', 'RESEARCHER']}>
                  <AppShell>
                    <Dashboard />
                  </AppShell>
                </PrivateRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <PrivateRoute roles={['ADMIN', 'RESEARCHER']}>
                  <AppShell>
                    <Profile />
                  </AppShell>
                </PrivateRoute>
              }
            />
            <Route
              path="/users"
              element={
                <PrivateRoute roles={['ADMIN']}>
                  <AppShell>
                    <UserManagement />
                  </AppShell>
                </PrivateRoute>
              }
            />
            <Route
              path="/users/new"
              element={
                <PrivateRoute roles={['ADMIN']}>
                  <AppShell>
                    <NewUser />
                  </AppShell>
                </PrivateRoute>
              }
            />
            <Route
              path="/users/:id"
              element={
                <PrivateRoute roles={['ADMIN']}>
                  <AppShell>
                    <UserDetails />
                  </AppShell>
                </PrivateRoute>
              }
            />
            <Route
              path="/pipeline"
              element={
                <PrivateRoute roles={['ADMIN', 'RESEARCHER']}>
                  <AppShell>
                    <PipelinePage />
                  </AppShell>
                </PrivateRoute>
              }
            />
            <Route
              path="/follow-ups"
              element={
                <PrivateRoute roles={['ADMIN', 'RESEARCHER']}>
                  <AppShell>
                    <FollowUpsPage />
                  </AppShell>
                </PrivateRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <PrivateRoute roles={['ADMIN', 'RESEARCHER']}>
                  <AppShell>
                    <AnalyticsPage />
                  </AppShell>
                </PrivateRoute>
              }
            />
            <Route
              path="/leads"
              element={
                <PrivateRoute roles={['ADMIN', 'RESEARCHER']}>
                  <AppShell>
                    <LeadsDashboard />
                  </AppShell>
                </PrivateRoute>
              }
            />
            <Route
              path="/leads/new"
              element={
                <PrivateRoute roles={['ADMIN', 'RESEARCHER']}>
                  <AppShell>
                    <AddLead />
                  </AppShell>
                </PrivateRoute>
              }
            />
            <Route
              path="/leads/:id"
              element={
                <PrivateRoute roles={['ADMIN', 'RESEARCHER']}>
                  <AppShell>
                    <LeadDetails />
                  </AppShell>
                </PrivateRoute>
              }
            />
            <Route
              path="/leads/:id/edit"
              element={
                <PrivateRoute roles={['ADMIN', 'RESEARCHER']}>
                  <AppShell>
                    <LeadEdit />
                  </AppShell>
                </PrivateRoute>
              }
            />
            <Route path="/unauthorized" element={<Unauthorized />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
    </SetAccessTokenProvider>
  );
}
