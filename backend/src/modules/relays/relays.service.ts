import { PrismaClient, Prisma, RelayPoint, RelayStatus, Package, PackageStatus, Handover, HandoverStatus, Order, OrderStatus, DeliveryType, User, Role } from '@prisma/client';
import {
  RelayPointOutput,
  RelayPointListOutput,
  RelayQueryParams,
  PaginatedRelayResponse,
  CreateRelayPointInput,
  UpdateRelayPointInput,
  RelayPackageOutput,
  ReceivePackageInput,
  PickupPackageInput,
  HandoverOutput,
  RelayHistoryOutput,
  RelaySearchParams,
  NearbyRelayOutput,
  RelayStatsOutput,
} from './relays.types';
import { RelayEventType, createRelayCreatedEvent, createRelayUpdatedEvent, createRelayActivatedEvent, createRelayDeactivatedEvent, createRelayDeletedEvent, createPackageReceivedAtRelayEvent, createPackagePickedUpFromRelayEvent, createPackageReturnedToRelayEvent, createCapacityWarningEvent, createCapacityCriticalEvent } from './relays.events';

const prisma = new PrismaClient();

/**
 * Emit relay event (in a real app, this would go to a message queue)
 */
function emitRelayEvent(event: any): void {
  console.log(`[RELAY EVENT] ${event.type}:`, JSON.stringify(event, null, 2));
}

/**
 * Calculate available capacity
 */
function calculateAvailableCapacity(relay: RelayPoint): number {
  return Math.max(0, relay.capacity - relay.currentLoad);
}

/**
 * Format relay point for API output
 */
function formatRelayPoint(relay: RelayPoint & { agents?: Array<{ user: Pick<User, 'id' | 'firstName' | 'lastName' | 'phone' | 'email'> }>; _count?: { packages: number; handovers: number } }): RelayPointOutput {
  const availableCapacity = calculateAvailableCapacity(relay);
  const agent = relay.agents?.[0];

  return {
    id: relay.id,
    name: relay.name,
    code: relay.code,
    address: relay.address,
    commune: relay.commune,
    city: relay.city,
    latitude: relay.latitude ? Number(relay.latitude) : null,
    longitude: relay.longitude ? Number(relay.longitude) : null,
    phone: relay.phone,
    email: relay.email,
    openingHours: relay.openingHours as Record<string, unknown>,
    capacity: relay.capacity,
    currentLoad: relay.currentLoad,
    availableCapacity,
    managerName: relay.managerName,
    managerPhone: relay.managerPhone,
    status: relay.status,
    isActive: relay.isActive,
    createdAt: relay.createdAt,
    updatedAt: relay.updatedAt,
    agent: agent?.user ? {
      id: agent.user.id,
      firstName: agent.user.firstName,
      lastName: agent.user.lastName,
      phone: agent.user.phone,
      email: agent.user.email,
    } : null,
    packagesCount: relay._count?.packages,
    handoversCount: relay._count?.handovers,
  };
}

/**
 * Format relay point for list output (lighter)
 */
function formatRelayPointList(relay: RelayPoint & { _count?: { packages: number } }): RelayPointListOutput {
  const availableCapacity = calculateAvailableCapacity(relay);

  return {
    id: relay.id,
    name: relay.name,
    code: relay.code,
    address: relay.address,
    commune: relay.commune,
    city: relay.city,
    latitude: relay.latitude ? Number(relay.latitude) : null,
    longitude: relay.longitude ? Number(relay.longitude) : null,
    phone: relay.phone,
    email: relay.email,
    capacity: relay.capacity,
    currentLoad: relay.currentLoad,
    availableCapacity,
    status: relay.status,
    isActive: relay.isActive,
    createdAt: relay.createdAt,
    updatedAt: relay.updatedAt,
    packagesCount: relay._count?.packages,
  };
}

/**
 * Format package for relay API output
 */
async function formatRelayPackage(pkg: any): Promise<RelayPackageOutput> {
  return {
    id: pkg.id,
    trackingNumber: pkg.trackingNumber,
    orderId: pkg.orderId,
    orderReference: pkg.order?.reference || '',
    status: pkg.status,
    weight: pkg.weight ? Number(pkg.weight) : null,
    dimensions: pkg.dimensions as Record<string, unknown> | null,
    pickupCode: pkg.pickupCode,
    pickupCodeExpiresAt: pkg.pickupCodeExpiresAt,
    receivedAt: pkg.receivedAt,
    readyAt: pkg.readyAt,
    pickedUpAt: pkg.pickedUpAt,
    deliveredAt: pkg.deliveredAt,
    returnedAt: pkg.returnedAt,
    returnReason: pkg.returnReason,
    createdAt: pkg.createdAt,
    updatedAt: pkg.updatedAt,
    order: pkg.order ? {
      id: pkg.order.id,
      reference: pkg.order.reference,
      userId: pkg.order.userId,
      userName: `${pkg.order.user?.firstName || ''} ${pkg.order.user?.lastName || ''}`.trim(),
      userPhone: pkg.order.user?.phone || null,
      deliveryType: pkg.order.deliveryType,
      status: pkg.order.status,
    } : null,
    events: pkg.events?.map((e: any) => ({
      id: e.id,
      status: e.status,
      location: e.location,
      notes: e.notes,
      createdAt: e.createdAt,
    })) || [],
  };
}

