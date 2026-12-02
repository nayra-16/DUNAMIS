import { Request, Response, NextFunction } from 'express';
import { usersService } from './users.service';
import { AuthenticatedRequest } from '../../types/auth';
import { AppError } from '../../middlewares/error-handler';
import { Role, UserStatus } from '@prisma/client';
import { UserEvents, userEventEmitter } from './users.events';
import { UserSortField } from './users.types';

/**
 * Contrôleur pour la gestion des utilisateurs (Back-Office)
 * Endpoints: /api/users/*
 * Accessible uniquement aux rôles staff
 */
export class UsersController {
  // ============================================
  // Lecture - Liste et Détail
  // ============================================

  /**
   * GET /api/users
   * Liste paginée des utilisateurs avec filtres
   */
  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const {
        page = 1,
        limit = 20,
        search,
        role,
        status,
        emailVerified,
        phoneVerified,
        dateFrom,
        dateTo,
        hasOrders,
        sortBy = 'createdAt',
        sortOrder = 'desc',
      } = req.query;

      const filters = {
        search: search as string,
        role: role as Role,
        status: status as UserStatus,
        emailVerified: emailVerified === 'true' ? true : emailVerified === 'false' ? false : undefined,
        phoneVerified: phoneVerified === 'true' ? true : phoneVerified === 'false' ? false : undefined,
        dateFrom: dateFrom ? new Date(dateFrom as string) : undefined,
        dateTo: dateTo ? new Date(dateTo as string) : undefined,
        hasOrders: hasOrders === 'true' ? true : hasOrders === 'false' ? false : undefined,
        sortBy: sortBy as UserSortField,
        sortOrder: sortOrder as 'asc' | 'desc',
      };

      const pagination = {
        page: Math.max(1, parseInt(page as string) || 1),
        limit: Math.min(100, Math.max(1, parseInt(limit as string) || 20)),
      };

      const result = await usersService.findAll(filters, pagination, {
        id: req.userId!,
        role: req.user!.role,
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
   * GET /api/users/:id
   * Détail d'un utilisateur
   */
  getById = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      const user = await usersService.findById(id, {
        id: req.userId!,
        role: req.user!.role,
      });

      res.json({
        success: true,
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Création (Staff)
  // ============================================

  /**
   * POST /api/users
   * Crée un utilisateur staff (ADMIN/DIRECTION)
   */
  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email, password, firstName, lastName, phone, role, status } = req.body;

      const user = await usersService.createStaff(
        { email, password, firstName, lastName, phone, role, status },
        {
          id: req.userId!,
          role: req.user!.role,
          firstName: req.user!.firstName,
          lastName: req.user!.lastName,
        }
      );

      res.status(201).json({
        success: true,
        message: 'Utilisateur créé avec succès',
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Mise à jour profil
  // ============================================

  /**
   * PUT /api/users/:id
   * Met à jour les informations de base d'un utilisateur
   */
  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { firstName, lastName, phone, avatar } = req.body;

      const user = await usersService.update(id, { firstName, lastName, phone, avatar }, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Utilisateur mis à jour',
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Changement Statut
  // ============================================

  /**
   * PATCH /api/users/:id/status
   * Change le statut d'un utilisateur
   */
  updateStatus = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { status, reason } = req.body;

      const user = await usersService.updateStatus(id, { status, reason }, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: `Statut changé vers ${status}`,
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Changement Rôle (ADMIN seulement)
  // ============================================

  /**
   * PATCH /api/users/:id/role
   * Change le rôle d'un utilisateur (ADMIN seulement)
   */
  updateRole = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { role, reason } = req.body;

      const user = await usersService.updateRole(id, { role, reason }, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: `Rôle changé vers ${role}`,
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Suppression (Soft Delete)
  // ============================================

  /**
   * DELETE /api/users/:id
   * Supprime un utilisateur (soft delete - ADMIN seulement)
   */
  delete = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { confirm, reason } = req.body;

      await usersService.delete(id, { confirm, reason }, {
        id: req.userId!,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      });

      res.json({
        success: true,
        message: 'Utilisateur supprimé (soft delete)',
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Historiques
  // ============================================

  /**
   * GET /api/users/:id/history/status
   * Historique des changements de statut
   */
  getStatusHistory = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { page = 1, limit = 20 } = req.query;

      const result = await usersService.getStatusHistory(id, {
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
   * GET /api/users/:id/history/role
   * Historique des changements de rôle
   */
  getRoleHistory = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { page = 1, limit = 20 } = req.query;

      const result = await usersService.getRoleHistory(id, {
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
   * GET /api/users/:id/history/audit
   * Audit logs d'un utilisateur
   */
  getAuditLogs = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { page = 1, limit = 20 } = req.query;

      const result = await usersService.getAuditLogs(id, {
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
  // Export
  // ============================================

  /**
   * GET /api/users/export
   * Export CSV des utilisateurs
   */
  export = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const {
        search,
        role,
        status,
        emailVerified,
        phoneVerified,
        dateFrom,
        dateTo,
        hasOrders,
        sortBy = 'createdAt',
        sortOrder = 'desc',
      } = req.query;

      const filters = {
        search: search as string,
        role: role as Role,
        status: status as UserStatus,
        emailVerified: emailVerified === 'true' ? true : emailVerified === 'false' ? false : undefined,
        phoneVerified: phoneVerified === 'true' ? true : phoneVerified === 'false' ? false : undefined,
        dateFrom: dateFrom ? new Date(dateFrom as string) : undefined,
        dateTo: dateTo ? new Date(dateTo as string) : undefined,
        hasOrders: hasOrders === 'true' ? true : hasOrders === 'false' ? false : undefined,
        sortBy: sortBy as UserSortField,
        sortOrder: sortOrder as 'asc' | 'desc',
      };

      const csv = await usersService.export(filters, {
        id: req.userId!,
        role: req.user!.role,
      });

      // Définir les headers pour téléchargement CSV
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="users-export-${new Date().toISOString().split('T')[0]}.csv"`);
      res.send(csv);
    } catch (error) {
      next(error);
    }
  };

  // ============================================
  // Actions Groupées
  // ============================================

  /**
   * POST /api/users/bulk
   * Actions groupées sur plusieurs utilisateurs
   */
  bulkAction = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userIds, action, data, confirm } = req.body;

      const result = await usersService.bulkAction(
        { userIds, action, data, confirm },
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

export const usersController = new UsersController();