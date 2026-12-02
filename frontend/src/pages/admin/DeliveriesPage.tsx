import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { normalizeApiError } from '@/api/axios';
import { deliveriesService } from '@/services/deliveries.service';
import { ordersService } from '@/services/orders.service';
import { userService } from '@/services/user.service';
import type { DeliveryAttemptStatus, DeliveryStatus } from '@/types/deliveries';
import type { Order } from '@/types/orders';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, MapPin, Package, Truck } from 'lucide-react';
import { FormEvent, useState } from 'react';

const deliveryStatusLabels: Record<DeliveryStatus, string> = {
  ASSIGNED: 'Assignée',
  IN_PROGRESS: 'En cours',
  DELIVERED: 'Livrée',
  FAILED: 'Échec',
  RETURNED_TO_RELAY: 'Retournée au relais',
};

const attemptStatusLabels: Record<Exclude<DeliveryAttemptStatus, 'SUCCESS'>, string> = {
  CUSTOMER_ABSENT: 'Client absent',
  ADDRESS_NOT_FOUND: 'Adresse introuvable',
  REFUSED: 'Colis refusé',
  OTHER: 'Autre échec',
};

const transitions: Record<DeliveryStatus, DeliveryStatus[]> = {
  ASSIGNED: ['IN_PROGRESS', 'FAILED'],
  IN_PROGRESS: ['DELIVERED', 'FAILED', 'RETURNED_TO_RELAY'],
  FAILED: ['RETURNED_TO_RELAY'],
  DELIVERED: [],
  RETURNED_TO_RELAY: [],
};

const inputClassName =
  'h-11 w-full rounded-md border border-input bg-background px-3 text-body-sm';

async function getEligibleOrders(): Promise<Order[]> {
  const firstPage = await ordersService.listAdmin(1, 'IN_TRANSIT');
  const orders = [...firstPage.data];
  for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
    const result = await ordersService.listAdmin(page, 'IN_TRANSIT');
    orders.push(...result.data);
  }
  return orders.filter(order => order.deliveryType === 'HOME_DELIVERY' && order.deliveryAddressId);
}

function formatDate(value: string | null): string {
  return value ? new Date(value).toLocaleString('fr-FR') : 'Non renseignée';
}

