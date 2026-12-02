import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import { ordersService } from '@/services/orders.service';
import { formatPrice } from '@/utils/product';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ChevronRight, Heart, MapPin, Package, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';

const statusLabels: Record<string, string> = {
  PENDING: 'En attente',
  CONFIRMED: 'Confirmée',
  PAID: 'Payée',
  PREPARING: 'En préparation',
  SHIPPED: 'Expédiée',
  IN_TRANSIT: 'En transit',
  AT_RELAY: 'En point relais',
  OUT_FOR_DELIVERY: 'En cours de livraison',
  DELIVERED: 'Livrée',
  CANCELLED: 'Annulée',
  REFUNDED: 'Remboursée',
  PARTIALLY_REFUNDED: 'Partiellement remboursée',
  FAILED_DELIVERY: 'Livraison échouée',
  RETURNED: 'Retournée',
};

const quickActions = [
  { label: 'Continuer mes achats', href: '/catalog', icon: ShoppingBag, primary: true },
  { label: 'Voir mon panier', href: '/account/cart', icon: ShoppingBag, primary: false },
  { label: 'Mes adresses', href: '/account/addresses', icon: MapPin, primary: false },
  { label: 'Mes favoris', href: '/account/favorites', icon: Heart, primary: false },
];

export function CustomerDashboardPage() {
  const { user } = useAuth();
  const ordersQuery = useQuery({
    queryKey: ['orders', 'dashboard'],
    queryFn: () => ordersService.list(1),
  });
  const orders = ordersQuery.data?.data ?? [];
  const latestOrder = orders[0];
  const stats = [
    {
      label: 'Commandes enregistrées',
      value: ordersQuery.isLoading
        ? '…'
        : ordersQuery.isError
          ? '—'
          : String(ordersQuery.data?.meta.total ?? 0),
      icon: Package,
      color: 'primary',
    },
    {
      label: 'Articles dans la dernière commande',
      value: ordersQuery.isError
        ? '—'
        : latestOrder
          ? String(latestOrder.items.reduce((total, item) => total + item.quantity, 0))
          : '—',
      icon: ShoppingBag,
      color: 'info',
    },
    {
      label: 'Statut de la dernière commande',
      value: ordersQuery.isError
        ? '—'
        : latestOrder
          ? (statusLabels[latestOrder.status] ?? latestOrder.status)
          : '—',
      icon: Package,
      color: 'warning',
    },
    {
      label: 'Montant de la dernière commande',
      value: ordersQuery.isError ? '—' : latestOrder ? formatPrice(latestOrder.total) : '—',
      icon: ShoppingBag,
      color: 'success',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-heading text-heading-xl text-black-deep">
            Bienvenue, {user?.firstName} !
          </h1>
          <p className="mt-1 text-body-md text-gray-600 dark:text-gray-400">
            Voici un aperçu de votre activité sur DUNAMIS
          </p>
        </div>
        <Button asChild>
          <Link to="/catalog">
            Continuer mes achats
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </div>

      {ordersQuery.isError && (
        <div className="space-y-3">
          <Alert variant="destructive">
            <AlertDescription>{ordersQuery.error.message}</AlertDescription>
          </Alert>
          <Button type="button" variant="outline" onClick={() => void ordersQuery.refetch()}>
            Réessayer
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(stat => (
          <Card key={stat.label}>
            <CardContent className="p-5">
              <Link to="/account/orders" className="block transition-opacity hover:opacity-80">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-caption text-muted-foreground">{stat.label}</p>
                    <p className="mt-1 font-heading text-heading-md font-bold text-black-deep">
                      {stat.value}
                    </p>
                  </div>
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl bg-${stat.color}/10`}
                  >
                    <stat.icon className={`h-6 w-6 text-${stat.color}`} />
                  </div>
                </div>
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-heading-md">Commandes récentes</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/account/orders">
                  Voir tout <ChevronRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="pt-0">
              {ordersQuery.isLoading ? (
                <p className="py-6 text-center text-sm text-muted-foreground" role="status">
                  Chargement des commandes...
                </p>
              ) : ordersQuery.isError ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Les commandes ne peuvent pas être chargées pour le moment.
                </p>
              ) : orders.length ? (
                <div className="space-y-2">
                  {orders.slice(0, 3).map(order => (
                    <Link
                      key={order.id}
                      to={`/account/orders/${encodeURIComponent(order.id)}`}
                      className="block rounded-lg p-4 transition-colors hover:bg-muted/50"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-4">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                            <Package className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium text-body-md">{order.reference}</p>
                            <p className="text-caption text-muted-foreground">
                              {new Date(order.createdAt).toLocaleDateString('fr-FR')} ·{' '}
                              {order.items.length} ligne(s)
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-4 text-right">
                          <span className="font-heading text-heading-sm text-black-deep">
                            {formatPrice(order.total)}
                          </span>
                          <span className="rounded-full bg-primary/10 px-2 py-1 text-caption font-medium text-primary">
                            {statusLabels[order.status] ?? order.status}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : ordersQuery.isSuccess ? (
                <p className="py-8 text-center text-body-sm text-muted-foreground">
                  Aucune commande n’a encore été enregistrée.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle className="text-heading-md">Actions rapides</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              {quickActions.map(action => (
                <Button
                  key={action.label}
                  variant={action.primary ? 'primary' : 'outline'}
                  className="w-full justify-start gap-3"
                  asChild
                >
                  <Link to={action.href}>
                    <action.icon className="h-5 w-5" />
                    {action.label}
                  </Link>
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="text-heading-md">Notifications</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <p className="text-body-sm text-muted-foreground">
                Aucune notification de commande n’est disponible pour le moment.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
