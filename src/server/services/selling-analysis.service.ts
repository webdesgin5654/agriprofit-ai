import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import {
  mapZodIssuesToFieldErrors,
  roundMoney,
  roundQuantity,
  ServiceError,
} from "@/server/services/errors";
import {
  CALCULATION_VERSION,
  compareCalculatedOffers,
  simulateOfferScenario,
  type ComparisonEngineOutput,
  type SellingEngineOfferInput,
  type SimulationEngineOutput,
} from "@/server/services/selling-engine.service";
import {
  buildSellingRecommendation,
  type SellingRecommendation,
} from "@/server/services/selling-recommendation.service";
import {
  compareOffersSchema,
  saveSellingAnalysisSchema,
  simulateOfferSchema,
} from "@/server/validation/selling";

export interface CropSnapshot {
  id: string;
  cropName: string;
  variety: string | null;
  quantityQuintals: number;
  productionSeason: string;
  productionCostTotal: number | null;
}

export interface SellingComparisonSnapshot {
  calculationVersion: string;
  scenarioType: "COMPARISON" | "WHAT_IF";
  calculatedAt: string;
  cropSnapshot: CropSnapshot;
  selectedQuantity: number;
  offersSnapshot: SellingEngineOfferInput[];
  comparison: ComparisonEngineOutput;
  simulation: SimulationEngineOutput | null;
  recommendation: SellingRecommendation;
}

export interface CompareOffersResponse {
  crop: CropSnapshot;
  comparison: ComparisonEngineOutput;
  recommendation: SellingRecommendation;
}

export interface SimulateOfferResponse {
  crop: CropSnapshot;
  offerId: string;
  simulation: SimulationEngineOutput;
}

export interface SavedSellingAnalysisDetailDto {
  id: string;
  cropProfileId: string;
  cropName: string;
  cropVariety: string | null;
  quantityQuintals: number;
  selectedQuantity: number;
  scenarioType: "COMPARISON" | "WHAT_IF";
  calculationVersion: string;
  title: string;
  recommendedOfferId: string | null;
  bestMarketName: string;
  bestGrossRevenue: number;
  bestTotalExpenses: number;
  bestNetEarnings: number;
  estimatedProductionProfit: number | null;
  earningsSpread: number;
  aiStatus: string;
  clientSyncId: string | null;
  createdAt: string;
  updatedAt: string;
  snapshot: SellingComparisonSnapshot | null;
}

const CROP_SNAPSHOT_SELECT = {
  id: true,
  cropName: true,
  variety: true,
  quantityQuintals: true,
  productionSeason: true,
  productionCostTotal: true,
} as const;

const OFFER_ENGINE_SELECT = {
  id: true,
  cropProfileId: true,
  marketName: true,
  location: true,
  buyerName: true,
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
  notes: true,
} as const;

const SAVED_ANALYSIS_SELECT = {
  id: true,
  cropProfileId: true,
  title: true,
  recommendedOfferId: true,
  bestMarketName: true,
  bestGrossRevenue: true,
  bestTotalExpenses: true,
  bestNetEarnings: true,
  estimatedProductionProfit: true,
  earningsSpread: true,
  selectedQuantity: true,
  scenarioType: true,
  calculationVersion: true,
  comparisonSnapshotJson: true,
  aiStatus: true,
  clientSyncId: true,
  createdAt: true,
  updatedAt: true,
  cropProfile: {
    select: {
      cropName: true,
      variety: true,
      quantityQuintals: true,
    },
  },
} as const;

type CropRow = Prisma.CropProfileGetPayload<{
  select: typeof CROP_SNAPSHOT_SELECT;
}>;

type OfferRow = Prisma.MarketOfferGetPayload<{
  select: typeof OFFER_ENGINE_SELECT;
}>;

type SavedAnalysisRow = Prisma.SellingAnalysisGetPayload<{
  select: typeof SAVED_ANALYSIS_SELECT;
}>;

