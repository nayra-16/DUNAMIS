import api from '@/api/axios';
import { API_ENDPOINTS } from '@/api/endpoints';
import type { ApiResponse } from '@/types/api';
import type {
  AdminOrderStats,
  CreateAddressInput,
  CreateOrderInput,
  DeliveryType,
  Order,
  OrderQuote,
  OrderStatus,
  PaginatedOrders,
  RelayPoint,
  UserAddress,
} from '@/types/orders';

export const ordersService = {
  async quote(deliveryType: DeliveryType): Promise<OrderQuote> {
    const response = await api.get<ApiResponse<OrderQuote>>(API_ENDPOINTS.orders.quote, {
      params: { deliveryType },
    });
    return response.data.data;
  },

  async list(page = 1): Promise<PaginatedOrders> {
    const response = await api.get<ApiResponse<Order[]> & { meta: PaginatedOrders['meta'] }>(
      API_ENDPOINTS.orders.list,
      { params: { page, limit: 20 } }
    );
    return { data: response.data.data, meta: response.data.meta };
  },

  async listAdmin(page = 1, status?: string): Promise<PaginatedOrders> {
    const response = await api.get<ApiResponse<Order[]> & { meta: PaginatedOrders['meta'] }>(
      API_ENDPOINTS.orders.admin,
      { params: { page, limit: 100, status } }
    );
    return { data: response.data.data, meta: response.data.meta };
  },

  async getAdminStats(): Promise<AdminOrderStats> {
    const response = await api.get<ApiResponse<AdminOrderStats>>(API_ENDPOINTS.orders.stats);
    return response.data.data;
  },

  async updateStatus(orderId: string, status: OrderStatus, notes?: string): Promise<Order> {
    const response = await api.patch<ApiResponse<Order>>(API_ENDPOINTS.orders.status(orderId), {
      status,
      notes,
    });
    return response.data.data;
  },

  async getById(orderId: string): Promise<Order> {
    const response = await api.get<ApiResponse<Order>>(API_ENDPOINTS.orders.detail(orderId));
    return response.data.data;
  },

  async create(input: CreateOrderInput): Promise<Order> {
    const response = await api.post<ApiResponse<Order>>(API_ENDPOINTS.orders.create, input);
    return response.data.data;
  },
};

export const checkoutService = {
  async listAddresses(): Promise<UserAddress[]> {
    const response = await api.get<ApiResponse<{ addresses: UserAddress[] }>>(
      API_ENDPOINTS.addresses.list
    );
    return response.data.data.addresses;
  },

  async createAddress(input: CreateAddressInput): Promise<UserAddress> {
    const response = await api.post<ApiResponse<{ address: UserAddress }>>(
      API_ENDPOINTS.addresses.create,
      input
    );
    return response.data.data.address;
  },

  async searchRelays(city?: string): Promise<RelayPoint[]> {
    const response = await api.get<ApiResponse<RelayPoint[]>>(API_ENDPOINTS.relays.search, {
      params: { city: city || undefined, hasCapacity: true, isActive: true, limit: 50 },
    });
    return response.data.data;
  },
};
