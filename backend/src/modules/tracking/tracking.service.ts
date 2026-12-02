import { PrismaClient, Prisma, PackageStatus, DeliveryStatus, OrderStatus, DeliveryType } from '@prisma/client';
import {
  TrackingEventOutput,
  PackageTrackingOutput,
  ShipmentTrackingOutput,
  TrackingQueryParams,
  PaginatedTrackingResponse,
  CreateTrackingEventInput,
  UpdateTrackingStatusInput,
  PACKAGE_STATUS_TO_STEP,
  ORDER_STATUS_TO_STEP,
  TRACKING_STEPS_HOME_DELIVERY,
  TRACKING_STEPS_RELAY_PICKUP,
  TrackingStatusStep,
} from './tracking.types';
import { TrackingEventType, createTrackingEventCreatedEvent, createPackageStatusUpdatedEvent, createPackageDeliveredEvent, createDeliveryFailedEvent } from './tracking.events';

const prisma = new PrismaClient();

/**
 * Emit tracking event (in a real app, this would go to a message queue)
 */
function emitTrackingEvent(event: any): void {
  console.log(`[TRACKING EVENT] ${event.type}:`, JSON.stringify(event, null, 2));
}

/**
 * Get tracking steps based on delivery type
 */
function getTrackingSteps(deliveryType: DeliveryType): TrackingStatusStep[] {
  return deliveryType === DeliveryType.RELAY_PICKUP
    ? TRACKING_STEPS_RELAY_PICKUP
    : TRACKING_STEPS_HOME_DELIVERY;
}

/**
 * Get current step index based on package status
 */
function getCurrentStepIndex(status: PackageStatus, deliveryType: DeliveryType): number {
  const stepKey = PACKAGE_STATUS_TO_STEP[status] || 'ORDER_CONFIRMED';
  const steps = getTrackingSteps(deliveryType);
  const step = steps.find(s => s.key === stepKey);
  return step ? step.order - 1 : 0;
}

/**
 * Fetch user info for event creators
 */
async function fetchEventUsers(events: any[]): Promise<Map<string, { id: string; firstName: string; lastName: string }>> {
  const userIds = [...new Set(events.map(e => e.createdBy).filter(Boolean))];
  if (userIds.length === 0) return new Map();

  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, firstName: true, lastName: true },
  });

  const userMap = new Map();
  users.forEach(u => userMap.set(u.id, u));
  return userMap;
}

/**
 * Format tracking events for API output
 */
async function formatTrackingEvents(events: any[]): Promise<TrackingEventOutput[]> {
  const userMap = await fetchEventUsers(events);

  return events.map(event => ({
    id: event.id,
    packageId: event.packageId,
    status: event.status,
    location: event.location,
    latitude: event.latitude ? Number(event.latitude) : null,
    longitude: event.longitude ? Number(event.longitude) : null,
    notes: event.notes,
    createdBy: event.createdBy,
    createdAt: event.createdAt,
    createdByUser: event.createdBy ? (userMap.get(event.createdBy) || null) : null,
  }));
}

/**
 * Format package for tracking API output
 */
