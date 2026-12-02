/**
 * Orders Module - Barrel Export
 *
 * This module handles:
 * - Order creation from cart with stock verification
 * - Order listing with pagination and filters
 * - Order details retrieval
 * - Status management with history tracking
 * - Order cancellation
 * - Stock reservation/release on status changes
 * - RBAC: clients see own orders, admins see all
 */

// Types
export * from './orders.types';

// Validators (explicit re-exports to avoid conflicts with types)
export {
  createOrderFromCartSchema,
  updateOrderStatusSchema,
  orderListQuerySchema,
  orderIdParamSchema,
  cancelOrderSchema,
} from './orders.validators';

export type {
  CreateOrderFromCartInput,
  UpdateOrderStatusInput,
  OrderListQueryInput,
  CancelOrderInput,
} from './orders.validators';

// Events
export * from './orders.events';

// Service
export * from './orders.service';

// Controller
export * from './orders.controller';

// Routes
export { orderRoutes } from './orders.routes';

// Module metadata for auto-registration (if needed)
export const ordersModule = {
  name: 'orders',
  version: '1.0.0',
  routes: '/api/orders',
  permissions: [
    'orders.list',
    'orders.view',
    'orders.create',
    'orders.updateStatus',
    'orders.cancel',
  ],
};