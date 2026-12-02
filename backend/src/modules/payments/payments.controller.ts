import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middlewares/error-handler';
import { AuthenticatedRequest } from '../../types/auth';
import { paymentsService } from './payments.service';
import {
  CreatePaymentRequest,
  CreateRefundRequest,
  PaymentListQueryInput,
  RefundListQueryInput,
  paymentListQuerySchema,
  refundListQuerySchema,
} from './payments.validators';

export async function createPaymentController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const idempotencyKey = req.get('X-Idempotency-Key');
    if (!idempotencyKey || !/^[\w.:-]{16,128}$/.test(idempotencyKey)) {
      throw new AppError(
        'Une clé X-Idempotency-Key valide est requise',
        400,
        'IDEMPOTENCY_KEY_REQUIRED'
      );
    }

    const input = req.body as CreatePaymentRequest;
    const result = await paymentsService.createCheckout(
      req.user!.id,
      input.orderId,
      idempotencyKey
    );
    res.status(result.checkoutUrl ? 201 : 200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getClientPaymentStatusController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const payment = await paymentsService.getClientPaymentStatus(
      req.user!.id,
      req.params.reference
    );
    res.json({ success: true, data: payment });
  } catch (error) {
    next(error);
  }
}

export async function listAdminPaymentsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query: PaymentListQueryInput = paymentListQuerySchema.parse({ query: req.query }).query;
    const result = await paymentsService.listAdminPayments(query);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function getAdminPaymentController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const payment = await paymentsService.getAdminPayment(req.params.paymentId);
    res.json({ success: true, data: payment });
  } catch (error) {
    next(error);
  }
}

export async function listAdminRefundsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query: RefundListQueryInput = refundListQuerySchema.parse({ query: req.query }).query;
    const result = await paymentsService.listAdminRefunds(query);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function createRefundRequestController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const input = req.body as CreateRefundRequest;
    const idempotencyKey = req.get('X-Idempotency-Key');
    if (!idempotencyKey || !/^[\w.:-]{16,128}$/.test(idempotencyKey)) {
      throw new AppError(
        'Une clé X-Idempotency-Key valide est requise',
        400,
        'IDEMPOTENCY_KEY_REQUIRED'
      );
    }
    const refund = await paymentsService.createRefundRequest(
      req.params.paymentId,
      input.amount,
      input.reason,
      idempotencyKey
    );
    res.status(201).json({
      success: true,
      data: refund,
      message: 'Demande enregistrée. Le remboursement doit être exécuté et confirmé dans FedaPay.',
    });
  } catch (error) {
    next(error);
  }
}

export async function paymentWebhookController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!Buffer.isBuffer(req.body)) {
      throw new AppError('Corps brut du webhook indisponible', 400, 'RAW_WEBHOOK_BODY_REQUIRED');
    }
    const result = await paymentsService.handleWebhook(req.body, req.get('X-FEDAPAY-SIGNATURE'));
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}
