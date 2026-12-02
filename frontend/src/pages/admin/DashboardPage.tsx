import { normalizeApiError } from '@/api/axios';
import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { deliveriesService } from '@/services/deliveries.service';
import { ordersService } from '@/services/orders.service';
import { productsService } from '@/services/products.service';
import { stockService } from '@/services/stock.service';
import { userService } from '@/services/user.service';
import { formatPrice } from '@/utils/product';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ChevronRight,
  Clock,
  MapPin,
  Package,
  ShoppingBag,
  Tag,
  Truck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const orderStatusLabels: Record<string, string> = {
  PENDING: 'En attente',
  CONFIRMED: 'Confirmée',
  PAID: 'Payée',
  PREPARING: 'En préparation',
  SHIPPED: 'Expédiée',
  IN_TRANSIT: 'En transit',
  AT_RELAY: 'En point relais',
  OUT_FOR_DELIVERY: 'En livraison',
  DELIVERED: 'Livrée',
  CANCELLED: 'Annulée',
  REFUNDED: 'Remboursée',
  PARTIALLY_REFUNDED: 'Partiellement remboursée',
  FAILED_DELIVERY: 'Échec de livraison',
  RETURNED: 'Retournée',
};

const quickActions = [
  { label: 'Ajouter un produit', href: '/admin/products', icon: ShoppingBag },
  { label: 'Gérer les commandes', href: '/admin/orders', icon: Package },
  { label: 'Gérer les stocks', href: '/admin/inventory', icon: Tag },
  { label: 'Points relais', href: '/admin/relays', icon: MapPin },
  { label: 'Utilisateurs', href: '/admin/users', icon: Users },
  { label: 'Livraisons', href: '/admin/deliveries', icon: Truck },
];

