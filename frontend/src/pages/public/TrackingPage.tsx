import { normalizeApiError } from '@/api/axios';
import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import { ordersService } from '@/services/orders.service';
import { trackingService } from '@/services/tracking.service';
import type { OrderTracking } from '@/types/tracking';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CheckCircle, Clock, Loader2, MapPin, Package, Truck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

const statusLabels: Record<string, string> = {
  RECEIVED: 'Commande confirmée',
  REGISTERED: 'Commande confirmée',
  STORED: 'En préparation',
  TRANSFERRED: 'En transit',
  AT_RELAY: 'Arrivé au point relais',
  READY_FOR_PICKUP: 'Prêt pour le retrait',
  OUT_FOR_DELIVERY: 'En cours de livraison',
  DELIVERED: 'Livré',
  FAILED_DELIVERY: 'Échec de livraison',
  RETURNED_TO_SENDER: 'Retourné',
  LOST: 'Colis introuvable',
  DAMAGED: 'Colis endommagé',
};

const deliveryStatusLabels: Record<string, string> = {
  ASSIGNED: 'Livreur assigné',
  IN_PROGRESS: 'En cours',
  DELIVERED: 'Livrée',
  FAILED: 'Échec',
  RETURNED_TO_RELAY: 'Retournée au relais',
};

