export interface TrackingEvent {
  id: string;
  status: string;
  location: string | null;
  notes: string | null;
  createdAt: string;
}

export interface TrackingStep {
  key: string;
  label: string;
  order: number;
  completed: boolean;
  current: boolean;
}

export interface OrderTracking {
  id: string;
  trackingNumber: string;
  orderId: string;
  orderReference: string;
  status: string;
  deliveryType: 'HOME_DELIVERY' | 'RELAY_PICKUP';
  pickupCode: string | null;
  pickupCodeExpiresAt: string | null;
  deliveredAt: string | null;
  order: {
    deliveryAddress: {
      line1: string;
      line2: string | null;
      city: string;
      commune: string;
      region: string;
      country: string;
    } | null;
  } | null;
  relayPoint: {
    name: string;
    address: string;
    commune: string;
    city: string;
    phone: string | null;
  } | null;
  delivery: {
    scheduledAt: string | null;
    status: string;
  } | null;
  deliveryAgent: {
    firstName: string;
    lastName: string;
    phone: string | null;
  } | null;
  events: TrackingEvent[];
  steps: TrackingStep[];
}
