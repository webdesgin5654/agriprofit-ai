import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import {
  mapZodIssuesToFieldErrors,
  roundMoney,
  roundQuantity,
  ServiceError,
} from "@/server/services/errors";
import { parseDateInput } from "@/server/validation/crop";
import { recordsQuerySchema } from "@/server/validation/records";

import {
  parseSellingSnapshotJson,
  type SellingComparisonSnapshot,
} from "@/server/services/selling-analysis.service";

export interface SellingRecordDto {
  id: string;
  cropProfileId: string;
  cropName: string;
  cropVariety: string | null;
  quantityQuintals: number;
  selectedQuantity: number;
  scenarioType: "COMPARISON" | "WHAT_IF";
  calculationVersion: string;
  recommendedOfferId: string | null;
  title: string;
  bestMarketName: string;
  bestGrossRevenue: number;
  bestTotalExpenses: number;
  bestNetEarnings: number;
  estimatedProductionProfit: number | null;
  earningsSpread: number;
  aiStatus: string;
  createdAt: string;
  snapshot: SellingComparisonSnapshot | null;
}

export interface PaginatedSellingRecordsResult {
  items: SellingRecordDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const ANALYSIS_SELECT = {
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
  createdAt: true,
  cropProfile: {
    select: {
      cropName: true,
      variety: true,
      quantityQuintals: true,
    },
  },
} as const;

type AnalysisRow = Prisma.SellingAnalysisGetPayload<{
  select: typeof ANALYSIS_SELECT;
}>;

function toSellingRecordDto(row: AnalysisRow): SellingRecordDto {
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
    calculationVersion: row.calculationVersion || "1.0.0",
    recommendedOfferId: row.recommendedOfferId,
    title: row.title,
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
    createdAt: row.createdAt.toISOString(),
    snapshot,
  };
}

function parseStartOfDay(raw: string | undefined): Date | undefined {
  if (!raw) return undefined;
  const parsed = parseDateInput(raw);
  if (!parsed.ok || !parsed.value) return undefined;
  return parsed.value;
}

function parseEndOfDay(raw: string | undefined): Date | undefined {
  if (!raw) return undefined;
  const parsed = parseDateInput(raw);
  if (!parsed.ok || !parsed.value) return undefined;
  const d = new Date(parsed.value.getTime());
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    d.setUTCHours(23, 59, 59, 999);
  }
  return d;
}

export async function listSellingRecords(
  userId: string,
  rawQuery: Record<string, string | undefined> = {},
): Promise<PaginatedSellingRecordsResult> {
  const parsed = recordsQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid selling record filter parameters.",
      400,
      mapZodIssuesToFieldErrors(parsed.error.issues),
    );
  }

  const { search, cropProfileId, dateFrom, dateTo, page, pageSize } =
    parsed.data;

  const where: Prisma.SellingAnalysisWhereInput = { userId };

  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { bestMarketName: { contains: search, mode: "insensitive" } },
      { cropProfile: { cropName: { contains: search, mode: "insensitive" } } },
    ];
  }

  if (cropProfileId) {
    where.cropProfileId = cropProfileId;
  }

  const start = parseStartOfDay(dateFrom);
  const end = parseEndOfDay(dateTo);
  if (start || end) {
    where.createdAt = {
      ...(start ? { gte: start } : {}),
      ...(end ? { lte: end } : {}),
    };
  }

  const total = await prisma.sellingAnalysis.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);

  const rows = await prisma.sellingAnalysis.findMany({
    where,
    select: ANALYSIS_SELECT,
    orderBy: { createdAt: "desc" },
    skip: (safePage - 1) * pageSize,
    take: pageSize,
  });

  return {
    items: rows.map(toSellingRecordDto),
    total,
    page: safePage,
    pageSize,
    totalPages,
  };
}