function toCropSnapshot(row: CropRow): CropSnapshot {
  return {
    id: row.id,
    cropName: row.cropName,
    variety: row.variety,
    quantityQuintals: roundQuantity(row.quantityQuintals),
    productionSeason: row.productionSeason,
    productionCostTotal:
      row.productionCostTotal !== null
        ? roundMoney(row.productionCostTotal)
        : null,
  };
}

function toOfferEngineInput(
  row: OfferRow,
  fallbackCropQuantity: number,
): SellingEngineOfferInput {
  return {
    offerId: row.id,
    marketName: row.marketName,
    location: row.location ?? "",
    buyerName: row.buyerName,
    offeredPricePerQuintal: roundMoney(row.offeredPricePerQuintal),
    availableQuantity: roundQuantity(
      row.availableQuantity ?? fallbackCropQuantity,
    ),
    transportCost: roundMoney(row.transportCost),
    commissionCost: roundMoney(row.commissionCost),
    packagingCost: roundMoney(row.packagingCost),
    loadingCost: roundMoney(row.loadingCost),
    storageCost: roundMoney(row.storageCost),
    otherExpenses: roundMoney(row.otherExpenses),
    offerDate: row.offerDate.toISOString(),
    dataSource: row.dataSource,
    notes: row.notes,
  };
}

