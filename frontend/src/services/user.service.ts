import api from '@/api/axios';
import { API_ENDPOINTS } from '@/api/endpoints';
import type { ApiResponse } from '@/types/api';
import type { DeliveryAgent } from '@/types/deliveries';
import type { User } from '@/types/user';

export interface AdminUserListItem extends User {
  _count?: {
    orders: number;
    addresses: number;
    tickets: number;
  };
}

export interface AdminUserListParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: User['role'];
  status?: User['status'];
}

export interface AdminUserListResult {
  data: AdminUserListItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminUserUpdateInput {
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  avatar?: string | null;
}

export interface AdminUserStatusInput {
  status: User['status'];
  reason: string;
}

export interface AdminUserRoleInput {
  role: User['role'];
  reason: string;
}

export interface AdminUserCreateInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: User['role'];
  status: Exclude<User['status'], 'DELETED'>;
}

export const userService = {
  async getCurrentUser(): Promise<User> {
    const response = await api.get<ApiResponse<{ user: User }>>(API_ENDPOINTS.auth.me);
    return response.data.data.user;
  },

  async listDeliveryAgents(): Promise<DeliveryAgent[]> {
    const response = await api.get<
      ApiResponse<{
        data: DeliveryAgent[];
        meta: { page: number; limit: number; total: number; totalPages: number };
      }>
    >(API_ENDPOINTS.users.list, {
      params: { role: 'DELIVERY_AGENT', status: 'ACTIVE', page: 1, limit: 100 },
    });
    return response.data.data.data;
  },

  async listUsers(params: AdminUserListParams = {}): Promise<AdminUserListResult> {
    const response = await api.get<ApiResponse<AdminUserListResult>>(API_ENDPOINTS.users.list, {
      params: { page: 1, limit: 20, ...params },
    });
    return response.data.data;
  },

  async getAdminUser(id: string): Promise<AdminUserListItem> {
    const response = await api.get<ApiResponse<{ user: AdminUserListItem }>>(
      API_ENDPOINTS.users.detail(id)
    );
    return response.data.data.user;
  },

  async createAdminUser(input: AdminUserCreateInput): Promise<User> {
    const response = await api.post<ApiResponse<{ user: User }>>(API_ENDPOINTS.users.list, input);
    return response.data.data.user;
  },

  async updateAdminUser(id: string, input: AdminUserUpdateInput): Promise<User> {
    const response = await api.put<ApiResponse<{ user: User }>>(
      API_ENDPOINTS.users.update(id),
      input
    );
    return response.data.data.user;
  },

  async updateAdminUserStatus(id: string, input: AdminUserStatusInput): Promise<User> {
    const response = await api.patch<ApiResponse<{ user: User }>>(
      API_ENDPOINTS.users.status(id),
      input
    );
    return response.data.data.user;
  },

  async updateAdminUserRole(id: string, input: AdminUserRoleInput): Promise<User> {
    const response = await api.patch<ApiResponse<{ user: User }>>(
      API_ENDPOINTS.users.role(id),
      input
    );
    return response.data.data.user;
  },

  async deleteAdminUser(id: string, reason: string): Promise<void> {
    await api.delete<ApiResponse<unknown>>(API_ENDPOINTS.users.delete(id), {
      data: { confirm: true, reason },
    });
  },
};
