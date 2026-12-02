import { Request, Response, NextFunction } from 'express';
import { AppError } from './error-handler';
import { AuthenticatedRequest } from '../types/auth';
import { Role } from '@prisma/client';

/**
 * Rôles avec leurs permissions implicites
 * ADMIN a toutes les permissions (*)
 */
const ROLE_HIERARCHY: Record<Role, number> = {
  CLIENT: 0,
  RELAY_AGENT: 10,
  DELIVERY_AGENT: 10,
  TECHNICIAN: 10,
  CONSEILLER: 20,
  COMMERCIAL: 20,
  STOCK_MANAGER: 20,
  ACCOUNTANT: 20,
  TECH_LEAD: 30,
  LOGISTICS_MANAGER: 30,
  DIRECTION: 40,
  ADMIN: 100,
};

/**
 * Permissions par rôle
 */
const ROLE_PERMISSIONS: Record<Role, string[]> = {
  ADMIN: ['*'], // Accès total

  DIRECTION: [
    'read:all',
    'write:reports',
    'read:analytics',
    'manage:users',
    'manage:settings',
    'payments.list',
    'payments.view',
    'payments.refunds.create',
    // Users module
    'users.list',
    'users.view',
    'users.create',
    'users.update',
    'users.updateStatus',
    'users.export',
    // Orders module
    'orders.list',
    'orders.view',
    'orders.create',
    'orders.updateStatus',
    'orders.cancel',
    // Tracking module
    'packages.list',
    'packages.view',
    'packages.update',
    'tracking.view',
    'tracking.update',
    // Products module
    'products.list',
    'products.view',
    'products.create',
    'products.update',
    'products.delete',
    'products.export',
    'categories.list',
    'categories.view',
    'categories.create',
    'categories.update',
    'categories.delete',
    'images.list',
    'images.create',
    'images.update',
    'images.delete',
    'variants.list',
    'variants.create',
    'variants.update',
    'variants.delete',
    // Stock module
    'stock.list',
    'stock.view',
    'stock.create',
    'stock.update',
    'stock.delete',
    'stock.export',
    'stock.import',
    'stock.movements.list',
    'stock.movements.view',
    'stock.movements.create',
    'stock.adjustments.create',
    'stock.reservations.create',
    'stock.reservations.release',
    'stock.transfers.create',
    'stock.physical-inventories.list',
    'stock.physical-inventories.view',
    'stock.physical-inventories.create',
    'stock.physical-inventories.count',
    'stock.physical-inventories.complete',
    'stock.physical-inventories.cancel',
    'stock.alerts.view',
    // Relays module (full management)
    'relays.list',
    'relays.view',
    'relays.create',
    'relays.update',
    'relays.delete',
    'relays.packages.receive',
    'relays.packages.pickup',
    'relays.packages.return',
    'relays.agent.assign',
    'relays.agent.remove',
    // Deliveries module (full management)
    'deliveries.list',
    'deliveries.view',
    'deliveries.create',
    'deliveries.update',
    'deliveries.delete',
    'deliveries.assign',
    'deliveries.status.update',
    'deliveries.attempt.create',
    'deliveries.confirm',
    'deliveries.reschedule',
    'deliveries.history.view',
    'deliveries.stats.view',
    'deliveries.my-deliveries.list',
		    // Cart module (read for support)
		    'cart.list',
		    'cart.view',
  ],

  CONSEILLER: [
    'read:clients',
    'write:orders',
    'read:products',
    'read:categories',
    'write:clients',
    'read:own',
    'write:own',
    // Users module (SERVICE CLIENT)
    'users.list',
    'users.view',
    'users.updateStatus',
    // Products module (read-only)
    'products.list',
    'products.view',
    'categories.list',
    'categories.view',
    'images.list',
    'variants.list',
    // Stock module (read-only)
    'stock.list',
    'stock.view',
    'stock.movements.list',
    'stock.movements.view',
    'stock.alerts.view',
    // Orders module
    'orders.list',
    'orders.view',
    'orders.cancel',
  ],

  COMMERCIAL: [
    'read:products',
    'write:orders',
    'read:clients',
    'read:categories',
    'read:promotions',
    'read:own',
    'write:own',
    // Users module (RESPONSABLE COMMERCIAL)
    'users.list',
    'users.view',
    // Products module (read-only)
    'products.list',
    'products.view',
    'categories.list',
    'categories.view',
    'images.list',
    'variants.list',
    // Stock module (read + reservations for orders)
    'stock.list',
    'stock.view',
    'stock.movements.list',
    'stock.movements.view',
    'stock.reservations.create',
    'stock.reservations.release',
    'stock.alerts.view',
		    // Orders module
		    'orders.list',
		    'orders.view',
		    'orders.cancel',
		    // Cart module (read + reservations for orders)
		    'cart.list',
		    'cart.view',
  ],

  STOCK_MANAGER: [
    'read:products',
    'write:inventory',
    'read:orders',
    'read:categories',
    'write:stock-movements',
    'read:suppliers',
    'read:purchase-orders',
    'read:own',
    'write:own',
    // Users module (GESTIONNAIRE DE STOCK)
    'users.list',
    'users.view',
    // Products module (full management except delete)
    'products.list',
    'products.view',
    'products.create',
    'products.update',
    'categories.list',
    'categories.view',
    'categories.create',
    'categories.update',
    'images.list',
    'images.create',
    'images.update',
    'images.delete',
    'variants.list',
    'variants.create',
    'variants.update',
    'variants.delete',
    // Stock module (full management)
    'stock.list',
    'stock.view',
    'stock.create',
    'stock.update',
    'stock.delete',
    'stock.export',
    'stock.import',
    'stock.movements.list',
    'stock.movements.view',
    'stock.movements.create',
    'stock.adjustments.create',
    'stock.reservations.create',
    'stock.reservations.release',
    'stock.transfers.create',
    'stock.physical-inventories.list',
    'stock.physical-inventories.view',
    'stock.physical-inventories.create',
    'stock.physical-inventories.count',
    'stock.physical-inventories.complete',
    'stock.physical-inventories.cancel',
    'stock.alerts.view',
    // Orders module
    'orders.list',
    'orders.view',
    'orders.cancel',
    // Tracking module
    'packages.list',
    'packages.view',
    'packages.update',
		    // Cart module (full management for stock planning)
		    'cart.list',
		    'cart.view',
  ],

  RELAY_AGENT: [
    'read:packages',
    'write:packages',
    'read:relays',
    'read:handovers',
    'write:handovers',
    'read:own',
    'write:own',
    // Relays module - agent can only manage their own relay
    'relays.view',
    'relays.packages.receive',
    'relays.packages.pickup',
    'relays.packages.return',
  ],

  DELIVERY_AGENT: [
    'read:deliveries',
    'write:deliveries',
    'read:packages',
    'read:own',
    'write:own',
    // Deliveries module - agent can only manage their own deliveries
    'deliveries.list',
    'deliveries.view',
    'deliveries.status.update',
    'deliveries.attempt.create',
    'deliveries.confirm',
    'deliveries.reschedule',
    'deliveries.history.view',
    'deliveries.my-deliveries.list',
    // Tracking module
    'packages.list',
    'packages.view',
    'packages.update',
    'tracking.view',
    'tracking.update',
    // Users module (LIVREUR - lecture seule)
    'users.list',
    'users.view',
  ],

  TECHNICIAN: [
    'read:sav',
    'write:sav',
    'read:products',
    'read:interventions',
    'write:interventions',
    'read:own',
    'write:own',
    // Products module (read-only for SAV)
    'products.list',
    'products.view',
    'categories.list',
    'categories.view',
  ],

  TECH_LEAD: [
    'read:sav',
    'write:sav',
    'manage:technicians',
    'read:products',
    'read:interventions',
    'write:interventions',
    'read:warranties',
    'read:own',
    'write:own',
    // Users module
    'users.list',
    'users.view',
    // Products module (read + manage)
    'products.list',
    'products.view',
    'products.create',
    'products.update',
    'categories.list',
    'categories.view',
    'categories.create',
    'categories.update',
    'images.list',
    'images.create',
    'images.update',
    'variants.list',
    'variants.create',
    'variants.update',
    // Stock module (read + movements)
    'stock.list',
    'stock.view',
    'stock.movements.list',
    'stock.movements.view',
    'stock.movements.create',
    'stock.adjustments.create',
    'stock.alerts.view',
    // Orders and tracking modules
    'orders.list',
    'orders.view',
    'orders.updateStatus',
    'packages.list',
    'packages.view',
    'packages.update',
		    // Cart module (read + movements)
		    'cart.list',
		    'cart.view',
  ],

  LOGISTICS_MANAGER: [
    // Permissions héritées de TECH_LEAD + logistique
    'read:sav',
    'write:sav',
    'manage:technicians',
    'read:products',
    'read:interventions',
    'write:interventions',
    'read:warranties',
    'read:deliveries',
    'write:deliveries',
    'read:packages',
    'read:relays',
    'read:own',
    'write:own',
    // Deliveries module (full management)
    'deliveries.list',
    'deliveries.view',
    'deliveries.create',
    'deliveries.update',
    'deliveries.delete',
    'deliveries.assign',
    'deliveries.status.update',
    'deliveries.attempt.create',
    'deliveries.confirm',
    'deliveries.reschedule',
    'deliveries.history.view',
    'deliveries.stats.view',
    'deliveries.my-deliveries.list',
    // Relays module (full management)
    'relays.list',
    'relays.view',
    'relays.create',
    'relays.update',
    'relays.delete',
    'relays.packages.receive',
    'relays.packages.pickup',
    'relays.packages.return',
    'relays.agent.assign',
    'relays.agent.remove',
    // Users module (RESPONSABLE LOGISTIQUE)
    'users.list',
    'users.view',
    'users.updateStatus',
    // Products module
    'products.list',
    'products.view',
    'categories.list',
    'categories.view',
    'images.list',
    'variants.list',
    // Stock module (full management)
    'stock.list',
    'stock.view',
    'stock.create',
    'stock.update',
    'stock.delete',
    'stock.export',
    'stock.import',
    'stock.movements.list',
    'stock.movements.view',
    'stock.movements.create',
    'stock.adjustments.create',
    'stock.reservations.create',
    'stock.reservations.release',
    'stock.transfers.create',
    'stock.physical-inventories.list',
    'stock.physical-inventories.view',
    'stock.physical-inventories.create',
    'stock.physical-inventories.count',
    'stock.physical-inventories.complete',
    'stock.physical-inventories.cancel',
    'stock.alerts.view',
    // Orders and tracking modules
    'orders.list',
    'orders.view',
    'orders.updateStatus',
    'orders.cancel',
    'packages.list',
    'packages.view',
    'packages.update',
    'tracking.view',
    'tracking.update',
		    // Cart module (full management for logistics)
		    'cart.list',
		    'cart.view',
  ],

  ACCOUNTANT: [
    'read:orders',
    'read:payments',
    'payments.list',
    'payments.view',
    'payments.refunds.create',
    'read:analytics',
    'read:reports',
    'read:own',
    'write:own',
    // Users module (COMPTABLE)
    'users.list',
    'users.view',
    'users.export',
    // Products module (read for pricing/analytics)
    'products.list',
    'products.view',
    'categories.list',
    'categories.view',
    'products.export',
    // Stock module (read for valuation/analytics)
    'stock.list',
    'stock.view',
    'stock.movements.list',
    'stock.movements.view',
    'stock.export',
    'stock.alerts.view',
    // Orders module
    'orders.list',
    'orders.view',
		    // Cart module (read for valuation/analytics)
		    'cart.list',
		    'cart.view',
  ],

  CLIENT: [
    'read:own',
    'write:own',
  ],
};

