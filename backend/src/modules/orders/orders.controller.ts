import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import {
  createOrderFromCart,
  getOrderQuote,
  getUserOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
  getOrderStats,
} from './orders.service';
import {
  CreateOrderFromCartInput,
  UpdateOrderStatusInput,
  OrderListParams,
  OrderCalculation,
} from './orders.types';
import { CancelOrderInput, OrderQuoteQueryInput } from './orders.validators';
import { AuthenticatedRequest } from '../../types/auth';
import { DeliveryType } from '@prisma/client';

/**
 * Quote the authenticated user's current cart using server-side prices and fees.
 * GET /api/orders/quote
 */
export async function getOrderQuoteController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { deliveryType } = req.query as unknown as OrderQuoteQueryInput;
    const quote: OrderCalculation = await getOrderQuote(
      req.user!.id,
      deliveryType as DeliveryType
    );
    res.json({ success: true, data: quote });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('Panier vide')) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('Stock insuffisant')) {
        res.status(409).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('non disponible')) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Create order from cart
 * POST /api/orders
 */
export async function createOrderController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const input: CreateOrderFromCartInput = req.body;

    const order = await createOrderFromCart(userId, input);

    res.status(201).json({
      success: true,
      data: order,
      message: 'Commande créée avec succès',
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('Panier vide')) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('Stock insuffisant')) {
        res.status(409).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('requise') || error.message.includes('non disponible') || error.message.includes('non trouvée')) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Get current user's orders
 * GET /api/orders
 */
export async function getMyOrdersController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const params: OrderListParams = req.query as unknown as OrderListParams;

    const result = await getUserOrders(userId, params, false);

    res.json({
      success: true,
      data: result.data,
      meta: result.meta,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get all orders (admin only)
 * GET /api/orders/admin
 */
export async function getAllOrdersController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const params: OrderListParams = req.query as unknown as OrderListParams;

    const result = await getUserOrders(userId, params, true);

    res.json({
      success: true,
      data: result.data,
      meta: result.meta,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get order by ID
 * GET /api/orders/:id
 */
export async function getOrderByIdController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { id } = req.params;

    const order = await getOrderById(id, userId, userRole);

    if (!order) {
      res.status(404).json({ success: false, message: 'Commande non trouvée' });
      return;
    }

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update order status (admin/staff)
 * PATCH /api/orders/:id/status
 */
export async function updateOrderStatusController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { id } = req.params;
    const input: UpdateOrderStatusInput = req.body;

    const order = await updateOrderStatus(id, input, userId);

    res.json({
      success: true,
      data: order,
      message: 'Statut de commande mis à jour',
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('non trouvée')) {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('Transition de statut invalide')) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Cancel order (client or admin)
 * POST /api/orders/:id/cancel
 */
export async function cancelOrderController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { id } = req.params;
    const input: CancelOrderInput = req.body;

    const order = await cancelOrder(id, userId, userRole, input.cancelReason);

    res.json({
      success: true,
      data: order,
      message: 'Commande annulée avec succès',
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('non trouvée')) {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('Non autorisé')) {
        res.status(403).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('ne peut pas être annulée')) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Get order statistics (admin)
 * GET /api/orders/stats
 */
export async function getOrderStatsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { userId: targetUserId } = req.query;

    // Only admins can see other users' stats or global stats
    const isAdmin = ['ADMIN', 'DIRECTION', 'CONSEILLER', 'COMMERCIAL', 'LOGISTICS_MANAGER', 'ACCOUNTANT'].includes(userRole);
    const stats = await getOrderStats(isAdmin ? (targetUserId as string) : userId, userRole);

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
}