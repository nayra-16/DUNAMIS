import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { useCart, useClearCart, useRemoveCartItem, useUpdateCartItem } from '@/hooks/useCart';
import { formatPrice } from '@/utils/product';
import { Minus, Package, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

export function CartPage() {
  const cartQuery = useCart();
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();
  const clearCart = useClearCart();
  const [feedback, setFeedback] = useState<{ message: string; isError: boolean } | null>(null);
  const cart = cartQuery.data?.cart;
  const isMutating = updateItem.isPending || removeItem.isPending || clearCart.isPending;

  const runAction = async (action: () => Promise<{ message?: string }>) => {
    setFeedback(null);
    try {
      const result = await action();
      setFeedback({ message: result.message || 'Panier mis à jour.', isError: false });
    } catch (error) {
      setFeedback({
        message: error instanceof Error ? error.message : 'La mise à jour du panier a échoué.',
        isError: true,
      });
    }
  };

  if (cartQuery.isLoading) {
    return <p className="container-dunamis py-16 text-center" role="status">Chargement du panier...</p>;
  }

  if (cartQuery.isError || !cart) {
    return (
      <div className="container-dunamis py-10">
        <Alert variant="destructive">
          <AlertDescription>
            {cartQuery.error instanceof Error
              ? cartQuery.error.message
              : 'Le panier est temporairement indisponible.'}
          </AlertDescription>
        </Alert>
        <Button className="mt-4" variant="outline" onClick={() => void cartQuery.refetch()}>
          Réessayer
        </Button>
      </div>
    );
  }

  return (
    <div className="container-dunamis py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-heading-xl text-black-deep">Mon panier</h1>
          <p className="mt-1 text-body-sm text-muted-foreground">
            {cart.itemCount} article(s)
          </p>
        </div>
        {!cart.isEmpty && (
          <Button
            variant="outline"
            disabled={isMutating}
            onClick={() => void runAction(() => clearCart.mutateAsync())}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Vider le panier
          </Button>
        )}
      </div>

      {cartQuery.data?.warnings?.map(warning => (
        <Alert key={warning} className="mb-3">
          <AlertDescription>{warning}</AlertDescription>
        </Alert>
      ))}
      {feedback && (
        <p
          className={`mb-4 text-sm ${feedback.isError ? 'text-destructive' : 'text-success'}`}
          role={feedback.isError ? 'alert' : 'status'}
        >
          {feedback.message}
        </p>
      )}

      {cart.isEmpty ? (
        <Card>
          <CardContent className="flex flex-col items-center py-14 text-center">
            <ShoppingBag className="h-10 w-10 text-primary" aria-hidden="true" />
            <h2 className="mt-4 font-heading text-heading-md">Votre panier est vide</h2>
            <p className="mt-2 text-body-sm text-muted-foreground">
              Parcourez le catalogue pour trouver des articles disponibles.
            </p>
            <Button asChild className="mt-5">
              <Link to="/catalog">Découvrir le catalogue</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-3">
            {cart.items.map(item => (
              <Card key={item.id}>
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <Link
                    to={`/product/${encodeURIComponent(item.productSlug)}`}
                    className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100"
                    aria-label={`Consulter ${item.productName}`}
                  >
                    {item.productImage ? (
                      <img src={item.productImage} alt={item.productName} className="h-full w-full object-cover" />
                    ) : (
                      <Package className="h-8 w-8 text-gray-400" aria-hidden="true" />
                    )}
                  </Link>

                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/product/${encodeURIComponent(item.productSlug)}`}
                      className="font-heading text-heading-sm font-semibold text-black-deep hover:text-primary"
                    >
                      {item.productName}
                    </Link>
                    {(item.variantName || item.variantValue) && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {item.variantName}: {item.variantValue}
                      </p>
                    )}
                    <p className="mt-1 text-sm">{formatPrice(item.unitPrice)} / unité</p>
                    {!item.isAvailable && (
                      <p className="mt-1 text-sm text-destructive" role="status">
                        {item.availabilityMessage || 'Disponibilité à confirmer'}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        aria-label={`Diminuer la quantité de ${item.productName}`}
                        disabled={isMutating || item.quantity <= 1}
                        onClick={() =>
                          void runAction(() =>
                            updateItem.mutateAsync({ itemId: item.id, quantity: item.quantity - 1 })
                          )
                        }
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <span className="min-w-8 text-center" aria-label={`Quantité ${item.quantity}`}>
                        {item.quantity}
                      </span>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        aria-label={`Augmenter la quantité de ${item.productName}`}
                        disabled={
                          isMutating || !item.isAvailable || item.quantity >= item.availableQuantity
                        }
                        onClick={() =>
                          void runAction(() =>
                            updateItem.mutateAsync({ itemId: item.id, quantity: item.quantity + 1 })
                          )
                        }
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                    <div className="flex items-center gap-3">
                      <strong>{formatPrice(item.subtotal)}</strong>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Supprimer ${item.productName} du panier`}
                        disabled={isMutating}
                        onClick={() =>
                          void runAction(() => removeItem.mutateAsync(item.id))
                        }
                      >
                        <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="h-fit">
            <CardContent className="space-y-3 p-5">
              <h2 className="font-heading text-heading-md">Récapitulatif</h2>
              <div className="flex justify-between text-body-sm">
                <span>Sous-total</span><span>{formatPrice(cart.subtotal)}</span>
              </div>
              {cart.discount > 0 && (
                <div className="flex justify-between text-body-sm">
                  <span>Réduction</span><span>-{formatPrice(cart.discount)}</span>
                </div>
              )}
              {cart.tax > 0 && (
                <div className="flex justify-between text-body-sm">
                  <span>Taxes</span><span>{formatPrice(cart.tax)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-3 font-semibold">
                <span>Total</span><span>{formatPrice(cart.total)}</span>
              </div>
              <p className="text-caption text-muted-foreground">
                Le prix et le stock sont revérifiés par le serveur avant la commande.
              </p>
              {cart.items.some(item => !item.isAvailable) ? (
                <Button className="w-full" disabled>
                  Passer la commande
                </Button>
              ) : (
                <Button asChild className="w-full">
                  <Link to="/account/checkout">Passer la commande</Link>
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
