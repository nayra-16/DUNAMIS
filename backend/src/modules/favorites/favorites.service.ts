import { PrismaClient } from '@prisma/client';
import { AppError } from '../../middlewares/error-handler';
import { AddFavoriteInput } from './favorites.validators';

const prisma = new PrismaClient();

export class FavoritesService {
  async list(userId: string) {
    const favorites = await prisma.favorite.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        product: {
          include: {
            images: { where: { isPrimary: true }, take: 1 },
            inventories: {
              where: { variantId: null },
              select: { quantity: true, reservedQty: true },
            },
            variants: {
              where: { isActive: true },
              include: {
                inventories: { select: { quantity: true, reservedQty: true } },
              },
            },
          },
        },
      },
    });

    return favorites.map(({ product, ...favorite }) => {
      const variantStock = product.variants.flatMap(variant => variant.inventories);
      const inventories = product.variants.length > 0 ? variantStock : product.inventories;
      const availableQuantity = inventories.reduce(
        (total, inventory) => total + Math.max(0, inventory.quantity - inventory.reservedQty),
        0
      );
      const primaryImage = product.images[0];

      return {
        ...favorite,
        product: {
          id: product.id,
          name: product.name,
          slug: product.slug,
          basePrice: Number(product.basePrice),
          promoPrice: product.promoPrice === null ? null : Number(product.promoPrice),
          promoStartAt: product.promoStartAt,
          promoEndAt: product.promoEndAt,
          isActive: product.isActive,
          availableQuantity,
          primaryImage: primaryImage
            ? { url: primaryImage.url, alt: primaryImage.alt }
            : null,
          variants: product.variants.map(variant => ({
            id: variant.id,
            name: variant.name,
            value: variant.value,
            priceAdjustment: Number(variant.priceAdjustment),
            availableQuantity: variant.inventories.reduce(
              (total, inventory) =>
                total + Math.max(0, inventory.quantity - inventory.reservedQty),
              0
            ),
          })),
        },
      };
    });
  }

  async add(userId: string, input: AddFavoriteInput) {
    const product = await prisma.product.findUnique({
      where: { id: input.productId },
      select: { id: true, isActive: true },
    });

    if (!product || !product.isActive) {
      throw new AppError('Produit indisponible', 404, 'PRODUCT_NOT_AVAILABLE');
    }

    return prisma.favorite.upsert({
      where: { userId_productId: { userId, productId: input.productId } },
      create: { userId, productId: input.productId },
      update: {},
    });
  }

  async remove(userId: string, productId: string): Promise<void> {
    await prisma.favorite.deleteMany({ where: { userId, productId } });
  }
}

export const favoritesService = new FavoritesService();
