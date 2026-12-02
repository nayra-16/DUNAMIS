import api from '@/api/axios';
import { API_ENDPOINTS } from '@/api/endpoints';
import type { ApiResponse } from '@/types/api';

export type PaymentStatus =
  | 'PENDING'
  | 'AUTHORIZED'
  | 'PAID'
  | 'FAILED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED'
  | 'DISPUTED';

export interface Payment {
  id: string;
  reference: string;
  orderId: string;
  orderReference: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  method: string;
  provider: string;
  providerRef: string | null;
  providerReference: string | null;
  checkoutUrl?: string | null;
  paidAt: string | null;
  failedAt: string | null;
  failureReason: string | null;
  createdAt: string;
  updatedAt: string;
  refunds?: Refund[];
}

export interface Refund {
  id: string;
  reference: string | null;
  paymentId: string;
  paymentReference?: string;
  amount: number;
  reason: string;
  status: string;
  providerRef: string | null;
  createdAt: string;
  processedAt: string | null;
}

export interface PaginatedPayments<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export const paymentsService = {
  async createCheckout(
    orderId: string,
    idempotencyKey: string
  ): Promise<{
    payment: Payment;
    checkoutUrl: string | null;
  }> {
    const response = await api.post<ApiResponse<{ payment: Payment; checkoutUrl: string | null }>>(
      API_ENDPOINTS.payments.create,
      { orderId },
      { headers: { 'X-Idempotency-Key': idempotencyKey } }
    );
    return response.data.data;
  },

  async getStatus(reference: string): Promise<Payment> {
    const response = await api.get<ApiResponse<Payment>>(API_ENDPOINTS.payments.status(reference));
    return response.data.data;
  },

  async listAdmin(params: {
    page: number;
    status?: string;
    search?: string;
  }): Promise<PaginatedPayments<Payment>> {
    const response = await api.get<
      ApiResponse<Payment[]> & { meta: PaginatedPayments<Payment>['meta'] }
    >(API_ENDPOINTS.payments.admin, { params: { ...params, limit: 20 } });
    return { data: response.data.data, meta: response.data.meta };
  },

  async getAdmin(paymentId: string): Promise<Payment & { events: Array<Record<string, unknown>> }> {
    const response = await api.get<
      ApiResponse<Payment & { events: Array<Record<string, unknown>> }>
    >(API_ENDPOINTS.payments.adminDetail(paymentId));
    return response.data.data;
  },

  async listRefunds(params: {
    page: number;
    status?: string;
    search?: string;
  }): Promise<PaginatedPayments<Refund>> {
    const response = await api.get<
      ApiResponse<Refund[]> & { meta: PaginatedPayments<Refund>['meta'] }
    >(API_ENDPOINTS.payments.adminRefunds, { params: { ...params, limit: 20 } });
    return { data: response.data.data, meta: response.data.meta };
  },

  async requestRefund(
    paymentId: string,
    amount: number,
    reason: string,
    idempotencyKey: string
  ): Promise<Refund> {
    const response = await api.post<ApiResponse<Refund>>(
      API_ENDPOINTS.payments.createRefund(paymentId),
      { amount, reason },
      { headers: { 'X-Idempotency-Key': idempotencyKey } }
    );
    return response.data.data;
  },
};