function formatDate(value: string): string {
  return new Date(value).toLocaleString('fr-FR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export function AdminDashboardPage() {
  const userCountQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'clients'],
    queryFn: () => userService.listUsers({ role: 'CLIENT', limit: 1 }),
  });
  const orderStatsQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'order-stats'],
    queryFn: () => ordersService.getAdminStats(),
  });
  const recentOrdersQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'recent-orders'],
    queryFn: () => ordersService.listAdmin(1),
  });
  const stockSummaryQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'stock-summary'],
    queryFn: () => stockService.getSummary(),
  });
  const stockAlertsQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'stock-alerts'],
    queryFn: () => stockService.getLowStockAlerts(),
  });
  const bestSellersQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'best-sellers'],
    queryFn: () => productsService.getBestSellers(3),
  });
  const activeDeliveriesQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'active-deliveries'],
    queryFn: () => deliveriesService.list(1, 'IN_PROGRESS'),
  });
  const assignedDeliveriesQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'assigned-deliveries'],
    queryFn: () => deliveriesService.list(1, 'ASSIGNED'),
  });
  const failedDeliveriesQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'failed-deliveries'],
    queryFn: () => deliveriesService.list(1, 'FAILED'),
  });

  const recentOrders = recentOrdersQuery.data?.data ?? [];
  const bestSellers = bestSellersQuery.data ?? [];
  const stockAlerts = stockAlertsQuery.data ?? [];

  const stats = [
    {
      label: 'Clients inscrits',
      value: userCountQuery.isLoading
        ? '…'
        : userCountQuery.isError
          ? '—'
          : String(userCountQuery.data?.meta.total ?? '—'),
      icon: Users,
      color: 'primary',
      href: '/admin/users',
    },
    {
      label: 'Commandes enregistrées',
      value: orderStatsQuery.isLoading
        ? '…'
        : orderStatsQuery.isError
          ? '—'
          : String(orderStatsQuery.data?.total ?? '—'),
      icon: Package,
      color: 'info',
      href: '/admin/orders',
    },
    {
      label: "Chiffre d'affaires payé",
      value: orderStatsQuery.isLoading
        ? '…'
        : orderStatsQuery.isError
          ? '—'
          : orderStatsQuery.data
            ? formatPrice(orderStatsQuery.data.totalRevenue)
            : '—',
      icon: ShoppingBag,
      color: 'success',
      href: '/admin/orders',
    },
    {
      label: 'Articles disponibles',
      value: stockSummaryQuery.isLoading
        ? '…'
        : stockSummaryQuery.isError
          ? '—'
          : String(stockSummaryQuery.data?.totalAvailable ?? '—'),
      icon: Tag,
      color: 'warning',
      href: '/admin/inventory',
    },
    {
      label: 'Livraisons en cours',
      value: activeDeliveriesQuery.isLoading
        ? '…'
        : activeDeliveriesQuery.isError
          ? '—'
          : String(activeDeliveriesQuery.data?.meta.total ?? '—'),
      icon: Truck,
      color: 'info',
      href: '/admin/deliveries',
    },
    {
      label: 'Alertes de stock',
      value: stockAlertsQuery.isLoading
        ? '…'
        : stockAlertsQuery.isError
          ? '—'
          : String(stockAlertsQuery.data?.length ?? '—'),
      icon: AlertTriangle,
      color: 'destructive',
      href: '/admin/inventory',
    },
  ];

  const errors = [
    ['Clients', userCountQuery],
    ['Commandes', orderStatsQuery],
    ['Activité des commandes', recentOrdersQuery],
    ['Résumé du stock', stockSummaryQuery],
    ['Alertes de stock', stockAlertsQuery],
    ['Meilleures ventes', bestSellersQuery],
    ['Livraisons en cours', activeDeliveriesQuery],
    ['Livraisons assignées', assignedDeliveriesQuery],
    ['Livraisons échouées', failedDeliveriesQuery],
  ] as const;
  const hasExportDataError = errors.some(([, query]) => query.isError);
  const isLoadingExportData = errors.some(([, query]) => query.isLoading);

  const exportReport = () => {
    const rows = [
      ['Indicateur', 'Valeur'],
      ['Clients inscrits', userCountQuery.data?.meta.total],
      ['Commandes enregistrées', orderStatsQuery.data?.total],
      ["Chiffre d'affaires payé (FCFA)", orderStatsQuery.data?.totalRevenue],
      ['Articles disponibles', stockSummaryQuery.data?.totalAvailable],
      ['Alertes de stock', stockAlertsQuery.data?.length],
      ['Livraisons en cours', activeDeliveriesQuery.data?.meta.total],
      ['Livraisons assignées', assignedDeliveriesQuery.data?.meta.total],
      ['Livraisons échouées', failedDeliveriesQuery.data?.meta.total],
    ];
    const csv = rows
      .map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `dunamis-dashboard-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleRetry = (query: { refetch: () => Promise<unknown> }) => {
    void query.refetch();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-heading text-heading-xl text-black-deep">Tableau de bord Admin</h1>
          <p className="mt-1 text-body-md text-gray-600 dark:text-gray-400">
            Vue d'ensemble de l'activité DUNAMIS
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={exportReport}
            disabled={isLoadingExportData || hasExportDataError}
          >
            Exporter rapport
          </Button>
          <Button asChild>
            <Link to="/admin/products">
              <ShoppingBag className="mr-2 h-4 w-4" />
              Nouveau produit
            </Link>
          </Button>
        </div>
      </div>

      {errors.map(
        ([label, query]) =>
          query.isError && (
            <Alert key={label} variant="destructive">
              <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  {label} : {normalizeApiError(query.error).message}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={query.isFetching}
                  onClick={() => handleRetry(query)}
                >
                  Réessayer
                </Button>
              </AlertDescription>
            </Alert>
          )
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {stats.map(stat => (
          <Card key={stat.label}>
            <CardContent className="p-5">
              <Link to={stat.href} className="block transition-opacity hover:opacity-80">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-caption text-muted-foreground">{stat.label}</p>
                    <p className="mt-1 font-heading text-heading-lg font-bold text-black-deep">
                      {stat.value}
                    </p>
                    <span className="mt-2 block text-caption text-muted-foreground">
                      Données actuelles
                    </span>
                  </div>
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-${stat.color}/10`}
                  >
                    <stat.icon className={`h-6 w-6 text-${stat.color}`} aria-hidden="true" />
                  </div>
                </div>
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-heading-md">Commandes récentes</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin/orders">
                Voir tout <ChevronRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-0">
            {recentOrdersQuery.isLoading ? (
              <p className="py-6 text-center text-sm text-muted-foreground" role="status">
                Chargement des commandes...
              </p>
            ) : recentOrdersQuery.isError ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Les commandes ne peuvent pas être chargées.
              </p>
            ) : recentOrders.length ? (
              <div className="space-y-4">
                {recentOrders.slice(0, 5).map(order => (
                  <Link
                    key={order.id}
                    to={`/admin/orders?selected=${encodeURIComponent(order.id)}`}
                    className="flex items-start gap-3 rounded-lg p-3 transition-colors hover:bg-muted/50"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                      <ShoppingBag className="h-5 w-5 text-primary" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-body-sm">
                        {order.reference} · {orderStatusLabels[order.status] ?? order.status}
                      </p>
                      <p className="text-caption text-muted-foreground">
                        {formatPrice(order.total)} · {formatDate(order.createdAt)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Aucune commande enregistrée.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-heading-md">Actions rapides</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="grid grid-cols-2 gap-3">
              {quickActions.map(action => (
                <Button
                  key={action.label}
                  variant="outline"
                  className="h-20 flex-col gap-2"
                  asChild
                >
                  <Link to={action.href}>
                    <action.icon className="h-5 w-5" aria-hidden="true" />
                    <span className="text-center text-body-sm font-medium">{action.label}</span>
                  </Link>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-heading-md">Sélection meilleures ventes</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {bestSellersQuery.isLoading ? (
              <p className="py-6 text-center text-sm text-muted-foreground" role="status">
                Chargement des produits...
              </p>
            ) : bestSellersQuery.isError ? (
              <p className="py-6 text-center text-sm text-destructive">
                Les produits sont temporairement indisponibles.
              </p>
            ) : bestSellers.length ? (
              <div className="space-y-3">
                {bestSellers.map(product => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-3 rounded-lg p-3 hover:bg-muted/50"
                  >
                    <span className="min-w-0 text-body-sm font-medium">{product.name}</span>
                    <span className="shrink-0 font-medium text-primary">
                      {formatPrice(product.basePrice)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Aucun produit n'est désigné comme meilleure vente.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-heading-md">
              <AlertTriangle className="h-5 w-5 text-warning" aria-hidden="true" />
              Stocks faibles
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {stockAlertsQuery.isLoading ? (
              <p className="py-6 text-center text-sm text-muted-foreground" role="status">
                Chargement des alertes...
              </p>
            ) : stockAlertsQuery.isError ? (
              <p className="py-6 text-center text-sm text-destructive">
                Les alertes ne peuvent pas être chargées.
              </p>
            ) : stockAlerts.length ? (
              <div className="space-y-3">
                {stockAlerts.slice(0, 4).map(alert => (
                  <div
                    key={alert.inventory.id}
                    className="flex items-center justify-between gap-3 rounded-lg bg-warning/5 p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-body-sm font-medium">
                        {alert.inventory.productName ?? alert.inventory.productSku ?? 'Produit'}
                      </p>
                      <p className="text-caption text-muted-foreground">
                        Disponible : {alert.inventory.availableQty} · Seuil :{' '}
                        {alert.inventory.minAlertQty}
                      </p>
                    </div>
                    <Button size="sm" variant="outline" asChild>
                      <Link
                        to={`/admin/inventory?productId=${encodeURIComponent(alert.inventory.productId)}`}
                      >
                        Voir
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Aucune alerte de stock.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-heading-md">
              <Clock className="h-5 w-5 text-info" aria-hidden="true" />
              Activité opérationnelle
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-3">
              <Link
                to="/admin/orders?status=PENDING"
                className="flex items-center justify-between gap-3 rounded-lg p-3 hover:bg-muted/50"
              >
                <span className="font-medium text-body-sm">Commandes en attente</span>
                <span className="font-bold text-primary">
                  {orderStatsQuery.isLoading
                    ? '…'
                    : orderStatsQuery.isError
                      ? '—'
                      : (orderStatsQuery.data?.pending ?? '—')}
                </span>
              </Link>
              <Link
                to="/admin/orders?status=PREPARING"
                className="flex items-center justify-between gap-3 rounded-lg p-3 hover:bg-muted/50"
              >
                <span className="font-medium text-body-sm">Commandes en préparation</span>
                <span className="font-bold text-primary">
                  {orderStatsQuery.isLoading
                    ? '…'
                    : orderStatsQuery.isError
                      ? '—'
                      : (orderStatsQuery.data?.preparing ?? '—')}
                </span>
              </Link>
              <Link
                to="/admin/deliveries"
                className="flex items-center justify-between gap-3 rounded-lg p-3 hover:bg-muted/50"
              >
                <span className="font-medium text-body-sm">Livraisons assignées</span>
                <span className="font-bold text-primary">
                  {assignedDeliveriesQuery.isLoading
                    ? '…'
                    : assignedDeliveriesQuery.isError
                      ? '—'
                      : (assignedDeliveriesQuery.data?.meta.total ?? '—')}
                </span>
              </Link>
              <Link
                to="/admin/deliveries"
                className="flex items-center justify-between gap-3 rounded-lg p-3 hover:bg-muted/50"
              >
                <span className="font-medium text-body-sm">Livraisons échouées</span>
                <span className="font-bold text-primary">
                  {failedDeliveriesQuery.isLoading
                    ? '…'
                    : failedDeliveriesQuery.isError
                      ? '—'
                      : (failedDeliveriesQuery.data?.meta.total ?? '—')}
                </span>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