export function parseSellingSnapshotJson(
  rawJson: string | null | undefined,
): SellingComparisonSnapshot | null {
  if (!rawJson) return null;
  try {
    const parsed = JSON.parse(rawJson) as SellingComparisonSnapshot;
    if (
      parsed &&
      typeof parsed === "object" &&
      parsed.comparison &&
      parsed.recommendation &&
      parsed.cropSnapshot
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function toSavedAnalysisDetailDto(
  row: SavedAnalysisRow,
): SavedSellingAnalysisDetailDto {
  const snapshot = parseSellingSnapshotJson(row.comparisonSnapshotJson);
  const resolvedSelectedQuantity = roundQuantity(
    row.selectedQuantity ??
      snapshot?.selectedQuantity ??
      row.cropProfile.quantityQuintals,
  );
  const scenarioType: "COMPARISON" | "WHAT_IF" =
    row.scenarioType === "WHAT_IF" ? "WHAT_IF" : "COMPARISON";

  return {
    id: row.id,
    cropProfileId: row.cropProfileId,
    cropName: row.cropProfile.cropName,
    cropVariety: row.cropProfile.variety,
    quantityQuintals: roundQuantity(row.cropProfile.quantityQuintals),
    selectedQuantity: resolvedSelectedQuantity,
    scenarioType,
    calculationVersion: row.calculationVersion || CALCULATION_VERSION,
    title: row.title,
    recommendedOfferId: row.recommendedOfferId,
    bestMarketName: row.bestMarketName,
    bestGrossRevenue: roundMoney(row.bestGrossRevenue),
    bestTotalExpenses: roundMoney(row.bestTotalExpenses),
    bestNetEarnings: roundMoney(row.bestNetEarnings),
    estimatedProductionProfit:
      row.estimatedProductionProfit !== null
        ? roundMoney(row.estimatedProductionProfit)
        : null,
    earningsSpread: roundMoney(row.earningsSpread),
    aiStatus: row.aiStatus,
    clientSyncId: row.clientSyncId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    snapshot,
  };
}

function assertQuantityWithinCrop(
  selectedQuantity: number,
  crop: CropSnapshot,
): void {
  if (selectedQuantity > crop.quantityQuintals) {
    throw new ServiceError(
      "QUANTITY_EXCEEDS_CROP",
      `Selected selling quantity (${selectedQuantity} qtl) cannot exceed saved crop quantity (${crop.quantityQuintals} qtl).`,
      400,
      {
        selectedQuantity: [
          `Must be ${crop.quantityQuintals} quintals or fewer for ${crop.cropName}.`,
        ],
      },
    );
  }
}

export async function compareUserOffers(
  userId: string,
  payload: unknown,
): Promise<CompareOffersResponse> {
  const parsed = compareOffersSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Please check your comparison selection inputs.",
      400,
      mapZodIssuesToFieldErrors(parsed.error.issues),
    );
  }

  const { cropProfileId, selectedQuantity, offerIds } = parsed.data;

  const cropRow = await prisma.cropProfile.findFirst({
    where: { id: cropProfileId, userId },
    select: CROP_SNAPSHOT_SELECT,
  });

  if (!cropRow) {
    throw new ServiceError(
      "CROP_NOT_FOUND",
      "Selected crop profile was not found in your account.",
      404,
    );
  }

  const crop = toCropSnapshot(cropRow);
  assertQuantityWithinCrop(selectedQuantity, crop);

  const offerRows = await prisma.marketOffer.findMany({
    where: {
      id: { in: offerIds },
      cropProfileId: crop.id,
      userId,
    },
    select: OFFER_ENGINE_SELECT,
  });

  if (offerRows.length !== offerIds.length) {
    throw new ServiceError(
      "OFFER_NOT_FOUND",
      "One or more selected market offers were not found for this crop.",
      404,
    );
  }

  const offerMap = new Map(offerRows.map((row) => [row.id, row]));
  const orderedOffers = offerIds
    .map((id) => offerMap.get(id))
    .filter((row): row is OfferRow => Boolean(row))
    .map((row) => toOfferEngineInput(row, crop.quantityQuintals));

  const comparison = compareCalculatedOffers({
    offers: orderedOffers,
    selectedQuantity,
    productionCostTotal: crop.productionCostTotal,
  });

  const recommendation = buildSellingRecommendation({
    cropName: crop.cropName,
    comparison,
  });

  return {
    crop,
    comparison,
    recommendation,
  };
}

export async function simulateUserOffer(
  userId: string,
  payload: unknown,
): Promise<SimulateOfferResponse> {
  const parsed = simulateOfferSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Please check your What-if simulation inputs.",
      400,
      mapZodIssuesToFieldErrors(parsed.error.issues),
    );
  }

  const { cropProfileId, offerId, selectedQuantity, overrides } = parsed.data;

  const cropRow = await prisma.cropProfile.findFirst({
    where: { id: cropProfileId, userId },
    select: CROP_SNAPSHOT_SELECT,
  });

  if (!cropRow) {
    throw new ServiceError(
      "CROP_NOT_FOUND",
      "Selected crop profile was not found in your account.",
      404,
    );
  }

  const crop = toCropSnapshot(cropRow);
  assertQuantityWithinCrop(selectedQuantity, crop);

  const offerRow = await prisma.marketOffer.findFirst({
    where: { id: offerId, cropProfileId: crop.id, userId },
    select: OFFER_ENGINE_SELECT,
  });

  if (!offerRow) {
    throw new ServiceError(
      "OFFER_NOT_FOUND",
      "Selected market offer was not found for this crop.",
      404,
    );
  }

  const baseOffer = toOfferEngineInput(offerRow, crop.quantityQuintals);
  const simulation = simulateOfferScenario({
    baseOffer,
    selectedQuantity,
    overrides,
  });

  return {
    crop,
    offerId: baseOffer.offerId,
    simulation,
  };
}

