import { Category, Product, ProductImage, ProductVariant, ProductCharacteristic } from '@prisma/client';
import { AuthUser } from '../../types/auth';

/**
 * Types et DTOs pour le module PRODUITS
 */

// ============================================
// Enums et statuts
// ============================================

export type ProductStatusValue = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export const PRODUCT_STATUS_LABELS: Record<ProductStatusValue, string> = {
  DRAFT: 'Brouillon',
  PUBLISHED: 'Publié',
  ARCHIVED: 'Archivé',
};

// ============================================
// DTOs de sortie
// ============================================

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  icon: string | null;
  parentId: string | null;
  parentName: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count?: {
    products: number;
    children: number;
  };
}

export interface CategoryTreeDto extends CategoryDto {
  children: CategoryTreeDto[];
}

export interface ProductImageDto {
  id: string;
  productId: string;
  url: string;
  alt: string | null;
  sortOrder: number;
  isPrimary: boolean;
}

export interface ProductVariantDto {
  id: string;
  productId: string;
  name: string;
  value: string;
  sku: string;
  priceAdjustment: number;
  stock: number;
  availableQuantity: number | null;
  isActive: boolean;
}

export interface ProductCharacteristicDto {
  id: string;
  productId: string;
  name: string;
  value: string;
  group: string | null;
  sortOrder: number;
}

export interface ProductDto {
  id: string;
  reference: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  basePrice: number;
  promoPrice: number | null;
  promoStartAt: Date | null;
  promoEndAt: Date | null;
  primaryImage: ProductImageDto | null;
  availableQuantity: number;
  categoryId: string;
  categoryName: string | null;
  supplierId: string | null;
  supplierName: string | null;
  brand: string | null;
  model: string | null;
  sku: string;
  barcode: string | null;
  weight: number | null;
  dimensions: Record<string, unknown> | null;
  warrantyMonths: number | null;
  status: ProductStatusValue;
  isActive: boolean;
  isFeatured: boolean;
  isNew: boolean;
  isBestSeller: boolean;
  metaTitle: string | null;
  metaDescription: string | null;
  createdAt: Date;
  updatedAt: Date;
  _count?: {
    images: number;
    variants: number;
    characteristics: number;
    orderItems: number;
  };
}

export interface ProductDetailDto extends ProductDto {
  description: string;
  images: ProductImageDto[];
  variants: ProductVariantDto[];
  characteristics: ProductCharacteristicDto[];
  category: CategoryDto | null;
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

export interface CategoryFilters {
  search?: string;
  parentId?: string | null;
  isActive?: boolean;
  sortBy?: CategorySortField;
  sortOrder?: 'asc' | 'desc';
}

export interface ProductFilters {
  search?: string;           // nom, référence, SKU, code-barres
  categoryId?: string;
  supplierId?: string;
  brand?: string;
  status?: ProductStatusValue;
  isActive?: boolean;
  isFeatured?: boolean;
  isNew?: boolean;
  isBestSeller?: boolean;
  priceMin?: number;
  priceMax?: number;
  hasPromo?: boolean;
  sortBy?: ProductSortField;
  sortOrder?: 'asc' | 'desc';
}

export type CategorySortField = 'name' | 'sortOrder' | 'createdAt' | 'updatedAt';
export type ProductSortField = 'name' | 'reference' | 'basePrice' | 'createdAt' | 'updatedAt' | 'sortOrder';

// ============================================
// Inputs pour mutations (inférés depuis Zod dans products.validators.ts)
// Voir products.validators.ts pour les types d'entrée:
// CreateCategoryInput, UpdateCategoryInput, CreateProductInput, UpdateProductInput,
// CreateImageInput, UpdateImageInput, CreateVariantInput, UpdateVariantInput,
// CreateCharacteristicInput, UpdateCharacteristicInput

// ============================================
// Export / Bulk Actions
// ============================================

export type ExportFormat = 'csv' | 'xlsx';

// Types d'entrée inférés depuis Zod dans products.validators.ts:
// CreateImageInput, UpdateImageInput, CreateVariantInput, UpdateVariantInput,
// CreateCharacteristicInput, UpdateCharacteristicInput, ExportProductsInput, BulkActionInput, BulkActionResult

// ============================================
// Helpers de conversion
// ============================================

export function toCategoryDto(category: Category & { parent?: Category | null; _count?: { products: number; children: number } }): CategoryDto {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    image: category.image,
    icon: category.icon,
    parentId: category.parentId,
    parentName: category.parent?.name || null,
    sortOrder: category.sortOrder,
    isActive: category.isActive,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
    _count: category._count ? {
      products: category._count.products,
      children: category._count.children,
    } : undefined,
  };
}

export function toCategoryTreeDto(category: Category & { children?: Category[]; parent?: Category | null; _count?: { products: number; children: number } }): CategoryTreeDto {
  const dto = toCategoryDto(category);
  return {
    ...dto,
    children: category.children?.map(c => toCategoryTreeDto(c)) || [],
  };
}

export function toProductImageDto(image: ProductImage): ProductImageDto {
  return {
    id: image.id,
    productId: image.productId,
    url: image.url,
    alt: image.alt,
    sortOrder: image.sortOrder,
    isPrimary: image.isPrimary,
  };
}

