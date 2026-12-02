import api from '@/api/axios';
import { API_ENDPOINTS } from '@/api/endpoints';
import type { ApiResponse } from '@/types/api';
import type {
  AdminRelayPoint,
  PaginatedRelayPoints,
  RelayPointInput,
  RelayPointUpdateInput,
  RelayStatus,
} from '@/types/relays';

export interface AdminRelayFilters {
  page?: number;
  limit?: number;
  search?: string;
  status?: RelayStatus;
  city?: string;
  commune?: string;
}

export const relaysAdminService = {
  async list(filters: AdminRelayFilters = {}): Promise<PaginatedRelayPoints> {
    const response = await api.get<
      ApiResponse<AdminRelayPoint[]> & { meta: PaginatedRelayPoints['meta'] }
    >(API_ENDPOINTS.relays.list, {
      params: { page: 1, limit: 20, sortBy: 'name', sortOrder: 'asc', ...filters },
    });
    return { data: response.data.data, meta: response.data.meta };
  },

  async getById(id: string): Promise<AdminRelayPoint> {
    const response = await api.get<ApiResponse<AdminRelayPoint>>(API_ENDPOINTS.relays.detail(id));
    return response.data.data;
  },

  async create(input: RelayPointInput): Promise<AdminRelayPoint> {
    const response = await api.post<ApiResponse<AdminRelayPoint>>(
      API_ENDPOINTS.relays.create,
      input
    );
    return response.data.data;
  },

  async update(id: string, input: RelayPointUpdateInput): Promise<AdminRelayPoint> {
    const response = await api.patch<ApiResponse<AdminRelayPoint>>(
      API_ENDPOINTS.relays.update(id),
      input
    );
    return response.data.data;
  },

  async setActive(id: string, active: boolean): Promise<AdminRelayPoint> {
    const response = await api.post<ApiResponse<AdminRelayPoint>>(
      active ? API_ENDPOINTS.relays.activate(id) : API_ENDPOINTS.relays.deactivate(id)
    );
    return response.data.data;
  },

  async delete(id: string): Promise<void> {
    await api.delete<ApiResponse<unknown>>(API_ENDPOINTS.relays.delete(id));
  },
};
