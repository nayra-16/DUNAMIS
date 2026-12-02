import { Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';
import { AuthenticatedRequest } from '../../types/auth';
import { AppError } from '../../middlewares/error-handler';
import {
  cartService,
} from './cart.service';
import {
  addToCartSchema,
  updateCartItemSchema,
  removeCartItemSchema,
  clearCartSchema,
  getCartSchema,
  mergeCartsSchema,
  checkAvailabilitySchema,
  cartFiltersSchema,
  cartIdParamSchema,
  AddToCartInput,
  UpdateCartItemInput,
  CheckAvailabilityInput,
  CartFilters,
} from './cart.validators';

const CART_SESSION_COOKIE = 'cartSessionId';
const CART_SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: 30 * 24 * 60 * 60 * 1000,
  path: '/api/cart',
};

function resolveCartSession(
  req: AuthenticatedRequest,
  res: Response,
  create = true
): string | null {
  if (req.user) return null;

  const cookieSessionId = req.cookies?.[CART_SESSION_COOKIE];
  const sessionId = cookieSessionId || (create ? randomUUID() : null);

  if (sessionId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId)) {
    throw new AppError('Identifiant de session invalide', 400, 'INVALID_CART_SESSION');
  }

  if (create && sessionId && cookieSessionId !== sessionId) {
    res.cookie(CART_SESSION_COOKIE, sessionId, CART_SESSION_COOKIE_OPTIONS);
  }

  return sessionId;
}

/**
 * @swagger
 * tags:
 *   - name: Cart
 *     description: Gestion du panier d'achat
 * components:
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *     cookieAuth:
 *       type: apiKey
 *       in: cookie
 *       name: token
 *   schemas:
 *     CartItem:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         productId:
 *           type: string
 *           format: uuid
 *         productReference:
 *           type: string
 *         productName:
 *           type: string
 *         productSlug:
 *           type: string
 *         productSku:
 *           type: string
 *         productImage:
 *           type: string
 *           nullable: true
 *         variantId:
 *           type: string
 *           format: uuid
 *           nullable: true
 *         variantName:
 *           type: string
 *           nullable: true
 *         variantValue:
 *           type: string
 *           nullable: true
 *         variantSku:
 *           type: string
 *           nullable: true
 *         quantity:
 *           type: integer
 *         unitPrice:
 *           type: number
 *           format: float
 *         subtotal:
 *           type: number
 *           format: float
 *         isAvailable:
 *           type: boolean
 *         availabilityMessage:
 *           type: string
 *           nullable: true
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     Cart:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         userId:
 *           type: string
 *           format: uuid
 *           nullable: true
 *         sessionId:
 *           type: string
 *           nullable: true
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/CartItem'
 *         itemCount:
 *           type: integer
 *         subtotal:
 *           type: number
 *           format: float
 *         discount:
 *           type: number
 *           format: float
 *         tax:
 *           type: number
 *           format: float
 *         total:
 *           type: number
 *           format: float
 *         isEmpty:
 *           type: boolean
 *         lastActivityAt:
 *           type: string
 *           format: date-time
 *         expiresAt:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     CartOperationResult:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *         cart:
 *           $ref: '#/components/schemas/Cart'
 *         message:
 *           type: string
 *         warnings:
 *           type: array
 *           items:
 *             type: string
 *     AddToCartInput:
 *       type: object
 *       required:
 *         - productId
 *         - quantity
 *       properties:
 *         productId:
 *           type: string
 *           format: uuid
 *         variantId:
 *           type: string
 *           format: uuid
 *         quantity:
 *           type: integer
 *           minimum: 1
 *           maximum: 999
 *     UpdateCartItemInput:
 *       type: object
 *       required:
 *         - quantity
 *       properties:
 *         quantity:
 *           type: integer
 *           minimum: 0
 *           maximum: 999
 *     MergeCartsInput:
 *       type: object
 *       description: Le panier invité est identifié par le cookie HttpOnly cartSessionId.
 *       additionalProperties: false
 *     CheckAvailabilityInput:
 *       type: object
 *       required:
 *         - items
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             type: object
 *             required:
 *               - productId
 *               - quantity
 *             properties:
 *               productId:
 *                 type: string
 *                 format: uuid
 *               variantId:
 *                 type: string
 *                 format: uuid
 *               quantity:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 999
 *     AvailabilityCheckResult:
 *       type: object
 *       properties:
 *         isAvailable:
 *           type: boolean
 *         availableQuantity:
 *           type: integer
 *         message:
 *           type: string
 *           nullable: true
 *     MergeConflict:
 *       type: object
 *       properties:
 *         productId:
 *           type: string
 *           format: uuid
 *         variantId:
 *           type: string
 *           format: uuid
 *           nullable: true
 *         guestQuantity:
 *           type: integer
 *         userQuantity:
 *           type: integer
 *         mergedQuantity:
 *           type: integer
 *         stockAvailable:
 *           type: boolean
 *     MergeCartsResult:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *         cart:
 *           $ref: '#/components/schemas/Cart'
 *         conflicts:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/MergeConflict'
 *         message:
 *           type: string
 *     PaginatedCarts:
 *       type: object
 *       properties:
 *         data:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Cart'
 *         meta:
 *           type: object
 *           properties:
 *             page:
 *               type: integer
 *             limit:
 *               type: integer
 *             total:
 *               type: integer
 *             totalPages:
 *               type: integer
 *     ErrorResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           enum: [false]
 *         message:
 *           type: string
 *         code:
 *           type: string
 *         details:
 *           type: object
 *           nullable: true
 */

