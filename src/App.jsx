import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastViewport } from './components/ui/ToastViewport';
import { AdminLayout } from './layouts/AdminLayout';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentationPage } from './pages/DocumentationPage';
import { FileUploadPage } from './pages/FileUploadPage';
import { LoginPage } from './pages/LoginPage';
import { LogsPage } from './pages/LogsPage';
import { RequestDetailsPage } from './pages/RequestDetailsPage';
import { RequestsPage } from './pages/RequestsPage';
import { UserDetailsPage } from './pages/UserDetailsPage';
import { UsersPage } from './pages/UsersPage';
import { useAppStore } from './store/appStore';

function getHomePath(role) {
  return role === 'employee' ? '/admin/requests' : '/admin/dashboard';
}

function ProtectedRoute({ children, roles }) {
  const session = useAppStore((state) => state.session);
  if (!session) return <Navigate replace to="/login" />;
  if (roles && !roles.includes(session.user.role)) return <Navigate replace to={getHomePath(session.user.role)} />;
  return children;
}

export default function App() {
  const theme = useAppStore((state) => state.theme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<LoginPage />} path="/login" />
        <Route
          element={
            <ProtectedRoute roles={['super_admin', 'admin', 'moderator', 'manager', 'employee']}>
              <AdminLayout />
            </ProtectedRoute>
          }
          path="/admin"
        >
          <Route element={<Navigate replace to={getHomePath(useAppStore.getState().session?.user?.role)} />} index />
          <Route
            element={
              <ProtectedRoute roles={['super_admin', 'admin', 'moderator', 'manager']}>
                <DashboardPage />
              </ProtectedRoute>
            }
            path="dashboard"
          />
          <Route
            element={
              <ProtectedRoute roles={['super_admin', 'admin']}>
                <UsersPage />
              </ProtectedRoute>
            }
            path="users"
          />
          <Route
            element={
              <ProtectedRoute roles={['super_admin', 'admin']}>
                <UserDetailsPage />
              </ProtectedRoute>
            }
            path="users/:userId"
          />
          <Route
            element={
              <ProtectedRoute roles={['super_admin', 'admin', 'moderator', 'manager', 'employee']}>
                <UserDetailsPage />
              </ProtectedRoute>
            }
            path="profile"
          />
          <Route element={<RequestsPage />} path="requests" />
          <Route element={<RequestDetailsPage />} path="requests/:requestId" />
          <Route
            element={
              <ProtectedRoute roles={['super_admin', 'admin', 'moderator', 'manager', 'employee']}>
                <DocumentationPage />
              </ProtectedRoute>
            }
            path="docs"
          />
          <Route
            element={
              <ProtectedRoute roles={['super_admin', 'admin', 'moderator', 'manager', 'employee']}>
                <FileUploadPage />
              </ProtectedRoute>
            }
            path="uploads"
          />
          <Route
            element={
              <ProtectedRoute roles={['super_admin', 'admin', 'moderator', 'manager']}>
                <LogsPage />
              </ProtectedRoute>
            }
            path="logs"
          />
        </Route>
        <Route element={<Navigate replace to={getHomePath(useAppStore.getState().session?.user?.role)} />} path="*" />
      </Routes>
      <ToastViewport />
    </BrowserRouter>
  );
}
