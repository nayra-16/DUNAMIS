import {
  PrismaClient,
  Prisma,
  OrderStatus,
  PaymentStatus,
  DeliveryType,
  Product,
  ProductVariant,
  Role,
} from '@prisma/client';
import {
  CreateOrderFromCartInput,
  OrderOutput,
  OrderListParams,
  PaginatedOrdersResponse,
  UpdateOrderStatusInput,
  OrderCalculation,
} from './orders.types';
import { createOrderCreatedEvent, createOrderStatusChangedEvent, createOrderCancelledEvent } from './orders.events';
import { applyStockMovement, consumeReservedStock } from '../stock/stock-inventory';
import { AppError } from '../../middlewares/error-handler';
import { calculateCurrentUnitPrice as calculateProductUnitPrice } from '../../utils/pricing';

const prisma = new PrismaClient();

/**
 * Delivery fee configuration (in XOF)
 * These could be moved to a config table or environment variables
 */
const DELIVERY_FEES = {
  [DeliveryType.HOME_DELIVERY]: new Prisma.Decimal(1500),
  [DeliveryType.RELAY_PICKUP]: new Prisma.Decimal(500),
};

/**
 * Tax rate (18% TVA in Togo)
 */
const TAX_RATE = new Prisma.Decimal('0.18');

/**
 * Generate a unique order reference
 */
function generateOrderReference(): string {
  const date = new Date();
  const year = date.getFullYear().toString().slice(-2);
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `CMD-${year}${month}${day}-${random}`;
}

type OrderCartItem = {
  id: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  reservedQuantity: number;
  product: Product;
  variant: ProductVariant | null;
};

function calculateCurrentUnitPrice(product: Product, variant: ProductVariant | null): Prisma.Decimal {
  if (!product.isActive) {
    throw new Error(`${product.name}: produit non disponible à la vente`);
  }
  if (variant && (!variant.isActive || variant.productId !== product.id)) {
    throw new Error(`${product.name}: variante non disponible à la vente`);
  }

  return calculateProductUnitPrice(product, variant);
}

async function ensureOrderStockReservations(
  tx: Prisma.TransactionClient,
  items: OrderCartItem[],
  orderReference: string
): Promise<void> {
  for (const item of items) {
    calculateCurrentUnitPrice(item.product, item.variant);

    if (item.reservedQuantity < 0 || item.reservedQuantity > item.quantity) {
      throw new Error(`Stock insuffisant pour ${item.product.name}`);
    }

    const inventory = await tx.inventory.findFirst({
      where: { productId: item.productId, variantId: item.variantId },
    });
    const missingReservation = item.quantity - item.reservedQuantity;
    const availableQuantity = inventory
      ? inventory.quantity - inventory.reservedQty
      : 0;

    if (
      !inventory ||
      inventory.reservedQty < item.reservedQuantity ||
      availableQuantity < missingReservation
    ) {
      throw new Error(
        `Stock insuffisant pour ${item.product.name} (disponible: ${Math.max(0, availableQuantity + item.reservedQuantity)}, demandé: ${item.quantity})`
      );
    }

    if (missingReservation === 0) continue;

    const updated = await tx.inventory.updateMany({
      where: {
        id: inventory.id,
        reservedQty: inventory.reservedQty,
        quantity: { gte: inventory.reservedQty + missingReservation },
      },
      data: { reservedQty: { increment: missingReservation } },
    });
    if (updated.count !== 1) {
      throw new Error(`Stock insuffisant pour ${item.product.name}`);
    }

    await tx.stockMovement.create({
      data: {
        inventoryId: inventory.id,
        type: 'RESERVE',
        quantity: missingReservation,
        reason: 'Réservation au passage de commande',
        reference: `${orderReference}_${item.id}`,
      },
    });
  }
}

/**
 * Release stock reservation (for cancelled orders)
 */