/**
 * Format handover for API output
 */
function formatHandover(handover: any): HandoverOutput {
  return {
    id: handover.id,
    packageId: handover.packageId,
    trackingNumber: handover.package?.trackingNumber || '',
    fromRelayId: handover.fromRelayId,
    fromRelayName: handover.fromRelay?.name || null,
    toRelayId: handover.toRelayId,
    toRelayName: handover.toRelay?.name || null,
    toAgentId: handover.toAgentId,
    toAgentName: handover.toAgent ? `${handover.toAgent.firstName} ${handover.toAgent.lastName}`.trim() : null,
    status: handover.status,
    handedOverAt: handover.handedOverAt,
    receivedAt: handover.receivedAt,
    notes: handover.notes,
    createdAt: handover.createdAt,
  };
}

/**
 * Get relay point by ID
 */
export async function getRelayPointById(id: string): Promise<RelayPointOutput | null> {
  const relay = await prisma.relayPoint.findUnique({
    where: { id },
    include: {
      agents: {
        where: { isActive: true },
        take: 1,
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, phone: true, email: true },
          },
        },
      },
      _count: {
        select: { packages: true, handovers: true },
      },
    },
  });

  if (!relay) {
    return null;
  }

  return formatRelayPoint(relay);
}

/**
 * Get relay point by code
 */
export async function getRelayPointByCode(code: string): Promise<RelayPointOutput | null> {
  const relay = await prisma.relayPoint.findUnique({
    where: { code },
    include: {
      agents: {
        where: { isActive: true },
        take: 1,
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, phone: true, email: true },
          },
        },
      },
      _count: {
        select: { packages: true, handovers: true },
      },
    },
  });

  if (!relay) {
    return null;
  }

  return formatRelayPoint(relay);
}

/**
 * List relay points with pagination and filters
 */
