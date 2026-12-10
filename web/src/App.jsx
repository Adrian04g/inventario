import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from './store/auth';
import LoginPage from './features/auth/LoginPage';

const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage'));
const PurchasesPage = lazy(() => import('./features/purchases/PurchasesPage'));
const UsersPage = lazy(() => import('./features/users/UsersPage'));
const ProductsPage = lazy(() => import('./features/products/ProductsPage'));

function ProtectedRoute({ children }) {
  const accessToken = useAuthStore((state) => state.accessToken);
  return accessToken ? children : <Navigate to="/login" replace />;
}

function LazyPage({ children }) {
  return (
    <Suspense fallback={<main className="dashboard-content"><div className="dashboard-skeleton" /></main>}>
      {children}
    </Suspense>
  );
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
      <Route path="/" element={<ProtectedRoute><LazyPage><DashboardPage /></LazyPage></ProtectedRoute>} />
      <Route path="/purchases" element={<ProtectedRoute><LazyPage><PurchasesPage /></LazyPage></ProtectedRoute>} />
      <Route path="/users" element={<ProtectedRoute><LazyPage><UsersPage /></LazyPage></ProtectedRoute>} />
      <Route path="/products" element={<ProtectedRoute><LazyPage><ProductsPage /></LazyPage></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
