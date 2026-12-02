import { Request, Response, NextFunction } from 'express';
import { imagesService } from './images.service';
import { AuthenticatedRequest } from '../../types/auth';
import { AppError } from '../../middlewares/error-handler';

/**
 * Contrôleur pour la gestion des images produits (Back-Office)
 * Endpoints: /api/products/:productId/images
 */
export class ImagesController {
  // ============================================
  // Lecture
  // ============================================

  /**
   * GET /api/products/:productId/images
   * Liste les images d'un produit
   */
  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;

      const images = await imagesService.findByProductId(productId);

      res.json({
        success: true,
        data: { images },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/products/:productId/images/primary
   * Récupère l'image principale d'un produit
   */
  getPrimary = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;

      const image = await imagesService.getPrimaryImage(productId);

      if (!image) {
        throw new AppError('Aucune image principale', 404, 'NO_PRIMARY_IMAGE');
      }

      res.json({
        success: true,
        data: { image },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/products/:productId/images/:id
   * Récupère une image par ID
   */
  getById = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      const image = await imagesService.findById(id);

      res.json({
        success: true,
        data: { image },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Création
  // ============================================

  /**
   * POST /api/products/:productId/images
   * Ajoute une image à un produit
   */
  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;
      const { url, alt, sortOrder, isPrimary } = req.body;

      const image = await imagesService.create({ productId, url, alt, sortOrder, isPrimary }, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.status(201).json({
        success: true,
        message: 'Image ajoutée',
        data: { image },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/products/:productId/images/batch
   * Ajoute plusieurs images d'un coup
   */
  createBatch = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;
      const { images } = req.body;

      if (!Array.isArray(images) || images.length === 0) {
        throw new AppError('Au moins une image requise', 400, 'IMAGES_REQUIRED');
      }

      if (images.length > 20) {
        throw new AppError('Maximum 20 images par requête', 400, 'TOO_MANY_IMAGES');
      }

      const createdImages = await imagesService.createMultiple(productId, images, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.status(201).json({
        success: true,
        message: `${createdImages.length} image(s) ajoutée(s)`,
        data: { images: createdImages },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Mise à jour
  // ============================================

  /**
   * PUT /api/products/:productId/images/:id
   * Met à jour une image
   */
  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { url, alt, sortOrder, isPrimary } = req.body;

      const image = await imagesService.update(id, { url, alt, sortOrder, isPrimary }, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Image mise à jour',
        data: { image },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * PATCH /api/products/:productId/images/reorder
   * Réorganise l'ordre des images
   */
  reorder = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;
      const { images } = req.body;

      if (!Array.isArray(images) || images.length === 0) {
        throw new AppError('Données de réorganisation requises', 400, 'REORDER_DATA_REQUIRED');
      }

      const reordered = await imagesService.reorder({ images }, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Ordre des images mis à jour',
        data: { images: reordered },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * PATCH /api/products/:productId/images/primary
   * Définit une image comme principale
   */
  setPrimary = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;
      const { imageId } = req.body;

      if (!imageId) {
        throw new AppError('ID image requis', 400, 'IMAGE_ID_REQUIRED');
      }

      const image = await imagesService.setPrimary(imageId, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Image principale définie',
        data: { image },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Suppression
  // ============================================

  /**
   * DELETE /api/products/:productId/images/:id
   * Supprime une image
   */
  delete = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      await imagesService.delete(id, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Image supprimée',
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * DELETE /api/products/:productId/images
   * Supprime toutes les images d'un produit
   */
  deleteAll = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productId } = req.params;

      const count = await imagesService.deleteAllByProductId(productId, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: `${count} image(s) supprimée(s)`,
      });
    } catch (error) {
      next(error);
    }
  };
}

export const imagesController = new ImagesController();