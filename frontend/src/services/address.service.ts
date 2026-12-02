import api from '@/api/axios';
import { API_ENDPOINTS } from '@/api/endpoints';
import type { ApiMessageResponse, ApiResponse } from '@/types/api';
import type { CreateAddressInput, UserAddress } from '@/types/orders';

export type UpdateAddressInput = Partial<CreateAddressInput>;

export const addressService = {
  async list(): Promise<UserAddress[]> {
    const response = await api.get<ApiResponse<{ addresses: UserAddress[] }>>(
      API_ENDPOINTS.addresses.list
    );
    return response.data.data.addresses;
  },

  async create(input: CreateAddressInput): Promise<UserAddress> {
    const response = await api.post<ApiResponse<{ address: UserAddress }>>(
      API_ENDPOINTS.addresses.create,
      input
    );
    return response.data.data.address;
  },

  async update(id: string, input: UpdateAddressInput): Promise<UserAddress> {
    const response = await api.put<ApiResponse<{ address: UserAddress }>>(
      API_ENDPOINTS.addresses.update(id),
      input
    );
    return response.data.data.address;
  },

  async setDefault(id: string): Promise<UserAddress> {
    const response = await api.patch<ApiResponse<{ address: UserAddress }>>(
      API_ENDPOINTS.addresses.setDefault(id)
    );
    return response.data.data.address;
  },

  async remove(id: string): Promise<void> {
    await api.delete<ApiMessageResponse>(API_ENDPOINTS.addresses.delete(id));
  },
};