async function formatPackageTracking(pkg: any): Promise<PackageTrackingOutput> {
  const steps = getTrackingSteps(pkg.order?.deliveryType || DeliveryType.HOME_DELIVERY);
  const currentStepIndex = getCurrentStepIndex(pkg.status, pkg.order?.deliveryType || DeliveryType.HOME_DELIVERY);

  const events = await formatTrackingEvents(pkg.events || []);

  return {
    id: pkg.id,
    trackingNumber: pkg.trackingNumber,
    orderId: pkg.orderId,
    orderReference: pkg.order?.reference || '',
    status: pkg.status,
    deliveryType: pkg.order?.deliveryType || DeliveryType.HOME_DELIVERY,
    pickupCode: pkg.pickupCode,
    pickupCodeExpiresAt: pkg.pickupCodeExpiresAt,
    weight: pkg.weight ? Number(pkg.weight) : null,
    dimensions: pkg.dimensions as Record<string, unknown> | null,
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
      status: pkg.order.status,
      deliveryType: pkg.order.deliveryType,
      deliveryAddress: pkg.order.deliveryAddress ? {
        id: pkg.order.deliveryAddress.id,
        line1: pkg.order.deliveryAddress.line1,
        line2: pkg.order.deliveryAddress.line2,
        city: pkg.order.deliveryAddress.city,
        commune: pkg.order.deliveryAddress.commune,
        region: pkg.order.deliveryAddress.region,
        country: pkg.order.deliveryAddress.country,
      } : null,
      relayPoint: pkg.order.relayPoint ? {
        id: pkg.order.relayPoint.id,
        name: pkg.order.relayPoint.name,
        address: pkg.order.relayPoint.address,
        commune: pkg.order.relayPoint.commune,
        city: pkg.order.relayPoint.city,
      } : null,
    } : null,
    relayPoint: pkg.relayPoint ? {
      id: pkg.relayPoint.id,
      name: pkg.relayPoint.name,
      address: pkg.relayPoint.address,
      commune: pkg.relayPoint.commune,
      city: pkg.relayPoint.city,
      phone: pkg.relayPoint.phone,
    } : null,
    deliveryAgent: pkg.deliveryAgent ? {
      id: pkg.deliveryAgent.id,
      firstName: pkg.deliveryAgent.firstName,
      lastName: pkg.deliveryAgent.lastName,
      phone: pkg.deliveryAgent.phone,
    } : null,
    events,
    delivery: pkg.delivery ? {
      id: pkg.delivery.id,
      status: pkg.delivery.status,
      scheduledAt: pkg.delivery.scheduledAt,
      startedAt: pkg.delivery.startedAt,
      completedAt: pkg.delivery.completedAt,
      failedAt: pkg.delivery.failedAt,
      failureReason: pkg.delivery.failureReason,
      proofPhoto: pkg.delivery.proofPhoto,
      proofSignature: pkg.delivery.proofSignature,
    } : null,
    steps: steps.map(step => ({
      ...step,
      completed: step.order - 1 < currentStepIndex,
      current: step.order - 1 === currentStepIndex,
    })),
  };
}

/**
 * Format shipment for tracking API output
 */
function formatShipmentTracking(shipment: any): ShipmentTrackingOutput {
  return {
    id: shipment.id,
    orderId: shipment.orderId,
    trackingNumber: shipment.trackingNumber,
    carrier: shipment.carrier,
    status: shipment.status,
    shippedAt: shipment.shippedAt,
    deliveredAt: shipment.deliveredAt,
    createdAt: shipment.createdAt,
    updatedAt: shipment.updatedAt,
    order: shipment.order ? {
      id: shipment.order.id,
      reference: shipment.order.reference,
      status: shipment.order.status,
    } : null,
  };
}

/**
 * Get package tracking by order ID (for client)
 */
export async function getPackageTrackingByOrderId(
  orderId: string,
  userId: string,
  userRole: string
): Promise<PackageTrackingOutput | null> {
  const isAdmin = ['ADMIN', 'DIRECTION', 'CONSEILLER', 'COMMERCIAL', 'STOCK_MANAGER', 'LOGISTICS_MANAGER', 'ACCOUNTANT'].includes(userRole);

  // First get the order to verify access
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, userId: true, reference: true },
  });

  if (!order) {
    return null;
  }

  // Authorization: users can only see their own orders, admins see all
  if (!isAdmin && order.userId !== userId) {
    return null;
  }

  // Get the package for this order
  const pkg = await prisma.package.findFirst({
    where: { orderId },
    include: {
      events: {
        orderBy: { createdAt: 'asc' },
      },
      order: {
        include: {
          deliveryAddress: true,
          relayPoint: true,
        },
      },
      relayPoint: true,
      deliveryAgent: {
        select: { id: true, firstName: true, lastName: true, phone: true },
      },
      delivery: true,
    },
  });

  if (!pkg) {
    // No package created yet - return order-based tracking
    return getOrderBasedTracking(orderId, userId, userRole);
  }

  return formatPackageTracking(pkg);
}

/**
 * Get order-based tracking (when no package exists yet)
 */
