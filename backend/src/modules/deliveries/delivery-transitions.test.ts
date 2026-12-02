import { describe, expect, it } from 'vitest';
import { DeliveryStatus } from '@prisma/client';
import { isValidDeliveryTransition } from './delivery-transitions';

describe('delivery status transitions', () => {
  it('allows only the declared operational transitions', () => {
    expect(isValidDeliveryTransition(DeliveryStatus.ASSIGNED, DeliveryStatus.IN_PROGRESS)).toBe(true);
    expect(isValidDeliveryTransition(DeliveryStatus.IN_PROGRESS, DeliveryStatus.DELIVERED)).toBe(true);
    expect(isValidDeliveryTransition(DeliveryStatus.IN_PROGRESS, DeliveryStatus.FAILED)).toBe(true);
    expect(isValidDeliveryTransition(DeliveryStatus.FAILED, DeliveryStatus.IN_PROGRESS)).toBe(true);
    expect(isValidDeliveryTransition(DeliveryStatus.ASSIGNED, DeliveryStatus.DELIVERED)).toBe(false);
    expect(isValidDeliveryTransition(DeliveryStatus.DELIVERED, DeliveryStatus.DELIVERED)).toBe(false);
    expect(isValidDeliveryTransition(DeliveryStatus.RETURNED_TO_RELAY, DeliveryStatus.IN_PROGRESS)).toBe(false);
  });
});
