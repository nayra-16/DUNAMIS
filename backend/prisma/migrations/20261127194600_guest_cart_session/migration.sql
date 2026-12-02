ALTER TABLE "carts" ALTER COLUMN "userId" DROP NOT NULL;

ALTER TABLE "carts" ADD COLUMN "sessionId" TEXT;

CREATE UNIQUE INDEX "carts_sessionId_key" ON "carts"("sessionId");
