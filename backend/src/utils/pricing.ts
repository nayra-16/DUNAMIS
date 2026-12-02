import { Prisma, Product, ProductVariant } from '@prisma/client';

export function calculateCurrentUnitPrice(
  product: Pick<
    Product,
    'basePrice' | 'promoPrice' | 'promoStartAt' | 'promoEndAt'
  >,
  variant: Pick<ProductVariant, 'priceAdjustment'> | null = null,
  now = new Date(),
): Prisma.Decimal {
  const isPromotionActive =
    product.promoPrice !== null &&
    product.promoStartAt !== null &&
    product.promoEndAt !== null &&
    product.promoStartAt <= now &&
    product.promoEndAt >= now;
  const basePrice = isPromotionActive ? product.promoPrice! : product.basePrice;

  return new Prisma.Decimal(basePrice).add(variant?.priceAdjustment ?? 0);
}
