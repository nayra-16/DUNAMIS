import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import { authenticate } from '../../middlewares/auth';
import { requirePermission } from '../../middlewares/rbac';
import { validate } from '../../middlewares/validation';
import {
  createPaymentController,
  createRefundRequestController,
  getAdminPaymentController,
  getClientPaymentStatusController,
  listAdminPaymentsController,
  listAdminRefundsController,
  paymentWebhookController,
} from './payments.controller';
import {
  adminPaymentParamsSchema,
  createPaymentSchema,
  createRefundSchema,
  paymentListQuerySchema,
  paymentReferenceParamsSchema,
  refundListQuerySchema,
} from './payments.validators';

const router = Router();

type AsyncController<T extends Request = Request> = (
  req: T,
  res: Response,
  next: NextFunction
) => Promise<void>;

function asRequestHandler<T extends Request>(controller: AsyncController<T>): RequestHandler {
  return (req, res, next) => {
    void controller(req as T, res, next).catch(next);
  };
}

export const paymentWebhookRequestHandler = asRequestHandler(paymentWebhookController);

router.post(
  '/',
  asRequestHandler(authenticate),
  asRequestHandler(validate(createPaymentSchema)),
  asRequestHandler(createPaymentController)
);

router.get(
  '/admin',
  asRequestHandler(authenticate),
  requirePermission('payments.list'),
  asRequestHandler(validate(paymentListQuerySchema)),
  asRequestHandler(listAdminPaymentsController)
);
router.get(
  '/admin/refunds',
  asRequestHandler(authenticate),
  requirePermission('payments.list'),
  asRequestHandler(validate(refundListQuerySchema)),
  asRequestHandler(listAdminRefundsController)
);
router.post(
  '/admin/:paymentId/refunds',
  asRequestHandler(authenticate),
  requirePermission('payments.refunds.create'),
  asRequestHandler(validate(createRefundSchema)),
  asRequestHandler(createRefundRequestController)
);
router.get(
  '/admin/:paymentId',
  asRequestHandler(authenticate),
  requirePermission('payments.view'),
  asRequestHandler(validate(adminPaymentParamsSchema)),
  asRequestHandler(getAdminPaymentController)
);

router.get(
  '/:reference/status',
  asRequestHandler(authenticate),
  asRequestHandler(validate(paymentReferenceParamsSchema)),
  asRequestHandler(getClientPaymentStatusController)
);

export { router as paymentRoutes };
