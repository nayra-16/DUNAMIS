import {
  OrderStatus,
  PaymentMethod,
  PaymentProvider,
  PaymentStatus,
  Prisma,
  PrismaClient,
  RefundStatus,
} from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import prisma from '../../config/database';
import env, { Env } from '../../config/env';
import { AppError } from '../../middlewares/error-handler';
import { markOrderPaidForPayment } from '../orders/orders.service';
import { getProviderEventId, mapFedaPayStatus } from './payments.events';
import {
  FedaPayEvent,
  FedaPayTransaction,
  PaymentListQuery,
  RefundListQuery,
} from './payments.types';
import { FedaPayApiError, FedaPayProvider, fedapayProvider } from './providers/fedapay.provider';

const paymentInclude = {
  order: {
    select: {
      id: true,
      reference: true,
      userId: true,
      total: true,
      status: true,
      paymentStatus: true,
      user: {
        select: { firstName: true, lastName: true, email: true, phone: true },
      },
    },
  },
  refunds: {
    orderBy: { createdAt: 'desc' as const },
  },
} satisfies Prisma.PaymentInclude;

type PaymentWithOrder = Prisma.PaymentGetPayload<{ include: typeof paymentInclude }>;

function paymentMetadata(payment: { metadata: Prisma.JsonValue | null }): Record<string, unknown> {
  return payment.metadata &&
    typeof payment.metadata === 'object' &&
    !Array.isArray(payment.metadata)
    ? (payment.metadata as Record<string, unknown>)
    : {};
}

function providerCurrencyId(transaction: FedaPayTransaction): string | null {
  const id = transaction.currency?.id ?? transaction.currency_id;
  return id === undefined ? null : String(id);
}

export function verifyProviderTransaction(
  payment: {
    id: string;
    reference: string;
    orderId: string;
    amount: Prisma.Decimal;
    providerRef: string | null;
    metadata: Prisma.JsonValue | null;
  },
  transaction: FedaPayTransaction
): string | null {
  if (String(transaction.id) !== payment.providerRef) {
    throw new AppError(
      'Référence de transaction FedaPay incohérente',
      409,
      'PAYMENT_REFERENCE_MISMATCH'
    );
  }
  if (
    !Number.isSafeInteger(Number(transaction.amount)) ||
    Number(transaction.amount) !== payment.amount.toNumber()
  ) {
    throw new AppError(
      'Le montant confirmé par FedaPay ne correspond pas à la commande',
      409,
      'PAYMENT_AMOUNT_MISMATCH'
    );
  }

  const currencyIso = transaction.currency?.iso?.toUpperCase();
  const currentCurrencyId = providerCurrencyId(transaction);
  const expectedCurrencyId = paymentMetadata(payment).providerCurrencyId;
  const currencyMatches = currencyIso
    ? currencyIso === 'XOF'
    : Boolean(expectedCurrencyId && currentCurrencyId === expectedCurrencyId);
  if (!currencyMatches) {
    throw new AppError(
      'La devise confirmée par FedaPay ne correspond pas à XOF',
      409,
      'PAYMENT_CURRENCY_MISMATCH'
    );
  }

  const metadata = transaction.custom_metadata ?? {};
  const expectedOrderReference = paymentMetadata(payment).dunamisOrderReference;
  if (
    metadata.dunamis_payment_reference !== payment.reference ||
    metadata.dunamis_order_reference !== expectedOrderReference
  ) {
    throw new AppError(
      'Référence de commande FedaPay incohérente',
      409,
      'PAYMENT_REFERENCE_MISMATCH'
    );
  }
  return currentCurrencyId;
}

function callbackUrl(paymentReference: string, config: Env): string {
  const configuredUrl =
    config.FEDAPAY_CALLBACK_URL ??
    (config.FRONTEND_URL
      ? `${config.FRONTEND_URL.replace(/\/$/, '')}/account/payments/return`
      : undefined);
  if (!configuredUrl) {
    throw new AppError(
      'L’URL de retour FedaPay n’est pas configurée',
      503,
      'PAYMENT_CALLBACK_URL_MISSING'
    );
  }
  const url = new URL(configuredUrl);
  if (config.NODE_ENV === 'production' && url.protocol !== 'https:') {
    throw new AppError(
      'L’URL de retour FedaPay doit utiliser HTTPS en production',
      503,
      'PAYMENT_CALLBACK_URL_INSECURE'
    );
  }
  url.searchParams.set('paymentReference', paymentReference);
  return url.toString();
}