async function releaseStockReservation(
  tx: Prisma.TransactionClient,
  items: Array<{ productId: string; variantId: string | null; quantity: number }>
): Promise<void> {
  for (const item of items) {
    const inventoryRecord = await tx.inventory.findFirst({
      where: {
        productId: item.productId,
        variantId: item.variantId,
      },
    });

    if (!inventoryRecord) {
      throw new Error(`Inventaire non trouvé pour le produit ${item.productId}${item.variantId ? ` variante ${item.variantId}` : ''}`);
    }

    await tx.$queryRaw`SELECT "id" FROM "inventories" WHERE "id" = ${inventoryRecord.id} FOR UPDATE`;
    const inventory = await tx.inventory.findUnique({ where: { id: inventoryRecord.id } });
    if (!inventory) {
      throw new Error(`Inventaire non trouvé pour le produit ${item.productId}`);
    }

    const balances = applyStockMovement(inventory, 'RELEASE', item.quantity);
    await tx.inventory.update({
      where: { id: inventory.id },
      data: {
        quantity: balances.quantity,
        reservedQty: balances.reservedQty,
      },
    });

    // Create stock movement record
    await tx.stockMovement.create({
      data: {
        inventory: { connect: { id: inventory.id } },
        type: 'RELEASE',
        quantity: item.quantity,
        reason: 'Libération réservation (commande annulée)',
        reference: 'ORDER_CANCELLATION',
      },
    });
  }
}

async function restoreConsumedStock(
  tx: Prisma.TransactionClient,
  items: Array<{ productId: string; variantId: string | null; quantity: number }>
): Promise<void> {
  for (const item of items) {
    const inventoryRecord = await tx.inventory.findFirst({
      where: { productId: item.productId, variantId: item.variantId },
    });
    if (!inventoryRecord) {
      throw new Error(`Inventaire non trouvé pour le produit ${item.productId}`);
    }

    await tx.$queryRaw`SELECT "id" FROM "inventories" WHERE "id" = ${inventoryRecord.id} FOR UPDATE`;
    const inventory = await tx.inventory.findUnique({ where: { id: inventoryRecord.id } });
    if (!inventory) throw new Error(`Inventaire non trouvé pour le produit ${item.productId}`);

    const balances = applyStockMovement(inventory, 'RETURN', item.quantity);
    await tx.inventory.update({
      where: { id: inventory.id },
      data: balances,
    });
    await tx.stockMovement.create({
      data: {
        inventoryId: inventory.id,
        type: 'RETURN',
        quantity: item.quantity,
        reason: 'Retour de stock après annulation de commande confirmée',
        reference: 'ORDER_CANCELLATION',
      },
    });
  }
}

/**
 * Confirm stock reservation (move from reserved to actual deduction)
 * Called when order is confirmed/paid
 */
async function confirmStockReservation(
  tx: Prisma.TransactionClient,
  items: Array<{ productId: string; variantId: string | null; quantity: number }>
): Promise<void> {
  for (const item of items) {
    const inventoryRecord = await tx.inventory.findFirst({
      where: {
        productId: item.productId,
        variantId: item.variantId,
      },
    });

    if (!inventoryRecord) {
      throw new Error(`Inventaire non trouvé pour le produit ${item.productId}${item.variantId ? ` variante ${item.variantId}` : ''}`);
    }

    await tx.$queryRaw`SELECT "id" FROM "inventories" WHERE "id" = ${inventoryRecord.id} FOR UPDATE`;
    const inventory = await tx.inventory.findUnique({ where: { id: inventoryRecord.id } });
    if (!inventory) {
      throw new Error(`Inventaire non trouvé pour le produit ${item.productId}`);
    }

    const balances = consumeReservedStock(inventory, item.quantity);
    await tx.inventory.update({
      where: { id: inventory.id },
      data: {
        quantity: balances.quantity,
        reservedQty: balances.reservedQty,
      },
    });

    // Create stock movement record
    await tx.stockMovement.create({
      data: {
        inventory: { connect: { id: inventory.id } },
        type: 'OUT',
        quantity: item.quantity,
        reason: 'Sortie pour commande confirmée',
        reference: 'ORDER_CONFIRMATION',
      },
    });
  }
}

