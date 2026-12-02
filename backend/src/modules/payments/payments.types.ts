import { PaymentMethod, PaymentStatus, RefundStatus } from '@prisma/client';

export interface CreatePaymentInput {
  orderId: string;
}

export interface PaymentListQuery {
  page: number;
  limit: number;
  status?: PaymentStatus;
  search?: string;
}

export interface RefundListQuery {
  page: number;
  limit: number;
  status?: RefundStatus;
  search?: string;
}

export interface PaymentView {
  id: string;
  reference: string;
  orderId: string;
  orderReference: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  method: PaymentMethod;
  provider: string;
  providerRef: string | null;
  providerReference: string | null;
  checkoutUrl?: string | null;
  paidAt: Date | null;
  failedAt: Date | null;
  failureReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  refunds?: Array<{
    id: string;
    reference: string | null;
    amount: number;
    reason: string;
    status: RefundStatus;
    providerRef: string | null;
    createdAt: Date;
    processedAt: Date | null;
  }>;
}

export interface FedaPayTransaction {
  id: string | number;
  reference?: string;
  status: string;
  amount: number | string;
  currency?: { iso?: string; id?: string | number };
  currency_id?: string | number;
  custom_metadata?: Record<string, unknown>;
  merchant_reference?: string;
  mode?: string;
  refunded_amount?: number | string;
}

export interface FedaPayEvent {
  id?: string | number;
  name: string;
  object: {
    id?: string | number;
    [key: string]: unknown;
  };
}