export async function listRelayPoints(params: RelayQueryParams): Promise<PaginatedRelayResponse> {
  const {
    page = 1,
    limit = 20,
    search,
    status,
    isActive,
    city,
    commune,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = params;

  const where: Prisma.RelayPointWhereInput = {
    ...(search ? {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { address: { contains: search, mode: 'insensitive' } },
        { commune: { contains: search, mode: 'insensitive' } },
        { city: { contains: search, mode: 'insensitive' } },
      ],
    } : {}),
    ...(status ? { status } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
    ...(city ? { city: { equals: city, mode: 'insensitive' } } : {}),
    ...(commune ? { commune: { equals: commune, mode: 'insensitive' } } : {}),
  };

  const [relays, total] = await Promise.all([
    prisma.relayPoint.findMany({
      where,
      include: {
        _count: {
          select: { packages: true },
        },
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.relayPoint.count({ where }),
  ]);

  const formattedRelays = relays.map(formatRelayPointList);

  return {
    data: formattedRelays,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Create a new relay point
 */
export async function createRelayPoint(input: CreateRelayPointInput, userId: string): Promise<RelayPointOutput> {
  // Check if code already exists
  const existingCode = await prisma.relayPoint.findUnique({
    where: { code: input.code },
  });

  if (existingCode) {
    throw new Error('Un point relais avec ce code existe déjà');
  }

  const createData: Prisma.RelayPointCreateInput = {
      name: input.name,
      code: input.code.toUpperCase(),
      address: input.address,
      commune: input.commune,
      city: input.city,
      phone: input.phone,
      email: input.email,
      openingHours: (input.openingHours || {}) as Prisma.InputJsonValue,
      capacity: input.capacity || 100,
      currentLoad: 0,
      managerName: input.managerName,
      managerPhone: input.managerPhone,
      status: RelayStatus.PENDING_SETUP,
      isActive: false,
      latitude: undefined as any,
      longitude: undefined as any,
    };

    if (input.latitude !== undefined && input.latitude !== null) {
      createData.latitude = new Prisma.Decimal(input.latitude.toFixed(8)) as any;
    }
    if (input.longitude !== undefined && input.longitude !== null) {
      createData.longitude = new Prisma.Decimal(input.longitude.toFixed(8)) as any;
    }

    const relay = await prisma.relayPoint.create({
      data: createData,
    include: {
      agents: {
        where: { isActive: true },
        take: 1,
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, phone: true, email: true },
          },
        },
      },
      _count: {
        select: { packages: true, handovers: true },
      },
    },
  });

  // Emit event
  const event = createRelayCreatedEvent({
    relayId: relay.id,
    relayCode: relay.code,
    relayName: relay.name,
    address: relay.address,
    commune: relay.commune,
    city: relay.city,
    capacity: relay.capacity,
    managerName: relay.managerName || undefined,
  });
  emitRelayEvent(event);

  return formatRelayPoint(relay);
}

/**
 * Update a relay point
 */
export async function updateRelayPoint(id: string, input: UpdateRelayPointInput, userId: string): Promise<RelayPointOutput | null> {
  const existingRelay = await prisma.relayPoint.findUnique({
    where: { id },
  });

  if (!existingRelay) {
    return null;
  }

  // Track changes for event
  const changes: Record<string, { old: unknown; new: unknown }> = {};
  const updateData: Prisma.RelayPointUpdateInput = {};

  // Handle special fields that need Decimal conversion
  const decimalFields = ['latitude', 'longitude'];
  const jsonFields = ['openingHours'];

  Object.entries(input).forEach(([key, value]) => {
    if (value !== undefined && value !== (existingRelay as any)[key]) {
      changes[key] = { old: (existingRelay as any)[key], new: value };
      if (decimalFields.includes(key)) {
        (updateData as any)[key] = value !== null ? new Prisma.Decimal((value as number).toFixed(8)) : null;
      } else if (jsonFields.includes(key)) {
        (updateData as any)[key] = value as Prisma.InputJsonValue;
      } else {
        (updateData as any)[key] = value;
      }
    }
  });

  if (Object.keys(updateData).length === 0) {
    // No changes, return existing
    return getRelayPointById(id);
  }

  const relay = await prisma.relayPoint.update({
    where: { id },
    data: updateData,
    include: {
      agents: {
        where: { isActive: true },
        take: 1,
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, phone: true, email: true },
          },
        },
      },
      _count: {
        select: { packages: true, handovers: true },
      },
    },
  });

  // Emit event
  const event = createRelayUpdatedEvent({
    relayId: relay.id,
    relayCode: relay.code,
    relayName: relay.name,
    changes,
  });
  emitRelayEvent(event);

  // Check for activation/deactivation
  if (changes.status) {
    if (changes.status.new === RelayStatus.ACTIVE && changes.status.old !== RelayStatus.ACTIVE) {
      const activatedEvent = createRelayActivatedEvent({
        relayId: relay.id,
        relayCode: relay.code,
        relayName: relay.name,
        previousStatus: changes.status.old as string,
      });
      emitRelayEvent(activatedEvent);
    } else if (changes.status.old === RelayStatus.ACTIVE && changes.status.new !== RelayStatus.ACTIVE) {
      const deactivatedEvent = createRelayDeactivatedEvent({
        relayId: relay.id,
        relayCode: relay.code,
        relayName: relay.name,
        previousStatus: changes.status.old as string,
      });
      emitRelayEvent(deactivatedEvent);
    }
  }

  // Check capacity warnings
  if (changes.currentLoad !== undefined || changes.capacity !== undefined) {
    const currentLoad = relay.currentLoad;
    const capacity = relay.capacity;
    const loadPercentage = capacity > 0 ? (currentLoad / capacity) * 100 : 0;

    if (loadPercentage >= 90 && loadPercentage < 100) {
      const warningEvent = createCapacityWarningEvent({
        relayId: relay.id,
        relayCode: relay.code,
        relayName: relay.name,
        currentLoad,
        capacity,
        loadPercentage,
      });
      emitRelayEvent(warningEvent);
    } else if (loadPercentage >= 100) {
      const criticalEvent = createCapacityCriticalEvent({
        relayId: relay.id,
        relayCode: relay.code,
        relayName: relay.name,
        currentLoad,
        capacity,
        loadPercentage,
      });
      emitRelayEvent(criticalEvent);
    }
  }

  return formatRelayPoint(relay);
}

/**
 * Delete or archive a relay point
 */
