/**
 * Tracking Module - Barrel Export
 *
 * This module handles:
 * - Package tracking with events history
 * - Order-based tracking (when no package exists yet)
 * - Shipment tracking with carrier integration
 * - Tracking status updates with event emission
 * - Admin listing with pagination and filters
 * - Statistics for dashboard
 * - RBAC: clients see own order tracking, admins/staff see all
 */

// Types
export * from './tracking.types';

// Validators (explicit re-exports to avoid conflicts with types)
export {
  trackingQuerySchema,
  trackingIdParamSchema,
  trackingByPackageIdParamSchema,
  createTrackingEventSchema,
  updateTrackingStatusSchema,
  createShipmentTrackingSchema,
  updateShipmentTrackingSchema,
} from './tracking.validators';

export type {
  TrackingQueryInput,
  CreateTrackingEventInput,
  UpdateTrackingStatusInput,
  CreateShipmentTrackingInput,
  UpdateShipmentTrackingInput,
} from './tracking.validators';

// Events
export * from './tracking.events';

// Service
export * from './tracking.service';

// Controller
export * from './tracking.controller';

// Routes
export { trackingRoutes } from './tracking.routes';

// Module metadata for auto-registration (if needed)
export const trackingModule = {
  name: 'tracking',
  version: '1.0.0',
  routes: '/api/tracking',
  permissions: [
    'packages.list',
    'packages.view',
    'packages.update',
    'tracking.view',
    'tracking.update',
  ],
};