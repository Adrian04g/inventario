import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from './store/auth';
import LoginPage from './features/auth/LoginPage';

const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage'));

function ProtectedRoute({ children }) {
  const accessToken = useAuthStore((state) => state.accessToken);
  return accessToken ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const clearSession = useAuthStore((state) => state.clearSession);

  useEffect(() => {
    window.addEventListener('inventory:session-expired', clearSession);
    return () => window.removeEventListener('inventory:session-expired', clearSession);
  }, [clearSession]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={(
          <ProtectedRoute>
            <Suspense fallback={<main className="dashboard-content"><div className="dashboard-skeleton" /></main>}>
              <DashboardPage />
            </Suspense>
          </ProtectedRoute>
        )}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