export async function saveUserSellingAnalysis(
  userId: string,
  payload: unknown,
): Promise<{ analysis: SavedSellingAnalysisDetailDto; deduplicated: boolean }> {
  const parsed = saveSellingAnalysisSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Please check the selling analysis details before saving.",
      400,
      mapZodIssuesToFieldErrors(parsed.error.issues),
    );
  }

  const {
    cropProfileId,
    selectedQuantity,
    title,
    scenarioType,
    offerIds,
    simulatedOffer,
    clientSyncId,
  } = parsed.data;

  if (clientSyncId) {
    const existingSync = await prisma.sellingAnalysis.findUnique({
      where: { userId_clientSyncId: { userId, clientSyncId } },
      select: SAVED_ANALYSIS_SELECT,
    });
    if (existingSync) {
      return {
        analysis: toSavedAnalysisDetailDto(existingSync),
        deduplicated: true,
      };
    }
  }

  const cropRow = await prisma.cropProfile.findFirst({
    where: { id: cropProfileId, userId },
    select: CROP_SNAPSHOT_SELECT,
  });

  if (!cropRow) {
    throw new ServiceError(
      "CROP_NOT_FOUND",
      "Selected crop profile was not found in your account.",
      404,
    );
  }

  const crop = toCropSnapshot(cropRow);
  assertQuantityWithinCrop(selectedQuantity, crop);

  let offersSnapshot: SellingEngineOfferInput[] = [];
  let comparison: ComparisonEngineOutput;
  let simulation: SimulationEngineOutput | null = null;
  let recommendation: SellingRecommendation;

  if (scenarioType === "WHAT_IF" && simulatedOffer) {
    const offerRow = await prisma.marketOffer.findFirst({
      where: {
        id: simulatedOffer.offerId,
        cropProfileId: crop.id,
        userId,
      },
      select: OFFER_ENGINE_SELECT,
    });

    if (!offerRow) {
      throw new ServiceError(
        "OFFER_NOT_FOUND",
        "Selected market offer was not found for this crop.",
        404,
      );
    }

    const baseOffer = toOfferEngineInput(offerRow, crop.quantityQuintals);
    simulation = simulateOfferScenario({
      baseOffer,
      selectedQuantity,
      overrides: simulatedOffer.overrides,
    });

    const adjustedOffer: SellingEngineOfferInput = {
      ...baseOffer,
      offeredPricePerQuintal: roundMoney(
        simulatedOffer.overrides.offeredPricePerQuintal,
      ),
      transportCost: roundMoney(simulatedOffer.overrides.transportCost),
      commissionCost: roundMoney(simulatedOffer.overrides.commissionCost),
      packagingCost: roundMoney(simulatedOffer.overrides.packagingCost),
      loadingCost: roundMoney(simulatedOffer.overrides.loadingCost),
      storageCost: roundMoney(simulatedOffer.overrides.storageCost),
      otherExpenses: roundMoney(simulatedOffer.overrides.otherExpenses),
      notes: baseOffer.notes
        ? `${baseOffer.notes} (Simulated What-If Scenario)`
        : "Simulated What-If Scenario",
    };

    offersSnapshot = [adjustedOffer, baseOffer];
    comparison = compareCalculatedOffers({
      offers: [adjustedOffer],
      selectedQuantity,
      productionCostTotal: crop.productionCostTotal,
    });
    recommendation = buildSellingRecommendation({
      cropName: crop.cropName,
      comparison,
    });
  } else {
    const requestedIds = offerIds ?? [];
    const offerRows = await prisma.marketOffer.findMany({
      where: {
        id: { in: requestedIds },
        cropProfileId: crop.id,
        userId,
      },
      select: OFFER_ENGINE_SELECT,
    });

    if (offerRows.length !== requestedIds.length) {
      throw new ServiceError(
        "OFFER_NOT_FOUND",
        "One or more selected market offers were not found for this crop.",
        404,
      );
    }

    const offerMap = new Map(offerRows.map((row) => [row.id, row]));
    offersSnapshot = requestedIds
      .map((id) => offerMap.get(id))
      .filter((row): row is OfferRow => Boolean(row))
      .map((row) => toOfferEngineInput(row, crop.quantityQuintals));

    comparison = compareCalculatedOffers({
      offers: offersSnapshot,
      selectedQuantity,
      productionCostTotal: crop.productionCostTotal,
    });

    if (comparison.eligibleOffers.length === 0 || !comparison.bestOffer) {
      throw new ServiceError(
        "NO_ELIGIBLE_OFFERS",
        "No eligible market offer can fulfill the selected quantity. Adjust quantity or select an eligible offer before saving.",
        400,
      );
    }

    recommendation = buildSellingRecommendation({
      cropName: crop.cropName,
      comparison,
    });
  }

  const bestOffer = comparison.bestOffer!;
  const calculatedAt = new Date().toISOString();

  const snapshot: SellingComparisonSnapshot = {
    calculationVersion: CALCULATION_VERSION,
    scenarioType,
    calculatedAt,
    cropSnapshot: crop,
    selectedQuantity: comparison.selectedQuantity,
    offersSnapshot,
    comparison,
    simulation,
    recommendation,
  };

  const resolvedTitle =
    title && title.length > 0
      ? title
      : scenarioType === "WHAT_IF"
        ? `${crop.cropName} What-If — ${bestOffer.marketName} (${comparison.selectedQuantity} qtl)`
        : `${crop.cropName} — ${bestOffer.marketName} (${comparison.selectedQuantity} qtl)`;

  try {
    const result = await prisma.$transaction(async (tx) => {
      if (clientSyncId) {
        const duplicate = await tx.sellingAnalysis.findUnique({
          where: { userId_clientSyncId: { userId, clientSyncId } },
          select: SAVED_ANALYSIS_SELECT,
        });
        if (duplicate) {
          return {
            analysis: toSavedAnalysisDetailDto(duplicate),
            deduplicated: true,
          };
        }
      }

      const created = await tx.sellingAnalysis.create({
        data: {
          userId,
          cropProfileId: crop.id,
          title: resolvedTitle,
          recommendedOfferId: bestOffer.offerId,
          bestMarketName: bestOffer.marketName,
          bestGrossRevenue: bestOffer.grossRevenue,
          bestTotalExpenses: bestOffer.totalExpenses,
          bestNetEarnings: bestOffer.netSellingEarnings,
          estimatedProductionProfit: comparison.estimatedProductionProfit,
          earningsSpread: comparison.spreadVsLowest,
          selectedQuantity: comparison.selectedQuantity,
          scenarioType,
          calculationVersion: CALCULATION_VERSION,
          comparisonSnapshotJson: JSON.stringify(snapshot),
          aiStatus: "NOT_REQUESTED",
          clientSyncId: clientSyncId ?? null,
        },
        select: SAVED_ANALYSIS_SELECT,
      });

      return {
        analysis: toSavedAnalysisDetailDto(created),
        deduplicated: false,
      };
    });

    return result;
  } catch (error) {
    if (
      clientSyncId &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const existing = await prisma.sellingAnalysis.findUnique({
        where: { userId_clientSyncId: { userId, clientSyncId } },
        select: SAVED_ANALYSIS_SELECT,
      });
      if (existing) {
        return {
          analysis: toSavedAnalysisDetailDto(existing),
          deduplicated: true,
        };
      }
    }
    throw error;
  }
}

