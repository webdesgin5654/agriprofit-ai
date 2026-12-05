import { prisma } from "@/server/db/prisma";
import { roundMoney, roundQuantity } from "@/server/services/errors";

export interface DashboardMetrics {
  totalCropProfiles: number;
  totalActiveMarketOffers: number;
  totalQuantityQuintals: number;
  totalSavedSellingAnalyses: number;
}

export interface DashboardRecentCrop {
  id: string;
  cropName: string;
  variety: string | null;
  quantityQuintals: number;
  productionSeason: string;
  harvestDate: string | null;
  offerCount: number;
  updatedAt: string;
}

export interface DashboardRecentOffer {
  id: string;
  cropName: string;
  marketName: string;
  location: string;
  offeredPricePerQuintal: number;
  availableQuantity: number;
  totalExpenses: number;
  offerDate: string;
  dataSource: string;
}

export interface DashboardRecentAnalysis {
  id: string;
  cropName: string;
  quantityQuintals: number;
  bestMarketName: string;
  bestGrossRevenue: number;
  bestTotalExpenses: number;
  bestNetEarnings: number;
  createdAt: string;
}

export interface CropQuantityChartPoint {
  cropName: string;
  quantityQuintals: number;
  offerCount: number;
}

export interface MarketOfferChartPoint {
  label: string;
  marketName: string;
  cropName: string;
  offeredPricePerQuintal: number;
  totalExpenses: number;
  estimatedNetValue: number;
}

export interface SeasonDistributionPoint {
  season: string;
  cropsCount: number;
  quantityQuintals: number;
}

export interface DashboardOverviewData {
  metrics: DashboardMetrics;
  recentCrops: DashboardRecentCrop[];
  recentOffers: DashboardRecentOffer[];
  recentAnalyses: DashboardRecentAnalysis[];
  analytics: {
    cropQuantities: CropQuantityChartPoint[];
    offerComparisons: MarketOfferChartPoint[];
    seasonDistribution: SeasonDistributionPoint[];
  };
}