export async function deleteRelayPoint(id: string, userId: string, force: boolean = false): Promise<{ success: boolean; message: string }> {
  const relay = await prisma.relayPoint.findUnique({
    where: { id },
    include: {
      _count: {
        select: { packages: true, handovers: true, orders: true },
      },
    },
  });

  if (!relay) {
    throw new Error('Point relais non trouvé');
  }

  // Check if relay has active packages
  const activePackages = await prisma.package.count({
    where: {
      relayPointId: id,
      status: {
        in: [PackageStatus.RECEIVED, PackageStatus.REGISTERED, PackageStatus.STORED, PackageStatus.TRANSFERRED, PackageStatus.AT_RELAY, PackageStatus.READY_FOR_PICKUP, PackageStatus.OUT_FOR_DELIVERY],
      },
    },
  });

  if (activePackages > 0 && !force) {
    throw new Error(`Impossible de supprimer: ${activePackages} colis actif(s) présent(s) au point relais. Utilisez force=true pour forcer la suppression.`);
  }

  // Check if relay has pending handovers
  const pendingHandovers = await prisma.handover.count({
    where: {
      OR: [
        { fromRelayId: id, status: { in: [HandoverStatus.PENDING, HandoverStatus.IN_TRANSIT] } },
        { toRelayId: id, status: { in: [HandoverStatus.PENDING, HandoverStatus.IN_TRANSIT] } },
      ],
    },
  });

  if (pendingHandovers > 0 && !force) {
    throw new Error(`Impossible de supprimer: ${pendingHandovers} transfert(s) en cours. Utilisez force=true pour forcer la suppression.`);
  }

  // If force, update packages to remove relayPointId
  if (force && activePackages > 0) {
    await prisma.package.updateMany({
      where: { relayPointId: id },
      data: { relayPointId: null },
    });
  }

  // Delete the relay point
  await prisma.relayPoint.delete({
    where: { id },
  });

  // Emit event
  const event = createRelayDeletedEvent({
    relayId: relay.id,
    relayCode: relay.code,
    relayName: relay.name,
    reason: force ? 'Force deleted with active packages/handovers' : 'Normal deletion',
  });
  emitRelayEvent(event);

  return {
    success: true,
    message: 'Point relais supprimé avec succès',
  };
}

/**
 * Activate a relay point
 */
export async function activateRelayPoint(id: string, userId: string): Promise<RelayPointOutput | null> {
  const relay = await prisma.relayPoint.findUnique({
    where: { id },
  });

  if (!relay) {
    return null;
  }

  if (relay.status === RelayStatus.ACTIVE && relay.isActive) {
    return getRelayPointById(id);
  }

  const updatedRelay = await prisma.relayPoint.update({
    where: { id },
    data: {
      status: RelayStatus.ACTIVE,
      isActive: true,
    },
    include: {
      agents: {
        where: { isActive: true },
        take: 1,
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, phone: true, email: true },
          },
        },
      },
      _count: {
        select: { packages: true, handovers: true },
      },
    },
  });

  // Emit event
  const event = createRelayActivatedEvent({
    relayId: updatedRelay.id,
    relayCode: updatedRelay.code,
    relayName: updatedRelay.name,
    previousStatus: relay.status,
  });
  emitRelayEvent(event);

  return formatRelayPoint(updatedRelay);
}

/**
 * Deactivate a relay point
 */
export async function deactivateRelayPoint(id: string, userId: string): Promise<RelayPointOutput | null> {
  const relay = await prisma.relayPoint.findUnique({
    where: { id },
  });

  if (!relay) {
    return null;
  }

  if (relay.status === RelayStatus.INACTIVE && !relay.isActive) {
    return getRelayPointById(id);
  }

  const updatedRelay = await prisma.relayPoint.update({
    where: { id },
    data: {
      status: RelayStatus.INACTIVE,
      isActive: false,
    },
    include: {
      agents: {
        where: { isActive: true },
        take: 1,
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, phone: true, email: true },
          },
        },
      },
      _count: {
        select: { packages: true, handovers: true },
      },
    },
  });

  // Emit event
  const event = createRelayDeactivatedEvent({
    relayId: updatedRelay.id,
    relayCode: updatedRelay.code,
    relayName: updatedRelay.name,
    previousStatus: relay.status,
  });
  emitRelayEvent(event);

  return formatRelayPoint(updatedRelay);
}

/**
 * Get packages at a relay point
 */
