import { Role } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    supportTicket: {
      findMany: vi.fn(),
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

import { UsersService } from './users.service';

describe('UsersService assignment access', () => {
  const service = new UsersService();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 403 and does not load private profile details for an unassigned client', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'client-1', role: Role.CLIENT });
    mocks.prisma.supportTicket.findMany.mockResolvedValue([]);

    await expect(
      service.findById('client-1', { id: 'commercial-1', role: Role.COMMERCIAL })
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });

    expect(mocks.prisma.user.findUnique).toHaveBeenCalledTimes(1);
    expect(mocks.prisma.supportTicket.findMany).toHaveBeenCalledWith({
      where: { assigneeId: 'commercial-1' },
      select: { userId: true },
      distinct: ['userId'],
    });
  });

  it('allows a counselor to read an explicitly assigned client profile', async () => {
    const now = new Date();
    mocks.prisma.user.findUnique
      .mockResolvedValueOnce({ id: 'client-1', role: Role.CLIENT })
      .mockResolvedValueOnce({
        id: 'client-1',
        email: 'client@example.com',
        firstName: 'Client',
        lastName: 'One',
        phone: null,
        avatar: null,
        role: Role.CLIENT,
        status: 'ACTIVE',
        emailVerified: true,
        phoneVerified: false,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
        addresses: [],
        orders: [],
        savTickets: [],
        statusHistory: [],
        roleHistory: [],
        _count: { orders: 0, addresses: 0, savTickets: 0 },
      });
    mocks.prisma.supportTicket.findMany.mockResolvedValue([{ userId: 'client-1' }]);

    await expect(
      service.findById('client-1', { id: 'counselor-1', role: Role.CONSEILLER })
    ).resolves.toMatchObject({ id: 'client-1', email: 'client@example.com' });
  });
});
