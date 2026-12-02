import { PrismaClient, User, Role, UserStatus, UserStatusHistory, UserRoleHistory, Address, Order, SavTicket } from '@prisma/client';
import { AppError } from '../../middlewares/error-handler';
import { hashPassword } from '../../utils/encryption';
import { generateReference } from '../../utils/helpers';
import {
  UserDto,
  UserDetailDto,
  UserFilters,
  PaginationParams,
  PaginatedResult,
  UpdateUserInput,
  UpdateUserStatusInput,
  UpdateUserRoleInput,
  DeleteUserInput,
  CreateAddressInput,
  ExportUsersInput,
  BulkActionInput,
  BulkActionResult,
  BACK_OFFICE_ROLES,
  CAN_VIEW_ALL_USERS,
  CAN_MANAGE_USERS,
  CAN_CHANGE_ROLES,
  CAN_DELETE_USERS,
  CAN_EXPORT_USERS,
  CAN_BULK_USERS,
  canAssignRole,
  canViewUser,
  canManageUser,
  toUserDto,
  toUserDetailDto,
} from './users.types';
import { UserEvents, userEventEmitter } from './users.events';

const prisma = new PrismaClient();

/**
 * Service principal de gestion des utilisateurs (Back-Office)
 */
export class UsersService {
  // ============================================
  // Lecture - Liste et Détail
  // ============================================

  /**
   * Liste paginée des utilisateurs avec filtres et contrôle d'accès
   */
  async findAll(
    filters: UserFilters,
    pagination: PaginationParams,
    requester: { id: string; role: Role }
  ): Promise<PaginatedResult<UserDto>> {
    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const assignedClientIds =
      requester.role === Role.COMMERCIAL || requester.role === Role.CONSEILLER
        ? await this.getAssignedClientIds(requester.id)
        : undefined;

    // Construire la requête de base
    const where = this.buildWhereClause(filters, requester, assignedClientIds);

    // Exécuter requêtes en parallèle
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [filters.sortBy || 'createdAt']: filters.sortOrder || 'desc' },
        include: {
          _count: {
            select: {
              orders: true,
              addresses: true,
              savTickets: true,
            },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    // Filtrer selon permissions (post-query pour les cas complexes)
    const filteredUsers = users.filter(user =>
      canViewUser(
        requester.role,
        requester.id,
        user,
        assignedClientIds?.includes(user.id) ?? false
      )
    );

    return {
      data: filteredUsers.map(u => toUserDto(u, true)),
      meta: {
        page,
        limit,
        total: filteredUsers.length, // Note: pour pagination exacte, faudrait compter après filtre
        totalPages: Math.ceil(filteredUsers.length / limit),
      },
    };
  }

  /**
   * Construire la clause WHERE selon filtres et permissions
   */
  private buildWhereClause(
    filters: UserFilters,
    requester: { id: string; role: Role },
    assignedClientIds?: string[]
  ): any {
    const where: any = {};

    // Recherche textuelle
    if (filters.search) {
      where.OR = [
        { email: { contains: filters.search, mode: 'insensitive' } },
        { firstName: { contains: filters.search, mode: 'insensitive' } },
        { lastName: { contains: filters.search, mode: 'insensitive' } },
        { phone: { contains: filters.search } },
      ];
    }

    // Filtres exacts
    if (filters.role) where.role = filters.role;
    if (filters.status) where.status = filters.status;
    if (filters.emailVerified !== undefined) where.emailVerified = filters.emailVerified;
    if (filters.phoneVerified !== undefined) where.phoneVerified = filters.phoneVerified;

    // Filtre date
    if (filters.dateFrom || filters.dateTo) {
      where.createdAt = {};
      if (filters.dateFrom) where.createdAt.gte = filters.dateFrom;
      if (filters.dateTo) where.createdAt.lte = filters.dateTo;
    }

    // Filtre hasOrders
    if (filters.hasOrders !== undefined) {
      if (filters.hasOrders) {
        where.orders = { some: {} };
      } else {
        where.orders = { none: {} };
      }
    }

    // Contrôle d'accès selon rôle demandeur
    if (!CAN_VIEW_ALL_USERS.includes(requester.role)) {
      // Commercial/Conseiller : seulement leurs clients affectés
      if (requester.role === Role.COMMERCIAL || requester.role === Role.CONSEILLER) {
        where.role = Role.CLIENT;
        where.id = { in: assignedClientIds ?? [] };
      } else {
        // Autres staff : seulement propre profil
        where.id = requester.id;
      }
    } else if (requester.role === Role.DIRECTION) {
      // Direction : tout sauf ADMIN
      where.role = { not: Role.ADMIN };
    }
    // ADMIN : pas de filtre supplémentaire (voit tout)

    return where;
  }

  /**
   * Récupère les IDs des clients affectés à un commercial/conseiller
   */
  private async getAssignedClientIds(staffId: string): Promise<string[]> {
    const assignedTickets = await prisma.supportTicket.findMany({
      where: { assigneeId: staffId },
      select: { userId: true },
      distinct: ['userId'],
    });

    return assignedTickets.map(ticket => ticket.userId);
  }

  /**
   * Détail d'un utilisateur par ID avec vérification permissions
   */
  async findById(id: string, requester: { id: string; role: Role }): Promise<UserDetailDto> {
    const targetUser = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    });

