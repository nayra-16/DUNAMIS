import { Prisma, Product, ProductVariant } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { CartWithRelations, toCartDto } from '../modules/cart/cart.types';
import { calculateCurrentUnitPrice } from './pricing';

describe('calculateCurrentUnitPrice', () => {
  const now = new Date('2026-12-01T12:00:00.000Z');
  const product = {
    basePrice: new Prisma.Decimal(1200),
    promoPrice: new Prisma.Decimal(900),
    promoStartAt: new Date('2026-11-30T00:00:00.000Z'),
    promoEndAt: new Date('2026-12-02T00:00:00.000Z'),
  } satisfies Pick<
    Product,
    'basePrice' | 'promoPrice' | 'promoStartAt' | 'promoEndAt'
  >;
  const variant = {
    priceAdjustment: new Prisma.Decimal(100),
  } satisfies Pick<ProductVariant, 'priceAdjustment'>;

  it('uses the active promotion and variant adjustment instead of the stored cart price', () => {
    expect(calculateCurrentUnitPrice(product, variant, now).toNumber()).toBe(
      1000,
    );
  });

  it('uses the base price after the promotion expires', () => {
    expect(
      calculateCurrentUnitPrice(
        { ...product, promoEndAt: new Date('2026-11-30T23:59:59.000Z') },
        variant,
        now,
      ).toNumber(),
    ).toBe(1300);
  });

  it('uses the base price before the promotion starts', () => {
    expect(
      calculateCurrentUnitPrice(
        { ...product, promoStartAt: new Date('2026-12-02T00:00:00.000Z') },
        variant,
        now,
      ).toNumber(),
    ).toBe(1300);
  });

  it('recalculates cart line and totals from current server prices', () => {
    const nowDate = now;
    const cart = {
      id: 'cart-1',
      userId: null,
      sessionId: 'session-1',
      createdAt: nowDate,
      updatedAt: nowDate,
      items: [
        {
          id: 'item-1',
          cartId: 'cart-1',
          productId: 'product-1',
          variantId: 'variant-1',
          quantity: 2,
          reservedQuantity: 0,
          unitPrice: new Prisma.Decimal(500),
          createdAt: nowDate,
          updatedAt: nowDate,
          product: {
            id: 'product-1',
            reference: 'PRODUCT-1',
            name: 'Test product',
            slug: 'test-product',
            sku: 'SKU-1',
            images: [],
            ...product,
          },
          variant: {
            id: 'variant-1',
            name: 'Color',
            value: 'Blue',
            sku: 'SKU-1-BLUE',
            priceAdjustment: variant.priceAdjustment,
          },
        },
      ],
    } as unknown as CartWithRelations;

    const result = toCartDto(
      cart,
      new Map([
        [
          'product-1:variant-1',
          { isAvailable: true, availableQuantity: 5, message: null },
        ],
      ]),
      nowDate,
    );

    expect(result.items[0].unitPrice).toBe(1000);
    expect(result.items[0].subtotal).toBe(2000);
    expect(result.subtotal).toBe(2000);
    expect(result.total).toBe(2000);
  });
});
