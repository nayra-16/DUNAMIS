import { Request, Response, NextFunction } from 'express';
import { characteristicsService } from './characteristics.service';
import { AuthenticatedRequest } from '../../types/auth';
import { AppError } from '../../middlewares/error-handler';

/**
 * Contrôleur pour la gestion des caractéristiques produits (Back-Office)
 * Endpoints: /api/products/:productId/characteristics
 */
export class CharacteristicsController {
  // ============================================
  // Lecture
  // ============================================

  /**
   * GET /api/products/:productId/characteristics
   * Liste les caractéristiques d'un produit
   */
  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;

      const characteristics = await characteristicsService.findByProductId(productId);

      res.json({
        success: true,
        data: { characteristics },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/products/:productId/characteristics/grouped
   * Caractéristiques groupées par groupe
   */
  grouped = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;

      const grouped = await characteristicsService.findGroupedByProductId(productId);

      res.json({
        success: true,
        data: { grouped },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/products/:productId/characteristics/:id
   * Récupère une caractéristique par ID
   */
  getById = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      const characteristic = await characteristicsService.findById(id);

      res.json({
        success: true,
        data: { characteristic },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Création
  // ============================================

  /**
   * POST /api/products/:productId/characteristics
   * Crée une nouvelle caractéristique
   */
  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;
      const { name, value, group, sortOrder } = req.body;

      const characteristic = await characteristicsService.create({ productId, name, value, group, sortOrder }, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.status(201).json({
        success: true,
        message: 'Caractéristique créée avec succès',
        data: { characteristic },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/products/:productId/characteristics/batch
   * Crée plusieurs caractéristiques d'un coup
   */
  createBatch = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;
      const { characteristics } = req.body;

      if (!Array.isArray(characteristics) || characteristics.length === 0) {
        throw new AppError('Au moins une caractéristique requise', 400, 'CHARACTERISTICS_REQUIRED');
      }

      if (characteristics.length > 50) {
        throw new AppError('Maximum 50 caractéristiques par requête', 400, 'TOO_MANY_CHARACTERISTICS');
      }

      const created = await characteristicsService.createMultiple(productId, characteristics, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.status(201).json({
        success: true,
        message: `${created.length} caractéristique(s) créée(s)`,
        data: { characteristics: created },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Mise à jour
  // ============================================

  /**
   * PUT /api/products/:productId/characteristics/:id
   * Met à jour une caractéristique
   */
  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { name, value, group, sortOrder } = req.body;

      const characteristic = await characteristicsService.update(id, { name, value, group, sortOrder }, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Caractéristique mise à jour',
        data: { characteristic },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Suppression
  // ============================================

  /**
   * DELETE /api/products/:productId/characteristics/:id
   * Supprime une caractéristique
   */
  delete = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      await characteristicsService.delete(id, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Caractéristique supprimée',
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * DELETE /api/products/:productId/characteristics
   * Supprime toutes les caractéristiques d'un produit
   */
  deleteAll = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;

      const count = await characteristicsService.deleteAllByProductId(productId, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: `${count} caractéristique(s) supprimée(s)`,
      });
    } catch (error) {
      next(error);
    }
  };
}

export const characteristicsController = new CharacteristicsController();