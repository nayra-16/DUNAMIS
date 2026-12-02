import { Request, Response, NextFunction } from 'express';
import { productsService } from './products.service';
import { AuthenticatedRequest } from '../../types/auth';
import { AppError } from '../../middlewares/error-handler';

/**
 * Contrôleur pour la gestion des produits (Back-Office)
 * Endpoints: /api/products
 */
export class ProductsController {
  // ============================================
  // Lecture - Liste et Détail
  // ============================================

  /**
   * GET /api/products
   * Liste paginée des produits avec filtres
   */
  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const {
        page = 1,
        limit = 20,
        search,
        categoryId,
        supplierId,
        brand,
        status,
        isActive,
        isFeatured,
        isNew,
        isBestSeller,
        priceMin,
        priceMax,
        hasPromo,
        sortBy = 'createdAt',
        sortOrder = 'desc',
      } = req.query;

      const filters = {
        search: search as string,
        categoryId: categoryId as string,
        supplierId: supplierId as string,
        brand: brand as string,
        status: status as any,
        isActive:
          !req.user || req.user.role === 'CLIENT'
            ? true
            : isActive === 'true'
              ? true
              : isActive === 'false'
                ? false
                : undefined,
        isFeatured: isFeatured === 'true' ? true : isFeatured === 'false' ? false : undefined,
        isNew: isNew === 'true' ? true : isNew === 'false' ? false : undefined,
        isBestSeller: isBestSeller === 'true' ? true : isBestSeller === 'false' ? false : undefined,
        priceMin: priceMin ? parseFloat(priceMin as string) : undefined,
        priceMax: priceMax ? parseFloat(priceMax as string) : undefined,
        hasPromo: hasPromo === 'true' ? true : hasPromo === 'false' ? false : undefined,
        sortBy: sortBy as any,
        sortOrder: sortOrder as 'asc' | 'desc',
      };

      const pagination = {
        page: Math.max(1, parseInt(page as string) || 1),
        limit: Math.min(100, Math.max(1, parseInt(limit as string) || 20)),
      };

      const result = await productsService.findAll(filters, pagination);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/products/:id
   * Détail d'un produit
   */
  getById = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      const product = await productsService.findById(id);

