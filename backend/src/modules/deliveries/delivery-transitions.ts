import { DeliveryStatus } from '@prisma/client';

const validTransitions: Record<DeliveryStatus, DeliveryStatus[]> = {
  [DeliveryStatus.ASSIGNED]: [DeliveryStatus.IN_PROGRESS, DeliveryStatus.FAILED],
  [DeliveryStatus.IN_PROGRESS]: [
    DeliveryStatus.DELIVERED,
    DeliveryStatus.FAILED,
    DeliveryStatus.RETURNED_TO_RELAY,
  ],
  [DeliveryStatus.DELIVERED]: [],
  [DeliveryStatus.FAILED]: [DeliveryStatus.IN_PROGRESS, DeliveryStatus.RETURNED_TO_RELAY],
  [DeliveryStatus.RETURNED_TO_RELAY]: [],
};

export function isValidDeliveryTransition(from: DeliveryStatus, to: DeliveryStatus): boolean {
  return validTransitions[from].includes(to);
}
