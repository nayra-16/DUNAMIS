import { PrismaClient, Prisma, Delivery, DeliveryStatus, DeliveryAttempt, AttemptStatus, Package, PackageStatus, Order, OrderStatus, DeliveryType, User, Address, RelayPoint, Role } from '@prisma/client';
import {
  DeliveryOutput,
  DeliveryListOutput,
  DeliveryQueryParams,
  PaginatedDeliveryResponse,
  CreateDeliveryInput,
  UpdateDeliveryInput,
  AssignAgentInput,
  UpdateDeliveryStatusInput,
  CreateAttemptInput,
  DeliveryAttemptOutput,
  ConfirmDeliveryInput,
  RescheduleDeliveryInput,
  DeliveryHistoryOutput,
  DeliveryStatsOutput,
} from './deliveries.types';
import { DeliveryEventType, createDeliveryCreatedEvent, createDeliveryUpdatedEvent, createDeliveryAssignedEvent, createDeliveryStatusChangedEvent, createDeliveryAttemptCreatedEvent, createDeliveryConfirmedEvent, createDeliveryFailedEvent, createDeliveryRescheduledEvent } from './deliveries.events';
import { isValidDeliveryTransition } from './delivery-transitions';
import { AppError } from '../../middlewares/error-handler';

const prisma = new PrismaClient();

/**
 * Emit delivery event (in a real app, this would go to a message queue)
 */
function emitDeliveryEvent(event: any): void {
  console.log(`[DELIVERY EVENT] ${event.type}:`, JSON.stringify(event, null, 2));
}

/**
 * Format delivery for API output
 */
async function formatDelivery(delivery: Delivery & {
  package: Package & { order: Order & { user: Pick<User, 'id' | 'firstName' | 'lastName' | 'phone'>; deliveryAddress: Address | null; relayPoint: RelayPoint | null } };
  agent: Pick<User, 'id' | 'firstName' | 'lastName' | 'phone'>;
  address: Address;
  attempts: DeliveryAttempt[];
}): Promise<DeliveryOutput> {
  return {
    id: delivery.id,
    packageId: delivery.packageId,
    packageTrackingNumber: delivery.package.trackingNumber,
    orderId: delivery.package.orderId,
    orderReference: delivery.package.order.reference,
    agentId: delivery.agentId,
    agentName: `${delivery.agent.firstName} ${delivery.agent.lastName}`.trim(),
    agentPhone: delivery.agent.phone,
    addressId: delivery.addressId,
    address: {
      id: delivery.address.id,
      line1: delivery.address.line1,
      line2: delivery.address.line2,
      city: delivery.address.city,
      commune: delivery.address.commune,
      region: delivery.address.region,
      country: delivery.address.country,
      latitude: delivery.address.latitude ? Number(delivery.address.latitude) : null,
      longitude: delivery.address.longitude ? Number(delivery.address.longitude) : null,
    },
    status: delivery.status,
    scheduledAt: delivery.scheduledAt,
    startedAt: delivery.startedAt,
    completedAt: delivery.completedAt,
    failedAt: delivery.failedAt,
    failureReason: delivery.failureReason,
    proofPhoto: delivery.proofPhoto,
    proofSignature: delivery.proofSignature,
    gpsLatitude: delivery.gpsLatitude ? Number(delivery.gpsLatitude) : null,
    gpsLongitude: delivery.gpsLongitude ? Number(delivery.gpsLongitude) : null,
    notes: delivery.notes,
    createdAt: delivery.createdAt,
    updatedAt: delivery.updatedAt,
    attempts: delivery.attempts.map(formatAttempt),
  };
}

function formatDeliveryList(delivery: Delivery & {
  package: Package & { order: Order & { deliveryAddress: Address | null } };
  agent: Pick<User, 'id' | 'firstName' | 'lastName'>;
  address: Address;
}): DeliveryListOutput {
  return {
    id: delivery.id,
    packageId: delivery.packageId,
    packageTrackingNumber: delivery.package.trackingNumber,
    orderId: delivery.package.orderId,
    orderReference: delivery.package.order.reference,
    agentId: delivery.agentId,
    agentName: `${delivery.agent.firstName} ${delivery.agent.lastName}`.trim(),
    address: {
      city: delivery.address.city,
      commune: delivery.address.commune,
      line1: delivery.address.line1,
    },
    status: delivery.status,
    scheduledAt: delivery.scheduledAt,
    createdAt: delivery.createdAt,
    updatedAt: delivery.updatedAt,
  };
}

function formatAttempt(attempt: DeliveryAttempt): DeliveryAttemptOutput {
  return {
    id: attempt.id,
    deliveryId: attempt.deliveryId,
    attemptedAt: attempt.attemptedAt,
    status: attempt.status,
    notes: attempt.notes,
    gpsLatitude: attempt.gpsLatitude ? Number(attempt.gpsLatitude) : null,
    gpsLongitude: attempt.gpsLongitude ? Number(attempt.gpsLongitude) : null,
  };
}

