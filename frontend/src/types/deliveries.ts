export type DeliveryStatus =
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'DELIVERED'
  | 'FAILED'
  | 'RETURNED_TO_RELAY';

export type DeliveryAttemptStatus =
  | 'SUCCESS'
  | 'CUSTOMER_ABSENT'
  | 'ADDRESS_NOT_FOUND'
  | 'REFUSED'
  | 'OTHER';

export interface DeliveryListItem {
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
  scheduledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedDeliveries {
  data: DeliveryListItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface DeliveryDetail extends DeliveryListItem {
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
  };
  startedAt: string | null;
  completedAt: string | null;
  failedAt: string | null;
  failureReason: string | null;
  proofPhoto: string | null;
  notes: string | null;
  attempts: Array<{
    id: string;
    attemptedAt: string;
    status: DeliveryAttemptStatus;
    notes: string | null;
  }>;
}

export interface DeliveryHistoryEntry {
  id: string;
  type: 'STATUS_CHANGED' | 'ATTEMPT_CREATED' | 'AGENT_ASSIGNED' | 'RESCHEDULED' | 'CONFIRMED';
  description: string;
  createdAt: string;
}

export interface DeliveryAttemptResult {
  id: string;
  deliveryId: string;
  attemptedAt: string;
  status: DeliveryAttemptStatus;
  notes: string | null;
}

export interface PaginatedDeliveryHistory {
  data: DeliveryHistoryEntry[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface DeliveryAgent {
  id: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: 'DELIVERY_AGENT';
  status: 'ACTIVE';
}
