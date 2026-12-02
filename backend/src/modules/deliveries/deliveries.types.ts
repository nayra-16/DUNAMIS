import { Delivery, DeliveryStatus, DeliveryAttempt, AttemptStatus, Package, PackageStatus, Order, OrderStatus, DeliveryType, User, Address, RelayPoint } from '@prisma/client';

// Request/Response types for Deliveries API

export interface DeliveryOutput {
  id: string;
  packageId: string;
  packageTrackingNumber: string;
  orderId: string;
  orderReference: string;
  agentId: string;
  agentName: string;
  agentPhone: string | null;
  addressId: string;
  address: {
    id: string;
    line1: string;
    line2: string | null;
    city: string;
    commune: string;
    region: string;
    country: string;
    latitude: number | null;
    longitude: number | null;
  };
  status: DeliveryStatus;
  scheduledAt: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  failedAt: Date | null;
  failureReason: string | null;
  proofPhoto: string | null;
  proofSignature: string | null;
  gpsLatitude: number | null;
  gpsLongitude: number | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  attempts: DeliveryAttemptOutput[];
}

export interface DeliveryListOutput {
  id: string;
  packageId: string;
  packageTrackingNumber: string;
  orderId: string;
  orderReference: string;
  agentId: string;
  agentName: string;
  address: {
    city: string;
    commune: string;
    line1: string;
  };
  status: DeliveryStatus;
  scheduledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DeliveryQueryParams {
  page?: number;
  limit?: number;
  status?: DeliveryStatus;
  agentId?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'scheduledAt' | 'status';
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedDeliveryResponse {
  data: DeliveryListOutput[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CreateDeliveryInput {
  packageId: string;
  agentId: string;
  addressId: string;
  scheduledAt?: string;
  notes?: string;
}

export interface UpdateDeliveryInput {
  agentId?: string;
  addressId?: string;
  scheduledAt?: string | null;
  notes?: string;
}

export interface AssignAgentInput {
  agentId: string;
}

export interface UpdateDeliveryStatusInput {
  status: DeliveryStatus;
  gpsLatitude?: number;
  gpsLongitude?: number;
  notes?: string;
  failureReason?: string;
  proofPhoto?: string;
  proofSignature?: string;
}

export interface CreateAttemptInput {
  status: AttemptStatus;
  notes?: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
}

export interface DeliveryAttemptOutput {
  id: string;
  deliveryId: string;
  attemptedAt: Date;
  status: AttemptStatus;
  notes: string | null;
  gpsLatitude: number | null;
  gpsLongitude: number | null;
}

export interface RescheduleDeliveryInput {
  scheduledAt: string;
  reason?: string;
}

export interface ConfirmDeliveryInput {
  proofPhoto?: string;
  proofSignature?: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
  notes?: string;
}

export interface DeliveryHistoryOutput {
  id: string;
  type: 'STATUS_CHANGED' | 'ATTEMPT_CREATED' | 'AGENT_ASSIGNED' | 'RESCHEDULED' | 'CONFIRMED';
  description: string;
  performedBy: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

export interface DeliveryStatsOutput {
  totalDeliveries: number;
  assigned: number;
  inProgress: number;
  delivered: number;
  failed: number;
  returnedToRelay: number;
  deliveryRate: number;
  failureRate: number;
  averageDeliveryTimeMinutes: number | null;
}