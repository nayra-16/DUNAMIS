import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getCart: vi.fn(),
  addToCart: vi.fn(),
  updateCartItem: vi.fn(),
  removeCartItem: vi.fn(),
  clearCart: vi.fn(),
}));

vi.mock('./cart.service', () => ({
  cartService: {
    getCart: mocks.getCart,
    addToCart: mocks.addToCart,
    updateCartItem: mocks.updateCartItem,
    removeCartItem: mocks.removeCartItem,
    clearCart: mocks.clearCart,
  },
}));

import { cartController } from './cart.controller';
import { AuthenticatedRequest } from '../../types/auth';
import { NextFunction, Response } from 'express';

function createRequest(
  cookies: Record<string, string> = {},
  body: Record<string, unknown> = {},
  params: Record<string, string> = {},
): AuthenticatedRequest {
  return {
    query: {},
    cookies,
    body,
    params,
    user: undefined,
  } as unknown as AuthenticatedRequest;
}

function createResponse() {
  return {
    cookie: vi.fn(),
    json: vi.fn(),
  } as unknown as Response & {
    cookie: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
}

describe('cart controller guest session', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCart.mockResolvedValue({
      success: true,
      cart: { id: 'guest-cart' },
    });
    mocks.addToCart.mockResolvedValue({
      success: true,
      cart: { id: 'guest-cart' },
    });
    mocks.updateCartItem.mockResolvedValue({
      success: true,
      cart: { id: 'guest-cart' },
    });
    mocks.removeCartItem.mockResolvedValue({
      success: true,
      cart: { id: 'guest-cart' },
    });
    mocks.clearCart.mockResolvedValue({
      success: true,
      cart: { id: 'guest-cart' },
    });
  });

  it('reuses the HTTP-only session cookie to retrieve the same guest cart after a refresh', async () => {
    const firstResponse = createResponse();
    await cartController.getCart(
      createRequest(),
      firstResponse,
      vi.fn() as NextFunction,
    );

    expect(firstResponse.cookie).toHaveBeenCalledOnce();
    expect(firstResponse.cookie).toHaveBeenCalledWith(
      'cartSessionId',
      expect.any(String),
      expect.objectContaining({ httpOnly: true, path: '/api/cart' }),
    );
    const sessionId = firstResponse.cookie.mock.calls[0][1] as string;

    await cartController.getCart(
      createRequest({ cartSessionId: sessionId }),
      createResponse(),
      vi.fn() as NextFunction,
    );

    expect(mocks.getCart).toHaveBeenNthCalledWith(
      1,
      null,
      sessionId,
      expect.objectContaining({ role: 'GUEST' }),
    );
    expect(mocks.getCart).toHaveBeenNthCalledWith(
      2,
      null,
      sessionId,
      expect.objectContaining({ role: 'GUEST' }),
    );
  });

  it('routes guest add, quantity change and removal through the persistent cart session', async () => {
    const sessionId = '00000000-0000-4000-8000-000000000001';
    const productId = 'clh00000000000000000000000';
    const itemId = 'clh00000000000000000000001';
    const response = createResponse();
    const next = vi.fn() as NextFunction;

    await cartController.addToCart(
      createRequest({ cartSessionId: sessionId }, { productId, quantity: 2 }),
      response,
      next,
    );
    await cartController.updateCartItem(
      createRequest({ cartSessionId: sessionId }, { quantity: 3 }, { itemId }),
      response,
      next,
    );
    await cartController.removeCartItem(
      createRequest({ cartSessionId: sessionId }, {}, { itemId }),
      response,
      next,
    );

    expect(next).not.toHaveBeenCalled();
    expect(mocks.addToCart).toHaveBeenCalledWith(
      { productId, quantity: 2 },
      null,
      sessionId,
      expect.objectContaining({ role: 'GUEST' }),
    );
    expect(mocks.updateCartItem).toHaveBeenCalledWith(
      itemId,
      { quantity: 3 },
      null,
      sessionId,
      expect.objectContaining({ role: 'GUEST' }),
    );
    expect(mocks.removeCartItem).toHaveBeenCalledWith(
      itemId,
      null,
      sessionId,
      expect.objectContaining({ role: 'GUEST' }),
    );
  });
});
