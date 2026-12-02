import { Role, UserStatus, User } from '@prisma/client';
import { AuthUser } from '../../types/auth';

/**
 * Types et DTOs pour le module USERS
 */

// ============================================
// DTOs de sortie (sans données sensibles)
// ============================================

export interface UserDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  avatar: string | null;
  role: Role;
  status: UserStatus;
  emailVerified: boolean;
  phoneVerified: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  // Comptages optionnels selon permissions
  _count?: {
    orders: number;
    addresses: number;
    tickets: number;
  };
}

export interface UserDetailDto extends UserDto {
  // Relations détaillées pour admin/direction
  addresses?: AddressDto[];
  recentOrders?: OrderSummaryDto[];
  recentTickets?: TicketSummaryDto[];
  statusHistory?: UserStatusHistoryDto[];
  roleHistory?: UserRoleHistoryDto[];
}

export interface AddressDto {
  id: string;
  label: string;
  firstName: string;
  lastName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  commune: string;
  region: string;
  country: string;
  isDefault: boolean;
  latitude: number | null;
  longitude: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderSummaryDto {
  id: string;
  reference: string;
  status: string;
  total: number;
  createdAt: Date;
}

export interface TicketSummaryDto {
  id: string;
  reference: string;
  category: string;
  status: string;
  priority: string;
  createdAt: Date;
}

export interface UserStatusHistoryDto {
  id: string;
  oldStatus: UserStatus;
  newStatus: UserStatus;
  reason: string;
  changedBy: string;
  changedByUser?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

export interface UserRoleHistoryDto {
  id: string;
  oldRole: Role;
  newRole: Role;
  changedBy: string;
  reason: string | null;
  changedByUser?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

// ============================================
// Pagination et Filtres
// ============================================

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface UserFilters {
  search?: string;           // nom, email, téléphone
  role?: Role;
  status?: UserStatus;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  hasOrders?: boolean;       // clients avec/sans commandes
  dateFrom?: Date;           // createdAt >=
  dateTo?: Date;             // createdAt <=
  sortBy?: UserSortField;
  sortOrder?: 'asc' | 'desc';
}

export type UserSortField = 'createdAt' | 'email' | 'firstName' | 'lastName' | 'role' | 'status' | 'lastLoginAt';

// ============================================
// Inputs pour mutations
// ============================================

export interface UpdateUserInput {
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  avatar?: string | null;
}

export interface UpdateUserStatusInput {
  status: UserStatus;
  reason: string;
}

export interface UpdateUserRoleInput {
  role: Role;
  reason?: string;
}

export interface DeleteUserInput {
  confirm: boolean;
  reason?: string;
}

export interface CreateAddressInput {
  label: string;
  firstName: string;
  lastName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  commune: string;
  region: string;
  country?: string;
  isDefault?: boolean;
  latitude?: number;
  longitude?: number;
}

export interface UpdateAddressInput {
  label?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  line1?: string;
  line2?: string | null;
  city?: string;
  commune?: string;
  region?: string;
  country?: string;
  isDefault?: boolean;
  latitude?: number | null;
  longitude?: number | null;
}

// ============================================
// Export / Bulk Actions
// ============================================

export type ExportFormat = 'csv' | 'xlsx';

export interface ExportUsersInput {
  format: ExportFormat;
  filters: UserFilters;
}

export type BulkActionType = 'updateStatus' | 'updateRole' | 'delete' | 'sendNotification';

export interface BulkActionInput {
  action: BulkActionType;
  userIds: string[];
  data?: {
    status?: UserStatus;
    role?: Role;
    reason?: string;
    notificationTemplate?: string;
  };
  confirm: boolean;
}

export interface BulkActionResult {
  success: number;
  failed: number;
  errors: Array<{ userId: string; error: string }>;
}

// ============================================
// Helpers de conversion
// ============================================

export function toUserDto(user: User, includeCounts = false): UserDto {
  const dto: UserDto = {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    avatar: user.avatar,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };

  if (includeCounts && (user as any)._count) {
    dto._count = {
      orders: (user as any)._count.orders || 0,
      addresses: (user as any)._count.addresses || 0,
      tickets: (user as any)._count.savTickets || 0,
    };
  }

  return dto;
}

export function toUserDetailDto(user: User & {
  addresses?: any[];
  orders?: any[];
  savTickets?: any[];
  statusHistory?: any[];
  roleHistory?: any[];
}): UserDetailDto {
  const dto = toUserDto(user, true) as UserDetailDto;

  if (user.addresses) {
    dto.addresses = user.addresses.map(toAddressDto);
  }

  if (user.orders) {
    dto.recentOrders = user.orders.slice(0, 5).map(o => ({
      id: o.id,
      reference: o.reference,
      status: o.status,
      total: Number(o.total),
      createdAt: o.createdAt,
    }));
  }

  if (user.savTickets) {
    dto.recentTickets = user.savTickets.slice(0, 5).map(t => ({
      id: t.id,
      reference: t.reference,
      category: t.category,
      status: t.status,
      priority: t.priority,
      createdAt: t.createdAt,
    }));
  }

  if (user.statusHistory) {
    dto.statusHistory = user.statusHistory.map(h => ({
      id: h.id,
      oldStatus: h.oldStatus,
      newStatus: h.newStatus,
      reason: h.reason,
      changedBy: h.changedBy,
      changedByUser: h.changedByUser ? {
        id: h.changedByUser.id,
        firstName: h.changedByUser.firstName,
        lastName: h.changedByUser.lastName,
        email: h.changedByUser.email,
      } : undefined,
      metadata: h.metadata,
      createdAt: h.createdAt,
    }));
  }

  if (user.roleHistory) {
    dto.roleHistory = user.roleHistory.map(h => ({
      id: h.id,
      oldRole: h.oldRole,
      newRole: h.newRole,
      changedBy: h.changedBy,
      reason: h.reason,
      changedByUser: h.changedByUser ? {
        id: h.changedByUser.id,
        firstName: h.changedByUser.firstName,
        lastName: h.changedByUser.lastName,
        email: h.changedByUser.email,
      } : undefined,
      metadata: h.metadata,
      createdAt: h.createdAt,
    }));
  }

  return dto;
}

export function toAddressDto(address: any): AddressDto {
  return {
    id: address.id,
    label: address.label,
    firstName: address.firstName,
    lastName: address.lastName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2,
    city: address.city,
    commune: address.commune,
    region: address.region,
    country: address.country,
    isDefault: address.isDefault,
    latitude: address.latitude ? Number(address.latitude) : null,
    longitude: address.longitude ? Number(address.longitude) : null,
    createdAt: address.createdAt,
    updatedAt: address.updatedAt,
  };
}

// ============================================
// Types pour contrôle d'accès
// ============================================

/**
 * Rôles back-office (peuvent accéder à /api/users/*)
 */
export const BACK_OFFICE_ROLES: Role[] = [
  Role.ADMIN,
  Role.DIRECTION,
  Role.LOGISTICS_MANAGER,
  Role.ACCOUNTANT,
  Role.STOCK_MANAGER,
  Role.COMMERCIAL,
  Role.CONSEILLER,
];

/**
 * Rôles qui peuvent voir tous les utilisateurs
 */
export const CAN_VIEW_ALL_USERS: Role[] = [
  Role.ADMIN,
  Role.DIRECTION,
];

/**
 * Rôles qui peuvent gérer les utilisateurs (modifier, statut, rôle, supprimer)
 */
export const CAN_MANAGE_USERS: Role[] = [
  Role.ADMIN,
  Role.DIRECTION,
];

/**
 * Rôles qui peuvent changer les rôles (ADMIN seulement)
 */
export const CAN_CHANGE_ROLES: Role[] = [
  Role.ADMIN,
];

/**
 * Rôles qui peuvent supprimer (ADMIN seulement)
 */
export const CAN_DELETE_USERS: Role[] = [
  Role.ADMIN,
];

/**
 * Rôles qui peuvent exporter
 */
export const CAN_EXPORT_USERS: Role[] = [
  Role.ADMIN,
  Role.DIRECTION,
];

/**
 * Rôles qui peuvent faire des actions groupées
 */
export const CAN_BULK_USERS: Role[] = [
  Role.ADMIN,
];

/**
 * Vérifie si un rôle peut accéder au back-office users
 */
export function canAccessUsersBackOffice(role: Role): boolean {
  return BACK_OFFICE_ROLES.includes(role);
}

/**
 * Vérifie si un rôle peut voir un utilisateur cible
 */
export function canViewUser(
  requesterRole: Role,
  requesterId: string,
  targetUser: Pick<User, 'id' | 'role'>,
  isAssignedClient = false
): boolean {
  // Admin et Direction voient tout (sauf ADMIN pour Direction)
  if (requesterRole === Role.ADMIN) return true;
  if (requesterRole === Role.DIRECTION && targetUser.role !== Role.ADMIN) return true;

  // Commercial/Conseiller voient leurs clients affectés
  if (
    (requesterRole === Role.COMMERCIAL || requesterRole === Role.CONSEILLER) &&
    targetUser.role === Role.CLIENT
  ) {
    return isAssignedClient;
  }

  // Propriétaire de son propre profil
  if (requesterId === targetUser.id) return true;

  return false;
}

/**
 * Vérifie si un rôle peut gérer un utilisateur cible
 */
export function canManageUser(requesterRole: Role, requesterId: string, targetUser: User): boolean {
  // Admin et Direction peuvent gérer
  if (requesterRole === Role.ADMIN) return true;
  if (requesterRole === Role.DIRECTION && targetUser.role !== Role.ADMIN) return true;

  return false;
}

/**
 * Vérifie si un rôle peut assigner un rôle cible
 * Règle : on ne peut assigner que des rôles INFÉRIEURS au sien
 */
export function canAssignRole(requesterRole: Role, targetRole: Role): boolean {
  const hierarchy: Record<Role, number> = {
    [Role.CLIENT]: 0,
    [Role.RELAY_AGENT]: 10,
    [Role.DELIVERY_AGENT]: 10,
    [Role.TECHNICIAN]: 10,
    [Role.CONSEILLER]: 20,
    [Role.COMMERCIAL]: 20,
    [Role.STOCK_MANAGER]: 20,
    [Role.ACCOUNTANT]: 20,
    [Role.TECH_LEAD]: 30,
    [Role.LOGISTICS_MANAGER]: 30,
    [Role.DIRECTION]: 40,
    [Role.ADMIN]: 100,
  };

  return hierarchy[requesterRole] > hierarchy[targetRole];
}