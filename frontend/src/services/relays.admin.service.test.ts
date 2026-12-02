import { relaysAdminService } from '@/services/relays.admin.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('@/api/axios', () => ({ default: apiMock }));

describe('admin relay service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the existing relay API for listing, updates, activation, and deletion', async () => {
    const relay = { id: 'relay-1', code: 'AFR-1', name: 'Point test', isActive: true };
    apiMock.get
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: [relay],
          meta: { page: 2, limit: 20, total: 1, totalPages: 1 },
        },
      })
      .mockResolvedValueOnce({ data: { success: true, data: relay } });
    apiMock.patch.mockResolvedValueOnce({ data: { success: true, data: relay } });
    apiMock.post.mockResolvedValueOnce({ data: { success: true, data: relay } });
    apiMock.delete.mockResolvedValueOnce({ data: { success: true } });

    await expect(relaysAdminService.list({ page: 2, search: 'Point' })).resolves.toEqual({
      data: [relay],
      meta: { page: 2, limit: 20, total: 1, totalPages: 1 },
    });
    await relaysAdminService.update('relay-1', { name: 'Point modifié' });
    await relaysAdminService.setActive('relay-1', false);
    await relaysAdminService.delete('relay-1');

    expect(apiMock.get).toHaveBeenNthCalledWith(1, '/relays', {
      params: {
        page: 2,
        limit: 20,
        sortBy: 'name',
        sortOrder: 'asc',
        search: 'Point',
      },
    });
    expect(apiMock.patch).toHaveBeenCalledWith('/relays/relay-1', { name: 'Point modifié' });
    expect(apiMock.post).toHaveBeenCalledWith('/relays/relay-1/deactivate');
    expect(apiMock.delete).toHaveBeenCalledWith('/relays/relay-1');
  });
});
