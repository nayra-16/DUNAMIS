import { productsService } from '@/services/products.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('@/api/axios', () => ({ default: apiMock }));

describe('productsService admin actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads the paginated admin catalogue and a complete product for editing', async () => {
    const page = { data: [], meta: { page: 2, limit: 20, total: 25, totalPages: 2 } };
    const product = { id: 'product-1', name: 'Radio' };
    apiMock.get.mockResolvedValueOnce({ data: { success: true, data: page } });
    apiMock.get.mockResolvedValueOnce({ data: { success: true, data: { product } } });

    await expect(
      productsService.listAdmin({ page: 2, search: 'radio', isActive: false })
    ).resolves.toEqual(page);
    await expect(productsService.getAdminById('product-1')).resolves.toEqual(product);

    expect(apiMock.get).toHaveBeenNthCalledWith(1, '/products', {
      params: {
        page: 2,
        limit: 20,
        sortBy: 'createdAt',
        sortOrder: 'desc',
        search: 'radio',
        isActive: false,
      },
    });
    expect(apiMock.get).toHaveBeenNthCalledWith(2, '/products/product-1');
  });

  it('creates, edits, changes product status, and confirms deletion using supported routes', async () => {
    const input = {
      reference: 'R-1',
      name: 'Radio',
      description: 'Radio portable',
      basePrice: 12000,
      categoryId: 'category-1',
      sku: 'R-1',
    };
    apiMock.post.mockResolvedValueOnce({
      data: { success: true, data: { product: { id: 'product-1' } } },
    });
    apiMock.put.mockResolvedValueOnce({
      data: { success: true, data: { product: { id: 'product-1' } } },
    });
    apiMock.patch.mockResolvedValueOnce({
      data: { success: true, data: { product: { id: 'product-1' } } },
    });
    apiMock.delete.mockResolvedValueOnce({ data: { success: true } });

    await productsService.create(input);
    await productsService.update('product-1', input);
    await productsService.updateStatus('product-1', 'ARCHIVED');
    await productsService.delete('product-1');

    expect(apiMock.post).toHaveBeenCalledWith('/products', input);
    expect(apiMock.put).toHaveBeenCalledWith('/products/product-1', input);
    expect(apiMock.patch).toHaveBeenCalledWith('/products/product-1/status', {
      status: 'ARCHIVED',
    });
    expect(apiMock.delete).toHaveBeenCalledWith('/products/product-1', {
      data: { confirm: true },
    });
  });
});
