import { PrismaClient, ProductImage, Product } from '@prisma/client';
import { AppError } from '../../middlewares/error-handler';
import {
  ProductImageDto,
  toProductImageDto,
} from './products.types';
import {
  CreateImageInput,
  UpdateImageInput,
  ReorderImagesInput,
  SetPrimaryImageInput,
} from './products.validators';
import { ProductEvents } from './products.events';

const prisma = new PrismaClient();

// Formats d'images autorisés
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10 MB

/**
 * Service de gestion des images produits
 */
export class ImagesService {
  // ============================================
  // Lecture
  // ============================================

  /**
   * Liste les images d'un produit
   */
  async findByProductId(productId: string): Promise<ProductImageDto[]> {
    const images = await prisma.productImage.findMany({
      where: { productId },
      orderBy: { sortOrder: 'asc' },
    });
    return images.map(toProductImageDto);
  }

  /**
   * Récupère une image par ID
   */
  async findById(imageId: string): Promise<ProductImageDto> {
    const image = await prisma.productImage.findUnique({
      where: { id: imageId },
    });

    if (!image) {
      throw new AppError('Image non trouvée', 404, 'IMAGE_NOT_FOUND');
    }

    return toProductImageDto(image);
  }

  /**
   * Récupère l'image principale d'un produit
   */
  async getPrimaryImage(productId: string): Promise<ProductImageDto | null> {
    const image = await prisma.productImage.findFirst({
      where: { productId, isPrimary: true },
    });
    return image ? toProductImageDto(image) : null;
  }

  /**
   * Compte les images d'un produit
   */
  async countByProductId(productId: string): Promise<number> {
    return prisma.productImage.count({ where: { productId } });
  }

  // ============================================
  // Création
  // ============================================

