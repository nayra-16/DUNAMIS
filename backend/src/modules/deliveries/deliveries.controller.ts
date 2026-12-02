import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../types/auth';
import {
  getDeliveryById,
  listDeliveries,
  createDelivery,
  updateDelivery,
  assignAgentToDelivery,
  updateDeliveryStatus,
  createDeliveryAttempt,
  confirmDelivery,
  rescheduleDelivery,
  getDeliveryHistory,
  getDeliveryStats,
  getAgentDeliveries,
  createDeliveryFromOrder,
} from './deliveries.service';
import {
  DeliveryQueryInput,
  CreateDeliveryInput,
  UpdateDeliveryInput,
  AssignAgentInput,
  UpdateDeliveryStatusInput,
  CreateAttemptInput,
  ConfirmDeliveryInput,
  RescheduleDeliveryInput,
  DeliveryHistoryQueryInput,
} from './deliveries.validators';

/**
 * Get delivery by ID
 */
export async function getDeliveryByIdHandler(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const delivery = await getDeliveryById(id, { id: req.user!.id, role: req.user!.role });

    if (!delivery) {
      res.status(404).json({ error: 'Livraison non trouvée' });
      return;
    }

    res.json(delivery);
  } catch (error) {
    next(error);
  }
}

/**
 * List deliveries with pagination and filters
 */
export async function listDeliveriesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = req.query as unknown as DeliveryQueryInput;
    const result = await listDeliveries(query);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * Create a new delivery
 */
export async function createDeliveryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.body as CreateDeliveryInput;
    const userId = (req as any).user?.id || 'system';
    const delivery = await createDelivery(input, userId);
    res.status(201).json(delivery);
  } catch (error) {
    next(error);
  }
}

/**
 * Update delivery (admin)
 */
export async function updateDeliveryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const input = req.body as UpdateDeliveryInput;
    const userId = (req as any).user?.id || 'system';
    const delivery = await updateDelivery(id, input, userId);

    if (!delivery) {
      res.status(404).json({ error: 'Livraison non trouvée' });
      return;
    }

    res.json(delivery);
  } catch (error) {
    next(error);
  }
}

/**
 * Assign agent to delivery
 */
export async function assignAgentHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const input = req.body as AssignAgentInput;
    const userId = (req as any).user?.id || 'system';
    const delivery = await assignAgentToDelivery(id, input, userId);

    if (!delivery) {
      res.status(404).json({ error: 'Livraison non trouvée' });
      return;
    }

    res.json(delivery);
  } catch (error) {
    next(error);
  }
}

/**
 * Update delivery status (agent or admin)
 */
export async function updateDeliveryStatusHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const input = req.body as UpdateDeliveryStatusInput;
    const userId = (req as any).user?.id || 'system';
    const userRole = (req as any).user?.role || 'UNKNOWN';
    const delivery = await updateDeliveryStatus(id, input, userId, userRole);

    if (!delivery) {
      res.status(404).json({ error: 'Livraison non trouvée' });
      return;
    }

    res.json(delivery);
  } catch (error) {
    next(error);
  }
}

/**
 * Create delivery attempt
 */
export async function createAttemptHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const input = req.body as CreateAttemptInput;
    const userId = (req as any).user?.id || 'system';
    const userRole = (req as any).user?.role || 'UNKNOWN';
    const attempt = await createDeliveryAttempt(id, input, userId, userRole);
    res.status(201).json(attempt);
  } catch (error) {
    next(error);
  }
}

/**
 * Confirm delivery with proof
 */
export async function confirmDeliveryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const input = req.body as ConfirmDeliveryInput;
    const userId = (req as any).user?.id || 'system';
    const userRole = (req as any).user?.role || 'UNKNOWN';
    const delivery = await confirmDelivery(id, input, userId, userRole);

    if (!delivery) {
      res.status(404).json({ error: 'Livraison non trouvée' });
      return;
    }

    res.json(delivery);
  } catch (error) {
    next(error);
  }
}

/**
 * Reschedule delivery
 */
export async function rescheduleDeliveryHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const input = req.body as RescheduleDeliveryInput;
    const userId = (req as any).user?.id || 'system';
    const userRole = (req as any).user?.role || 'UNKNOWN';
    const delivery = await rescheduleDelivery(id, input, userId, userRole);

    if (!delivery) {
      res.status(404).json({ error: 'Livraison non trouvée' });
      return;
    }

    res.json(delivery);
  } catch (error) {
    next(error);
  }
}

/**
 * Get delivery history
 */
export async function getDeliveryHistoryHandler(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const query = req.query as unknown as DeliveryHistoryQueryInput;
    const result = await getDeliveryHistory(id, query, { id: req.user!.id, role: req.user!.role });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * Get delivery statistics (admin)
 */
export async function getDeliveryStatsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const stats = await getDeliveryStats();
    res.json(stats);
  } catch (error) {
    next(error);
  }
}

/**
 * Get agent's deliveries (for delivery agent workspace)
 */
export async function getMyDeliveriesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      res.status(401).json({ error: 'Non authentifié' });
      return;
    }

    const query = req.query as unknown as DeliveryQueryInput;
    const result = await getAgentDeliveries(userId, query);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * Create delivery from order (admin/manager)
 */
export async function createDeliveryFromOrderHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { orderId } = req.params;
    const { agentId } = req.body;
    const userId = (req as any).user?.id || 'system';

    if (!agentId) {
      res.status(400).json({ error: 'agentId est requis' });
      return;
    }

    const delivery = await createDeliveryFromOrder(orderId, agentId, userId);

    if (!delivery) {
      res.status(404).json({ error: 'Commande ou colis non trouvée' });
      return;
    }

    res.status(201).json(delivery);
  } catch (error) {
    next(error);
  }
}