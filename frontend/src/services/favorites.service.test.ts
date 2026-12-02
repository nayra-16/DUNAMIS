import { beforeEach, describe, expect, it, vi } from 'vitest';
import { favoritesService } from '@/services/favorites.service';

const apiMock = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('@/api/axios', () => ({ default: apiMock }));

describe('favoritesService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reads favorites from the backend response envelope', async () => {
    const favorites = [{ id: 'favorite-1', productId: 'product-1' }];
    apiMock.get.mockResolvedValueOnce({ data: { data: { favorites } } });

    await expect(favoritesService.list()).resolves.toEqual(favorites);
    expect(apiMock.get).toHaveBeenCalledWith('/favorites');
  });

  it('adds and removes a favorite using the product identifier', async () => {
    const favorite = { id: 'favorite-1', productId: 'product-1' };
    apiMock.post.mockResolvedValueOnce({ data: { data: { favorite } } });
    apiMock.delete.mockResolvedValueOnce({ data: { data: { productId: 'product-1' } } });

    await expect(favoritesService.add('product-1')).resolves.toEqual(favorite);
    await favoritesService.remove('product-1');

    expect(apiMock.post).toHaveBeenCalledWith('/favorites', { productId: 'product-1' });
    expect(apiMock.delete).toHaveBeenCalledWith('/favorites/product-1');
  });
});
