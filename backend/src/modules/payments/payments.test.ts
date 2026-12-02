import {
  OrderStatus,
  PaymentMethod,
  PaymentProvider,
  PaymentStatus,
  Prisma,
  PrismaClient,
  RefundStatus,
} from '@prisma/client';
import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import env from '../../config/env';
import { AppError } from '../../middlewares/error-handler';
import { getProviderEventId, mapFedaPayStatus } from './payments.events';
import { PaymentsService, verifyProviderTransaction } from './payments.service';
import { FedaPayTransaction } from './payments.types';
import { FedaPayApiError, FedaPayProvider } from './providers/fedapay.provider';

const now = new Date('2026-12-02T12:00:00.000Z');
const secret = 'fedapay-test-webhook-secret';

function providerConfig() {
  return {
    ...env,
    FEDAPAY_SECRET_KEY: 'fedapay-test-secret',
    FEDAPAY_WEBHOOK_SECRET: secret,
    FEDAPAY_ENVIRONMENT: 'sandbox' as const,
  };
}

function paymentFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: 'payment-1',
    reference: 'PAY-1',
    orderId: 'order-1',
    provider: PaymentProvider.FEDAPAY,
    providerRef: 'transaction-1',
    amount: new Prisma.Decimal(1000),
    currency: 'XOF',
    status: PaymentStatus.PENDING,
    method: PaymentMethod.ONLINE,
    phoneNumber: null,
    cardLast4: null,
    cardBrand: null,
    metadata: {
      dunamisOrderReference: 'CMD-1',
      providerCurrencyId: '7',
      checkoutUrl: 'https://checkout.fedapay.com/pay/test',
    },
    paidAt: null,
    failedAt: null,
    failureReason: null,
    refundedAt: null,
    refundedAmount: new Prisma.Decimal(0),
    idempotencyKey: 'payment-key-00000001',
    createdAt: now,
    updatedAt: now,
    order: {
      id: 'order-1',
      reference: 'CMD-1',
      userId: 'user-1',
      total: new Prisma.Decimal(1000),
      status: OrderStatus.CONFIRMED,
      paymentStatus: PaymentStatus.PENDING,
      user: {
        firstName: 'Ada',
        lastName: 'Doe',
        email: 'ada@example.test',
        phone: '+22890123456',
      },
    },
    refunds: [],
    ...overrides,
  };
}

function providerTransaction(
  status = 'pending',
  overrides: Partial<FedaPayTransaction> = {}
): FedaPayTransaction {
  return {
    id: 'transaction-1',
    reference: 'FP-1',
    status,
    amount: 1000,
    currency: { iso: 'XOF', id: '7' },
    custom_metadata: {
      dunamis_payment_reference: 'PAY-1',
      dunamis_order_reference: 'CMD-1',
    },
    ...overrides,
  };
}