export function DeliveriesPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<DeliveryStatus | ''>('');
  const [selectedId, setSelectedId] = useState('');
  const [newOrderId, setNewOrderId] = useState('');
  const [newAgentId, setNewAgentId] = useState('');
  const [reassignAgentId, setReassignAgentId] = useState('');
  const [nextStatus, setNextStatus] = useState<DeliveryStatus | ''>('');
  const [statusNotes, setStatusNotes] = useState('');
  const [failureReason, setFailureReason] = useState('');
  const [proofPhoto, setProofPhoto] = useState('');
  const [attemptStatus, setAttemptStatus] =
    useState<Exclude<DeliveryAttemptStatus, 'SUCCESS'>>('CUSTOMER_ABSENT');
  const [attemptNotes, setAttemptNotes] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [rescheduleReason, setRescheduleReason] = useState('');

  const listQuery = useQuery({
    queryKey: ['deliveries', 'list', page, statusFilter],
    queryFn: () => deliveriesService.list(page, statusFilter || undefined),
  });
  const agentsQuery = useQuery({
    queryKey: ['users', 'delivery-agents'],
    queryFn: () => userService.listDeliveryAgents(),
  });
  const eligibleOrdersQuery = useQuery({
    queryKey: ['orders', 'delivery-eligible'],
    queryFn: getEligibleOrders,
  });
  const detailQuery = useQuery({
    queryKey: ['deliveries', 'detail', selectedId],
    queryFn: () => deliveriesService.getById(selectedId),
    enabled: Boolean(selectedId),
  });
  const historyQuery = useQuery({
    queryKey: ['deliveries', 'history', selectedId],
    queryFn: () => deliveriesService.history(selectedId),
    enabled: Boolean(selectedId),
  });

  const refreshDeliveryData = async (deliveryId?: string) => {
    await queryClient.invalidateQueries({ queryKey: ['deliveries', 'list'] });
    if (deliveryId) {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['deliveries', 'detail', deliveryId] }),
        queryClient.invalidateQueries({ queryKey: ['deliveries', 'history', deliveryId] }),
      ]);
    }
  };

  const createMutation = useMutation({
    mutationFn: () => deliveriesService.createFromOrder(newOrderId, newAgentId),
    onSuccess: async delivery => {
      setNewOrderId('');
      setNewAgentId('');
      setSelectedId(delivery.id);
      await refreshDeliveryData(delivery.id);
    },
  });
  const assignMutation = useMutation({
    mutationFn: () => deliveriesService.assignAgent(selectedId, reassignAgentId),
    onSuccess: () => refreshDeliveryData(selectedId),
  });
  const statusMutation = useMutation({
    mutationFn: () => nextStatus === 'DELIVERED'
      ? deliveriesService.confirm(selectedId, {
          notes: statusNotes || undefined,
          proofPhoto,
        })
      : deliveriesService.updateStatus(selectedId, {
          status: nextStatus as DeliveryStatus,
          notes: statusNotes || undefined,
          failureReason: nextStatus === 'FAILED' ? failureReason : undefined,
        }),
    onSuccess: async () => {
      setNextStatus('');
      setStatusNotes('');
      setFailureReason('');
      setProofPhoto('');
      await refreshDeliveryData(selectedId);
    },
  });
  const attemptMutation = useMutation({
    mutationFn: () =>
      deliveriesService.createAttempt(selectedId, {
        status: attemptStatus,
        notes: attemptNotes || undefined,
      }),
    onSuccess: async () => {
      setAttemptNotes('');
      await refreshDeliveryData(selectedId);
    },
  });
  const rescheduleMutation = useMutation({
    mutationFn: () =>
      deliveriesService.reschedule(selectedId, new Date(scheduledAt).toISOString(), rescheduleReason || undefined),
    onSuccess: async () => {
      setScheduledAt('');
      setRescheduleReason('');
      await refreshDeliveryData(selectedId);
    },
  });

  const list = listQuery.data;
  const agents = agentsQuery.data ?? [];
  const eligibleOrders = eligibleOrdersQuery.data ?? [];
  const detail = detailQuery.data;
  const availableTransitions = detail ? transitions[detail.status] : [];
  const hasOperationError =
    createMutation.error ||
    assignMutation.error ||
    statusMutation.error ||
    attemptMutation.error ||
    rescheduleMutation.error;

  const onCreateDelivery = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    createMutation.mutate();
  };

  if (listQuery.isLoading) {
    return <p className="py-16 text-center text-muted-foreground" role="status">Chargement des livraisons...</p>;
  }

  if (listQuery.isError) {
    return (
      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertDescription>{normalizeApiError(listQuery.error).message}</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => void listQuery.refetch()}>Réessayer</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-heading-xl text-black-deep">Gestion des livraisons</h1>
        <p className="mt-1 text-body-sm text-muted-foreground">
          Création, affectation, suivi des statuts et historique opérationnel.
        </p>
      </div>

      {hasOperationError && (
        <Alert variant="destructive">
          <AlertDescription>{normalizeApiError(hasOperationError).message}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader><CardTitle>Créer depuis une commande en transit</CardTitle></CardHeader>
        <CardContent>
          {eligibleOrdersQuery.isError && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{normalizeApiError(eligibleOrdersQuery.error).message}</AlertDescription>
            </Alert>
          )}
          {agentsQuery.isError && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{normalizeApiError(agentsQuery.error).message}</AlertDescription>
            </Alert>
          )}
          <form onSubmit={onCreateDelivery} className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
            <label className="block text-body-sm font-medium">
              Commande éligible
              <select
                className={`${inputClassName} mt-2`}
                value={newOrderId}
                onChange={event => setNewOrderId(event.target.value)}
                required
                disabled={eligibleOrdersQuery.isLoading}
              >
                <option value="">
                  {eligibleOrdersQuery.isLoading ? 'Chargement…' : 'Sélectionner une commande'}
                </option>
                {eligibleOrders.map(order => (
                  <option key={order.id} value={order.id}>
                    {order.reference} · {new Date(order.createdAt).toLocaleDateString('fr-FR')}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-body-sm font-medium">
              Livreur actif
              <select
                className={`${inputClassName} mt-2`}
                value={newAgentId}
                onChange={event => setNewAgentId(event.target.value)}
                required
                disabled={agentsQuery.isLoading}
              >
                <option value="">
                  {agentsQuery.isLoading ? 'Chargement…' : 'Sélectionner un livreur'}
                </option>
                {agents.map(agent => (
                  <option key={agent.id} value={agent.id}>
                    {agent.firstName} {agent.lastName}{agent.phone ? ` · ${agent.phone}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" disabled={!newOrderId || !newAgentId || createMutation.isPending}>
              {createMutation.isPending ? 'Création…' : 'Créer la livraison'}
            </Button>
          </form>
          {!eligibleOrdersQuery.isLoading && eligibleOrders.length === 0 && (
            <p className="mt-3 text-body-sm text-muted-foreground">
              Aucune commande à domicile en transit avec une adresse de livraison disponible.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Livraisons</CardTitle>
          <label className="w-full text-body-sm sm:w-64">
            Filtrer par statut
            <select
              className={`${inputClassName} mt-2`}
              value={statusFilter}
              onChange={event => {
                setStatusFilter(event.target.value as DeliveryStatus | '');
                setPage(1);
              }}
            >
              <option value="">Tous les statuts</option>
              {(Object.keys(deliveryStatusLabels) as DeliveryStatus[]).map(status => (
                <option key={status} value={status}>{deliveryStatusLabels[status]}</option>
              ))}
            </select>
          </label>
        </CardHeader>
        <CardContent>
          {list?.data.length ? (
            <div className="space-y-3">
              {list.data.map(delivery => (
                <Card key={delivery.id}>
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="rounded-lg bg-primary/10 p-2 text-primary">
                        <Truck className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-medium">{delivery.orderReference}</p>
                        <p className="mt-1 break-all text-sm text-muted-foreground">
                          Colis {delivery.packageTrackingNumber || '—'}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          <MapPin className="mr-1 inline h-4 w-4" aria-hidden="true" />
                          {[delivery.address.line1, delivery.address.commune, delivery.address.city]
                            .filter(Boolean)
                            .join(', ')}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                      <div className="text-sm">
                        <p className="font-medium">{deliveryStatusLabels[delivery.status]}</p>
                        <p className="text-muted-foreground">{delivery.agentName || 'Aucun livreur'}</p>
                        <p className="text-muted-foreground">{formatDate(delivery.scheduledAt)}</p>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => setSelectedId(delivery.id)}>
                        Détails et actions
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {list.meta.totalPages > 1 && (
                <nav className="flex items-center justify-center gap-3 pt-3" aria-label="Pagination des livraisons">
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Page précédente"
                    disabled={page <= 1}
                    onClick={() => setPage(current => current - 1)}
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <span className="text-sm">Page {page} / {list.meta.totalPages}</span>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Page suivante"
                    disabled={page >= list.meta.totalPages}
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
              <h2 className="mt-4 font-heading text-heading-md">Aucune livraison enregistrée</h2>
              <p className="mt-2 text-body-sm text-muted-foreground">
                Les livraisons correspondant à ce filtre apparaîtront ici.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {selectedId && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Détails de livraison</CardTitle>
            <Button variant="outline" size="sm" onClick={() => setSelectedId('')}>Fermer</Button>
          </CardHeader>
          <CardContent className="space-y-6">
            {detailQuery.isLoading && <p role="status">Chargement des détails…</p>}
            {detailQuery.isError && (
              <Alert variant="destructive">
                <AlertDescription>{normalizeApiError(detailQuery.error).message}</AlertDescription>
              </Alert>
            )}
            {detail && (
              <>
                <div className="grid gap-3 text-body-sm sm:grid-cols-2">
                  <p><strong>Commande :</strong> {detail.orderReference}</p>
                  <p><strong>Suivi colis :</strong> {detail.packageTrackingNumber || 'Non renseigné'}</p>
                  <p><strong>Statut :</strong> {deliveryStatusLabels[detail.status]}</p>
                  <p><strong>Livreur :</strong> {detail.agentName}{detail.agentPhone ? ` · ${detail.agentPhone}` : ''}</p>
                  <p className="sm:col-span-2"><strong>Adresse :</strong> {[detail.address.line1, detail.address.line2, detail.address.commune, detail.address.city, detail.address.region, detail.address.country].filter(Boolean).join(', ')}</p>
                  {detail.failureReason && <p className="sm:col-span-2"><strong>Motif d’échec :</strong> {detail.failureReason}</p>}
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <section className="space-y-3">
                    <h3 className="font-heading text-heading-sm">Réaffecter le livreur</h3>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <select
                        className={inputClassName}
                        value={reassignAgentId}
                        onChange={event => setReassignAgentId(event.target.value)}
                        aria-label="Nouveau livreur"
                      >
                        <option value="">Sélectionner un livreur actif</option>
                        {agents.map(agent => (
                          <option key={agent.id} value={agent.id}>
                            {agent.firstName} {agent.lastName}
                          </option>
                        ))}
                      </select>
                      <Button
                        variant="outline"
                        disabled={!reassignAgentId || reassignAgentId === detail.agentId || assignMutation.isPending}
                        onClick={() => assignMutation.mutate()}
                      >
                        {assignMutation.isPending ? 'Affectation…' : 'Affecter'}
                      </Button>
                    </div>
                  </section>

                  <section className="space-y-3">
                    <h3 className="font-heading text-heading-sm">Changer le statut</h3>
                    {availableTransitions.length ? (
                      <div className="space-y-2">
                        <select
                          className={inputClassName}
                          value={nextStatus}
                          onChange={event => setNextStatus(event.target.value as DeliveryStatus | '')}
                          aria-label="Nouveau statut de livraison"
                        >
                          <option value="">Choisir une transition autorisée</option>
                          {availableTransitions.map(status => (
                            <option key={status} value={status}>{deliveryStatusLabels[status]}</option>
                          ))}
                        </select>
                        {nextStatus === 'FAILED' && (
                          <input
                            className={inputClassName}
                            value={failureReason}
                            onChange={event => setFailureReason(event.target.value)}
                            placeholder="Motif de l’échec"
                            aria-label="Motif de l’échec"
                            required
                          />
                        )}
                        {nextStatus === 'DELIVERED' && (
                          <input
                            className={inputClassName}
                            type="url"
                            value={proofPhoto}
                            onChange={event => setProofPhoto(event.target.value)}
                            placeholder="URL de la preuve de livraison"
                            aria-label="URL de la preuve de livraison"
                            required
                          />
                        )}
                        <textarea
                          className="min-h-20 w-full rounded-md border border-input bg-background p-3 text-body-sm"
                          value={statusNotes}
                          onChange={event => setStatusNotes(event.target.value)}
                          placeholder="Notes (facultatif)"
                          aria-label="Notes sur le changement de statut"
                        />
                        <Button
                          disabled={
                            !nextStatus ||
                            statusMutation.isPending ||
                            (nextStatus === 'FAILED' && !failureReason.trim()) ||
                            (nextStatus === 'DELIVERED' && !proofPhoto.trim())
                          }
                          onClick={() => statusMutation.mutate()}
                        >
                          {statusMutation.isPending ? 'Mise à jour…' : 'Enregistrer le statut'}
                        </Button>
                      </div>
                    ) : (
                      <p className="text-body-sm text-muted-foreground">
                        Aucun changement de statut n’est autorisé depuis « {deliveryStatusLabels[detail.status]} ».
                      </p>
                    )}
                  </section>
                </div>

                {(detail.status === 'ASSIGNED' || detail.status === 'IN_PROGRESS') && (
                  <section className="space-y-3">
                    <h3 className="font-heading text-heading-sm">Enregistrer une tentative infructueuse</h3>
                    <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                      <select
                        className={inputClassName}
                        value={attemptStatus}
                        onChange={event => setAttemptStatus(event.target.value as Exclude<DeliveryAttemptStatus, 'SUCCESS'>)}
                        aria-label="Résultat de la tentative"
                      >
                        {Object.entries(attemptStatusLabels).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                      <input
                        className={inputClassName}
                        value={attemptNotes}
                        onChange={event => setAttemptNotes(event.target.value)}
                        placeholder="Détails (facultatif)"
                        aria-label="Détails de la tentative"
                      />
                      <Button variant="outline" disabled={attemptMutation.isPending} onClick={() => attemptMutation.mutate()}>
                        {attemptMutation.isPending ? 'Enregistrement…' : 'Enregistrer'}
                      </Button>
                    </div>
                  </section>
                )}

                {(detail.status === 'ASSIGNED' || detail.status === 'IN_PROGRESS') && (
                  <section className="space-y-3">
                    <h3 className="font-heading text-heading-sm">Reprogrammer</h3>
                    <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                      <input
                        className={inputClassName}
                        type="datetime-local"
                        value={scheduledAt}
                        onChange={event => setScheduledAt(event.target.value)}
                        aria-label="Nouvelle date et heure"
                      />
                      <input
                        className={inputClassName}
                        value={rescheduleReason}
                        onChange={event => setRescheduleReason(event.target.value)}
                        placeholder="Motif (facultatif)"
                        aria-label="Motif de reprogrammation"
                      />
                      <Button
                        variant="outline"
                        disabled={!scheduledAt || rescheduleMutation.isPending}
                        onClick={() => rescheduleMutation.mutate()}
                      >
                        {rescheduleMutation.isPending ? 'Enregistrement…' : 'Reprogrammer'}
                      </Button>
                    </div>
                  </section>
                )}

                <section className="space-y-3">
                  <h3 className="font-heading text-heading-sm">Historique des opérations</h3>
                  {historyQuery.isLoading && <p role="status">Chargement de l’historique…</p>}
                  {historyQuery.isError && (
                    <Alert variant="destructive">
                      <AlertDescription>{normalizeApiError(historyQuery.error).message}</AlertDescription>
                    </Alert>
                  )}
                  {historyQuery.data?.data.length ? (
                    <ol className="space-y-3">
                      {historyQuery.data.data.map(entry => (
                        <li key={entry.id} className="border-l-2 border-primary/30 pl-4">
                          <p className="text-body-sm font-medium">{entry.description}</p>
                          <p className="text-caption text-muted-foreground">{formatDate(entry.createdAt)}</p>
                        </li>
                      ))}
                    </ol>
                  ) : !historyQuery.isLoading && (
                    <p className="text-body-sm text-muted-foreground">Aucun événement enregistré.</p>
                  )}
                </section>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
