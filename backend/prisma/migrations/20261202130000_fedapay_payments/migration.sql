ALTER TYPE "PaymentProvider" ADD VALUE 'FEDAPAY';
ALTER TYPE "PaymentMethod" ADD VALUE 'ONLINE';

ALTER TABLE "payment_webhook_events"
ADD COLUMN "providerEventId" TEXT;

CREATE UNIQUE INDEX "payment_webhook_events_providerEventId_key"
ON "payment_webhook_events"("providerEventId");

ALTER TABLE "refunds"
ADD COLUMN "reference" TEXT;

CREATE UNIQUE INDEX "refunds_reference_key"
ON "refunds"("reference");

ALTER TABLE "refunds"
ADD COLUMN "idempotencyKey" TEXT;

CREATE UNIQUE INDEX "refunds_idempotencyKey_key"
ON "refunds"("idempotencyKey");
