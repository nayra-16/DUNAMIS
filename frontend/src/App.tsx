import { AdminLayout } from '@/layouts/AdminLayout';
import { CustomerLayout } from '@/layouts/CustomerLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { FeatureUnavailablePage } from '@/pages/FeatureUnavailablePage';
import { Navigate, Route, Routes } from 'react-router-dom';

// Public pages
import { AddressesPage } from '@/pages/customer/AddressesPage';
import { CartPage } from '@/pages/customer/CartPage';
import { CheckoutPage } from '@/pages/customer/CheckoutPage';
import { FavoritesPage } from '@/pages/customer/FavoritesPage';
import { OrderDetailsPage } from '@/pages/customer/OrderDetailsPage';
import { OrdersPage } from '@/pages/customer/OrdersPage';
import { PaymentReturnPage } from '@/pages/customer/PaymentReturnPage';
import { ProfilePage } from '@/pages/customer/ProfilePage';
import {
  ForgotPasswordPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from '@/pages/public/AuthActionPages';
import { CatalogPage } from '@/pages/public/CatalogPage';
import { HomePage } from '@/pages/public/HomePage';
import { LegalPage } from '@/pages/public/LegalPage';
import { LoginPage } from '@/pages/public/LoginPage';
import { ProductDetailPage } from '@/pages/public/ProductDetailPage';
import { RegisterPage } from '@/pages/public/RegisterPage';
import { TrackingPage } from '@/pages/public/TrackingPage';

// Customer pages
import { CustomerDashboardPage } from '@/pages/customer/DashboardPage';

// Admin pages
import { CategoriesPage } from '@/pages/admin/CategoriesPage';
import { AdminDashboardPage } from '@/pages/admin/DashboardPage';
import { DeliveriesPage } from '@/pages/admin/DeliveriesPage';
import { InventoryPage } from '@/pages/admin/InventoryPage';
import { AdminOrdersPage } from '@/pages/admin/OrdersPage';
import { AdminPaymentsPage } from '@/pages/admin/PaymentsPage';
import { ProductsPage } from '@/pages/admin/ProductsPage';
import { AdminRefundsPage } from '@/pages/admin/RefundsPage';
import { RelaysPage } from '@/pages/admin/RelaysPage';
import { AdminUsersPage } from '@/pages/admin/UsersPage';
import { RelayLocatorPage } from '@/pages/public/RelayLocatorPage';

// Auth guard
import { AuthGuard } from '@/components/auth/AuthGuard';
import { RoleGuard } from '@/components/auth/RoleGuard';

function App() {
  return (
    <Routes>
      {/* Public routes */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/catalog/:categorySlug" element={<CatalogPage />} />
        <Route path="/product/:slug" element={<ProductDetailPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/search" element={<CatalogPage />} />
        <Route path="/tracking" element={<TrackingPage />} />
        <Route path="/relays" element={<RelayLocatorPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/password-reset" element={<ForgotPasswordPage />} />
        <Route path="/password-reset/reset" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/legal/:type" element={<LegalPage />} />
      </Route>

      {/* Customer protected routes */}
      <Route
        element={
          <AuthGuard>
            <RoleGuard allowedRoles={['CLIENT']}>
              <CustomerLayout />
            </RoleGuard>
          </AuthGuard>
        }
      >
        <Route path="/account" element={<CustomerDashboardPage />} />
        <Route path="/account/orders" element={<OrdersPage />} />
        <Route
          path="/account/orders/:orderId/confirmation"
          element={<OrderDetailsPage confirmation />}
        />
        <Route path="/account/orders/:orderId" element={<OrderDetailsPage />} />
        <Route path="/account/payments/return" element={<PaymentReturnPage />} />
        <Route path="/account/cart" element={<CartPage />} />
        <Route path="/account/checkout" element={<CheckoutPage />} />
        <Route path="/account/addresses" element={<AddressesPage />} />
        <Route path="/account/favorites" element={<FavoritesPage />} />
        <Route path="/account/deliveries" element={<TrackingPage />} />
        <Route path="/account/settings" element={<ProfilePage />} />
        <Route path="/account/sav" element={<FeatureUnavailablePage feature="Mon SAV" />} />
        <Route
          path="/account/sav/new"
          element={<FeatureUnavailablePage feature="Nouvelle demande SAV" />}
        />
        <Route
          path="/account/sav/:ticketId"
          element={<FeatureUnavailablePage feature="Détail de demande SAV" />}
        />
        <Route path="/account/profile" element={<ProfilePage />} />
        <Route
          path="/account/notifications"
          element={<FeatureUnavailablePage feature="Mes notifications" />}
        />
      </Route>

      {/* Admin protected routes */}
      <Route
        element={
          <AuthGuard>
            <RoleGuard allowedRoles={['ADMIN']}>
              <AdminLayout />
            </RoleGuard>
          </AuthGuard>
        }
      >
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/admin/products" element={<ProductsPage />} />
        <Route path="/admin/categories" element={<CategoriesPage />} />
        <Route
          path="/admin/promotions"
          element={<FeatureUnavailablePage feature="Gestion des promotions" />}
        />
        <Route
          path="/admin/suppliers"
          element={<FeatureUnavailablePage feature="Gestion des fournisseurs" />}
        />
        <Route path="/admin/inventory" element={<InventoryPage />} />
        <Route path="/admin/orders" element={<AdminOrdersPage />} />
        <Route path="/admin/payments" element={<AdminPaymentsPage />} />
        <Route path="/admin/refunds" element={<AdminRefundsPage />} />
        <Route path="/admin/deliveries" element={<DeliveriesPage />} />
        <Route path="/admin/relays" element={<RelaysPage />} />
        <Route
          path="/admin/shipments"
          element={<FeatureUnavailablePage feature="Gestion des expéditions" />}
        />
        <Route
          path="/admin/returns"
          element={<FeatureUnavailablePage feature="Gestion des retours" />}
        />
        <Route path="/admin/sav" element={<FeatureUnavailablePage feature="Gestion du SAV" />} />
        <Route
          path="/admin/technicians"
          element={<FeatureUnavailablePage feature="Gestion des techniciens" />}
        />
        <Route
          path="/admin/warranties"
          element={<FeatureUnavailablePage feature="Gestion des garanties" />}
        />
        <Route path="/admin/users" element={<AdminUsersPage />} />
        <Route
          path="/admin/permissions"
          element={<FeatureUnavailablePage feature="Gestion des permissions" />}
        />
        <Route path="/admin/settings" element={<FeatureUnavailablePage feature="Paramètres" />} />
        <Route
          path="/admin/audit-logs"
          element={<FeatureUnavailablePage feature="Journal d’audit" />}
        />
        <Route
          path="/admin/reports"
          element={<FeatureUnavailablePage feature="Rapports et statistiques" />}
        />
      </Route>

      {/* Redirect unknown routes to home */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