export function toProductVariantDto(
  variant: ProductVariant & {
    inventories?: Array<{ quantity: number; reservedQty: number }>;
  }
): ProductVariantDto {
  return {
    id: variant.id,
    productId: variant.productId,
    name: variant.name,
    value: variant.value,
    sku: variant.sku,
    priceAdjustment: Number(variant.priceAdjustment),
    stock: variant.stock,
    availableQuantity: variant.inventories
      ? variant.inventories.reduce(
          (total, inventory) => total + Math.max(0, inventory.quantity - inventory.reservedQty),
          0
        )
      : null,
    isActive: variant.isActive,
  };
}

export function toProductCharacteristicDto(char: ProductCharacteristic): ProductCharacteristicDto {
  return {
    id: char.id,
    productId: char.productId,
    name: char.name,
    value: char.value,
    group: char.group,
    sortOrder: char.sortOrder,
  };
}

export function toProductDto(product: Product & {
  category?: Category | null;
  supplier?: { id: string; name: string } | null;
  images?: ProductImage[];
  variants?: Array<Pick<ProductVariant, 'id' | 'isActive'>>;
  inventories?: Array<{ variantId: string | null; quantity: number; reservedQty: number }>;
  _count?: { images: number; variants: number; characteristics: number; orderItems: number };
}): ProductDto {
  const activeVariants = product.variants?.filter(variant => variant.isActive) ?? [];
  const relevantInventories = product.inventories?.filter(inventory =>
    activeVariants.length > 0
      ? inventory.variantId !== null &&
        activeVariants.some(variant => variant.id === inventory.variantId)
      : inventory.variantId === null
  );

  return {
    id: product.id,
    reference: product.reference,
    name: product.name,
    slug: product.slug,
    shortDescription: product.shortDescription,
    basePrice: Number(product.basePrice),
    promoPrice: product.promoPrice ? Number(product.promoPrice) : null,
    promoStartAt: product.promoStartAt,
    promoEndAt: product.promoEndAt,
    primaryImage: product.images?.[0] ? toProductImageDto(product.images[0]) : null,
    availableQuantity:
      relevantInventories?.reduce(
        (total, inventory) =>
          total + Math.max(0, inventory.quantity - inventory.reservedQty),
        0
      ) ?? 0,
    categoryId: product.categoryId,
    categoryName: product.category?.name || null,
    supplierId: product.supplierId,
    supplierName: product.supplier?.name || null,
    brand: product.brand,
    model: product.model,
    sku: product.sku,
    barcode: product.barcode,
    weight: product.weight ? Number(product.weight) : null,
    dimensions: product.dimensions as Record<string, unknown> | null,
    warrantyMonths: product.warrantyMonths,
    status: product.isActive ? (product.isFeatured ? 'PUBLISHED' : 'PUBLISHED') : 'ARCHIVED', // Map based on isActive
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    isNew: product.isNew,
    isBestSeller: product.isBestSeller,
    metaTitle: product.metaTitle,
    metaDescription: product.metaDescription,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    _count: product._count ? {
      images: product._count.images,
      variants: product._count.variants,
      characteristics: product._count.characteristics,
      orderItems: product._count.orderItems,
    } : undefined,
  };
}

export function toProductDetailDto(product: Product & {
  category?: Category | null;
  supplier?: { id: string; name: string } | null;
  images?: ProductImage[];
  variants?: Array<ProductVariant & { inventories?: Array<{ quantity: number; reservedQty: number }> }>;
  inventories?: Array<{ variantId: string | null; quantity: number; reservedQty: number }>;
  characteristics?: ProductCharacteristic[];
}): ProductDetailDto {
  const dto = toProductDto(product) as ProductDetailDto;
  dto.description = product.description;
  dto.images = product.images?.map(toProductImageDto) || [];
  dto.variants = product.variants?.map(toProductVariantDto) || [];
  dto.characteristics = product.characteristics?.map(toProductCharacteristicDto) || [];
  dto.category = product.category ? toCategoryDto(product.category) : null;
  return dto;
}

// ============================================
// Types pour contrôle d'accès
// ============================================

/**
 * Rôles back-office produits
 */
export const PRODUCTS_BACK_OFFICE_ROLES = [
  'ADMIN',
  'DIRECTION',
  'STOCK_MANAGER',
  'COMMERCIAL',
  'CONSEILLER',
  'LOGISTICS_MANAGER',
  'ACCOUNTANT',
  'TECH_LEAD',
  'TECHNICIAN',
] as const;

/**
 * Vérifie si un rôle peut accéder au back-office produits
 */
export function canAccessProductsBackOffice(role: string): boolean {
  return PRODUCTS_BACK_OFFICE_ROLES.includes(role as any);
}

/**
 * Vérifie si un rôle peut gérer les produits (créer, modifier, supprimer)
 */
export function canManageProducts(role: string): boolean {
  return ['ADMIN', 'DIRECTION', 'STOCK_MANAGER'].includes(role);
}

/**
 * Vérifie si un rôle peut gérer les catégories
 */
export function canManageCategories(role: string): boolean {
  return ['ADMIN', 'DIRECTION', 'STOCK_MANAGER'].includes(role);
}

/**
 * Vérifie si un rôle peut gérer les images
 */
export function canManageImages(role: string): boolean {
  return ['ADMIN', 'DIRECTION', 'STOCK_MANAGER'].includes(role);
}

/**
 * Vérifie si un rôle peut gérer les variantes
 */
export function canManageVariants(role: string): boolean {
  return ['ADMIN', 'DIRECTION', 'STOCK_MANAGER'].includes(role);
}

/**
 * Vérifie si un rôle peut exporter les produits
 */
export function canExportProducts(role: string): boolean {
  return ['ADMIN', 'DIRECTION', 'ACCOUNTANT'].includes(role);
}