function toPaymentView(payment: PaymentWithOrder, includeCheckoutUrl = false) {
  const metadata = paymentMetadata(payment);
  return {
    id: payment.id,
    reference: payment.reference,
    orderId: payment.orderId,
    orderReference: payment.order.reference,
    amount: payment.amount.toNumber(),
    currency: payment.currency,
    status: payment.status,
    method: payment.method,
    provider: payment.provider,
    providerRef: payment.providerRef,
    providerReference:
      typeof metadata.providerReference === 'string' ? metadata.providerReference : null,
    ...(includeCheckoutUrl && typeof metadata.checkoutUrl === 'string'
      ? { checkoutUrl: metadata.checkoutUrl }
      : {}),
    paidAt: payment.paidAt,
    failedAt: payment.failedAt,
    failureReason: payment.failureReason,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
    refunds: payment.refunds.map(refund => ({
      id: refund.id,
      reference: refund.reference,
      amount: refund.amount.toNumber(),
      reason: refund.reason,
      status: refund.status,
      providerRef: refund.providerRef,
      createdAt: refund.createdAt,
      processedAt: refund.processedAt,
    })),
  };
}

export class PaymentsService {
  constructor(
    private readonly db: PrismaClient = prisma,
    private readonly provider: FedaPayProvider = fedapayProvider,
    private readonly config: Env = env
  ) {}