/**
 * Vérifie si un rôle a un niveau d'accès suffisant
 */
export function hasRoleLevel(userRole: Role, requiredRole: Role): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
}

/**
 * Vérifie si un rôle a une permission spécifique
 */
export function hasPermission(userRole: Role, permission: string): boolean {
  const permissions = ROLE_PERMISSIONS[userRole] || [];
  return permissions.includes('*') || permissions.includes(permission);
}

/**
 * Middleware pour exiger un rôle minimum
 */
export const requireMinRole = (minRole: Role) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;

    if (!authReq.user) {
      throw new AppError('Authentification requise', 401, 'AUTHENTICATION_REQUIRED');
    }

    if (!hasRoleLevel(authReq.user.role, minRole)) {
      throw new AppError(`Rôle minimum requis: ${minRole}`, 403, 'INSUFFICIENT_ROLE');
    }

    next();
  };
};

/**
 * Middleware pour exiger l'un des rôles explicitement autorisés
 */
export const requireRole = (...allowedRoles: Role[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;

    if (!authReq.user) {
      throw new AppError('Authentification requise', 401, 'AUTHENTICATION_REQUIRED');
    }

    const hasAllowedRole = allowedRoles.includes(authReq.user.role);

    if (!hasAllowedRole) {
      throw new AppError(`Rôles autorisés: ${allowedRoles.join(', ')}`, 403, 'INSUFFICIENT_ROLE');
    }

    next();
  };
};