function assertDeliveryAgentAccess(userRole: string, userId: string, assignedAgentId: string): void {
  const deliveryManagerRoles: Role[] = [
    Role.ADMIN,
    Role.DIRECTION,
    Role.LOGISTICS_MANAGER,
    Role.STOCK_MANAGER,
    Role.TECH_LEAD,
  ];
  if (deliveryManagerRoles.includes(userRole as Role)) return;
  if (userRole === Role.DELIVERY_AGENT && userId === assignedAgentId) return;

  throw new AppError('Accès non autorisé à cette livraison', 403, 'DELIVERY_FORBIDDEN');
}

/**
 * Get delivery by ID
 */
export async function getDeliveryById(
  id: string,
  requester?: { id: string; role: string }
): Promise<DeliveryOutput | null> {
  const delivery = await prisma.delivery.findUnique({
    where: { id },
    include: {
      package: {
        include: {
          order: {
            include: {
              user: {
                select: { id: true, firstName: true, lastName: true, phone: true },
              },
              deliveryAddress: true,
              relayPoint: true,
            },
          },
        },
      },
      agent: {
        select: { id: true, firstName: true, lastName: true, phone: true },
      },
      address: true,
      attempts: {
        orderBy: { attemptedAt: 'desc' },
      },
    },
  });

  if (!delivery) {
    return null;
  }

  if (requester) {
    assertDeliveryAgentAccess(requester.role, requester.id, delivery.agentId);
  }

  return formatDelivery(delivery);
}

/**
 * List deliveries with pagination and filters
 */
