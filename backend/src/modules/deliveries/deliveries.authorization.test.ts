import { Role } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  prisma: {
    delivery: {
      findUnique: vi.fn(),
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

import { getDeliveryById } from './deliveries.service';

const delivery = {
  id: 'delivery-1',
  packageId: 'package-1',
  agentId: 'delivery-agent-1',
  addressId: 'address-1',
  status: 'ASSIGNED',
  scheduledAt: new Date(),
  startedAt: null,
  completedAt: null,
  failedAt: null,
  failureReason: null,
  proofPhoto: null,
  proofSignature: null,
  gpsLatitude: null,
  gpsLongitude: null,
  notes: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  package: {
    trackingNumber: 'TRACK-1',
    orderId: 'order-1',
    order: { reference: 'ORDER-1' },
  },
  agent: { firstName: 'Delivery', lastName: 'Agent', phone: null },
  address: {
    id: 'address-1',
    line1: 'Test address',
    line2: null,
    city: 'Lome',
    commune: 'Commune',
    region: 'Region',
    country: 'TG',
    latitude: null,
    longitude: null,
  },
  attempts: [],
};

describe('delivery assignment access', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.delivery.findUnique.mockResolvedValue(delivery);
  });

  it('returns 403 to a peer role for a delivery assigned to someone else', async () => {
    await expect(
      getDeliveryById('delivery-1', { id: 'relay-agent-1', role: Role.RELAY_AGENT })
    ).rejects.toMatchObject({ statusCode: 403, code: 'DELIVERY_FORBIDDEN' });
  });

  it('returns 403 to a different delivery agent', async () => {
    await expect(
      getDeliveryById('delivery-1', { id: 'delivery-agent-2', role: Role.DELIVERY_AGENT })
    ).rejects.toMatchObject({ statusCode: 403, code: 'DELIVERY_FORBIDDEN' });
  });

  it('allows an administrator to inspect another agent’s delivery', async () => {
    await expect(
      getDeliveryById('delivery-1', { id: 'admin-1', role: Role.ADMIN })
    ).resolves.toMatchObject({ id: 'delivery-1', agentId: 'delivery-agent-1' });
  });
});
