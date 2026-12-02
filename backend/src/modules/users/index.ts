/**
 * Module USERS - Barrel Export
 *
 * Back-Office: /api/users/*
 * Client: /api/users/me/addresses (monté séparément)
 */

// Services
export { usersService } from './users.service';
export { addressesService } from './addresses.service';

// Controllers
export { usersController } from './users.controller';
export { addressesController } from './addresses.controller';

// Routes
export { default as usersRoutes } from './users.routes';
export { default as addressesRoutes } from './addresses.routes';

// Types
export * from './users.types';

// Validators (re-export specific ones to avoid conflicts with types)
export {
  userIdParamSchema,
  userFiltersSchema,
  paginationSchema,
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
  updateUserRoleSchema,
  deleteUserSchema,
  exportUsersSchema,
  bulkActionSchema,
  userHistoryQuerySchema,
  createAddressSchema,
  updateAddressSchema,
  setDefaultAddressSchema,
  addressIdParamSchema,
} from './users.validators';

// Events
export * from './users.events';