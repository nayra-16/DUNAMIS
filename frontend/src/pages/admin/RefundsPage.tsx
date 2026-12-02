import { normalizeApiError } from '@/api/axios';
import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { paymentsService } from '@/services/payments.service';
import { formatPrice } from '@/utils/product';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

const refundStatuses = ['', 'PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED'];

export function AdminRefundsPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const refundsQuery = useQuery({
    queryKey: ['payments', 'admin', 'refunds', page, status, search],
    queryFn: () =>
      paymentsService.listRefunds({
        page,
        status: status || undefined,
        search: search || undefined,
      }),
  });

  if (refundsQuery.isLoading) {
    return (
      <p className="py-16 text-center text-muted-foreground" role="status">
        Chargement des demandes de remboursement...
      </p>
    );
  }
  if (refundsQuery.isError || !refundsQuery.data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{normalizeApiError(refundsQuery.error).message}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-heading-xl text-black-deep">Remboursements</h1>
        <p className="mt-1 text-body-sm text-muted-foreground">
          Les demandes FedaPay restent en attente jusqu’à leur exécution et confirmation manuelles.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_220px]">
        <Input
          label="Référence de paiement ou remboursement"
          value={search}
          onChange={event => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <label className="text-body-sm font-medium">
          Statut
          <select
            className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-body-sm"
            value={status}
            onChange={event => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            {refundStatuses.map(value => (
              <option key={value} value={value}>
                {value || 'Tous les statuts'}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="space-y-3">
        {refundsQuery.data.data.map(refund => (
          <Card key={refund.id}>
            <CardContent className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">{refund.reference ?? refund.id}</p>
                <p className="text-sm text-muted-foreground">
                  Paiement {refund.paymentReference ?? refund.paymentId}
                </p>
                <p className="mt-1 text-sm">{refund.reason}</p>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-semibold">{formatPrice(refund.amount)}</p>
                <p className="text-sm text-muted-foreground">{refund.status}</p>
              </div>
            </CardContent>
          </Card>
        ))}
        {!refundsQuery.data.data.length && (
          <p className="py-8 text-center text-muted-foreground">Aucune demande trouvée.</p>
        )}
      </div>
      {refundsQuery.data.meta.totalPages > 1 && (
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
            Page {page} / {refundsQuery.data.meta.totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={page >= refundsQuery.data.meta.totalPages}
            onClick={() => setPage(current => current + 1)}
          >
            Suivant
          </Button>
        </div>
      )}
    </div>
  );
}
