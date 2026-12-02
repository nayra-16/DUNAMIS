import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { ordersService } from '@/services/orders.service';
import { formatPrice } from '@/utils/product';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle, Package } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';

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

interface OrderDetailsPageProps {
  confirmation?: boolean;
}

export function OrderDetailsPage({ confirmation = false }: OrderDetailsPageProps) {
  const { orderId } = useParams();
  const orderQuery = useQuery({
    queryKey: ['orders', 'detail', orderId],
    queryFn: () => ordersService.getById(orderId!),
    enabled: Boolean(orderId),
  });

  if (orderQuery.isLoading) {
    return <p className="py-16 text-center text-muted-foreground" role="status">Chargement de la commande...</p>;
  }

  if (orderQuery.isError || !orderQuery.data) {
    return (
      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertDescription>{orderQuery.error instanceof Error ? orderQuery.error.message : 'Commande introuvable.'}</AlertDescription>
        </Alert>
        <Button asChild variant="outline"><Link to="/account/orders">Retour à mes commandes</Link></Button>
      </div>
    );
  }

  const order = orderQuery.data;
  const address = order.deliveryAddress;
  const relay = order.relayPoint;

  return (
    <div className="space-y-6">
      {confirmation && (
        <Alert>
          <CheckCircle className="h-4 w-4" aria-hidden="true" />
          <AlertDescription>Votre commande a été enregistrée. Aucun paiement n’a été effectué dans cette étape.</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-heading-xl text-black-deep">{confirmation ? 'Commande confirmée' : 'Détail de commande'}</h1>
          <p className="mt-1 text-body-sm text-muted-foreground">{order.reference}</p>
        </div>
        <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
          {statusLabels[order.status] ?? order.status}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card>
            <CardContent className="space-y-4 p-5">
              <h2 className="font-heading text-heading-md">Articles commandés</h2>
              {order.items.map(item => (
                <div key={item.id} className="flex items-start justify-between gap-4 border-t border-border pt-4">
                  <div className="flex items-start gap-3">
                    <Package className="mt-1 h-5 w-5 text-primary" aria-hidden="true" />
                    <div>
                      <p className="font-medium">{item.productName}</p>
                      <p className="text-sm text-muted-foreground">Réf. {item.productSku} · Quantité : {item.quantity}</p>
                      <p className="mt-1 text-sm">{formatPrice(item.unitPrice)} / unité</p>
                    </div>
                  </div>
                  <strong>{formatPrice(item.totalPrice)}</strong>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-2 p-5">
              <h2 className="mb-3 font-heading text-heading-md">Livraison</h2>
              {address ? (
                <div className="text-sm">
                  <p>{address.firstName} {address.lastName}</p>
                  <p>{address.line1}{address.line2 ? `, ${address.line2}` : ''}</p>
                  {address.neighborhood && <p>{address.neighborhood}</p>}
                  <p>{address.commune}, {address.city}, {address.region}</p>
                  <p>{address.phone}</p>
                  {address.deliveryInstructions && <p className="text-muted-foreground">Instructions : {address.deliveryInstructions}</p>}
                </div>
              ) : relay ? (
                <div className="text-sm">
                  <p className="font-medium">{relay.name}</p>
                  <p>{relay.address}, {relay.commune}, {relay.city}</p>
                  {relay.phone && <p>{relay.phone}</p>}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Aucun détail de livraison disponible.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit">
          <CardContent className="space-y-3 p-5">
            <h2 className="font-heading text-heading-md">Récapitulatif</h2>
            <p className="text-sm text-muted-foreground">Date : {new Date(order.createdAt).toLocaleString('fr-FR')}</p>
            <div className="flex justify-between text-body-sm"><span>Sous-total</span><span>{formatPrice(order.subtotal)}</span></div>
            {order.discount > 0 && <div className="flex justify-between text-body-sm"><span>Réduction</span><span>-{formatPrice(order.discount)}</span></div>}
            <div className="flex justify-between text-body-sm"><span>Livraison</span><span>{formatPrice(order.deliveryFee)}</span></div>
            <div className="flex justify-between text-body-sm"><span>Taxes</span><span>{formatPrice(order.tax)}</span></div>
            <div className="flex justify-between border-t border-border pt-3 font-semibold"><span>Total</span><span>{formatPrice(order.total)}</span></div>
            <p className="text-sm text-muted-foreground">Statut du paiement : {order.paymentStatus}</p>
            <Button asChild variant="outline" className="w-full"><Link to="/account/orders">Mes commandes</Link></Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
