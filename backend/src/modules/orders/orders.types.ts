import { OrderStatus, PaymentStatus, DeliveryType } from '@prisma/client';

// Request/Response types for Orders API

export interface CreateOrderFromCartInput {
  deliveryType: DeliveryType;
  deliveryAddressId?: string;
  relayPointId?: string;
  notes?: string;
  idempotencyKey?: string;
}

export interface OrderItemOutput {
  id: string;
  productId: string;
  variantId: string | null;
  productName: string;
  productSku: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  warrantyEndsAt: Date | null;
}

export interface OrderStatusHistoryOutput {
  id: string;
  status: OrderStatus;
  notes: string | null;
  createdBy: string | null;
  createdAt: Date;
}

export interface OrderOutput {
  id: string;
  reference: string;
  userId: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  deliveryType: DeliveryType;
  deliveryAddressId: string | null;
  relayPointId: string | null;
  deliveryFee: number;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  notes: string | null;
  confirmedAt: Date | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  items: OrderItemOutput[];
  statusHistory: OrderStatusHistoryOutput[];
  deliveryAddress?: {
    id: string;
    firstName: string;
    lastName: string;
    line1: string;
    line2: string | null;
    neighborhood: string | null;
    deliveryInstructions: string | null;
    city: string;
    commune: string;
    region: string;
    country: string;
    phone: string;
  } | null;
  relayPoint?: {
    id: string;
    name: string;
    address: string;
    commune: string;
    city: string;
    phone: string | null;
  } | null;
}

export interface OrderListParams {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: 'createdAt' | 'total' | 'status';
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedOrdersResponse {
  data: OrderOutput[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface UpdateOrderStatusInput {
  status: OrderStatus;
  notes?: string;
}

export interface OrderCalculation {
  subtotal: number;
  deliveryFee: number;
  discount: number;
  tax: number;
  total: number;
}

// Stock verification result
export interface StockVerificationResult {
  available: boolean;
  items: Array<{
    productId: string;
    variantId: string | null;
    requestedQty: number;
    availableQty: number;
    productName: string;
  }>;
  unavailableItems: Array<{
    productId: string;
    variantId: string | null;
    requestedQty: number;
    availableQty: number;
    productName: string;
  }>;
}