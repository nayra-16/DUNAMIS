import { describe, expect, it } from 'vitest';
import { AppError } from '../../middlewares/error-handler';
import { applyStockMovement, consumeReservedStock } from './stock-inventory';

describe('stock inventory balance transitions', () => {
  it('reserves only currently available stock and releases only held stock', () => {
    const reserved = applyStockMovement(
      { quantity: 5, reservedQty: 2 },
      'RESERVE',
      3
    );

    expect(reserved).toEqual({ quantity: 5, reservedQty: 5 });
    expect(() => applyStockMovement(reserved, 'RESERVE', 1)).toThrow(AppError);
    expect(applyStockMovement(reserved, 'RELEASE', 2)).toEqual({
      quantity: 5,
      reservedQty: 3,
    });
    expect(() => applyStockMovement(reserved, 'RELEASE', 6)).toThrow(AppError);
  });

  it('consumes both physical and reserved stock exactly once', () => {
    const current = { quantity: 4, reservedQty: 3 };

    expect(consumeReservedStock(current, 2)).toEqual({
      quantity: 2,
      reservedQty: 1,
    });
    expect(() => consumeReservedStock(current, 4)).toThrow(AppError);
  });

  it('returns cancelled confirmed-order stock without creating a reservation', () => {
    expect(applyStockMovement({ quantity: 2, reservedQty: 0 }, 'RETURN', 3)).toEqual({
      quantity: 5,
      reservedQty: 0,
    });
  });
});
