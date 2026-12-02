import type { Product } from '@/types/catalog';

const currency = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

export function isProductOnPromotion(product: Product): boolean {
  const now = Date.now();
  return Boolean(
    product.promoPrice !== null &&
      product.promoStartAt &&
      product.promoEndAt &&
      new Date(product.promoStartAt).getTime() <= now &&
      new Date(product.promoEndAt).getTime() >= now
  );
}

export function formatPrice(price: number): string {
  return `${currency.format(price)} FCFA`;
}
