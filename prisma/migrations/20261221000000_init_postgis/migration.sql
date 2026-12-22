-- Enable PostGIS extension for geospatial queries
CREATE EXTENSION IF NOT EXISTS postgis;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('STUDENT', 'ADMIN');

-- CreateEnum
CREATE TYPE "DemandLevel" AS ENUM ('VERY_HIGH', 'HIGH', 'MODERATE', 'LOW');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('MATCHING_LIVE', 'ALMOST_THERE', 'CONFIRMING', 'GROUP_CONFIRMED', 'EXPIRED', 'MATCHING_FAILED', 'FINDING_ALTERNATIVES', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ParticipantStatus" AS ENUM ('JOINED', 'CONFIRMED', 'LEFT', 'RESCUED');

-- CreateEnum
CREATE TYPE "OrderMode" AS ENUM ('GROUP', 'INDIVIDUAL');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PLACED', 'PREPARING', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('SIMULATED_PAID', 'REFUNDED');

-- CreateEnum
CREATE TYPE "MatchingEventType" AS ENUM ('SESSION_CREATED', 'USER_JOINED', 'USER_LEFT', 'STATUS_CHANGED', 'CONFIRMING_STARTED', 'PARTICIPANT_CONFIRMED', 'GROUP_CONFIRMED', 'SESSION_EXPIRED', 'RESCUE_TRIGGERED', 'ALTERNATIVE_SWITCHED', 'ORDER_PLACED');

-- CreateTable
CREATE TABLE "Campus" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "institution" TEXT NOT NULL,
    "zone" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "gateNote" TEXT NOT NULL,
    "latitude" DECIMAL(9,6) NOT NULL DEFAULT 23.259933,
    "longitude" DECIMAL(9,6) NOT NULL DEFAULT 77.412613,
    "location" geography(Point, 4326),
    "activeDropsCount" INTEGER NOT NULL DEFAULT 0,
    "activeStudentsCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Campus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'STUDENT',
    "campusId" UUID NOT NULL,
    "hostel" TEXT NOT NULL,
    "year" TEXT NOT NULL DEFAULT '1st Year · B.Tech',
    "preferredBudget" DECIMAL(10,2) NOT NULL DEFAULT 220.00,
    "vegOnly" BOOLEAN NOT NULL DEFAULT false,
    "favoriteCategories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "totalSaved" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "ordersCompleted" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Restaurant" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "cuisine" TEXT NOT NULL,
    "primaryCategory" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "rating" DECIMAL(3,2) NOT NULL DEFAULT 4.2,
    "ratingCount" TEXT NOT NULL,
    "deliveryMinutes" INTEGER NOT NULL,
    "priceForOne" DECIMAL(10,2) NOT NULL,
    "distanceKm" DECIMAL(5,2) NOT NULL,
    "latitude" DECIMAL(9,6) NOT NULL DEFAULT 23.259933,
    "longitude" DECIMAL(9,6) NOT NULL DEFAULT 77.412613,
    "location" geography(Point, 4326),
    "offerHeadline" TEXT NOT NULL,
    "campusDemandLabel" "DemandLevel" NOT NULL DEFAULT 'MODERATE',
    "activeMatchingStudents" INTEGER NOT NULL DEFAULT 0,
    "groupSavingsAvg" DECIMAL(10,2) NOT NULL DEFAULT 50.00,
    "isBudgetFriendly" BOOLEAN NOT NULL DEFAULT false,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "mcpRestaurantId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Restaurant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenuItem" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "restaurantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "isVeg" BOOLEAN NOT NULL DEFAULT true,
    "isBestseller" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "caloriesLabel" TEXT,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MenuItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchingSession" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "restaurantId" UUID NOT NULL,
    "campusId" UUID NOT NULL,
    "hostelZone" TEXT NOT NULL,
    "creatorId" UUID NOT NULL,
    "requiredParticipants" INTEGER NOT NULL DEFAULT 4,
    "currentParticipants" INTEGER NOT NULL DEFAULT 1,
    "status" "SessionStatus" NOT NULL DEFAULT 'MATCHING_LIVE',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "initialSeconds" INTEGER NOT NULL DEFAULT 300,
    "benefitLabel" TEXT NOT NULL,
    "deliveryFeeSolo" DECIMAL(10,2) NOT NULL DEFAULT 49.00,
    "deliveryFeeGroup" DECIMAL(10,2) NOT NULL DEFAULT 12.00,
    "groupDiscountPercent" INTEGER NOT NULL DEFAULT 15,
    "budgetCap" DECIMAL(10,2) NOT NULL DEFAULT 200.00,
    "minCartValue" DECIMAL(10,2) NOT NULL DEFAULT 120.00,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "location" geography(Point, 4326),
    "note" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MatchingSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GroupParticipant" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "status" "ParticipantStatus" NOT NULL DEFAULT 'JOINED',
    "orderSummary" TEXT NOT NULL,
    "itemTotal" DECIMAL(10,2) NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GroupParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cart" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "restaurantId" UUID,
    "sessionId" UUID,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Cart_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CartItem" (
    "id" UUID NOT NULL,
    "cartId" UUID NOT NULL,
    "menuItemId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitPrice" DECIMAL(10,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CartItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" UUID NOT NULL,
    "orderCode" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "restaurantId" UUID NOT NULL,
    "campusId" UUID NOT NULL,
    "sessionId" UUID,
    "orderMode" "OrderMode" NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PLACED',
    "subtotal" DECIMAL(10,2) NOT NULL,
    "deliveryFee" DECIMAL(10,2) NOT NULL,
    "platformFee" DECIMAL(10,2) NOT NULL DEFAULT 6.00,
    "groupDiscount" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "confirmedSavings" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "totalPayable" DECIMAL(10,2) NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'SIMULATED_PAID',
    "etaMinutes" INTEGER NOT NULL,
    "itemsSnapshot" JSONB NOT NULL,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchingHistory" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "userId" UUID,
    "eventType" "MatchingEventType" NOT NULL,
    "details" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MatchingHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RescuePlan" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "compatibleGroups" JSONB NOT NULL DEFAULT '[]',
    "alternativeRestaurants" JSONB NOT NULL DEFAULT '[]',
    "nearbyCampusDemand" JSONB NOT NULL DEFAULT '[]',
    "individualFallback" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RescuePlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InAppNotification" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "sessionId" UUID,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "read" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InAppNotification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Campus_slug_key" ON "Campus"("slug");

-- CreateIndex
CREATE INDEX "Campus_institution_zone_idx" ON "Campus"("institution", "zone");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_campusId_idx" ON "User"("campusId");

-- CreateIndex
CREATE UNIQUE INDEX "Restaurant_slug_key" ON "Restaurant"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Restaurant_mcpRestaurantId_key" ON "Restaurant"("mcpRestaurantId");

-- CreateIndex
CREATE INDEX "Restaurant_primaryCategory_idx" ON "Restaurant"("primaryCategory");

-- CreateIndex
CREATE INDEX "Restaurant_isAvailable_campusDemandLabel_idx" ON "Restaurant"("isAvailable", "campusDemandLabel");

-- CreateIndex
CREATE UNIQUE INDEX "MenuItem_slug_key" ON "MenuItem"("slug");

-- CreateIndex
CREATE INDEX "MenuItem_restaurantId_category_idx" ON "MenuItem"("restaurantId", "category");

-- CreateIndex
CREATE UNIQUE INDEX "MatchingSession_slug_key" ON "MatchingSession"("slug");

-- CreateIndex
CREATE INDEX "MatchingSession_status_campusId_idx" ON "MatchingSession"("status", "campusId");

-- CreateIndex
CREATE INDEX "MatchingSession_restaurantId_status_idx" ON "MatchingSession"("restaurantId", "status");

-- CreateIndex
CREATE INDEX "MatchingSession_expiresAt_idx" ON "MatchingSession"("expiresAt");

-- CreateIndex
CREATE INDEX "GroupParticipant_userId_status_idx" ON "GroupParticipant"("userId", "status");

-- CreateIndex
CREATE INDEX "GroupParticipant_sessionId_status_idx" ON "GroupParticipant"("sessionId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "GroupParticipant_sessionId_userId_key" ON "GroupParticipant"("sessionId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Cart_userId_key" ON "Cart"("userId");

-- CreateIndex
CREATE INDEX "Cart_sessionId_idx" ON "Cart"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "CartItem_cartId_menuItemId_key" ON "CartItem"("cartId", "menuItemId");

-- CreateIndex
CREATE UNIQUE INDEX "Order_orderCode_key" ON "Order"("orderCode");

-- CreateIndex
CREATE UNIQUE INDEX "Order_idempotencyKey_key" ON "Order"("idempotencyKey");

-- CreateIndex
CREATE INDEX "Order_userId_createdAt_idx" ON "Order"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Order_sessionId_idx" ON "Order"("sessionId");

-- CreateIndex
CREATE INDEX "MatchingHistory_sessionId_createdAt_idx" ON "MatchingHistory"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "MatchingHistory_userId_createdAt_idx" ON "MatchingHistory"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RescuePlan_sessionId_key" ON "RescuePlan"("sessionId");

-- CreateIndex
CREATE INDEX "InAppNotification_userId_read_createdAt_idx" ON "InAppNotification"("userId", "read", "createdAt");

-- CreateIndex
CREATE INDEX "InAppNotification_sessionId_createdAt_idx" ON "InAppNotification"("sessionId", "createdAt");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_campusId_fkey" FOREIGN KEY ("campusId") REFERENCES "Campus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchingSession" ADD CONSTRAINT "MatchingSession_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchingSession" ADD CONSTRAINT "MatchingSession_campusId_fkey" FOREIGN KEY ("campusId") REFERENCES "Campus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchingSession" ADD CONSTRAINT "MatchingSession_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GroupParticipant" ADD CONSTRAINT "GroupParticipant_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "MatchingSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GroupParticipant" ADD CONSTRAINT "GroupParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cart" ADD CONSTRAINT "Cart_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cart" ADD CONSTRAINT "Cart_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cart" ADD CONSTRAINT "Cart_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "MatchingSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_cartId_fkey" FOREIGN KEY ("cartId") REFERENCES "Cart"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_campusId_fkey" FOREIGN KEY ("campusId") REFERENCES "Campus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "MatchingSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchingHistory" ADD CONSTRAINT "MatchingHistory_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "MatchingSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchingHistory" ADD CONSTRAINT "MatchingHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RescuePlan" ADD CONSTRAINT "RescuePlan_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "MatchingSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InAppNotification" ADD CONSTRAINT "InAppNotification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Spatial GiST Indexes for PostGIS geography(Point, 4326)
CREATE INDEX "idx_campus_location_gist" ON "Campus" USING GIST ("location");
CREATE INDEX "idx_restaurant_location_gist" ON "Restaurant" USING GIST ("location");
CREATE INDEX "idx_matching_session_location_gist" ON "MatchingSession" USING GIST ("location");

