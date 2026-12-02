import { Request, Response, NextFunction } from 'express';
import { variantsService } from './variants.service';
import { AuthenticatedRequest } from '../../types/auth';
import { AppError } from '../../middlewares/error-handler';

/**
 * Contrôleur pour la gestion des variantes produits (Back-Office)
 * Endpoints: /api/products/:productId/variants
 */
export class VariantsController {
  // ============================================
  // Lecture
  // ============================================

  /**
   * GET /api/products/:productId/variants
   * Liste les variantes d'un produit
   */
  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;
      const { activeOnly } = req.query;

      const variants = await variantsService.findByProductId(productId, activeOnly === 'true');

      res.json({
        success: true,
        data: { variants },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/products/:productId/variants/:id
   * Récupère une variante par ID
   */
  getById = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      const variant = await variantsService.findById(id);

      res.json({
        success: true,
        data: { variant },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/products/:productId/variants/sku/:sku
   * Récupère une variante par SKU
   */
  getBySku = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { sku } = req.params;

      const variant = await variantsService.findBySku(sku);

      if (!variant) {
        throw new AppError('Variante non trouvée', 404, 'VARIANT_NOT_FOUND');
      }

      res.json({
        success: true,
        data: { variant },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Création
  // ============================================

  /**
   * POST /api/products/:productId/variants
   * Crée une nouvelle variante
   */
  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;
      const { name, value, sku, priceAdjustment, stock, isActive } = req.body;

      const variant = await variantsService.create({ productId, name, value, sku, priceAdjustment, stock, isActive }, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.status(201).json({
        success: true,
        message: 'Variante créée avec succès',
        data: { variant },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/products/:productId/variants/batch
   * Crée plusieurs variantes d'un coup
   */
  createBatch = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;
      const { variants } = req.body;

      if (!Array.isArray(variants) || variants.length === 0) {
        throw new AppError('Au moins une variante requise', 400, 'VARIANTS_REQUIRED');
      }

      if (variants.length > 50) {
        throw new AppError('Maximum 50 variantes par requête', 400, 'TOO_MANY_VARIANTS');
      }

      const createdVariants = await variantsService.createMultiple(productId, variants, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.status(201).json({
        success: true,
        message: `${createdVariants.length} variante(s) créée(s)`,
        data: { variants: createdVariants },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Mise à jour
  // ============================================

  /**
   * PUT /api/products/:productId/variants/:id
   * Met à jour une variante
   */
  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { name, value, sku, priceAdjustment, stock, isActive } = req.body;

      const variant = await variantsService.update(id, { name, value, sku, priceAdjustment, stock, isActive }, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Variante mise à jour',
        data: { variant },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Gestion du stock
  // ============================================

  /**
   * PATCH /api/products/:productId/variants/:id/stock/increment
   * Incrémente le stock d'une variante
   */
  incrementStock = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { quantity } = req.body;

      if (typeof quantity !== 'number' || quantity <= 0) {
        throw new AppError('Quantité invalide (doit être un nombre positif)', 400, 'INVALID_QUANTITY');
      }

      const actor = {
        id: req.user!.id,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      };

      const variant = await variantsService.incrementStock(id, quantity, actor);

      res.json({
        success: true,
        message: `Stock incrémenté de ${quantity}`,
        data: { variant },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * PATCH /api/products/:productId/variants/:id/stock/decrement
   * Décrémente le stock d'une variante
   */
  decrementStock = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { quantity } = req.body;

      if (typeof quantity !== 'number' || quantity <= 0) {
        throw new AppError('Quantité invalide (doit être un nombre positif)', 400, 'INVALID_QUANTITY');
      }

      const actor = {
        id: req.user!.id,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      };

      const variant = await variantsService.decrementStock(id, quantity, actor);

      res.json({
        success: true,
        message: `Stock décrémenté de ${quantity}`,
        data: { variant },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * PATCH /api/products/:productId/variants/:id/stock
   * Définit le stock d'une variante
   */
  setStock = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { stock } = req.body;

      if (typeof stock !== 'number' || stock < 0) {
        throw new AppError('Stock invalide (doit être un nombre >= 0)', 400, 'INVALID_STOCK');
      }

      const actor = {
        id: req.user!.id,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      };

      const variant = await variantsService.setStock(id, stock, actor);

      res.json({
        success: true,
        message: `Stock défini à ${stock}`,
        data: { variant },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Suppression
  // ============================================

  /**
   * DELETE /api/products/:productId/variants/:id
   * Supprime une variante (désactive si commandes liées)
   */
  delete = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      await variantsService.delete(id, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Variante supprimée/désactivée',
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * DELETE /api/products/:productId/variants
   * Supprime toutes les variantes d'un produit
   */
  deleteAll = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;

      const count = await variantsService.deleteAllByProductId(productId, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: `${count} variante(s) supprimée(s), les autres désactivées`,
      });
    } catch (error) {
      next(error);
    }
  };
}

export const variantsController = new VariantsController();