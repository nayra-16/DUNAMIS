ALTER TABLE "cart_items"
ADD COLUMN "reservedQuantity" INTEGER NOT NULL DEFAULT 0;

UPDATE "cart_items" AS item
SET "reservedQuantity" = item."quantity"
FROM "carts" AS cart
WHERE item."cartId" = cart."id"
  AND cart."userId" IS NOT NULL;

ALTER TABLE "orders"
ADD COLUMN "idempotencyKey" TEXT;

CREATE UNIQUE INDEX "orders_userId_idempotencyKey_key"
ON "orders"("userId", "idempotencyKey");
