import { AuthTokenType, Prisma, User, Role, UserStatus } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { hashPassword, verifyPassword, generateToken, sha256 } from '../../utils/encryption';
import {
  JwtPayload,
  AuthResponse,
  AuthUser,
  TokenOptions,
  TokenVerificationResult,
} from '../../types/auth';
import env from '../../config/env';
import { AppError } from '../../middlewares/error-handler';
import prisma from '../../config/database';
import { emailService } from './email.service';

const EMAIL_VERIFICATION_EXPIRY_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_EXPIRY_MS = 60 * 60 * 1000;

/**
 * Service d'authentification - Logique métier centrale
 */
export class AuthService {
  /**
   * Inscrit un nouvel utilisateur
   */
  async register(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone: string;
    acceptedTerms: true;
  }): Promise<AuthUser> {
    const email = data.email.trim().toLowerCase();
    const passwordHash = await hashPassword(data.password);
    const verificationToken = generateToken(32);
    let user: User;

    try {
      const created = await prisma.$transaction(async tx => {
        const newUser = await tx.user.create({
          data: {
            email,
            passwordHash,
            firstName: data.firstName.trim(),
            lastName: data.lastName.trim(),
            phone: data.phone,
            role: Role.CLIENT,
            status: UserStatus.PENDING_VERIFICATION,
            emailVerified: false,
            phoneVerified: false,
            legalAcceptedAt: new Date(),
          },
        });

        await tx.cart.create({ data: { userId: newUser.id } });
        await tx.authToken.create({
          data: {
            userId: newUser.id,
            tokenHash: sha256(verificationToken),
            type: AuthTokenType.EMAIL_VERIFICATION,
            expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_EXPIRY_MS),
          },
        });

        return newUser;
      });
      user = created;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existingEmail = await prisma.user.findUnique({ where: { email } });
        if (existingEmail) {
          throw new AppError('Un compte avec cet email existe déjà', 409, 'EMAIL_ALREADY_EXISTS');
        }
        const existingPhone = await prisma.user.findUnique({ where: { phone: data.phone } });
        if (existingPhone) {
          throw new AppError('Un compte avec ce numéro de téléphone existe déjà', 409, 'PHONE_ALREADY_EXISTS');
        }
      }
      throw error;
    }

    try {
      await emailService.sendVerificationEmail(user.email, user.firstName, verificationToken);
    } catch {
      throw new AppError(
        'Compte créé, mais le courriel de vérification n’a pas pu être envoyé. Demandez un nouvel envoi après vérification de la configuration e-mail.',
        503,
        'VERIFICATION_EMAIL_FAILED'
      );
    }

    return this.toAuthUser(user);
  }

  async loginWithGoogle(data: {
    code: string;
    intent: 'login' | 'register';
    phone?: string;
    acceptedTerms?: boolean;
    userAgent?: string;
    ipAddress?: string;
  }): Promise<AuthResponse> {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      throw new AppError('La connexion Google n’est pas configurée', 503, 'GOOGLE_NOT_CONFIGURED');
    }

    const oauthClient = new OAuth2Client(
      env.GOOGLE_CLIENT_ID,
      env.GOOGLE_CLIENT_SECRET,
      env.GOOGLE_REDIRECT_URI
    );
    let ticket;
    try {
      const { tokens } = await oauthClient.getToken(data.code);
      if (!tokens.id_token) {
        throw new Error('Google did not return an ID token');
      }
      ticket = await oauthClient.verifyIdToken({
        idToken: tokens.id_token,
        audience: env.GOOGLE_CLIENT_ID,
      });
    } catch {
      throw new AppError('Le code de connexion Google est invalide ou expiré', 401, 'INVALID_GOOGLE_CODE');
    }

    const profile = ticket.getPayload();
    if (!profile?.sub || !profile.email || profile.email_verified !== true) {
      throw new AppError('Le compte Google ne fournit pas une adresse vérifiée', 401, 'UNVERIFIED_GOOGLE_EMAIL');
    }

    const email = profile.email.trim().toLowerCase();
    const firstName = profile.given_name?.trim();
    const lastName = profile.family_name?.trim();
    let user: User;

    try {
      user = await prisma.$transaction(async tx => {
        let account = await tx.user.findUnique({ where: { googleId: profile.sub } });

        if (!account) {
          account = await tx.user.findUnique({ where: { email } });
          if (account && account.role !== Role.CLIENT) {
            throw new AppError('Ce compte ne peut pas utiliser la connexion client Google', 403, 'GOOGLE_ROLE_NOT_ALLOWED');
          }

          if (!account) {
            if (data.intent !== 'register') {
              throw new AppError('Aucun compte DUNAMIS associé à ce compte Google', 404, 'GOOGLE_ACCOUNT_NOT_FOUND');
            }
            if (data.acceptedTerms !== true || !data.phone || !firstName || !lastName) {
              throw new AppError(
                'Le téléphone et l’acceptation des conditions sont requis pour créer un compte Google',
                400,
                'GOOGLE_REGISTRATION_DETAILS_REQUIRED'
              );
            }

            const passwordHash = await hashPassword(generateToken(64));
            account = await tx.user.create({
              data: {
                email,
                passwordHash,
                firstName,
                lastName,
                phone: data.phone,
                googleId: profile.sub,
                legalAcceptedAt: new Date(),
                role: Role.CLIENT,
                status: UserStatus.ACTIVE,
                emailVerified: true,
                phoneVerified: false,
              },
            });
            await tx.cart.create({ data: { userId: account.id } });
          } else {
            if (account.status === UserStatus.SUSPENDED || account.status === UserStatus.DELETED) {
              throw new AppError('Ce compte ne peut pas être utilisé', 403, 'ACCOUNT_INACTIVE');
            }
            account = await tx.user.update({
              where: { id: account.id },
              data: {
                googleId: profile.sub,
                emailVerified: true,
                ...(account.status === UserStatus.PENDING_VERIFICATION
                  ? { status: UserStatus.ACTIVE }
                  : {}),
              },
            });
            await tx.cart.upsert({
              where: { userId: account.id },
              create: { userId: account.id },
              update: {},
            });
          }
        }

        if (account.role !== Role.CLIENT || account.status !== UserStatus.ACTIVE) {
          throw new AppError('Ce compte ne peut pas être utilisé', 403, 'ACCOUNT_INACTIVE');
        }

        return tx.user.update({
          where: { id: account.id },
          data: { lastLoginAt: new Date() },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppError('Ce compte Google ou numéro de téléphone est déjà associé', 409, 'GOOGLE_ACCOUNT_CONFLICT');
      }
      throw error;
    }

    await this.logLoginAttempt(email, data.ipAddress, data.userAgent, true);
    return this.generateAuthResponse(user, {
      rememberMe: false,
      userAgent: data.userAgent,
      ipAddress: data.ipAddress,
    });
  }

  /**
   * Connecte un utilisateur
   */
  async login(data: {
    email: string;
    password: string;
    rememberMe?: boolean;
    userAgent?: string;
    ipAddress?: string;
  }): Promise<AuthResponse> {
    // Trouver l'utilisateur
    const user = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase() },
    });

    if (!user) {
      // Enregistrer l'échec de connexion
      await this.logLoginAttempt(data.email, data.ipAddress, data.userAgent, false, 'User not found');
      throw new AppError('Email ou mot de passe incorrect', 401, 'INVALID_CREDENTIALS');
    }

    const isValid = await verifyPassword(data.password, user.passwordHash);

    if (!isValid) {
      await this.logLoginAttempt(data.email, data.ipAddress, data.userAgent, false, 'Invalid password');
      throw new AppError('Email ou mot de passe incorrect', 401, 'INVALID_CREDENTIALS');
    }

    if (user.role === Role.CLIENT && !user.emailVerified) {
      await this.logLoginAttempt(data.email, data.ipAddress, data.userAgent, false, 'Email not verified');
      throw new AppError('Vérifiez votre adresse e-mail avant de vous connecter', 403, 'ACCOUNT_NOT_VERIFIED');
    }

    // Vérifier le statut du compte après les identifiants pour limiter l’énumération.
    if (user.status !== UserStatus.ACTIVE) {
      let message = 'Compte inactif';
      let code = 'ACCOUNT_INACTIVE';

      switch (user.status) {
        case UserStatus.SUSPENDED:
          message = 'Compte suspendu. Contactez le support.';
          code = 'ACCOUNT_SUSPENDED';
          break;
        case UserStatus.PENDING_VERIFICATION:
          message = 'Compte non vérifié. Vérifiez votre email.';
          code = 'ACCOUNT_NOT_VERIFIED';
          break;
        case UserStatus.DELETED:
          message = 'Compte supprimé';
          code = 'ACCOUNT_DELETED';
          break;
      }

      await this.logLoginAttempt(data.email, data.ipAddress, data.userAgent, false, message);
      throw new AppError(message, 403, code);
    }

    // Mettre à jour la dernière connexion
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Enregistrer la connexion réussie
    await this.logLoginAttempt(data.email, data.ipAddress, data.userAgent, true);

    // Générer les tokens
    return this.generateAuthResponse(updatedUser, {
      rememberMe: data.rememberMe,
      userAgent: data.userAgent,
      ipAddress: data.ipAddress,
    });
  }

  /**
   * Rafraîchit les tokens d'accès
   */
  async refreshTokens(refreshToken: string, userAgent?: string, ipAddress?: string): Promise<AuthResponse> {
    // Hasher le token pour le rechercher en base
    const tokenHash = sha256(refreshToken);

    // Trouver le refresh token en base
    const storedToken = await prisma.refreshToken.findUnique({
      where: { token: tokenHash },
      include: { user: true },
    });

    if (!storedToken) {
      throw new AppError('Refresh token invalide', 401, 'INVALID_REFRESH_TOKEN');
    }

    // Vérifier l'expiration
    if (storedToken.expiresAt < new Date()) {
      // Supprimer le token expiré
      await prisma.refreshToken.delete({ where: { id: storedToken.id } });
      throw new AppError('Refresh token expiré', 401, 'REFRESH_TOKEN_EXPIRED');
    }

    // Vérifier si révoqué
    if (storedToken.revokedAt) {
      throw new AppError('Refresh token révoqué', 401, 'REFRESH_TOKEN_REVOKED');
    }

    // Vérifier le statut de l'utilisateur
    if (storedToken.user.status !== UserStatus.ACTIVE) {
      throw new AppError('Compte inactif', 403, 'ACCOUNT_INACTIVE');
    }

    const rememberMe =
      storedToken.expiresAt.getTime() - storedToken.createdAt.getTime() >
      7 * 24 * 60 * 60 * 1000;

    // Atomically claim this token so concurrent refreshes cannot both rotate it.
    const rotation = await prisma.refreshToken.updateMany({
      where: { id: storedToken.id, revokedAt: null, expiresAt: { gt: new Date() } },
      data: { revokedAt: new Date() },
    });
    if (rotation.count !== 1) {
      throw new AppError('Refresh token déjà utilisé', 401, 'REFRESH_TOKEN_REVOKED');
    }

    // Générer nouveaux tokens
    return this.generateAuthResponse(storedToken.user, { rememberMe, userAgent, ipAddress });
  }

  /**
   * Déconnecte un utilisateur (révoque le refresh token)
   */
  async logout(refreshToken: string): Promise<void> {
    const tokenHash = sha256(refreshToken);

    await prisma.refreshToken.updateMany({
      where: { token: tokenHash },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * Déconnecte de tous les appareils (révoque tous les refresh tokens)
   */
  async logoutAll(userId: string): Promise<void> {
    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * Récupère le profil utilisateur actuel
   */
  async getProfile(userId: string): Promise<AuthUser> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new AppError('Utilisateur non trouvé', 404, 'USER_NOT_FOUND');
    }

    return this.toAuthUser(user);
  }

  /**
   * Met à jour le profil utilisateur
   */
  async updateProfile(userId: string, data: {
    firstName?: string;
    lastName?: string;
    phone?: string | null;
    avatar?: string | null;
  }): Promise<AuthUser> {
    const currentUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!currentUser) {
      throw new AppError('Utilisateur non trouvé', 404, 'USER_NOT_FOUND');
    }

    if (data.phone && data.phone !== currentUser.phone) {
      const existingPhone = await prisma.user.findFirst({
        where: {
          phone: data.phone,
          NOT: { id: userId },
        },
      });

      if (existingPhone) {
        throw new AppError('Ce numéro de téléphone est déjà utilisé', 409, 'PHONE_ALREADY_EXISTS');
      }
    }

    let user: User;
    try {
      user = await prisma.user.update({
        where: { id: userId },
        data: {
          firstName: data.firstName?.trim(),
          lastName: data.lastName?.trim(),
          phone: data.phone,
          avatar: data.avatar,
          ...(data.phone !== undefined && data.phone !== currentUser.phone
            ? { phoneVerified: false }
            : {}),
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002' && data.phone) {
        throw new AppError('Ce numéro de téléphone est déjà utilisé', 409, 'PHONE_ALREADY_EXISTS');
      }
      throw error;
    }

    return this.toAuthUser(user);
  }

  async verifyEmail(token: string): Promise<AuthUser> {
    const tokenHash = sha256(token);
    const now = new Date();

    return prisma.$transaction(async tx => {
      const storedToken = await tx.authToken.findUnique({
        where: { tokenHash },
        include: { user: true },
      });
      if (
        !storedToken ||
        storedToken.type !== AuthTokenType.EMAIL_VERIFICATION ||
        storedToken.expiresAt <= now
      ) {
        throw new AppError('Le lien de vérification est invalide ou expiré', 400, 'INVALID_OR_EXPIRED_TOKEN');
      }

      const consumed = await tx.authToken.deleteMany({
        where: { id: storedToken.id, expiresAt: { gt: now } },
      });
      if (consumed.count !== 1) {
        throw new AppError('Le lien de vérification est invalide ou expiré', 400, 'INVALID_OR_EXPIRED_TOKEN');
      }

      await tx.authToken.deleteMany({
        where: { userId: storedToken.userId, type: AuthTokenType.EMAIL_VERIFICATION },
      });
      const user = await tx.user.update({
        where: { id: storedToken.userId },
        data: {
          emailVerified: true,
          ...(storedToken.user.status === UserStatus.PENDING_VERIFICATION
            ? { status: UserStatus.ACTIVE }
            : {}),
        },
      });

      return this.toAuthUser(user);
    });
  }

  async resendVerificationEmail(email: string): Promise<void> {
    emailService.assertConfigured();
    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (!user || user.emailVerified || user.status === UserStatus.DELETED) return;

    const token = await this.issueAuthToken(
      user.id,
      AuthTokenType.EMAIL_VERIFICATION,
      EMAIL_VERIFICATION_EXPIRY_MS
    );
    try {
      await emailService.sendVerificationEmail(user.email, user.firstName, token);
    } catch {
      throw new AppError('Le courriel de vérification n’a pas pu être envoyé', 503, 'VERIFICATION_EMAIL_FAILED');
    }
  }

  /**
   * Change le mot de passe
   */
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new AppError('Utilisateur non trouvé', 404, 'USER_NOT_FOUND');
    }

    // Vérifier le mot de passe actuel
    const isValid = await verifyPassword(currentPassword, user.passwordHash);

    if (!isValid) {
      throw new AppError('Mot de passe actuel incorrect', 401, 'INVALID_CURRENT_PASSWORD');
    }

    // Hasher le nouveau mot de passe
    const passwordHash = await hashPassword(newPassword);

    // Mettre à jour le mot de passe
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    // Révoquer tous les refresh tokens (sécurité)
    await this.logoutAll(userId);
  }

  /**
   * Demande de réinitialisation de mot de passe
   */
  async forgotPassword(email: string): Promise<void> {
    emailService.assertConfigured();
    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });

    if (!user) {
      return;
    }

    const token = await this.issueAuthToken(
      user.id,
      AuthTokenType.PASSWORD_RESET,
      PASSWORD_RESET_EXPIRY_MS
    );
    try {
      await emailService.sendPasswordResetEmail(user.email, user.firstName, token);
    } catch {
      throw new AppError('Le courriel de réinitialisation n’a pas pu être envoyé', 503, 'PASSWORD_RESET_EMAIL_FAILED');
    }
  }

  /**
   * Réinitialise le mot de passe avec un token
   */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    const tokenHash = sha256(token);
    const now = new Date();
    const storedToken = await prisma.authToken.findUnique({ where: { tokenHash } });
    if (
      !storedToken ||
      storedToken.type !== AuthTokenType.PASSWORD_RESET ||
      storedToken.expiresAt <= now
    ) {
      throw new AppError('Le lien de réinitialisation est invalide ou expiré', 400, 'INVALID_OR_EXPIRED_TOKEN');
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.$transaction(async tx => {
      const consumed = await tx.authToken.deleteMany({
        where: {
          id: storedToken.id,
          type: AuthTokenType.PASSWORD_RESET,
          expiresAt: { gt: now },
        },
      });
      if (consumed.count !== 1) {
        throw new AppError('Le lien de réinitialisation est invalide ou expiré', 400, 'INVALID_OR_EXPIRED_TOKEN');
      }

      await tx.user.update({
        where: { id: storedToken.userId },
        data: { passwordHash },
      });
      await tx.refreshToken.updateMany({
        where: { userId: storedToken.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.authToken.deleteMany({ where: { userId: storedToken.userId } });
    });
  }

  private async issueAuthToken(
    userId: string,
    type: AuthTokenType,
    lifetimeMs: number
  ): Promise<string> {
    const token = generateToken(32);
    await prisma.$transaction(async tx => {
      await tx.authToken.deleteMany({ where: { userId, type } });
      await tx.authToken.create({
        data: {
          userId,
          tokenHash: sha256(token),
          type,
          expiresAt: new Date(Date.now() + lifetimeMs),
        },
      });
    });
    return token;
  }

  /**
   * Vérifie un access token
   */
  verifyAccessToken(token: string): TokenVerificationResult {
    try {
      const payload = jwt.verify(token, env.JWT_SECRET) as JwtPayload;

      if (payload.type !== 'access') {
        return { valid: false, error: 'Type de token invalide' };
      }

      return { valid: true, payload };
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        return { valid: false, error: 'Token expiré' };
      }
      if (error instanceof jwt.JsonWebTokenError) {
        return { valid: false, error: 'Token invalide' };
      }
      return { valid: false, error: 'Erreur de vérification' };
    }
  }

  /**
   * Génère une réponse d'authentification complète
   */
  private async generateAuthResponse(
    user: User,
    options: TokenOptions & { userAgent?: string; ipAddress?: string } = {}
  ): Promise<AuthResponse> {
    const { rememberMe = false, userAgent, ipAddress } = options;

    // Créer le payload JWT
    const payload: Omit<JwtPayload, 'iat' | 'exp'> = {
      userId: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      type: 'access',
    };

    // Générer l'access token
    const accessToken = jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
      issuer: 'dunamis-api',
      audience: 'dunamis-client',
    });

    // Générer le refresh token
    const refreshToken = generateToken(64);
    const refreshTokenHash = sha256(refreshToken);
    const refreshTokenExpiry = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000; // 30 jours ou 7 jours

    // Stocker le refresh token en base
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        token: refreshTokenHash,
        expiresAt: new Date(Date.now() + refreshTokenExpiry),
        // userAgent et ipAddress pourraient être stockés si on ajoute les champs
      },
    });

    const expiresIn = 15 * 60;

    return {
      user: this.toAuthUser(user),
      accessToken,
      refreshToken,
      expiresIn,
      rememberMe,
    };
  }

  /**
   * Convertit un User Prisma en AuthUser (sans passwordHash)
   */
  private toAuthUser(user: User): AuthUser {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      avatar: user.avatar,
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified,
      phoneVerified: user.phoneVerified,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  /**
   * Enregistre une tentative de connexion
   */
  private async logLoginAttempt(
    email: string,
    ipAddress?: string,
    userAgent?: string,
    success: boolean = false,
    failureReason?: string
  ): Promise<void> {
    try {
      const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
      if (!user) return;

      await prisma.loginHistory.create({
        data: {
          userId: user.id,
          ipAddress: ipAddress || 'unknown',
          userAgent: userAgent || 'unknown',
          success,
          failureReason,
        },
      });
    } catch (error) {
      // Ne pas faire échouer la connexion si le log échoue
      console.error('❌ Failed to log login attempt:', error);
    }
  }

  /**
   * Nettoie les refresh tokens expirés (à appeler via cron job)
   */
  async cleanupExpiredTokens(): Promise<number> {
    const result = await prisma.refreshToken.deleteMany({
      where: {
        expiresAt: { lt: new Date() },
      },
    });
    return result.count;
  }

  /**
   * Révoque tous les tokens d'un utilisateur (sauf un spécifique)
   */
  async revokeAllUserTokensExcept(userId: string, exceptTokenHash: string): Promise<void> {
    await prisma.refreshToken.updateMany({
      where: {
        userId,
        token: { not: exceptTokenHash },
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
  }
}

// Export singleton
export const authService = new AuthService();