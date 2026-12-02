import { OrderStatus, PaymentStatus, Role } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  prisma: {
    order: {
      findUnique: vi.fn(),
    },
    supportTicket: {
      findFirst: vi.fn(),
    },
  },
}));

vi.mock('@prisma/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@prisma/client')>();
  return {
    ...actual,
    PrismaClient: vi.fn(function PrismaClientMock() {
      return mocks.prisma;
    }),
  };
});

import {
  cancelOrder,
  getOrderById,
  isValidStatusTransition,
} from './orders.service';

const order = {
  id: 'order-1',
  reference: 'ORDER-1',
  userId: 'client-1',
  status: OrderStatus.PENDING,
  paymentStatus: PaymentStatus.PENDING,
  deliveryType: 'HOME_DELIVERY',
  deliveryAddressId: null,
  relayPointId: null,
  deliveryFee: 0,
  subtotal: 100,
  discount: 0,
  tax: 0,
  total: 100,
  notes: null,
  confirmedAt: null,
  shippedAt: null,
  deliveredAt: null,
  cancelledAt: null,
  cancelReason: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  items: [],
  statusHistory: [],
  deliveryAddress: null,
  relayPoint: null,
};

describe('order assignment access', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.order.findUnique.mockResolvedValue(order);
    mocks.prisma.supportTicket.findFirst.mockResolvedValue(null);
  });

  it('returns 403 when a counselor is not assigned to the order owner', async () => {
    await expect(
      getOrderById('order-1', 'counselor-1', Role.CONSEILLER)
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
    expect(mocks.prisma.supportTicket.findFirst).toHaveBeenCalledWith({
      where: { assigneeId: 'counselor-1', userId: 'client-1' },
      select: { id: true },
    });
  });

  it('allows a commercial assigned to the order owner', async () => {
    mocks.prisma.supportTicket.findFirst.mockResolvedValue({ id: 'ticket-1' });

    await expect(
      getOrderById('order-1', 'commercial-1', Role.COMMERCIAL)
    ).resolves.toMatchObject({ id: 'order-1', userId: 'client-1' });
  });

  it('returns 403 when a commercial cancels an unassigned client order', async () => {
    await expect(
      cancelOrder('order-1', 'commercial-1', Role.COMMERCIAL, 'Requested cancellation')
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
  });

  it('preserves administrator access to orders', async () => {
    await expect(
      getOrderById('order-1', 'admin-1', Role.ADMIN)
    ).resolves.toMatchObject({ id: 'order-1', userId: 'client-1' });
    expect(mocks.prisma.supportTicket.findFirst).not.toHaveBeenCalled();
  });

  it('rejects cancellation after payment in the status transition table', () => {
    expect(
      isValidStatusTransition(OrderStatus.PAID, OrderStatus.CANCELLED)
    ).toBe(false);
  });

  it('rejects cancellation for an already paid order', async () => {
    mocks.prisma.order.findUnique.mockResolvedValue({
      ...order,
      status: OrderStatus.PAID,
      paymentStatus: PaymentStatus.PAID,
    });

    await expect(
      cancelOrder(
        'order-1',
        'admin-1',
        Role.ADMIN,
        'Paiement déjà effectué'
      )
    ).rejects.toThrow(/paiement/i);
  });
});
