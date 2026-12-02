/**
 * Module PANIER (CART) - Barrel export
 *
 * Gestion complète du panier d'achat avec :
 * - Paniers utilisateurs connectés et invités
 * - Réservation de stock intégrée avec le module STOCK
 * - Fusion de paniers (invité -> utilisateur)
 * - Vérification disponibilité en temps réel
 * - Nettoyage automatique paniers expirés
 * - Architecture événementielle pour notifications futures
 */

export { cartService } from './cart.service';
export { cartController } from './cart.controller';
export { cartRoutes } from './cart.routes';
export { cartEventEmitter, CartEventType, subscribeToCartEvents } from './cart.events';

// Types from cart.types
export * from './cart.types';

// Validators (re-export only schemas, types are already exported from cart.types)
export {
  addToCartSchema,
  updateCartItemSchema,
  removeCartItemSchema,
  clearCartSchema,
  getCartSchema,
  mergeCartsSchema,
  checkAvailabilitySchema,
  cartFiltersSchema,
  cartIdParamSchema,
} from './cart.validators';