export async function listDeliveries(params: DeliveryQueryParams): Promise<PaginatedDeliveryResponse> {
  const {
    page = 1,
    limit = 20,
    status,
    agentId,
    dateFrom,
    dateTo,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = params;

  const where: Prisma.DeliveryWhereInput = {
    ...(status ? { status } : {}),
    ...(agentId ? { agentId } : {}),
    ...(dateFrom || dateTo
      ? {
          createdAt: {
            ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
            ...(dateTo ? { lte: new Date(dateTo) } : {}),
          },
        }
      : {}),
  };

  const [deliveries, total] = await Promise.all([
    prisma.delivery.findMany({
      where,
      include: {
        package: {
          include: {
            order: {
              include: {
                deliveryAddress: true,
              },
            },
          },
        },
        agent: {
          select: { id: true, firstName: true, lastName: true },
        },
        address: true,
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.delivery.count({ where }),
  ]);

  const formattedDeliveries = deliveries.map(formatDeliveryList);

  return {
    data: formattedDeliveries,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Create a new delivery
 */
export async function createDelivery(input: CreateDeliveryInput, userId: string): Promise<DeliveryOutput> {
  // Check if package exists and doesn't already have a delivery
  const pkg = await prisma.package.findUnique({
    where: { id: input.packageId },
    include: {
      order: {
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, phone: true },
          },
          deliveryAddress: true,
          relayPoint: true,
        },
      },
      delivery: true,
    },
  });

  if (!pkg) {
    throw new Error('Colis non trouvé');
  }

  if (pkg.order.deliveryType !== DeliveryType.HOME_DELIVERY) {
    throw new Error('Les livraisons par livreur ne concernent que les commandes à domicile');
  }
  if (pkg.order.status !== OrderStatus.IN_TRANSIT) {
    throw new Error('La commande doit être en transit avant la création de la livraison');
  }
  if (pkg.status !== PackageStatus.TRANSFERRED) {
    throw new AppError(
      'Le colis doit être transféré vers la livraison avant son affectation',
      409,
      'PACKAGE_NOT_READY_FOR_DELIVERY'
    );
  }

  if (pkg.delivery) {
    throw new Error('Une livraison existe déjà pour ce colis');
  }

  // Check if agent exists and has DELIVERY_AGENT role
  const agent = await prisma.user.findUnique({
    where: { id: input.agentId },
  });

  if (!agent) {
    throw new Error('Livreur non trouvé');
  }

  if (agent.role !== Role.DELIVERY_AGENT) {
    throw new Error('L\'utilisateur doit avoir le rôle DELIVERY_AGENT');
  }

  // Check if address exists
  const address = await prisma.address.findUnique({
    where: { id: input.addressId },
  });

  if (!address) {
    throw new Error('Adresse non trouvée');
  }

  const delivery = await prisma.$transaction(async (tx) => {
    // Create delivery
    const newDelivery = await tx.delivery.create({
      data: {
        packageId: input.packageId,
        agentId: input.agentId,
        addressId: input.addressId,
        status: DeliveryStatus.ASSIGNED,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        notes: input.notes,
      },
      include: {
        package: {
          include: {
            order: {
              include: {
                user: {
                  select: { id: true, firstName: true, lastName: true, phone: true },
                },
                deliveryAddress: true,
                relayPoint: true,
              },
            },
          },
        },
        agent: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
        address: true,
        attempts: true,
      },
    });

    // Assign the courier without advancing tracking before the courier starts the route.
    await tx.package.update({
      where: { id: input.packageId },
      data: {
        deliveryAgentId: input.agentId,
      },
    });

    // Create package event
    await tx.packageEvent.create({
      data: {
        packageId: input.packageId,
        status: pkg.status,
        location: `${address.line1}, ${address.city}`,
        notes: 'Livraison créée et assignée à un livreur',
        createdBy: userId,
      },
    });

    return newDelivery;
  });

  // Emit event
  const event = createDeliveryCreatedEvent({
    deliveryId: delivery.id,
    packageId: delivery.packageId,
    trackingNumber: delivery.package.trackingNumber,
    orderId: delivery.package.orderId,
    orderReference: delivery.package.order.reference,
    agentId: delivery.agentId,
    agentName: `${delivery.agent.firstName} ${delivery.agent.lastName}`.trim(),
    address: {
      line1: delivery.address.line1,
      city: delivery.address.city,
      commune: delivery.address.commune,
    },
    scheduledAt: delivery.scheduledAt,
  });
  emitDeliveryEvent(event);

  return formatDelivery(delivery);
}

/**
 * Update delivery (admin)
 */
export async function updateDelivery(id: string, input: UpdateDeliveryInput, userId: string): Promise<DeliveryOutput | null> {
  const existingDelivery = await prisma.delivery.findUnique({
    where: { id },
    include: {
      package: true,
      agent: true,
      address: true,
    },
  });

  if (!existingDelivery) {
    return null;
  }

  const changes: Record<string, { old: unknown; new: unknown }> = {};
  const updateData: Prisma.DeliveryUpdateInput = {};

  Object.entries(input).forEach(([key, value]) => {
    if (value !== undefined && value !== (existingDelivery as any)[key]) {
      changes[key] = { old: (existingDelivery as any)[key], new: value };
      (updateData as any)[key] = key === 'scheduledAt' && value !== null
        ? new Date(value)
        : value;
    }
  });

  if (Object.keys(updateData).length === 0) {
    return getDeliveryById(id);
  }

  // If agentId is being changed, verify new agent
  if (input.agentId) {
    const agent = await prisma.user.findUnique({
      where: { id: input.agentId },
    });

    if (!agent) {
      throw new Error('Livreur non trouvé');
    }

    if (agent.role !== Role.DELIVERY_AGENT) {
      throw new Error('L\'utilisateur doit avoir le rôle DELIVERY_AGENT');
    }
  }

  // If addressId is being changed, verify address exists
  if (input.addressId) {
    const address = await prisma.address.findUnique({
      where: { id: input.addressId },
    });

    if (!address) {
      throw new Error('Adresse non trouvée');
    }
  }

  const delivery = await prisma.$transaction(async tx => {
    const updated = await tx.delivery.update({
      where: { id },
      data: updateData,
      include: {
        package: {
          include: {
            order: {
              include: {
                user: { select: { id: true, firstName: true, lastName: true, phone: true } },
                deliveryAddress: true,
                relayPoint: true,
              },
            },
          },
        },
        agent: { select: { id: true, firstName: true, lastName: true, phone: true } },
        address: true,
        attempts: { orderBy: { attemptedAt: 'desc' } },
      },
    });

    await tx.packageEvent.create({
      data: {
        packageId: updated.packageId,
        status: updated.package.status,
        location: `${updated.address.line1}, ${updated.address.city}`,
        notes: `Livraison modifiée: ${Object.keys(changes).join(', ')}`,
        createdBy: userId,
      },
    });

    return updated;
  });

  // Emit event
  const event = createDeliveryUpdatedEvent({
    deliveryId: delivery.id,
    packageId: delivery.packageId,
    trackingNumber: delivery.package.trackingNumber,
    orderId: delivery.package.orderId,
    orderReference: delivery.package.order.reference,
    agentId: delivery.agentId,
    changes,
  });
  emitDeliveryEvent(event);

  return formatDelivery(delivery);
}

/**
 * Assign agent to delivery
 */
export async function assignAgentToDelivery(id: string, input: AssignAgentInput, userId: string): Promise<DeliveryOutput | null> {
  const existingDelivery = await prisma.delivery.findUnique({
    where: { id },
    include: {
      package: true,
      agent: true,
      address: true,
    },
  });

  if (!existingDelivery) {
    return null;
  }

  // Verify new agent
  const agent = await prisma.user.findUnique({
    where: { id: input.agentId },
  });

  if (!agent) {
    throw new Error('Livreur non trouvé');
  }

  if (agent.role !== Role.DELIVERY_AGENT) {
    throw new Error('L\'utilisateur doit avoir le rôle DELIVERY_AGENT');
  }

  const previousAgentId = existingDelivery.agentId;
  const previousAgentName = `${existingDelivery.agent.firstName} ${existingDelivery.agent.lastName}`.trim();

  const delivery = await prisma.$transaction(async (tx) => {
    // Update delivery
    const updated = await tx.delivery.update({
      where: { id },
      data: {
        agentId: input.agentId,
      },
      include: {
        package: {
          include: {
            order: {
              include: {
                user: {
                  select: { id: true, firstName: true, lastName: true, phone: true },
                },
                deliveryAddress: true,
                relayPoint: true,
              },
            },
          },
        },
        agent: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
        address: true,
        attempts: {
          orderBy: { attemptedAt: 'desc' },
        },
      },
    });

    // Update package delivery agent
    await tx.package.update({
      where: { id: updated.packageId },
      data: {
        deliveryAgentId: input.agentId,
      },
    });

    // Create package event
    await tx.packageEvent.create({
      data: {
        packageId: updated.packageId,
        status: updated.package.status,
        location: `${updated.address.line1}, ${updated.address.city}`,
        notes: `Livraison réassignée à ${updated.agent.firstName} ${updated.agent.lastName}`,
        createdBy: userId,
      },
    });

    return updated;
  });

  // Emit event
  const event = createDeliveryAssignedEvent({
    deliveryId: delivery.id,
    packageId: delivery.packageId,
    trackingNumber: delivery.package.trackingNumber,
    orderId: delivery.package.orderId,
    orderReference: delivery.package.order.reference,
    agentId: delivery.agentId,
    previousAgentId,
    newAgentId: input.agentId,
    newAgentName: `${delivery.agent.firstName} ${delivery.agent.lastName}`.trim(),
  });
  emitDeliveryEvent(event);

  return formatDelivery(delivery);
}

/**
 * Update delivery status (agent/admin)
 */
export async function updateDeliveryStatus(
  id: string,
  input: UpdateDeliveryStatusInput,
  userId: string,
  userRole: string
): Promise<DeliveryOutput | null> {
  const existingDelivery = await prisma.delivery.findUnique({
    where: { id },
    include: {
      package: {
        include: {
          order: {
            include: {
              user: {
                select: { id: true, firstName: true, lastName: true, phone: true },
              },
              deliveryAddress: true,
              relayPoint: true,
            },
          },
        },
      },
      agent: {
        select: { id: true, firstName: true, lastName: true, phone: true },
      },
      address: true,
    },
  });

  if (!existingDelivery) {
    return null;
  }

  const newStatus = input.status;

  const updateData: Prisma.DeliveryUpdateInput = {
    status: newStatus,
    gpsLatitude: input.gpsLatitude !== undefined ? new Prisma.Decimal(input.gpsLatitude.toFixed(8)) : undefined,
    gpsLongitude: input.gpsLongitude !== undefined ? new Prisma.Decimal(input.gpsLongitude.toFixed(8)) : undefined,
    notes: input.notes,
    failureReason: input.failureReason,
    proofPhoto: input.proofPhoto,
    proofSignature: input.proofSignature,
  };

  // Set timestamps based on status
  switch (newStatus) {
    case DeliveryStatus.IN_PROGRESS:
      updateData.startedAt = new Date();
      break;
    case DeliveryStatus.DELIVERED:
      updateData.completedAt = new Date();
      break;
    case DeliveryStatus.FAILED:
      updateData.failedAt = new Date();
      break;
  }

  const { delivery, previousStatus } = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "deliveries" WHERE "id" = ${id} FOR UPDATE`;
    const current = await tx.delivery.findUnique({
      where: { id },
      include: {
        package: {
          include: {
            order: {
              include: {
                user: { select: { id: true, firstName: true, lastName: true, phone: true } },
                deliveryAddress: true,
                relayPoint: true,
              },
            },
          },
        },
        agent: { select: { id: true, firstName: true, lastName: true, phone: true } },
        address: true,
      },
    });
    if (!current) return { delivery: null, previousStatus: null };

    assertDeliveryAgentAccess(userRole, userId, current.agentId);
    const previousStatus = current.status;
    if (!isValidDeliveryTransition(previousStatus, newStatus)) {
      throw new AppError(
        `Transition de statut invalide: ${previousStatus} -> ${newStatus}`,
        400,
        'INVALID_DELIVERY_TRANSITION'
      );
    }

    // Update delivery
    const updated = await tx.delivery.update({
      where: { id },
      data: updateData,
      include: {
        package: {
          include: {
            order: {
              include: {
                user: {
                  select: { id: true, firstName: true, lastName: true, phone: true },
                },
                deliveryAddress: true,
                relayPoint: true,
              },
            },
          },
        },
        agent: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
        address: true,
        attempts: {
          orderBy: { attemptedAt: 'desc' },
        },
      },
    });

    // Update package status based on delivery status
    let packageStatus: PackageStatus | null = null;
    let orderStatus: OrderStatus | null = null;

    switch (newStatus) {
      case DeliveryStatus.IN_PROGRESS:
        packageStatus = PackageStatus.OUT_FOR_DELIVERY;
        orderStatus = OrderStatus.OUT_FOR_DELIVERY;
        break;
      case DeliveryStatus.DELIVERED:
        packageStatus = PackageStatus.DELIVERED;
        orderStatus = OrderStatus.DELIVERED;
        break;
      case DeliveryStatus.FAILED:
        packageStatus = PackageStatus.FAILED_DELIVERY;
        orderStatus = OrderStatus.FAILED_DELIVERY;
        break;
      case DeliveryStatus.RETURNED_TO_RELAY:
        packageStatus = PackageStatus.AT_RELAY;
        orderStatus = OrderStatus.AT_RELAY;
        break;
    }

    if (packageStatus) {
      await tx.package.update({
        where: { id: updated.packageId },
        data: {
          status: packageStatus,
          ...(newStatus === DeliveryStatus.DELIVERED && { deliveredAt: new Date() }),
          ...(newStatus === DeliveryStatus.FAILED && { returnReason: input.failureReason }),
          ...(newStatus === DeliveryStatus.RETURNED_TO_RELAY && { returnReason: input.failureReason }),
        },
      });

      // Create package event
      await tx.packageEvent.create({
        data: {
          packageId: updated.packageId,
          status: packageStatus,
          location: `${updated.address.line1}, ${updated.address.city}`,
          notes: input.notes || `Statut de livraison mis à jour: ${newStatus}`,
          createdBy: userId,
        },
      });
    }

    if (orderStatus) {
      const currentOrder = await tx.order.findUnique({
        where: { id: updated.package.orderId },
        select: { status: true },
      });
      if (!currentOrder) throw new Error('Commande associée introuvable');

      let currentOrderStatus = currentOrder.status;
      if (newStatus === DeliveryStatus.RETURNED_TO_RELAY &&
        currentOrderStatus === OrderStatus.OUT_FOR_DELIVERY) {
        await tx.order.update({
          where: { id: updated.package.orderId },
          data: { status: OrderStatus.FAILED_DELIVERY },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId: updated.package.orderId,
            status: OrderStatus.FAILED_DELIVERY,
            notes: input.failureReason || 'Livraison échouée avant retour au relais',
            createdBy: userId,
          },
        });
        currentOrderStatus = OrderStatus.FAILED_DELIVERY;
      } else if (
        (orderStatus === OrderStatus.OUT_FOR_DELIVERY && currentOrderStatus !== OrderStatus.IN_TRANSIT) ||
        (orderStatus === OrderStatus.DELIVERED && currentOrderStatus !== OrderStatus.OUT_FOR_DELIVERY) ||
        (orderStatus === OrderStatus.FAILED_DELIVERY &&
          currentOrderStatus !== OrderStatus.IN_TRANSIT &&
          currentOrderStatus !== OrderStatus.OUT_FOR_DELIVERY) ||
        (orderStatus === OrderStatus.AT_RELAY && currentOrderStatus !== OrderStatus.FAILED_DELIVERY)
      ) {
        throw new AppError(
          'La commande est dans un état incompatible avec cette transition de livraison',
          409,
          'ORDER_DELIVERY_STATUS_CONFLICT'
        );
      }

      await tx.order.update({
        where: { id: updated.package.orderId },
        data: {
          status: orderStatus,
          ...(orderStatus === OrderStatus.DELIVERED && { deliveredAt: new Date() }),
        },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: updated.package.orderId,
          status: orderStatus,
          notes: input.notes ?? input.failureReason ?? `Statut de livraison: ${newStatus}`,
          createdBy: userId,
        },
      });
    }

    return { delivery: updated, previousStatus };
  });

  if (!delivery || !previousStatus) return null;

  // Emit status changed event
  const statusEvent = createDeliveryStatusChangedEvent({
    deliveryId: delivery.id,
    packageId: delivery.packageId,
    trackingNumber: delivery.package.trackingNumber,
    orderId: delivery.package.orderId,
    orderReference: delivery.package.order.reference,
    agentId: delivery.agentId,
    previousStatus,
    newStatus,
    gpsLatitude: input.gpsLatitude,
    gpsLongitude: input.gpsLongitude,
    notes: input.notes,
  });
  emitDeliveryEvent(statusEvent);

  // Emit specific events
  if (newStatus === DeliveryStatus.DELIVERED) {
    const confirmedEvent = createDeliveryConfirmedEvent({
      deliveryId: delivery.id,
      packageId: delivery.packageId,
      trackingNumber: delivery.package.trackingNumber,
      orderId: delivery.package.orderId,
      orderReference: delivery.package.order.reference,
      agentId: delivery.agentId,
      proofPhoto: input.proofPhoto,
      proofSignature: input.proofSignature,
      gpsLatitude: input.gpsLatitude,
      gpsLongitude: input.gpsLongitude,
      notes: input.notes,
    });
    emitDeliveryEvent(confirmedEvent);
  }

  if (newStatus === DeliveryStatus.FAILED) {
    const failedEvent = createDeliveryFailedEvent({
      deliveryId: delivery.id,
      packageId: delivery.packageId,
      trackingNumber: delivery.package.trackingNumber,
      orderId: delivery.package.orderId,
      orderReference: delivery.package.order.reference,
      agentId: delivery.agentId,
      failureReason: input.failureReason || 'Raison non spécifiée',
      gpsLatitude: input.gpsLatitude,
      gpsLongitude: input.gpsLongitude,
      notes: input.notes,
    });
    emitDeliveryEvent(failedEvent);
  }

  return formatDelivery(delivery);
}

/**
 * Create delivery attempt
 */
export async function createDeliveryAttempt(
  id: string,
  input: CreateAttemptInput,
  userId: string,
  userRole: string
): Promise<DeliveryAttemptOutput> {
  const { attempt, delivery } = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "deliveries" WHERE "id" = ${id} FOR UPDATE`;
    const delivery = await tx.delivery.findUnique({
      where: { id },
      include: {
        package: { include: { order: true } },
        address: true,
      },
    });
    if (!delivery) throw new AppError('Livraison non trouvée', 404, 'DELIVERY_NOT_FOUND');
    assertDeliveryAgentAccess(userRole, userId, delivery.agentId);

    const successful = input.status === AttemptStatus.SUCCESS;
    const newStatus = successful ? DeliveryStatus.DELIVERED : DeliveryStatus.FAILED;
    if (!isValidDeliveryTransition(delivery.status, newStatus)) {
      throw new AppError(
        `Transition de statut invalide: ${delivery.status} -> ${newStatus}`,
        400,
        'INVALID_DELIVERY_TRANSITION'
      );
    }

    const orderStatus = delivery.package.order.status;
    if (successful && orderStatus !== OrderStatus.OUT_FOR_DELIVERY) {
      throw new AppError(
        'La commande doit être en cours de livraison avant confirmation',
        409,
        'ORDER_DELIVERY_STATUS_CONFLICT'
      );
    }
    if (
      !successful &&
      orderStatus !== OrderStatus.IN_TRANSIT &&
      orderStatus !== OrderStatus.OUT_FOR_DELIVERY
    ) {
      throw new AppError(
        'La commande est dans un état incompatible avec une tentative de livraison',
        409,
        'ORDER_DELIVERY_STATUS_CONFLICT'
      );
    }

    const attempt = await tx.deliveryAttempt.create({
      data: {
        deliveryId: id,
        status: input.status,
        notes: input.notes,
        gpsLatitude: input.gpsLatitude !== undefined ? new Prisma.Decimal(input.gpsLatitude.toFixed(8)) : null,
        gpsLongitude: input.gpsLongitude !== undefined ? new Prisma.Decimal(input.gpsLongitude.toFixed(8)) : null,
      },
    });

    await tx.delivery.update({
      where: { id },
      data: successful
        ? { status: newStatus, completedAt: new Date() }
        : {
            status: newStatus,
            failedAt: new Date(),
            failureReason: input.notes || `Tentative échouée: ${input.status}`,
          },
    });
    const packageStatus = successful ? PackageStatus.DELIVERED : PackageStatus.FAILED_DELIVERY;
    const nextOrderStatus = successful ? OrderStatus.DELIVERED : OrderStatus.FAILED_DELIVERY;
    await tx.package.update({
      where: { id: delivery.packageId },
      data: {
        status: packageStatus,
        ...(successful ? { deliveredAt: new Date() } : {}),
      },
    });
    await tx.packageEvent.create({
      data: {
        packageId: delivery.packageId,
        status: packageStatus,
        location: `${delivery.address.line1}, ${delivery.address.city}`,
        notes: input.notes || (successful ? 'Colis livré avec succès' : `Tentative échouée: ${input.status}`),
        createdBy: userId,
      },
    });
    await tx.order.update({
      where: { id: delivery.package.orderId },
      data: {
        status: nextOrderStatus,
        ...(successful ? { deliveredAt: new Date() } : {}),
      },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId: delivery.package.orderId,
        status: nextOrderStatus,
        notes: input.notes || (successful ? 'Livraison confirmée' : `Tentative échouée: ${input.status}`),
        createdBy: userId,
      },
    });

    return { attempt, delivery };
  });

  // Emit event
  const event = createDeliveryAttemptCreatedEvent({
    deliveryId: delivery.id,
    packageId: delivery.packageId,
    trackingNumber: delivery.package.trackingNumber,
    orderId: delivery.package.orderId,
    orderReference: delivery.package.order.reference,
    agentId: delivery.agentId,
    attemptId: attempt.id,
    attemptStatus: input.status,
    gpsLatitude: input.gpsLatitude,
    gpsLongitude: input.gpsLongitude,
    notes: input.notes,
  });
  emitDeliveryEvent(event);

  return formatAttempt(attempt);
}

