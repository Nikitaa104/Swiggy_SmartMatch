-- AlterTable
ALTER TABLE "Cart" ADD COLUMN     "mcpSyncedAt" TIMESTAMP(3),
ADD COLUMN     "swiggyAddressId" TEXT;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "mcpCheckoutState" TEXT,
ADD COLUMN     "mcpLastCheckedAt" TIMESTAMP(3),
ADD COLUMN     "mcpOrderId" TEXT,
ADD COLUMN     "mcpSource" TEXT NOT NULL DEFAULT 'local-mock-adapter',
ADD COLUMN     "mcpTrackUrl" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "onboardingCompletedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "SwiggyOAuthConnection" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "clientId" TEXT NOT NULL,
    "accessTokenEncrypted" TEXT NOT NULL,
    "refreshTokenEncrypted" TEXT,
    "tokenType" TEXT NOT NULL DEFAULT 'Bearer',
    "scope" TEXT NOT NULL DEFAULT 'mcp:tools',
    "expiresAt" TIMESTAMP(3),
    "refreshExpiresAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'CONNECTED',
    "lastRefreshedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SwiggyOAuthConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SwiggyOAuthState" (
    "state" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "codeVerifierEncrypted" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "redirectUri" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SwiggyOAuthState_pkey" PRIMARY KEY ("state")
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SwiggyOAuthConnection_userId_key" ON "SwiggyOAuthConnection"("userId");

-- CreateIndex
CREATE INDEX "SwiggyOAuthConnection_status_idx" ON "SwiggyOAuthConnection"("status");

-- CreateIndex
CREATE INDEX "SwiggyOAuthState_expiresAt_idx" ON "SwiggyOAuthState"("expiresAt");

-- CreateIndex
CREATE INDEX "SwiggyOAuthState_userId_idx" ON "SwiggyOAuthState"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_userId_expiresAt_idx" ON "PasswordResetToken"("userId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Order_mcpOrderId_key" ON "Order"("mcpOrderId");

-- AddForeignKey
ALTER TABLE "SwiggyOAuthConnection" ADD CONSTRAINT "SwiggyOAuthConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SwiggyOAuthState" ADD CONSTRAINT "SwiggyOAuthState_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
