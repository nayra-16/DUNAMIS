import crypto from 'crypto';
import { Role, UserStatus, NotificationChannel } from '@prisma/client';

/**
 * Système d'événements pour le module USERS
 * Préparé pour intégration future avec le module NOTIFICATIONS
 */

// ============================================
// Types d'événements
// ============================================

export enum UserEventType {
  // Cycle de vie utilisateur
  USER_CREATED = 'user.created',
  USER_UPDATED = 'user.updated',
  USER_DELETED = 'user.deleted',

  // Statut compte
  USER_STATUS_CHANGED = 'user.status_changed',
  USER_SUSPENDED = 'user.suspended',
  USER_REACTIVATED = 'user.reactivated',
  USER_SOFT_DELETED = 'user.soft_deleted',

  // Rôle
  USER_ROLE_CHANGED = 'user.role_changed',

  // Adresses
  ADDRESS_ADDED = 'user.address_added',
  ADDRESS_UPDATED = 'user.address_updated',
  ADDRESS_DELETED = 'user.address_deleted',
  ADDRESS_SET_DEFAULT = 'user.address_set_default',

  // Authentification (événements importants)
  PASSWORD_CHANGED = 'user.password_changed',
  EMAIL_VERIFIED = 'user.email_verified',
  PHONE_VERIFIED = 'user.phone_verified',
}

// ============================================
// Priorités
// ============================================

export type EventPriority = 'low' | 'normal' | 'high' | 'urgent';

const EVENT_PRIORITY: Record<UserEventType, EventPriority> = {
  [UserEventType.USER_CREATED]: 'normal',
  [UserEventType.USER_UPDATED]: 'low',
  [UserEventType.USER_DELETED]: 'high',
  [UserEventType.USER_STATUS_CHANGED]: 'high',
  [UserEventType.USER_SUSPENDED]: 'urgent',
  [UserEventType.USER_REACTIVATED]: 'normal',
  [UserEventType.USER_SOFT_DELETED]: 'high',
  [UserEventType.USER_ROLE_CHANGED]: 'high',
  [UserEventType.ADDRESS_ADDED]: 'low',
  [UserEventType.ADDRESS_UPDATED]: 'low',
  [UserEventType.ADDRESS_DELETED]: 'normal',
  [UserEventType.ADDRESS_SET_DEFAULT]: 'low',
  [UserEventType.PASSWORD_CHANGED]: 'high',
  [UserEventType.EMAIL_VERIFIED]: 'normal',
  [UserEventType.PHONE_VERIFIED]: 'normal',
};

// ============================================
// Canaux suggérés par événement
// ============================================

