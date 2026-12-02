export const FEDAPAY_PAYMENT_EVENTS = new Set([
  'transaction.created',
  'transaction.updated',
  'transaction.approved',
  'transaction.declined',
  'transaction.canceled',
]);

export function getProviderEventId(eventName: string, deliveryId: string | number): string {
  return `${eventName}:${deliveryId}`;
}

export function mapFedaPayStatus(
  status: string
): 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | null {
  switch (status.toLowerCase()) {
    case 'approved':
    case 'transferred':
      return 'PAID';
    case 'declined':
      return 'FAILED';
    case 'canceled':
      return 'CANCELLED';
    case 'pending':
    case 'created':
      return 'PENDING';
    default:
      return null;
  }
}