export async function listUserSellingAnalyses(
  userId: string,
  limit = 25,
): Promise<SavedSellingAnalysisDetailDto[]> {
  const safeLimit = Math.min(Math.max(1, Math.trunc(limit)), 100);
  const rows = await prisma.sellingAnalysis.findMany({
    where: { userId },
    select: SAVED_ANALYSIS_SELECT,
    orderBy: { createdAt: "desc" },
    take: safeLimit,
  });

  return rows.map(toSavedAnalysisDetailDto);
}

export async function getUserSellingAnalysisById(
  userId: string,
  analysisId: string,
): Promise<SavedSellingAnalysisDetailDto> {
  const row = await prisma.sellingAnalysis.findFirst({
    where: { id: analysisId, userId },
    select: SAVED_ANALYSIS_SELECT,
  });

  if (!row) {
    throw new ServiceError(
      "ANALYSIS_NOT_FOUND",
      "Saved selling analysis not found.",
      404,
    );
  }

  return toSavedAnalysisDetailDto(row);
}

export async function deleteUserSellingAnalysis(
  userId: string,
  analysisId: string,
): Promise<{ deletedId: string }> {
  const existing = await prisma.sellingAnalysis.findFirst({
    where: { id: analysisId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new ServiceError(
      "ANALYSIS_NOT_FOUND",
      "Saved selling analysis not found.",
      404,
    );
  }

  await prisma.sellingAnalysis.delete({
    where: { id: existing.id },
  });

  return { deletedId: existing.id };
}
