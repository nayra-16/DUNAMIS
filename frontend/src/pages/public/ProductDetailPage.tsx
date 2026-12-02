import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { useAddCartItem } from '@/hooks/useCart';
import { useAddFavorite, useFavorites, useRemoveFavorite } from '@/hooks/useFavorites';
import { useProductBySlug } from '@/hooks/useCatalog';
import { useAuth } from '@/hooks/useAuth';
import { ArrowLeft, ChevronLeft, ChevronRight, Heart, Package, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { formatPrice, isProductOnPromotion } from '@/utils/product';

export function ProductDetailPage() {
  const { slug } = useParams();
  const productQuery = useProductBySlug(slug);
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const favoritesQuery = useFavorites();
  const addCartItem = useAddCartItem();
  const addFavorite = useAddFavorite();
  const removeFavorite = useRemoveFavorite();
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [feedback, setFeedback] = useState<{ message: string; isError: boolean } | null>(null);
  const product = productQuery.data;
  const images = product?.images ?? [];
  const selectedImage = images[selectedImageIndex];
  const selectedVariant =
    product?.variants.find(variant => variant.id === selectedVariantId) ?? product?.variants[0];
  const availableQuantity = selectedVariant?.availableQuantity ?? product?.availableQuantity ?? 0;
  const onPromotion = product ? isProductOnPromotion(product) : false;
  const currentPrice = product
    ? (onPromotion ? product.promoPrice! : product.basePrice) +
      (selectedVariant?.priceAdjustment ?? 0)
    : 0;
  const isFavorite = favoritesQuery.data?.some(favorite => favorite.productId === product?.id) ?? false;

  const handleAddToCart = async () => {
    if (!product) return;
    setFeedback(null);
    try {
      const result = await addCartItem.mutateAsync({
        productId: product.id,
        variantId: selectedVariant?.id,
        quantity,
      });
      setFeedback({ message: result.message || 'Produit ajouté au panier.', isError: false });
    } catch (error) {
      setFeedback({
        message: error instanceof Error ? error.message : 'Impossible d’ajouter ce produit au panier.',
        isError: true,
      });
    }
  };

  const handleToggleFavorite = async () => {
    if (!product) return;
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: location.pathname } } });
      return;
    }
    setFeedback(null);
    try {
      if (isFavorite) {
        await removeFavorite.mutateAsync(product.id);
        setFeedback({ message: 'Produit retiré de vos favoris.', isError: false });
      } else {
        await addFavorite.mutateAsync(product.id);
        setFeedback({ message: 'Produit ajouté à vos favoris.', isError: false });
      }
    } catch (error) {
      setFeedback({
        message: error instanceof Error ? error.message : 'Impossible de modifier vos favoris.',
        isError: true,
      });
    }
  };

  if (productQuery.isLoading) {
    return (
      <div className="container-dunamis py-16 text-center text-muted-foreground" role="status">
        Chargement du produit...
      </div>
    );
  }

  if (productQuery.isError || !product) {
    return (
      <div className="container-dunamis py-10">
        <Alert variant="destructive">
          <AlertDescription>
            {productQuery.error instanceof Error
              ? productQuery.error.message
              : 'Ce produit est introuvable ou n’est plus disponible.'}
          </AlertDescription>
        </Alert>
        <Button asChild variant="outline" className="mt-5">
          <Link to="/catalog">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Retour au catalogue
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="container-dunamis py-8">
      <Link to="/catalog" className="mb-6 inline-flex items-center gap-2 text-sm text-primary hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Retour au catalogue
      </Link>

      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-border bg-surface">
            {selectedImage ? (
              <img
                src={selectedImage.url}
                alt={selectedImage.alt || product.name}
                className="h-full w-full object-contain"
              />
            ) : (
              <Package className="h-16 w-16 text-gray-400" aria-hidden="true" />
            )}
            {images.length > 1 && (
              <>
                <Button
                  variant="outline"
                  size="icon"
                  className="absolute left-3 top-1/2 -translate-y-1/2 bg-white/90"
                  aria-label="Image précédente"
                  onClick={() =>
                    setSelectedImageIndex(index => (index - 1 + images.length) % images.length)
                  }
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="absolute right-3 top-1/2 -translate-y-1/2 bg-white/90"
                  aria-label="Image suivante"
                  onClick={() => setSelectedImageIndex(index => (index + 1) % images.length)}
                >
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </>
            )}
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {images.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => setSelectedImageIndex(index)}
                  aria-label={`Afficher l’image ${index + 1}`}
                  aria-pressed={selectedImageIndex === index}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-md border ${
                    selectedImageIndex === index ? 'border-primary' : 'border-border'
                  }`}
                >
                  <img
                    src={image.url}
                    alt={image.alt || `${product.name} ${index + 1}`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          {product.category && (
            <Link
              to={`/catalog/${encodeURIComponent(product.category.slug)}`}
              className="text-sm text-primary hover:underline"
            >
              {product.category.name}
            </Link>
          )}
          <h1 className="mt-2 font-heading text-heading-xl text-black-deep">{product.name}</h1>
          {product.brand && (
            <p className="mt-2 text-body-md text-muted-foreground">{product.brand}</p>
          )}

          <div className="mt-5 flex flex-wrap items-baseline gap-3">
            <span className="font-heading text-2xl font-bold text-primary">
              {formatPrice(currentPrice)}
            </span>
            {onPromotion && (
              <span className="text-body-md text-muted-foreground line-through">
                {formatPrice(product.basePrice + (selectedVariant?.priceAdjustment ?? 0))}
              </span>
            )}
          </div>

          <p
            className={`mt-4 font-medium ${
              availableQuantity > 0 ? 'text-success' : 'text-destructive'
            }`}
          >
            {availableQuantity > 0
              ? `${availableQuantity} unité(s) disponible(s)`
              : 'Produit indisponible'}
          </p>

          {product.variants.length > 0 && (
            <fieldset className="mt-6">
              <legend className="mb-2 font-medium text-body-sm">Variantes disponibles</legend>
              <div className="flex flex-wrap gap-2">
                {product.variants.map(variant => {
                  const isSelected = (selectedVariant?.id ?? null) === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      aria-pressed={isSelected}
                      className={`rounded-lg border px-3 py-2 text-sm ${
                        isSelected
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border hover:border-primary'
                      }`}
                    >
                      {variant.name}: {variant.value}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <label htmlFor="product-quantity" className="text-sm font-medium">
              Quantité
            </label>
            <input
              id="product-quantity"
              type="number"
              min={1}
              max={Math.max(1, availableQuantity)}
              value={quantity}
              disabled={availableQuantity <= 0}
              onChange={event => {
                const next = Number(event.target.value);
                setQuantity(Math.min(Math.max(1, next), Math.max(1, availableQuantity)));
              }}
              className="h-10 w-20 rounded-lg border border-border bg-background px-3"
            />
            <Button
              type="button"
              className="min-w-48"
              disabled={availableQuantity <= 0}
              loading={addCartItem.isPending}
              onClick={() => void handleAddToCart()}
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              Ajouter au panier
            </Button>
            <Button
              type="button"
              variant="outline"
              aria-pressed={isFavorite}
              aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              disabled={authLoading || addFavorite.isPending || removeFavorite.isPending}
              loading={addFavorite.isPending || removeFavorite.isPending}
              onClick={() => void handleToggleFavorite()}
            >
              <Heart className={`h-4 w-4 ${isFavorite ? 'fill-primary text-primary' : ''}`} aria-hidden="true" />
              {isFavorite ? 'Dans mes favoris' : 'Ajouter aux favoris'}
            </Button>
          </div>
          {feedback && (
            <p
              className={`mt-3 text-sm ${feedback.isError ? 'text-destructive' : 'text-success'}`}
              role={feedback.isError ? 'alert' : 'status'}
            >
              {feedback.message}
            </p>
          )}

          {product.shortDescription && (
            <p className="mt-7 text-body-md leading-relaxed text-gray-700 dark:text-gray-300">
              {product.shortDescription}
            </p>
          )}

          <Card className="mt-7">
            <CardContent className="p-5">
              <h2 className="font-heading text-heading-md">Description</h2>
              <p className="mt-3 whitespace-pre-line text-body-md leading-relaxed text-gray-700 dark:text-gray-300">
                {product.description}
              </p>
            </CardContent>
          </Card>

          {product.characteristics.length > 0 && (
            <Card className="mt-5">
              <CardContent className="p-5">
                <h2 className="font-heading text-heading-md">Caractéristiques</h2>
                <dl className="mt-3 divide-y divide-border">
                  {product.characteristics.map(characteristic => (
                    <div
                      key={characteristic.id}
                      className="grid grid-cols-2 gap-3 py-2 text-body-sm"
                    >
                      <dt className="font-medium text-muted-foreground">{characteristic.name}</dt>
                      <dd>{characteristic.value}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
