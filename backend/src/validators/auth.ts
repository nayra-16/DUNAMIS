import { z } from 'zod';
import { PASSWORD } from '../utils/constants';

/**
 * Schéma d'inscription
 */
export const registerSchema = z.object({
  body: z.object({
    email: z.string().email('Email invalide').trim().toLowerCase(),
    password: z
      .string()
      .min(PASSWORD.MIN_LENGTH, `Le mot de passe doit contenir au moins ${PASSWORD.MIN_LENGTH} caractères`)
      .max(PASSWORD.MAX_LENGTH, `Le mot de passe ne peut pas dépasser ${PASSWORD.MAX_LENGTH} caractères`)
      .regex(/[A-Z]/, 'Le mot de passe doit contenir au moins une majuscule')
      .regex(/[a-z]/, 'Le mot de passe doit contenir au moins une minuscule')
      .regex(/[0-9]/, 'Le mot de passe doit contenir au moins un chiffre')
      .regex(/[^A-Za-z0-9]/, 'Le mot de passe doit contenir au moins un caractère spécial'),
    firstName: z.string().min(1, 'Le prénom est requis').max(50, 'Le prénom ne peut pas dépasser 50 caractères').trim(),
    lastName: z.string().min(1, 'Le nom est requis').max(50, 'Le nom ne peut pas dépasser 50 caractères').trim(),
    phone: z.string().regex(/^(\+228|00228)?[0-9]{8}$/, 'Numéro de téléphone invalide (format Togo: +228 XX XX XX XX)'),
    acceptedTerms: z.literal(true, {
      errorMap: () => ({ message: 'Vous devez accepter les conditions et la politique de confidentialité' }),
    }),
  }),
});

/**
 * Schéma de connexion
 */
export const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Email invalide').trim().toLowerCase(),
    password: z.string().min(1, 'Le mot de passe est requis').max(PASSWORD.MAX_LENGTH, 'Mot de passe trop long'),
    rememberMe: z.boolean().optional().default(false),
  }),
});

/**
 * Schéma de rafraîchissement de token
 * refreshToken est optionnel car il peut venir du cookie httpOnly
 */
export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, 'Refresh token requis').optional(),
  }),
});

/**
 * Schéma de demande de réinitialisation de mot de passe
 */
export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().email('Email invalide').trim().toLowerCase(),
  }),
});

export const verifyEmailSchema = z.object({
  body: z.object({
    token: z.string().min(1, 'Jeton de vérification requis').max(256),
  }),
});

export const resendVerificationSchema = forgotPasswordSchema;

export const googleLoginSchema = z.object({
  body: z.object({
    code: z.string().min(10, 'Code Google invalide').max(4096),
    intent: z.enum(['login', 'register']),
    phone: z.string().regex(/^(\+228|00228)?[0-9]{8}$/, 'Numéro de téléphone invalide (format Togo: +228 XX XX XX XX)').optional(),
    acceptedTerms: z.boolean().optional(),
  }),
});

/**
 * Schéma de réinitialisation de mot de passe
 */
export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(1, 'Token de réinitialisation requis'),
    password: z
      .string()
      .min(PASSWORD.MIN_LENGTH, `Le mot de passe doit contenir au moins ${PASSWORD.MIN_LENGTH} caractères`)
      .max(PASSWORD.MAX_LENGTH, `Le mot de passe ne peut pas dépasser ${PASSWORD.MAX_LENGTH} caractères`)
      .regex(/[A-Z]/, 'Le mot de passe doit contenir au moins une majuscule')
      .regex(/[a-z]/, 'Le mot de passe doit contenir au moins une minuscule')
      .regex(/[0-9]/, 'Le mot de passe doit contenir au moins un chiffre')
      .regex(/[^A-Za-z0-9]/, 'Le mot de passe doit contenir au moins un caractère spécial'),
    confirmPassword: z.string().min(1, 'La confirmation du mot de passe est requise'),
  }).refine(data => data.password === data.confirmPassword, {
    message: 'Les mots de passe ne correspondent pas',
    path: ['confirmPassword'],
  }),
});

/**
 * Schéma de changement de mot de passe (utilisateur connecté)
 */
export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Mot de passe actuel requis'),
    newPassword: z
      .string()
      .min(PASSWORD.MIN_LENGTH, `Le mot de passe doit contenir au moins ${PASSWORD.MIN_LENGTH} caractères`)
      .max(PASSWORD.MAX_LENGTH, `Le mot de passe ne peut pas dépasser ${PASSWORD.MAX_LENGTH} caractères`)
      .regex(/[A-Z]/, 'Le mot de passe doit contenir au moins une majuscule')
      .regex(/[a-z]/, 'Le mot de passe doit contenir au moins une minuscule')
      .regex(/[0-9]/, 'Le mot de passe doit contenir au moins un chiffre')
      .regex(/[^A-Za-z0-9]/, 'Le mot de passe doit contenir au moins un caractère spécial'),
    confirmPassword: z.string().min(1, 'La confirmation du mot de passe est requise'),
  }).refine(data => data.newPassword === data.confirmPassword, {
    message: 'Les mots de passe ne correspondent pas',
    path: ['confirmPassword'],
  }),
});

/**
 * Schéma de mise à jour du profil
 */
export const updateProfileSchema = z.object({
  body: z.object({
    firstName: z.string().min(1, 'Le prénom est requis').max(50, 'Le prénom ne peut pas dépasser 50 caractères').trim().optional(),
    lastName: z.string().min(1, 'Le nom est requis').max(50, 'Le nom ne peut pas dépasser 50 caractères').trim().optional(),
    phone: z.string().regex(/^(\+228|00228)?[0-9]{8}$/, 'Numéro de téléphone invalide').optional().nullable(),
    avatar: z.string().url('URL d\'avatar invalide').optional().nullable(),
  }),
}).refine(data => Object.keys(data.body).length > 0, {
  message: 'Au moins un champ doit être fourni',
});

/**
 * Types d'inférence pour TypeScript
 */
export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>['body'];
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>['body'];
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>['body'];
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>['body'];
export type GoogleLoginInput = z.infer<typeof googleLoginSchema>['body'];
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>['body'];
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>['body'];
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>['body'];