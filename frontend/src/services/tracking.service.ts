import api from '@/api/axios';
import { API_ENDPOINTS } from '@/api/endpoints';
import type { ApiResponse } from '@/types/api';
import type { OrderTracking } from '@/types/tracking';

export const trackingService = {
  async getByOrderId(orderId: string): Promise<OrderTracking> {
    const response = await api.get<ApiResponse<OrderTracking>>(
      API_ENDPOINTS.tracking.order(orderId)
    );
    return response.data.data;
  },
};
