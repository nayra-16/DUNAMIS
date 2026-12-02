import { Request, Response, NextFunction } from 'express';
import { addressesService } from './addresses.service';
import { AuthenticatedRequest } from '../../types/auth';
import { AppError } from '../../middlewares/error-handler';
import { UserEvents } from './users.events';

/**
 * Contrôleur pour la gestion des adresses (côté client)
 * Endpoints: /api/users/me/addresses
 */
export class AddressesController {
  /**
   * GET /api/users/me/addresses
   * Liste mes adresses
   */
  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId!;

      const addresses = await addressesService.findByUserId(userId);

      res.json({
        success: true,
        data: { addresses },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/users/me/addresses/default
   * Récupère mon adresse par défaut
   */
  getDefault = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId!;

      const address = await addressesService.getDefault(userId);

      if (!address) {
        throw new AppError('Aucune adresse par défaut', 404, 'NO_DEFAULT_ADDRESS');
      }

      res.json({
        success: true,
        data: { address },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/users/me/addresses
   * Ajoute une adresse
   */
  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId!;
      const {
        label, firstName, lastName, phone, line1, line2, neighborhood,
        deliveryInstructions, city, commune, region, country, isDefault, latitude, longitude,
      } = req.body;

      const address = await addressesService.create(userId, {
        label,
        firstName,
        lastName,
        phone,
        line1,
        line2,
        neighborhood,
        deliveryInstructions,
        city,
        commune,
        region,
        country,
        isDefault,
        latitude,
        longitude,
      });

      // Émettre événement
      UserEvents.addressAdded({
        userId,
        actorId: userId,
        actorRole: req.user!.role,
        addressId: address.id,
        addressLabel: address.label,
        isDefault: address.isDefault,
        userEmail: req.user!.email,
        userFirstName: req.user!.firstName,
        userLastName: req.user!.lastName,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });

      res.status(201).json({
        success: true,
        message: 'Adresse ajoutée',
        data: { address },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * PUT /api/users/me/addresses/:id
   * Modifie une adresse
   */
  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId!;
      const { id } = req.params;
      const {
        label, firstName, lastName, phone, line1, line2, neighborhood,
        deliveryInstructions, city, commune, region, country, isDefault, latitude, longitude,
      } = req.body;

      const address = await addressesService.update(id, userId, {
        label,
        firstName,
        lastName,
        phone,
        line1,
        line2,
        neighborhood,
        deliveryInstructions,
        city,
        commune,
        region,
        country,
        isDefault,
        latitude,
        longitude,
      });

      // Émettre événement
      UserEvents.addressUpdated({
        userId,
        actorId: userId,
        actorRole: req.user!.role,
        addressId: address.id,
        addressLabel: address.label,
        userEmail: req.user!.email,
        userFirstName: req.user!.firstName,
        userLastName: req.user!.lastName,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });

      res.json({
        success: true,
        message: 'Adresse modifiée',
        data: { address },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * PATCH /api/users/me/addresses/:id/default
   * Définit une adresse comme par défaut
   */
  setDefault = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId!;
      const { id } = req.params;

      const address = await addressesService.setDefault(id, userId);

      // Émettre événement
      UserEvents.addressSetDefault({
        userId,
        actorId: userId,
        actorRole: req.user!.role,
        addressId: address.id,
        addressLabel: address.label,
        userEmail: req.user!.email,
        userFirstName: req.user!.firstName,
        userLastName: req.user!.lastName,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });

      res.json({
        success: true,
        message: 'Adresse définie par défaut',
        data: { address },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * DELETE /api/users/me/addresses/:id
   * Supprime une adresse
   */
  delete = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId!;
      const { id } = req.params;

      // Récupérer l'adresse avant suppression pour l'événement
      const address = await addressesService.findById(id, userId);

      await addressesService.delete(id, userId);

      // Émettre événement
      UserEvents.addressDeleted({
        userId,
        actorId: userId,
        actorRole: req.user!.role,
        addressId: id,
        addressLabel: address.label,
        userEmail: req.user!.email,
        userFirstName: req.user!.firstName,
        userLastName: req.user!.lastName,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });

      res.json({
        success: true,
        message: 'Adresse supprimée',
      });
    } catch (error) {
      next(error);
    }
  };
}

export const addressesController = new AddressesController();