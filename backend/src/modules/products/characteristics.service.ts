import { PrismaClient, ProductCharacteristic, Product } from '@prisma/client';
import { AppError } from '../../middlewares/error-handler';
import {
  ProductCharacteristicDto,
  toProductCharacteristicDto,
} from './products.types';
import {
  CreateCharacteristicInput,
  UpdateCharacteristicInput,
} from './products.validators';
import { ProductEvents } from './products.events';

const prisma = new PrismaClient();

/**
 * Service de gestion des caractéristiques produits
 */
export class CharacteristicsService {
  // ============================================
  // Lecture
  // ============================================

  /**
   * Liste les caractéristiques d'un produit
   */
  async findByProductId(productId: string): Promise<ProductCharacteristicDto[]> {
    const characteristics = await prisma.productCharacteristic.findMany({
      where: { productId },
      orderBy: { sortOrder: 'asc' },
    });
    return characteristics.map(toProductCharacteristicDto);
  }

  /**
   * Récupère une caractéristique par ID
   */
  async findById(characteristicId: string): Promise<ProductCharacteristicDto> {
    const characteristic = await prisma.productCharacteristic.findUnique({
      where: { id: characteristicId },
    });

    if (!characteristic) {
      throw new AppError('Caractéristique non trouvée', 404, 'CHARACTERISTIC_NOT_FOUND');
    }

    return toProductCharacteristicDto(characteristic);
  }

  /**
   * Compte les caractéristiques d'un produit
   */
  async countByProductId(productId: string): Promise<number> {
    return prisma.productCharacteristic.count({ where: { productId } });
  }

  /**
   * Récupère les caractéristiques groupées par groupe
   */
  async findGroupedByProductId(productId: string): Promise<Record<string, ProductCharacteristicDto[]>> {
    const characteristics = await prisma.productCharacteristic.findMany({
      where: { productId },
      orderBy: [{ group: 'asc' }, { sortOrder: 'asc' }],
    });

    const grouped: Record<string, ProductCharacteristicDto[]> = {};
    for (const char of characteristics) {
      const group = char.group || 'Général';
      if (!grouped[group]) grouped[group] = [];
      grouped[group].push(toProductCharacteristicDto(char));
    }

    return grouped;
  }

  // ============================================
  // Création
  // ============================================

  /**
   * Crée une nouvelle caractéristique
   */
  async create(data: CreateCharacteristicInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<ProductCharacteristicDto> {
    // Vérifier que le produit existe
    const product = await prisma.product.findUnique({ where: { id: data.productId } });
    if (!product) {
      throw new AppError('Produit non trouvé', 404, 'PRODUCT_NOT_FOUND');
    }

    const characteristic = await prisma.productCharacteristic.create({
      data: {
        productId: data.productId,
        name: data.name.trim(),
        value: data.value.trim(),
        group: data.group?.trim(),
        sortOrder: data.sortOrder ?? 0,
      },
    });

    // Événement
    ProductEvents.characteristicCreated({
      entityId: characteristic.id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productId: product.id,
      productReference: product.reference,
      characteristicName: characteristic.name,
      characteristicValue: characteristic.value,
      group: characteristic.group ?? undefined,
    });

    return toProductCharacteristicDto(characteristic);
  }

  /**
   * Crée plusieurs caractéristiques d'un coup
   */
  async createMultiple(
    productId: string,
    characteristics: Array<{ name: string; value: string; group?: string; sortOrder?: number }>,
    actor: { id: string; role: string; firstName: string; lastName: string }
  ): Promise<ProductCharacteristicDto[]> {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      throw new AppError('Produit non trouvé', 404, 'PRODUCT_NOT_FOUND');
    }

    const results: ProductCharacteristicDto[] = [];

    for (const c of characteristics) {
      const characteristic = await prisma.productCharacteristic.create({
        data: {
          productId,
          name: c.name.trim(),
          value: c.value.trim(),
          group: c.group?.trim(),
          sortOrder: c.sortOrder ?? 0,
        },
      });

      results.push(toProductCharacteristicDto(characteristic));

      // Événement
      ProductEvents.characteristicCreated({
        entityId: characteristic.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productId: product.id,
        productReference: product.reference,
        characteristicName: characteristic.name,
        characteristicValue: characteristic.value,
        group: characteristic.group ?? undefined,
      });
    }

    return results;
  }

  // ============================================
  // Mise à jour
  // ============================================

  /**
   * Met à jour une caractéristique
   */
  async update(characteristicId: string, data: UpdateCharacteristicInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<ProductCharacteristicDto> {
    const characteristic = await prisma.productCharacteristic.findUnique({
      where: { id: characteristicId },
      include: { product: true },
    });

    if (!characteristic) {
      throw new AppError('Caractéristique non trouvée', 404, 'CHARACTERISTIC_NOT_FOUND');
    }

    const updated = await prisma.productCharacteristic.update({
      where: { id: characteristicId },
      data: {
        name: data.name?.trim(),
        value: data.value?.trim(),
        group: data.group?.trim(),
        sortOrder: data.sortOrder,
      },
    });

    // Événement
    ProductEvents.characteristicUpdated({
      entityId: updated.id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productId: characteristic.productId,
      productReference: characteristic.product.reference,
      characteristicName: updated.name,
      characteristicValue: updated.value,
      metadata: { updatedFields: Object.keys(data) },
    });

    return toProductCharacteristicDto(updated);
  }

  // ============================================
  // Suppression
  // ============================================

  /**
   * Supprime une caractéristique
   */
  async delete(characteristicId: string, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<void> {
    const characteristic = await prisma.productCharacteristic.findUnique({
      where: { id: characteristicId },
      include: { product: true },
    });

    if (!characteristic) {
      throw new AppError('Caractéristique non trouvée', 404, 'CHARACTERISTIC_NOT_FOUND');
    }

    await prisma.productCharacteristic.delete({ where: { id: characteristicId } });

    // Événement
    ProductEvents.characteristicDeleted({
      entityId: characteristicId,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productId: characteristic.productId,
      productReference: characteristic.product.reference,
      characteristicName: characteristic.name,
      characteristicValue: characteristic.value,
    });
  }

  /**
   * Supprime toutes les caractéristiques d'un produit
   */
  async deleteAllByProductId(productId: string, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<number> {
    const characteristics = await prisma.productCharacteristic.findMany({
      where: { productId },
      include: { product: true },
    });

    if (characteristics.length === 0) return 0;

    await prisma.productCharacteristic.deleteMany({ where: { productId } });

    // Événements
    for (const char of characteristics) {
      ProductEvents.characteristicDeleted({
        entityId: char.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productId: char.productId,
        productReference: char.product.reference,
        characteristicName: char.name,
        characteristicValue: char.value,
      });
    }

    return characteristics.length;
  }
}

export const characteristicsService = new CharacteristicsService();