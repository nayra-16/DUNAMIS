import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authController } from './auth.controller';
import { validateBody } from '../../middlewares/validation';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  googleLoginSchema,
} from '../../validators/auth';
import { authenticate } from '../../middlewares/auth';

const router = Router();
const sensitiveAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 8 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'AUTH_RATE_LIMIT_EXCEEDED',
      message: 'Trop de tentatives. Veuillez réessayer plus tard.',
    },
  },
});

/**
 * @swagger
 * tags:
 *   name: Authentication
 *   description: Gestion de l'authentification et des sessions
 */

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Inscription d'un nouvel utilisateur
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password, firstName, lastName, phone, acceptedTerms]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "jean.dupont@example.com"
 *               password:
 *                 type: string
 *                 format: password
 *                 example: "SecurePass123!"
 *                 description: "Min 8 caractères, 1 majuscule, 1 minuscule, 1 chiffre, 1 caractère spécial"
 *               firstName:
 *                 type: string
 *                 example: "Jean"
 *               lastName:
 *                 type: string
 *                 example: "Dupont"
 *               phone:
 *                 type: string
 *                 example: "+22890123456"
 *                 description: "Format Togo: +228 XX XX XX XX"
 *               acceptedTerms:
 *                 type: boolean
 *                 enum: [true]
 *     responses:
 *       201:
 *         description: Inscription réussie
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Inscription réussie"
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       $ref: '#/components/schemas/AuthUser'
 *       409:
 *         description: Email ou téléphone déjà utilisé
 *       400:
 *         description: Données invalides
 */
router.post('/register', sensitiveAuthLimiter, validateBody(registerSchema), authController.register);

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Connexion utilisateur
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "jean.dupont@example.com"
 *               password:
 *                 type: string
 *                 format: password
 *                 example: "SecurePass123!"
 *               rememberMe:
 *                 type: boolean
 *                 default: false
 *                 description: "Étend la durée du refresh token à 30 jours"
 *     responses:
 *       200:
 *         description: Connexion réussie
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Connexion réussie"
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       $ref: '#/components/schemas/AuthUser'
 *                     accessToken:
 *                       type: string
 *                     expiresIn:
 *                       type: integer
 *       401:
 *         description: Identifiants invalides
 *       403:
 *         description: Compte inactif/suspendu
 *       400:
 *         description: Données invalides
 */
router.post('/login', sensitiveAuthLimiter, validateBody(loginSchema), authController.login);

/**
 * @swagger
 * /api/auth/google:
 *   post:
 *     summary: Connexion ou inscription avec Google OpenID Connect
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code, intent]
 *             properties:
 *               code:
 *                 type: string
 *               intent:
 *                 type: string
 *                 enum: [login, register]
 *               phone:
 *                 type: string
 *                 description: Requis pour une nouvelle inscription client
 *               acceptedTerms:
 *                 type: boolean
 *                 description: Requis et true pour une nouvelle inscription client
 *     responses:
 *       200:
 *         description: Authentification réussie
 *       401:
 *         description: Code invalide ou adresse Google non vérifiée
 *       503:
 *         description: Google OAuth n’est pas configuré
 */
router.post('/google', sensitiveAuthLimiter, validateBody(googleLoginSchema), authController.googleLogin);

/**
 * @swagger
 * /api/auth/refresh:
 *   post:
 *     summary: Rafraîchissement des tokens d'accès
 *     tags: [Authentication]
 *     description: |
 *       Utilise le refresh token (depuis le cookie httpOnly ou le body) pour obtenir un nouvel access token.
 *       Le refresh token est roté (l'ancien est révoqué, un nouveau est généré).
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 description: "Optionnel si le cookie est présent"
 *     responses:
 *       200:
 *         description: Tokens rafraîchis
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Tokens rafraîchis"
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       $ref: '#/components/schemas/AuthUser'
 *                     accessToken:
 *                       type: string
 *                     expiresIn:
 *                       type: integer
 *       401:
 *         description: Refresh token invalide, expiré ou révoqué
 *       400:
 *         description: Refresh token requis
 */
router.post('/refresh', validateBody(refreshTokenSchema), authController.refresh);

/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: Déconnexion (révoque le refresh token courant)
 *     tags: [Authentication]
 *     description: |
 *       Révoque le refresh token actuel et nettoie le cookie.
 *       Le access token reste valide jusqu'à son expiration (15 min par défaut).
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 description: "Optionnel si le cookie est présent"
 *     responses:
 *       200:
 *         description: Déconnexion réussie
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Déconnexion réussie"
 */
