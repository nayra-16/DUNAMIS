import { AppError } from '../../middlewares/error-handler';
import { MovementTypeValue } from './stock.types';

export interface InventoryBalances {
  quantity: number;
  reservedQty: number;
}

export function applyStockMovement(
  current: InventoryBalances,
  type: MovementTypeValue,
  amount: number
): InventoryBalances {
  let quantity = current.quantity;
  let reservedQty = current.reservedQty;

  switch (type) {
    case 'IN':
    case 'TRANSFER_IN':
    case 'RETURN':
      quantity += amount;
      break;
    case 'OUT':
    case 'TRANSFER_OUT':
      if (quantity - reservedQty < amount) {
        throw new AppError(
          `Stock disponible insuffisant: ${quantity - reservedQty}`,
          400,
          'INSUFFICIENT_STOCK'
        );
      }
      quantity -= amount;
      break;
    case 'RESERVE':
      if (quantity - reservedQty < amount) {
        throw new AppError(
          `Stock disponible insuffisant pour réservation: ${quantity - reservedQty}`,
          400,
          'INSUFFICIENT_STOCK'
        );
      }
      reservedQty += amount;
      break;
    case 'RELEASE':
      if (reservedQty < amount) {
        throw new AppError(
          `Quantité réservée insuffisante: ${reservedQty}`,
          400,
          'INSUFFICIENT_RESERVED'
        );
      }
      reservedQty -= amount;
      break;
    case 'ADJUSTMENT':
      quantity = amount;
      break;
  }

  if (quantity < 0) {
    throw new AppError('Le stock ne peut pas être négatif', 400, 'NEGATIVE_STOCK');
  }
  if (reservedQty < 0) {
    throw new AppError('Le stock réservé ne peut pas être négatif', 400, 'NEGATIVE_RESERVED');
  }
  if (reservedQty > quantity) {
    throw new AppError(
      'Le stock réservé ne peut pas dépasser le stock total',
      400,
      'RESERVED_EXCEEDS_TOTAL'
    );
  }

  return { quantity, reservedQty };
}

export function consumeReservedStock(
  current: InventoryBalances,
  amount: number
): InventoryBalances {
  if (current.quantity < amount || current.reservedQty < amount) {
    throw new AppError(
      'La réservation de stock est insuffisante pour confirmer la commande',
      409,
      'INSUFFICIENT_RESERVED'
    );
  }

  return {
    quantity: current.quantity - amount,
    reservedQty: current.reservedQty - amount,
  };
}