  async createCheckout(userId: string, orderId: string, idempotencyKey: string) {
    this.provider.assertConfigured();
    const prepared = await this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${orderId} FOR UPDATE`;
      const order = await tx.order.findFirst({
        where: { id: orderId, userId },
        include: {
          user: { select: { firstName: true, lastName: true, email: true, phone: true } },
        },
      });
      if (!order) throw new AppError('Commande non trouvée', 404, 'ORDER_NOT_FOUND');
      if (order.status === OrderStatus.CANCELLED) {
        throw new AppError('Une commande annulée ne peut pas être payée', 409, 'ORDER_CANCELLED');
      }
      if (order.paymentStatus === PaymentStatus.PAID) {
        throw new AppError('Cette commande est déjà payée', 409, 'ORDER_ALREADY_PAID');
      }
      if (!Number.isSafeInteger(order.total.toNumber()) || order.total.lte(0)) {
        throw new AppError(
          'Le montant de la commande est invalide pour un paiement XOF',
          409,
          'INVALID_ORDER_AMOUNT'
        );
      }

      const byIdempotencyKey = await tx.payment.findUnique({
        where: { idempotencyKey },
        include: paymentInclude,
      });
      if (byIdempotencyKey) {
        if (byIdempotencyKey.orderId !== order.id || byIdempotencyKey.order.userId !== userId) {
          throw new AppError('Clé d’idempotence déjà utilisée', 409, 'IDEMPOTENCY_KEY_CONFLICT');
        }
        return { order, payment: byIdempotencyKey };
      }

      const activePayment = await tx.payment.findFirst({
        where: {
          orderId,
          status: { in: [PaymentStatus.PENDING, PaymentStatus.AUTHORIZED] },
        },
        include: paymentInclude,
        orderBy: { createdAt: 'desc' },
      });
      if (activePayment) {
        if (activePayment.provider !== PaymentProvider.FEDAPAY) {
          throw new AppError(
            'Un autre paiement est déjà en cours pour cette commande',
            409,
            'PAYMENT_IN_PROGRESS'
          );
        }
        return { order, payment: activePayment };
      }

      const payment = await tx.payment.create({
        data: {
          reference: `PAY-${randomUUID()}`,
          orderId,
          provider: PaymentProvider.FEDAPAY,
          amount: order.total,
          currency: 'XOF',
          status: PaymentStatus.PENDING,
          method: PaymentMethod.ONLINE,
          idempotencyKey,
          metadata: {
            dunamisOrderReference: order.reference,
            providerCreateAttempted: false,
          },
        },
        include: paymentInclude,
      });
      return { order, payment };
    });

    if (prepared.payment.status !== PaymentStatus.PENDING) {
      throw new AppError('Le paiement n’est plus en attente', 409, 'PAYMENT_NOT_PENDING');
    }

    let payment = prepared.payment;
    if (!payment.providerRef) {
      const returnUrl = callbackUrl(payment.reference, this.config);
      const claimed = await this.claimProviderCreation(payment.id);
      if (!claimed) {
        const current = await this.db.payment.findUnique({
          where: { id: payment.id },
          include: paymentInclude,
        });
        if (!current) throw new AppError('Paiement non trouvé', 404, 'PAYMENT_NOT_FOUND');
        payment = current;
        if (!payment.providerRef) {
          throw new AppError(
            'La création FedaPay a une issue incertaine; un rapprochement est requis avant toute nouvelle tentative',
            409,
            'PAYMENT_PROVIDER_RECONCILIATION_REQUIRED'
          );
        }
      } else {
        let transaction: FedaPayTransaction;
        try {
          transaction = await this.provider.createTransaction({
            amount: payment.amount.toNumber(),
            callbackUrl: returnUrl,
            customer: {
              firstname: prepared.order.user.firstName,
              lastname: prepared.order.user.lastName,
              email: prepared.order.user.email,
              ...(prepared.order.user.phone
                ? { phone_number: this.toFedaPayPhone(prepared.order.user.phone) }
                : {}),
            },
            paymentReference: payment.reference,
            orderReference: prepared.order.reference,
          });
        } catch (error) {
          if (
            error instanceof FedaPayApiError &&
            error.statusCode >= 400 &&
            error.statusCode < 500
          ) {
            await this.failPayment(payment.id, `FEDAPAY_HTTP_${error.statusCode}`);
          }
          throw error;
        }

        const currencyId = providerCurrencyId(transaction);
        payment = await this.db.payment.update({
          where: { id: payment.id },
          data: {
            providerRef: String(transaction.id),
            metadata: {
              ...paymentMetadata(payment),
              providerCreateAttempted: true,
              providerCurrencyId: currencyId,
              providerReference: transaction.reference ?? null,
            },
          },
          include: paymentInclude,
        });
      }
    }

    const transaction = await this.provider.retrieveTransaction(payment.providerRef!);
    const currencyId = verifyProviderTransaction(payment, transaction);
    await this.updateProviderMetadata(payment.id, { providerCurrencyId: currencyId });

    const mappedStatus = mapFedaPayStatus(transaction.status);
    if (mappedStatus !== PaymentStatus.PENDING) {
      await this.applyProviderStatus(payment.id, transaction);
      const refreshed = await this.db.payment.findUnique({
        where: { id: payment.id },
        include: paymentInclude,
      });
      if (!refreshed) throw new AppError('Paiement non trouvé', 404, 'PAYMENT_NOT_FOUND');
      return { payment: toPaymentView(refreshed), checkoutUrl: null };
    }

    const metadata = paymentMetadata(payment);
    let checkoutUrl = typeof metadata.checkoutUrl === 'string' ? metadata.checkoutUrl : null;
    if (!checkoutUrl) {
      checkoutUrl = await this.provider.createPaymentToken(payment.providerRef!);
      await this.updateProviderMetadata(payment.id, { checkoutUrl });
    }
    return { payment: toPaymentView(payment, true), checkoutUrl };
  }

  async getClientPaymentStatus(userId: string, reference: string) {
    let payment = await this.db.payment.findFirst({
      where: { reference, order: { userId } },
      include: paymentInclude,
    });
    if (!payment) throw new AppError('Paiement non trouvé', 404, 'PAYMENT_NOT_FOUND');

    if (payment.status === PaymentStatus.PENDING && payment.providerRef) {
      const transaction = await this.provider.retrieveTransaction(payment.providerRef);
      verifyProviderTransaction(payment, transaction);
      await this.applyProviderStatus(payment.id, transaction);
      payment = await this.db.payment.findUnique({
        where: { id: payment.id },
        include: paymentInclude,
      });
      if (!payment) throw new AppError('Paiement non trouvé', 404, 'PAYMENT_NOT_FOUND');
    }

    return toPaymentView(payment);
  }

  async handleWebhook(rawBody: Buffer, signature: string | undefined) {
    if (!this.provider.verifyWebhookSignature(rawBody, signature)) {
      throw new AppError('Signature FedaPay invalide', 400, 'INVALID_WEBHOOK_SIGNATURE');
    }

    let event: FedaPayEvent;
    try {
      event = JSON.parse(rawBody.toString('utf8')) as FedaPayEvent;
    } catch {
      throw new AppError('Corps de webhook FedaPay invalide', 400, 'INVALID_WEBHOOK_PAYLOAD');
    }
    const objectId = event?.object?.id;
    if (
      !event ||
      typeof event.name !== 'string' ||
      (typeof objectId !== 'string' && typeof objectId !== 'number')
    ) {
      throw new AppError('Événement FedaPay incomplet', 400, 'INVALID_WEBHOOK_PAYLOAD');
    }

    const deliveryFingerprint = createHash('sha256').update(rawBody).digest('hex');
    const eventId = getProviderEventId(event.name, deliveryFingerprint);
    const existing = await this.db.paymentWebhookEvent.findUnique({
      where: { providerEventId: eventId },
      select: { id: true },
    });
    if (existing) return { received: true, duplicate: true };

    const payment = await this.db.payment.findFirst({
      where: { provider: PaymentProvider.FEDAPAY, providerRef: String(objectId) },
      include: paymentInclude,
    });
    if (!payment) return { received: true, ignored: true };

    const transaction = await this.provider.retrieveTransaction(String(objectId));
    verifyProviderTransaction(payment, transaction);

    try {
      await this.db.$transaction(async tx => {
        await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${payment.orderId} FOR UPDATE`;
        await tx.$queryRaw`SELECT "id" FROM "payments" WHERE "id" = ${payment.id} FOR UPDATE`;
        const duplicate = await tx.paymentWebhookEvent.findUnique({
          where: { providerEventId: eventId },
          select: { id: true },
        });
        if (duplicate) return;

        await tx.paymentWebhookEvent.create({
          data: {
            paymentId: payment.id,
            providerEventId: eventId,
            eventType: event.name,
            payload: {
              name: event.name,
              objectId: String(objectId),
              status: transaction.status,
              amount: Number(transaction.amount),
              currency: transaction.currency?.iso ?? null,
              currencyId: providerCurrencyId(transaction),
            },
            processed: true,
            processedAt: new Date(),
          },
        });
        await this.applyProviderStatusInTransaction(tx, payment.id, transaction);
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return { received: true, duplicate: true };
      }
      throw error;
    }

    return { received: true, duplicate: false };
  }

  async listAdminPayments(query: PaymentListQuery) {
    const where: Prisma.PaymentWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { reference: { contains: query.search, mode: 'insensitive' } },
              { providerRef: { contains: query.search, mode: 'insensitive' } },
              { order: { reference: { contains: query.search, mode: 'insensitive' } } },
              { order: { user: { email: { contains: query.search, mode: 'insensitive' } } } },
            ],
          }
        : {}),
    };
    const [payments, total] = await Promise.all([
      this.db.payment.findMany({
        where,
        include: paymentInclude,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.payment.count({ where }),
    ]);

    return {
      data: payments.map(payment => toPaymentView(payment)),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getAdminPayment(paymentId: string) {
    const payment = await this.db.payment.findUnique({
      where: { id: paymentId },
      include: {
        ...paymentInclude,
        webhookEvents: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!payment) throw new AppError('Paiement non trouvé', 404, 'PAYMENT_NOT_FOUND');
    return {
      ...toPaymentView(payment),
      events: payment.webhookEvents.map(event => ({
        id: event.id,
        eventType: event.eventType,
        providerEventId: event.providerEventId,
        payload: event.payload,
        processed: event.processed,
        createdAt: event.createdAt,
      })),
    };
  }

  async listAdminRefunds(query: RefundListQuery) {
    const where: Prisma.RefundWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { reference: { contains: query.search, mode: 'insensitive' } },
              { providerRef: { contains: query.search, mode: 'insensitive' } },
              { payment: { reference: { contains: query.search, mode: 'insensitive' } } },
              {
                payment: { order: { reference: { contains: query.search, mode: 'insensitive' } } },
              },
            ],
          }
        : {}),
    };
    const [refunds, total] = await Promise.all([
      this.db.refund.findMany({
        where,
        include: {
          payment: {
            select: { id: true, reference: true, amount: true, currency: true, status: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.db.refund.count({ where }),
    ]);
    return {
      data: refunds.map(refund => ({
        id: refund.id,
        reference: refund.reference,
        paymentId: refund.paymentId,
        paymentReference: refund.payment.reference,
        amount: refund.amount.toNumber(),
        reason: refund.reason,
        status: refund.status,
        providerRef: refund.providerRef,
        createdAt: refund.createdAt,
        processedAt: refund.processedAt,
      })),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async createRefundRequest(
    paymentId: string,
    amount: number,
    reason: string,
    idempotencyKey: string
  ) {
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "payments" WHERE "id" = ${paymentId} FOR UPDATE`;
      const payment = await tx.payment.findUnique({ where: { id: paymentId } });
      if (!payment) throw new AppError('Paiement non trouvé', 404, 'PAYMENT_NOT_FOUND');
      const previousRequest = await tx.refund.findUnique({
        where: { idempotencyKey },
      });
      if (previousRequest) {
        if (
          previousRequest.paymentId !== paymentId ||
          previousRequest.amount.toNumber() !== amount ||
          previousRequest.reason !== reason
        ) {
          throw new AppError('Clé d’idempotence déjà utilisée', 409, 'IDEMPOTENCY_KEY_CONFLICT');
        }
        return {
          id: previousRequest.id,
          reference: previousRequest.reference,
          paymentId: previousRequest.paymentId,
          amount: previousRequest.amount.toNumber(),
          reason: previousRequest.reason,
          status: previousRequest.status,
          providerRef: previousRequest.providerRef,
          createdAt: previousRequest.createdAt,
        };
      }
      if (payment.status !== PaymentStatus.PAID) {
        throw new AppError(
          'Seul un paiement confirmé peut faire l’objet d’une demande de remboursement',
          409,
          'PAYMENT_NOT_REFUNDABLE'
        );
      }

      const refunds = await tx.refund.aggregate({
        where: {
          paymentId,
          status: { in: [RefundStatus.PENDING, RefundStatus.PROCESSING] },
        },
        _sum: { amount: true },
      });
      const alreadyRequested = refunds._sum.amount?.toNumber() ?? 0;
      const confirmedRefunds = await tx.refund.aggregate({
        where: { paymentId, status: RefundStatus.COMPLETED },
        _sum: { amount: true },
      });
      const alreadyRefunded = Math.max(
        payment.refundedAmount.toNumber(),
        confirmedRefunds._sum.amount?.toNumber() ?? 0
      );
      const refundableAmount = payment.amount.toNumber() - alreadyRefunded - alreadyRequested;
      if (amount > refundableAmount) {
        throw new AppError(
          'Le montant demandé dépasse le solde remboursable',
          409,
          'REFUND_AMOUNT_EXCEEDED'
        );
      }

      const refund = await tx.refund.create({
        data: {
          reference: `RFD-${randomUUID()}`,
          idempotencyKey,
          paymentId,
          orderId: payment.orderId,
          amount: new Prisma.Decimal(amount),
          reason,
          status: RefundStatus.PENDING,
        },
      });
      return {
        id: refund.id,
        reference: refund.reference,
        paymentId: refund.paymentId,
        amount: refund.amount.toNumber(),
        reason: refund.reason,
        status: refund.status,
        providerRef: refund.providerRef,
        createdAt: refund.createdAt,
      };
    });
  }

  private async applyProviderStatus(paymentId: string, transaction: FedaPayTransaction) {
    await this.db.$transaction(async tx => {
      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
        select: { orderId: true },
      });
      if (!payment) throw new AppError('Paiement non trouvé', 404, 'PAYMENT_NOT_FOUND');
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${payment.orderId} FOR UPDATE`;
      await tx.$queryRaw`SELECT "id" FROM "payments" WHERE "id" = ${paymentId} FOR UPDATE`;
      await this.applyProviderStatusInTransaction(tx, paymentId, transaction);
    });
  }

  private async applyProviderStatusInTransaction(
    tx: Prisma.TransactionClient,
    paymentId: string,
    transaction: FedaPayTransaction
  ) {
    const payment = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw new AppError('Paiement non trouvé', 404, 'PAYMENT_NOT_FOUND');
    verifyProviderTransaction(payment, transaction);

    const status = mapFedaPayStatus(transaction.status);
    if (
      !status ||
      payment.status === PaymentStatus.REFUNDED ||
      payment.status === PaymentStatus.PARTIALLY_REFUNDED
    ) {
      return;
    }
    if (payment.status === PaymentStatus.PAID && status !== 'PAID') return;

    if (status === 'PAID') {
      await markOrderPaidForPayment(tx, payment.orderId);
      await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: PaymentStatus.PAID,
          method: this.getPaymentMethod(transaction.mode),
          paidAt: payment.paidAt ?? new Date(),
          failedAt: null,
          failureReason: null,
        },
      });
      return;
    }

    const paymentStatus =
      status === 'FAILED'
        ? PaymentStatus.FAILED
        : status === 'CANCELLED'
          ? PaymentStatus.CANCELLED
          : PaymentStatus.PENDING;
    await tx.payment.update({
      where: { id: paymentId },
      data: {
        status: paymentStatus,
        ...(status === 'FAILED'
          ? { failedAt: new Date(), failureReason: 'FedaPay transaction declined' }
          : {}),
      },
    });
    await tx.order.updateMany({
      where: { id: payment.orderId, paymentStatus: { not: PaymentStatus.PAID } },
      data: { paymentStatus },
    });
  }

  private async failPayment(paymentId: string, reason: string) {
    const payment = await this.db.payment.findUnique({
      where: { id: paymentId },
      select: { orderId: true },
    });
    if (!payment) return;
    await this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "orders" WHERE "id" = ${payment.orderId} FOR UPDATE`;
      await tx.payment.updateMany({
        where: { id: paymentId, status: PaymentStatus.PENDING },
        data: { status: PaymentStatus.FAILED, failedAt: new Date(), failureReason: reason },
      });
      await tx.order.updateMany({
        where: {
          payments: { some: { id: paymentId, status: PaymentStatus.FAILED } },
          paymentStatus: { not: PaymentStatus.PAID },
        },
        data: { paymentStatus: PaymentStatus.FAILED },
      });
    });
  }

  private async updateProviderMetadata(paymentId: string, additions: Record<string, unknown>) {
    const updated = await this.db.$executeRaw`
      UPDATE "payments"
      SET "metadata" = COALESCE("metadata", '{}'::jsonb) || ${JSON.stringify(additions)}::jsonb,
          "updatedAt" = NOW()
      WHERE "id" = ${paymentId}
    `;
    if (updated !== 1) throw new AppError('Paiement non trouvé', 404, 'PAYMENT_NOT_FOUND');
  }

  private async claimProviderCreation(paymentId: string): Promise<boolean> {
    const rows = await this.db.$queryRaw<Array<{ id: string }>>`
      UPDATE "payments"
      SET "metadata" = jsonb_set(
            COALESCE("metadata", '{}'::jsonb),
            '{providerCreateAttempted}',
            'true'::jsonb,
            true
          ),
          "updatedAt" = NOW()
      WHERE "id" = ${paymentId}
        AND "status" = 'PENDING'
        AND "providerRef" IS NULL
        AND COALESCE("metadata"->>'providerCreateAttempted', 'false') <> 'true'
      RETURNING "id"
    `;
    return rows.length === 1;
  }

  private toFedaPayPhone(phone: string) {
    let digits = phone.replace(/\D/g, '');
    if (digits.startsWith('228')) digits = digits.slice(3);
    const number = Number(digits);
    if (!Number.isSafeInteger(number) || number <= 0) return undefined;
    return { number, country: 'TG' };
  }

  private getPaymentMethod(mode?: string): PaymentMethod {
    const normalized = mode?.toLowerCase() ?? '';
    if (
      normalized === 'card' ||
      normalized.startsWith('card_') ||
      ['visa', 'mastercard'].includes(normalized)
    ) {
      return PaymentMethod.CARD;
    }
    if (
      ['mtn_open', 'moov', 'moov_tg', 'togocel', 'mtn_ci', 'free_sn', 'airtel_ne'].includes(
        normalized
      )
    ) {
      return PaymentMethod.MOBILE_MONEY;
    }
    return PaymentMethod.ONLINE;
  }
}

export const paymentsService = new PaymentsService();
