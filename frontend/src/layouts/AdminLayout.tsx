import { Header } from '@/components/layout/Header';
import { Alert, AlertDescription } from '@/components/ui/Alert';
import { useAuth } from '@/hooks/useAuth';
import {
  BarChart3,
  Box,
  Building2,
  CreditCard,
  FileText,
  HardHat,
  Key,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Package,
  RotateCcw,
  Settings,
  Shield,
  ShoppingCart,
  Tag,
  Truck,
  Users,
} from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';

const adminNavigation = [
  { name: 'Tableau de bord', href: '/admin', icon: LayoutDashboard },
  { name: 'Produits', href: '/admin/products', icon: Package },
  { name: 'Catégories', href: '/admin/categories', icon: Tag },
  { name: 'Promotions', href: '/admin/promotions', icon: Tag },
  { name: 'Fournisseurs', href: '/admin/suppliers', icon: Building2 },
  { name: 'Stock', href: '/admin/inventory', icon: Box },
  { name: 'Commandes', href: '/admin/orders', icon: ShoppingCart },
  { name: 'Paiements', href: '/admin/payments', icon: CreditCard },
  { name: 'Remboursements', href: '/admin/refunds', icon: RotateCcw },
  { name: 'Livraisons', href: '/admin/deliveries', icon: Truck },
  { name: 'Points relais', href: '/admin/relays', icon: MapPin },
  { name: 'Expéditions', href: '/admin/shipments', icon: Box },
  { name: 'Retours', href: '/admin/returns', icon: RotateCcw },
  { name: 'SAV', href: '/admin/sav', icon: LifeBuoy },
  { name: 'Techniciens', href: '/admin/technicians', icon: HardHat },
  { name: 'Garanties', href: '/admin/warranties', icon: Shield },
  { name: 'Utilisateurs', href: '/admin/users', icon: Users },
  { name: 'Permissions', href: '/admin/permissions', icon: Key },
  { name: 'Rapports', href: '/admin/reports', icon: BarChart3 },
  { name: "Journaux d'audit", href: '/admin/audit-logs', icon: FileText },
  { name: 'Paramètres', href: '/admin/settings', icon: Settings },
];

export function AdminLayout() {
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
        <aside className="hidden lg:block w-64 bg-surface border-r border-border min-h-[calc(100vh-72px)]">
          <div className="p-4 border-b border-border">
            <h1 className="text-heading-md font-heading text-primary">DUNAMIS Admin</h1>
            <p className="text-caption text-muted-foreground mt-1">Panneau d'administration</p>
          </div>
          <nav
            className="p-3 space-y-1 overflow-y-auto max-h-[calc(100vh-200px)]"
            aria-label="Admin navigation"
          >
            {adminNavigation.map(item => {
              const isActive =
                location.pathname === item.href ||
                (item.href !== '/admin' && location.pathname.startsWith(item.href));
              return (
                <NavLink
                  key={item.name}
                  to={item.href}
                  className={({ isActive: _isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-lg text-body-sm transition-colors ${
                      isActive
                        ? 'bg-primary/10 text-primary font-medium'
                        : 'text-gray-700 dark:text-gray-300 hover:bg-muted hover:text-gray-900 dark:hover:text-gray-100'
                    }`
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {item.name}
                </NavLink>
              );
            })}
          </nav>
          <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-border">
            <button
              onClick={logout}
              className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-body-sm text-destructive hover:bg-destructive/10 transition-colors"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              Déconnexion
            </button>
          </div>
        </aside>
        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
