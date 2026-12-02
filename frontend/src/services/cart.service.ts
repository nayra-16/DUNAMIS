import api from '@/api/axios';
import { API_ENDPOINTS } from '@/api/endpoints';
import type {
  AddCartItemInput,
  CartMergeResult,
  CartOperationResult,
} from '@/types/cart';

export const cartService = {
  async getCurrent(): Promise<CartOperationResult> {
    const response = await api.get<CartOperationResult>(API_ENDPOINTS.cart.current);
    return response.data;
  },

  async addItem(input: AddCartItemInput): Promise<CartOperationResult> {
    const response = await api.post<CartOperationResult>(API_ENDPOINTS.cart.current, {
      productId: input.productId,
      variantId: input.variantId,
      quantity: input.quantity,
    });
    return response.data;
  },

  async updateItem(itemId: string, quantity: number): Promise<CartOperationResult> {
    const response = await api.put<CartOperationResult>(API_ENDPOINTS.cart.item(itemId), {
      quantity,
    });
    return response.data;
  },

  async removeItem(itemId: string): Promise<CartOperationResult> {
    const response = await api.delete<CartOperationResult>(API_ENDPOINTS.cart.item(itemId));
    return response.data;
  },

  async clear(): Promise<CartOperationResult> {
    const response = await api.delete<CartOperationResult>(API_ENDPOINTS.cart.current);
    return response.data;
  },

  async mergeGuestCart(): Promise<CartMergeResult> {
    const response = await api.post<CartMergeResult>(API_ENDPOINTS.cart.merge, {});
    return response.data;
  },
};
