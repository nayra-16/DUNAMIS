export type RelayStatus = 'PENDING_SETUP' | 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE' | 'FULL';

export interface AdminRelayPoint {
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
  openingHours?: Record<string, unknown>;
  capacity: number;
  currentLoad: number;
  availableCapacity: number;
  managerName?: string | null;
  managerPhone?: string | null;
  status: RelayStatus;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RelayPointInput {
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
  capacity: number;
  managerName?: string;
  managerPhone?: string;
}

export type RelayPointUpdateInput = Partial<Omit<RelayPointInput, 'code'>>;

export interface PaginatedRelayPoints {
  data: AdminRelayPoint[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