/**
 * Calculate order totals
 */
function calculateOrderTotals(
  items: Array<{ quantity: number; unitPrice: Prisma.Decimal }>,
  deliveryType: DeliveryType,
  discount: Prisma.Decimal = new Prisma.Decimal(0)
): OrderCalculation {
  const subtotal = items.reduce(
    (sum, item) => sum.add(new Prisma.Decimal(item.unitPrice).mul(item.quantity)),
    new Prisma.Decimal(0)
  );

  const deliveryFee = DELIVERY_FEES[deliveryType];
  const discountedSubtotal = subtotal.sub(discount);
  const tax = discountedSubtotal.mul(TAX_RATE);
  const total = discountedSubtotal.add(deliveryFee).add(tax);

  return {
    subtotal: Number(subtotal),
    deliveryFee: Number(deliveryFee),
    discount: Number(discount),
    tax: Number(tax),
    total: Number(total),
  };
}

export async function getOrderQuote(
  userId: string,
  deliveryType: DeliveryType
): Promise<OrderCalculation> {
  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: { items: { include: { product: true, variant: true } } },
  });
  if (!cart || cart.items.length === 0) {
    throw new Error('Panier vide');
  }

  const lines = [];
  for (const item of cart.items) {
    const unitPrice = calculateCurrentUnitPrice(item.product, item.variant);
    const inventory = await prisma.inventory.findFirst({
      where: { productId: item.productId, variantId: item.variantId },
    });
    const availableQuantity = inventory
      ? inventory.quantity - inventory.reservedQty + item.reservedQuantity
      : 0;
    if (
      !inventory ||
      inventory.reservedQty < item.reservedQuantity ||
      availableQuantity < item.quantity
    ) {
      throw new Error(
        `Stock insuffisant pour ${item.product.name} (disponible: ${Math.max(0, availableQuantity)}, demandé: ${item.quantity})`
      );
    }
    lines.push({ quantity: item.quantity, unitPrice });
  }

  return calculateOrderTotals(lines, deliveryType);
}

/**
 * Add status history entry
 */
async function addStatusHistory(
  tx: Prisma.TransactionClient,
  orderId: string,
  status: OrderStatus,
  notes: string | null,
  createdBy: string | null
): Promise<void> {
  await tx.orderStatusHistory.create({
    data: {
      orderId,
      status,
      notes,
      createdBy,
    },
  });
}

/**
 * Emit order event (in a real app, this would go to a message queue)
 */
function emitOrderEvent(event: any): void {
  // In production, this would publish to a message broker (Redis, RabbitMQ, Kafka, etc.)
  // For now, we log the event - the event system can be extended later
  console.log(`[ORDER EVENT] ${event.type}:`, JSON.stringify(event, null, 2));

  // TODO: Integrate with actual event bus (Redis pub/sub, etc.)
}

/**
 * Create order from user's cart
 */
