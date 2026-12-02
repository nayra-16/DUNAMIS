import { PrismaClient, Category } from '@prisma/client';
import { AppError } from '../../middlewares/error-handler';
import { generateReference } from '../../utils/helpers';
import {
  CategoryDto,
  CategoryTreeDto,
  CategoryFilters,
  PaginationParams,
  PaginatedResult,
  toCategoryDto,
  toCategoryTreeDto,
} from './products.types';
import {
  CreateCategoryInput,
  UpdateCategoryInput,
} from './products.validators';
import { ProductEvents } from './products.events';

const prisma = new PrismaClient();

/**
 * Service de gestion des catégories
 */
export class CategoriesService {
  // ============================================
  // Lecture
  // ============================================

  /**
   * Liste paginée des catégories avec filtres
   */
  async findAll(filters: CategoryFilters, pagination: PaginationParams): Promise<PaginatedResult<CategoryDto>> {
    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { slug: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    if (filters.parentId !== undefined) {
      if (filters.parentId === null) {
        where.parentId = null;
      } else {
        where.parentId = filters.parentId;
      }
    }

    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive;
    }

    const [categories, total] = await Promise.all([
      prisma.category.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [filters.sortBy || 'sortOrder']: filters.sortOrder || 'asc' },
        include: {
          parent: true,
          _count: {
            select: {
              products: true,
              children: true,
            },
          },
        },
      }),
      prisma.category.count({ where }),
    ]);

    return {
      data: categories.map(c => toCategoryDto(c)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Liste arborescente des catégories (pour menus)
   */
  async findTree(includeInactive = false): Promise<CategoryTreeDto[]> {
    const where = includeInactive ? {} : { isActive: true };

    // Récupérer toutes les catégories racines
    const rootCategories = await prisma.category.findMany({
      where: { ...where, parentId: null },
      orderBy: { sortOrder: 'asc' },
      include: {
        children: {
          where,
          orderBy: { sortOrder: 'asc' },
          include: {
            children: {
              where,
              orderBy: { sortOrder: 'asc' },
              include: {
                children: {
                  where,
                  orderBy: { sortOrder: 'asc' },
                  include: {
                    children: {
                      where,
                      orderBy: { sortOrder: 'asc' },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    return rootCategories.map(c => toCategoryTreeDto(c));
  }

  /**
   * Récupère une catégorie par ID
   */
  async findById(id: string): Promise<CategoryDto> {
    const category = await prisma.category.findUnique({
      where: { id },
      include: {
        parent: true,
        _count: {
          select: {
            products: true,
            children: true,
          },
        },
      },
    });

    if (!category) {
      throw new AppError('Catégorie non trouvée', 404, 'CATEGORY_NOT_FOUND');
    }

    return toCategoryDto(category);
  }

  /**
   * Récupère une catégorie par slug
   */
  async findBySlug(slug: string): Promise<CategoryDto> {
    const category = await prisma.category.findUnique({
      where: { slug },
      include: {
        parent: true,
        _count: {
          select: {
            products: true,
            children: true,
          },
        },
      },
    });

    if (!category) {
      throw new AppError('Catégorie non trouvée', 404, 'CATEGORY_NOT_FOUND');
    }

    return toCategoryDto(category);
  }

  /**
   * Récupère une catégorie avec ses produits
   */
  async findWithProducts(id: string, pagination: PaginationParams) {
    const category = await this.findById(id);

    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where: { categoryId: id, isActive: true },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          images: { where: { isPrimary: true }, take: 1 },
          _count: { select: { images: true, variants: true } },
        },
      }),
      prisma.product.count({ where: { categoryId: id, isActive: true } }),
    ]);

    return {
      category,
      products: {
        data: products,
        meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
      },
    };
  }

  // ============================================
  // Création
  // ============================================

  /**
   * Crée une nouvelle catégorie
   */
  async create(data: CreateCategoryInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<CategoryDto> {
    // Générer slug si non fourni
    let slug = data.slug || this.generateSlug(data.name);

    // Vérifier unicité du slug
    const existingSlug = await prisma.category.findUnique({ where: { slug } });
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString(36)}`;
    }

    // Vérifier parent si fourni
    if (data.parentId) {
      const parent = await prisma.category.findUnique({ where: { id: data.parentId } });
      if (!parent) {
        throw new AppError('Catégorie parente non trouvée', 404, 'PARENT_CATEGORY_NOT_FOUND');
      }
      if (!parent.isActive) {
        throw new AppError('Impossible d\'ajouter une catégorie sous une catégorie inactive', 400, 'PARENT_INACTIVE');
      }
    }

    const category = await prisma.category.create({
      data: {
        name: data.name.trim(),
        slug,
        description: data.description?.trim(),
        image: data.image,
        icon: data.icon,
        parentId: data.parentId,
        sortOrder: data.sortOrder ?? 0,
        isActive: data.isActive ?? true,
      },
      include: {
        parent: true,
        _count: { select: { products: true, children: true } },
      },
    });

    // Événement
    ProductEvents.categoryCreated({
      entityId: category.id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      categoryName: category.name,
      categorySlug: category.slug,
      parentCategoryId: category.parentId ?? undefined,
    });

    return toCategoryDto(category);
  }

  // ============================================
  // Mise à jour
  // ============================================

  /**
   * Met à jour une catégorie
   */
  async update(id: string, data: UpdateCategoryInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<CategoryDto> {
    const category = await prisma.category.findUnique({ where: { id } });
    if (!category) {
      throw new AppError('Catégorie non trouvée', 404, 'CATEGORY_NOT_FOUND');
    }

    // Vérifier unicité du slug si modifié
    if (data.slug && data.slug !== category.slug) {
      const existingSlug = await prisma.category.findUnique({ where: { slug: data.slug } });
      if (existingSlug) {
        throw new AppError('Ce slug est déjà utilisé', 409, 'SLUG_ALREADY_EXISTS');
      }
    }

    // Vérifier parent si modifié
    if (data.parentId !== undefined) {
      if (data.parentId === id) {
        throw new AppError('Une catégorie ne peut pas être sa propre parente', 400, 'SELF_PARENT_FORBIDDEN');
      }
      if (data.parentId) {
        const parent = await prisma.category.findUnique({ where: { id: data.parentId } });
        if (!parent) {
          throw new AppError('Catégorie parente non trouvée', 404, 'PARENT_CATEGORY_NOT_FOUND');
        }
        if (!parent.isActive) {
          throw new AppError('Impossible d\'ajouter une catégorie sous une catégorie inactive', 400, 'PARENT_INACTIVE');
        }
        // Vérifier pas de boucle (catégorie ne peut pas être parente de sa propre descendante)
        if (await this.isDescendantOf(data.parentId, id)) {
          throw new AppError('Impossible de créer une boucle dans la hiérarchie', 400, 'HIERARCHY_LOOP');
        }
      }
    }

    const updated = await prisma.category.update({
      where: { id },
      data: {
        name: data.name?.trim(),
        slug: data.slug,
        description: data.description?.trim(),
        image: data.image,
        icon: data.icon,
        parentId: data.parentId,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
      },
      include: {
        parent: true,
        _count: { select: { products: true, children: true } },
      },
    });

    // Événement
    if (data.isActive === true && category.isActive === false) {
      ProductEvents.categoryActivated({
        entityId: updated.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        categoryName: updated.name,
      });
    } else if (data.isActive === false && category.isActive === true) {
      ProductEvents.categoryDeactivated({
        entityId: updated.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        categoryName: updated.name,
      });
    } else {
      ProductEvents.categoryUpdated({
        entityId: updated.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        categoryName: updated.name,
        categorySlug: updated.slug,
        metadata: { updatedFields: Object.keys(data) },
      });
    }

    return toCategoryDto(updated);
  }

  // ============================================
  // Activation / Désactivation
  // ============================================

  /**
   * Active une catégorie
   */
  async activate(id: string, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<CategoryDto> {
    return this.update(id, { isActive: true }, actor);
  }

  /**
   * Désactive une catégorie
   */
  async deactivate(id: string, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<CategoryDto> {
    // Vérifier s'il y a des produits actifs
    const activeProducts = await prisma.product.count({
      where: { categoryId: id, isActive: true },
    });

    if (activeProducts > 0) {
      throw new AppError(`Impossible de désactiver : ${activeProducts} produit(s) actif(s) dans cette catégorie`, 400, 'HAS_ACTIVE_PRODUCTS');
    }

    // Vérifier s'il y a des enfants actifs
    const activeChildren = await prisma.category.count({
      where: { parentId: id, isActive: true },
    });

    if (activeChildren > 0) {
      throw new AppError(`Impossible de désactiver : ${activeChildren} sous-catégorie(s) active(s)`, 400, 'HAS_ACTIVE_CHILDREN');
    }

    return this.update(id, { isActive: false }, actor);
  }

  // ============================================
  // Suppression
  // ============================================

  /**
   * Supprime une catégorie (seulement si vide)
   */
  async delete(id: string, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<void> {
    const category = await prisma.category.findUnique({
      where: { id },
      include: {
        _count: {
          select: { products: true, children: true },
        },
      },
    });

    if (!category) {
      throw new AppError('Catégorie non trouvée', 404, 'CATEGORY_NOT_FOUND');
    }

    if (category._count.products > 0) {
      throw new AppError('Impossible de supprimer : la catégorie contient des produits', 400, 'HAS_PRODUCTS');
    }

    if (category._count.children > 0) {
      throw new AppError('Impossible de supprimer : la catégorie a des sous-catégories', 400, 'HAS_CHILDREN');
    }

    await prisma.category.delete({ where: { id } });

    // Événement
    ProductEvents.categoryDeleted({
      entityId: id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      categoryName: category.name,
    });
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
      .substring(0, 120);
  }

  /**
   * Vérifie si une catégorie est descendante d'une autre
   */
  private async isDescendantOf(potentialAncestorId: string, descendantId: string): Promise<boolean> {
    let currentId: string | null = descendantId;

    while (currentId) {
      const category: { parentId: string | null } | null = await prisma.category.findUnique({
        where: { id: currentId },
        select: { parentId: true },
      });

      if (!category) return false;
      if (category.parentId === potentialAncestorId) return true;
      currentId = category.parentId;
    }

    return false;
  }
}

export const categoriesService = new CategoriesService();