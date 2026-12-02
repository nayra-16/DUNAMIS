import { categoriesService } from '@/services/categories.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('@/api/axios', () => ({ default: apiMock }));

describe('categoriesService admin actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads categories with admin filters and supports create and update', async () => {
    const page = { data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } };
    const category = { id: 'category-1', name: 'Électronique' };
    apiMock.get.mockResolvedValueOnce({ data: { success: true, data: page } });
    apiMock.post.mockResolvedValueOnce({ data: { success: true, data: { category } } });
    apiMock.put.mockResolvedValueOnce({ data: { success: true, data: { category } } });
    const input = { name: category.name, parentId: null };

    await expect(categoriesService.listAdmin({ page: 1, isActive: false })).resolves.toEqual(page);
    await expect(categoriesService.create(input)).resolves.toEqual(category);
    await expect(categoriesService.update('category-1', input)).resolves.toEqual(category);

    expect(apiMock.get).toHaveBeenCalledWith('/categories', {
      params: {
        page: 1,
        limit: 20,
        sortBy: 'sortOrder',
        sortOrder: 'asc',
        isActive: false,
      },
    });
    expect(apiMock.post).toHaveBeenCalledWith('/categories', input);
    expect(apiMock.put).toHaveBeenCalledWith('/categories/category-1', input);
  });

  it('activates, deactivates, and deletes through the category endpoints', async () => {
    const category = { id: 'category-1', name: 'Électronique' };
    apiMock.patch.mockResolvedValue({ data: { success: true, data: { category } } });
    apiMock.delete.mockResolvedValueOnce({ data: { success: true } });

    await expect(categoriesService.activate('category-1')).resolves.toEqual(category);
    await expect(categoriesService.deactivate('category-1')).resolves.toEqual(category);
    await categoriesService.delete('category-1');

    expect(apiMock.patch).toHaveBeenNthCalledWith(1, '/categories/category-1/activate');
    expect(apiMock.patch).toHaveBeenNthCalledWith(2, '/categories/category-1/deactivate');
    expect(apiMock.delete).toHaveBeenCalledWith('/categories/category-1');
  });
});