export async function createOrderFromCart(
  userId: string,
  input: CreateOrderFromCartInput
): Promise<OrderOutput> {
  try {
    return await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "carts" WHERE "userId" = ${userId} FOR UPDATE`;

      if (input.idempotencyKey) {
        const existingOrder = await tx.order.findUnique({
          where: {
            userId_idempotencyKey: { userId, idempotencyKey: input.idempotencyKey },
          },
          include: {
            items: true,
            statusHistory: true,
            deliveryAddress: true,
            relayPoint: true,
          },
        });
        if (existingOrder) return formatOrderOutput(existingOrder);
      }

      const cart = await tx.cart.findUnique({
        where: { userId },
        include: { items: { include: { product: true, variant: true } } },
      });
      if (!cart || cart.items.length === 0) {
        throw new Error('Panier vide');
      }

      if (input.deliveryType === DeliveryType.HOME_DELIVERY) {
        if (!input.deliveryAddressId) throw new Error('Adresse de livraison requise');
        const address = await tx.address.findFirst({
          where: { id: input.deliveryAddressId, userId },
        });
        if (!address) throw new Error('Adresse de livraison non trouvée');
      } else {
        if (!input.relayPointId) throw new Error('Point relais requis');
        const relay = await tx.relayPoint.findFirst({
          where: { id: input.relayPointId, status: 'ACTIVE', isActive: true },
        });
        if (!relay) throw new Error('Point relais non disponible');
      }

      const reference = generateOrderReference();
      await ensureOrderStockReservations(tx, cart.items, reference);
      const lines = cart.items.map(item => ({
        quantity: item.quantity,
        unitPrice: calculateCurrentUnitPrice(item.product, item.variant),
      }));
      const calculation = calculateOrderTotals(lines, input.deliveryType);

      const order = await tx.order.create({
        data: {
          reference,
          userId,
          idempotencyKey: input.idempotencyKey,
          status: OrderStatus.PENDING,
          paymentStatus: PaymentStatus.PENDING,
          deliveryType: input.deliveryType,
          deliveryAddressId:
            input.deliveryType === DeliveryType.HOME_DELIVERY ? input.deliveryAddressId : null,
          relayPointId:
            input.deliveryType === DeliveryType.RELAY_PICKUP ? input.relayPointId : null,
          deliveryFee: new Prisma.Decimal(calculation.deliveryFee),
          subtotal: new Prisma.Decimal(calculation.subtotal),
          discount: new Prisma.Decimal(calculation.discount),
          tax: new Prisma.Decimal(calculation.tax),
          total: new Prisma.Decimal(calculation.total),
          notes: input.notes,
          items: {
            create: cart.items.map((item, index) => ({
              productId: item.productId,
              variantId: item.variantId,
              productName: item.product.name,
              productSku: item.variant?.sku || item.product.sku || item.product.id,
              quantity: item.quantity,
              unitPrice: lines[index].unitPrice,
              totalPrice: lines[index].unitPrice.mul(item.quantity),
            })),
          },
          statusHistory: {
            create: {
              status: OrderStatus.PENDING,
              notes: 'Commande créée depuis le panier',
              createdBy: userId,
            },
          },
        },
        include: {
          items: true,
          statusHistory: true,
          deliveryAddress: true,
          relayPoint: true,
        },
      });

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      emitOrderEvent(createOrderCreatedEvent({
        orderId: order.id,
        reference: order.reference,
        userId: order.userId,
        status: order.status,
        total: Number(order.total),
        items: order.items.map(item => ({
          productId: item.productId,
          variantId: item.variantId ?? null,
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice),
        })),
        deliveryType: order.deliveryType,
        deliveryAddressId: order.deliveryAddressId ?? undefined,
        relayPointId: order.relayPointId ?? undefined,
      }));

      return formatOrderOutput(order);
    });
  } catch (error) {
    if (
      input.idempotencyKey &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const existingOrder = await prisma.order.findUnique({
        where: {
          userId_idempotencyKey: { userId, idempotencyKey: input.idempotencyKey },
        },
        include: {
          items: true,
          statusHistory: true,
          deliveryAddress: true,
          relayPoint: true,
        },
      });
      if (existingOrder) return formatOrderOutput(existingOrder);
    }
    throw error;
  }
}

/**
 * Get orders for a user (with pagination and filters)
 */
export async function getUserOrders(
  userId: string,
  params: OrderListParams,
  isAdmin: boolean = false
): Promise<PaginatedOrdersResponse> {
  const {
    page = 1,
    limit = 20,
    status,
    paymentStatus,
    dateFrom,
    dateTo,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = params;

  const where: Prisma.OrderWhereInput = {
    ...(isAdmin ? {} : { userId }),
    ...(status ? { status } : {}),
    ...(paymentStatus ? { paymentStatus } : {}),
    ...(dateFrom || dateTo
      ? {
          createdAt: {
            ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
            ...(dateTo ? { lte: new Date(dateTo) } : {}),
          },
        }
      : {}),
  };

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        items: true,
        statusHistory: true,
        deliveryAddress: true,
        relayPoint: true,
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.order.count({ where }),
  ]);

  return {
    data: orders.map(formatOrderOutput),
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Get order by ID (with authorization check)
 */
export async function getOrderById(
  orderId: string,
  userId: string,
  userRole: string
): Promise<OrderOutput | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: true,
      statusHistory: true,
      deliveryAddress: true,
      relayPoint: true,
    },
  });

  if (!order) {
    return null;
  }

  const fullOrderAccessRoles: Role[] = [
    Role.ADMIN,
    Role.DIRECTION,
    Role.STOCK_MANAGER,
    Role.LOGISTICS_MANAGER,
    Role.ACCOUNTANT,
  ];
  const canViewAllOrders = fullOrderAccessRoles.includes(userRole as Role);
  const hasAssignedClientAccess =
    (userRole === Role.COMMERCIAL || userRole === Role.CONSEILLER) &&
    (await isClientAssignedToStaff(userId, order.userId));

  if (!canViewAllOrders && order.userId !== userId && !hasAssignedClientAccess) {
    throw new AppError('Non autorisé à accéder à cette commande', 403, 'FORBIDDEN');
  }

  return formatOrderOutput(order);
}

/**
 * Update order status (with history tracking)
 */
export async function updateOrderStatus(
  orderId: string,
  input: UpdateOrderStatusInput,
  userId: string
): Promise<OrderOutput> {
  const newStatus = input.status;

  const { updatedOrder, previousStatus } = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} FOR UPDATE`;
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) throw new Error('Commande non trouvée');

    const previousStatus = order.status;
    if (newStatus === OrderStatus.PAID) {
      throw new AppError(
        'Le statut payé est réservé à la confirmation serveur du prestataire',
        409,
        'PAYMENT_CONFIRMATION_REQUIRED'
      );
    }
    if (newStatus === OrderStatus.REFUNDED || newStatus === OrderStatus.PARTIALLY_REFUNDED) {
      throw new AppError(
        'Le statut de remboursement ne peut être modifié que par une confirmation fiable du prestataire',
        409,
        'REFUND_CONFIRMATION_REQUIRED'
      );
    }
    if (
      newStatus === OrderStatus.CANCELLED &&
      (order.paymentStatus === PaymentStatus.PAID ||
        order.status === OrderStatus.PAID ||
        order.status === OrderStatus.PREPARING ||
        order.status === OrderStatus.SHIPPED ||
        order.status === OrderStatus.IN_TRANSIT ||
        order.status === OrderStatus.AT_RELAY ||
        order.status === OrderStatus.OUT_FOR_DELIVERY ||
        order.status === OrderStatus.DELIVERED)
    ) {
      throw new AppError(
        'Une commande dont le paiement est confirmé ne peut pas être annulée directement',
        409,
        'PAID_ORDER_CANNOT_BE_CANCELLED'
      );
    }
    if (newStatus === OrderStatus.CANCELLED) {
      const activePayment = await tx.payment.findFirst({
        where: {
          orderId,
          status: { in: [PaymentStatus.PENDING, PaymentStatus.AUTHORIZED] },
        },
        select: { id: true },
      });
      if (activePayment) {
        throw new AppError(
          'Cette commande ne peut pas être annulée tant qu’un paiement est en cours',
          409,
          'ORDER_PAYMENT_IN_PROGRESS'
        );
      }
    }
    if (!isValidStatusTransition(previousStatus, newStatus)) {
      throw new Error(`Transition de statut invalide: ${previousStatus} → ${newStatus}`);
    }

    // If confirming order, confirm stock reservation
    if (previousStatus === OrderStatus.PENDING && newStatus === OrderStatus.CONFIRMED) {
      await confirmStockReservation(
        tx,
        order.items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
        }))
      );
    }

    // If cancelling order, release stock reservation
    if (previousStatus === OrderStatus.PENDING && newStatus === OrderStatus.CANCELLED) {
      await releaseStockReservation(
        tx,
        order.items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
        }))
      );
    } else if (previousStatus === OrderStatus.CONFIRMED && newStatus === OrderStatus.CANCELLED) {
      await restoreConsumedStock(
        tx,
        order.items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
        }))
      );
    }

    // Update order
    const updated = await tx.order.update({
      where: { id: orderId },
      data: {
        status: newStatus,
        ...(newStatus === OrderStatus.CONFIRMED && { confirmedAt: new Date() }),
        ...(newStatus === OrderStatus.SHIPPED && { shippedAt: new Date() }),
        ...(newStatus === OrderStatus.DELIVERED && { deliveredAt: new Date() }),
        ...(newStatus === OrderStatus.CANCELLED && {
          cancelledAt: new Date(),
          cancelReason: input.notes,
        }),
      },
      include: {
        items: true,
        statusHistory: true,
        deliveryAddress: true,
        relayPoint: true,
      },
    });

    // Add status history
    await addStatusHistory(tx, orderId, newStatus, input.notes ?? null, userId);

    return { updatedOrder: updated, previousStatus };
  });

  // Emit status change event
  const event = createOrderStatusChangedEvent({
    orderId: updatedOrder.id,
    reference: updatedOrder.reference,
    userId: updatedOrder.userId,
    status: updatedOrder.status,
    previousStatus,
    total: Number(updatedOrder.total),
    items: updatedOrder.items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId ?? null,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
    })),
    deliveryType: updatedOrder.deliveryType,
    deliveryAddressId: updatedOrder.deliveryAddressId ?? undefined,
    relayPointId: updatedOrder.relayPointId ?? undefined,
  });
  emitOrderEvent(event);

  // Emit specific event for certain statuses
  if (newStatus === OrderStatus.CANCELLED) {
    const cancelEvent = createOrderCancelledEvent({
      orderId: updatedOrder.id,
      reference: updatedOrder.reference,
      userId: updatedOrder.userId,
      status: updatedOrder.status,
      previousStatus,
      total: Number(updatedOrder.total),
      items: updatedOrder.items.map((item) => ({
        productId: item.productId,
        variantId: item.variantId ?? null,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
      })),
      deliveryType: updatedOrder.deliveryType,
      deliveryAddressId: updatedOrder.deliveryAddressId ?? undefined,
      relayPointId: updatedOrder.relayPointId ?? undefined,
      cancelReason: input.notes || 'Non spécifiée',
      cancelledBy: userId,
    });
    emitOrderEvent(cancelEvent);
  }

  return formatOrderOutput(updatedOrder);
}

