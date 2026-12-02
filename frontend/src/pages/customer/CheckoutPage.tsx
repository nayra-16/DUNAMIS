import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { useAuth } from '@/hooks/useAuth';
import { cartQueryKey, useCart } from '@/hooks/useCart';
import { checkoutService, ordersService } from '@/services/orders.service';
import { paymentsService } from '@/services/payments.service';
import type { CreateAddressInput, DeliveryType } from '@/types/orders';
import { formatPrice } from '@/utils/product';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Loader2, MapPin, PackageCheck } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const NEW_ADDRESS = 'new';

const emptyAddress: CreateAddressInput = {
  label: 'Domicile',
  firstName: '',
  lastName: '',
  phone: '',
  line1: '',
  line2: '',
  neighborhood: '',
  deliveryInstructions: '',
  city: '',
  commune: '',
  region: '',
  country: 'TG',
  isDefault: false,
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'La commande n’a pas pu être créée.';
}

export function CheckoutPage() {
  const { user } = useAuth();
  const cartQuery = useCart();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const idempotencyKey = useRef(crypto.randomUUID());
  const paymentIdempotencyKey = useRef(crypto.randomUUID());
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('HOME_DELIVERY');
  const [addressId, setAddressId] = useState('');
  const [addressForm, setAddressForm] = useState<CreateAddressInput>({
    ...emptyAddress,
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    phone: user?.phone ?? '',
  });
  const [relayCity, setRelayCity] = useState('');
  const [relayPointId, setRelayPointId] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const cart = cartQuery.data?.cart;
  const addressesQuery = useQuery({
    queryKey: ['checkout', 'addresses', user?.id],
    queryFn: checkoutService.listAddresses,
  });
  const quoteQuery = useQuery({
    queryKey: ['orders', 'quote', user?.id, deliveryType, cart?.updatedAt],
    queryFn: () => ordersService.quote(deliveryType),
    enabled: Boolean(cart && !cart.isEmpty),
  });
  const relaysQuery = useQuery({
    queryKey: ['checkout', 'relays', relayCity],
    queryFn: () => checkoutService.searchRelays(relayCity),
    enabled: deliveryType === 'RELAY_PICKUP',
  });
  const addresses = useMemo(() => addressesQuery.data ?? [], [addressesQuery.data]);
  const relays = relaysQuery.data ?? [];
  const needsNewAddress = addressId === NEW_ADDRESS || (addresses.length === 0 && !addressId);
  const hasUnavailableItems = cart?.items.some(item => !item.isAvailable) ?? false;

  useEffect(() => {
    if (addresses.length > 0 && !addressId) {
      setAddressId(addresses.find(address => address.isDefault)?.id ?? addresses[0].id);
    }
  }, [addressId, addresses]);

  useEffect(() => {
    setAddressForm(current => ({
      ...current,
      firstName: current.firstName || user?.firstName || '',
      lastName: current.lastName || user?.lastName || '',
      phone: current.phone || user?.phone || '',
    }));
  }, [user?.firstName, user?.lastName, user?.phone]);

  const updateAddress = (field: keyof CreateAddressInput, value: string) => {
    setAddressForm(current => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!cart || cart.isEmpty) {
      setError('Votre panier est vide.');
      return;
    }
    if (hasUnavailableItems) {
      setError('Retirez les articles indisponibles avant de passer commande.');
      return;
    }
    if (!quoteQuery.data) {
      setError('Le récapitulatif de commande n’est pas encore disponible.');
      return;
    }

    setIsSubmitting(true);
    try {
      let selectedAddressId = addressId;
      if (deliveryType === 'HOME_DELIVERY' && needsNewAddress) {
        const address = await checkoutService.createAddress(addressForm);
        selectedAddressId = address.id;
        setAddressId(address.id);
        await queryClient.invalidateQueries({ queryKey: ['checkout', 'addresses', user?.id] });
      }

      const order = await ordersService.create({
        deliveryType,
        ...(deliveryType === 'HOME_DELIVERY'
          ? { deliveryAddressId: selectedAddressId }
          : { relayPointId }),
        notes: notes.trim() || undefined,
        idempotencyKey: idempotencyKey.current,
      });
      await queryClient.invalidateQueries({ queryKey: cartQueryKey(user?.id ?? null) });
      const payment = await paymentsService.createCheckout(order.id, paymentIdempotencyKey.current);
      if (payment.checkoutUrl) {
        window.location.assign(payment.checkoutUrl);
        return;
      }
      if (payment.payment.status === 'PAID') {
        navigate(`/account/orders/${encodeURIComponent(order.id)}/confirmation`, { replace: true });
        return;
      }
      throw new Error(
        'La page de paiement n’a pas pu être ouverte. Consultez le statut de la commande avant de réessayer.'
      );
    } catch (submitError) {
      setError(getErrorMessage(submitError));
      paymentIdempotencyKey.current = crypto.randomUUID();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (cartQuery.isLoading || addressesQuery.isLoading) {
    return (
      <p className="container-dunamis py-16 text-center" role="status">
        Chargement du checkout...
      </p>
    );
  }

  if (cartQuery.isError || addressesQuery.isError) {
    return (
      <div className="container-dunamis py-10">
        <Alert variant="destructive">
          <AlertDescription>
            {getErrorMessage(cartQuery.error || addressesQuery.error)}
          </AlertDescription>
        </Alert>
        <Button className="mt-4" variant="outline" onClick={() => void cartQuery.refetch()}>
          Réessayer
        </Button>
      </div>
    );
  }

  if (!cart || cart.isEmpty) {
    return (
      <div className="container-dunamis py-14 text-center">
        <PackageCheck className="mx-auto h-10 w-10 text-primary" aria-hidden="true" />
        <h1 className="mt-4 font-heading text-heading-xl text-black-deep">Votre panier est vide</h1>
        <Button asChild className="mt-5">
          <Link to="/catalog">Découvrir le catalogue</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="container-dunamis py-8">
      <Link to="/account/cart" className="mb-5 inline-flex items-center gap-2 text-sm text-primary">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Retour au panier
      </Link>
      <h1 className="mb-6 font-heading text-heading-xl text-black-deep">Finaliser ma commande</h1>
      {error && (
        <Alert variant="destructive" className="mb-5">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {hasUnavailableItems && (
        <Alert variant="destructive" className="mb-5">
          <AlertDescription>
            Un ou plusieurs articles ne sont plus disponibles. Modifiez le panier avant de
            continuer.
          </AlertDescription>
        </Alert>
      )}

      <form
        onSubmit={event => void handleSubmit(event)}
        className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]"
      >
        <div className="space-y-6">
          <Card>
            <CardContent className="space-y-4 p-5">
              <h2 className="font-heading text-heading-md">Mode de livraison</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4">
                  <input
                    type="radio"
                    name="deliveryType"
                    value="HOME_DELIVERY"
                    checked={deliveryType === 'HOME_DELIVERY'}
                    onChange={() => setDeliveryType('HOME_DELIVERY')}
                    className="mt-1 h-4 w-4 text-primary"
                  />
                  <span>
                    <strong className="block">Livraison à domicile</strong>
                    <span className="text-sm text-muted-foreground">
                      À l’adresse choisie ci-dessous
                    </span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4">
                  <input
                    type="radio"
                    name="deliveryType"
                    value="RELAY_PICKUP"
                    checked={deliveryType === 'RELAY_PICKUP'}
                    onChange={() => setDeliveryType('RELAY_PICKUP')}
                    className="mt-1 h-4 w-4 text-primary"
                  />
                  <span>
                    <strong className="block">Retrait en point relais</strong>
                    <span className="text-sm text-muted-foreground">
                      Choisissez un point disponible
                    </span>
                  </span>
                </label>
              </div>

              {deliveryType === 'HOME_DELIVERY' ? (
                <div className="space-y-4 border-t border-border pt-4">
                  {addresses.length > 0 && (
                    <label className="block text-body-sm font-medium">
                      Adresse enregistrée
                      <select
                        value={addressId}
                        onChange={event => setAddressId(event.target.value)}
                        className="mt-1.5 h-10 w-full rounded-md border border-border bg-background px-3 text-body-md"
                      >
                        {addresses.map(address => (
                          <option key={address.id} value={address.id}>
                            {address.label} — {address.line1}, {address.city}
                          </option>
                        ))}
                        <option value={NEW_ADDRESS}>Ajouter une adresse</option>
                      </select>
                    </label>
                  )}
                  {needsNewAddress && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input
                        label="Prénom"
                        required
                        value={addressForm.firstName}
                        onChange={event => updateAddress('firstName', event.target.value)}
                      />
                      <Input
                        label="Nom"
                        required
                        value={addressForm.lastName}
                        onChange={event => updateAddress('lastName', event.target.value)}
                      />
                      <Input
                        label="Téléphone"
                        type="tel"
                        required
                        placeholder="+228 90 12 34 56"
                        value={addressForm.phone}
                        onChange={event => updateAddress('phone', event.target.value)}
                      />
                      <Input
                        label="Libellé"
                        required
                        value={addressForm.label}
                        onChange={event => updateAddress('label', event.target.value)}
                      />
                      <Input
                        label="Adresse"
                        required
                        value={addressForm.line1}
                        onChange={event => updateAddress('line1', event.target.value)}
                      />
                      <Input
                        label="Complément d’adresse"
                        value={addressForm.line2 ?? ''}
                        onChange={event => updateAddress('line2', event.target.value)}
                      />
                      <Input
                        label="Quartier"
                        required
                        value={addressForm.neighborhood}
                        onChange={event => updateAddress('neighborhood', event.target.value)}
                      />
                      <Input
                        label="Ville"
                        required
                        value={addressForm.city}
                        onChange={event => updateAddress('city', event.target.value)}
                      />
                      <Input
                        label="Quartier / commune"
                        required
                        value={addressForm.commune}
                        onChange={event => updateAddress('commune', event.target.value)}
                      />
                      <Input
                        label="Région"
                        required
                        value={addressForm.region}
                        onChange={event => updateAddress('region', event.target.value)}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4 border-t border-border pt-4">
                  <Input
                    label="Ville ou commune"
                    value={relayCity}
                    onChange={event => {
                      setRelayCity(event.target.value);
                      setRelayPointId('');
                    }}
                  />
                  {relaysQuery.isLoading ? (
                    <p className="text-sm text-muted-foreground" role="status">
                      Recherche des points relais...
                    </p>
                  ) : relaysQuery.isError ? (
                    <Alert variant="destructive">
                      <AlertDescription>{getErrorMessage(relaysQuery.error)}</AlertDescription>
                    </Alert>
                  ) : relays.length ? (
                    <div className="space-y-2">
                      {relays.map(relay => (
                        <label
                          key={relay.id}
                          className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4"
                        >
                          <input
                            type="radio"
                            name="relayPointId"
                            checked={relayPointId === relay.id}
                            onChange={() => setRelayPointId(relay.id)}
                            className="mt-1 h-4 w-4 text-primary"
                          />
                          <MapPin className="mt-0.5 h-4 w-4 text-primary" aria-hidden="true" />
                          <span>
                            <strong className="block">{relay.name}</strong>
                            <span className="text-sm text-muted-foreground">
                              {relay.address}, {relay.commune}, {relay.city}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Aucun point relais disponible pour cette recherche.
                    </p>
                  )}
                </div>
              )}
              <Textarea
                label="Instructions de livraison (facultatif)"
                value={notes}
                onChange={event => setNotes(event.target.value)}
                maxLength={500}
              />
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit">
          <CardContent className="space-y-4 p-5">
            <h2 className="font-heading text-heading-md">Récapitulatif</h2>
            <div className="space-y-2">
              {cart.items.map(item => (
                <div key={item.id} className="flex justify-between gap-3 text-body-sm">
                  <span>
                    {item.productName} × {item.quantity}
                  </span>
                  <span>{formatPrice(item.subtotal)}</span>
                </div>
              ))}
            </div>
            {quoteQuery.isLoading ? (
              <p className="text-sm text-muted-foreground" role="status">
                Calcul des frais et taxes...
              </p>
            ) : quoteQuery.isError ? (
              <Alert variant="destructive">
                <AlertDescription>{getErrorMessage(quoteQuery.error)}</AlertDescription>
              </Alert>
            ) : quoteQuery.data ? (
              <>
                <div className="flex justify-between border-t border-border pt-3 text-body-sm">
                  <span>Sous-total</span>
                  <span>{formatPrice(quoteQuery.data.subtotal)}</span>
                </div>
                {quoteQuery.data.discount > 0 && (
                  <div className="flex justify-between text-body-sm">
                    <span>Réduction</span>
                    <span>-{formatPrice(quoteQuery.data.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-body-sm">
                  <span>Livraison</span>
                  <span>{formatPrice(quoteQuery.data.deliveryFee)}</span>
                </div>
                <div className="flex justify-between text-body-sm">
                  <span>Taxes</span>
                  <span>{formatPrice(quoteQuery.data.tax)}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-3 font-semibold">
                  <span>Total à régler</span>
                  <span>{formatPrice(quoteQuery.data.total)}</span>
                </div>
              </>
            ) : null}
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
              <p className="font-medium">Paiement en ligne sécurisé</p>
              <p className="mt-1 text-sm text-muted-foreground">
                FedaPay affichera les moyens actifs pour votre compte marchand : Mixx by Yas, Moov
                Money et cartes selon disponibilité.
              </p>
            </div>
            <Button
              className="w-full"
              type="submit"
              disabled={
                isSubmitting ||
                hasUnavailableItems ||
                quoteQuery.isLoading ||
                quoteQuery.isError ||
                (deliveryType === 'RELAY_PICKUP' && (!relayPointId || relaysQuery.isLoading))
              }
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Préparation du paiement...
                </>
              ) : (
                'Confirmer et payer'
              )}
            </Button>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