export function TrackingPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [trackingData, setTrackingData] = useState<OrderTracking | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ordersPage, setOrdersPage] = useState(1);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const ordersQuery = useQuery({
    queryKey: ['orders', 'tracking', ordersPage],
    queryFn: () => ordersService.list(ordersPage),
    enabled: isAuthenticated && !authLoading,
  });

  const onTrackOrder = async () => {
    setError(null);
    setTrackingData(null);
    if (!isAuthenticated) {
      setError('Connectez-vous pour consulter le suivi de vos commandes.');
      return;
    }
    if (!selectedOrderId) {
      setError('Sélectionnez une commande à suivre.');
      return;
    }

    setIsLoading(true);
    try {
      setTrackingData(await trackingService.getByOrderId(selectedOrderId));
    } catch (requestError) {
      setError(normalizeApiError(requestError).message);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="container-dunamis max-w-3xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className="font-heading text-heading-xl text-black-deep">Suivi de commande</h1>
          <p className="text-body-md text-gray-600 dark:text-gray-400 mt-1">
            Retrouvez les événements réellement enregistrés pour une commande de votre compte.
          </p>
        </div>

        {/* Search Form */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Rechercher un suivi</CardTitle>
            <CardDescription>
              Sélectionnez une commande de votre compte pour consulter son état réel.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {ordersQuery.isError && (
              <div className="mb-4 space-y-3">
                <Alert variant="destructive">
                  <AlertDescription>
                    {normalizeApiError(ordersQuery.error).message}
                  </AlertDescription>
                </Alert>
                <Button
                  type="button"
                  variant="outline"
                  disabled={ordersQuery.isFetching}
                  onClick={() => void ordersQuery.refetch()}
                >
                  Réessayer
                </Button>
              </div>
            )}
            {isAuthenticated && (
              <>
                <label htmlFor="tracking-order" className="mb-2 block text-body-sm font-medium">
                  Commande
                </label>
                <select
                  id="tracking-order"
                  value={selectedOrderId}
                  onChange={event => {
                    setSelectedOrderId(event.target.value);
                    setTrackingData(null);
                    setError(null);
                  }}
                  disabled={ordersQuery.isLoading || isLoading}
                  className="h-11 w-full rounded-md border border-input bg-background px-3 text-body-sm"
                >
                  <option value="">
                    {ordersQuery.isLoading ? 'Chargement des commandes…' : 'Choisir une commande'}
                  </option>
                  {ordersQuery.data?.data.map(order => (
                    <option key={order.id} value={order.id}>
                      {order.reference} · {new Date(order.createdAt).toLocaleDateString('fr-FR')} ·{' '}
                      {order.status}
                    </option>
                  ))}
                </select>
                {ordersQuery.data && ordersQuery.data.meta.totalPages > 1 && (
                  <div className="mt-3 flex items-center justify-center gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={ordersPage <= 1}
                      onClick={() => {
                        setOrdersPage(page => page - 1);
                        setSelectedOrderId('');
                      }}
                    >
                      Précédentes
                    </Button>
                    <span className="text-caption">
                      Page {ordersPage} / {ordersQuery.data.meta.totalPages}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={ordersPage >= ordersQuery.data.meta.totalPages}
                      onClick={() => {
                        setOrdersPage(page => page + 1);
                        setSelectedOrderId('');
                      }}
                    >
                      Suivantes
                    </Button>
                  </div>
                )}
              </>
            )}
            <Button
              type="button"
              size="lg"
              className="mt-4"
              loading={isLoading}
              disabled={!isAuthenticated || authLoading || !selectedOrderId}
              onClick={() => void onTrackOrder()}
            >
              {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Suivre'}
            </Button>
            {!authLoading && !isAuthenticated && (
              <p className="mt-3 text-body-sm text-muted-foreground">
                <Link
                  to="/login"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Connectez-vous
                </Link>{' '}
                pour consulter le suivi de vos commandes.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Results */}
        {error && (
          <Alert variant="destructive" onClose={() => setError(null)}>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {trackingData && (
          <div className="space-y-6">
            {/* Order Info */}
            <Card>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-caption text-muted-foreground">Référence</p>
                    <p className="font-heading text-heading-sm font-mono">
                      {trackingData.orderReference}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div
                      className={`px-3 py-1 rounded-full text-caption font-medium ${
                        trackingData.status === 'DELIVERED'
                          ? 'bg-success/10 text-success'
                          : trackingData.status === 'AT_RELAY' ||
                              trackingData.status === 'READY_FOR_PICKUP'
                            ? 'bg-primary/10 text-primary'
                            : trackingData.status === 'FAILED_DELIVERY' ||
                                trackingData.status === 'LOST' ||
                                trackingData.status === 'DAMAGED'
                              ? 'bg-destructive/10 text-destructive'
                              : 'bg-warning/10 text-warning'
                      }`}
                    >
                      {statusLabels[trackingData.status] ?? trackingData.status}
                    </div>
                    {trackingData.delivery?.scheduledAt && (
                      <div className="flex items-center gap-1 text-body-sm text-muted-foreground">
                        <Clock className="h-4 w-4" />
                        {formatDate(trackingData.delivery.scheduledAt)}
                      </div>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {trackingData.trackingNumber && (
                  <p className="mb-4 text-body-sm">
                    Numéro de suivi :{' '}
                    <span className="font-mono font-medium">{trackingData.trackingNumber}</span>
                  </p>
                )}
                {trackingData.order?.deliveryAddress && (
                  <div className="mb-4 rounded-lg border border-border p-4">
                    <p className="font-medium">Adresse de livraison</p>
                    <p className="mt-1 text-body-sm text-muted-foreground">
                      {[
                        trackingData.order.deliveryAddress.line1,
                        trackingData.order.deliveryAddress.line2,
                        trackingData.order.deliveryAddress.commune,
                        trackingData.order.deliveryAddress.city,
                        trackingData.order.deliveryAddress.region,
                        trackingData.order.deliveryAddress.country,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  </div>
                )}
                {trackingData.relayPoint && (
                  <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <MapPin className="h-5 w-5 text-primary" />
                      <span className="font-medium text-primary">Point de retrait</span>
                    </div>
                    <p className="font-medium">{trackingData.relayPoint.name}</p>
                    <p className="text-body-sm text-muted-foreground">
                      {trackingData.relayPoint.address}, {trackingData.relayPoint.commune},{' '}
                      {trackingData.relayPoint.city}
                    </p>
                    {trackingData.relayPoint.phone && (
                      <p className="text-body-sm text-muted-foreground">
                        Tél: {trackingData.relayPoint.phone}
                      </p>
                    )}
                    {trackingData.status === 'READY_FOR_PICKUP' &&
                      trackingData.pickupCode &&
                      (!trackingData.pickupCodeExpiresAt ||
                        new Date(trackingData.pickupCodeExpiresAt).getTime() > Date.now()) && (
                        <p className="text-caption text-muted-foreground mt-2">
                          Code de retrait:{' '}
                          <span className="font-mono font-medium">{trackingData.pickupCode}</span>
                        </p>
                      )}
                  </div>
                )}
                {trackingData.deliveryAgent && (
                  <div className="mb-4 rounded-lg border border-border p-4">
                    <p className="font-medium">Livreur assigné</p>
                    <p className="mt-1 text-body-sm text-muted-foreground">
                      {trackingData.deliveryAgent.firstName} {trackingData.deliveryAgent.lastName}
                      {trackingData.deliveryAgent.phone
                        ? ` · ${trackingData.deliveryAgent.phone}`
                        : ''}
                    </p>
                  </div>
                )}
                {trackingData.delivery && (
                  <p className="text-body-sm text-muted-foreground">
                    Statut de livraison :{' '}
                    {deliveryStatusLabels[trackingData.delivery.status] ??
                      trackingData.delivery.status}
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Timeline */}
            <Card>
              <CardHeader>
                <CardTitle>Historique de livraison</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="relative">
                  <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-border" />
                  {trackingData.steps.map(step => {
                    const StepIcon = step.completed ? CheckCircle : step.current ? Truck : Package;
                    return (
                      <div
                        key={step.key}
                        className="relative pl-14 pb-8 last:pb-0 flex items-start gap-4"
                      >
                        <div
                          className={`relative w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${
                            step.completed
                              ? 'bg-primary'
                              : step.current
                                ? 'bg-primary/20 ring-2 ring-primary'
                                : 'bg-border'
                          }`}
                        >
                          {step.completed ? (
                            <CheckCircle className="h-6 w-6 text-primary-foreground" />
                          ) : (
                            <StepIcon
                              className={`h-6 w-6 ${step.current ? 'text-primary' : 'text-muted-foreground'}`}
                            />
                          )}
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-body-md">{step.label}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-6 border-t border-border pt-5">
                  <h3 className="font-medium">Événements enregistrés</h3>
                  {trackingData.events.length ? (
                    <ul className="mt-3 space-y-3">
                      {trackingData.events.map(event => (
                        <li key={event.id} className="text-body-sm">
                          <p className="font-medium">
                            {statusLabels[event.status] ?? event.status}
                          </p>
                          <p className="text-muted-foreground">
                            {formatDate(event.createdAt)}
                            {event.location ? ` · ${event.location}` : ''}
                          </p>
                          {event.notes && (
                            <p className="mt-1 text-muted-foreground">{event.notes}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-body-sm text-muted-foreground">
                      Aucun événement de suivi supplémentaire n’est enregistré pour le moment.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Help */}
        <Card className="mt-8 border-primary/20 bg-primary/5">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-primary mb-1">Besoin d'aide ?</p>
                <p className="text-body-sm text-gray-600 dark:text-gray-400">
                  Les informations affichées proviennent du suivi enregistré pour vos commandes. Si
                  aucun événement de livraison n’est encore présent, réessayez ultérieurement.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
