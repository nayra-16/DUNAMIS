import api from '@/api/axios';
import { API_ENDPOINTS } from '@/api/endpoints';
import type {
  DeliveryAttemptStatus,
  DeliveryAttemptResult,
  DeliveryDetail,
  DeliveryStatus,
  PaginatedDeliveries,
  PaginatedDeliveryHistory,
} from '@/types/deliveries';

export const deliveriesService = {
  async list(page = 1, status?: DeliveryStatus): Promise<PaginatedDeliveries> {
    const response = await api.get<PaginatedDeliveries>(API_ENDPOINTS.deliveries.list, {
      params: { page, limit: 20, status, sortBy: 'createdAt', sortOrder: 'desc' },
    });
    return response.data;
  },

  async getById(id: string): Promise<DeliveryDetail> {
    const response = await api.get<DeliveryDetail>(API_ENDPOINTS.deliveries.detail(id));
    return response.data;
  },

  async createFromOrder(orderId: string, agentId: string): Promise<DeliveryDetail> {
    const response = await api.post<DeliveryDetail>(
      API_ENDPOINTS.deliveries.createFromOrder(orderId),
      { agentId }
    );
    return response.data;
  },

  async assignAgent(id: string, agentId: string): Promise<DeliveryDetail> {
    const response = await api.patch<DeliveryDetail>(API_ENDPOINTS.deliveries.assignAgent(id), {
      agentId,
    });
    return response.data;
  },

  async updateStatus(
    id: string,
    input: {
      status: DeliveryStatus;
      notes?: string;
      failureReason?: string;
      proofPhoto?: string;
    }
  ): Promise<DeliveryDetail> {
    const response = await api.patch<DeliveryDetail>(API_ENDPOINTS.deliveries.status(id), input);
    return response.data;
  },

  async confirm(
    id: string,
    input: { proofPhoto?: string; proofSignature?: string; notes?: string }
  ): Promise<DeliveryDetail> {
    const response = await api.post<DeliveryDetail>(API_ENDPOINTS.deliveries.confirm(id), input);
    return response.data;
  },

  async createAttempt(
    id: string,
    input: { status: Exclude<DeliveryAttemptStatus, 'SUCCESS'>; notes?: string }
  ): Promise<DeliveryAttemptResult> {
    const response = await api.post<DeliveryAttemptResult>(
      API_ENDPOINTS.deliveries.attempts(id),
      input
    );
    return response.data;
  },

  async reschedule(id: string, scheduledAt: string, reason?: string): Promise<DeliveryDetail> {
    const response = await api.post<DeliveryDetail>(API_ENDPOINTS.deliveries.reschedule(id), {
      scheduledAt,
      reason,
    });
    return response.data;
  },

  async history(id: string): Promise<PaginatedDeliveryHistory> {
    const response = await api.get<PaginatedDeliveryHistory>(
      API_ENDPOINTS.deliveries.history(id),
      { params: { page: 1, limit: 100 } }
    );
    return response.data;
  },
};
