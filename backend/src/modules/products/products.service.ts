import { PrismaClient, Product, Category, Supplier } from '@prisma/client';
import { AppError } from '../../middlewares/error-handler';
import { generateReference } from '../../utils/helpers';
import {
  ProductDto,
  ProductDetailDto,
  ProductFilters,
  PaginationParams,
  PaginatedResult,
  ProductStatusValue,
  toProductDto,
  toProductDetailDto,
} from './products.types';
import {
  CreateProductInput,
  UpdateProductInput,
  UpdateProductStatusInput,
  CreateImageInput,
  UpdateImageInput,
  CreateVariantInput,
  UpdateVariantInput,
  CreateCharacteristicInput,
  UpdateCharacteristicInput,
  ExportProductsInput,
  BulkActionInput,
  BulkActionResult,
} from './products.validators';
import { ProductEvents } from './products.events';

const prisma = new PrismaClient();

/**
 * Service de gestion des produits
 */
export class ProductsService {
  // ============================================
  // Lecture - Liste et Détail
  // ============================================

  /**
   * Liste paginée des produits avec filtres
   */
  async findAll(filters: ProductFilters, pagination: PaginationParams): Promise<PaginatedResult<ProductDto>> {
    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const where = this.buildWhereClause(filters);

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [filters.sortBy || 'createdAt']: filters.sortOrder || 'desc' },
        include: {
          category: true,
          supplier: { select: { id: true, name: true } },
          images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
          variants: { where: { isActive: true }, select: { id: true, isActive: true } },
          inventories: {
            select: { variantId: true, quantity: true, reservedQty: true },
          },
          _count: { select: { images: true, variants: true, characteristics: true, orderItems: true } },
        },
      }),
      prisma.product.count({ where }),
    ]);

    return {
      data: products.map(p => toProductDto(p)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Construit la clause WHERE selon les filtres
   */
  private buildWhereClause(filters: ProductFilters): any {
    const where: any = {};

    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { reference: { contains: filters.search, mode: 'insensitive' } },
        { sku: { contains: filters.search, mode: 'insensitive' } },
        { barcode: { contains: filters.search } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    if (filters.categoryId) where.categoryId = filters.categoryId;
    if (filters.supplierId) where.supplierId = filters.supplierId;
    if (filters.brand) where.brand = { equals: filters.brand, mode: 'insensitive' };

    if (filters.status) {
      switch (filters.status) {
        case 'DRAFT':
          where.isActive = true;
          where.isFeatured = false;
          where.isNew = false;
          where.isBestSeller = false;
          break;
        case 'PUBLISHED':
          where.isActive = true;
          break;
        case 'ARCHIVED':
          where.isActive = false;
          break;
      }
    }

    if (filters.isActive !== undefined) where.isActive = filters.isActive;
    if (filters.isFeatured !== undefined) where.isFeatured = filters.isFeatured;
    if (filters.isNew !== undefined) where.isNew = filters.isNew;
    if (filters.isBestSeller !== undefined) where.isBestSeller = filters.isBestSeller;

    if (filters.priceMin !== undefined || filters.priceMax !== undefined) {
      where.basePrice = {};
      if (filters.priceMin !== undefined) where.basePrice.gte = filters.priceMin;
      if (filters.priceMax !== undefined) where.basePrice.lte = filters.priceMax;
    }

    if (filters.hasPromo !== undefined) {
      if (filters.hasPromo) {
        where.promoPrice = { not: null };
        where.promoStartAt = { lte: new Date() };
        where.promoEndAt = { gte: new Date() };
      } else {
        where.OR = [
          { promoPrice: null },
          { promoStartAt: { gt: new Date() } },
          { promoEndAt: { lt: new Date() } },
        ];
      }
    }

    return where;
  }

  /**
   * Détail d'un produit par ID
   */
  async findById(id: string): Promise<ProductDetailDto> {
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        supplier: { select: { id: true, name: true } },
        images: { orderBy: { sortOrder: 'asc' } },
        variants: {
          where: { isActive: true },
          orderBy: { id: 'asc' },
          include: { inventories: { select: { quantity: true, reservedQty: true } } },
        },
        inventories: {
          select: { variantId: true, quantity: true, reservedQty: true },
        },
        characteristics: { orderBy: { sortOrder: 'asc' } },
      },
    });

    if (!product) {
      throw new AppError('Produit non trouvé', 404, 'PRODUCT_NOT_FOUND');
    }

    return toProductDetailDto(product);
  }

  /**
   * Détail d'un produit par slug (pour front-office)
   */
  async findBySlug(slug: string): Promise<ProductDetailDto | null> {
    const product = await prisma.product.findUnique({
      where: { slug, isActive: true },
      include: {
        category: true,
        supplier: { select: { id: true, name: true } },
        images: { orderBy: { sortOrder: 'asc' } },
        variants: {
          where: { isActive: true },
          orderBy: { id: 'asc' },
          include: { inventories: { select: { quantity: true, reservedQty: true } } },
        },
        inventories: {
          select: { variantId: true, quantity: true, reservedQty: true },
        },
        characteristics: { orderBy: { sortOrder: 'asc' } },
      },
    });

    return product ? toProductDetailDto(product) : null;
  }

  /**
   * Produits en promotion actifs
   */
  async findPromotions(pagination: PaginationParams) {
    const { page, limit } = pagination;
    const skip = (page - 1) * limit;
    const now = new Date();

    const where = {
      isActive: true,
      promoPrice: { not: null },
      promoStartAt: { lte: now },
      promoEndAt: { gte: now },
    };

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { promoEndAt: 'asc' },
        include: {
          category: true,
          images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
          variants: { where: { isActive: true }, select: { id: true, isActive: true } },
          inventories: {
            select: { variantId: true, quantity: true, reservedQty: true },
          },
          _count: { select: { images: true, variants: true, characteristics: true, orderItems: true } },
        },
      }),
      prisma.product.count({ where }),
    ]);

    return {
      data: products.map(p => toProductDto(p)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /**
   * Produits vedettes
   */
  async findFeatured(limit = 10) {
    const products = await prisma.product.findMany({
      where: { isActive: true, isFeatured: true },
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        category: true,
        images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
        variants: { where: { isActive: true }, select: { id: true, isActive: true } },
        inventories: {
          select: { variantId: true, quantity: true, reservedQty: true },
        },
      },
    });
    return products.map(p => toProductDto(p));
  }

  /**
   * Nouveaux produits
   */
  async findNew(limit = 10) {
    const products = await prisma.product.findMany({
      where: { isActive: true, isNew: true },
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        category: true,
        images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
        variants: { where: { isActive: true }, select: { id: true, isActive: true } },
        inventories: {
          select: { variantId: true, quantity: true, reservedQty: true },
        },
      },
    });
    return products.map(p => toProductDto(p));
  }

  /**
   * Meilleurs ventes
   */
  async findBestSellers(limit = 10) {
    const products = await prisma.product.findMany({
      where: { isActive: true, isBestSeller: true },
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        category: true,
        images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
        variants: { where: { isActive: true }, select: { id: true, isActive: true } },
        inventories: {
          select: { variantId: true, quantity: true, reservedQty: true },
        },
      },
    });
    return products.map(p => toProductDto(p));
  }

  // ============================================
  // Création
  // ============================================

  /**
   * Crée un nouveau produit
   */
  async create(data: CreateProductInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<ProductDto> {
    // Vérifier unicité reference
    const existingRef = await prisma.product.findUnique({ where: { reference: data.reference.toUpperCase() } });
    if (existingRef) {
      throw new AppError('Cette référence est déjà utilisée', 409, 'REFERENCE_ALREADY_EXISTS');
    }

    // Vérifier unicité SKU
    const existingSku = await prisma.product.findUnique({ where: { sku: data.sku.toUpperCase() } });
    if (existingSku) {
      throw new AppError('Ce SKU est déjà utilisé', 409, 'SKU_ALREADY_EXISTS');
    }

    // Vérifier unicité barcode si fourni
    if (data.barcode) {
      const existingBarcode = await prisma.product.findUnique({ where: { barcode: data.barcode } });
      if (existingBarcode) {
        throw new AppError('Ce code-barres est déjà utilisé', 409, 'BARCODE_ALREADY_EXISTS');
      }
    }

    // Vérifier catégorie
    const category = await prisma.category.findUnique({ where: { id: data.categoryId } });
    if (!category) {
      throw new AppError('Catégorie non trouvée', 404, 'CATEGORY_NOT_FOUND');
    }
    if (!category.isActive) {
      throw new AppError('Impossible d\'associer un produit à une catégorie inactive', 400, 'CATEGORY_INACTIVE');
    }

    // Vérifier fournisseur si fourni
    if (data.supplierId) {
      const supplier = await prisma.supplier.findUnique({ where: { id: data.supplierId } });
      if (!supplier) {
        throw new AppError('Fournisseur non trouvé', 404, 'SUPPLIER_NOT_FOUND');
      }
      if (!supplier.isActive) {
        throw new AppError('Impossible d\'associer un produit à un fournisseur inactif', 400, 'SUPPLIER_INACTIVE');
      }
    }

    // Générer slug si non fourni
    let slug = data.slug || this.generateSlug(data.name);
    const existingSlug = await prisma.product.findUnique({ where: { slug } });
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString(36)}`;
    }

    // Déterminer le statut réel basé sur isActive
    const isActive = data.isActive ?? true;

    const product = await prisma.product.create({
      data: {
        reference: data.reference.toUpperCase(),
        name: data.name.trim(),
        slug,
        description: data.description.trim(),
        shortDescription: data.shortDescription?.trim(),
        basePrice: data.basePrice,
        promoPrice: data.promoPrice,
        promoStartAt: data.promoStartAt ? new Date(data.promoStartAt) : null,
        promoEndAt: data.promoEndAt ? new Date(data.promoEndAt) : null,
        categoryId: data.categoryId,
        supplierId: data.supplierId,
        brand: data.brand?.trim(),
        model: data.model?.trim(),
        sku: data.sku.toUpperCase(),
        barcode: data.barcode,
        weight: data.weight,
        dimensions: data.dimensions as any,
        warrantyMonths: data.warrantyMonths,
        isActive,
        isFeatured: data.isFeatured ?? false,
        isNew: data.isNew ?? false,
        isBestSeller: data.isBestSeller ?? false,
        metaTitle: data.metaTitle?.trim(),
        metaDescription: data.metaDescription?.trim(),
      },
      include: {
        category: true,
        supplier: { select: { id: true, name: true } },
        _count: { select: { images: true, variants: true, characteristics: true, orderItems: true } },
      },
    });

    // Événement
    ProductEvents.productCreated({
      entityId: product.id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productReference: product.reference,
      productName: product.name,
      productSlug: product.slug,
      categoryId: product.categoryId,
      categoryName: category.name,
      basePrice: Number(product.basePrice),
    });

    return toProductDto(product);
  }

  // ============================================
  // Mise à jour
  // ============================================

  /**
   * Met à jour un produit
   */
  async update(id: string, data: UpdateProductInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<ProductDto> {
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new AppError('Produit non trouvé', 404, 'PRODUCT_NOT_FOUND');
    }

    // Vérifier unicité reference si modifié
    if (data.reference && data.reference !== product.reference) {
      const existingRef = await prisma.product.findUnique({ where: { reference: data.reference.toUpperCase() } });
      if (existingRef) {
        throw new AppError('Cette référence est déjà utilisée', 409, 'REFERENCE_ALREADY_EXISTS');
      }
    }

    // Vérifier unicité SKU si modifié
    if (data.sku && data.sku !== product.sku) {
      const existingSku = await prisma.product.findUnique({ where: { sku: data.sku.toUpperCase() } });
      if (existingSku) {
        throw new AppError('Ce SKU est déjà utilisé', 409, 'SKU_ALREADY_EXISTS');
      }
    }

    // Vérifier unicité barcode si modifié
    if (data.barcode && data.barcode !== product.barcode) {
      const existingBarcode = await prisma.product.findUnique({ where: { barcode: data.barcode } });
      if (existingBarcode) {
        throw new AppError('Ce code-barres est déjà utilisé', 409, 'BARCODE_ALREADY_EXISTS');
      }
    }

    // Vérifier catégorie si modifiée
    if (data.categoryId && data.categoryId !== product.categoryId) {
      const category = await prisma.category.findUnique({ where: { id: data.categoryId } });
      if (!category) {
        throw new AppError('Catégorie non trouvée', 404, 'CATEGORY_NOT_FOUND');
      }
      if (!category.isActive) {
        throw new AppError('Impossible d\'associer un produit à une catégorie inactive', 400, 'CATEGORY_INACTIVE');
      }
    }

    // Vérifier fournisseur si modifié
    if (data.supplierId !== undefined && data.supplierId !== product.supplierId) {
      if (data.supplierId) {
        const supplier = await prisma.supplier.findUnique({ where: { id: data.supplierId } });
        if (!supplier) {
          throw new AppError('Fournisseur non trouvé', 404, 'SUPPLIER_NOT_FOUND');
        }
        if (!supplier.isActive) {
          throw new AppError('Impossible d\'associer un produit à un fournisseur inactif', 400, 'SUPPLIER_INACTIVE');
        }
      }
    }

    // Vérifier slug si modifié
    if (data.slug && data.slug !== product.slug) {
      const existingSlug = await prisma.product.findUnique({ where: { slug: data.slug } });
      if (existingSlug) {
        throw new AppError('Ce slug est déjà utilisé', 409, 'SLUG_ALREADY_EXISTS');
      }
    }

    // Détecter changement de prix
    const priceChanged = data.basePrice !== undefined && data.basePrice !== Number(product.basePrice);
    const oldPrice = Number(product.basePrice);
    const newPrice = data.basePrice;

    // Détecter changement de promo
    const promoChanged = data.promoPrice !== undefined && data.promoPrice !== (product.promoPrice ? Number(product.promoPrice) : null);
    const oldPromoPrice = product.promoPrice ? Number(product.promoPrice) : undefined;
    const newPromoPrice = data.promoPrice ?? undefined;

    const updated = await prisma.product.update({
      where: { id },
      data: {
        reference: data.reference?.toUpperCase(),
        name: data.name?.trim(),
        slug: data.slug,
        description: data.description?.trim(),
        shortDescription: data.shortDescription?.trim(),
        basePrice: data.basePrice,
        promoPrice: data.promoPrice,
        promoStartAt: data.promoStartAt ? new Date(data.promoStartAt) : (data.promoStartAt === null ? null : undefined),
        promoEndAt: data.promoEndAt ? new Date(data.promoEndAt) : (data.promoEndAt === null ? null : undefined),
        categoryId: data.categoryId,
        supplierId: data.supplierId,
        brand: data.brand?.trim(),
        model: data.model?.trim(),
        sku: data.sku?.toUpperCase(),
        barcode: data.barcode,
        weight: data.weight,
        dimensions: data.dimensions as any,
        warrantyMonths: data.warrantyMonths,
        isActive: data.isActive,
        isFeatured: data.isFeatured,
        isNew: data.isNew,
        isBestSeller: data.isBestSeller,
        metaTitle: data.metaTitle?.trim(),
        metaDescription: data.metaDescription?.trim(),
      },
      include: {
        category: true,
        supplier: { select: { id: true, name: true } },
        _count: { select: { images: true, variants: true, characteristics: true, orderItems: true } },
      },
    });

    // Événements
    const updatedFields = Object.keys(data);

    if (priceChanged || promoChanged) {
      ProductEvents.productPriceChanged({
        entityId: product.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productReference: product.reference,
        productName: product.name,
        oldPrice,
        newPrice: newPrice!,
        oldPromoPrice,
        newPromoPrice,
      });
    }

    if (data.promoPrice !== undefined && data.promoPrice !== null && product.promoPrice === null) {
      ProductEvents.productPromoStarted({
        entityId: product.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productReference: product.reference,
        productName: product.name,
        promoPrice: data.promoPrice,
        promoEndAt: data.promoEndAt ? new Date(data.promoEndAt) : undefined,
      });
    } else if (data.promoPrice === null && product.promoPrice !== null) {
      ProductEvents.productPromoEnded({
        entityId: product.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productReference: product.reference,
        productName: product.name,
      });
    }

    if (data.isFeatured !== undefined && data.isFeatured !== product.isFeatured) {
      ProductEvents.productFeatured({
        entityId: product.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productReference: product.reference,
        productName: product.name,
        isFeatured: data.isFeatured,
      });
    }

    ProductEvents.productUpdated({
      entityId: product.id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productReference: product.reference,
      productName: product.name,
      metadata: { updatedFields },
    });

    return toProductDto(updated);
  }

  // ============================================
  // Changement de statut
  // ============================================

  /**
   * Change le statut d'un produit
   */
  async updateStatus(id: string, input: UpdateProductStatusInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<ProductDto> {
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new AppError('Produit non trouvé', 404, 'PRODUCT_NOT_FOUND');
    }

    const { status, reason } = input;
    const oldStatus = product.isActive ? 'PUBLISHED' : 'ARCHIVED'; // Simplification

    // Mapper le statut métier vers isActive/isFeatured
    const updateData: any = {};
    switch (status) {
      case 'DRAFT':
        updateData.isActive = true;
        updateData.isFeatured = false;
        updateData.isNew = false;
        updateData.isBestSeller = false;
        break;
      case 'PUBLISHED':
        updateData.isActive = true;
        break;
      case 'ARCHIVED':
        updateData.isActive = false;
        break;
    }

    const updated = await prisma.product.update({
      where: { id },
      data: updateData,
      include: {
        category: true,
        supplier: { select: { id: true, name: true } },
        _count: { select: { images: true, variants: true, characteristics: true, orderItems: true } },
      },
    });

    // Événement
    const newStatus = status;
    ProductEvents.productStatusChanged({
      entityId: product.id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productReference: product.reference,
      productName: product.name,
      oldStatus: oldStatus as any,
      newStatus: newStatus as any,
      reason,
    });

    return toProductDto(updated);
  }

  // ============================================
  // Suppression
  // ============================================

  /**
   * Supprime un produit (archive + nettoyage)
   */
  async delete(id: string, actor: { id: string; role: string; firstName: string; lastName: string }, confirm = false): Promise<void> {
    if (!confirm) {
      throw new AppError('Confirmation requise pour la suppression', 400, 'CONFIRMATION_REQUIRED');
    }

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        _count: { select: { orderItems: true } },
      },
    });

    if (!product) {
      throw new AppError('Produit non trouvé', 404, 'PRODUCT_NOT_FOUND');
    }

    // Vérifier s'il y a des commandes liées
    if (product._count.orderItems > 0) {
      // Ne pas supprimer, juste archiver
      await prisma.product.update({
        where: { id },
        data: { isActive: false },
      });

      ProductEvents.productStatusChanged({
        entityId: product.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productReference: product.reference,
        productName: product.name,
        oldStatus: 'PUBLISHED' as any,
        newStatus: 'ARCHIVED' as any,
        reason: 'Produit archivé car lié à des commandes',
      });

      return;
    }

    // Supprimer en cascade (images, variantes, caractéristiques seront supprimées par Prisma via onDelete: Cascade)
    await prisma.product.delete({ where: { id } });

    // Événement
    ProductEvents.productDeleted({
      entityId: id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productReference: product.reference,
      productName: product.name,
    });
  }

  // ============================================
  // Export
  // ============================================

  /**
   * Export CSV des produits
   */
  async export(filters: ProductFilters, requester: { id: string; role: string }): Promise<string> {
    const where = this.buildWhereClause(filters);

    const products = await prisma.product.findMany({
      where,
      orderBy: { [filters.sortBy || 'createdAt']: filters.sortOrder || 'desc' },
      select: {
        id: true,
        reference: true,
        name: true,
        slug: true,
        basePrice: true,
        promoPrice: true,
        categoryId: true,
        supplierId: true,
        brand: true,
        model: true,
        sku: true,
        barcode: true,
        weight: true,
        isActive: true,
        isFeatured: true,
        isNew: true,
        isBestSeller: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const headers = [
      'ID', 'Référence', 'Nom', 'Slug', 'Prix de base', 'Prix promo',
      'Catégorie ID', 'Fournisseur ID', 'Marque', 'Modèle', 'SKU', 'Code-barres',
      'Poids', 'Actif', 'Vedette', 'Nouveau', 'Best-seller', 'Créé le', 'Modifié le'
    ];

    const rows = products.map(p => [
      p.id,
      p.reference,
      p.name,
      p.slug,
      Number(p.basePrice).toFixed(2),
      p.promoPrice ? Number(p.promoPrice).toFixed(2) : '',
      p.categoryId,
      p.supplierId || '',
      p.brand || '',
      p.model || '',
      p.sku,
      p.barcode || '',
      p.weight ? Number(p.weight).toFixed(3) : '',
      p.isActive ? 'Oui' : 'Non',
      p.isFeatured ? 'Oui' : 'Non',
      p.isNew ? 'Oui' : 'Non',
      p.isBestSeller ? 'Oui' : 'Non',
      new Date(p.createdAt).toISOString(),
      new Date(p.updatedAt).toISOString(),
    ]);

    return [headers.join(','), ...rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');
  }

  // ============================================
  // Actions groupées
  // ============================================

  /**
   * Actions groupées sur plusieurs produits
   */
  async bulkAction(input: BulkActionInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<BulkActionResult> {
    if (!input.confirm && input.action !== 'toggleFeatured' && input.action !== 'toggleNew' && input.action !== 'toggleBestSeller') {
      throw new AppError('Confirmation requise pour les actions groupées', 400, 'CONFIRMATION_REQUIRED');
    }

    const result: BulkActionResult = { success: 0, failed: 0, errors: [] };

    for (const productId of input.productIds) {
      try {
        const product = await prisma.product.findUnique({ where: { id: productId } });
        if (!product) {
          result.failed++;
          result.errors.push({ productId, error: 'Produit non trouvé' });
          continue;
        }

        switch (input.action) {
          case 'updateStatus':
            if (!input.data?.status) throw new Error('Statut requis');
            await this.updateStatus(productId, { status: input.data.status, reason: input.data.status }, actor);
            break;

          case 'updateCategory':
            if (!input.data?.categoryId) throw new Error('Catégorie requise');
            await this.update(productId, { categoryId: input.data.categoryId }, actor);
            break;

          case 'updateSupplier':
            await this.update(productId, { supplierId: input.data?.supplierId }, actor);
            break;

          case 'delete':
            await this.delete(productId, actor, true);
            break;

          case 'toggleFeatured':
            await this.update(productId, { isFeatured: !product.isFeatured }, actor);
            break;

          case 'toggleNew':
            await this.update(productId, { isNew: !product.isNew }, actor);
            break;

          case 'toggleBestSeller':
            await this.update(productId, { isBestSeller: !product.isBestSeller }, actor);
            break;
        }

        result.success++;
      } catch (error) {
        result.failed++;
        result.errors.push({ productId, error: error instanceof Error ? error.message : 'Erreur inconnue' });
      }
    }

    return result;
  }

  // ============================================
  // Helpers privés
  // ============================================

  /**
   * Génère un slug à partir du nom
   */
  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .substring(0, 220);
  }
}

export const productsService = new ProductsService();