const EVENT_CHANNELS: Record<UserEventType, NotificationChannel[]> = {
  [UserEventType.USER_CREATED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [UserEventType.USER_UPDATED]: [NotificationChannel.IN_APP],
  [UserEventType.USER_DELETED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [UserEventType.USER_STATUS_CHANGED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL, NotificationChannel.SMS],
  [UserEventType.USER_SUSPENDED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL, NotificationChannel.SMS, NotificationChannel.WHATSAPP],
  [UserEventType.USER_REACTIVATED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [UserEventType.USER_SOFT_DELETED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [UserEventType.USER_ROLE_CHANGED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [UserEventType.ADDRESS_ADDED]: [NotificationChannel.IN_APP],
  [UserEventType.ADDRESS_UPDATED]: [NotificationChannel.IN_APP],
  [UserEventType.ADDRESS_DELETED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [UserEventType.ADDRESS_SET_DEFAULT]: [NotificationChannel.IN_APP],
  [UserEventType.PASSWORD_CHANGED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL, NotificationChannel.SMS],
  [UserEventType.EMAIL_VERIFIED]: [NotificationChannel.IN_APP],
  [UserEventType.PHONE_VERIFIED]: [NotificationChannel.IN_APP, NotificationChannel.SMS],
};

// ============================================
// Payload d'événement
// ============================================

export interface UserEventPayload {
  // Métadonnées événement
  eventId: string;
  type: UserEventType;
  timestamp: Date;

  // Utilisateur concerné
  userId: string;

  // Acteur (qui a fait l'action)
  actorId: string;
  actorRole: Role;
  actorName?: string;

  // Données spécifiques
  data: {
    // Changement statut
    oldStatus?: UserStatus;
    newStatus?: UserStatus;
    reason?: string;

    // Changement rôle
    oldRole?: Role;
    newRole?: Role;

    // Adresse
    addressId?: string;
    addressLabel?: string;
    isDefault?: boolean;

    // Métadonnées contextuelles
    ipAddress?: string;
    userAgent?: string;
    endpoint?: string;
    metadata?: Record<string, unknown>;
  };

  // Pour le module NOTIFICATIONS futur
  suggestedChannels: NotificationChannel[];
  priority: EventPriority;

  // Contexte additionnel pour le template de notification
  notificationContext?: {
    userEmail?: string;
    userFirstName?: string;
    userLastName?: string;
    actorFirstName?: string;
    actorLastName?: string;
  };
}

// ============================================
// Émetteur d'événements (Simple EventEmitter)
// ============================================

type EventListener = (payload: UserEventPayload) => void | Promise<void>;

class UserEventEmitter {
  private listeners: Map<UserEventType, EventListener[]> = new Map();
  private globalListeners: EventListener[] = [];

  /**
   * Émet un événement
   */
  emit(payload: UserEventPayload): void {
    // Log pour debug / audit
    console.log(`📢 [UserEvent] ${payload.type}`, {
      eventId: payload.eventId,
      userId: payload.userId,
      actorId: payload.actorId,
      actorRole: payload.actorRole,
      priority: payload.priority,
    });

    // Listeners spécifiques au type
    const typeListeners = this.listeners.get(payload.type) || [];
    for (const listener of typeListeners) {
      try {
        listener(payload);
      } catch (error) {
        console.error(`❌ Erreur listener ${payload.type}:`, error);
      }
    }

    // Listeners globaux
    for (const listener of this.globalListeners) {
      try {
        listener(payload);
      } catch (error) {
        console.error('❌ Erreur listener global:', error);
      }
    }
  }

  /**
   * S'abonner à un type d'événement spécifique
   */
  on(type: UserEventType, listener: EventListener): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, []);
    }
    this.listeners.get(type)!.push(listener);

    // Retourner fonction de désabonnement
    return () => {
      const arr = this.listeners.get(type);
      if (arr) {
        const index = arr.indexOf(listener);
        if (index > -1) arr.splice(index, 1);
      }
    };
  }

  /**
   * S'abonner à tous les événements
   */
  onAny(listener: EventListener): () => void {
    this.globalListeners.push(listener);
    return () => {
      const index = this.globalListeners.indexOf(listener);
      if (index > -1) this.globalListeners.splice(index, 1);
    };
  }

  /**
   * Créer et émettre un événement standardisé
   */
  createAndEmit(
    type: UserEventType,
    data: {
      userId: string;
      actorId: string;
      actorRole: Role;
      actorName?: string;
      oldStatus?: UserStatus;
      newStatus?: UserStatus;
      oldRole?: Role;
      newRole?: Role;
      reason?: string;
      addressId?: string;
      addressLabel?: string;
      isDefault?: boolean;
      ipAddress?: string;
      userAgent?: string;
      endpoint?: string;
      metadata?: Record<string, unknown>;
      userEmail?: string;
      userFirstName?: string;
      userLastName?: string;
    }
  ): UserEventPayload {
    const payload: UserEventPayload = {
      eventId: crypto.randomUUID(),
      type,
      timestamp: new Date(),
      userId: data.userId,
      actorId: data.actorId,
      actorRole: data.actorRole,
      actorName: data.actorName,
      data: {
        oldStatus: data.oldStatus,
        newStatus: data.newStatus,
        oldRole: data.oldRole,
        newRole: data.newRole,
        reason: data.reason,
        addressId: data.addressId,
        addressLabel: data.addressLabel,
        isDefault: data.isDefault,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
        endpoint: data.endpoint,
        metadata: data.metadata,
      },
      suggestedChannels: EVENT_CHANNELS[type] || [NotificationChannel.IN_APP],
      priority: EVENT_PRIORITY[type] || 'normal',
      notificationContext: {
        userEmail: data.userEmail,
        userFirstName: data.userFirstName,
        userLastName: data.userLastName,
        actorFirstName: data.actorName?.split(' ')[0],
        actorLastName: data.actorName?.split(' ').slice(1).join(' '),
      },
    };

    this.emit(payload);
    return payload;
  }
}

// Singleton
export const userEventEmitter = new UserEventEmitter();

// ============================================
// Helpers pour émissions courantes
// ============================================

export const UserEvents = {
  /**
   * Événement création utilisateur
   */
  created(data: {
    userId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    userEmail: string;
    userFirstName: string;
    userLastName: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return userEventEmitter.createAndEmit(UserEventType.USER_CREATED, {
      ...data,
      newStatus: UserStatus.ACTIVE,
    });
  },

  /**
   * Événement mise à jour profil
   */
  updated(data: {
    userId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    userEmail: string;
    userFirstName: string;
    userLastName: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return userEventEmitter.createAndEmit(UserEventType.USER_UPDATED, data);
  },

  /**
   * Événement changement statut
   */
  statusChanged(data: {
    userId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    oldStatus: UserStatus;
    newStatus: UserStatus;
    reason: string;
    userEmail: string;
    userFirstName: string;
    userLastName: string;
    ipAddress?: string;
    userAgent?: string;
    endpoint?: string;
  }) {
    const type = data.newStatus === UserStatus.SUSPENDED
      ? UserEventType.USER_SUSPENDED
      : data.newStatus === UserStatus.ACTIVE && data.oldStatus === UserStatus.SUSPENDED
        ? UserEventType.USER_REACTIVATED
        : data.newStatus === UserStatus.DELETED
          ? UserEventType.USER_SOFT_DELETED
          : UserEventType.USER_STATUS_CHANGED;

    return userEventEmitter.createAndEmit(type, data);
  },

  /**
   * Événement changement rôle
   */
  roleChanged(data: {
    userId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    oldRole: Role;
    newRole: Role;
    reason?: string;
    userEmail: string;
    userFirstName: string;
    userLastName: string;
    ipAddress?: string;
    userAgent?: string;
    endpoint?: string;
  }) {
    return userEventEmitter.createAndEmit(UserEventType.USER_ROLE_CHANGED, data);
  },

  /**
   * Événement suppression (soft delete)
   */
  deleted(data: {
    userId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    reason?: string;
    userEmail: string;
    userFirstName: string;
    userLastName: string;
    ipAddress?: string;
    userAgent?: string;
    endpoint?: string;
  }) {
    return userEventEmitter.createAndEmit(UserEventType.USER_SOFT_DELETED, {
      ...data,
      newStatus: UserStatus.DELETED,
    });
  },

  /**
   * Événement adresse ajoutée
   */
  addressAdded(data: {
    userId: string;
    actorId: string;
    actorRole: Role;
    addressId: string;
    addressLabel: string;
    isDefault: boolean;
    userEmail: string;
    userFirstName: string;
    userLastName: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return userEventEmitter.createAndEmit(UserEventType.ADDRESS_ADDED, data);
  },

  /**
   * Événement adresse mise à jour
   */
  addressUpdated(data: {
    userId: string;
    actorId: string;
    actorRole: Role;
    addressId: string;
    addressLabel: string;
    userEmail: string;
    userFirstName: string;
    userLastName: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return userEventEmitter.createAndEmit(UserEventType.ADDRESS_UPDATED, data);
  },

  /**
   * Événement adresse supprimée
   */
  addressDeleted(data: {
    userId: string;
    actorId: string;
    actorRole: Role;
    addressId: string;
    addressLabel: string;
    userEmail: string;
    userFirstName: string;
    userLastName: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return userEventEmitter.createAndEmit(UserEventType.ADDRESS_DELETED, data);
  },

  /**
   * Événement adresse définie par défaut
   */
  addressSetDefault(data: {
    userId: string;
    actorId: string;
    actorRole: Role;
    addressId: string;
    addressLabel: string;
    userEmail: string;
    userFirstName: string;
    userLastName: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return userEventEmitter.createAndEmit(UserEventType.ADDRESS_SET_DEFAULT, data);
  },
};