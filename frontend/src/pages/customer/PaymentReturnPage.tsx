import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { paymentsService } from '@/services/payments.service';
import { formatPrice } from '@/utils/product';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle, Clock3, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

const paymentMessages = {
  PENDING: 'FedaPay traite encore votre paiement. Cette page se mettra à jour automatiquement.',
  AUTHORIZED: 'Votre paiement est autorisé et attend sa confirmation définitive.',
  PAID: 'Votre paiement a été confirmé par FedaPay.',
  FAILED: 'Le paiement a été refusé. Vous pouvez réessayer depuis cette page.',
  EXPIRED: 'La session de paiement a expiré.',
  CANCELLED: 'Le paiement a été annulé.',
  REFUNDED: 'Le paiement a été remboursé.',
  PARTIALLY_REFUNDED: 'Le paiement a été partiellement remboursé.',
  DISPUTED: 'Le paiement fait l’objet d’une vérification.',
} as const;

export function PaymentReturnPage() {
  const [searchParams] = useSearchParams();
  const [retryError, setRetryError] = useState<string | null>(null);
  const reference = searchParams.get('paymentReference') ?? '';
  const paymentQuery = useQuery({
    queryKey: ['payments', 'status', reference],
    queryFn: () => paymentsService.getStatus(reference),
    enabled: Boolean(reference),
    refetchInterval: query => (query.state.data?.status === 'PENDING' ? 5000 : false),
  });

  if (!reference) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          La référence du paiement est manquante. Consultez vos commandes pour vérifier son état.
        </AlertDescription>
      </Alert>
    );
  }

  if (paymentQuery.isLoading) {
    return (
      <p className="py-16 text-center text-muted-foreground" role="status">
        Vérification du paiement auprès de DUNAMIS...
      </p>
    );
  }

  if (paymentQuery.isError || !paymentQuery.data) {
    return (
      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertDescription>
            {paymentQuery.error instanceof Error
              ? paymentQuery.error.message
              : 'Le statut du paiement n’a pas pu être vérifié.'}
          </AlertDescription>
        </Alert>
        <Button type="button" variant="outline" onClick={() => void paymentQuery.refetch()}>
          Vérifier à nouveau
        </Button>
      </div>
    );
  }

  const payment = paymentQuery.data;
  const succeeded = payment.status === 'PAID';
  const failed = ['FAILED', 'CANCELLED', 'EXPIRED'].includes(payment.status);
  const Icon = succeeded ? CheckCircle : failed ? XCircle : Clock3;
  const retryPayment = async () => {
    setRetryError(null);
    try {
      const result = await paymentsService.createCheckout(payment.orderId, crypto.randomUUID());
      if (!result.checkoutUrl) {
        await paymentQuery.refetch();
        return;
      }
      window.location.assign(result.checkoutUrl);
    } catch (error) {
      setRetryError(
        error instanceof Error ? error.message : 'Le paiement n’a pas pu être relancé.'
      );
    }
  };

  return (
    <div className="mx-auto max-w-xl">
      <Card>
        <CardContent className="space-y-5 p-6 text-center">
          <Icon
            className={`mx-auto h-12 w-12 ${succeeded ? 'text-green-600' : failed ? 'text-destructive' : 'text-primary'}`}
            aria-hidden="true"
          />
          <h1 className="font-heading text-heading-xl text-black-deep">
            {succeeded
              ? 'Paiement confirmé'
              : failed
                ? 'Paiement non abouti'
                : 'Paiement en attente'}
          </h1>
          <p className="text-muted-foreground">{paymentMessages[payment.status]}</p>
          <div className="rounded-lg bg-muted p-4 text-left text-sm">
            <p>
              Commande : <strong>{payment.orderReference}</strong>
            </p>
            <p className="mt-1">
              Paiement : <strong>{payment.reference}</strong>
            </p>
            <p className="mt-1">
              Montant : <strong>{formatPrice(payment.amount)}</strong>
            </p>
            <p className="mt-1">
              Statut : <strong>{payment.status}</strong>
            </p>
          </div>
          <Button type="button" variant="outline" onClick={() => void paymentQuery.refetch()}>
            Actualiser le statut
          </Button>
          {failed && (
            <Button type="button" className="w-full" onClick={() => void retryPayment()}>
              Réessayer le paiement
            </Button>
          )}
          {retryError && (
            <Alert variant="destructive">
              <AlertDescription>{retryError}</AlertDescription>
            </Alert>
          )}
          <Button asChild className="w-full" variant="secondary">
            <Link to={`/account/orders/${encodeURIComponent(payment.orderId)}`}>
              Voir ma commande
            </Link>
          </Button>
          <p className="text-xs text-muted-foreground">
            Le retour du navigateur n’est pas considéré comme une preuve de paiement. Le statut
            affiché vient d’une vérification serveur.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
