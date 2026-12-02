import { NextFunction, Response } from 'express';
import { AppError } from '../../middlewares/error-handler';
import { AuthenticatedRequest } from '../../types/auth';
import {
  addFavoriteSchema,
  favoriteProductParamSchema,
} from './favorites.validators';
import { favoritesService } from './favorites.service';

export class FavoritesController {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Authentification requise', 401, 'AUTH_REQUIRED');
      }

      const favorites = await favoritesService.list(req.user.id);
      res.json({ success: true, data: { favorites } });
    } catch (error) {
      next(error);
    }
  }

  async add(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Authentification requise', 401, 'AUTH_REQUIRED');
      }

      const validation = addFavoriteSchema.safeParse({ body: req.body });
      if (!validation.success) {
        throw new AppError('Données invalides', 400, 'VALIDATION_ERROR', validation.error.flatten());
      }

      const favorite = await favoritesService.add(req.user.id, validation.data.body);
      res.status(201).json({ success: true, data: { favorite } });
    } catch (error) {
      next(error);
    }
  }

  async remove(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Authentification requise', 401, 'AUTH_REQUIRED');
      }

      const validation = favoriteProductParamSchema.safeParse({ params: req.params });
      if (!validation.success) {
        throw new AppError('ID produit invalide', 400, 'VALIDATION_ERROR', validation.error.flatten());
      }

      const { productId } = validation.data.params;
      await favoritesService.remove(req.user.id, productId);
      res.json({ success: true, data: { productId } });
    } catch (error) {
      next(error);
    }
  }
}

export const favoritesController = new FavoritesController();
