import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { useAddCartItem } from '@/hooks/useCart';
import { useFavorites, useRemoveFavorite } from '@/hooks/useFavorites';
import { formatPrice } from '@/utils/product';
import { Heart, Package, ShoppingBag, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

function isPromotionActive(start: string | null, end: string | null, price: number | null): boolean {
  const now = Date.now();
  return price !== null && start !== null && end !== null
    && new Date(start).getTime() <= now
    && new Date(end).getTime() >= now;
}

export function FavoritesPage() {
  const favoritesQuery = useFavorites();
  const removeFavorite = useRemoveFavorite();
  const addCartItem = useAddCartItem();
  const [feedback, setFeedback] = useState<{ message: string; isError: boolean } | null>(null);
  const isMutating = removeFavorite.isPending || addCartItem.isPending;

  const remove = async (productId: string) => {
    setFeedback(null);
    try {
      await removeFavorite.mutateAsync(productId);
      setFeedback({ message: 'Produit retiré de vos favoris.', isError: false });
    } catch (error) {
      setFeedback({
        message: error instanceof Error ? error.message : 'Impossible de modifier vos favoris.',
        isError: true,
      });
    }
  };

  const addToCart = async (productId: string) => {
    setFeedback(null);
    try {
      const result = await addCartItem.mutateAsync({ productId, quantity: 1 });
      setFeedback({ message: result.message || 'Produit ajouté au panier.', isError: false });
    } catch (error) {
      setFeedback({
        message: error instanceof Error ? error.message : 'Impossible d’ajouter ce produit au panier.',
        isError: true,
      });
    }
  };

  if (favoritesQuery.isLoading) {
    return <p className="container-dunamis py-16 text-center" role="status">Chargement des favoris...</p>;
  }

  if (favoritesQuery.isError) {
    return (
      <div className="container-dunamis py-10">
        <Alert variant="destructive">
          <AlertDescription>
            {favoritesQuery.error instanceof Error
              ? favoritesQuery.error.message
              : 'Vos favoris sont temporairement indisponibles.'}
          </AlertDescription>
        </Alert>
        <Button className="mt-4" variant="outline" onClick={() => void favoritesQuery.refetch()}>
          Réessayer
        </Button>
      </div>
    );
  }

  const favorites = favoritesQuery.data ?? [];
  return (
    <div className="container-dunamis py-8">
      <h1 className="font-heading text-heading-xl text-black-deep">Mes favoris</h1>
      <p className="mb-6 mt-1 text-body-sm text-muted-foreground">
        {favorites.length} produit(s) enregistré(s)
      </p>

      {feedback && (
        <p
          className={`mb-4 text-sm ${feedback.isError ? 'text-destructive' : 'text-success'}`}
          role={feedback.isError ? 'alert' : 'status'}
        >
          {feedback.message}
        </p>
      )}

      {favorites.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-14 text-center">
            <Heart className="h-10 w-10 text-primary" aria-hidden="true" />
            <h2 className="mt-4 font-heading text-heading-md">Aucun favori pour le moment</h2>
            <p className="mt-2 text-body-sm text-muted-foreground">
              Enregistrez des produits depuis le catalogue pour les retrouver ici.
            </p>
            <Button asChild className="mt-5">
              <Link to="/catalog">Parcourir le catalogue</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {favorites.map(({ product, productId }) => {
            const promotion = isPromotionActive(
              product.promoStartAt,
              product.promoEndAt,
              product.promoPrice
            );
            const canBuy = product.isActive && product.availableQuantity > 0;
            return (
              <Card key={productId} className="overflow-hidden">
                <div className="relative aspect-square bg-gray-100">
                  {product.isActive ? (
                    <Link
                      to={`/product/${encodeURIComponent(product.slug)}`}
                      className="flex h-full items-center justify-center"
                      aria-label={`Consulter ${product.name}`}
                    >
                      {product.primaryImage ? (
                        <img
                          src={product.primaryImage.url}
                          alt={product.primaryImage.alt || product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Package className="h-12 w-12 text-gray-400" aria-hidden="true" />
                      )}
                    </Link>
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      {product.primaryImage ? (
                        <img
                          src={product.primaryImage.url}
                          alt={product.primaryImage.alt || product.name}
                          className="h-full w-full object-cover opacity-60"
                        />
                      ) : (
                        <Package className="h-12 w-12 text-gray-400" aria-hidden="true" />
                      )}
                    </div>
                  )}
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="absolute right-3 top-3 bg-white/90"
                    aria-label={`Retirer ${product.name} des favoris`}
                    disabled={isMutating}
                    onClick={() => void remove(productId)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
                  </Button>
                </div>
                <CardContent className="space-y-3 p-4">
                  {product.isActive ? (
                    <Link
                      to={`/product/${encodeURIComponent(product.slug)}`}
                      className="font-heading text-heading-sm font-semibold text-black-deep hover:text-primary"
                    >
                      {product.name}
                    </Link>
                  ) : (
                    <p className="font-heading text-heading-sm font-semibold text-muted-foreground">
                      {product.name} — produit indisponible
                    </p>
                  )}
                  <div className="flex items-baseline gap-2">
                    <strong className="font-heading text-primary">
                      {formatPrice(promotion ? product.promoPrice! : product.basePrice)}
                    </strong>
                    {promotion && (
                      <span className="text-sm text-muted-foreground line-through">
                        {formatPrice(product.basePrice)}
                      </span>
                    )}
                  </div>
                  <p className={`text-sm ${canBuy ? 'text-success' : 'text-destructive'}`}>
                    {canBuy ? `${product.availableQuantity} disponible(s)` : 'Indisponible'}
                  </p>
                  {product.variants.length > 0 ? (
                    <Button asChild variant="outline" className="w-full" disabled={!canBuy}>
                      <Link to={`/product/${encodeURIComponent(product.slug)}`}>
                        <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                        Choisir une variante
                      </Link>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      className="w-full"
                      disabled={!canBuy || isMutating}
                      loading={addCartItem.isPending}
                      onClick={() => void addToCart(productId)}
                    >
                      <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                      Ajouter au panier
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
