import { Request, Response, NextFunction } from 'express';
import { authService } from '../modules/auth/auth.service';
import { AuthUser, AuthenticatedRequest } from '../types/auth';
import { AppError } from './error-handler';
import prisma from '../config/database';

// Re-export RBAC functions
export {
  requireRole,
  requirePermission,
  requireMinRole,
  requireAnyPermission,
  requireAllPermissions,
  requireOwnershipOrRole,
  requireAdmin,
  requireStaff,
  requireAgent,
  hasRoleLevel,
  hasPermission,
  getRolePermissions,
  getRoleLevel,
  canManageRole,
} from './rbac';

/**
 * Middleware d'authentification JWT
 * Vérifie l'access token et attache l'utilisateur à la requête
 */
export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Récupérer le token depuis le header Authorization
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Token d\'accès requis', 401, 'AUTHENTICATION_REQUIRED');
    }

    const token = authHeader.substring(7); // Enlever "Bearer "

    // Vérifier le token
    const verification = authService.verifyAccessToken(token);

    if (!verification.valid || !verification.payload) {
      throw new AppError(verification.error || 'Token invalide', 401, 'TOKEN_INVALID');
    }

    const payload = verification.payload;

    // Vérifier que l'utilisateur existe toujours et est actif
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        avatar: true,
        role: true,
        status: true,
        emailVerified: true,
        phoneVerified: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new AppError('Utilisateur non trouvé', 401, 'USER_NOT_FOUND');
    }

    if (user.status !== 'ACTIVE') {
      throw new AppError('Compte inactif', 403, 'ACCOUNT_INACTIVE');
    }

    // Attacher l'utilisateur à la requête
    (req as AuthenticatedRequest).user = user;
    (req as AuthenticatedRequest).userId = user.id;

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Middleware d'authentification optionnelle
 * Attache l'utilisateur si le token est valide, sinon continue sans erreur
 */
export const optionalAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.substring(7);
    const verification = authService.verifyAccessToken(token);

    if (verification.valid && verification.payload) {
      const user = await prisma.user.findUnique({
        where: { id: verification.payload.userId },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          avatar: true,
          role: true,
          status: true,
          emailVerified: true,
          phoneVerified: true,
          lastLoginAt: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (user && user.status === 'ACTIVE') {
        (req as AuthenticatedRequest).user = user;
        (req as AuthenticatedRequest).userId = user.id;
      }
    }

    next();
  } catch {
    // En cas d'erreur, continuer sans authentification
    next();
  }
};

/**
 * Middleware pour vérifier que l'utilisateur accède à ses propres ressources
 * ou est admin
 */
export const requireOwnershipOrAdmin = (userIdParam: string = 'userId') => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;

    if (!authReq.user) {
      throw new AppError('Authentification requise', 401, 'AUTHENTICATION_REQUIRED');
    }

    const targetUserId = req.params[userIdParam];

    // Admin peut tout voir
    if (authReq.user.role === 'ADMIN') {
      return next();
    }

    // L'utilisateur ne peut accéder qu'à ses propres ressources
    if (authReq.user.id !== targetUserId) {
      throw new AppError('Accès non autorisé à cette ressource', 403, 'FORBIDDEN');
    }

    next();
  };
};

/**
 * Middleware pour vérifier le statut email vérifié
 */
export const requireEmailVerified = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const authReq = req as AuthenticatedRequest;

  if (!authReq.user) {
    throw new AppError('Authentification requise', 401, 'AUTHENTICATION_REQUIRED');
  }

  if (!authReq.user.emailVerified) {
    throw new AppError('Email non vérifié', 403, 'EMAIL_NOT_VERIFIED');
  }

  next();
};

/**
 * Middleware pour vérifier le statut téléphone vérifié
 */
export const requirePhoneVerified = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const authReq = req as AuthenticatedRequest;

  if (!authReq.user) {
    throw new AppError('Authentification requise', 401, 'AUTHENTICATION_REQUIRED');
  }

  if (!authReq.user.phoneVerified) {
    throw new AppError('Téléphone non vérifié', 403, 'PHONE_NOT_VERIFIED');
  }

  next();
};

export default {
  authenticate,
  optionalAuth,
  requireOwnershipOrAdmin,
  requireEmailVerified,
  requirePhoneVerified,
};