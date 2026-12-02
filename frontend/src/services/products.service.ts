import api from '@/api/axios';
import { API_ENDPOINTS } from '@/api/endpoints';
import type { ApiMessageResponse, ApiResponse } from '@/types/api';
import type {
  AdminProduct,
  AdminProductDetail,
  AdminProductStatus,
  PaginatedResult,
  Product,
  ProductDetail,
  ProductFilters,
} from '@/types/catalog';

export interface AdminProductFilters extends ProductFilters {
  status?: AdminProductStatus;
  isActive?: boolean;
}

export interface ProductInput {
  reference: string;
  name: string;
  slug?: string;
  description: string;
  shortDescription?: string;
  basePrice: number;
  promoPrice?: number | null;
  promoStartAt?: string | null;
  promoEndAt?: string | null;
  categoryId: string;
  brand?: string;
  model?: string;
  sku: string;
  status?: AdminProductStatus;
  isActive?: boolean;
  isFeatured?: boolean;
  isNew?: boolean;
  isBestSeller?: boolean;
}

function toQuery(filters: ProductFilters): URLSearchParams {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      query.set(key, String(value));
    }
  });
  return query;
}

export const productsService = {
  async listAdmin(filters: AdminProductFilters = {}): Promise<PaginatedResult<AdminProduct>> {
    const response = await api.get<ApiResponse<PaginatedResult<AdminProduct>>>(
      API_ENDPOINTS.products.list,
      { params: { page: 1, limit: 20, sortBy: 'createdAt', sortOrder: 'desc', ...filters } }
    );
    return response.data.data;
  },

  async getAdminById(id: string): Promise<AdminProductDetail> {
    const response = await api.get<ApiResponse<{ product: AdminProductDetail }>>(
      API_ENDPOINTS.products.detail(id)
    );
    return response.data.data.product;
  },

  async create(input: ProductInput): Promise<AdminProductDetail> {
    const response = await api.post<ApiResponse<{ product: AdminProductDetail }>>(
      API_ENDPOINTS.products.create,
      input
    );
    return response.data.data.product;
  },

  async update(id: string, input: ProductInput): Promise<AdminProductDetail> {
    const response = await api.put<ApiResponse<{ product: AdminProductDetail }>>(
      API_ENDPOINTS.products.update(id),
      input
    );
    return response.data.data.product;
  },

  async updateStatus(id: string, status: AdminProductStatus): Promise<AdminProduct> {
    const response = await api.patch<ApiResponse<{ product: AdminProduct }>>(
      API_ENDPOINTS.products.status(id),
      { status }
    );
    return response.data.data.product;
  },

  async delete(id: string): Promise<void> {
    await api.delete<ApiMessageResponse>(API_ENDPOINTS.products.delete(id), {
      data: { confirm: true },
    });
  },

  async list(filters: ProductFilters = {}): Promise<PaginatedResult<Product>> {
    const response = await api.get<ApiResponse<PaginatedResult<Product>>>(
      API_ENDPOINTS.products.list,
      { params: toQuery({ page: 1, limit: 12, ...filters }) }
    );
    return response.data.data;
  },

  async getBySlug(slug: string): Promise<ProductDetail> {
    const response = await api.get<ApiResponse<{ product: ProductDetail }>>(
      API_ENDPOINTS.products.detailBySlug(slug)
    );
    return response.data.data.product;
  },

  async getPromotions(page = 1, limit = 3): Promise<PaginatedResult<Product>> {
    const response = await api.get<ApiResponse<PaginatedResult<Product>>>(
      API_ENDPOINTS.products.promotions,
      { params: { page, limit } }
    );
    return response.data.data;
  },

  async getFeatured(limit = 3): Promise<Product[]> {
    const response = await api.get<ApiResponse<{ products: Product[] }>>(
      API_ENDPOINTS.products.featured,
      { params: { limit } }
    );
    return response.data.data.products;
  },

  async getNew(limit = 3): Promise<Product[]> {
    const response = await api.get<ApiResponse<{ products: Product[] }>>(
      API_ENDPOINTS.products.new,
      { params: { limit } }
    );
    return response.data.data.products;
  },

  async getBestSellers(limit = 3): Promise<Product[]> {
    const response = await api.get<ApiResponse<{ products: Product[] }>>(
      API_ENDPOINTS.products.bestSellers,
      { params: { limit } }
    );
    return response.data.data.products;
  },
};