function serviceDb(tx: Record<string, unknown> = {}) {
  const db = {
    $transaction: vi.fn(async (callback: (transaction: Record<string, unknown>) => unknown) =>
      callback(tx)
    ),
    $queryRaw: vi.fn(async () => [{ id: 'payment-1' }]),
    $executeRaw: vi.fn(async () => 1),
    payment: {
      findUnique: vi.fn(async () => null),
      findFirst: vi.fn(async () => null),
      create: vi.fn(async () => paymentFixture()),
      update: vi.fn(async () => paymentFixture()),
      updateMany: vi.fn(async () => ({ count: 1 })),
      count: vi.fn(async () => 0),
      findMany: vi.fn(async () => []),
    },
    paymentWebhookEvent: {
      findUnique: vi.fn(async () => null),
      create: vi.fn(async () => ({ id: 'event-1' })),
    },
    refund: {
      aggregate: vi.fn(async () => ({ _sum: { amount: null } })),
      findUnique: vi.fn(async () => null),
      create: vi.fn(async (args: { data: Record<string, unknown> }) => ({
        id: 'refund-1',
        ...args.data,
        amount: new Prisma.Decimal(args.data.amount as number),
        createdAt: now,
        processedAt: null,
      })),
      findMany: vi.fn(async () => []),
      count: vi.fn(async () => 0),
    },
  };
  return db;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('FedaPay provider', () => {
  it('creates an XOF transaction using the sandbox API contract', async () => {
    const fetchMock = vi.fn(
      async (_url: string, _init?: RequestInit) =>
        new Response(
          JSON.stringify({
            id: 'transaction-1',
            amount: 1000,
            status: 'pending',
            currency: { iso: 'XOF', id: '7' },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        )
    );
    vi.stubGlobal('fetch', fetchMock);
    const provider = new FedaPayProvider(providerConfig());

    const transaction = await provider.createTransaction({
      amount: 1000,
      callbackUrl: 'https://shop.example.test/account/payments/return?paymentReference=PAY-1',
      customer: { firstname: 'Ada', lastname: 'Doe', email: 'ada@example.test' },
      paymentReference: 'PAY-1',
      orderReference: 'CMD-1',
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][0]).toBe('https://sandbox-api.fedapay.com/v1/transactions');
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    expect(request.headers).toMatchObject({ Authorization: 'Bearer fedapay-test-secret' });
    expect(JSON.parse(String(request.body))).toMatchObject({
      amount: 1000,
      currency: { iso: 'XOF' },
      custom_metadata: {
        dunamis_payment_reference: 'PAY-1',
        dunamis_order_reference: 'CMD-1',
      },
    });
    expect(transaction.id).toBe('transaction-1');
  });

  it('surfaces provider creation errors without a success-shaped response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ code: 'invalid_request' }), { status: 422 }))
    );
    const provider = new FedaPayProvider(providerConfig());

    await expect(
      provider.createTransaction({
        amount: 1000,
        callbackUrl: 'https://shop.example.test/return',
        customer: { firstname: 'Ada', lastname: 'Doe', email: 'ada@example.test' },
        paymentReference: 'PAY-1',
        orderReference: 'CMD-1',
      })
    ).rejects.toMatchObject<FedaPayApiError>({ statusCode: 422 });
  });

  it('verifies the raw body signature and rejects invalid or stale signatures', () => {
    const provider = new FedaPayProvider(providerConfig());
    const body = Buffer.from('{"name":"transaction.approved","object":{"id":"transaction-1"}}');
    const timestamp = Math.floor(Date.now() / 1000);
    const digest = createHmac('sha256', secret)
      .update(`${timestamp}.${body.toString('utf8')}`)
      .digest('hex');
    const signature = `t=${timestamp},s=${digest}`;

    expect(provider.verifyWebhookSignature(body, signature)).toBe(true);
    expect(provider.verifyWebhookSignature(body, `t=${timestamp},s=${'0'.repeat(64)}`)).toBe(false);
    expect(provider.verifyWebhookSignature(body, `t=${timestamp - 301},s=${digest}`)).toBe(false);
  });
});

describe('payment safeguards', () => {
  it('uses a delivery fingerprint for webhook deduplication rather than transaction identity', () => {
    expect(getProviderEventId('transaction.updated', 'delivery-1')).not.toBe(
      getProviderEventId('transaction.updated', 'delivery-2')
    );
  });

  it('maps pending, approved, and declined transactions without trusting browser state', () => {
    expect(mapFedaPayStatus('pending')).toBe('PENDING');
    expect(mapFedaPayStatus('approved')).toBe('PAID');
    expect(mapFedaPayStatus('declined')).toBe('FAILED');
    expect(mapFedaPayStatus('unrecognized')).toBeNull();
  });

  it.each([
    ['amount', { amount: 1200 }, 'PAYMENT_AMOUNT_MISMATCH'],
    ['currency', { currency: { iso: 'USD' } }, 'PAYMENT_CURRENCY_MISMATCH'],
    [
      'internal reference',
      { custom_metadata: { dunamis_payment_reference: 'OTHER', dunamis_order_reference: 'CMD-1' } },
      'PAYMENT_REFERENCE_MISMATCH',
    ],
  ])('rejects a provider %s mismatch', (_label, override, code) => {
    expect(() =>
      verifyProviderTransaction(paymentFixture(), providerTransaction('approved', override))
    ).toThrow(expect.objectContaining<AppError>({ code: String(code) }));
  });

  it('rejects a provider currency that cannot be verified against XOF', () => {
    const payment = paymentFixture({
      metadata: { dunamisOrderReference: 'CMD-1' },
    });

    expect(() =>
      verifyProviderTransaction(payment, providerTransaction('approved', { currency: { id: '7' } }))
    ).toThrow(expect.objectContaining<AppError>({ code: 'PAYMENT_CURRENCY_MISMATCH' }));
  });

  it('creates a checkout session with a server-calculated order total', async () => {
    const base = paymentFixture();
    const order = { ...base.order, status: OrderStatus.PENDING };
    const created = paymentFixture({
      providerRef: null,
      order,
      metadata: { dunamisOrderReference: order.reference, providerCreateAttempted: false },
    });
    const tx = {
      $queryRaw: vi.fn(async () => []),
      order: { findFirst: vi.fn(async () => order) },
      payment: {
        findUnique: vi.fn(async () => null),
        findFirst: vi.fn(async () => null),
        create: vi.fn(async () => created),
      },
    };
    const db = serviceDb(tx);
    db.$queryRaw.mockResolvedValueOnce([{ id: 'payment-1' }] as never);
    db.payment.update.mockResolvedValueOnce(
      paymentFixture({
        providerRef: 'transaction-1',
        order,
        metadata: {
          dunamisOrderReference: order.reference,
          providerCreateAttempted: true,
          providerCurrencyId: '7',
        },
      }) as never
    );
    const provider = {
      assertConfigured: vi.fn(),
      createTransaction: vi.fn(
        async (input: { paymentReference: string; orderReference: string }) =>
          providerTransaction('pending', {
            custom_metadata: {
              dunamis_payment_reference: input.paymentReference,
              dunamis_order_reference: input.orderReference,
            },
          })
      ),
      retrieveTransaction: vi.fn(async () => providerTransaction()),
      createPaymentToken: vi.fn(async () => 'https://checkout.fedapay.com/pay/test'),
      verifyWebhookSignature: vi.fn(),
    } as unknown as FedaPayProvider;
    const service = new PaymentsService(db as unknown as PrismaClient, provider, {
      ...env,
      FEDAPAY_CALLBACK_URL: 'https://shop.example.test/account/payments/return',
    });

    const result = await service.createCheckout('user-1', 'order-1', 'payment-key-00000001');

    expect(tx.payment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ amount: order.total, currency: 'XOF' }),
      })
    );
    expect(provider.createTransaction).toHaveBeenCalledOnce();
    expect(result.checkoutUrl).toBe('https://checkout.fedapay.com/pay/test');
  });

  it('creates a checkout session only once and returns the existing provider link on retries', async () => {
    const existing = paymentFixture();
    const order = existing.order;
    const tx = {
      $queryRaw: vi.fn(async () => []),
      order: { findFirst: vi.fn(async () => order) },
      payment: {
        findUnique: vi.fn(async () => null),
        findFirst: vi.fn(async () => existing),
        create: vi.fn(),
      },
    };
    const db = serviceDb(tx) as unknown as PrismaClient;
    const provider = {
      assertConfigured: vi.fn(),
      createTransaction: vi.fn(),
      retrieveTransaction: vi.fn(async () => providerTransaction()),
      createPaymentToken: vi.fn(),
      verifyWebhookSignature: vi.fn(),
    } as unknown as FedaPayProvider;
    const service = new PaymentsService(db, provider);

    const result = await service.createCheckout('user-1', 'order-1', 'payment-key-00000002');

    expect(provider.createTransaction).not.toHaveBeenCalled();
    expect(provider.createPaymentToken).not.toHaveBeenCalled();
    expect(result.checkoutUrl).toBe('https://checkout.fedapay.com/pay/test');
  });

  it('records an approved webhook once and updates payment and order as paid', async () => {
    const payment = paymentFixture();
    const order = { ...payment.order, items: [] };
    const tx = {
      $queryRaw: vi.fn(async () => []),
      paymentWebhookEvent: {
        findUnique: vi.fn(async () => null),
        create: vi.fn(async () => ({ id: 'event-1' })),
      },
      payment: {
        findUnique: vi.fn(async () => payment),
        update: vi.fn(async () => ({ ...payment, status: PaymentStatus.PAID })),
      },
      order: {
        findUnique: vi.fn(async () => order),
        update: vi.fn(async () => ({
          ...order,
          status: OrderStatus.PAID,
          paymentStatus: PaymentStatus.PAID,
        })),
      },
      orderStatusHistory: { create: vi.fn(async () => ({ id: 'history-1' })) },
    };
    const db = serviceDb(tx);
    db.paymentWebhookEvent.findUnique.mockResolvedValueOnce(null);
    db.payment.findFirst.mockResolvedValueOnce(payment);
    const provider = {
      createTransaction: vi.fn(),
      retrieveTransaction: vi.fn(async () => providerTransaction('approved')),
      createPaymentToken: vi.fn(),
      verifyWebhookSignature: vi.fn(() => true),
    } as unknown as FedaPayProvider;
    const service = new PaymentsService(db as unknown as PrismaClient, provider);
    const body = Buffer.from(
      JSON.stringify({
        name: 'transaction.approved',
        object: { id: 'transaction-1' },
      })
    );

    const result = await service.handleWebhook(body, 'valid-signature');

    expect(result).toEqual({ received: true, duplicate: false });
    expect(tx.paymentWebhookEvent.create).toHaveBeenCalledOnce();
    expect(tx.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: PaymentStatus.PAID }),
      })
    );
    expect(tx.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: OrderStatus.PAID,
          paymentStatus: PaymentStatus.PAID,
        }),
      })
    );
  });

  it('records a declined webhook without marking the order paid', async () => {
    const payment = paymentFixture();
    const tx = {
      $queryRaw: vi.fn(async () => []),
      paymentWebhookEvent: {
        findUnique: vi.fn(async () => null),
        create: vi.fn(async () => ({ id: 'event-2' })),
      },
      payment: {
        findUnique: vi.fn(async () => payment),
        update: vi.fn(async () => ({ ...payment, status: PaymentStatus.FAILED })),
      },
      order: {
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
    };
    const db = serviceDb(tx);
    db.paymentWebhookEvent.findUnique.mockResolvedValueOnce(null);
    db.payment.findFirst.mockResolvedValueOnce(payment);
    const provider = {
      retrieveTransaction: vi.fn(async () => providerTransaction('declined')),
      verifyWebhookSignature: vi.fn(() => true),
    } as unknown as FedaPayProvider;
    const service = new PaymentsService(db as unknown as PrismaClient, provider);

    await service.handleWebhook(
      Buffer.from(
        JSON.stringify({ name: 'transaction.declined', object: { id: 'transaction-1' } })
      ),
      'valid-signature'
    );

    expect(tx.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: PaymentStatus.FAILED }),
      })
    );
    expect(tx.order.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { paymentStatus: PaymentStatus.FAILED },
      })
    );
  });

  it('deduplicates webhook retries before changing payment state', async () => {
    const db = serviceDb();
    db.paymentWebhookEvent.findUnique.mockResolvedValueOnce({ id: 'existing-event' } as never);
    const provider = {
      retrieveTransaction: vi.fn(),
      verifyWebhookSignature: vi.fn(() => true),
    } as unknown as FedaPayProvider;
    const service = new PaymentsService(db as unknown as PrismaClient, provider);

    const result = await service.handleWebhook(
      Buffer.from(
        JSON.stringify({ name: 'transaction.approved', object: { id: 'transaction-1' } })
      ),
      'valid-signature'
    );

    expect(result).toEqual({ received: true, duplicate: true });
    expect(provider.retrieveTransaction).not.toHaveBeenCalled();
    expect(db.payment.findFirst).not.toHaveBeenCalled();
  });

  it('rejects invalid webhook signatures before reading payment records', async () => {
    const db = serviceDb();
    const provider = {
      retrieveTransaction: vi.fn(),
      verifyWebhookSignature: vi.fn(() => false),
    } as unknown as FedaPayProvider;
    const service = new PaymentsService(db as unknown as PrismaClient, provider);

    await expect(service.handleWebhook(Buffer.from('{}'), 'invalid')).rejects.toMatchObject({
      code: 'INVALID_WEBHOOK_SIGNATURE',
    });
    expect(db.paymentWebhookEvent.findUnique).not.toHaveBeenCalled();
  });

  it('records refunds as pending requests without invoking an undocumented refund API', async () => {
    const payment = paymentFixture({ status: PaymentStatus.PAID });
    const tx = {
      $queryRaw: vi.fn(async () => []),
      payment: { findUnique: vi.fn(async () => payment) },
      refund: {
        aggregate: vi.fn(async () => ({ _sum: { amount: null } })),
        findUnique: vi.fn(async () => null),
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'refund-1',
          ...data,
          amount: new Prisma.Decimal(data.amount as number),
          createdAt: now,
          processedAt: null,
        })),
      },
    };
    const provider = {
      createTransaction: vi.fn(),
      createPaymentToken: vi.fn(),
      retrieveTransaction: vi.fn(),
    } as unknown as FedaPayProvider;
    const service = new PaymentsService(serviceDb(tx) as unknown as PrismaClient, provider);

    const refund = await service.createRefundRequest('payment-1', 500, 'Client request');

    expect(refund.status).toBe(RefundStatus.PENDING);
    expect(refund.reference).toMatch(/^RFD-/);
    expect(provider).not.toHaveProperty('refund');
  });
});
