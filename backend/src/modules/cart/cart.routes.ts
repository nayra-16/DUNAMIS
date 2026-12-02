import { Router } from 'express';
import { authenticate, optionalAuth } from '../../middlewares/auth';
import { requirePermission } from '../../middlewares/rbac';
import { cartController } from './cart.controller';

const router = Router();

// ============================================
// Routes publiques / utilisateur connecté ou invité
// ============================================
// Pour le panier, on utilise optionalAuth qui permet l'accès aux invités
// L'utilisateur sera attaché à req s'il est authentifié

/**
 * @route GET /api/cart
 * @description Récupérer le panier actuel (utilisateur ou invité)
 * @access User (connecté) ou Guest (avec sessionId)
 */
router.get(
  '/',
  optionalAuth,
  cartController.getCart.bind(cartController)
);

/**
 * @route POST /api/cart
 * @description Ajouter un article au panier
 * @access User (connecté) ou Guest (avec sessionId)
 */
router.post(
  '/',
  optionalAuth,
  cartController.addToCart.bind(cartController)
);

/**
 * @route PUT /api/cart/items/:itemId
 * @description Mettre à jour la quantité d'un article
 * @access User (connecté) ou Guest (avec sessionId)
 */
router.put(
  '/items/:itemId',
  optionalAuth,
  cartController.updateCartItem.bind(cartController)
);

/**
 * @route DELETE /api/cart/items/:itemId
 * @description Supprimer un article du panier
 * @access User (connecté) ou Guest (avec sessionId)
 */
router.delete(
  '/items/:itemId',
  optionalAuth,
  cartController.removeCartItem.bind(cartController)
);

/**
 * @route DELETE /api/cart
 * @description Vider le panier
 * @access User (connecté) ou Guest (avec sessionId)
 */
router.delete(
  '/',
  optionalAuth,
  cartController.clearCart.bind(cartController)
);

/**
 * @route POST /api/cart/merge
 * @description Fusionner panier invité avec panier utilisateur (après connexion)
 * @access User (connecté requis)
 */
router.post(
  '/merge',
  authenticate, // Utilisateur connecté obligatoire
  cartController.mergeCarts.bind(cartController)
);

/**
 * @route POST /api/cart/check-availability
 * @description Vérifier la disponibilité d'une liste d'articles
 * @access User (connecté) ou Guest (avec sessionId)
 */
router.post(
  '/check-availability',
  optionalAuth,
  cartController.checkAvailability.bind(cartController)
);

// ============================================
// Routes Admin / Back-office
// ============================================

/**
 * @route GET /api/cart/admin
 * @description Lister tous les paniers (Admin)
 * @access ADMIN, SUPER_ADMIN, MANAGER, SUPPORT
 */
router.get(
  '/admin',
  authenticate,
  requirePermission('cart.list'),
  cartController.listCarts.bind(cartController)
);

/**
 * @route GET /api/cart/admin/:id
 * @description Récupérer un panier par ID (Admin)
 * @access ADMIN, SUPER_ADMIN, MANAGER, SUPPORT
 */
router.get(
  '/admin/:id',
  authenticate,
  requirePermission('cart.view'),
  cartController.getCartById.bind(cartController)
);

export { router as cartRoutes };