import { userService } from '@/services/user.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('@/api/axios', () => ({ default: apiMock }));

describe('admin user service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the existing back-office user endpoints for management actions', async () => {
    const user = { id: 'user-1', firstName: 'Ada', lastName: 'Lovelace', role: 'CLIENT' };
    apiMock.get
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: { data: [user], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } },
        },
      })
      .mockResolvedValueOnce({ data: { success: true, data: { user } } });
    apiMock.post.mockResolvedValueOnce({ data: { success: true, data: { user } } });
    apiMock.put.mockResolvedValueOnce({ data: { success: true, data: { user } } });
    apiMock.patch
      .mockResolvedValueOnce({ data: { success: true, data: { user } } })
      .mockResolvedValueOnce({ data: { success: true, data: { user } } });
    apiMock.delete.mockResolvedValueOnce({ data: { success: true } });

    await userService.listUsers({ page: 1, search: 'Ada' });
    await userService.getAdminUser('user-1');
    await userService.createAdminUser({
      email: 'ada@example.test',
      password: 'StrongPass1!',
      firstName: 'Ada',
      lastName: 'Lovelace',
      role: 'DELIVERY_AGENT',
      status: 'ACTIVE',
    });
    await userService.updateAdminUser('user-1', { firstName: 'Ada' });
    await userService.updateAdminUserStatus('user-1', {
      status: 'SUSPENDED',
      reason: 'Compte à vérifier',
    });
    await userService.updateAdminUserRole('user-1', {
      role: 'DELIVERY_AGENT',
      reason: 'Affectation au service',
    });
    await userService.deleteAdminUser('user-1', 'Demande administrative');

    expect(apiMock.get).toHaveBeenNthCalledWith(1, '/users', {
      params: { page: 1, limit: 20, search: 'Ada' },
    });
    expect(apiMock.get).toHaveBeenNthCalledWith(2, '/users/user-1');
    expect(apiMock.post).toHaveBeenCalledWith(
      '/users',
      expect.objectContaining({ email: 'ada@example.test', role: 'DELIVERY_AGENT' })
    );
    expect(apiMock.put).toHaveBeenCalledWith('/users/user-1', { firstName: 'Ada' });
    expect(apiMock.patch).toHaveBeenNthCalledWith(1, '/users/user-1/status', {
      status: 'SUSPENDED',
      reason: 'Compte à vérifier',
    });
    expect(apiMock.patch).toHaveBeenNthCalledWith(2, '/users/user-1/role', {
      role: 'DELIVERY_AGENT',
      reason: 'Affectation au service',
    });
    expect(apiMock.delete).toHaveBeenCalledWith('/users/user-1', {
      data: { confirm: true, reason: 'Demande administrative' },
    });
  });
});