/**
 * Confirm delivery with proof
 */
export async function confirmDelivery(
  id: string,
  input: ConfirmDeliveryInput,
  userId: string,
  userRole: string
): Promise<DeliveryOutput | null> {
  return updateDeliveryStatus(
    id,
    { ...input, status: DeliveryStatus.DELIVERED },
    userId,
    userRole
  );
}

/**
 * Reschedule delivery
 */
export async function rescheduleDelivery(
  id: string,
  input: RescheduleDeliveryInput,
  userId: string,
  userRole: string
): Promise<DeliveryOutput | null> {
  const existingDelivery = await prisma.delivery.findUnique({
    where: { id },
    include: {
      package: true,
      agent: true,
      address: true,
    },
  });

  if (!existingDelivery) {
    return null;
  }
  assertDeliveryAgentAccess(userRole, userId, existingDelivery.agentId);

  const previousScheduledAt = existingDelivery.scheduledAt;
  const newScheduledAt = new Date(input.scheduledAt);

  if (newScheduledAt <= new Date()) {
    throw new Error('La nouvelle date doit être dans le futur');
  }

  // For rescheduling, we keep the current status but update scheduledAt
  // We don't change status since RESCHEDULED is not in Prisma enum

  const delivery = await prisma.$transaction(async (tx) => {
    // Update delivery - keep current status, just update scheduledAt
    const updated = await tx.delivery.update({
      where: { id },
      data: {
        scheduledAt: newScheduledAt,
        notes: input.reason ? `${existingDelivery.notes || ''}\nReprogrammation: ${input.reason}` : existingDelivery.notes,
      },
      include: {
        package: {
          include: {
            order: {
              include: {
                user: {
                  select: { id: true, firstName: true, lastName: true, phone: true },
                },
                deliveryAddress: true,
                relayPoint: true,
              },
            },
          },
        },
        agent: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
        address: true,
        attempts: {
          orderBy: { attemptedAt: 'desc' },
        },
      },
    });

    // Create package event
    await tx.packageEvent.create({
      data: {
        packageId: updated.packageId,
        status: updated.package.status,
        location: `${updated.address.line1}, ${updated.address.city}`,
        notes: input.reason || `Livraison reprogrammée pour le ${newScheduledAt.toLocaleString()}`,
        createdBy: userId,
      },
    });

    return updated;
  });

  // Emit event
  const event = createDeliveryRescheduledEvent({
    deliveryId: delivery.id,
    packageId: delivery.packageId,
    trackingNumber: delivery.package.trackingNumber,
    orderId: delivery.package.orderId,
    orderReference: delivery.package.order.reference,
    agentId: delivery.agentId,
    previousScheduledAt,
    newScheduledAt,
    reason: input.reason,
  });
  emitDeliveryEvent(event);

  return formatDelivery(delivery);
}