export async function markOrderPaidForPayment(
  tx: Prisma.TransactionClient,
  orderId: string
): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} FOR UPDATE`;
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!order) throw new AppError('Commande non trouvée', 404, 'ORDER_NOT_FOUND');
  if (order.paymentStatus === PaymentStatus.PAID) return;
  if (order.status === OrderStatus.CANCELLED) {
    throw new AppError(
      'Le paiement d’une commande annulée nécessite un rapprochement manuel',
      409,
      'PAYMENT_FOR_CANCELLED_ORDER'
    );
  }

  const shouldConsumeReservation = order.status === OrderStatus.PENDING;
  const shouldSetPaidOrderStatus =
    order.status === OrderStatus.PENDING || order.status === OrderStatus.CONFIRMED;

  if (shouldConsumeReservation) {
    await confirmStockReservation(
      tx,
      order.items.map(item => ({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
      }))
    );
  }

  await tx.order.update({
    where: { id: orderId },
    data: {
      paymentStatus: PaymentStatus.PAID,
      ...(shouldSetPaidOrderStatus ? { status: OrderStatus.PAID } : {}),
      ...(shouldConsumeReservation ? { confirmedAt: new Date() } : {}),
    },
  });

  if (shouldSetPaidOrderStatus) {
    await addStatusHistory(tx, orderId, OrderStatus.PAID, 'Paiement confirmé par FedaPay', null);
  }
}

/**
 * Cancel order (client can cancel if pending/confirmed)
 */
export async function cancelOrder(
  orderId: string,
  userId: string,
  userRole: string,
  cancelReason: string
): Promise<OrderOutput> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new Error('Commande non trouvée');
  }

  if (
    order.paymentStatus === PaymentStatus.PAID ||
    order.status === OrderStatus.PAID ||
    order.status === OrderStatus.PREPARING ||
    order.status === OrderStatus.SHIPPED ||
    order.status === OrderStatus.IN_TRANSIT ||
    order.status === OrderStatus.AT_RELAY ||
    order.status === OrderStatus.OUT_FOR_DELIVERY ||
    order.status === OrderStatus.DELIVERED
  ) {
    throw new AppError(
      'Une commande dont le paiement est confirmé ne peut pas être annulée directement',
      409,
      'PAID_ORDER_CANNOT_BE_CANCELLED'
    );
  }

  // Authorization
  const privilegedOrderRoles: Role[] = [Role.ADMIN, Role.DIRECTION];
  const canCancelAnyOrder = privilegedOrderRoles.includes(userRole as Role);
  const hasAssignedClientAccess =
    (userRole === Role.COMMERCIAL || userRole === Role.CONSEILLER) &&
    (await isClientAssignedToStaff(userId, order.userId));

  if (!canCancelAnyOrder && order.userId !== userId && !hasAssignedClientAccess) {
    throw new AppError('Non autorisé', 403, 'FORBIDDEN');
  }

  // Check if cancellable
  const cancellableStatuses: OrderStatus[] = [OrderStatus.PENDING, OrderStatus.CONFIRMED];
  if (!cancellableStatuses.includes(order.status)) {
    throw new Error(`Commande ne peut pas être annulée (statut: ${order.status})`);
  }

  return updateOrderStatus(orderId, { status: OrderStatus.CANCELLED, notes: cancelReason }, userId);
}

async function isClientAssignedToStaff(
  staffId: string,
  clientId: string
): Promise<boolean> {
  const assignedTicket = await prisma.supportTicket.findFirst({
    where: { assigneeId: staffId, userId: clientId },
    select: { id: true },
  });

  return Boolean(assignedTicket);
}

/**
 * Validate status transition rules
 */
export function isValidStatusTransition(from: OrderStatus, to: OrderStatus): boolean {
  const validTransitions: Record<OrderStatus, OrderStatus[]> = {
    [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
    [OrderStatus.CONFIRMED]: [OrderStatus.PAID, OrderStatus.PREPARING, OrderStatus.CANCELLED],
    [OrderStatus.PAID]: [OrderStatus.PREPARING, OrderStatus.REFUNDED],
    [OrderStatus.PREPARING]: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
    [OrderStatus.SHIPPED]: [OrderStatus.IN_TRANSIT, OrderStatus.FAILED_DELIVERY],
    [OrderStatus.IN_TRANSIT]: [OrderStatus.AT_RELAY, OrderStatus.OUT_FOR_DELIVERY, OrderStatus.FAILED_DELIVERY],
    [OrderStatus.AT_RELAY]: [OrderStatus.OUT_FOR_DELIVERY, OrderStatus.FAILED_DELIVERY],
    [OrderStatus.OUT_FOR_DELIVERY]: [OrderStatus.DELIVERED, OrderStatus.FAILED_DELIVERY],
    [OrderStatus.DELIVERED]: [OrderStatus.RETURNED, OrderStatus.REFUNDED],
    [OrderStatus.CANCELLED]: [],
    [OrderStatus.REFUNDED]: [],
    [OrderStatus.PARTIALLY_REFUNDED]: [OrderStatus.REFUNDED],
    [OrderStatus.FAILED_DELIVERY]: [OrderStatus.AT_RELAY, OrderStatus.RETURNED],
    [OrderStatus.RETURNED]: [OrderStatus.REFUNDED],
  };

  return validTransitions[from]?.includes(to) ?? false;
}

/**
 * Format order for API output
 */
function formatOrderOutput(order: any): OrderOutput {
  return {
    id: order.id,
    reference: order.reference,
    userId: order.userId,
    status: order.status,
    paymentStatus: order.paymentStatus,
    deliveryType: order.deliveryType,
    deliveryAddressId: order.deliveryAddressId,
    relayPointId: order.relayPointId,
    deliveryFee: Number(order.deliveryFee),
    subtotal: Number(order.subtotal),
    discount: Number(order.discount),
    tax: Number(order.tax),
    total: Number(order.total),
    notes: order.notes,
    confirmedAt: order.confirmedAt,
    shippedAt: order.shippedAt,
    deliveredAt: order.deliveredAt,
    cancelledAt: order.cancelledAt,
    cancelReason: order.cancelReason,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    items: order.items.map((item: any) => ({
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      productName: item.productName,
      productSku: item.productSku,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      totalPrice: Number(item.totalPrice),
      warrantyEndsAt: item.warrantyEndsAt,
    })),
    statusHistory: order.statusHistory.map((h: any) => ({
      id: h.id,
      status: h.status,
      notes: h.notes,
      createdBy: h.createdBy,
      createdAt: h.createdAt,
    })),
    deliveryAddress: order.deliveryAddress
      ? {
          id: order.deliveryAddress.id,
          firstName: order.deliveryAddress.firstName,
          lastName: order.deliveryAddress.lastName,
          line1: order.deliveryAddress.line1,
          line2: order.deliveryAddress.line2,
          neighborhood: order.deliveryAddress.neighborhood,
          deliveryInstructions: order.deliveryAddress.deliveryInstructions,
          city: order.deliveryAddress.city,
          commune: order.deliveryAddress.commune,
          region: order.deliveryAddress.region,
          country: order.deliveryAddress.country,
          phone: order.deliveryAddress.phone,
        }
      : null,
    relayPoint: order.relayPoint
      ? {
          id: order.relayPoint.id,
          name: order.relayPoint.name,
          address: order.relayPoint.address,
          commune: order.relayPoint.commune,
          city: order.relayPoint.city,
          phone: order.relayPoint.phone,
        }
      : null,
  };
}

/**
 * Get order statistics (for admin dashboard)
 */
export async function getOrderStats(userId?: string, userRole?: string): Promise<{
  total: number;
  pending: number;
  confirmed: number;
  preparing: number;
  shipped: number;
  delivered: number;
  cancelled: number;
  totalRevenue: number;
}> {
  const isAdmin = userRole && ['ADMIN', 'DIRECTION', 'CONSEILLER', 'COMMERCIAL', 'LOGISTICS_MANAGER', 'ACCOUNTANT'].includes(userRole);

  const where = isAdmin && !userId ? {} : { userId };

  const [orders, revenue] = await Promise.all([
    prisma.order.groupBy({
      by: ['status'],
      where,
      _count: { id: true },
    }),
    prisma.order.aggregate({
      where: {
        ...where,
        paymentStatus: PaymentStatus.PAID,
      },
      _sum: { total: true },
    }),
  ]);

  // Initialize stats with all expected properties
  const stats = {
    total: 0,
    pending: 0,
    confirmed: 0,
    preparing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    totalRevenue: 0,
  };

  // Map order statuses to stats properties
  for (const curr of orders) {
    const key = curr.status.toLowerCase() as keyof typeof stats;
    if (key in stats) {
      stats[key] = curr._count.id;
    }
  }

  // Calculate total
  stats.total = orders.reduce((sum, curr) => sum + curr._count.id, 0);

  // Calculate total revenue
  stats.totalRevenue = revenue._sum.total ? Number(revenue._sum.total) : 0;

  return stats;
}