  /**
   * Ajoute une image à un produit
   */
  async create(data: CreateImageInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<ProductImageDto> {
    // Vérifier que le produit existe
    const product = await prisma.product.findUnique({ where: { id: data.productId } });
    if (!product) {
      throw new AppError('Produit non trouvé', 404, 'PRODUCT_NOT_FOUND');
    }

    // Valider l'URL de l'image
    this.validateImageUrl(data.url);

    // Si c'est la première image, la mettre en principale
    const imageCount = await prisma.productImage.count({ where: { productId: data.productId } });
    const isPrimary = imageCount === 0 ? true : (data.isPrimary ?? false);

    // Si on définit comme principale, retirer le flag des autres
    if (isPrimary) {
      await prisma.productImage.updateMany({
        where: { productId: data.productId, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    // Calculer sortOrder si non fourni
    const sortOrder = data.sortOrder ?? imageCount;

    const image = await prisma.productImage.create({
      data: {
        productId: data.productId,
        url: data.url,
        alt: data.alt?.trim(),
        sortOrder,
        isPrimary,
      },
    });

    // Événement
    ProductEvents.imageAdded({
      entityId: image.id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productId: product.id,
      productReference: product.reference,
      productName: product.name,
      imageUrl: image.url,
      isPrimary: image.isPrimary,
      sortOrder: image.sortOrder,
    });

    return toProductImageDto(image);
  }

  /**
   * Ajoute plusieurs images d'un coup
   */
  async createMultiple(
    productId: string,
    images: Array<{ url: string; alt?: string; sortOrder?: number; isPrimary?: boolean }>,
    actor: { id: string; role: string; firstName: string; lastName: string }
  ): Promise<ProductImageDto[]> {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      throw new AppError('Produit non trouvé', 404, 'PRODUCT_NOT_FOUND');
    }

    const results: ProductImageDto[] = [];
    let currentSortOrder = await prisma.productImage.count({ where: { productId } });
    let primarySet = false;

    for (const img of images) {
      this.validateImageUrl(img.url);

      const isPrimary = !primarySet && (img.isPrimary ?? currentSortOrder === 0);
      if (isPrimary) primarySet = true;

      const image = await prisma.productImage.create({
        data: {
          productId,
          url: img.url,
          alt: img.alt?.trim(),
          sortOrder: img.sortOrder ?? currentSortOrder++,
          isPrimary,
        },
      });

      results.push(toProductImageDto(image));

      // Événement
      ProductEvents.imageAdded({
        entityId: image.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productId: product.id,
        productReference: product.reference,
        productName: product.name,
        imageUrl: image.url,
        isPrimary: image.isPrimary,
        sortOrder: image.sortOrder,
      });
    }

    return results;
  }

  // ============================================
  // Mise à jour
  // ============================================

  /**
   * Met à jour une image
   */
  async update(imageId: string, data: UpdateImageInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<ProductImageDto> {
    const image = await prisma.productImage.findUnique({
      where: { id: imageId },
      include: { product: true },
    });

    if (!image) {
      throw new AppError('Image non trouvée', 404, 'IMAGE_NOT_FOUND');
    }

    const wasPrimary = image.isPrimary;

    // Si on change l'URL, valider
    if (data.url) {
      this.validateImageUrl(data.url);
    }

    // Si on définit comme principale, retirer le flag des autres
    if (data.isPrimary === true && !wasPrimary) {
      await prisma.productImage.updateMany({
        where: { productId: image.productId, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    const updated = await prisma.productImage.update({
      where: { id: imageId },
      data: {
        url: data.url,
        alt: data.alt?.trim(),
        sortOrder: data.sortOrder,
        isPrimary: data.isPrimary,
      },
    });

    // Événements
    if (data.isPrimary === true && !wasPrimary) {
      ProductEvents.imagePrimaryChanged({
        entityId: updated.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productId: image.productId,
        productReference: image.product.reference,
        oldPrimaryImageId: undefined, // On ne track pas l'ancienne ici
        newPrimaryImageId: updated.id,
      });
    } else {
      ProductEvents.imageUpdated({
        entityId: updated.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productId: image.productId,
        productReference: image.product.reference,
        imageUrl: data.url,
        isPrimary: data.isPrimary,
        sortOrder: data.sortOrder,
      });
    }

    return toProductImageDto(updated);
  }

  /**
   * Réorganise l'ordre des images
   */
  async reorder(data: ReorderImagesInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<ProductImageDto[]> {
    const images = await prisma.productImage.findMany({
      where: { id: { in: data.images.map(i => i.id) } },
      include: { product: true },
    });

    if (images.length !== data.images.length) {
      throw new AppError('Une ou plusieurs images non trouvées', 404, 'IMAGES_NOT_FOUND');
    }

    // Vérifier que toutes les images appartiennent au même produit
    const productId = images[0].productId;
    if (images.some(i => i.productId !== productId)) {
      throw new AppError('Toutes les images doivent appartenir au même produit', 400, 'INVALID_PRODUCT');
    }

    // Mettre à jour l'ordre en transaction
    const updatedImages = await prisma.$transaction(
      data.images.map(item =>
        prisma.productImage.update({
          where: { id: item.id },
          data: { sortOrder: item.sortOrder },
        })
      )
    );

    // Événement
    ProductEvents.imagesReordered({
      entityId: productId,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productReference: images[0].product.reference,
      images: updatedImages.map(i => ({ id: i.id, sortOrder: i.sortOrder })),
    });

    return updatedImages.map(toProductImageDto);
  }

  /**
   * Définit une image comme principale
   */
  async setPrimary(imageId: string, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<ProductImageDto> {
    const image = await prisma.productImage.findUnique({
      where: { id: imageId },
      include: { product: true },
    });

    if (!image) {
      throw new AppError('Image non trouvée', 404, 'IMAGE_NOT_FOUND');
    }

    if (image.isPrimary) {
      return toProductImageDto(image); // Déjà principale
    }

    // Transaction pour atomicité
    const updated = await prisma.$transaction(async (tx) => {
      // Retirer le flag de toutes les autres
      await tx.productImage.updateMany({
        where: { productId: image.productId, isPrimary: true },
        data: { isPrimary: false },
      });

      // Mettre la nouvelle comme principale
      return tx.productImage.update({
        where: { id: imageId },
        data: { isPrimary: true },
      });
    });

    // Événement
    ProductEvents.imagePrimaryChanged({
      entityId: updated.id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productId: image.productId,
      productReference: image.product.reference,
      oldPrimaryImageId: undefined,
      newPrimaryImageId: updated.id,
    });

    return toProductImageDto(updated);
  }

  // ============================================
  // Suppression
  // ============================================

  /**
   * Supprime une image
   */
  async delete(imageId: string, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<void> {
    const image = await prisma.productImage.findUnique({
      where: { id: imageId },
      include: { product: true },
    });

    if (!image) {
      throw new AppError('Image non trouvée', 404, 'IMAGE_NOT_FOUND');
    }

    const wasPrimary = image.isPrimary;
    const productId = image.productId;

    await prisma.productImage.delete({ where: { id: imageId } });

    // Si c'était l'image principale, en mettre une autre
    if (wasPrimary) {
      const nextImage = await prisma.productImage.findFirst({
        where: { productId },
        orderBy: { sortOrder: 'asc' },
      });

      if (nextImage) {
        await prisma.productImage.update({
          where: { id: nextImage.id },
          data: { isPrimary: true },
        });
      }
    }

    // Événement
    ProductEvents.imageDeleted({
      entityId: imageId,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productId: productId,
      productReference: image.product.reference,
      imageUrl: image.url,
      wasPrimary,
    });
  }

  /**
   * Supprime toutes les images d'un produit
   */
  async deleteAllByProductId(productId: string, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<number> {
    const images = await prisma.productImage.findMany({
      where: { productId },
      include: { product: true },
    });

    if (images.length === 0) return 0;

    await prisma.productImage.deleteMany({ where: { productId } });

    // Événements pour chaque image
    for (const image of images) {
      ProductEvents.imageDeleted({
        entityId: image.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productId: productId,
        productReference: image.product.reference,
        imageUrl: image.url,
        wasPrimary: image.isPrimary,
      });
    }

    return images.length;
  }

  // ============================================
  // Validation
  // ============================================

  /**
   * Valide une URL d'image
   */
  private validateImageUrl(url: string): void {
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new AppError('URL d\'image invalide : seul HTTP/HTTPS autorisé', 400, 'INVALID_IMAGE_URL');
      }
    } catch {
      throw new AppError('URL d\'image invalide', 400, 'INVALID_IMAGE_URL');
    }

    // TODO: En production, faire une requête HEAD pour vérifier le Content-Type et la taille
    // Pour l'instant, on fait confiance à l'URL fournie
  }
}

export const imagesService = new ImagesService();