/**
 * Get delivery history
 */
export async function getDeliveryHistory(
  id: string,
  params: { page: number; limit: number; type?: string; dateFrom?: string; dateTo?: string },
  requester?: { id: string; role: string }
): Promise<{ data: DeliveryHistoryOutput[]; meta: { total: number; page: number; limit: number; totalPages: number } }> {
  const { page = 1, limit = 20, type, dateFrom, dateTo } = params;

  const delivery = await prisma.delivery.findUnique({
    where: { id },
  });

  if (!delivery) {
    throw new Error('Livraison non trouvée');
  }
  if (requester) {
    assertDeliveryAgentAccess(requester.role, requester.id, delivery.agentId);
  }

  // Get delivery attempts
  const attemptWhere: Prisma.DeliveryAttemptWhereInput = {
    deliveryId: id,
    ...(dateFrom || dateTo ? {
      attemptedAt: {
        ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
        ...(dateTo ? { lte: new Date(dateTo) } : {}),
      },
    } : {}),
  };

  const attempts = await prisma.deliveryAttempt.findMany({
    where: attemptWhere,
    orderBy: { attemptedAt: 'desc' },
    take: limit * 2,
  });

  // Get package events for this package (delivery-related)
  const eventWhere: Prisma.PackageEventWhereInput = {
    packageId: delivery.packageId,
    ...(type ? { status: type as PackageStatus } : {}),
    ...(dateFrom || dateTo ? {
      createdAt: {
        ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
        ...(dateTo ? { lte: new Date(dateTo) } : {}),
      },
    } : {}),
  };

  const events = await prisma.packageEvent.findMany({
    where: eventWhere,
    orderBy: { createdAt: 'desc' },
    take: limit * 2,
  });

  // Transform attempts to history
  const attemptHistory: DeliveryHistoryOutput[] = attempts.map(attempt => ({
    id: attempt.id,
    type: 'ATTEMPT_CREATED',
    description: `Tentative de livraison: ${attempt.status}${attempt.notes ? ` - ${attempt.notes}` : ''}`,
    performedBy: null,
    metadata: {
      status: attempt.status,
      gpsLatitude: attempt.gpsLatitude ? Number(attempt.gpsLatitude) : null,
      gpsLongitude: attempt.gpsLongitude ? Number(attempt.gpsLongitude) : null,
      notes: attempt.notes,
    },
    createdAt: attempt.attemptedAt,
  }));

  // Transform events to history
  const eventHistory: DeliveryHistoryOutput[] = events.map(event => ({
    id: event.id,
    type: mapPackageStatusToHistoryType(event.status),
    description: `Statut du colis: ${event.status}${event.location ? ` (${event.location})` : ''}${event.notes ? ` - ${event.notes}` : ''}`,
    performedBy: null,
    metadata: {
      status: event.status,
      location: event.location,
      gpsLatitude: event.latitude ? Number(event.latitude) : null,
      gpsLongitude: event.longitude ? Number(event.longitude) : null,
      notes: event.notes,
    },
    createdAt: event.createdAt,
  }));

  // Merge and sort
  const allHistory = [...attemptHistory, ...eventHistory]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice((page - 1) * limit, page * limit);

  const total = attempts.length + events.length;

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

function mapPackageStatusToHistoryType(status: PackageStatus): DeliveryHistoryOutput['type'] {
  switch (status) {
    case PackageStatus.OUT_FOR_DELIVERY:
    case PackageStatus.DELIVERED:
    case PackageStatus.FAILED_DELIVERY:
    case PackageStatus.RETURNED_TO_SENDER:
      return 'STATUS_CHANGED';
    default:
      return 'STATUS_CHANGED';
  }
}

/**
 * Get delivery statistics (admin)
 */
export async function getDeliveryStats(): Promise<DeliveryStatsOutput> {
  const deliveries = await prisma.delivery.groupBy({
    by: ['status'],
    _count: { id: true },
  });

  // Calculate average delivery time in minutes for completed deliveries
  const completedDeliveries = await prisma.delivery.findMany({
    where: {
      status: DeliveryStatus.DELIVERED,
      startedAt: { not: null },
      completedAt: { not: null },
    },
    select: {
      startedAt: true,
      completedAt: true,
    },
  });

  let averageDeliveryTimeMinutes: number | null = null;
  if (completedDeliveries.length > 0) {
    const totalMinutes = completedDeliveries.reduce((sum, d) => {
      if (d.startedAt && d.completedAt) {
        return sum + (d.completedAt.getTime() - d.startedAt.getTime()) / (1000 * 60);
      }
      return sum;
    }, 0);
    averageDeliveryTimeMinutes = Math.round(totalMinutes / completedDeliveries.length);
  }

  const stats: DeliveryStatsOutput = {
    totalDeliveries: 0,
    assigned: 0,
    inProgress: 0,
    delivered: 0,
    failed: 0,
    returnedToRelay: 0,
    deliveryRate: 0,
    failureRate: 0,
    averageDeliveryTimeMinutes,
  };

  deliveries.forEach(d => {
    stats.totalDeliveries += d._count.id;
    switch (d.status) {
      case DeliveryStatus.ASSIGNED:
        stats.assigned = d._count.id;
        break;
      case DeliveryStatus.IN_PROGRESS:
        stats.inProgress = d._count.id;
        break;
      case DeliveryStatus.DELIVERED:
        stats.delivered = d._count.id;
        break;
      case DeliveryStatus.FAILED:
        stats.failed = d._count.id;
        break;
      case DeliveryStatus.RETURNED_TO_RELAY:
        stats.returnedToRelay = d._count.id;
        break;
    }
  });

  if (stats.totalDeliveries > 0) {
    stats.deliveryRate = Math.round((stats.delivered / stats.totalDeliveries) * 100);
    stats.failureRate = Math.round((stats.failed / stats.totalDeliveries) * 100);
  }

  return stats;
}

/**
 * Get agent's deliveries
 */
export async function getAgentDeliveries(
  agentId: string,
  params: DeliveryQueryParams
): Promise<PaginatedDeliveryResponse> {
  return listDeliveries({
    ...params,
    agentId,
  });
}

/**
 * Get delivery by package ID (to avoid duplicates)
 */
export async function getDeliveryByPackageId(packageId: string): Promise<DeliveryOutput | null> {
  const delivery = await prisma.delivery.findUnique({
    where: { packageId },
    include: {
      package: {
        include: {
          order: {
            include: {
              user: {
                select: { id: true, firstName: true, lastName: true, phone: true },
              },
              deliveryAddress: true,
              relayPoint: true,
            },
          },
        },
      },
      agent: {
        select: { id: true, firstName: true, lastName: true, phone: true },
      },
      address: true,
      attempts: {
        orderBy: { attemptedAt: 'desc' },
      },
    },
  });

  if (!delivery) {
    return null;
  }

  return formatDelivery(delivery);
}

/**
 * Create delivery from order (when order is ready for delivery)
 */
export async function createDeliveryFromOrder(
  orderId: string,
  agentId: string,
  userId: string
): Promise<DeliveryOutput | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      packages: {
        include: {
          delivery: true,
        },
      },
      deliveryAddress: true,
    },
  });

  if (!order) {
    throw new Error('Commande non trouvée');
  }

  if (order.deliveryType !== DeliveryType.HOME_DELIVERY) {
    throw new Error('Seules les commandes à domicile peuvent être confiées à un livreur');
  }
  if (order.status !== OrderStatus.IN_TRANSIT) {
    throw new Error('La commande doit être en transit avant la création de la livraison');
  }

  if (!order.packages || order.packages.length === 0) {
    throw new Error('Aucun colis associé à cette commande');
  }

  // Use the first package (or could be enhanced to handle multiple packages)
  const pkg = order.packages[0];

  if (pkg.delivery) {
    throw new Error('Une livraison existe déjà pour ce colis');
  }

  if (!order.deliveryAddressId) {
    throw new Error('Aucune adresse de livraison pour cette commande');
  }

  // Verify agent
  const agent = await prisma.user.findUnique({
    where: { id: agentId },
  });

  if (!agent || agent.role !== Role.DELIVERY_AGENT) {
    throw new Error('Livreur invalide');
  }

  return createDelivery({
    packageId: pkg.id,
    agentId,
    addressId: order.deliveryAddressId,
    notes: `Livraison créée pour la commande ${order.reference}`,
  }, userId);
}