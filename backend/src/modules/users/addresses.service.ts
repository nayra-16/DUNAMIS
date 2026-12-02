import { Address, Prisma } from '@prisma/client';
import { AppError } from '../../middlewares/error-handler';
import prisma from '../../config/database';

/**
 * Service de gestion des adresses
 * Utilisé par les clients (leurs propres adresses) et le back-office
 */
export class AddressesService {
  /**
   * Récupère toutes les adresses d'un utilisateur
   */
  async findByUserId(userId: string): Promise<Address[]> {
    return prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  /**
   * Récupère une adresse par ID avec vérification d'appartenance
   */
  async findById(addressId: string, userId: string): Promise<Address> {
    const address = await prisma.address.findUnique({
      where: { id: addressId },
    });

    if (!address) {
      throw new AppError('Adresse non trouvée', 404, 'ADDRESS_NOT_FOUND');
    }

    if (address.userId !== userId) {
      throw new AppError('Accès non autorisé à cette adresse', 403, 'FORBIDDEN');
    }

    return address;
  }

  /**
   * Crée une nouvelle adresse pour un utilisateur
   */
  async create(userId: string, data: {
    label: string;
    firstName: string;
    lastName: string;
    phone: string;
    line1: string;
    line2?: string;
    neighborhood: string;
    deliveryInstructions?: string;
    city: string;
    commune: string;
    region: string;
    country?: string;
    isDefault?: boolean;
    latitude?: number;
    longitude?: number;
  }): Promise<Address> {
    return prisma.$transaction(async tx => {
      const addressCount = await tx.address.count({ where: { userId } });
      const isDefault = addressCount === 0 || (data.isDefault ?? false);

      if (isDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: {
          userId,
          label: data.label,
          firstName: data.firstName,
          lastName: data.lastName,
          phone: data.phone,
          line1: data.line1,
          line2: data.line2,
          neighborhood: data.neighborhood,
          deliveryInstructions: data.deliveryInstructions,
          city: data.city,
          commune: data.commune,
          region: data.region,
          country: data.country ?? 'TG',
          isDefault,
          latitude: data.latitude,
          longitude: data.longitude,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  /**
   * Met à jour une adresse
   */
  async update(addressId: string, userId: string, data: {
    label?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
    line1?: string;
    line2?: string | null;
    neighborhood?: string;
    deliveryInstructions?: string | null;
    city?: string;
    commune?: string;
    region?: string;
    country?: string;
    isDefault?: boolean;
    latitude?: number | null;
    longitude?: number | null;
  }): Promise<Address> {
    return prisma.$transaction(async tx => {
      const address = await tx.address.findFirst({ where: { id: addressId, userId } });
      if (!address) {
        throw new AppError('Adresse non trouvée', 404, 'ADDRESS_NOT_FOUND');
      }

      if (data.isDefault && !address.isDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      if (data.isDefault === false && address.isDefault) {
        const replacement = await tx.address.findFirst({
          where: { userId, id: { not: addressId } },
          orderBy: { createdAt: 'desc' },
        });
        if (!replacement) {
          throw new AppError(
            'Impossible de retirer le défaut : c’est votre seule adresse',
            400,
            'CANNOT_REMOVE_DEFAULT'
          );
        }
        await tx.address.update({
          where: { id: replacement.id },
          data: { isDefault: true },
        });
      }

      return tx.address.update({
        where: { id: addressId },
        data: {
          label: data.label,
          firstName: data.firstName,
          lastName: data.lastName,
          phone: data.phone,
          line1: data.line1,
          line2: data.line2,
          neighborhood: data.neighborhood,
          deliveryInstructions: data.deliveryInstructions,
          city: data.city,
          commune: data.commune,
          region: data.region,
          country: data.country,
          isDefault: data.isDefault,
          latitude: data.latitude,
          longitude: data.longitude,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  /**
   * Définit une adresse comme défaut
   */
  async setDefault(addressId: string, userId: string): Promise<Address> {
    return prisma.$transaction(async tx => {
      const address = await tx.address.findFirst({ where: { id: addressId, userId } });
      if (!address) {
        throw new AppError('Adresse non trouvée', 404, 'ADDRESS_NOT_FOUND');
      }
      if (address.isDefault) return address;

      await tx.address.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });

      return tx.address.update({
        where: { id: addressId },
        data: { isDefault: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  /**
   * Supprime une adresse
   */
  async delete(addressId: string, userId: string): Promise<void> {
    await prisma.$transaction(async tx => {
      const address = await tx.address.findFirst({ where: { id: addressId, userId } });
      if (!address) {
        throw new AppError('Adresse non trouvée', 404, 'ADDRESS_NOT_FOUND');
      }

      await tx.address.delete({ where: { id: addressId } });

      if (address.isDefault) {
        const replacement = await tx.address.findFirst({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        });
        if (replacement) {
          await tx.address.update({
            where: { id: replacement.id },
            data: { isDefault: true },
          });
        }
      }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  /**
   * Récupère l'adresse par défaut d'un utilisateur
   */
  async getDefault(userId: string): Promise<Address | null> {
    return prisma.address.findFirst({
      where: { userId, isDefault: true },
    });
  }

  /**
   * Compte les adresses d'un utilisateur
   */
  async countByUserId(userId: string): Promise<number> {
    return prisma.address.count({ where: { userId } });
  }
}

export const addressesService = new AddressesService();