async function getOrderBasedTracking(
  orderId: string,
  userId: string,
  userRole: string
): Promise<PackageTrackingOutput | null> {
  const isAdmin = ['ADMIN', 'DIRECTION', 'CONSEILLER', 'COMMERCIAL', 'STOCK_MANAGER', 'LOGISTICS_MANAGER', 'ACCOUNTANT'].includes(userRole);

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      statusHistory: {
        orderBy: { createdAt: 'asc' },
      },
      deliveryAddress: true,
      relayPoint: true,
    },
  });

  if (!order) {
    return null;
  }

  // Authorization check
  if (!isAdmin && order.userId !== userId) {
    return null;
  }

  const steps = getTrackingSteps(order.deliveryType);
  const currentStepKey = ORDER_STATUS_TO_STEP[order.status] || 'ORDER_CONFIRMED';
  const currentStep = steps.find(s => s.key === currentStepKey);
  const currentStepIndex = currentStep ? currentStep.order - 1 : 0;

  // Build events from order status history
  const events = order.statusHistory.map(h => ({
    id: h.id,
    packageId: '',
    status: mapOrderStatusToPackageStatus(h.status),
    location: null,
    latitude: null,
    longitude: null,
    notes: h.notes,
    createdBy: h.createdBy,
    createdAt: h.createdAt,
  }));

  const formattedEvents = await formatTrackingEvents(events);

  return {
    id: '',
    trackingNumber: '',
    orderId: order.id,
    orderReference: order.reference,
    status: mapOrderStatusToPackageStatus(order.status),
    deliveryType: order.deliveryType,
    pickupCode: null,
    pickupCodeExpiresAt: null,
    weight: null,
    dimensions: null,
    receivedAt: order.confirmedAt,
    readyAt: null,
    pickedUpAt: null,
    deliveredAt: order.deliveredAt,
    returnedAt: order.cancelledAt,
    returnReason: order.cancelReason,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    order: {
      id: order.id,
      reference: order.reference,
      status: order.status,
      deliveryType: order.deliveryType,
      deliveryAddress: order.deliveryAddress ? {
        id: order.deliveryAddress.id,
        line1: order.deliveryAddress.line1,
        line2: order.deliveryAddress.line2,
        city: order.deliveryAddress.city,
        commune: order.deliveryAddress.commune,
        region: order.deliveryAddress.region,
        country: order.deliveryAddress.country,
      } : null,
      relayPoint: order.relayPoint ? {
        id: order.relayPoint.id,
        name: order.relayPoint.name,
        address: order.relayPoint.address,
        commune: order.relayPoint.commune,
        city: order.relayPoint.city,
      } : null,
    },
    relayPoint: order.relayPoint ? {
      id: order.relayPoint.id,
      name: order.relayPoint.name,
      address: order.relayPoint.address,
      commune: order.relayPoint.commune,
      city: order.relayPoint.city,
      phone: order.relayPoint.phone,
    } : null,
    deliveryAgent: null,
    events: formattedEvents,
    delivery: null,
    steps: steps.map(step => ({
      ...step,
      completed: step.order - 1 < currentStepIndex,
      current: step.order - 1 === currentStepIndex,
    })),
  };
}

/**
 * Map OrderStatus to PackageStatus
 */
function mapOrderStatusToPackageStatus(orderStatus: OrderStatus): PackageStatus {
  const mapping: Record<OrderStatus, PackageStatus> = {
    [OrderStatus.PENDING]: PackageStatus.RECEIVED,
    [OrderStatus.CONFIRMED]: PackageStatus.REGISTERED,
    [OrderStatus.PAID]: PackageStatus.REGISTERED,
    [OrderStatus.PREPARING]: PackageStatus.STORED,
    [OrderStatus.SHIPPED]: PackageStatus.TRANSFERRED,
    [OrderStatus.IN_TRANSIT]: PackageStatus.TRANSFERRED,
    [OrderStatus.AT_RELAY]: PackageStatus.AT_RELAY,
    [OrderStatus.OUT_FOR_DELIVERY]: PackageStatus.OUT_FOR_DELIVERY,
    [OrderStatus.DELIVERED]: PackageStatus.DELIVERED,
    [OrderStatus.CANCELLED]: PackageStatus.RETURNED_TO_SENDER,
    [OrderStatus.REFUNDED]: PackageStatus.RETURNED_TO_SENDER,
    [OrderStatus.PARTIALLY_REFUNDED]: PackageStatus.RETURNED_TO_SENDER,
    [OrderStatus.FAILED_DELIVERY]: PackageStatus.FAILED_DELIVERY,
    [OrderStatus.RETURNED]: PackageStatus.RETURNED_TO_SENDER,
  };
  return mapping[orderStatus] || PackageStatus.RECEIVED;
}

/**
 * Get package tracking by package ID (for admin/staff)
 */
