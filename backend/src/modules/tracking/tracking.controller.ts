import { Request, Response, NextFunction } from 'express';
import {
  getPackageTrackingByOrderId,
  getPackageTrackingByPackageId,
  listPackagesWithTracking,
  createTrackingEvent,
  updateTrackingFromOrder,
  createShipmentTracking,
  updateShipmentTracking,
  getShipmentTrackingByOrderId,
  getTrackingStats,
} from './tracking.service';
import { AuthenticatedRequest } from '../../types/auth';
import {
  TrackingQueryInput,
  CreateTrackingEventInput,
  UpdateTrackingStatusInput,
  CreateShipmentTrackingInput,
  UpdateShipmentTrackingInput,
} from './tracking.validators';

/**
 * Get tracking for a specific order (client)
 * GET /api/tracking/:orderId
 */
export async function getOrderTrackingController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { orderId } = req.params;

    const tracking = await getPackageTrackingByOrderId(orderId, userId, userRole);

    if (!tracking) {
      res.status(404).json({ success: false, message: 'Suivi non trouvé pour cette commande' });
      return;
    }

    res.json({
      success: true,
      data: tracking,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get tracking history for a specific order (client)
 * GET /api/tracking/:orderId/history
 */
export async function getOrderTrackingHistoryController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { orderId } = req.params;

    const tracking = await getPackageTrackingByOrderId(orderId, userId, userRole);

    if (!tracking) {
      res.status(404).json({ success: false, message: 'Suivi non trouvé pour cette commande' });
      return;
    }

    // Return just the events/history
    res.json({
      success: true,
      data: {
        orderId: tracking.orderId,
        orderReference: tracking.orderReference,
        events: tracking.events,
        steps: tracking.steps,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get package tracking by package ID (admin/staff)
 * GET /api/tracking/packages/:packageId
 */
export async function getPackageTrackingController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { packageId } = req.params;

    const tracking = await getPackageTrackingByPackageId(packageId);

    if (!tracking) {
      res.status(404).json({ success: false, message: 'Colis non trouvé' });
      return;
    }

    res.json({
      success: true,
      data: tracking,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * List all packages with tracking (admin)
 * GET /api/tracking/admin
 */
export async function listPackagesTrackingController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const params: TrackingQueryInput = req.query as unknown as TrackingQueryInput;

    const result = await listPackagesWithTracking(params);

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
 * Create tracking event for a package (admin/staff)
 * POST /api/tracking/packages/:packageId/events
 */
export async function createTrackingEventController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { packageId } = req.params;
    const input: CreateTrackingEventInput = req.body;

    const event = await createTrackingEvent(packageId, input, userId);

    res.status(201).json({
      success: true,
      data: event,
      message: 'Événement de suivi créé avec succès',
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('non trouvé')) {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('existe déjà')) {
        res.status(409).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Update tracking status from order ID (admin)
 * PATCH /api/tracking/:orderId/status
 */
export async function updateTrackingStatusController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { orderId } = req.params;
    const input: UpdateTrackingStatusInput = req.body;

    const tracking = await updateTrackingFromOrder(orderId, input, userId);

    if (!tracking) {
      res.status(404).json({ success: false, message: 'Commande non trouvée' });
      return;
    }

    res.json({
      success: true,
      data: tracking,
      message: 'Statut de suivi mis à jour',
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('non trouvée')) {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Create shipment tracking for an order (admin)
 * POST /api/tracking/:orderId/shipment
 */
export async function createShipmentTrackingController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { orderId } = req.params;
    const input: CreateShipmentTrackingInput = req.body;

    const shipment = await createShipmentTracking(orderId, input, userId);

    res.status(201).json({
      success: true,
      data: shipment,
      message: 'Suivi d\'expédition créé avec succès',
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('non trouvée')) {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('existe déjà')) {
        res.status(409).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Update shipment tracking (admin)
 * PATCH /api/tracking/:orderId/shipment
 */
export async function updateShipmentTrackingController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { orderId } = req.params;
    const input: UpdateShipmentTrackingInput = req.body;

    const shipment = await updateShipmentTracking(orderId, input, userId);

    if (!shipment) {
      res.status(404).json({ success: false, message: 'Suivi d\'expédition non trouvé pour cette commande' });
      return;
    }

    res.json({
      success: true,
      data: shipment,
      message: 'Suivi d\'expédition mis à jour',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get shipment tracking by order ID
 * GET /api/tracking/:orderId/shipment
 */
export async function getShipmentTrackingController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { orderId } = req.params;

    const shipment = await getShipmentTrackingByOrderId(orderId);

    if (!shipment) {
      res.status(404).json({ success: false, message: 'Suivi d\'expédition non trouvé pour cette commande' });
      return;
    }

    res.json({
      success: true,
      data: shipment,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get tracking statistics (admin)
 * GET /api/tracking/stats
 */
export async function getTrackingStatsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const stats = await getTrackingStats();

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
}