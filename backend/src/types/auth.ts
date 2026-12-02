import { Role, UserStatus } from '@prisma/client';

/**
 * Payload du JWT Access Token
 */
export interface JwtPayload {
  userId: string;
  email: string;
  role: Role;
  status: UserStatus;
  type: 'access' | 'refresh';
  iat?: number;
  exp?: number;
}

/**
 * Payload du Refresh Token (stocké en base)
 */
export interface RefreshTokenPayload {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  userAgent?: string;
  ipAddress?: string;
}

/**
 * Réponse d'authentification (tokens + user)
 */
export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  expiresIn: number; // secondes
  rememberMe: boolean;
}

/**
 * Utilisateur pour la réponse d'auth (sans passwordHash)
 */
export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  avatar: string | null;
  role: Role;
  status: UserStatus;
  emailVerified: boolean;
  phoneVerified: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Données du token décodé pour le middleware
 */
export interface DecodedToken {
  userId: string;
  email: string;
  role: Role;
  status: UserStatus;
  type: 'access' | 'refresh';
}

/**
 * Options de génération de tokens
 */
export interface TokenOptions {
  expiresIn?: string;
  rememberMe?: boolean;
}

/**
 * Résultat de vérification de token
 */
export interface TokenVerificationResult {
  valid: boolean;
  payload?: JwtPayload;
  error?: string;
}

/**
 * Données pour la réinitialisation de mot de passe
 */
export interface PasswordResetData {
  userId: string;
  token: string;
  expiresAt: Date;
  used: boolean;
}

/**
 * Contexte de requête authentifiée (étendu pour Express Request)
 */
export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  userId?: string;
}

// Re-export Request from express for convenience
import { Request } from 'express';