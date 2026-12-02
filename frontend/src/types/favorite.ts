export interface FavoriteVariant {
  id: string;
  name: string;
  value: string;
  priceAdjustment: number;
  availableQuantity: number;
}

export interface FavoriteProduct {
  id: string;
  name: string;
  slug: string;
  basePrice: number;
  promoPrice: number | null;
  promoStartAt: string | null;
  promoEndAt: string | null;
  isActive: boolean;
  availableQuantity: number;
  primaryImage: { url: string; alt: string | null } | null;
  variants: FavoriteVariant[];
}

export interface Favorite {
  id: string;
  userId: string;
  productId: string;
  createdAt: string;
  product: FavoriteProduct;
}
