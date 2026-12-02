import { createHmac, timingSafeEqual } from 'node:crypto';
import env, { Env } from '../../../config/env';
import { AppError } from '../../../middlewares/error-handler';
import { FedaPayTransaction } from '../payments.types';

interface CreateTransactionInput {
  amount: number;
  callbackUrl: string;
  customer: {
    firstname: string;
    lastname: string;
    email: string;
    phone_number?: { number: number; country: string };
  };
  paymentReference: string;
  orderReference: string;
}

interface FedaPayResponse<T> {
  data: T;
}

export class FedaPayApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly providerCode: string
  ) {
    super(`FedaPay API request failed with status ${statusCode}`);
    this.name = 'FedaPayApiError';
  }
}

function unwrapResponse<T>(input: unknown): T {
  if (!input || typeof input !== 'object') {
    throw new AppError('Réponse FedaPay invalide', 502, 'FEDAPAY_INVALID_RESPONSE');
  }

  const response = input as Record<string, unknown>;
  const value = response.v1 ?? response.data ?? input;
  if (value && typeof value === 'object' && 'data' in value) {
    return (value as FedaPayResponse<T>).data;
  }
  return value as T;
}

function safeProviderCode(body: unknown): string {
  if (!body || typeof body !== 'object') return 'UNKNOWN';
  const record = body as Record<string, unknown>;
  const candidate = record.code ?? record.error ?? record.status;
  return typeof candidate === 'string' ? candidate.slice(0, 80) : 'UNKNOWN';
}

export class FedaPayProvider {
  constructor(private readonly config: Env = env) {}

  private get apiBase(): string {
    return this.config.FEDAPAY_ENVIRONMENT === 'live'
      ? 'https://api.fedapay.com/v1'
      : 'https://sandbox-api.fedapay.com/v1';
  }

  private get secretKey(): string {
    if (!this.config.FEDAPAY_SECRET_KEY) {
      throw new AppError(
        'Le prestataire de paiement n’est pas configuré',
        503,
        'PAYMENT_PROVIDER_UNAVAILABLE'
      );
    }
    return this.config.FEDAPAY_SECRET_KEY;
  }

  assertConfigured(): void {
    void this.secretKey;
    const webhookUrl = this.config.FEDAPAY_WEBHOOK_URL;
    if (!this.config.FEDAPAY_WEBHOOK_SECRET) {
      throw new AppError(
        'Le secret du webhook FedaPay n’est pas configuré',
        503,
        'FEDAPAY_WEBHOOK_SECRET_MISSING'
      );
    }
    if (this.config.NODE_ENV === 'production' && !webhookUrl) {
      throw new AppError(
        'L’URL HTTPS du webhook FedaPay n’est pas configurée',
        503,
        'FEDAPAY_WEBHOOK_URL_MISSING'
      );
    }
    if (
      this.config.NODE_ENV === 'production' &&
      webhookUrl &&
      new URL(webhookUrl).protocol !== 'https:'
    ) {
      throw new AppError(
        'L’URL du webhook FedaPay doit utiliser HTTPS',
        503,
        'FEDAPAY_WEBHOOK_URL_INSECURE'
      );
    }
  }

  async createTransaction(input: CreateTransactionInput): Promise<FedaPayTransaction> {
    const response = await this.request<unknown>('POST', '/transactions', {
      description: `Commande ${input.orderReference}`,
      amount: input.amount,
      currency: { iso: 'XOF' },
      callback_url: input.callbackUrl,
      customer: input.customer,
      custom_metadata: {
        dunamis_payment_reference: input.paymentReference,
        dunamis_order_reference: input.orderReference,
      },
    });
    const transaction = unwrapResponse<FedaPayTransaction>(response);
    if (
      !transaction ||
      transaction.id === undefined ||
      !Number.isFinite(Number(transaction.amount))
    ) {
      throw new AppError('Réponse FedaPay invalide', 502, 'FEDAPAY_INVALID_RESPONSE');
    }
    return transaction;
  }

  async createPaymentToken(transactionId: string): Promise<string> {
    const response = await this.request<unknown>(
      'POST',
      `/transactions/${encodeURIComponent(transactionId)}/token`,
      {}
    );
    const token = unwrapResponse<{ url?: string }>(response);
    if (typeof token?.url !== 'string') {
      throw new AppError('Lien de paiement FedaPay manquant', 502, 'FEDAPAY_PAYMENT_URL_MISSING');
    }

    let url: URL;
    try {
      url = new URL(token.url);
    } catch {
      throw new AppError('Lien de paiement FedaPay invalide', 502, 'FEDAPAY_PAYMENT_URL_INVALID');
    }
    if (url.protocol !== 'https:' || !/(^|\.)fedapay\.com$/i.test(url.hostname)) {
      throw new AppError('Hôte du lien FedaPay invalide', 502, 'FEDAPAY_PAYMENT_URL_INVALID');
    }
    return url.toString();
  }

  async retrieveTransaction(transactionId: string): Promise<FedaPayTransaction> {
    const response = await this.request<unknown>(
      'GET',
      `/transactions/${encodeURIComponent(transactionId)}`
    );
    return unwrapResponse<FedaPayTransaction>(response);
  }

  verifyWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined): boolean {
    const secret = this.config.FEDAPAY_WEBHOOK_SECRET;
    if (!secret || !signatureHeader) return false;

    const parts = signatureHeader.split(',').reduce(
      (parsed, item) => {
        const [key, value] = item.trim().split('=', 2);
        if (key === 't' && value) parsed.timestamp = Number(value);
        if (key === 's' && value) parsed.signatures.push(value);
        return parsed;
      },
      { timestamp: Number.NaN, signatures: [] as string[] }
    );
    const now = Math.floor(Date.now() / 1000);
    if (
      !Number.isSafeInteger(parts.timestamp) ||
      Math.abs(now - parts.timestamp) > 300 ||
      parts.signatures.length === 0
    ) {
      return false;
    }

    const expected = createHmac('sha256', secret)
      .update(`${parts.timestamp}.${rawBody.toString('utf8')}`, 'utf8')
      .digest();

    return parts.signatures.some(signature => {
      if (!/^[\da-f]{64}$/i.test(signature)) return false;
      const received = Buffer.from(signature, 'hex');
      return received.length === expected.length && timingSafeEqual(received, expected);
    });
  }

  private async request<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    const secretKey = this.secretKey;
    let response: Response;
    try {
      response = await fetch(`${this.apiBase}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${secretKey}`,
          Accept: 'application/json',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new AppError(
        'La réponse FedaPay est incertaine; la commande reste bloquée pour éviter un double paiement',
        503,
        'FEDAPAY_CONNECTION_UNCERTAIN'
      );
    }

    let responseBody: unknown;
    try {
      responseBody = await response.json();
    } catch {
      if (response.ok) {
        throw new AppError('Réponse FedaPay invalide', 502, 'FEDAPAY_INVALID_RESPONSE');
      }
      responseBody = null;
    }
    if (!response.ok) {
      throw new FedaPayApiError(response.status, safeProviderCode(responseBody));
    }
    return responseBody as T;
  }
}

export const fedapayProvider = new FedaPayProvider();