export async function getPackageTrackingByPackageId(
  packageId: string
): Promise<PackageTrackingOutput | null> {
  const pkg = await prisma.package.findUnique({
    where: { id: packageId },
    include: {
      events: {
        orderBy: { createdAt: 'asc' },
      },
      order: {
        include: {
          deliveryAddress: true,
          relayPoint: true,
        },
      },
      relayPoint: true,
      deliveryAgent: {
        select: { id: true, firstName: true, lastName: true, phone: true },
      },
      delivery: true,
    },
  });

  if (!pkg) {
    return null;
  }

  return formatPackageTracking(pkg);
}

/**
 * List packages with tracking (admin)
 */
export async function listPackagesWithTracking(
  params: TrackingQueryParams
): Promise<PaginatedTrackingResponse> {
  const {
    page = 1,
    limit = 20,
    status,
    orderId,
    dateFrom,
    dateTo,
    sortBy = 'updatedAt',
    sortOrder = 'desc',
  } = params;

  const where: Prisma.PackageWhereInput = {
    ...(status ? { status } : {}),
    ...(orderId ? { orderId } : {}),
    ...(dateFrom || dateTo
      ? {
          createdAt: {
            ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
            ...(dateTo ? { lte: new Date(dateTo) } : {}),
          },
        }
      : {}),
  };

  const [packages, total] = await Promise.all([
    prisma.package.findMany({
      where,
      include: {
        events: {
          orderBy: { createdAt: 'asc' },
        },
        order: {
          include: {
            deliveryAddress: true,
            relayPoint: true,
          },
        },
        relayPoint: true,
        deliveryAgent: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
        delivery: true,
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.package.count({ where }),
  ]);

  const formattedPackages = await Promise.all(packages.map(formatPackageTracking));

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
 * Create tracking event for a package
 */
export async function createTrackingEvent(
  packageId: string,
  input: CreateTrackingEventInput,
  userId: string
): Promise<TrackingEventOutput> {
  const pkg = await prisma.package.findUnique({
    where: { id: packageId },
    include: { order: true },
  });

  if (!pkg) {
    throw new Error('Colis non trouvé');
  }

  const previousStatus = pkg.status;

  // Check if this is a duplicate event (same status)
  const existingEvent = await prisma.packageEvent.findFirst({
    where: {
      packageId,
      status: input.status,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (existingEvent) {
    throw new Error(`Un événement avec le statut ${input.status} existe déjà pour ce colis`);
  }

  const event = await prisma.$transaction(async (tx) => {
    // Create the tracking event
    const newEvent = await tx.packageEvent.create({
      data: {
        packageId,
        status: input.status,
        location: input.location,
        latitude: input.latitude ? new Prisma.Decimal(input.latitude.toFixed(8)) : null,
        longitude: input.longitude ? new Prisma.Decimal(input.longitude.toFixed(8)) : null,
        notes: input.notes,
        createdBy: userId,
      },
    });

    // Update package status
    await tx.package.update({
      where: { id: packageId },
      data: {
        status: input.status,
        ...(input.status === PackageStatus.RECEIVED && { receivedAt: new Date() }),
        ...(input.status === PackageStatus.READY_FOR_PICKUP && { readyAt: new Date() }),
        ...(input.status === PackageStatus.DELIVERED && { deliveredAt: new Date() }),
        ...(input.status === PackageStatus.RETURNED_TO_SENDER && {
          returnedAt: new Date(),
          returnReason: input.notes,
        }),
      },
    });

    // If package is delivered, update order status
    if (input.status === PackageStatus.DELIVERED) {
      await tx.order.update({
        where: { id: pkg.orderId },
        data: {
          status: OrderStatus.DELIVERED,
          deliveredAt: new Date(),
        },
      });
    }

    // If delivery failed
    if (input.status === PackageStatus.FAILED_DELIVERY) {
      await tx.order.update({
        where: { id: pkg.orderId },
        data: {
          status: OrderStatus.FAILED_DELIVERY,
        },
      });
    }

    // If returned to sender
    if (input.status === PackageStatus.RETURNED_TO_SENDER) {
      await tx.order.update({
        where: { id: pkg.orderId },
        data: {
          status: OrderStatus.RETURNED,
        },
      });
    }

    return newEvent;
  });

  // Emit events
  const trackingEvent = createTrackingEventCreatedEvent({
    orderId: pkg.orderId,
    orderReference: pkg.order.reference,
    userId: pkg.order.userId,
    packageId: pkg.id,
    trackingNumber: pkg.trackingNumber,
    status: input.status,
    previousStatus,
    location: input.location,
    latitude: input.latitude,
    longitude: input.longitude,
    notes: input.notes,
  });
  emitTrackingEvent(trackingEvent);

  const statusEvent = createPackageStatusUpdatedEvent({
    orderId: pkg.orderId,
    orderReference: pkg.order.reference,
    userId: pkg.order.userId,
    packageId: pkg.id,
    trackingNumber: pkg.trackingNumber,
    status: input.status,
    previousStatus,
    location: input.location,
    latitude: input.latitude,
    longitude: input.longitude,
    notes: input.notes,
  });
  emitTrackingEvent(statusEvent);

  // Emit specific events
  if (input.status === PackageStatus.DELIVERED) {
    const deliveredEvent = createPackageDeliveredEvent({
      orderId: pkg.orderId,
      orderReference: pkg.order.reference,
      userId: pkg.order.userId,
      packageId: pkg.id,
      trackingNumber: pkg.trackingNumber,
      status: input.status,
      previousStatus,
      location: input.location,
      latitude: input.latitude,
      longitude: input.longitude,
      notes: input.notes,
      deliveryType: pkg.order.deliveryType,
    });
    emitTrackingEvent(deliveredEvent);
  }

  if (input.status === PackageStatus.FAILED_DELIVERY) {
    const failedEvent = createDeliveryFailedEvent({
      orderId: pkg.orderId,
      orderReference: pkg.order.reference,
      userId: pkg.order.userId,
      packageId: pkg.id,
      trackingNumber: pkg.trackingNumber,
      status: input.status,
      previousStatus,
      location: input.location,
      latitude: input.latitude,
      longitude: input.longitude,
      notes: input.notes,
      failureReason: input.notes || 'Raison non spécifiée',
      deliveryType: pkg.order.deliveryType,
    });
    emitTrackingEvent(failedEvent);
  }

  // Format and return the event
  const formatted = await formatTrackingEvents([event]);
  return formatted[0];
}

/**
 * Update tracking status from order ID (admin)
 * This finds or creates a package for the order
 */
export async function updateTrackingFromOrder(
  orderId: string,
  input: UpdateTrackingStatusInput,
  userId: string
): Promise<PackageTrackingOutput | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new Error('Commande non trouvée');
  }

  // Find or create package for this order
  let pkg = await prisma.package.findFirst({
    where: { orderId },
  });

  if (!pkg) {
    // Create a package for this order
    pkg = await prisma.package.create({
      data: {
        trackingNumber: generateTrackingNumber(),
        orderId,
        status: PackageStatus.RECEIVED,
        pickupCode: generatePickupCode(),
        pickupCodeExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      },
    });
  }

  // Create tracking event
  await createTrackingEvent(pkg.id, {
    status: input.status,
    location: input.location,
    latitude: input.latitude,
    longitude: input.longitude,
    notes: input.notes,
  }, userId);

  // Return updated tracking
  return getPackageTrackingByPackageId(pkg.id);
}

/**
 * Create shipment tracking for an order
 */
export async function createShipmentTracking(
  orderId: string,
  input: { trackingNumber: string; carrier: string; status?: string; shippedAt?: string | Date },
  userId: string
): Promise<ShipmentTrackingOutput> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new Error('Commande non trouvée');
  }

  // Check if shipment already exists
  const existingShipment = await prisma.shipment.findFirst({
    where: { orderId },
  });

  if (existingShipment) {
    throw new Error('Un suivi d\'expédition existe déjà pour cette commande');
  }

  const shippedAt = input.shippedAt ? new Date(input.shippedAt) : new Date();

  const shipment = await prisma.shipment.create({
    data: {
      orderId,
      trackingNumber: input.trackingNumber,
      carrier: input.carrier,
      status: input.status || 'SHIPPED',
      shippedAt,
    },
    include: {
      order: true,
    },
  });

  // Update order status to SHIPPED if not already
  if (order.status !== OrderStatus.SHIPPED && order.status !== OrderStatus.IN_TRANSIT) {
    await prisma.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.SHIPPED,
        shippedAt: new Date(),
      },
    });
  }

  // Create tracking event for the package if it exists
  const pkg = await prisma.package.findFirst({ where: { orderId } });
  if (pkg) {
    await createTrackingEvent(pkg.id, {
      status: PackageStatus.TRANSFERRED,
      notes: `Expédié via ${input.carrier} (${input.trackingNumber})`,
    }, userId);
  }

  return formatShipmentTracking(shipment);
}