/**
 * Middleware pour exiger une permission spécifique
 */
export const requirePermission = (permission: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;

    if (!authReq.user) {
      throw new AppError('Authentification requise', 401, 'AUTHENTICATION_REQUIRED');
    }

    if (!hasPermission(authReq.user.role, permission)) {
      throw new AppError(`Permission requise: ${permission}`, 403, 'INSUFFICIENT_PERMISSIONS');
    }

    next();
  };
};

/**
 * Middleware pour exiger l'une des permissions
 */
export const requireAnyPermission = (...permissions: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;

    if (!authReq.user) {
      throw new AppError('Authentification requise', 401, 'AUTHENTICATION_REQUIRED');
    }

    const hasAnyPermission = permissions.some(p => hasPermission(authReq.user!.role, p));

    if (!hasAnyPermission) {
      throw new AppError(`Permissions requises (au moins une): ${permissions.join(', ')}`, 403, 'INSUFFICIENT_PERMISSIONS');
    }

    next();
  };
};

/**
 * Middleware pour exiger toutes les permissions
 */
export const requireAllPermissions = (...permissions: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;

    if (!authReq.user) {
      throw new AppError('Authentification requise', 401, 'AUTHENTICATION_REQUIRED');
    }

    const hasAllPermissions = permissions.every(p => hasPermission(authReq.user!.role, p));

    if (!hasAllPermissions) {
      throw new AppError(`Toutes les permissions requises: ${permissions.join(', ')}`, 403, 'INSUFFICIENT_PERMISSIONS');
    }

    next();
  };
};

