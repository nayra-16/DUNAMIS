import { Card, CardContent } from '@/components/ui/Card';
import { useAddCartItem } from '@/hooks/useCart';
import { useAddFavorite, useFavorites, useRemoveFavorite } from '@/hooks/useFavorites';
import { useAuth } from '@/hooks/useAuth';
import type { Product } from '@/types/catalog';
import { Heart, Package, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { formatPrice, isProductOnPromotion } from '@/utils/product';

export function ProductCard({ product }: { product: Product }) {
  const [imageError, setImageError] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; isError: boolean } | null>(null);
  const onPromotion = isProductOnPromotion(product);
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const favoritesQuery = useFavorites();
  const addCartItem = useAddCartItem();
  const addFavorite = useAddFavorite();
  const removeFavorite = useRemoveFavorite();
  const location = useLocation();
  const navigate = useNavigate();
  const isFavorite = favoritesQuery.data?.some(favorite => favorite.productId === product.id) ?? false;
  const isMutating =
    addCartItem.isPending || addFavorite.isPending || removeFavorite.isPending;

  const handleAddToCart = async () => {
    setFeedback(null);
    try {
      const result = await addCartItem.mutateAsync({ productId: product.id, quantity: 1 });
      setFeedback({ message: result.message || 'Ajouté au panier.', isError: false });
    } catch (error) {
      setFeedback({
        message: error instanceof Error ? error.message : 'Impossible d’ajouter ce produit.',
        isError: true,
      });
    }
  };

  const handleToggleFavorite = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: location.pathname } } });
      return;
    }
    setFeedback(null);
    try {
      if (isFavorite) {
        await removeFavorite.mutateAsync(product.id);
        setFeedback({ message: 'Retiré de vos favoris.', isError: false });
      } else {
        await addFavorite.mutateAsync(product.id);
        setFeedback({ message: 'Ajouté à vos favoris.', isError: false });
      }
    } catch (error) {
      setFeedback({
        message: error instanceof Error ? error.message : 'Impossible de modifier vos favoris.',
        isError: true,
      });
    }
  };

  return (
    <Card className="group overflow-hidden transition-shadow hover:shadow-lg">
      <div className="relative aspect-square overflow-hidden bg-gray-100 dark:bg-gray-800">
        <Link
          to={`/product/${encodeURIComponent(product.slug)}`}
          className="absolute inset-0 flex items-center justify-center"
          aria-label={`Consulter ${product.name}`}
        >
          {product.primaryImage && !imageError ? (
            <img
              src={product.primaryImage.url}
              alt={product.primaryImage.alt || product.name}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              loading="lazy"
              onError={() => setImageError(true)}
            />
          ) : (
            <Package className="h-12 w-12 text-gray-400" aria-hidden="true" />
          )}
        </Link>
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          {onPromotion && <span className="badge badge-destructive">Promotion</span>}
          {product.isNew && <span className="badge badge-primary">Nouveau</span>}
          {product.isBestSeller && <span className="badge badge-secondary">Meilleure vente</span>}
          {product.isFeatured && <span className="badge badge-info">À la une</span>}
          {!product.availableQuantity && (
            <span className="rounded-full bg-gray-700 px-2 py-1 text-xs font-medium text-white">
              Indisponible
            </span>
          )}
        </div>
        <div className="absolute bottom-2 left-2 right-2 flex justify-center gap-2 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
          <button
            type="button"
            className="rounded-full bg-white/90 p-2 text-gray-700 disabled:opacity-50"
            aria-label={`Ajouter ${product.name} au panier`}
            title="Ajouter au panier"
            disabled={!product.availableQuantity || isMutating}
            onClick={() => void handleAddToCart()}
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="rounded-full bg-white/90 p-2 text-gray-700 disabled:opacity-50"
            aria-label={isFavorite ? `Retirer ${product.name} des favoris` : `Ajouter ${product.name} aux favoris`}
            title={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            disabled={authLoading || isMutating}
            aria-pressed={isFavorite}
            onClick={() => void handleToggleFavorite()}
          >
            <Heart className={`h-4 w-4 ${isFavorite ? 'fill-primary text-primary' : ''}`} aria-hidden="true" />
          </button>
        </div>
        {feedback && (
          <p
            className={`absolute bottom-12 left-2 right-2 rounded-md bg-white/95 px-2 py-1 text-center text-xs shadow ${
              feedback.isError ? 'text-destructive' : 'text-success'
            }`}
            role={feedback.isError ? 'alert' : 'status'}
          >
            {feedback.message}
          </p>
        )}
      </div>
      <CardContent className="p-4">
        <p className="mb-1 text-caption text-muted-foreground">{product.categoryName || ' '}</p>
        <Link
          to={`/product/${encodeURIComponent(product.slug)}`}
          className="font-heading text-heading-sm font-semibold text-black-deep hover:text-primary"
        >
          {product.name}
        </Link>
        <p className="mt-2 text-sm">
          {product.availableQuantity > 0
            ? `${product.availableQuantity} disponible(s)`
            : 'Rupture de stock'}
        </p>
        <div className="mt-2 flex flex-wrap items-baseline gap-2">
          <span className="font-heading text-heading-sm text-primary">
            {formatPrice(onPromotion ? product.promoPrice! : product.basePrice)}
          </span>
          {onPromotion && (
            <span className="text-body-sm text-muted-foreground line-through">
              {formatPrice(product.basePrice)}
            </span>
          )}
        </div>
        {(addCartItem.isPending || addFavorite.isPending || removeFavorite.isPending) && (
          <span className="sr-only" role="status">Mise à jour en cours...</span>
        )}
      </CardContent>
    </Card>
  );
}
