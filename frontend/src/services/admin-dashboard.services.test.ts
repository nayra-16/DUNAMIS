import { ordersService } from '@/services/orders.service';
import { stockService } from '@/services/stock.service';
import { userService } from '@/services/user.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
}));

vi.mock('@/api/axios', () => ({ default: apiMock }));

describe('admin dashboard services', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads live order metrics and updates a selected order status', async () => {
    const stats = {
      total: 3,
      pending: 1,
      confirmed: 0,
      preparing: 1,
      shipped: 0,
      delivered: 1,
      cancelled: 0,
      totalRevenue: 12000,
    };
    const order = { id: 'order-1', reference: 'CMD-1', status: 'CONFIRMED' };
    apiMock.get.mockResolvedValueOnce({ data: { success: true, data: stats } });
    apiMock.patch.mockResolvedValueOnce({ data: { success: true, data: order } });

    await expect(ordersService.getAdminStats()).resolves.toEqual(stats);
    await expect(ordersService.updateStatus('order-1', 'CONFIRMED', 'Vérifiée')).resolves.toEqual(
      order
    );

    expect(apiMock.get).toHaveBeenCalledWith('/orders/stats');
    expect(apiMock.patch).toHaveBeenCalledWith('/orders/order-1/status', {
      status: 'CONFIRMED',
      notes: 'Vérifiée',
    });
  });

  it('loads stock metrics and clients from the existing back-office APIs', async () => {
    const summary = { totalAvailable: 4, lowStockCount: 1 };
    const alerts = [{ inventory: { id: 'inventory-1', productId: 'product-1' } }];
    const clients = {
      data: [{ id: 'client-1', role: 'CLIENT' }],
      meta: { page: 1, limit: 1, total: 1, totalPages: 1 },
    };
    apiMock.get.mockResolvedValueOnce({ data: summary });
    apiMock.get.mockResolvedValueOnce({ data: alerts });
    apiMock.get.mockResolvedValueOnce({ data: { success: true, data: clients } });

    await expect(stockService.getSummary()).resolves.toEqual(summary);
    await expect(stockService.getLowStockAlerts()).resolves.toEqual(alerts);
    await expect(userService.listUsers({ role: 'CLIENT', limit: 1 })).resolves.toEqual(clients);

    expect(apiMock.get).toHaveBeenNthCalledWith(1, '/stock/inventories/summary');
    expect(apiMock.get).toHaveBeenNthCalledWith(2, '/stock/inventories/alerts');
    expect(apiMock.get).toHaveBeenNthCalledWith(3, '/users', {
      params: { page: 1, limit: 1, role: 'CLIENT' },
    });
  });
});