/**
 * Middleware pour vérifier la propriété de la ressource ou rôle admin
 */
export const requireOwnershipOrRole = (userIdParam: string = 'userId', ...allowedRoles: Role[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;

    if (!authReq.user) {
      throw new AppError('Authentification requise', 401, 'AUTHENTICATION_REQUIRED');
    }

    const targetUserId = req.params[userIdParam];

    // Vérifier si l'utilisateur a un rôle autorisé
    const hasAllowedRole = allowedRoles.some(role => hasRoleLevel(authReq.user!.role, role));

    // Vérifier si c'est sa propre ressource
    const isOwner = authReq.user.id === targetUserId;

    if (!hasAllowedRole && !isOwner) {
      throw new AppError('Accès non autorisé à cette ressource', 403, 'FORBIDDEN');
    }

    next();
  };
};

/**
 * Middleware pour les routes admin seulement
 */
export const requireAdmin = requireRole(Role.ADMIN);

/**
 * Middleware pour les routes staff (admin + direction + managers)
 */
export const requireStaff = requireRole(Role.ADMIN, Role.DIRECTION, Role.TECH_LEAD, Role.STOCK_MANAGER);

/**
 * Middleware pour les routes agents (staff + conseillers, commerciaux, agents relais/livraison, techniciens)
 */
export const requireAgent = requireRole(
  Role.ADMIN,
  Role.DIRECTION,
  Role.TECH_LEAD,
  Role.STOCK_MANAGER,
  Role.CONSEILLER,
  Role.COMMERCIAL,
  Role.RELAY_AGENT,
  Role.DELIVERY_AGENT,
  Role.TECHNICIAN
);

/**
 * Obtient toutes les permissions d'un rôle
 */
export function getRolePermissions(role: Role): string[] {
  return ROLE_PERMISSIONS[role] || [];
}

/**
 * Obtient le niveau hiérarchique d'un rôle
 */
export function getRoleLevel(role: Role): number {
  return ROLE_HIERARCHY[role] || 0;
}

/**
 * Vérifie si un rôle peut gérer un autre rôle
 */
export function canManageRole(managerRole: Role, targetRole: Role): boolean {
  // Un rôle ne peut gérer que des rôles de niveau inférieur
  return ROLE_HIERARCHY[managerRole] > ROLE_HIERARCHY[targetRole];
}

export default {
  requireMinRole,
  requireRole,
  requirePermission,
  requireAnyPermission,
  requireAllPermissions,
  requireOwnershipOrRole,
  requireAdmin,
  requireStaff,
  requireAgent,
  hasRoleLevel,
  hasPermission,
  getRolePermissions,
  getRoleLevel,
  canManageRole,
};