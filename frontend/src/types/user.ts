export type UserRole =
  | 'CLIENT'
  | 'ADMIN'
  | 'DIRECTION'
  | 'CONSEILLER'
  | 'COMMERCIAL'
  | 'STOCK_MANAGER'
  | 'RELAY_AGENT'
  | 'DELIVERY_AGENT'
  | 'TECHNICIAN'
  | 'TECH_LEAD'
  | 'LOGISTICS_MANAGER'
  | 'ACCOUNTANT';

export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION' | 'DELETED';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  avatar: string | null;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}
