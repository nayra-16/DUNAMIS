import { RelayPoint, RelayStatus, Package, PackageStatus, Handover, HandoverStatus } from '@prisma/client';

// Request/Response types for Relays API

export interface RelayPointOutput {
  id: string;
  name: string;
  code: string;
  address: string;
  commune: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  email: string | null;
  openingHours: Record<string, unknown>;
  capacity: number;
  currentLoad: number;
  availableCapacity: number;
  managerName: string | null;
  managerPhone: string | null;
  status: RelayStatus;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  agent?: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    email: string;
  } | null;
  packagesCount?: number;
  handoversCount?: number;
}

export interface RelayPointListOutput {
  id: string;
  name: string;
  code: string;
  address: string;
  commune: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  email: string | null;
  capacity: number;
  currentLoad: number;
  availableCapacity: number;
  status: RelayStatus;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  packagesCount?: number;
}

export interface RelayQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: RelayStatus;
  isActive?: boolean;
  city?: string;
  commune?: string;
  sortBy?: 'name' | 'code' | 'city' | 'commune' | 'createdAt' | 'currentLoad' | 'status';
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedRelayResponse {
  data: RelayPointListOutput[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CreateRelayPointInput {
  name: string;
  code: string;
  address: string;
  commune: string;
  city: string;
  latitude?: number;
  longitude?: number;
  phone?: string;
  email?: string;
  openingHours?: Record<string, unknown>;
  capacity?: number;
  managerName?: string;
  managerPhone?: string;
}

export interface UpdateRelayPointInput {
  name?: string;
  address?: string;
  commune?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  phone?: string;
  email?: string;
  openingHours?: Record<string, unknown>;
  capacity?: number;
  managerName?: string;
  managerPhone?: string;
  status?: RelayStatus;
  isActive?: boolean;
}

export interface RelayPackageOutput {
  id: string;
  trackingNumber: string;
  orderId: string;
  orderReference: string;
  status: PackageStatus;
  weight: number | null;
  dimensions: Record<string, unknown> | null;
  pickupCode: string;
  pickupCodeExpiresAt: Date | null;
  receivedAt: Date | null;
  readyAt: Date | null;
  pickedUpAt: Date | null;
  deliveredAt: Date | null;
  returnedAt: Date | null;
  returnReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  order?: {
    id: string;
    reference: string;
    userId: string;
    userName: string;
    userPhone: string | null;
    deliveryType: string;
    status: string;
  } | null;
  events: Array<{
    id: string;
    status: PackageStatus;
    location: string | null;
    notes: string | null;
    createdAt: Date;
  }>;
}

export interface ReceivePackageInput {
  notes?: string;
}

export interface PickupPackageInput {
  pickupCode: string;
  notes?: string;
}

export interface HandoverOutput {
  id: string;
  packageId: string;
  trackingNumber: string;
  fromRelayId: string | null;
  fromRelayName: string | null;
  toRelayId: string | null;
  toRelayName: string | null;
  toAgentId: string | null;
  toAgentName: string | null;
  status: HandoverStatus;
  handedOverAt: Date | null;
  receivedAt: Date | null;
  notes: string | null;
  createdAt: Date;
}

export interface RelayHistoryOutput {
  id: string;
  type: 'PACKAGE_RECEIVED' | 'PACKAGE_PICKED_UP' | 'PACKAGE_RETURNED' | 'HANDOVER_SENT' | 'HANDOVER_RECEIVED' | 'STATUS_CHANGED';
  packageId: string | null;
  trackingNumber: string | null;
  description: string;
  performedBy: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

export interface RelaySearchParams {
  city?: string;
  commune?: string;
  address?: string;
  name?: string;
  hasCapacity?: boolean;
  isActive?: boolean;
  latitude?: number;
  longitude?: number;
  radiusKm?: number;
  limit?: number;
}

export interface NearbyRelayOutput {
  id: string;
  name: string;
  code: string;
  address: string;
  commune: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  openingHours: Record<string, unknown>;
  capacity: number;
  currentLoad: number;
  availableCapacity: number;
  distanceKm: number | null;
}

export interface RelayStatsOutput {
  totalRelays: number;
  activeRelays: number;
  inactiveRelays: number;
  fullRelays: number;
  maintenanceRelays: number;
  totalCapacity: number;
  totalCurrentLoad: number;
  totalAvailableCapacity: number;
  averageLoadPercentage: number;
}