export async function getDashboardOverview(
  userId: string,
): Promise<DashboardOverviewData> {
  const [
    totalCropProfiles,
    totalActiveMarketOffers,
    quantityAgg,
    totalSavedSellingAnalyses,
    cropRows,
    offerRows,
    analysisRows,
  ] = await Promise.all([
    prisma.cropProfile.count({ where: { userId } }),
    prisma.marketOffer.count({ where: { userId } }),
    prisma.cropProfile.aggregate({
      where: { userId },
      _sum: { quantityQuintals: true },
    }),
    prisma.sellingAnalysis.count({ where: { userId } }),
    prisma.cropProfile.findMany({
      where: { userId },
      select: {
        id: true,
        cropName: true,
        variety: true,
        quantityQuintals: true,
        productionSeason: true,
        harvestDate: true,
        updatedAt: true,
        _count: { select: { marketOffers: true } },
      },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      take: 25,
    }),
    prisma.marketOffer.findMany({
      where: { userId },
      select: {
        id: true,
        marketName: true,
        location: true,
        offeredPricePerQuintal: true,
        availableQuantity: true,
        transportCost: true,
        commissionCost: true,
        packagingCost: true,
        loadingCost: true,
        storageCost: true,
        otherExpenses: true,
        offerDate: true,
        dataSource: true,
        cropProfile: {
          select: {
            cropName: true,
            quantityQuintals: true,
          },
        },
      },
      orderBy: [{ offerDate: "desc" }, { createdAt: "desc" }],
      take: 25,
    }),
    prisma.sellingAnalysis.findMany({
      where: { userId },
      select: {
        id: true,
        selectedQuantity: true,
        bestMarketName: true,
        bestGrossRevenue: true,
        bestTotalExpenses: true,
        bestNetEarnings: true,
        createdAt: true,
        cropProfile: {
          select: {
            cropName: true,
            quantityQuintals: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  const recentCrops: DashboardRecentCrop[] = cropRows.slice(0, 5).map((row) => ({
    id: row.id,
    cropName: row.cropName,
    variety: row.variety,
    quantityQuintals: roundQuantity(row.quantityQuintals),
    productionSeason: row.productionSeason,
    harvestDate: row.harvestDate ? row.harvestDate.toISOString() : null,
    offerCount: row._count.marketOffers,
    updatedAt: row.updatedAt.toISOString(),
  }));

  const recentOffers: DashboardRecentOffer[] = offerRows
    .slice(0, 5)
    .map((row) => {
      const totalExpenses = roundMoney(
        row.transportCost +
          row.commissionCost +
          row.packagingCost +
          row.loadingCost +
          row.storageCost +
          row.otherExpenses,
      );
      return {
        id: row.id,
        cropName: row.cropProfile.cropName,
        marketName: row.marketName,
        location: row.location ?? "",
        offeredPricePerQuintal: roundMoney(row.offeredPricePerQuintal),
        availableQuantity: roundQuantity(
          row.availableQuantity ?? row.cropProfile.quantityQuintals,
        ),
        totalExpenses,
        offerDate: row.offerDate.toISOString(),
        dataSource: row.dataSource,
      };
    });

  const recentAnalyses: DashboardRecentAnalysis[] = analysisRows.map((row) => ({
    id: row.id,
    cropName: row.cropProfile.cropName,
    quantityQuintals: roundQuantity(
      row.selectedQuantity ?? row.cropProfile.quantityQuintals,
    ),
    bestMarketName: row.bestMarketName,
    bestGrossRevenue: roundMoney(row.bestGrossRevenue),
    bestTotalExpenses: roundMoney(row.bestTotalExpenses),
    bestNetEarnings: roundMoney(row.bestNetEarnings),
    createdAt: row.createdAt.toISOString(),
  }));

  const cropQuantities: CropQuantityChartPoint[] = cropRows
    .slice(0, 8)
    .map((row) => ({
      cropName: row.variety ? `${row.cropName} (${row.variety})` : row.cropName,
      quantityQuintals: roundQuantity(row.quantityQuintals),
      offerCount: row._count.marketOffers,
    }));

  const offerComparisons: MarketOfferChartPoint[] = offerRows
    .slice(0, 8)
    .map((row) => {
      const availQty = roundQuantity(
        row.availableQuantity ?? row.cropProfile.quantityQuintals,
      );
      const totalExpenses = roundMoney(
        row.transportCost +
          row.commissionCost +
          row.packagingCost +
          row.loadingCost +
          row.storageCost +
          row.otherExpenses,
      );
      const gross = roundMoney(row.offeredPricePerQuintal * availQty);
      return {
        label: `${row.marketName} (${row.cropProfile.cropName})`,
        marketName: row.marketName,
        cropName: row.cropProfile.cropName,
        offeredPricePerQuintal: roundMoney(row.offeredPricePerQuintal),
        totalExpenses,
        estimatedNetValue: roundMoney(gross - totalExpenses),
      };
    });

  const seasonMap = new Map<
    string,
    { cropsCount: number; quantityQuintals: number }
  >();
  for (const row of cropRows) {
    const existing = seasonMap.get(row.productionSeason) ?? {
      cropsCount: 0,
      quantityQuintals: 0,
    };
    existing.cropsCount += 1;
    existing.quantityQuintals = roundQuantity(
      existing.quantityQuintals + row.quantityQuintals,
    );
    seasonMap.set(row.productionSeason, existing);
  }
  const seasonDistribution: SeasonDistributionPoint[] = Array.from(
    seasonMap.entries(),
  ).map(([season, data]) => ({
    season,
    cropsCount: data.cropsCount,
    quantityQuintals: data.quantityQuintals,
  }));

  return {
    metrics: {
      totalCropProfiles,
      totalActiveMarketOffers,
      totalQuantityQuintals: roundQuantity(
        quantityAgg._sum.quantityQuintals ?? 0,
      ),
      totalSavedSellingAnalyses,
    },
    recentCrops,
    recentOffers,
    recentAnalyses,
    analytics: {
      cropQuantities,
      offerComparisons,
      seasonDistribution,
    },
  };
}
