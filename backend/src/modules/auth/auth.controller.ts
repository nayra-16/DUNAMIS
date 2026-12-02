import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service';
import { AppError } from '../../middlewares/error-handler';
import { AuthenticatedRequest } from '../../types/auth';
import prisma from '../../config/database';

/**
 * Contrôleur d'authentification - Gestion des requêtes HTTP
 */
export class AuthController {
  /**
   * POST /api/auth/register
   * Inscription d'un nouvel utilisateur
   */
  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email, password, firstName, lastName, phone, acceptedTerms } = req.body;

      const user = await authService.register({
        email,
        password,
        firstName,
        lastName,
        phone,
        acceptedTerms,
      });

      res.status(201).json({
        success: true,
        message: 'Compte créé. Vérifiez votre adresse e-mail pour l’activer.',
        data: {
          user,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/auth/login
   * Connexion utilisateur
   */
  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email, password, rememberMe } = req.body;
      const userAgent = req.get('user-agent');
      const ipAddress = req.ip;

      const result = await authService.login({
        email,
        password,
        rememberMe,
        userAgent,
        ipAddress,
      });

      // Définir le refresh token en cookie httpOnly
      this.setRefreshTokenCookie(res, result.refreshToken, result.rememberMe);

      res.json({
        success: true,
        message: 'Connexion réussie',
        data: {
          user: result.user,
          accessToken: result.accessToken,
          expiresIn: result.expiresIn,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/auth/refresh
   * Rafraîchissement des tokens
   */
  refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Récupérer le refresh token depuis le cookie ou le body
      const refreshToken = req.cookies?.refreshToken || req.body.refreshToken;

      if (!refreshToken) {
        throw new AppError('Refresh token requis', 400, 'REFRESH_TOKEN_REQUIRED');
      }

      const userAgent = req.get('user-agent');
      const ipAddress = req.ip;

      const result = await authService.refreshTokens(refreshToken, userAgent, ipAddress);

      // Définir le nouveau refresh token en cookie
      this.setRefreshTokenCookie(res, result.refreshToken, result.rememberMe);

      res.json({
        success: true,
        message: 'Tokens rafraîchis',
        data: {
          user: result.user,
          accessToken: result.accessToken,
          expiresIn: result.expiresIn,
        },
      });
    } catch (error) {
      // Nettoyer le cookie en cas d'erreur
      this.clearRefreshTokenCookie(res);
      next(error);
    }
  };

  /**
   * POST /api/auth/logout
   * Déconnexion (révoque le refresh token)
   */
  logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const refreshToken = req.cookies?.refreshToken || req.body.refreshToken;

      if (refreshToken) {
        await authService.logout(refreshToken);
      }

      res.json({
        success: true,
        message: 'Déconnexion réussie',
      });
    } catch (error) {
      next(error);
    } finally {
      this.clearRefreshTokenCookie(res);
    }
  };

  googleLogin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { code, intent, phone, acceptedTerms } = req.body;
      const result = await authService.loginWithGoogle({
        code,
        intent,
        phone,
        acceptedTerms,
        userAgent: req.get('user-agent'),
        ipAddress: req.ip,
      });

      this.setRefreshTokenCookie(res, result.refreshToken, result.rememberMe);
      res.json({
        success: true,
        message: 'Connexion Google réussie',
        data: {
          user: result.user,
          accessToken: result.accessToken,
          expiresIn: result.expiresIn,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/auth/logout-all
   * Déconnexion de tous les appareils
   */
  logoutAll = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId!;

      await authService.logoutAll(userId);

      // Nettoyer le cookie
      this.clearRefreshTokenCookie(res);

      res.json({
        success: true,
        message: 'Déconnexion de tous les appareils réussie',
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/auth/me
   * Récupère le profil de l'utilisateur connecté
   */
  me = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId!;

      const user = await authService.getProfile(userId);

      res.json({
        success: true,
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * PUT /api/auth/me
   * Met à jour le profil de l'utilisateur connecté
   */
  updateProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId!;
      const { firstName, lastName, phone, avatar } = req.body;

      const user = await authService.updateProfile(userId, {
        firstName,
        lastName,
        phone,
        avatar,
      });

      res.json({
        success: true,
        message: 'Profil mis à jour',
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * PUT /api/auth/password
   * Change le mot de passe de l'utilisateur connecté
   */
  changePassword = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId!;
      const { currentPassword, newPassword } = req.body;

      await authService.changePassword(userId, currentPassword, newPassword);

      // Nettoyer le cookie (déconnexion forcée pour sécurité)
      this.clearRefreshTokenCookie(res);

      res.json({
        success: true,
        message: 'Mot de passe modifié. Veuillez vous reconnecter.',
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/auth/forgot-password
   * Demande de réinitialisation de mot de passe
   */
  forgotPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email } = req.body;

      await authService.forgotPassword(email);

      // Toujours retourner succès pour ne pas révéler si l'email existe
      res.json({
        success: true,
        message: 'Si cet email existe, un lien de réinitialisation a été envoyé',
      });
    } catch (error) {
      next(error);
    }
  };

  verifyEmail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await authService.verifyEmail(req.body.token);
      res.json({
        success: true,
        message: 'Adresse e-mail vérifiée. Vous pouvez vous connecter.',
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  };

  resendVerificationEmail = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      await authService.resendVerificationEmail(req.body.email);
      res.json({
        success: true,
        message: 'Si cette adresse nécessite une vérification, un courriel sera envoyé.',
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/auth/reset-password
   * Réinitialisation du mot de passe avec token
   */
  resetPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { token, password } = req.body;

      await authService.resetPassword(token, password);
      this.clearRefreshTokenCookie(res);

      res.json({
        success: true,
        message: 'Mot de passe réinitialisé avec succès',
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/auth/sessions
   * Liste les sessions actives de l'utilisateur
   */
  getSessions = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId!;

      const sessions = await prisma.refreshToken.findMany({
        where: {
          userId,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: {
          id: true,
          createdAt: true,
          expiresAt: true,
          // userAgent et ipAddress à ajouter si on étend le modèle
        },
        orderBy: { createdAt: 'desc' },
      });

      res.json({
        success: true,
        data: { sessions },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * DELETE /api/auth/sessions/:sessionId
   * Révoque une session spécifique
   */
  revokeSession = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId!;
      const { sessionId } = req.params;

      const session = await prisma.refreshToken.findFirst({
        where: { id: sessionId, userId },
      });

      if (!session) {
        throw new AppError('Session non trouvée', 404, 'SESSION_NOT_FOUND');
      }

      await prisma.refreshToken.update({
        where: { id: sessionId },
        data: { revokedAt: new Date() },
      });

      // Si c'est la session courante, nettoyer le cookie
      const currentRefreshToken = req.cookies?.refreshToken;
      if (currentRefreshToken) {
        const crypto = await import('crypto');
        const currentHash = crypto.createHash('sha256').update(currentRefreshToken).digest('hex');
        if (currentHash === session.token) {
          this.clearRefreshTokenCookie(res);
        }
      }

      res.json({
        success: true,
        message: 'Session révoquée',
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Définit le cookie refresh token (httpOnly, secure, sameSite)
   */
  private setRefreshTokenCookie(res: Response, refreshToken: string, rememberMe: boolean = false): void {
    const isProduction = process.env.NODE_ENV === 'production';
    const maxAge = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000; // 30 jours ou 7 jours

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'strict' : 'lax',
      maxAge,
      path: '/api/auth',
    });
  }

  /**
   * Nettoie le cookie refresh token
   */
  private clearRefreshTokenCookie(res: Response): void {
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
      path: '/api/auth',
    });
  }
}

// Export singleton
export const authController = new AuthController();