    if (!targetUser) {
      throw new AppError('Utilisateur non trouvé', 404, 'USER_NOT_FOUND');
    }

    const assignedClientIds =
      targetUser.role === Role.CLIENT &&
      (requester.role === Role.COMMERCIAL || requester.role === Role.CONSEILLER)
        ? await this.getAssignedClientIds(requester.id)
        : [];

    if (
      !canViewUser(
        requester.role,
        requester.id,
        targetUser,
        assignedClientIds.includes(targetUser.id)
      )
    ) {
      throw new AppError('Accès non autorisé à cet utilisateur', 403, 'FORBIDDEN');
    }

    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        addresses: true,
        orders: {
          take: 10,
          orderBy: { createdAt: 'desc' },
        },
        savTickets: {
          take: 10,
          orderBy: { createdAt: 'desc' },
        },
        statusHistory: {
          take: 20,
          orderBy: { createdAt: 'desc' },
          include: { changedByUser: true },
        },
        roleHistory: {
          take: 20,
          orderBy: { createdAt: 'desc' },
          include: { changedByUser: true },
        },
        _count: {
          select: {
            orders: true,
            addresses: true,
            savTickets: true,
          },
        },
      },
    });

    if (!user) throw new AppError('Utilisateur non trouvé', 404, 'USER_NOT_FOUND');

    return toUserDetailDto(user);
  }

  // ============================================
  // Création (Staff seulement)
  // ============================================

  /**
   * Crée un utilisateur staff (admin/direction seulement)
   */
  async createStaff(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    role: Role;
    status?: UserStatus;
  }, requester: { id: string; role: Role; firstName: string; lastName: string }): Promise<UserDto> {
    // Vérifier permissions
    if (!CAN_MANAGE_USERS.includes(requester.role)) {
      throw new AppError('Permission insuffisante pour créer un utilisateur', 403, 'INSUFFICIENT_PERMISSIONS');
    }

    // Vérifier hiérarchie rôle
    if (!canAssignRole(requester.role, data.role)) {
      throw new AppError(`Impossible d'assigner le rôle ${data.role} (hiérarchie insuffisante)`, 403, 'ROLE_HIERARCHY_VIOLATION');
    }

    // Vérifier email unique
    const existingEmail = await prisma.user.findUnique({ where: { email: data.email.toLowerCase() } });
    if (existingEmail) {
      throw new AppError('Un compte avec cet email existe déjà', 409, 'EMAIL_ALREADY_EXISTS');
    }

    // Vérifier téléphone unique si fourni
    if (data.phone) {
      const existingPhone = await prisma.user.findUnique({ where: { phone: data.phone } });
      if (existingPhone) {
        throw new AppError('Un compte avec ce numéro de téléphone existe déjà', 409, 'PHONE_ALREADY_EXISTS');
      }
    }

    // Hasher mot de passe
    const passwordHash = await hashPassword(data.password);

    // Créer utilisateur
    const user = await prisma.user.create({
      data: {
        email: data.email.toLowerCase(),
        passwordHash,
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        phone: data.phone,
        role: data.role,
        status: data.status ?? UserStatus.ACTIVE,
        emailVerified: false,
        phoneVerified: false,
      },
    });

    // Créer panier pour le staff (au cas où)
    await prisma.cart.create({ data: { userId: user.id } });

    // Événement
    UserEvents.created({
      userId: user.id,
      actorId: requester.id,
      actorRole: requester.role,
      actorName: `${requester.firstName} ${requester.lastName}`,
      userEmail: user.email,
      userFirstName: user.firstName,
      userLastName: user.lastName,
    });

    return toUserDto(user);
  }

  // ============================================
  // Mise à jour
  // ============================================

  /**
   * Met à jour les informations de base d'un utilisateur
   */
  async update(id: string, data: UpdateUserInput, requester: { id: string; role: Role; firstName: string; lastName: string }): Promise<UserDto> {
    const targetUser = await prisma.user.findUnique({ where: { id } });

    if (!targetUser) {
      throw new AppError('Utilisateur non trouvé', 404, 'USER_NOT_FOUND');
    }

    // Vérifier permissions
    if (!canManageUser(requester.role, requester.id, targetUser)) {
      throw new AppError('Permission insuffisante pour modifier cet utilisateur', 403, 'INSUFFICIENT_PERMISSIONS');
    }

    // Vérifier téléphone unique si modifié
    if (data.phone && data.phone !== targetUser.phone) {
      const existingPhone = await prisma.user.findFirst({
        where: { phone: data.phone, NOT: { id } },
      });
      if (existingPhone) {
        throw new AppError('Ce numéro de téléphone est déjà utilisé', 409, 'PHONE_ALREADY_EXISTS');
      }
    }

    // Mettre à jour
    const user = await prisma.user.update({
      where: { id },
      data: {
        firstName: data.firstName?.trim(),
        lastName: data.lastName?.trim(),
        phone: data.phone,
        avatar: data.avatar,
      },
    });

    // Événement
    UserEvents.updated({
      userId: user.id,
      actorId: requester.id,
      actorRole: requester.role,
      actorName: `${requester.firstName} ${requester.lastName}`,
      userEmail: user.email,
      userFirstName: user.firstName,
      userLastName: user.lastName,
      metadata: { updatedFields: Object.keys(data) },
    });

    return toUserDto(user);
  }

  // ============================================
  // Changement Statut
  // ============================================

  /**
   * Change le statut d'un utilisateur
   */
  async updateStatus(
    id: string,
    input: UpdateUserStatusInput,
    requester: { id: string; role: Role; firstName: string; lastName: string }
  ): Promise<UserDto> {
    const targetUser = await prisma.user.findUnique({ where: { id } });

    if (!targetUser) {
      throw new AppError('Utilisateur non trouvé', 404, 'USER_NOT_FOUND');
    }

    // Vérifier permissions
    if (!canManageUser(requester.role, requester.id, targetUser)) {
      throw new AppError('Permission insuffisante pour changer le statut', 403, 'INSUFFICIENT_PERMISSIONS');
    }

    // Empêcher auto-modification
    if (targetUser.id === requester.id) {
      throw new AppError('Impossible de modifier votre propre statut', 403, 'SELF_MODIFICATION_FORBIDDEN');
    }

    const { status, reason } = input;
    const oldStatus = targetUser.status;

    // Vérifier transition valide
    this.validateStatusTransition(oldStatus, status);

    // Protection dernier ADMIN si suppression
    if (status === UserStatus.DELETED && targetUser.role === Role.ADMIN) {
      await this.preventLastAdminDeletion(targetUser);
    }

    // Transaction pour atomicité
    const user = await prisma.$transaction(async (tx) => {
      // Mettre à jour statut
      const updated = await tx.user.update({
        where: { id },
        data: { status },
      });

      // Créer entrée historique
      await tx.userStatusHistory.create({
        data: {
          userId: id,
          oldStatus,
          newStatus: status,
          reason,
          changedBy: requester.id,
          metadata: {
            ipAddress: 'N/A', // Sera rempli par le controller
            userAgent: 'N/A',
            endpoint: '/api/users/:id/status',
          },
        },
      });

      return updated;
    });

    // Événement
    UserEvents.statusChanged({
      userId: user.id,
      actorId: requester.id,
      actorRole: requester.role,
      actorName: `${requester.firstName} ${requester.lastName}`,
      oldStatus,
      newStatus: status,
      reason,
      userEmail: user.email,
      userFirstName: user.firstName,
      userLastName: user.lastName,
    });

    return toUserDto(user);
  }

  /**
   * Valide les transitions de statut
   */
  private validateStatusTransition(oldStatus: UserStatus, newStatus: UserStatus): void {
    if (oldStatus === newStatus) {
      throw new AppError('Le statut est déjà celui demandé', 400, 'SAME_STATUS');
    }

    const validTransitions: Record<UserStatus, UserStatus[]> = {
      [UserStatus.ACTIVE]: [UserStatus.SUSPENDED, UserStatus.DELETED],
      [UserStatus.SUSPENDED]: [UserStatus.ACTIVE, UserStatus.DELETED],
      [UserStatus.PENDING_VERIFICATION]: [UserStatus.ACTIVE, UserStatus.SUSPENDED, UserStatus.DELETED],
      [UserStatus.DELETED]: [], // Aucune transition possible depuis DELETED
    };

    if (!validTransitions[oldStatus]?.includes(newStatus)) {
      throw new AppError(
        `Transition invalide : ${oldStatus} → ${newStatus}`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }
  }

  /**
   * Empêche la suppression du dernier ADMIN
   */
  private async preventLastAdminDeletion(targetUser: User): Promise<void> {
    if (targetUser.role === Role.ADMIN) {
      const adminCount = await prisma.user.count({
        where: { role: Role.ADMIN, status: { not: UserStatus.DELETED } },
      });
      if (adminCount <= 1) {
        throw new AppError(
          'Impossible de supprimer le dernier administrateur',
          403,
          'LAST_ADMIN_PROTECTION'
        );
      }
    }
  }

  // ============================================
  // Changement Rôle
  // ============================================

  /**
   * Change le rôle d'un utilisateur (ADMIN seulement)
   */
  async updateRole(
    id: string,
    input: UpdateUserRoleInput,
    requester: { id: string; role: Role; firstName: string; lastName: string }
  ): Promise<UserDto> {
    const targetUser = await prisma.user.findUnique({ where: { id } });

    if (!targetUser) {
      throw new AppError('Utilisateur non trouvé', 404, 'USER_NOT_FOUND');
    }

    // Vérifier permissions (ADMIN seulement)
    if (!CAN_CHANGE_ROLES.includes(requester.role)) {
      throw new AppError('Seul un administrateur peut changer les rôles', 403, 'INSUFFICIENT_PERMISSIONS');
    }

    // Empêcher auto-promotion
    if (targetUser.id === requester.id) {
      throw new AppError('Impossible de modifier votre propre rôle', 403, 'SELF_MODIFICATION_FORBIDDEN');
    }

    const { role, reason } = input;
    const oldRole = targetUser.role;

    // Vérifier hiérarchie
    if (!canAssignRole(requester.role, role)) {
      throw new AppError(`Impossible d'assigner le rôle ${role} (hiérarchie insuffisante)`, 403, 'ROLE_HIERARCHY_VIOLATION');
    }

    // Transaction
    const user = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: { role },
      });

      // Historique
      await tx.userRoleHistory.create({
        data: {
          userId: id,
          oldRole,
          newRole: role,
          changedBy: requester.id,
          reason,
          metadata: {
            ipAddress: 'N/A',
            userAgent: 'N/A',
            endpoint: '/api/users/:id/role',
          },
        },
      });

      return updated;
    });

    // Événement
    UserEvents.roleChanged({
      userId: user.id,
      actorId: requester.id,
      actorRole: requester.role,
      actorName: `${requester.firstName} ${requester.lastName}`,
      oldRole,
      newRole: role,
      reason,
      userEmail: user.email,
      userFirstName: user.firstName,
      userLastName: user.lastName,
    });

    return toUserDto(user);
  }

  // ============================================
  // Suppression (Soft Delete)
  // ============================================

  /**
   * Supprime un utilisateur (soft delete - ADMIN seulement)
   */
  async delete(id: string, input: DeleteUserInput, requester: { id: string; role: Role; firstName: string; lastName: string }): Promise<void> {
    if (!input.confirm) {
      throw new AppError('Confirmation requise pour la suppression', 400, 'CONFIRMATION_REQUIRED');
    }

    const targetUser = await prisma.user.findUnique({ where: { id } });

    if (!targetUser) {
      throw new AppError('Utilisateur non trouvé', 404, 'USER_NOT_FOUND');
    }

    // Vérifier permissions
    if (!CAN_DELETE_USERS.includes(requester.role)) {
      throw new AppError('Seul un administrateur peut supprimer un utilisateur', 403, 'INSUFFICIENT_PERMISSIONS');
    }

    // Empêcher auto-suppression
    if (targetUser.id === requester.id) {
      throw new AppError('Impossible de vous supprimer vous-même', 403, 'SELF_DELETION_FORBIDDEN');
    }

    // Protection dernier ADMIN
    await this.preventLastAdminDeletion(targetUser);

    // Déjà supprimé ?
    if (targetUser.status === UserStatus.DELETED) {
      throw new AppError('Utilisateur déjà supprimé', 400, 'ALREADY_DELETED');
    }

    // Soft delete : mettre statut DELETED + révoquer tokens
    await prisma.$transaction(async (tx) => {
      // Statut DELETED
      await tx.user.update({
        where: { id },
        data: { status: UserStatus.DELETED },
      });

      // Révoquer tous les refresh tokens
      await tx.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      // Historique statut
      await tx.userStatusHistory.create({
        data: {
          userId: id,
          oldStatus: targetUser.status,
          newStatus: UserStatus.DELETED,
          reason: input.reason ?? 'Suppression par administrateur',
          changedBy: requester.id,
          metadata: {
            ipAddress: 'N/A',
            userAgent: 'N/A',
            endpoint: '/api/users/:id',
          },
        },
      });
    });

    // Événement
    UserEvents.deleted({
      userId: id,
      actorId: requester.id,
      actorRole: requester.role,
      actorName: `${requester.firstName} ${requester.lastName}`,
      reason: input.reason,
      userEmail: targetUser.email,
      userFirstName: targetUser.firstName,
      userLastName: targetUser.lastName,
    });
  }

  // ============================================
  // Historiques
  // ============================================

  /**
   * Historique des changements de statut
   */
  async getStatusHistory(id: string, pagination: PaginationParams): Promise<PaginatedResult<UserStatusHistory>> {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new AppError('Utilisateur non trouvé', 404, 'USER_NOT_FOUND');
    }

    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const [history, total] = await Promise.all([
      prisma.userStatusHistory.findMany({
        where: { userId: id },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { changedByUser: true },
      }),
      prisma.userStatusHistory.count({ where: { userId: id } }),
    ]);

    return {
      data: history,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /**
   * Historique des changements de rôle
   */
  async getRoleHistory(id: string, pagination: PaginationParams): Promise<PaginatedResult<UserRoleHistory>> {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new AppError('Utilisateur non trouvé', 404, 'USER_NOT_FOUND');
    }

    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const [history, total] = await Promise.all([
      prisma.userRoleHistory.findMany({
        where: { userId: id },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { changedByUser: true },
      }),
      prisma.userRoleHistory.count({ where: { userId: id } }),
    ]);

    return {
      data: history,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /**
   * Audit logs (utilise le modèle existant)
   */
  async getAuditLogs(id: string, pagination: PaginationParams): Promise<PaginatedResult<any>> {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new AppError('Utilisateur non trouvé', 404, 'USER_NOT_FOUND');
    }

    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where: { entity: 'User', entityId: id },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.auditLog.count({ where: { entity: 'User', entityId: id } }),
    ]);

    return {
      data: logs,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ============================================
  // Export / Bulk
  // ============================================

  /**
   * Export CSV des utilisateurs
   */
  async export(filters: UserFilters, requester: { id: string; role: Role }): Promise<string> {
    // Vérifier permissions
    if (!CAN_EXPORT_USERS.includes(requester.role)) {
      throw new AppError('Permission insuffisante pour l\'export', 403, 'INSUFFICIENT_PERMISSIONS');
    }

    const where = await this.buildWhereClause(filters, requester);

    const users = await prisma.user.findMany({
      where,
      orderBy: { [filters.sortBy || 'createdAt']: filters.sortOrder || 'desc' },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        role: true,
        status: true,
        emailVerified: true,
        phoneVerified: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Générer CSV
    const headers = [
      'ID', 'Email', 'Prénom', 'Nom', 'Téléphone', 'Rôle', 'Statut',
      'Email vérifié', 'Téléphone vérifié', 'Dernière connexion', 'Créé le', 'Modifié le'
    ];

    const rows = users.map(u => [
      u.id,
      u.email,
      u.firstName,
      u.lastName,
      u.phone || '',
      u.role,
      u.status,
      u.emailVerified ? 'Oui' : 'Non',
      u.phoneVerified ? 'Oui' : 'Non',
      u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : '',
      new Date(u.createdAt).toISOString(),
      new Date(u.updatedAt).toISOString(),
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');

    return csv;
  }

  /**
   * Actions groupées
   */
  async bulkAction(input: BulkActionInput, requester: { id: string; role: Role; firstName: string; lastName: string }): Promise<BulkActionResult> {
    // Vérifier permissions
    if (!CAN_BULK_USERS.includes(requester.role)) {
      throw new AppError('Seul un administrateur peut effectuer des actions groupées', 403, 'INSUFFICIENT_PERMISSIONS');
    }

    if (!input.confirm) {
      throw new AppError('Confirmation requise pour les actions groupées', 400, 'CONFIRMATION_REQUIRED');
    }

    const result: BulkActionResult = { success: 0, failed: 0, errors: [] };

    for (const userId of input.userIds) {
      try {
        const targetUser = await prisma.user.findUnique({ where: { id: userId } });
        if (!targetUser) {
          result.failed++;
          result.errors.push({ userId, error: 'Utilisateur non trouvé' });
          continue;
        }

        // Vérifier permissions sur chaque utilisateur
        if (!canManageUser(requester.role, requester.id, targetUser)) {
          result.failed++;
          result.errors.push({ userId, error: 'Permission insuffisante pour cet utilisateur' });
          continue;
        }

        switch (input.action) {
          case 'updateStatus':
            if (!input.data?.status) throw new Error('Statut requis');
            await this.updateStatus(userId, { status: input.data.status, reason: input.data.reason || 'Action groupée' }, requester);
            break;

          case 'updateRole':
            if (!input.data?.role) throw new Error('Rôle requis');
            if (!canAssignRole(requester.role, input.data.role)) {
              throw new Error(`Hiérarchie insuffisante pour assigner ${input.data.role}`);
            }
            await this.updateRole(userId, { role: input.data.role, reason: input.data.reason }, requester);
            break;

          case 'delete':
            await this.delete(userId, { confirm: true, reason: input.data?.reason }, requester);
            break;

          case 'sendNotification':
            // Pour futur module notifications
            console.log(`📧 Notification à envoyer à ${userId}:`, input.data?.notificationTemplate);
            break;
        }

        result.success++;
      } catch (error) {
        result.failed++;
        result.errors.push({ userId, error: error instanceof Error ? error.message : 'Erreur inconnue' });
      }
    }

    return result;
  }
}

export const usersService = new UsersService();