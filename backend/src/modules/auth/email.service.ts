import nodemailer from 'nodemailer';
import env from '../../config/env';
import { AppError } from '../../middlewares/error-handler';

function getEmailConfiguration() {
  if (!env.SMTP_HOST || !env.SMTP_PORT || !env.EMAIL_FROM) {
    throw new AppError(
      'Le service de messagerie n’est pas configuré',
      503,
      'EMAIL_NOT_CONFIGURED'
    );
  }

  if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASS)) {
    throw new AppError(
      'La configuration du service de messagerie est incomplète',
      503,
      'EMAIL_NOT_CONFIGURED'
    );
  }

  const frontendUrl = new URL(env.FRONTEND_URL ?? env.CORS_ORIGIN);
  if (env.NODE_ENV === 'production' && frontendUrl.protocol !== 'https:') {
    throw new AppError(
      'L’adresse publique du frontend doit utiliser HTTPS',
      503,
      'EMAIL_NOT_CONFIGURED'
    );
  }

  return { frontendUrl, from: env.EMAIL_FROM };
}

function createTransport() {
  if (!env.SMTP_HOST || !env.SMTP_PORT) {
    throw new AppError(
      'Le service de messagerie n’est pas configuré',
      503,
      'EMAIL_NOT_CONFIGURED'
    );
  }

  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    ...(env.SMTP_USER && env.SMTP_PASS
      ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } }
      : {}),
  });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });
}

function createLink(path: string, token: string): string {
  const { frontendUrl } = getEmailConfiguration();
  const link = new URL(path, frontendUrl);
  link.searchParams.set('token', token);
  return link.toString();
}

export const emailService = {
  assertConfigured(): void {
    getEmailConfiguration();
  },

  async sendVerificationEmail(email: string, firstName: string, token: string): Promise<void> {
    const { from } = getEmailConfiguration();
    const link = createLink('/verify-email', token);
    await createTransport().sendMail({
      from,
      to: email,
      subject: 'Vérifiez votre adresse e-mail — DUNAMIS',
      text: `Bonjour ${firstName}, confirmez votre adresse e-mail en ouvrant ce lien : ${link}`,
      html: `<p>Bonjour ${escapeHtml(firstName)},</p><p>Confirmez votre adresse e-mail pour activer votre compte DUNAMIS.</p><p><a href="${escapeHtml(link)}">Vérifier mon adresse e-mail</a></p><p>Ce lien expire dans 24 heures.</p>`,
    });
  },

  async sendPasswordResetEmail(email: string, firstName: string, token: string): Promise<void> {
    const { from } = getEmailConfiguration();
    const link = createLink('/password-reset/reset', token);
    await createTransport().sendMail({
      from,
      to: email,
      subject: 'Réinitialisation de votre mot de passe — DUNAMIS',
      text: `Bonjour ${firstName}, réinitialisez votre mot de passe en ouvrant ce lien : ${link}`,
      html: `<p>Bonjour ${escapeHtml(firstName)},</p><p>Une demande de réinitialisation de votre mot de passe DUNAMIS a été reçue.</p><p><a href="${escapeHtml(link)}">Choisir un nouveau mot de passe</a></p><p>Ce lien expire dans une heure. Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.</p>`,
    });
  },
};
