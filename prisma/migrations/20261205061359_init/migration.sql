-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "phone" TEXT,
    "district" TEXT,
    "state" TEXT NOT NULL DEFAULT 'Bihar',
    "preferredLanguage" TEXT NOT NULL DEFAULT 'en',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "userAgent" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CropProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "cropName" TEXT NOT NULL,
    "variety" TEXT,
    "quantityQuintals" REAL NOT NULL,
    "moisturePercent" REAL,
    "qualityGrade" TEXT,
    "harvestLocation" TEXT,
    "productionCostTotal" REAL,
    "notes" TEXT,
    "clientSyncId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CropProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MarketOffer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "cropProfileId" TEXT NOT NULL,
    "marketName" TEXT NOT NULL,
    "buyerType" TEXT NOT NULL DEFAULT 'MANDI',
    "location" TEXT,
    "distanceKm" REAL NOT NULL DEFAULT 0,
    "offeredPricePerQuintal" REAL NOT NULL,
    "transportCost" REAL NOT NULL DEFAULT 0,
    "commissionCost" REAL NOT NULL DEFAULT 0,
    "packagingCost" REAL NOT NULL DEFAULT 0,
    "loadingCost" REAL NOT NULL DEFAULT 0,
    "storageCost" REAL NOT NULL DEFAULT 0,
    "otherExpenses" REAL NOT NULL DEFAULT 0,
    "paymentTerms" TEXT,
    "dataSource" TEXT NOT NULL DEFAULT 'USER_ENTERED',
    "notes" TEXT,
    "clientSyncId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MarketOffer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MarketOffer_cropProfileId_fkey" FOREIGN KEY ("cropProfileId") REFERENCES "CropProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SellingAnalysis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "cropProfileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "recommendedOfferId" TEXT,
    "bestMarketName" TEXT NOT NULL,
    "bestGrossRevenue" REAL NOT NULL,
    "bestTotalExpenses" REAL NOT NULL,
    "bestNetEarnings" REAL NOT NULL,
    "estimatedProductionProfit" REAL,
    "earningsSpread" REAL NOT NULL DEFAULT 0,
    "comparisonSnapshotJson" TEXT NOT NULL,
    "aiExplanationJson" TEXT,
    "aiModelUsed" TEXT,
    "aiStatus" TEXT NOT NULL DEFAULT 'NOT_REQUESTED',
    "clientSyncId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SellingAnalysis_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SellingAnalysis_cropProfileId_fkey" FOREIGN KEY ("cropProfileId") REFERENCES "CropProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SavedReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "cropProfileId" TEXT,
    "sellingAnalysisId" TEXT NOT NULL,
    "reportTitle" TEXT NOT NULL,
    "summaryText" TEXT NOT NULL,
    "reportPayloadJson" TEXT NOT NULL,
    "exportFormatVersion" TEXT NOT NULL DEFAULT '1.0',
    "clientSyncId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SavedReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SavedReport_cropProfileId_fkey" FOREIGN KEY ("cropProfileId") REFERENCES "CropProfile" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "SavedReport_sellingAnalysisId_fkey" FOREIGN KEY ("sellingAnalysisId") REFERENCES "SellingAnalysis" ("id") ON DELETE CASCADE ON UPDATE CASCADE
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
