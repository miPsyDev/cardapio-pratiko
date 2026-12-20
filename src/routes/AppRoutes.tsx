import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { CategoryPage } from '../pages/catalog/CategoryPage';
import { CheckoutPage } from '../pages/catalog/CheckoutPage';
import { HomePage } from '../pages/catalog/HomePage';
import { OrderConfirmationPage } from '../pages/catalog/OrderConfirmationPage';
import { PrivacyPage } from '../pages/catalog/PrivacyPage';
import { ProductPage } from '../pages/catalog/ProductPage';

// Isolamento completo do bundle administrativo via React.lazy() (Seção 2.1)
const PrivateRoute = lazy(() => import('./PrivateRoute'));
const AdminLoginPage = lazy(() => import('../pages/admin/LoginPage'));
const AdminOrdersPage = lazy(() => import('../pages/admin/OrdersPage'));
const AdminProductsPage = lazy(() => import('../pages/admin/ProductsPage'));
const AdminCategoriesPage = lazy(() => import('../pages/admin/CategoriesPage'));
const AdminSettingsPage = lazy(() => import('../pages/admin/SettingsPage'));

function AdminRouteFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface text-ink-muted">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Loader2 className="h-5 w-5 animate-spin text-brand-primary" />
        Carregando painel administrativo...
      </div>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Rotas públicas do catálogo */}
      <Route path="/" element={<HomePage />} />
      <Route path="/c/:categorySlug" element={<CategoryPage />} />
      <Route path="/p/:productSlug" element={<ProductPage />} />
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/pedido-confirmado" element={<OrderConfirmationPage />} />
      <Route path="/privacidade" element={<PrivacyPage />} />

      {/* Rotas administrativas isoladas sob demanda */}
      <Route
        path="/admin/login"
        element={
          <Suspense fallback={<AdminRouteFallback />}>
            <AdminLoginPage />
          </Suspense>
        }
      />
      <Route
        path="/admin"
        element={
          <Suspense fallback={<AdminRouteFallback />}>
            <PrivateRoute>
              <AdminOrdersPage />
            </PrivateRoute>
          </Suspense>
        }
      />
      <Route
        path="/admin/produtos"
        element={
          <Suspense fallback={<AdminRouteFallback />}>
            <PrivateRoute>
              <AdminProductsPage />
            </PrivateRoute>
          </Suspense>
        }
      />
      <Route
        path="/admin/categorias"
        element={
          <Suspense fallback={<AdminRouteFallback />}>
            <PrivateRoute>
              <AdminCategoriesPage />
            </PrivateRoute>
          </Suspense>
        }
      />
      <Route
        path="/admin/configuracoes"
        element={
          <Suspense fallback={<AdminRouteFallback />}>
            <PrivateRoute>
              <AdminSettingsPage />
            </PrivateRoute>
          </Suspense>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