/**
 * Update shipment tracking
 */
export async function updateShipmentTracking(
  orderId: string,
  input: { trackingNumber?: string; carrier?: string; status?: string; shippedAt?: string | Date; deliveredAt?: string | Date },
  userId: string
): Promise<ShipmentTrackingOutput | null> {
  const shipment = await prisma.shipment.findFirst({
    where: { orderId },
    include: { order: true },
  });

  if (!shipment) {
    return null;
  }

  const shippedAt = input.shippedAt ? new Date(input.shippedAt) : undefined;
  const deliveredAt = input.deliveredAt ? new Date(input.deliveredAt) : undefined;

  const updatedShipment = await prisma.shipment.update({
    where: { id: shipment.id },
    data: {
      ...(input.trackingNumber && { trackingNumber: input.trackingNumber }),
      ...(input.carrier && { carrier: input.carrier }),
      ...(input.status && { status: input.status }),
      ...(shippedAt && { shippedAt }),
      ...(deliveredAt && { deliveredAt }),
    },
    include: { order: true },
  });

  // If delivered, update order status
  if (deliveredAt) {
    await prisma.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.DELIVERED,
        deliveredAt,
      },
    });
  }

  return formatShipmentTracking(updatedShipment);
}

/**
 * Get shipment tracking by order ID
 */