      res.json({
        success: true,
        data: { product },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/products/slug/:slug
   * Détail d'un produit par slug (pour front-office)
   */
  getBySlug = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { slug } = req.params;

      const product = await productsService.findBySlug(slug);

      if (
        !product ||
        ((!req.user || req.user.role === 'CLIENT') && !product.category?.isActive)
      ) {
        throw new AppError('Produit non trouvé', 404, 'PRODUCT_NOT_FOUND');
      }

      res.json({
        success: true,
        data: { product },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/products/promotions
   * Produits en promotion
   */
  promotions = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { page = 1, limit = 20 } = req.query;

      const result = await productsService.findPromotions({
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

  /**
   * GET /api/products/featured
   * Produits vedettes
   */
  featured = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { limit = 10 } = req.query;

      const products = await productsService.findFeatured(Math.min(50, Math.max(1, parseInt(limit as string) || 10)));

      res.json({
        success: true,
        data: { products },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/products/new
   * Nouveaux produits
   */
  new = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { limit = 10 } = req.query;

      const products = await productsService.findNew(Math.min(50, Math.max(1, parseInt(limit as string) || 10)));

      res.json({
        success: true,
        data: { products },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/products/best-sellers
   * Meilleurs ventes
   */
  bestSellers = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { limit = 10 } = req.query;

      const products = await productsService.findBestSellers(Math.min(50, Math.max(1, parseInt(limit as string) || 10)));

      res.json({
        success: true,
        data: { products },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Création
  // ============================================

  /**
   * POST /api/products
   * Crée un nouveau produit
   */
  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const {
        reference, name, slug, description, shortDescription, basePrice, promoPrice,
        promoStartAt, promoEndAt, categoryId, supplierId, brand, model, sku,
        barcode, weight, dimensions, warrantyMonths, status, isActive, isFeatured,
        isNew, isBestSeller, metaTitle, metaDescription,
      } = req.body;

      const product = await productsService.create(
        {
          reference, name, slug, description, shortDescription, basePrice, promoPrice,
          promoStartAt, promoEndAt, categoryId, supplierId, brand, model, sku,
          barcode, weight, dimensions, warrantyMonths, status, isActive, isFeatured,
          isNew, isBestSeller, metaTitle, metaDescription,
        },
        {
          id: req.userId!,
          role: req.user!.role,
          firstName: req.user!.firstName,
          lastName: req.user!.lastName,
        }
      );

      res.status(201).json({
        success: true,
        message: 'Produit créé avec succès',
        data: { product },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Mise à jour
  // ============================================

  /**
   * PUT /api/products/:id
   * Met à jour un produit
   */
  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const {
        reference, name, slug, description, shortDescription, basePrice, promoPrice,
        promoStartAt, promoEndAt, categoryId, supplierId, brand, model, sku,
        barcode, weight, dimensions, warrantyMonths, status, isActive, isFeatured,
        isNew, isBestSeller, metaTitle, metaDescription,
      } = req.body;

      const product = await productsService.update(id, {
        reference, name, slug, description, shortDescription, basePrice, promoPrice,
        promoStartAt, promoEndAt, categoryId, supplierId, brand, model, sku,
        barcode, weight, dimensions, warrantyMonths, status, isActive, isFeatured,
        isNew, isBestSeller, metaTitle, metaDescription,
      }, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Produit mis à jour',
        data: { product },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Changement de statut
  // ============================================

  /**
   * PATCH /api/products/:id/status
   * Change le statut d'un produit
   */
  updateStatus = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { status, reason } = req.body;

      const product = await productsService.updateStatus(id, { status, reason }, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: `Statut changé vers ${status}`,
        data: { product },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Suppression
  // ============================================

  /**
   * DELETE /api/products/:id
   * Supprime un produit (archive si commandes liées)
   */
  delete = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { confirm } = req.body;

      await productsService.delete(id, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      }, confirm === true);

      res.json({
        success: true,
        message: 'Produit supprimé/archivé',
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Export
  // ============================================

  /**
   * GET /api/products/export
   * Export CSV des produits
   */
  export = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const {
        search, categoryId, supplierId, brand, status, isActive, isFeatured,
        isNew, isBestSeller, priceMin, priceMax, hasPromo,
        sortBy = 'createdAt', sortOrder = 'desc',
      } = req.query;

      const filters = {
        search: search as string,
        categoryId: categoryId as string,
        supplierId: supplierId as string,
        brand: brand as string,
        status: status as any,
        isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
        isFeatured: isFeatured === 'true' ? true : isFeatured === 'false' ? false : undefined,
        isNew: isNew === 'true' ? true : isNew === 'false' ? false : undefined,
        isBestSeller: isBestSeller === 'true' ? true : isBestSeller === 'false' ? false : undefined,
        priceMin: priceMin ? parseFloat(priceMin as string) : undefined,
        priceMax: priceMax ? parseFloat(priceMax as string) : undefined,
        hasPromo: hasPromo === 'true' ? true : hasPromo === 'false' ? false : undefined,
        sortBy: sortBy as any,
        sortOrder: sortOrder as 'asc' | 'desc',
      };

      const csv = await productsService.export(filters, {
        id: req.userId!,
        role: req.user!.role,
      });

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="products-export-${new Date().toISOString().split('T')[0]}.csv"`);
      res.send(csv);
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Actions groupées
  // ============================================

  /**
   * POST /api/products/bulk
   * Actions groupées sur plusieurs produits
   */
  bulkAction = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { productIds, action, data, confirm } = req.body;

      const result = await productsService.bulkAction(
        { productIds, action, data, confirm },
        {
          id: req.userId!,
          role: req.user!.role,
          firstName: req.user!.firstName,
          lastName: req.user!.lastName,
        }
      );

      res.json({
        success: true,
        message: `Action groupée terminée: ${result.success} succès, ${result.failed} échecs`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };
}

export const productsController = new ProductsController();