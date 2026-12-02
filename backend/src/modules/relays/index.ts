/**
 * Relays Module - Barrel Export
 *
 * This module handles:
 * - Relay point CRUD operations
 * - Package reception, pickup, and return at relay points
 * - Relay search and availability checking
 * - Relay agent assignment
 * - History and audit trail
 * - Statistics for dashboard
 * - RBAC: relay agents manage their own relay, admins manage all
 */

// Types
export * from './relays.types';

// Validators (explicit re-exports to avoid conflicts with types)
export {
  relayQuerySchema,
  relayIdParamSchema,
  createRelayPointSchema,
  updateRelayPointSchema,
  receivePackageSchema,
  pickupPackageSchema,
  relayPackageQuerySchema,
  relaySearchSchema,
  relayHistoryQuerySchema,
} from './relays.validators';

export type {
  RelayQueryInput,
  CreateRelayPointInput,
  UpdateRelayPointInput,
  ReceivePackageInput,
  PickupPackageInput,
  RelayPackageQueryInput,
  RelaySearchInput,
  RelayHistoryQueryInput,
} from './relays.validators';

// Events
export * from './relays.events';

// Service
export * from './relays.service';

// Controller
export * from './relays.controller';

// Routes
export { relayRoutes } from './relays.routes';

// Module metadata for auto-registration (if needed)
export const relaysModule = {
  name: 'relays',
  version: '1.0.0',
  routes: '/api/relays',
  permissions: [
    'relays.list',
    'relays.view',
    'relays.create',
    'relays.update',
    'relays.delete',
    'relays.packages.receive',
    'relays.packages.pickup',
    'relays.packages.return',
    'relays.agent.assign',
    'relays.agent.remove',
  ],
};