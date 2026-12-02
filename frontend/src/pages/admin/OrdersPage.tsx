import { normalizeApiError } from '@/api/axios';
import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { ordersService } from '@/services/orders.service';
import type { OrderStatus } from '@/types/orders';
import { formatPrice } from '@/utils/product';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Package } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

const statusLabels: Record<OrderStatus, string> = {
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

const transitions: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PAID: ['PREPARING', 'CANCELLED'],
  PREPARING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['IN_TRANSIT', 'FAILED_DELIVERY'],
  IN_TRANSIT: ['AT_RELAY', 'OUT_FOR_DELIVERY', 'FAILED_DELIVERY'],
  AT_RELAY: ['OUT_FOR_DELIVERY', 'FAILED_DELIVERY'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'FAILED_DELIVERY'],
  DELIVERED: ['RETURNED'],
  CANCELLED: [],
  REFUNDED: [],
  PARTIALLY_REFUNDED: [],
  FAILED_DELIVERY: ['AT_RELAY', 'RETURNED'],
  RETURNED: [],
};

const inputClassName = 'h-11 w-full rounded-md border border-input bg-background px-3 text-body-sm';

export function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [selectedId, setSelectedId] = useState(searchParams.get('selected') ?? '');
  const [nextStatus, setNextStatus] = useState<OrderStatus | ''>('');
  const [notes, setNotes] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const ordersQuery = useQuery({
    queryKey: ['orders', 'admin', page, statusFilter],
    queryFn: () => ordersService.listAdmin(page, statusFilter || undefined),
  });
  const detailQuery = useQuery({
    queryKey: ['orders', 'detail', selectedId],
    queryFn: () => ordersService.getById(selectedId),
    enabled: Boolean(selectedId),
  });
  const statusMutation = useMutation({
    mutationFn: () => {
      if (!selectedId || !nextStatus) {
        throw new Error('Sélectionnez une commande et un statut valide.');
      }
      return ordersService.updateStatus(selectedId, nextStatus, notes.trim() || undefined);
    },
    onSuccess: async order => {
      setNextStatus('');
      setNotes('');
      setSuccessMessage(`Le statut de la commande ${order.reference} a été mis à jour.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['orders', 'admin'] }),
        queryClient.invalidateQueries({ queryKey: ['orders', 'detail', order.id] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] }),
      ]);
    },
  });

  const orders = ordersQuery.data?.data ?? [];
  const detail = detailQuery.data;
  const allowedTransitions = detail ? transitions[detail.status] : [];
  const operationError = statusMutation.error;

  if (ordersQuery.isLoading) {
    return (
      <p className="py-16 text-center text-muted-foreground" role="status">
        Chargement des commandes...
      </p>
    );
  }

  if (ordersQuery.isError) {
    return (
      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertDescription>{normalizeApiError(ordersQuery.error).message}</AlertDescription>
        </Alert>
        <Button type="button" variant="outline" onClick={() => void ordersQuery.refetch()}>
          Réessayer
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-heading-xl text-black-deep">Gestion des commandes</h1>
        <p className="mt-1 text-body-sm text-muted-foreground">
          Consultez les commandes réelles et appliquez les transitions autorisées.
        </p>
      </div>

      {operationError && (
        <Alert variant="destructive">
          <AlertDescription>{normalizeApiError(operationError).message}</AlertDescription>
        </Alert>
      )}
      {successMessage && (
        <Alert variant="success">
          <AlertDescription>{successMessage}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Commandes</CardTitle>
          <label className="w-full text-body-sm sm:w-64">
            Filtrer par statut
            <select
              className={`${inputClassName} mt-2`}
              value={statusFilter}
              onChange={event => {
                setStatusFilter(event.target.value as OrderStatus | '');
                setPage(1);
                setSelectedId('');
              }}
            >
              <option value="">Tous les statuts</option>
              {(Object.keys(statusLabels) as OrderStatus[]).map(status => (
                <option key={status} value={status}>
                  {statusLabels[status]}
                </option>
              ))}
            </select>
          </label>
        </CardHeader>
        <CardContent>
          {orders.length ? (
            <div className="space-y-3">
              {orders.map(order => (
                <Card key={order.id}>
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="rounded-lg bg-primary/10 p-2 text-primary">
                        <Package className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-medium">{order.reference}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {new Date(order.createdAt).toLocaleString('fr-FR')}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {order.items.length} ligne(s) · {statusLabels[order.status]}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                      <div className="text-right">
                        <p className="font-semibold">{formatPrice(order.total)}</p>
                        <p className="text-sm text-muted-foreground">
                          Paiement : {order.paymentStatus}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-expanded={selectedId === order.id}
                        onClick={() => {
                          setSelectedId(current => (current === order.id ? '' : order.id));
                          setSuccessMessage(null);
                          setNextStatus('');
                        }}
                      >
                        {selectedId === order.id ? 'Fermer' : 'Détails et actions'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {ordersQuery.data && ordersQuery.data.meta.totalPages > 1 && (
                <nav
                  className="flex items-center justify-center gap-3 pt-3"
                  aria-label="Pagination des commandes"
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Page précédente"
                    disabled={page <= 1}
                    onClick={() => setPage(current => current - 1)}
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <span className="text-sm">
                    Page {page} / {ordersQuery.data.meta.totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Page suivante"
                    disabled={page >= ordersQuery.data.meta.totalPages}
                    onClick={() => setPage(current => current + 1)}
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </nav>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center py-12 text-center">
              <Package className="h-10 w-10 text-primary" aria-hidden="true" />
              <h2 className="mt-4 font-heading text-heading-md">Aucune commande enregistrée</h2>
              <p className="mt-2 text-body-sm text-muted-foreground">
                Les commandes correspondant à ce filtre apparaîtront ici.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {selectedId && (
        <Card>
          <CardHeader>
            <CardTitle>Détails de commande</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {detailQuery.isLoading && <p role="status">Chargement des détails...</p>}
            {detailQuery.isError && (
              <div className="space-y-3">
                <Alert variant="destructive">
                  <AlertDescription>
                    {normalizeApiError(detailQuery.error).message}
                  </AlertDescription>
                </Alert>
                <Button type="button" variant="outline" onClick={() => void detailQuery.refetch()}>
                  Réessayer
                </Button>
              </div>
            )}
            {detail && (
              <>
                <div className="grid gap-3 text-body-sm sm:grid-cols-2">
                  <p>
                    <strong>Référence :</strong> {detail.reference}
                  </p>
                  <p>
                    <strong>Créée le :</strong> {new Date(detail.createdAt).toLocaleString('fr-FR')}
                  </p>
                  <p>
                    <strong>Statut :</strong> {statusLabels[detail.status]}
                  </p>
                  <p>
                    <strong>Statut du paiement :</strong> {detail.paymentStatus}
                  </p>
                  <p>
                    <strong>Mode de livraison :</strong>{' '}
                    {detail.deliveryType === 'HOME_DELIVERY' ? 'À domicile' : 'Point relais'}
                  </p>
                  {detail.deliveryAddress && (
                    <p className="sm:col-span-2">
                      <strong>Adresse :</strong>{' '}
                      {[
                        detail.deliveryAddress.line1,
                        detail.deliveryAddress.commune,
                        detail.deliveryAddress.city,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  )}
                  {detail.relayPoint && (
                    <p className="sm:col-span-2">
                      <strong>Point relais :</strong> {detail.relayPoint.name},{' '}
                      {detail.relayPoint.address}, {detail.relayPoint.commune}
                    </p>
                  )}
                </div>

                <section className="space-y-3">
                  <h3 className="font-heading text-heading-sm">Articles</h3>
                  {detail.items.map(item => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 border-t border-border pt-3 text-body-sm"
                    >
                      <span>
                        {item.productName} · {item.quantity}
                      </span>
                      <span>{formatPrice(item.totalPrice)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-border pt-3 font-semibold">
                    <span>Total</span>
                    <span>{formatPrice(detail.total)}</span>
                  </div>
                </section>

                <section className="space-y-3">
                  <h3 className="font-heading text-heading-sm">Historique des statuts</h3>
                  {detail.statusHistory.length ? (
                    <ol className="space-y-3">
                      {detail.statusHistory.map(entry => (
                        <li key={entry.id} className="border-l-2 border-primary/30 pl-4">
                          <p className="text-body-sm font-medium">{statusLabels[entry.status]}</p>
                          {entry.notes && (
                            <p className="text-body-sm text-muted-foreground">{entry.notes}</p>
                          )}
                          <p className="text-caption text-muted-foreground">
                            {new Date(entry.createdAt).toLocaleString('fr-FR')}
                          </p>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-body-sm text-muted-foreground">
                      Aucun historique de statut disponible.
                    </p>
                  )}
                </section>

                {allowedTransitions.length > 0 && (
                  <section className="space-y-3 border-t border-border pt-5">
                    <h3 className="font-heading text-heading-sm">Mettre à jour le statut</h3>
                    <p className="text-body-sm text-muted-foreground">
                      Les actions de paiement et de remboursement ne sont pas disponibles ici.
                    </p>
                    <div className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
                      <label className="text-body-sm font-medium">
                        Nouveau statut
                        <select
                          className={`${inputClassName} mt-2`}
                          value={nextStatus}
                          onChange={event => setNextStatus(event.target.value as OrderStatus | '')}
                          disabled={statusMutation.isPending}
                        >
                          <option value="">Choisir un statut</option>
                          {allowedTransitions.map(status => (
                            <option key={status} value={status}>
                              {statusLabels[status]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-body-sm font-medium">
                        Note (facultative)
                        <input
                          className={`${inputClassName} mt-2`}
                          maxLength={500}
                          value={notes}
                          onChange={event => setNotes(event.target.value)}
                          disabled={statusMutation.isPending}
                        />
                      </label>
                      <Button
                        type="button"
                        disabled={!nextStatus || statusMutation.isPending}
                        loading={statusMutation.isPending}
                        onClick={() => {
                          setSuccessMessage(null);
                          statusMutation.mutate();
                        }}
                      >
                        Enregistrer
                      </Button>
                    </div>
                  </section>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