export async function getRelayPackages(
  relayId: string,
  params: { page: number; limit: number; status?: string }
): Promise<{ data: RelayPackageOutput[]; meta: { total: number; page: number; limit: number; totalPages: number } }> {
  const { page = 1, limit = 20, status } = params;

  const relay = await prisma.relayPoint.findUnique({
    where: { id: relayId },
  });

  if (!relay) {
    throw new Error('Point relais non trouvé');
  }

  const where: Prisma.PackageWhereInput = {
    relayPointId: relayId,
    ...(status ? { status: status as PackageStatus } : {}),
  };

  const [packages, total] = await Promise.all([
    prisma.package.findMany({
      where,
      include: {
        order: {
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, phone: true },
            },
          },
        },
        events: {
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.package.count({ where }),
  ]);

  const formattedPackages = await Promise.all(packages.map(formatRelayPackage));

  return {
    data: formattedPackages,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Receive a package at relay point
 */
export async function receivePackageAtRelay(
  relayId: string,
  packageId: string,
  input: ReceivePackageInput,
  userId: string
): Promise<RelayPackageOutput> {
  const relay = await prisma.relayPoint.findUnique({
    where: { id: relayId },
  });

  if (!relay) {
    throw new Error('Point relais non trouvé');
  }

  if (!relay.isActive || relay.status !== RelayStatus.ACTIVE) {
    throw new Error('Ce point relais n\'est pas actif');
  }

  // Check capacity
  if (relay.currentLoad >= relay.capacity) {
    throw new Error('Ce point relais a atteint sa capacité maximale');
  }

  const pkg = await prisma.package.findUnique({
    where: { id: packageId },
    include: { order: true },
  });

  if (!pkg) {
    throw new Error('Colis non trouvé');
  }

  if (pkg.relayPointId && pkg.relayPointId !== relayId) {
    throw new Error('Ce colis est déjà assigné à un autre point relais');
  }

  // Verify package can be received (should be in transit or similar status)
  const validReceiveStatuses: PackageStatus[] = [PackageStatus.TRANSFERRED, PackageStatus.AT_RELAY, PackageStatus.RECEIVED, PackageStatus.REGISTERED, PackageStatus.OUT_FOR_DELIVERY];
  if (!validReceiveStatuses.includes(pkg.status)) {
    throw new Error(`Impossible de réceptionner: statut du colis invalide (${pkg.status})`);
  }

  const previousStatus = pkg.status;

  const updatedPackage = await prisma.$transaction(async (tx) => {
    // Update package
    const updated = await tx.package.update({
      where: { id: packageId },
      data: {
        relayPointId: relayId,
        status: PackageStatus.AT_RELAY,
        receivedAt: new Date(),
      },
      include: {
        order: {
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, phone: true },
            },
          },
        },
        events: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    // Create tracking event
    await tx.packageEvent.create({
      data: {
        packageId,
        status: PackageStatus.AT_RELAY,
        location: `${relay.name} - ${relay.address}, ${relay.commune}`,
        notes: input.notes || `Colis réceptionné au point relais ${relay.name}`,
        createdBy: userId,
      },
    });

    // Update relay current load
    await tx.relayPoint.update({
      where: { id: relayId },
      data: {
        currentLoad: { increment: 1 },
      },
    });

    // Update order status if needed
    if (updated.order && updated.order.status === OrderStatus.SHIPPED) {
      await tx.order.update({
        where: { id: updated.orderId },
        data: {
          status: OrderStatus.AT_RELAY,
        },
      });
    }

    return updated;
  });

  // Emit event
  const event = createPackageReceivedAtRelayEvent({
    relayId: relay.id,
    relayCode: relay.code,
    relayName: relay.name,
    packageId: updatedPackage.id,
    trackingNumber: updatedPackage.trackingNumber,
    orderId: updatedPackage.orderId,
    orderReference: updatedPackage.order?.reference || '',
    packageStatus: PackageStatus.AT_RELAY,
    notes: input.notes,
  });
  emitRelayEvent(event);

  return formatRelayPackage(updatedPackage);
}

/**
 * Pickup a package from relay point
 */
export async function pickupPackageFromRelay(
  relayId: string,
  packageId: string,
  input: PickupPackageInput,
  userId: string
): Promise<RelayPackageOutput> {
  const relay = await prisma.relayPoint.findUnique({
    where: { id: relayId },
  });

  if (!relay) {
    throw new Error('Point relais non trouvé');
  }

  const pkg = await prisma.package.findUnique({
    where: { id: packageId },
    include: { order: true },
  });

  if (!pkg) {
    throw new Error('Colis non trouvé');
  }

  if (pkg.relayPointId !== relayId) {
    throw new Error('Ce colis n\'est pas au point relais spécifié');
  }

  // Verify pickup code
  if (pkg.pickupCode !== input.pickupCode) {
    throw new Error('Code de retrait invalide');
  }

  // Check if pickup code expired
  if (pkg.pickupCodeExpiresAt && new Date() > pkg.pickupCodeExpiresAt) {
    throw new Error('Code de retrait expiré');
  }

  // Verify package can be picked up
  const validPickupStatuses: PackageStatus[] = [PackageStatus.AT_RELAY, PackageStatus.READY_FOR_PICKUP, PackageStatus.OUT_FOR_DELIVERY];
  if (!validPickupStatuses.includes(pkg.status)) {
    throw new Error(`Impossible de retirer: statut du colis invalide (${pkg.status})`);
  }

  const updatedPackage = await prisma.$transaction(async (tx) => {
    // Update package
    const updated = await tx.package.update({
      where: { id: packageId },
      data: {
        status: PackageStatus.DELIVERED,
        pickedUpAt: new Date(),
        deliveredAt: new Date(),
      },
      include: {
        order: {
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, phone: true },
            },
          },
        },
        events: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    // Create tracking event
    await tx.packageEvent.create({
      data: {
        packageId,
        status: PackageStatus.DELIVERED,
        location: `${relay.name} - ${relay.address}, ${relay.commune}`,
        notes: input.notes || `Colis retiré par le client au point relais ${relay.name}`,
        createdBy: userId,
      },
    });

    // Update relay current load
    await tx.relayPoint.update({
      where: { id: relayId },
      data: {
        currentLoad: { decrement: 1 },
      },
    });

    // Update order status
    await tx.order.update({
      where: { id: updated.orderId },
      data: {
        status: OrderStatus.DELIVERED,
        deliveredAt: new Date(),
      },
    });

    return updated;
  });

  // Emit event
  const event = createPackagePickedUpFromRelayEvent({
    relayId: relay.id,
    relayCode: relay.code,
    relayName: relay.name,
    packageId: updatedPackage.id,
    trackingNumber: updatedPackage.trackingNumber,
    orderId: updatedPackage.orderId,
    orderReference: updatedPackage.order?.reference || '',
    pickedUpBy: {
      id: userId,
      firstName: '', // Will be filled by caller if needed
      lastName: '',
    },
    notes: input.notes,
  });
  emitRelayEvent(event);

  return formatRelayPackage(updatedPackage);
}

/**
 * Return a package to relay (mark as returned to sender)
 */
export async function returnPackageToRelay(
  relayId: string,
  packageId: string,
  input: { reason?: string },
  userId: string
): Promise<RelayPackageOutput> {
  const relay = await prisma.relayPoint.findUnique({
    where: { id: relayId },
  });

  if (!relay) {
    throw new Error('Point relais non trouvé');
  }

  const pkg = await prisma.package.findUnique({
    where: { id: packageId },
    include: { order: true },
  });

  if (!pkg) {
    throw new Error('Colis non trouvé');
  }

  if (pkg.relayPointId !== relayId) {
    throw new Error('Ce colis n\'est pas au point relais spécifié');
  }

  const updatedPackage = await prisma.$transaction(async (tx) => {
    // Update package
    const updated = await tx.package.update({
      where: { id: packageId },
      data: {
        status: PackageStatus.RETURNED_TO_SENDER,
        returnedAt: new Date(),
        returnReason: input.reason,
      },
      include: {
        order: {
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, phone: true },
            },
          },
        },
        events: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    // Create tracking event
    await tx.packageEvent.create({
      data: {
        packageId,
        status: PackageStatus.RETURNED_TO_SENDER,
        location: `${relay.name} - ${relay.address}, ${relay.commune}`,
        notes: input.reason || `Colis retourné à l'expéditeur depuis le point relais ${relay.name}`,
        createdBy: userId,
      },
    });

    // Update relay current load
    await tx.relayPoint.update({
      where: { id: relayId },
      data: {
        currentLoad: { decrement: 1 },
      },
    });

    // Update order status
    await tx.order.update({
      where: { id: updated.orderId },
      data: {
        status: OrderStatus.RETURNED,
      },
    });

    return updated;
  });

  // Emit event
  const event = createPackageReturnedToRelayEvent({
    relayId: relay.id,
    relayCode: relay.code,
    relayName: relay.name,
    packageId: updatedPackage.id,
    trackingNumber: updatedPackage.trackingNumber,
    orderId: updatedPackage.orderId,
    orderReference: updatedPackage.order?.reference || '',
    returnReason: input.reason,
  });
  emitRelayEvent(event);

  return formatRelayPackage(updatedPackage);
}

/**
 * Get relay history
 */
export async function getRelayHistory(
  relayId: string,
  params: { page: number; limit: number; type?: string; dateFrom?: string; dateTo?: string }
): Promise<{ data: RelayHistoryOutput[]; meta: { total: number; page: number; limit: number; totalPages: number } }> {
  const { page = 1, limit = 20, type, dateFrom, dateTo } = params;

  // Build where clause for PackageEvent (package events at this relay)
  const packageEventWhere: Prisma.PackageEventWhereInput = {
    package: { relayPointId: relayId },
    ...(type ? { status: type as PackageStatus } : {}),
    ...(dateFrom || dateTo ? {
      createdAt: {
        ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
        ...(dateTo ? { lte: new Date(dateTo) } : {}),
      },
    } : {}),
  };

  // Build where clause for Handover
  const handoverWhere: Prisma.HandoverWhereInput = {
    OR: [
      { fromRelayId: relayId },
      { toRelayId: relayId },
    ],
    ...(type ? { status: type as HandoverStatus } : {}),
    ...(dateFrom || dateTo ? {
      createdAt: {
        ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
        ...(dateTo ? { lte: new Date(dateTo) } : {}),
      },
    } : {}),
  };

  // Get package events
  const [packageEvents, handovers] = await Promise.all([
    prisma.packageEvent.findMany({
      where: packageEventWhere,
      include: {
        package: {
          select: { id: true, trackingNumber: true, orderId: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit * 2, // Get more to merge and paginate
    }),
    prisma.handover.findMany({
      where: handoverWhere,
      include: {
        package: {
          select: { id: true, trackingNumber: true },
        },
        fromRelay: { select: { id: true, name: true } },
        toRelay: { select: { id: true, name: true } },
        toAgent: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit * 2,
    }),
  ]);

  // Transform package events to history format
  const packageHistory: RelayHistoryOutput[] = packageEvents.map(event => ({
    id: event.id,
    type: mapPackageStatusToHistoryType(event.status),
    packageId: event.packageId,
    trackingNumber: event.package.trackingNumber,
    description: `Statut du colis mis à jour: ${event.status}${event.location ? ` (${event.location})` : ''}${event.notes ? ` - ${event.notes}` : ''}`,
    performedBy: null, // Would need to join with User
    metadata: {
      status: event.status,
      location: event.location,
      latitude: event.latitude ? Number(event.latitude) : null,
      longitude: event.longitude ? Number(event.longitude) : null,
      notes: event.notes,
    },
    createdAt: event.createdAt,
  }));

  // Transform handovers to history format
  const handoverHistory: RelayHistoryOutput[] = handovers.map(handover => {
    const toAgentName = handover.toAgent ? `${handover.toAgent.firstName} ${handover.toAgent.lastName}` : 'agent';
    return {
      id: handover.id,
      type: handover.fromRelayId === relayId ? 'HANDOVER_SENT' : 'HANDOVER_RECEIVED',
      packageId: handover.packageId,
      trackingNumber: handover.package.trackingNumber,
      description: handover.fromRelayId === relayId
        ? `Transfert envoyé vers ${handover.toRelay?.name || toAgentName}`
        : `Transfert reçu de ${handover.fromRelay?.name || 'point relais'}`,
      performedBy: handover.toAgent ? {
        id: handover.toAgent.id,
        firstName: handover.toAgent.firstName,
        lastName: handover.toAgent.lastName,
      } : null,
      metadata: {
        fromRelayId: handover.fromRelayId,
        fromRelayName: handover.fromRelay?.name,
        toRelayId: handover.toRelayId,
        toRelayName: handover.toRelay?.name,
        toAgentId: handover.toAgentId,
        status: handover.status,
        notes: handover.notes,
      },
      createdAt: handover.createdAt,
    };
  });

  // Merge and sort
  const allHistory = [...packageHistory, ...handoverHistory]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice((page - 1) * limit, page * limit);

  const total = packageEvents.length + handovers.length;

  return {
    data: allHistory,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Map PackageStatus to history event type
 */
function mapPackageStatusToHistoryType(status: PackageStatus): RelayHistoryOutput['type'] {
  switch (status) {
    case PackageStatus.AT_RELAY:
      return 'PACKAGE_RECEIVED';
    case PackageStatus.DELIVERED:
      return 'PACKAGE_PICKED_UP';
    case PackageStatus.RETURNED_TO_SENDER:
      return 'PACKAGE_RETURNED';
    default:
      return 'STATUS_CHANGED';
  }
}

/**
 * Search nearby relay points
 */
export async function searchNearbyRelays(params: RelaySearchParams): Promise<NearbyRelayOutput[]> {
  const { city, commune, address, name, hasCapacity, isActive, latitude, longitude, radiusKm = 10, limit = 20 } = params;

  // Build where clause
  const where: Prisma.RelayPointWhereInput = {
    isActive: isActive ?? true,
    status: RelayStatus.ACTIVE,
    ...(city ? { city: { equals: city, mode: 'insensitive' } } : {}),
    ...(commune ? { commune: { equals: commune, mode: 'insensitive' } } : {}),
    ...(address ? { address: { contains: address, mode: 'insensitive' } } : {}),
    ...(name ? { name: { contains: name, mode: 'insensitive' } } : {}),
    ...(hasCapacity ? { currentLoad: { lt: prisma.relayPoint.fields.capacity } } : {}),
  };

  const relays = await prisma.relayPoint.findMany({
    where,
    take: limit,
    orderBy: { currentLoad: 'asc' }, // Prefer less loaded relays
  });

  // If GPS coordinates provided, calculate distances and sort
  let results = relays.map(relay => {
    let distanceKm: number | null = null;
    if (latitude !== undefined && longitude !== undefined && relay.latitude && relay.longitude) {
      distanceKm = calculateDistance(
        latitude,
        longitude,
        Number(relay.latitude),
        Number(relay.longitude)
      );
    }
    return {
      id: relay.id,
      name: relay.name,
      code: relay.code,
      address: relay.address,
      commune: relay.commune,
      city: relay.city,
      latitude: relay.latitude ? Number(relay.latitude) : null,
      longitude: relay.longitude ? Number(relay.longitude) : null,
      phone: relay.phone,
      openingHours: relay.openingHours as Record<string, unknown>,
      capacity: relay.capacity,
      currentLoad: relay.currentLoad,
      availableCapacity: calculateAvailableCapacity(relay),
      distanceKm,
    };
  });

  // Filter by radius if GPS provided
  if (latitude !== undefined && longitude !== undefined) {
    results = results.filter(r => r.distanceKm === null || r.distanceKm! <= radiusKm);
    results.sort((a, b) => {
      if (a.distanceKm === null) return 1;
      if (b.distanceKm === null) return -1;
      return a.distanceKm - b.distanceKm;
    });
  }

  return results.slice(0, limit);
}

/**
 * Calculate distance between two GPS coordinates (Haversine formula)
 */
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}

/**
 * Get relay statistics for dashboard
 */
export async function getRelayStats(): Promise<RelayStatsOutput> {
  const [relays, totalCapacity, totalCurrentLoad] = await Promise.all([
    prisma.relayPoint.findMany({
      select: {
        status: true,
        isActive: true,
        capacity: true,
        currentLoad: true,
      },
    }),
    prisma.relayPoint.aggregate({
      _sum: { capacity: true },
    }),
    prisma.relayPoint.aggregate({
      _sum: { currentLoad: true },
    }),
  ]);

  const stats: RelayStatsOutput = {
    totalRelays: relays.length,
    activeRelays: relays.filter(r => r.status === RelayStatus.ACTIVE && r.isActive).length,
    inactiveRelays: relays.filter(r => r.status === RelayStatus.INACTIVE || !r.isActive).length,
    fullRelays: relays.filter(r => r.status === RelayStatus.FULL).length,
    maintenanceRelays: relays.filter(r => r.status === RelayStatus.MAINTENANCE).length,
    totalCapacity: totalCapacity._sum.capacity || 0,
    totalCurrentLoad: totalCurrentLoad._sum.currentLoad || 0,
    totalAvailableCapacity: 0,
    averageLoadPercentage: 0,
  };

  stats.totalAvailableCapacity = stats.totalCapacity - stats.totalCurrentLoad;
  stats.averageLoadPercentage = stats.totalCapacity > 0
    ? Math.round((stats.totalCurrentLoad / stats.totalCapacity) * 100)
    : 0;

  return stats;
}

/**
 * Get relay point by user ID (for relay agent)
 */
export async function getRelayPointByUserId(userId: string): Promise<RelayPointOutput | null> {
  const agent = await prisma.relayAgent.findUnique({
    where: { userId },
    include: {
      relayPoint: {
        include: {
          agents: {
            where: { isActive: true },
            take: 1,
            include: {
              user: {
                select: { id: true, firstName: true, lastName: true, phone: true, email: true },
              },
            },
          },
          _count: {
            select: { packages: true, handovers: true },
          },
        },
      },
    },
  });

  if (!agent || !agent.relayPoint) {
    return null;
  }

  return formatRelayPoint(agent.relayPoint);
}

/**
 * Check if user is agent of a specific relay
 */
export async function checkUserIsRelayAgent(userId: string, relayId: string): Promise<boolean> {
  const agent = await prisma.relayAgent.findFirst({
    where: {
      userId,
      relayPointId: relayId,
      isActive: true,
    },
  });
  return !!agent;
}

/**
 * Assign agent to relay point
 */
export async function assignAgentToRelay(relayId: string, userId: string, assignedBy: string): Promise<{ success: boolean }> {
  // Check if user exists and has RELAY_AGENT role
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Error('Utilisateur non trouvé');
  }

  if (user.role !== Role.RELAY_AGENT) {
    throw new Error('L\'utilisateur doit avoir le rôle RELAY_AGENT');
  }

  // Check if relay exists
  const relay = await prisma.relayPoint.findUnique({
    where: { id: relayId },
  });

  if (!relay) {
    throw new Error('Point relais non trouvé');
  }

  // Check if user is already assigned to another relay
  const existingAgent = await prisma.relayAgent.findUnique({
    where: { userId },
  });

  if (existingAgent) {
    throw new Error('Cet utilisateur est déjà assigné à un autre point relais');
  }

  await prisma.relayAgent.create({
    data: {
      userId,
      relayPointId: relayId,
      isActive: true,
    },
  });

  return { success: true };
}

/**
 * Remove agent from relay point
 */
export async function removeAgentFromRelay(relayId: string, userId: string): Promise<{ success: boolean }> {
  await prisma.relayAgent.deleteMany({
    where: {
      userId,
      relayPointId: relayId,
    },
  });

  return { success: true };
}