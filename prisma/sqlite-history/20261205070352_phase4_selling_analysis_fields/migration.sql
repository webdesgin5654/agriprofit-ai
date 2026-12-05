-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SellingAnalysis" (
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
    "selectedQuantity" REAL,
    "scenarioType" TEXT NOT NULL DEFAULT 'COMPARISON',
    "calculationVersion" TEXT NOT NULL DEFAULT '1.0.0',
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
INSERT INTO "new_SellingAnalysis" ("aiExplanationJson", "aiModelUsed", "aiStatus", "bestGrossRevenue", "bestMarketName", "bestNetEarnings", "bestTotalExpenses", "clientSyncId", "comparisonSnapshotJson", "createdAt", "cropProfileId", "earningsSpread", "estimatedProductionProfit", "id", "recommendedOfferId", "title", "updatedAt", "userId") SELECT "aiExplanationJson", "aiModelUsed", "aiStatus", "bestGrossRevenue", "bestMarketName", "bestNetEarnings", "bestTotalExpenses", "clientSyncId", "comparisonSnapshotJson", "createdAt", "cropProfileId", "earningsSpread", "estimatedProductionProfit", "id", "recommendedOfferId", "title", "updatedAt", "userId" FROM "SellingAnalysis";
DROP TABLE "SellingAnalysis";
ALTER TABLE "new_SellingAnalysis" RENAME TO "SellingAnalysis";
CREATE INDEX "SellingAnalysis_userId_idx" ON "SellingAnalysis"("userId");
CREATE INDEX "SellingAnalysis_cropProfileId_idx" ON "SellingAnalysis"("cropProfileId");
CREATE UNIQUE INDEX "SellingAnalysis_userId_clientSyncId_key" ON "SellingAnalysis"("userId", "clientSyncId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
