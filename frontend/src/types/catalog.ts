export interface ProductImage {
  id: string;
  productId: string;
  url: string;
  alt: string | null;
  sortOrder: number;
  isPrimary: boolean;
}

export interface ProductVariant {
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

export interface ProductCharacteristic {
  id: string;
  productId: string;
  name: string;
  value: string;
  group: string | null;
  sortOrder: number;
}

export interface Product {
  id: string;
  reference: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  basePrice: number;
  promoPrice: number | null;
  promoStartAt: string | null;
  promoEndAt: string | null;
  primaryImage: ProductImage | null;
  availableQuantity: number;
  categoryId: string;
  categoryName: string | null;
  brand: string | null;
  model: string | null;
  warrantyMonths: number | null;
  isActive: boolean;
  isFeatured: boolean;
  isNew: boolean;
  isBestSeller: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductDetail extends Product {
  description: string;
  images: ProductImage[];
  variants: ProductVariant[];
  characteristics: ProductCharacteristic[];
  category: Category | null;
}

export type AdminProductStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface AdminProduct extends Product {
  reference: string;
  name: string;
  slug: string;
  sku: string;
  barcode: string | null;
  supplierId: string | null;
  supplierName: string | null;
  model: string | null;
  weight: number | null;
  dimensions: Record<string, unknown> | null;
  status: AdminProductStatus;
  metaTitle: string | null;
  metaDescription: string | null;
  _count?: {
    images: number;
    variants: number;
    characteristics: number;
    orderItems: number;
  };
}

export interface AdminProductDetail extends ProductDetail, AdminProduct {
  description: string;
}

export interface Category {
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
  createdAt: string;
  updatedAt: string;
  _count?: {
    products: number;
    children: number;
  };
}

export interface CategoryTree extends Category {
  children: CategoryTree[];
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

export interface ProductFilters {
  search?: string;
  categoryId?: string;
  priceMin?: number;
  priceMax?: number;
  hasPromo?: boolean;
  isFeatured?: boolean;
  isNew?: boolean;
  isBestSeller?: boolean;
  sortBy?: 'name' | 'reference' | 'basePrice' | 'createdAt' | 'updatedAt' | 'sortOrder';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}