/**
 * @swagger
 * /api/cart:
 *   get:
 *     summary: Récupérer le panier actuel
 *     description: |
 *       Récupère le panier de l'utilisateur connecté ou du panier invité (via cookie HttpOnly).
 *       Vérifie la disponibilité des articles et le stock en temps réel.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       '200':
 *         description: Panier récupéré avec succès
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartOperationResult'
 *       '400':
 *         description: Identifiant requis
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: Non authentifié
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *   post:
 *     summary: Ajouter un article au panier
 *     description: |
 *       Ajoute un produit (ou variante) au panier. Si l'article existe déjà, la quantité est incrémentée.
 *       Vérifie la disponibilité du produit et réserve le stock (30 min).
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AddToCartInput'
 *     responses:
 *       '200':
 *         description: Article ajouté/mis à jour
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartOperationResult'
 *       '400':
 *         description: Données invalides ou stock insuffisant
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: Non authentifié
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '404':
 *         description: Produit non trouvé
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *   delete:
 *     summary: Vider le panier
 *     description: Supprime tous les articles du panier et libère les réservations de stock.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       '200':
 *         description: Panier vidé
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartOperationResult'
 *       '400':
 *         description: Identifiant requis
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: Non authentifié
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @swagger
 * /api/cart/items/{itemId}:
 *   put:
 *     summary: Mettre à jour la quantité d'un article
 *     description: |
 *       Met à jour la quantité d'un article dans le panier.
 *       Si quantité = 0, l'article est supprimé.
 *       Vérifie le stock disponible pour la nouvelle quantité.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - name: itemId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateCartItemInput'
 *     responses:
 *       '200':
 *         description: Quantité mise à jour
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartOperationResult'
 *       '400':
 *         description: Données invalides ou stock insuffisant
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: Non authentifié
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '404':
 *         description: Article non trouvé
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *   delete:
 *     summary: Supprimer un article du panier
 *     description: Supprime un article spécifique du panier et libère sa réservation de stock.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - name: itemId
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       '200':
 *         description: Article supprimé
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartOperationResult'
 *       '400':
 *         description: Identifiant requis
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: Non authentifié
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '404':
 *         description: Article non trouvé
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @swagger
 * /api/cart/merge:
 *   post:
 *     summary: Fusionner panier invité avec panier utilisateur
 *     description: |
 *       Fusionne le panier invité lié au cookie HttpOnly cartSessionId dans le panier utilisateur.
 *       Gère les conflits (même produit dans les deux paniers) et vérifie le stock.
 *       Appelé après connexion/inscription d'un utilisateur.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/MergeCartsInput'
 *     responses:
 *       '200':
 *         description: Paniers fusionnés
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MergeCartsResult'
 *       '400':
 *         description: Données invalides
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: Non authentifié (utilisateur requis)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @swagger
 * /api/cart/check-availability:
 *   post:
 *     summary: Vérifier la disponibilité d'une liste d'articles
 *     description: |
 *       Vérifie la disponibilité en stock pour une liste d'articles (sans les ajouter au panier).
 *       Utile pour la validation avant passage en caisse.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CheckAvailabilityInput'
 *     responses:
 *       '200':
 *         description: Résultats de vérification
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/AvailabilityCheckResult'
 *       '400':
 *         description: Données invalides
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: Non authentifié
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @swagger
 * /api/cart/admin:
 *   get:
 *     summary: Lister tous les paniers (Admin)
 *     description: |
 *       Liste paginée de tous les paniers avec filtres.
 *       Accessible aux rôles ADMIN, SUPER_ADMIN, MANAGER, SUPPORT.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - name: page
 *         in: query
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - name: limit
 *         in: query
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *       - name: userId
 *         in: query
 *         description: Filtrer par utilisateur
 *         schema:
 *           type: string
 *           format: uuid
 *       - name: sessionId
 *         in: query
 *         description: Filtrer par session invité
 *         schema:
 *           type: string
 *       - name: isEmpty
 *         in: query
 *         description: Filtrer paniers vides/non vides
 *         schema:
 *           type: boolean
 *       - name: sortBy
 *         in: query
 *         schema:
 *           type: string
 *           enum: [createdAt, updatedAt, itemCount, total]
 *           default: updatedAt
 *       - name: sortOrder
 *         in: query
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *     responses:
 *       '200':
 *         description: Liste des paniers
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PaginatedCarts'
 *       '401':
 *         description: Non authentifié
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '403':
 *         description: Accès refusé
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @swagger
 * /api/cart/admin/{id}:
 *   get:
 *     summary: Récupérer un panier par ID (Admin)
 *     description: Récupère les détails complets d'un panier spécifique.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       '200':
 *         description: Panier trouvé
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Cart'
 *       '401':
 *         description: Non authentifié
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '403':
 *         description: Accès refusé
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '404':
 *         description: Panier non trouvé
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

export class CartController {
  /**
   * GET /api/cart - Récupérer le panier
   */
  async getCart(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validation = getCartSchema.safeParse({ query: req.query });
      if (!validation.success) {
        throw new AppError('Paramètres invalides', 400, 'VALIDATION_ERROR', validation.error.flatten());
      }

      const userId = req.user?.id || null;
      const sessionId = resolveCartSession(req, res);

      if (!userId && !sessionId) {
        throw new AppError('Identifiant utilisateur ou session requis', 400, 'CART_IDENTIFIER_REQUIRED');
      }

      const actor = req.user ? {
        id: req.user.id,
        role: req.user.role,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
      } : { id: 'anonymous', role: 'GUEST', firstName: 'Anonymous', lastName: 'User' };

      const result = await cartService.getCart(userId, sessionId, actor);

      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/cart - Ajouter un article au panier
   */
  async addToCart(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validation = addToCartSchema.safeParse({ body: req.body });
      if (!validation.success) {
        throw new AppError('Données invalides', 400, 'VALIDATION_ERROR', validation.error.flatten());
      }

      const input: AddToCartInput = validation.data.body;
      const userId = req.user?.id || null;
      const sessionId = resolveCartSession(req, res);

      if (!userId && !sessionId) {
        throw new AppError('Identifiant utilisateur ou session requis', 400, 'CART_IDENTIFIER_REQUIRED');
      }

      const actor = req.user ? {
        id: req.user.id,
        role: req.user.role,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
      } : { id: 'anonymous', role: 'GUEST', firstName: 'Anonymous', lastName: 'User' };

      const result = await cartService.addToCart(input, userId, sessionId, actor);

      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/cart/items/:itemId - Mettre à jour un article
   */
  async updateCartItem(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validation = updateCartItemSchema.safeParse({ body: req.body, params: req.params });
      if (!validation.success) {
        throw new AppError('Données invalides', 400, 'VALIDATION_ERROR', validation.error.flatten());
      }

      const input: UpdateCartItemInput = validation.data.body;
      const itemId = validation.data.params.itemId;
      const userId = req.user?.id || null;
      const sessionId = resolveCartSession(req, res, false);

      if (!userId && !sessionId) {
        throw new AppError('Identifiant utilisateur ou session requis', 400, 'CART_IDENTIFIER_REQUIRED');
      }

      const actor = req.user ? {
        id: req.user.id,
        role: req.user.role,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
      } : { id: 'anonymous', role: 'GUEST', firstName: 'Anonymous', lastName: 'User' };

      const result = await cartService.updateCartItem(itemId, input, userId, sessionId, actor);

      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/cart/items/:itemId - Supprimer un article
   */
  async removeCartItem(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validation = removeCartItemSchema.safeParse({ params: req.params });
      if (!validation.success) {
        throw new AppError('ID d\'article invalide', 400, 'VALIDATION_ERROR', validation.error.flatten());
      }

      const itemId = validation.data.params.itemId;
      const userId = req.user?.id || null;
      const sessionId = resolveCartSession(req, res, false);

      if (!userId && !sessionId) {
        throw new AppError('Identifiant utilisateur ou session requis', 400, 'CART_IDENTIFIER_REQUIRED');
      }

      const actor = req.user ? {
        id: req.user.id,
        role: req.user.role,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
      } : { id: 'anonymous', role: 'GUEST', firstName: 'Anonymous', lastName: 'User' };

      const result = await cartService.removeCartItem(itemId, userId, sessionId, actor);

      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/cart - Vider le panier
   */
  async clearCart(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validation = clearCartSchema.safeParse({ body: req.body });
      if (!validation.success) {
        throw new AppError('Données invalides', 400, 'VALIDATION_ERROR', validation.error.flatten());
      }

      const userId = req.user?.id || null;
      const sessionId = resolveCartSession(req, res);

      if (!userId && !sessionId) {
        throw new AppError('Identifiant utilisateur ou session requis', 400, 'CART_IDENTIFIER_REQUIRED');
      }

      const actor = req.user ? {
        id: req.user.id,
        role: req.user.role,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
      } : { id: 'anonymous', role: 'GUEST', firstName: 'Anonymous', lastName: 'User' };

      const result = await cartService.clearCart(userId, sessionId, actor);

      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/cart/merge - Fusionner panier invité
   */
  async mergeCarts(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validation = mergeCartsSchema.safeParse({ body: req.body });
      if (!validation.success) {
        throw new AppError('Données invalides', 400, 'VALIDATION_ERROR', validation.error.flatten());
      }

      const userId = req.user?.id;

      if (!userId) {
        throw new AppError('Utilisateur connecté requis pour fusionner les paniers', 401, 'AUTH_REQUIRED');
      }

      const actor = {
        id: req.user!.id,
        role: req.user!.role,
        firstName: req.user!.firstName,
        lastName: req.user!.lastName,
      };

      const result = await cartService.mergeCarts(
        { guestSessionId: req.cookies?.[CART_SESSION_COOKIE] },
        userId,
        actor
      );
      if (!result.guestCartRemaining) {
        res.clearCookie(CART_SESSION_COOKIE, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/api/cart',
        });
      }

      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/cart/check-availability - Vérifier disponibilité
   */
  async checkAvailability(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validation = checkAvailabilitySchema.safeParse({ body: req.body });
      if (!validation.success) {
        throw new AppError('Données invalides', 400, 'VALIDATION_ERROR', validation.error.flatten());
      }

      const input: CheckAvailabilityInput = validation.data.body;

      const actor = req.user ? {
        id: req.user.id,
        role: req.user.role,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
      } : { id: 'anonymous', role: 'GUEST', firstName: 'Anonymous', lastName: 'User' };

      const results = await cartService.checkAvailability(input, actor);

      res.json({ success: true, data: results });
    } catch (error) {
      next(error);
    }
  }

  // ============================================
  // Admin / Back-office
  // ============================================

  /**
   * GET /api/cart/admin - Lister tous les paniers (Admin)
   */
  async listCarts(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validation = cartFiltersSchema.safeParse({ query: req.query });
      if (!validation.success) {
        throw new AppError('Filtres invalides', 400, 'VALIDATION_ERROR', validation.error.flatten());
      }

      const filters: CartFilters = validation.data.query;
      const pagination = {
        page: filters.page || 1,
        limit: filters.limit || 20,
      };

      const result = await cartService.listCarts(filters, pagination);

      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/cart/admin/:id - Récupérer un panier par ID (Admin)
   */
  async getCartById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validation = cartIdParamSchema.safeParse({ params: req.params });
      if (!validation.success) {
        throw new AppError('ID de panier invalide', 400, 'VALIDATION_ERROR', validation.error.flatten());
      }

      const cartId = validation.data.params.id;
      const cart = await cartService.getCartById(cartId);

      if (!cart) {
        throw new AppError('Panier non trouvé', 404, 'CART_NOT_FOUND');
      }

      res.json({ success: true, cart });
    } catch (error) {
      next(error);
    }
  }
}

export const cartController = new CartController();