import { Request, Response, NextFunction } from 'express';
import { categoriesService } from './categories.service';
import { AuthenticatedRequest } from '../../types/auth';
import { AppError } from '../../middlewares/error-handler';

/**
 * Contrôleur pour la gestion des catégories (Back-Office)
 * Endpoints: /api/categories
 */
export class CategoriesController {
  /**
   * GET /api/categories
   * Liste paginée des catégories avec filtres
   */
  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const {
        page = 1,
        limit = 20,
        search,
        parentId,
        isActive,
        sortBy = 'sortOrder',
        sortOrder = 'asc',
      } = req.query;

      const filters = {
        search: search as string,
        parentId: parentId as string | null,
        isActive:
          !req.user || req.user.role === 'CLIENT'
            ? true
            : isActive === 'true'
              ? true
              : isActive === 'false'
                ? false
                : undefined,
        sortBy: sortBy as any,
        sortOrder: sortOrder as 'asc' | 'desc',
      };

      const pagination = {
        page: Math.max(1, parseInt(page as string) || 1),
        limit: Math.min(100, Math.max(1, parseInt(limit as string) || 20)),
      };

      const result = await categoriesService.findAll(filters, pagination);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/categories/tree
   * Arborescence des catégories (pour menus)
   */
  tree = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { includeInactive } = req.query;

      const canViewInactive = req.user && req.user.role !== 'CLIENT';
      const categories = await categoriesService.findTree(
        canViewInactive && includeInactive === 'true'
      );

      res.json({
        success: true,
        data: { categories },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/categories/:id
   * Détail d'une catégorie
   */
  getById = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      const category = await categoriesService.findById(id);

      res.json({
        success: true,
        data: { category },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/categories/slug/:slug
   * Détail d'une catégorie par slug
   */
  getBySlug = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { slug } = req.params;

      const category = await categoriesService.findBySlug(slug);
      if ((!req.user || req.user.role === 'CLIENT') && !category.isActive) {
        throw new AppError('Catégorie non trouvée', 404, 'CATEGORY_NOT_FOUND');
      }

      res.json({
        success: true,
        data: { category },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/categories/:id/products
   * Catégorie avec ses produits
   */
  getWithProducts = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { page = 1, limit = 20 } = req.query;

      const result = await categoriesService.findWithProducts(id, {
        page: Math.max(1, parseInt(page as string) || 1),
        limit: Math.min(100, Math.max(1, parseInt(limit as string) || 20)),
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Création
  // ============================================

  /**
   * POST /api/categories
   * Crée une nouvelle catégorie
   */
  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name, slug, description, image, icon, parentId, sortOrder, isActive } = req.body;

      const category = await categoriesService.create(
        { name, slug, description, image, icon, parentId, sortOrder, isActive },
        {
          id: req.userId!,
          role: req.user!.role,
          firstName: req.user!.firstName,
          lastName: req.user!.lastName,
        }
      );

      res.status(201).json({
        success: true,
        message: 'Catégorie créée avec succès',
        data: { category },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Mise à jour
  // ============================================

  /**
   * PUT /api/categories/:id
   * Met à jour une catégorie
   */
  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { name, slug, description, image, icon, parentId, sortOrder, isActive } = req.body;

      const category = await categoriesService.update(id, { name, slug, description, image, icon, parentId, sortOrder, isActive }, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Catégorie mise à jour',
        data: { category },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Activation / Désactivation
  // ============================================

  /**
   * PATCH /api/categories/:id/activate
   * Active une catégorie
   */
  activate = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      const category = await categoriesService.activate(id, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Catégorie activée',
        data: { category },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * PATCH /api/categories/:id/deactivate
   * Désactive une catégorie
   */
  deactivate = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      const category = await categoriesService.deactivate(id, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Catégorie désactivée',
        data: { category },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Suppression
  // ============================================

  /**
   * DELETE /api/categories/:id
   * Supprime une catégorie (seulement si vide)
   */
  delete = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      await categoriesService.delete(id, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Catégorie supprimée',
      });
    } catch (error) {
      next(error);
    }
  };
}

export const categoriesController = new CategoriesController();