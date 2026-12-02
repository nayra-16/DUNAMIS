import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cartService } from '@/services/cart.service';

const apiMock = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('@/api/axios', () => ({ default: apiMock }));

describe('cartService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends product, variant and quantity without trusting a client price', async () => {
    const result = { success: true, cart: { id: 'cart-1' } };
    apiMock.post.mockResolvedValueOnce({ data: result });

    await cartService.addItem({
      productId: 'product-1',
      variantId: 'variant-1',
      quantity: 2,
    });

    expect(apiMock.post).toHaveBeenCalledWith('/cart', {
      productId: 'product-1',
      variantId: 'variant-1',
      quantity: 2,
    });
  });

  it('loads the current server cart for refresh and navigation', async () => {
    const result = { success: true, cart: { id: 'cart-1' } };
    apiMock.get.mockResolvedValueOnce({ data: result });

    await expect(cartService.getCurrent()).resolves.toEqual(result);

    expect(apiMock.get).toHaveBeenCalledWith('/cart');
  });

  it('updates and removes an item through the item endpoints', async () => {
    apiMock.put.mockResolvedValueOnce({ data: { success: true } });
    apiMock.delete.mockResolvedValueOnce({ data: { success: true } });

    await cartService.updateItem('item-1', 3);
    await cartService.removeItem('item-1');

    expect(apiMock.put).toHaveBeenCalledWith('/cart/items/item-1', {
      quantity: 3,
    });
    expect(apiMock.delete).toHaveBeenCalledWith('/cart/items/item-1');
  });

  it('merges the guest cart without accepting a session identifier from the caller', async () => {
    apiMock.post.mockResolvedValueOnce({
      data: {
        success: true,
        cart: { id: 'cart-1' },
        conflicts: [],
        guestCartRemaining: false,
      },
    });

    await cartService.mergeGuestCart();

    expect(apiMock.post).toHaveBeenCalledWith('/cart/merge', {});
  });
});
