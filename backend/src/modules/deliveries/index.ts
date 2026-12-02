/**
 * Deliveries Module
 *
 * Module for managing deliveries, delivery agents, attempts, and proof of delivery.
 * Provides REST API endpoints for:
 * - Delivery creation from orders
 * - Agent assignment/reassignment
 * - Status management with validation
 * - Attempt tracking (success/failed)
 * - Confirmation with proof (photo, signature, GPS)
 * - Rescheduling
 * - History and statistics
 * - Delivery agent workspace
 */

// Types
export * from './deliveries.types';

// Validators - only export Zod schemas, not the inferred types (to avoid conflicts with types)
export {
  deliveryQuerySchema,
  deliveryIdParamSchema,
  createDeliveryFromOrderSchema,
  createDeliverySchema,
  updateDeliverySchema,
  assignAgentSchema,
  updateDeliveryStatusSchema,
  createAttemptSchema,
  confirmDeliverySchema,
  rescheduleDeliverySchema,
  deliveryHistoryQuerySchema,
} from './deliveries.validators';

// Events
export * from './deliveries.events';

// Service
export {
  getDeliveryById,
  listDeliveries,
  createDelivery,
  updateDelivery,
  assignAgentToDelivery,
  updateDeliveryStatus,
  createDeliveryAttempt,
  confirmDelivery,
  rescheduleDelivery,
  getDeliveryHistory,
  getDeliveryStats,
  getAgentDeliveries,
  createDeliveryFromOrder,
} from './deliveries.service';

// Controller
export {
  getDeliveryByIdHandler,
  listDeliveriesHandler,
  createDeliveryHandler,
  updateDeliveryHandler,
  assignAgentHandler,
  updateDeliveryStatusHandler,
  createAttemptHandler,
  confirmDeliveryHandler,
  rescheduleDeliveryHandler,
  getDeliveryHistoryHandler,
  getDeliveryStatsHandler,
  getMyDeliveriesHandler,
  createDeliveryFromOrderHandler,
} from './deliveries.controller';

// Routes
import deliveriesRouter from './deliveries.routes';
export { deliveriesRouter };

// Module metadata
export const deliveriesModule = {
  name: 'deliveries',
  version: '1.0.0',
  routes: deliveriesRouter,
  permissions: [
    'DELIVERY_CREATE',
    'DELIVERY_READ',
    'DELIVERY_UPDATE',
    'DELIVERY_DELETE',
    'DELIVERY_ASSIGN',
    'DELIVERY_STATUS_UPDATE',
    'DELIVERY_ATTEMPT_CREATE',
    'DELIVERY_CONFIRM',
    'DELIVERY_RESCHEDULE',
    'DELIVERY_HISTORY',
    'DELIVERY_STATS',
    'DELIVERY_MY_LIST',
  ],
  roles: {
    ADMIN: ['*'],
    DIRECTION: ['*'],
    LOGISTICS_MANAGER: [
      'DELIVERY_CREATE',
      'DELIVERY_READ',
      'DELIVERY_UPDATE',
      'DELIVERY_ASSIGN',
      'DELIVERY_STATUS_UPDATE',
      'DELIVERY_ATTEMPT_CREATE',
      'DELIVERY_CONFIRM',
      'DELIVERY_RESCHEDULE',
      'DELIVERY_HISTORY',
      'DELIVERY_STATS',
    ],
    STOCK_MANAGER: ['DELIVERY_READ', 'DELIVERY_HISTORY'],
    TECH_LEAD: ['DELIVERY_READ', 'DELIVERY_HISTORY'],
    DELIVERY_AGENT: [
      'DELIVERY_READ',
      'DELIVERY_STATUS_UPDATE',
      'DELIVERY_ATTEMPT_CREATE',
      'DELIVERY_CONFIRM',
      'DELIVERY_RESCHEDULE',
      'DELIVERY_HISTORY',
      'DELIVERY_MY_LIST',
    ],
  },
};