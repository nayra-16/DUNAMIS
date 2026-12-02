import api from '@/api/axios';
import { API_ENDPOINTS } from '@/api/endpoints';
import type { ApiMessageResponse, ApiResponse } from '@/types/api';
import type { Category, CategoryTree, PaginatedResult } from '@/types/catalog';

export interface AdminCategoryFilters {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  sortBy?: 'name' | 'sortOrder' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}

export interface CategoryInput {
  name: string;
  slug?: string;
  description?: string | null;
  image?: string | null;
  icon?: string | null;
  parentId?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export const categoriesService = {
  async listAdmin(filters: AdminCategoryFilters = {}): Promise<PaginatedResult<Category>> {
    const response = await api.get<ApiResponse<PaginatedResult<Category>>>(
      API_ENDPOINTS.categories.list,
      {
        params: {
          page: 1,
          limit: 20,
          sortBy: 'sortOrder',
          sortOrder: 'asc',
          ...filters,
        },
      }
    );
    return response.data.data;
  },

  async create(input: CategoryInput): Promise<Category> {
    const response = await api.post<ApiResponse<{ category: Category }>>(
      API_ENDPOINTS.categories.create,
      input
    );
    return response.data.data.category;
  },

  async update(id: string, input: CategoryInput): Promise<Category> {
    const response = await api.put<ApiResponse<{ category: Category }>>(
      API_ENDPOINTS.categories.update(id),
      input
    );
    return response.data.data.category;
  },

  async activate(id: string): Promise<Category> {
    const response = await api.patch<ApiResponse<{ category: Category }>>(
      API_ENDPOINTS.categories.activate(id)
    );
    return response.data.data.category;
  },

  async deactivate(id: string): Promise<Category> {
    const response = await api.patch<ApiResponse<{ category: Category }>>(
      API_ENDPOINTS.categories.deactivate(id)
    );
    return response.data.data.category;
  },

  async delete(id: string): Promise<void> {
    await api.delete<ApiMessageResponse>(API_ENDPOINTS.categories.delete(id));
  },

  async list(search?: string): Promise<PaginatedResult<Category>> {
    const response = await api.get<ApiResponse<PaginatedResult<Category>>>(
      API_ENDPOINTS.categories.list,
      { params: { page: 1, limit: 100, sortBy: 'sortOrder', sortOrder: 'asc', search } }
    );
    return response.data.data;
  },

  async getTree(): Promise<CategoryTree[]> {
    const response = await api.get<ApiResponse<{ categories: CategoryTree[] }>>(
      API_ENDPOINTS.categories.tree
    );
    return response.data.data.categories;
  },

  async getBySlug(slug: string): Promise<Category> {
    const response = await api.get<ApiResponse<{ category: Category }>>(
      API_ENDPOINTS.categories.detailBySlug(slug)
    );
    return response.data.data.category;
  },
};
