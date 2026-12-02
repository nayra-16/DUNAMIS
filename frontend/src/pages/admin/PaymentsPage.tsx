import { normalizeApiError } from '@/api/axios';
import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { paymentsService } from '@/services/payments.service';
import { formatPrice } from '@/utils/product';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

const paymentStatuses = [
  '',
  'PENDING',
  'AUTHORIZED',
  'PAID',
  'FAILED',
  'EXPIRED',
  'CANCELLED',
  'REFUNDED',
  'PARTIALLY_REFUNDED',
  'DISPUTED',
];
const inputClassName = 'h-10 w-full rounded-md border border-input bg-background px-3 text-body-sm';

export function AdminPaymentsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [message, setMessage] = useState('');
  const refundIdempotencyKey = useRef(crypto.randomUUID());
  const paymentsQuery = useQuery({
    queryKey: ['payments', 'admin', page, status, search],
    queryFn: () =>
      paymentsService.listAdmin({ page, status: status || undefined, search: search || undefined }),
  });
  const detailQuery = useQuery({
    queryKey: ['payments', 'admin', 'detail', selectedId],
    queryFn: () => paymentsService.getAdmin(selectedId),
    enabled: Boolean(selectedId),
  });
  const refundMutation = useMutation({
    mutationFn: () => {
      if (!selectedId || !refundAmount || !refundReason.trim()) {
        throw new Error('Indiquez le montant et le motif du remboursement.');
      }
      return paymentsService.requestRefund(
        selectedId,
        Number(refundAmount),
        refundReason.trim(),
        refundIdempotencyKey.current
      );
    },
    onSuccess: async refund => {
      setRefundAmount('');
      setRefundReason('');
      refundIdempotencyKey.current = crypto.randomUUID();
      setMessage(`Demande ${refund.reference} enregistrée en attente de traitement manuel.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['payments', 'admin'] }),
        queryClient.invalidateQueries({ queryKey: ['payments', 'admin', 'detail', selectedId] }),
        queryClient.invalidateQueries({ queryKey: ['payments', 'admin', 'refunds'] }),
      ]);
    },
  });

  if (paymentsQuery.isLoading) {
    return (
      <p className="py-16 text-center text-muted-foreground" role="status">
        Chargement des paiements...
      </p>
    );
  }
  if (paymentsQuery.isError || !paymentsQuery.data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{normalizeApiError(paymentsQuery.error).message}</AlertDescription>
      </Alert>
    );
  }

  const payments = paymentsQuery.data.data;
  const detail = detailQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-heading-xl text-black-deep">Paiements</h1>
        <p className="mt-1 text-body-sm text-muted-foreground">
          Transactions DUNAMIS et événements FedaPay vérifiés côté serveur.
        </p>
      </div>
      {message && (
        <Alert variant="success">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}
      {refundMutation.isError && (
        <Alert variant="destructive">
          <AlertDescription>{normalizeApiError(refundMutation.error).message}</AlertDescription>
        </Alert>
      )}
      {detailQuery.isError && (
        <Alert variant="destructive">
          <AlertDescription>{normalizeApiError(detailQuery.error).message}</AlertDescription>
        </Alert>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Rechercher une transaction</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-[1fr_220px]">
          <Input
            label="Référence DUNAMIS, FedaPay ou e-mail"
            value={search}
            onChange={event => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <label className="text-body-sm font-medium">
            Statut
            <select
              className={`${inputClassName} mt-1.5`}
              value={status}
              onChange={event => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              {paymentStatuses.map(value => (
                <option key={value} value={value}>
                  {value || 'Tous les statuts'}
                </option>
              ))}
            </select>
          </label>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {payments.map(payment => (
          <Card key={payment.id}>
            <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">
                  {payment.reference} · {payment.orderReference}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  FedaPay :{' '}
                  {payment.providerReference ?? payment.providerRef ?? 'En attente de création'} ·{' '}
                  {new Date(payment.createdAt).toLocaleString('fr-FR')}
                </p>
              </div>
              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="text-right">
                  <p className="font-semibold">{formatPrice(payment.amount)}</p>
                  <p className="text-sm text-muted-foreground">{payment.status}</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedId(payment.id);
                    setMessage('');
                  }}
                >
                  Détails
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {!payments.length && (
          <p className="py-8 text-center text-muted-foreground">Aucun paiement trouvé.</p>
        )}
      </div>
      {paymentsQuery.data.meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage(current => current - 1)}
          >
            Précédent
          </Button>
          <span className="text-sm">
            Page {page} / {paymentsQuery.data.meta.totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={page >= paymentsQuery.data.meta.totalPages}
            onClick={() => setPage(current => current + 1)}
          >
            Suivant
          </Button>
        </div>
      )}

      {selectedId && detail && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Détail {detail.reference}</CardTitle>
            <Button type="button" variant="ghost" onClick={() => setSelectedId('')}>
              Fermer
            </Button>
          </CardHeader>
          <CardContent className="space-y-5">
            <p>
              Commande {detail.orderReference} · {formatPrice(detail.amount)} {detail.currency} ·{' '}
              {detail.status}
            </p>
            <div>
              <h2 className="mb-2 font-semibold">Historique des événements</h2>
              {detail.events.length ? (
                detail.events.map(event => (
                  <pre
                    key={String(event.id)}
                    className="mb-2 overflow-auto rounded bg-muted p-3 text-xs"
                  >
                    {String(event.eventType)} ·{' '}
                    {new Date(String(event.createdAt)).toLocaleString('fr-FR')}
                    {'\n'}
                    {JSON.stringify(event.payload, null, 2)}
                  </pre>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">Aucun événement webhook enregistré.</p>
              )}
            </div>
            <div>
              <h2 className="mb-2 font-semibold">Remboursement</h2>
              <p className="mb-3 text-sm text-muted-foreground">
                FedaPay ne documente pas d’API de remboursement pour cette intégration. Cette action
                enregistre une demande en attente; elle n’envoie pas d’argent.
              </p>
              <form
                className="grid gap-3 md:grid-cols-[180px_1fr_auto]"
                onSubmit={event => {
                  event.preventDefault();
                  refundMutation.mutate();
                }}
              >
                <Input
                  label="Montant en XOF"
                  type="number"
                  min="1"
                  step="1"
                  value={refundAmount}
                  onChange={event => setRefundAmount(event.target.value)}
                />
                <Textarea
                  label="Motif"
                  minLength={5}
                  maxLength={500}
                  value={refundReason}
                  onChange={event => setRefundReason(event.target.value)}
                />
                <Button
                  type="submit"
                  className="self-end"
                  disabled={detail.status !== 'PAID' || refundMutation.isPending}
                >
                  Enregistrer la demande
                </Button>
              </form>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
