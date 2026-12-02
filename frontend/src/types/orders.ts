export type DeliveryType = 'HOME_DELIVERY' | 'RELAY_PICKUP';

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PAID'
  | 'PREPARING'
  | 'SHIPPED'
  | 'IN_TRANSIT'
  | 'AT_RELAY'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED'
  | 'FAILED_DELIVERY'
  | 'RETURNED';

export interface OrderQuote {
  subtotal: number;
  deliveryFee: number;
  discount: number;
  tax: number;
  total: number;
}

export interface DeliveryAddress {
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
}

export interface UserAddress extends DeliveryAddress {
  label: string;
  isDefault: boolean;
}

export interface CreateAddressInput {
  label: string;
  firstName: string;
  lastName: string;
  phone: string;
  line1: string;
  line2?: string;
  neighborhood: string;
  deliveryInstructions?: string;
  city: string;
  commune: string;
  region: string;
  country: string;
  isDefault: boolean;
}

export interface RelayPoint {
  id: string;
  name: string;
  address: string;
  commune: string;
  city: string;
  phone: string | null;
  availableCapacity: number;
}

export interface OrderItem {
  id: string;
  productId: string;
  variantId: string | null;
  productName: string;
  productSku: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  warrantyEndsAt: string | null;
}

export interface OrderStatusHistory {
  id: string;
  status: OrderStatus;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface Order {
  id: string;
  reference: string;
  status: OrderStatus;
  paymentStatus: string;
  deliveryType: DeliveryType;
  deliveryAddressId: string | null;
  relayPointId: string | null;
  deliveryFee: number;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  statusHistory: OrderStatusHistory[];
  deliveryAddress?: DeliveryAddress | null;
  relayPoint?: Pick<RelayPoint, 'id' | 'name' | 'address' | 'commune' | 'city' | 'phone'> | null;
}

export interface PaginatedOrders {
  data: Order[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface AdminOrderStats {
  total: number;
  pending: number;
  confirmed: number;
  preparing: number;
  shipped: number;
  delivered: number;
  cancelled: number;
  totalRevenue: number;
}

export interface CreateOrderInput {
  deliveryType: DeliveryType;
  deliveryAddressId?: string;
  relayPointId?: string;
  notes?: string;
  idempotencyKey: string;
}
