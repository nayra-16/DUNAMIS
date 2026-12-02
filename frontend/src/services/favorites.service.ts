import api from '@/api/axios';
import { API_ENDPOINTS } from '@/api/endpoints';
import type { ApiResponse } from '@/types/api';
import type { Favorite } from '@/types/favorite';

export const favoritesService = {
  async list(): Promise<Favorite[]> {
    const response = await api.get<ApiResponse<{ favorites: Favorite[] }>>(
      API_ENDPOINTS.favorites.list
    );
    return response.data.data.favorites;
  },

  async add(productId: string): Promise<Favorite> {
    const response = await api.post<ApiResponse<{ favorite: Favorite }>>(
      API_ENDPOINTS.favorites.add,
      { productId }
    );
    return response.data.data.favorite;
  },

  async remove(productId: string): Promise<void> {
    await api.delete<ApiResponse<{ productId: string }>>(
      API_ENDPOINTS.favorites.remove(productId)
    );
  },
};
