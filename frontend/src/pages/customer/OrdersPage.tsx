import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { ordersService } from '@/services/orders.service';
import { formatPrice } from '@/utils/product';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Package } from 'lucide-react';
import { useState } from 'react';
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

export function OrdersPage() {
  const [page, setPage] = useState(1);
  const ordersQuery = useQuery({
    queryKey: ['orders', 'list', page],
    queryFn: () => ordersService.list(page),
  });

  if (ordersQuery.isLoading) {
    return <p className="py-16 text-center text-muted-foreground" role="status">Chargement de vos commandes...</p>;
  }

  if (ordersQuery.isError) {
    return (
      <div className="space-y-4">
        <Alert variant="destructive"><AlertDescription>{ordersQuery.error.message}</AlertDescription></Alert>
        <Button variant="outline" onClick={() => void ordersQuery.refetch()}>Réessayer</Button>
      </div>
    );
  }

  const result = ordersQuery.data;
  const orders = result?.data ?? [];
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-heading-xl text-black-deep">Mes commandes</h1>
        <p className="mt-1 text-body-sm text-muted-foreground">Retrouvez ici l’historique de vos commandes.</p>
      </div>
      {orders.length ? (
        <div className="space-y-3">
          {orders.map(order => (
            <Card key={order.id}>
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="rounded-lg bg-primary/10 p-2 text-primary"><Package className="h-5 w-5" aria-hidden="true" /></span>
                  <div>
                    <p className="font-medium">{order.reference}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {new Date(order.createdAt).toLocaleDateString('fr-FR')} · {order.items.length} article(s)
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">{statusLabels[order.status] ?? order.status}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <strong>{formatPrice(order.total)}</strong>
                  <Button asChild variant="outline" size="sm">
                    <Link to={`/account/orders/${encodeURIComponent(order.id)}`}>Voir le détail</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {result && result.meta.totalPages > 1 && (
            <nav className="flex items-center justify-center gap-3 pt-3" aria-label="Pagination des commandes">
              <Button variant="outline" size="icon" aria-label="Page précédente" disabled={page <= 1} onClick={() => setPage(current => current - 1)}>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <span className="text-sm">Page {page} / {result.meta.totalPages}</span>
              <Button variant="outline" size="icon" aria-label="Page suivante" disabled={page >= result.meta.totalPages} onClick={() => setPage(current => current + 1)}>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </nav>
          )}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center py-14 text-center">
            <Package className="h-10 w-10 text-primary" aria-hidden="true" />
            <h2 className="mt-4 font-heading text-heading-md">Aucune commande pour le moment</h2>
            <p className="mt-2 text-body-sm text-muted-foreground">Vos commandes réelles apparaîtront ici.</p>
            <Button asChild className="mt-5"><Link to="/catalog">Parcourir la boutique</Link></Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
