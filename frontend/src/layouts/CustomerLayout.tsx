import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Alert, AlertDescription } from '@/components/ui/Alert';
import { useAuth } from '@/hooks/useAuth';
import {
  Bell,
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  ShoppingCart,
  Settings,
  Truck,
  User,
  Wrench,
} from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';

const navigation = [
  { name: 'Tableau de bord', href: '/account', icon: LayoutDashboard },
  { name: 'Mes commandes', href: '/account/orders', icon: Package },
  { name: 'Panier', href: '/account/cart', icon: ShoppingCart },
  { name: 'Mes favoris', href: '/account/favorites', icon: Heart },
  { name: 'Mes adresses', href: '/account/addresses', icon: MapPin },
  { name: 'Livraisons', href: '/account/deliveries', icon: Truck },
  { name: 'SAV', href: '/account/sav', icon: Wrench },
  { name: 'Notifications', href: '/account/notifications', icon: Bell },
  { name: 'Profil', href: '/account/profile', icon: User },
  { name: 'Paramètres', href: '/account/settings', icon: Settings },
];

export function CustomerLayout() {
  const { logout, error, clearError } = useAuth();
  const location = useLocation();

  return (
    <div className="min-h-screen bg-background">
      <Header />
      {error && (
        <div className="mx-auto max-w-7xl px-4 pt-4 lg:px-6">
          <Alert variant="destructive" onClose={clearError}>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        </div>
      )}
      <div className="flex">
        <aside className="hidden lg:block w-64 bg-surface border-r border-border min-h-[calc(100vh-80px)]">
          <nav className="p-4 space-y-1" aria-label="Customer navigation">
            {navigation.map(item => {
              const isActive =
                item.href === '/account'
                  ? location.pathname === item.href
                  : location.pathname.startsWith(item.href);
              return (
                <NavLink
                  key={item.name}
                  to={item.href}
                  className={({ isActive: _isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-body-md transition-colors ${
                      isActive
                        ? 'bg-primary/10 text-primary font-medium'
                        : 'text-gray-700 dark:text-gray-300 hover:bg-muted hover:text-gray-900 dark:hover:text-gray-100'
                    }`
                  }
                >
                  <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {item.name}
                </NavLink>
              );
            })}
          </nav>
          <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-border">
            <button
              onClick={logout}
              className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-body-md text-destructive hover:bg-destructive/10 transition-colors"
            >
              <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
              Déconnexion
            </button>
          </div>
        </aside>
        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
      <Footer />
    </div>
  );
}
