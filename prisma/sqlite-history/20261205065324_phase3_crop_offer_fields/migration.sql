-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CropProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "cropName" TEXT NOT NULL,
    "variety" TEXT,
    "quantityQuintals" REAL NOT NULL,
    "productionSeason" TEXT NOT NULL DEFAULT 'Rabi',
    "harvestDate" DATETIME,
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
INSERT INTO "new_CropProfile" ("clientSyncId", "createdAt", "cropName", "harvestLocation", "id", "moisturePercent", "notes", "productionCostTotal", "qualityGrade", "quantityQuintals", "updatedAt", "userId", "variety") SELECT "clientSyncId", "createdAt", "cropName", "harvestLocation", "id", "moisturePercent", "notes", "productionCostTotal", "qualityGrade", "quantityQuintals", "updatedAt", "userId", "variety" FROM "CropProfile";
DROP TABLE "CropProfile";
ALTER TABLE "new_CropProfile" RENAME TO "CropProfile";
CREATE INDEX "CropProfile_userId_idx" ON "CropProfile"("userId");
CREATE UNIQUE INDEX "CropProfile_userId_clientSyncId_key" ON "CropProfile"("userId", "clientSyncId");
CREATE TABLE "new_MarketOffer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "cropProfileId" TEXT NOT NULL,
    "marketName" TEXT NOT NULL,
    "buyerType" TEXT NOT NULL DEFAULT 'MANDI',
    "buyerName" TEXT,
    "location" TEXT,
    "distanceKm" REAL NOT NULL DEFAULT 0,
    "offeredPricePerQuintal" REAL NOT NULL,
    "availableQuantity" REAL,
    "transportCost" REAL NOT NULL DEFAULT 0,
    "commissionCost" REAL NOT NULL DEFAULT 0,
    "packagingCost" REAL NOT NULL DEFAULT 0,
    "loadingCost" REAL NOT NULL DEFAULT 0,
    "storageCost" REAL NOT NULL DEFAULT 0,
    "otherExpenses" REAL NOT NULL DEFAULT 0,
    "offerDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentTerms" TEXT,
    "dataSource" TEXT NOT NULL DEFAULT 'USER_ENTERED',
    "notes" TEXT,
    "clientSyncId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MarketOffer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MarketOffer_cropProfileId_fkey" FOREIGN KEY ("cropProfileId") REFERENCES "CropProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_MarketOffer" ("buyerType", "clientSyncId", "commissionCost", "createdAt", "cropProfileId", "dataSource", "distanceKm", "id", "loadingCost", "location", "marketName", "notes", "offeredPricePerQuintal", "otherExpenses", "packagingCost", "paymentTerms", "storageCost", "transportCost", "updatedAt", "userId") SELECT "buyerType", "clientSyncId", "commissionCost", "createdAt", "cropProfileId", "dataSource", "distanceKm", "id", "loadingCost", "location", "marketName", "notes", "offeredPricePerQuintal", "otherExpenses", "packagingCost", "paymentTerms", "storageCost", "transportCost", "updatedAt", "userId" FROM "MarketOffer";
DROP TABLE "MarketOffer";
ALTER TABLE "new_MarketOffer" RENAME TO "MarketOffer";
CREATE INDEX "MarketOffer_userId_idx" ON "MarketOffer"("userId");
CREATE INDEX "MarketOffer_cropProfileId_idx" ON "MarketOffer"("cropProfileId");
CREATE INDEX "MarketOffer_userId_offerDate_idx" ON "MarketOffer"("userId", "offerDate");
CREATE UNIQUE INDEX "MarketOffer_userId_clientSyncId_key" ON "MarketOffer"("userId", "clientSyncId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