export async function getShipmentTrackingByOrderId(
  orderId: string
): Promise<ShipmentTrackingOutput | null> {
  const shipment = await prisma.shipment.findFirst({
    where: { orderId },
    include: { order: true },
  });

  if (!shipment) {
    return null;
  }

  return formatShipmentTracking(shipment);
}

/**
 * Generate a unique tracking number
 */
function generateTrackingNumber(): string {
  const date = new Date();
  const year = date.getFullYear().toString().slice(-2);
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  const random = Math.random().toString(36).substring(2, 10).toUpperCase();
  return `TRK-${year}${month}${day}-${random}`;
}

/**
 * Generate a unique pickup code
 */
function generatePickupCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `DK-${code}`;
}

/**
 * Get tracking statistics (for admin dashboard)
 */
export async function getTrackingStats(): Promise<{
  totalPackages: number;
  inTransit: number;
  atRelay: number;
  readyForPickup: number;
  outForDelivery: number;
  delivered: number;
  failedDelivery: number;
  returned: number;
}> {
  const [packages] = await Promise.all([
    prisma.package.groupBy({
      by: ['status'],
      _count: { id: true },
    }),
  ]);

  const stats = {
    totalPackages: 0,
    inTransit: 0,
    atRelay: 0,
    readyForPickup: 0,
    outForDelivery: 0,
    delivered: 0,
    failedDelivery: 0,
    returned: 0,
  };

  stats.totalPackages = packages.reduce((sum, curr) => sum + curr._count.id, 0);
  stats.inTransit = (packages.find(p => p.status === PackageStatus.TRANSFERRED)?._count.id || 0) +
                    (packages.find(p => p.status === PackageStatus.STORED)?._count.id || 0);
  stats.atRelay = packages.find(p => p.status === PackageStatus.AT_RELAY)?._count.id || 0;
  stats.readyForPickup = packages.find(p => p.status === PackageStatus.READY_FOR_PICKUP)?._count.id || 0;
  stats.outForDelivery = packages.find(p => p.status === PackageStatus.OUT_FOR_DELIVERY)?._count.id || 0;
  stats.delivered = packages.find(p => p.status === PackageStatus.DELIVERED)?._count.id || 0;
  stats.failedDelivery = packages.find(p => p.status === PackageStatus.FAILED_DELIVERY)?._count.id || 0;
  stats.returned = (packages.find(p => p.status === PackageStatus.RETURNED_TO_SENDER)?._count.id || 0) +
                   (packages.find(p => p.status === PackageStatus.LOST)?._count.id || 0) +
                   (packages.find(p => p.status === PackageStatus.DAMAGED)?._count.id || 0);

  return stats;
}