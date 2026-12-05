-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "phone" TEXT,
    "district" TEXT,
    "state" TEXT NOT NULL DEFAULT 'Bihar',
    "preferredLanguage" TEXT NOT NULL DEFAULT 'en',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CropProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cropName" TEXT NOT NULL,
    "variety" TEXT,
    "quantityQuintals" DOUBLE PRECISION NOT NULL,
    "productionSeason" TEXT NOT NULL DEFAULT 'Rabi',
    "harvestDate" TIMESTAMP(3),
    "moisturePercent" DOUBLE PRECISION,
    "qualityGrade" TEXT,
    "harvestLocation" TEXT,
    "productionCostTotal" DOUBLE PRECISION,
    "notes" TEXT,
    "clientSyncId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CropProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketOffer" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cropProfileId" TEXT NOT NULL,
    "marketName" TEXT NOT NULL,
    "buyerType" TEXT NOT NULL DEFAULT 'MANDI',
    "buyerName" TEXT,
    "location" TEXT,
    "distanceKm" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "offeredPricePerQuintal" DOUBLE PRECISION NOT NULL,
    "availableQuantity" DOUBLE PRECISION,
    "transportCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "commissionCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "packagingCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "loadingCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "storageCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "otherExpenses" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "offerDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentTerms" TEXT,
    "dataSource" TEXT NOT NULL DEFAULT 'USER_ENTERED',
    "notes" TEXT,
    "clientSyncId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SellingAnalysis" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cropProfileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "recommendedOfferId" TEXT,
    "bestMarketName" TEXT NOT NULL,
    "bestGrossRevenue" DOUBLE PRECISION NOT NULL,
    "bestTotalExpenses" DOUBLE PRECISION NOT NULL,
    "bestNetEarnings" DOUBLE PRECISION NOT NULL,
    "estimatedProductionProfit" DOUBLE PRECISION,
    "earningsSpread" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "selectedQuantity" DOUBLE PRECISION,
    "scenarioType" TEXT NOT NULL DEFAULT 'COMPARISON',
    "calculationVersion" TEXT NOT NULL DEFAULT '1.0.0',
    "comparisonSnapshotJson" TEXT NOT NULL,
    "aiExplanationJson" TEXT,
    "aiModelUsed" TEXT,
    "aiStatus" TEXT NOT NULL DEFAULT 'NOT_REQUESTED',
    "clientSyncId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SellingAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cropProfileId" TEXT,
    "sellingAnalysisId" TEXT NOT NULL,
    "reportTitle" TEXT NOT NULL,
    "summaryText" TEXT NOT NULL,
    "reportPayloadJson" TEXT NOT NULL,
    "exportFormatVersion" TEXT NOT NULL DEFAULT '1.0',
    "clientSyncId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "CropProfile_userId_idx" ON "CropProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CropProfile_userId_clientSyncId_key" ON "CropProfile"("userId", "clientSyncId");

-- CreateIndex
CREATE INDEX "MarketOffer_userId_idx" ON "MarketOffer"("userId");

-- CreateIndex
CREATE INDEX "MarketOffer_cropProfileId_idx" ON "MarketOffer"("cropProfileId");

-- CreateIndex
CREATE INDEX "MarketOffer_userId_offerDate_idx" ON "MarketOffer"("userId", "offerDate");

-- CreateIndex
CREATE UNIQUE INDEX "MarketOffer_userId_clientSyncId_key" ON "MarketOffer"("userId", "clientSyncId");

-- CreateIndex
CREATE INDEX "SellingAnalysis_userId_idx" ON "SellingAnalysis"("userId");

-- CreateIndex
CREATE INDEX "SellingAnalysis_cropProfileId_idx" ON "SellingAnalysis"("cropProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "SellingAnalysis_userId_clientSyncId_key" ON "SellingAnalysis"("userId", "clientSyncId");

-- CreateIndex
CREATE INDEX "SavedReport_userId_idx" ON "SavedReport"("userId");

-- CreateIndex
CREATE INDEX "SavedReport_sellingAnalysisId_idx" ON "SavedReport"("sellingAnalysisId");

-- CreateIndex
CREATE UNIQUE INDEX "SavedReport_userId_clientSyncId_key" ON "SavedReport"("userId", "clientSyncId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CropProfile" ADD CONSTRAINT "CropProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketOffer" ADD CONSTRAINT "MarketOffer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketOffer" ADD CONSTRAINT "MarketOffer_cropProfileId_fkey" FOREIGN KEY ("cropProfileId") REFERENCES "CropProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellingAnalysis" ADD CONSTRAINT "SellingAnalysis_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellingAnalysis" ADD CONSTRAINT "SellingAnalysis_cropProfileId_fkey" FOREIGN KEY ("cropProfileId") REFERENCES "CropProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedReport" ADD CONSTRAINT "SavedReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedReport" ADD CONSTRAINT "SavedReport_cropProfileId_fkey" FOREIGN KEY ("cropProfileId") REFERENCES "CropProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedReport" ADD CONSTRAINT "SavedReport_sellingAnalysisId_fkey" FOREIGN KEY ("sellingAnalysisId") REFERENCES "SellingAnalysis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

