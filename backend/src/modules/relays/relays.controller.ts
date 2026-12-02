import { Request, Response, NextFunction } from 'express';
import {
  getRelayPointById,
  getRelayPointByCode,
  listRelayPoints,
  createRelayPoint,
  updateRelayPoint,
  deleteRelayPoint,
  activateRelayPoint,
  deactivateRelayPoint,
  getRelayPackages,
  receivePackageAtRelay,
  pickupPackageFromRelay,
  returnPackageToRelay,
  getRelayHistory,
  searchNearbyRelays,
  getRelayStats,
  getRelayPointByUserId,
  checkUserIsRelayAgent,
  assignAgentToRelay,
  removeAgentFromRelay,
} from './relays.service';
import { AuthenticatedRequest } from '../../types/auth';
import { AppError } from '../../middlewares/error-handler';
import {
  RelayQueryInput,
  CreateRelayPointInput,
  UpdateRelayPointInput,
  ReceivePackageInput,
  PickupPackageInput,
  RelayPackageQueryInput,
  RelaySearchInput,
  RelayHistoryQueryInput,
} from './relays.validators';

/**
 * Get relay point by ID (admin/staff)
 * GET /api/relays/:id
 */
export async function getRelayPointController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const relay = await getRelayPointById(id);

    if (!relay) {
      res.status(404).json({ success: false, message: 'Point relais non trouvé' });
      return;
    }

    res.json({
      success: true,
      data: relay,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get relay point by code (public)
 * GET /api/relays/code/:code
 */
export async function getRelayPointByCodeController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { code } = req.params;

    const relay = await getRelayPointByCode(code);

    if (!relay) {
      res.status(404).json({ success: false, message: 'Point relais non trouvé' });
      return;
    }

    res.json({
      success: true,
      data: relay,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * List relay points (admin/staff)
 * GET /api/relays
 */
export async function listRelayPointsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const params: RelayQueryInput = req.query as unknown as RelayQueryInput;

    const result = await listRelayPoints(params);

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
 * Create relay point (admin)
 * POST /api/relays
 */
export async function createRelayPointController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const input: CreateRelayPointInput = req.body;

    const relay = await createRelayPoint(input, userId);

    res.status(201).json({
      success: true,
      data: relay,
      message: 'Point relais créé avec succès',
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('existe déjà')) {
        res.status(409).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Update relay point (admin)
 * PATCH /api/relays/:id
 */
export async function updateRelayPointController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { id } = req.params;
    const input: UpdateRelayPointInput = req.body;

    const relay = await updateRelayPoint(id, input, userId);

    if (!relay) {
      res.status(404).json({ success: false, message: 'Point relais non trouvé' });
      return;
    }

    res.json({
      success: true,
      data: relay,
      message: 'Point relais mis à jour avec succès',
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('existe déjà')) {
        res.status(409).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Delete relay point (admin)
 * DELETE /api/relays/:id
 */
export async function deleteRelayPointController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { id } = req.params;
    const force = req.query.force === 'true';

    const result = await deleteRelayPoint(id, userId, force);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('Impossible de supprimer')) {
        res.status(409).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('non trouvé')) {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Activate relay point (admin)
 * POST /api/relays/:id/activate
 */
export async function activateRelayPointController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const relay = await activateRelayPoint(id, userId);

    if (!relay) {
      res.status(404).json({ success: false, message: 'Point relais non trouvé' });
      return;
    }

    res.json({
      success: true,
      data: relay,
      message: 'Point relais activé avec succès',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Deactivate relay point (admin)
 * POST /api/relays/:id/deactivate
 */
export async function deactivateRelayPointController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const relay = await deactivateRelayPoint(id, userId);

    if (!relay) {
      res.status(404).json({ success: false, message: 'Point relais non trouvé' });
      return;
    }

    res.json({
      success: true,
      data: relay,
      message: 'Point relais désactivé avec succès',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get packages at a relay point (admin/relay agent)
 * GET /api/relays/:id/packages
 */
export async function getRelayPackagesController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { id } = req.params;
    const params: RelayPackageQueryInput = req.query as unknown as RelayPackageQueryInput;

    // Check if relay agent is accessing their own relay
    const isRelayAgent = userRole === 'RELAY_AGENT';
    if (isRelayAgent) {
      const isAgent = await checkUserIsRelayAgent(userId, id);
      if (!isAgent) {
        res.status(403).json({ success: false, message: 'Accès non autorisé à ce point relais' });
        return;
      }
    }

    const result = await getRelayPackages(id, params);

    res.json({
      success: true,
      data: result.data,
      meta: result.meta,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('non trouvé')) {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Receive package at relay point (relay agent)
 * POST /api/relays/:id/packages/:packageId/receive
 */
export async function receivePackageAtRelayController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { id, packageId } = req.params;
    const input: ReceivePackageInput = req.body;

    // Check if relay agent is accessing their own relay
    const isRelayAgent = userRole === 'RELAY_AGENT';
    if (isRelayAgent) {
      const isAgent = await checkUserIsRelayAgent(userId, id);
      if (!isAgent) {
        res.status(403).json({ success: false, message: 'Accès non autorisé à ce point relais' });
        return;
      }
    }

    const pkg = await receivePackageAtRelay(id, packageId, input, userId);

    res.status(201).json({
      success: true,
      data: pkg,
      message: 'Colis réceptionné avec succès',
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('non trouvé')) {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('invalide') || error.message.includes('capacité') || error.message.includes('déjà assigné') || error.message.includes('statut')) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('n\'est pas actif')) {
        res.status(409).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Pickup package from relay point (relay agent)
 * POST /api/relays/:id/packages/:packageId/pickup
 */
export async function pickupPackageFromRelayController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { id, packageId } = req.params;
    const input: PickupPackageInput = req.body;

    // Check if relay agent is accessing their own relay
    const isRelayAgent = userRole === 'RELAY_AGENT';
    if (isRelayAgent) {
      const isAgent = await checkUserIsRelayAgent(userId, id);
      if (!isAgent) {
        res.status(403).json({ success: false, message: 'Accès non autorisé à ce point relais' });
        return;
      }
    }

    const pkg = await pickupPackageFromRelay(id, packageId, input, userId);

    res.json({
      success: true,
      data: pkg,
      message: 'Colis remis au client avec succès',
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('non trouvé')) {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('invalide') || error.message.includes('expiré') || error.message.includes('statut')) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('n\'est pas au point relais')) {
        res.status(409).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Return package from relay point (relay agent/admin)
 * POST /api/relays/:id/packages/:packageId/return
 */
export async function returnPackageFromRelayController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { id, packageId } = req.params;
    const input = req.body as { reason?: string };

    // Check if relay agent is accessing their own relay
    const isRelayAgent = userRole === 'RELAY_AGENT';
    if (isRelayAgent) {
      const isAgent = await checkUserIsRelayAgent(userId, id);
      if (!isAgent) {
        res.status(403).json({ success: false, message: 'Accès non autorisé à ce point relais' });
        return;
      }
    }

    const pkg = await returnPackageToRelay(id, packageId, input, userId);

    res.json({
      success: true,
      data: pkg,
      message: 'Colis marqué comme retourné',
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('non trouvé')) {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('n\'est pas au point relais')) {
        res.status(409).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Get relay history (admin/relay agent)
 * GET /api/relays/:id/history
 */
export async function getRelayHistoryController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { id } = req.params;
    const params: RelayHistoryQueryInput = req.query as unknown as RelayHistoryQueryInput;

    // Check if relay agent is accessing their own relay
    const isRelayAgent = userRole === 'RELAY_AGENT';
    if (isRelayAgent) {
      const isAgent = await checkUserIsRelayAgent(userId, id);
      if (!isAgent) {
        res.status(403).json({ success: false, message: 'Accès non autorisé à ce point relais' });
        return;
      }
    }

    const result = await getRelayHistory(id, params);

    res.json({
      success: true,
      data: result.data,
      meta: result.meta,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('non trouvé')) {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Search nearby relays (public/client)
 * GET /api/relays/search
 */
export async function searchNearbyRelaysController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const params: RelaySearchInput = req.query as unknown as RelaySearchInput;

    const relays = await searchNearbyRelays(params);

    res.json({
      success: true,
      data: relays,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get relay statistics (admin)
 * GET /api/relays/stats
 */
export async function getRelayStatsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const stats = await getRelayStats();

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get my relay point (relay agent)
 * GET /api/relays/me
 */
export async function getMyRelayPointController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;

    const relay = await getRelayPointByUserId(userId);

    if (!relay) {
      res.status(404).json({ success: false, message: 'Aucun point relais assigné' });
      return;
    }

    res.json({
      success: true,
      data: relay,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Assign agent to relay point (admin)
 * POST /api/relays/:id/agent
 */
export async function assignAgentToRelayController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const assignedBy = req.user!.id;
    const { id } = req.params;
    const { userId } = req.body;

    if (!userId) {
      res.status(400).json({ success: false, message: 'userId requis' });
      return;
    }

    const result = await assignAgentToRelay(id, userId, assignedBy);

    res.status(201).json({
      success: true,
      data: result,
      message: 'Agent assigné au point relais avec succès',
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('non trouvé')) {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      if (error.message.includes('déjà assigné') || error.message.includes('doit avoir le rôle')) {
        res.status(400).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}

/**
 * Remove agent from relay point (admin)
 * DELETE /api/relays/:id/agent/:userId
 */
export async function removeAgentFromRelayController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id, userId } = req.params;

    const result = await removeAgentFromRelay(id, userId);

    res.json({
      success: true,
      data: result,
      message: 'Agent retiré du point relais',
    });
  } catch (error) {
    next(error);
  }
}