router.post('/logout', authController.logout);

/**
 * @swagger
 * /api/auth/logout-all:
 *   post:
 *     summary: Déconnexion de tous les appareils
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     description: |
 *       Révoque tous les refresh tokens de l'utilisateur connecté.
 *       Nécessite un access token valide.
 *     responses:
 *       200:
 *         description: Déconnexion de tous les appareils réussie
 *       401:
 *         description: Non authentifié
 */
router.post('/logout-all', authenticate, authController.logoutAll);

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Profil de l'utilisateur connecté
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profil utilisateur
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       $ref: '#/components/schemas/AuthUser'
 *       401:
 *         description: Non authentifié
 */
router.get('/me', authenticate, authController.me);

/**
 * @swagger
 * /api/auth/me:
 *   put:
 *     summary: Mise à jour du profil
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *                 maxLength: 50
 *               lastName:
 *                 type: string
 *                 maxLength: 50
 *               phone:
 *                 type: string
 *                 nullable: true
 *                 pattern: '^(\+228|00228)?[0-9]{8}$'
 *               avatar:
 *                 type: string
 *                 format: uri
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Profil mis à jour
 *       400:
 *         description: Données invalides ou aucun champ fourni
 *       409:
 *         description: Téléphone déjà utilisé
 *       401:
 *         description: Non authentifié
 */
router.put('/me', authenticate, validateBody(updateProfileSchema), authController.updateProfile);

/**
 * @swagger
 * /api/auth/password:
 *   put:
 *     summary: Changement de mot de passe
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword, confirmPassword]
 *             properties:
 *               currentPassword:
 *                 type: string
 *               newPassword:
 *                 type: string
 *                 format: password
 *               confirmPassword:
 *                 type: string
 *     responses:
 *       200:
 *         description: Mot de passe modifié (déconnexion forcée)
 *       401:
 *         description: Mot de passe actuel incorrect ou non authentifié
 *       400:
 *         description: Données invalides ou mots de passe non correspondants
 */
router.put('/password', authenticate, validateBody(changePasswordSchema), authController.changePassword);

/**
 * @swagger
 * /api/auth/forgot-password:
 *   post:
 *     summary: Demande de réinitialisation de mot de passe
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Email envoyé si le compte existe (toujours 200 pour sécurité)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Si cet email existe, un lien de réinitialisation a été envoyé"
 */
router.post('/forgot-password', sensitiveAuthLimiter, validateBody(forgotPasswordSchema), authController.forgotPassword);
/**
 * @swagger
 * /api/auth/verify-email:
 *   post:
 *     summary: Vérifie l’adresse e-mail avec son jeton à usage unique
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token:
 *                 type: string
 *     responses:
 *       200:
 *         description: Adresse vérifiée et compte activé
 *       400:
 *         description: Jeton invalide ou expiré
 */
router.post('/verify-email', sensitiveAuthLimiter, validateBody(verifyEmailSchema), authController.verifyEmail);
/**
 * @swagger
 * /api/auth/resend-verification:
 *   post:
 *     summary: Demande un nouvel e-mail de vérification
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Réponse générique pour éviter la divulgation des comptes
 */
router.post(
  '/resend-verification',
  sensitiveAuthLimiter,
  validateBody(resendVerificationSchema),
  authController.resendVerificationEmail
);

/**
 * @swagger
 * /api/auth/reset-password:
 *   post:
 *     summary: Réinitialisation du mot de passe avec token
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, password, confirmPassword]
 *             properties:
 *               token:
 *                 type: string
 *               password:
 *                 type: string
 *                 format: password
 *               confirmPassword:
 *                 type: string
 *     responses:
 *       200:
 *         description: Mot de passe réinitialisé
 *       400:
 *         description: Token invalide/expiré ou mots de passe non correspondants
 */
router.post('/reset-password', sensitiveAuthLimiter, validateBody(resetPasswordSchema), authController.resetPassword);

/**
 * @swagger
 * /api/auth/sessions:
 *   get:
 *     summary: Liste les sessions actives
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Liste des sessions
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     sessions:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                           expiresAt:
 *                             type: string
 *                             format: date-time
 *       401:
 *         description: Non authentifié
 */
router.get('/sessions', authenticate, authController.getSessions);

/**
 * @swagger
 * /api/auth/sessions/{sessionId}:
 *   delete:
 *     summary: Révoque une session spécifique
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Session révoquée
 *       404:
 *         description: Session non trouvée
 *       401:
 *         description: Non authentifié
 */
router.delete('/sessions/:sessionId', authenticate, authController.revokeSession);

export default router;