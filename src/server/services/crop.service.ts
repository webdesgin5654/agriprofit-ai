import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import {
  mapZodIssuesToFieldErrors,
  roundMoney,
  roundQuantity,
  ServiceError,
} from "@/server/services/errors";
import {
  createCropSchema,
  cropQuerySchema,
  parseDateInput,
  updateCropSchema,
} from "@/server/validation/crop";

export interface CropProfileDto {
  id: string;
  cropName: string;
  variety: string | null;
  quantityQuintals: number;
  productionSeason: string;
  harvestDate: string | null;
  productionCostTotal: number | null;
  notes: string | null;
  clientSyncId: string | null;
  offerCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedCropsResult {
  items: CropProfileDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const CROP_SELECT = {
  id: true,
  cropName: true,
  variety: true,
  quantityQuintals: true,
  productionSeason: true,
  harvestDate: true,
  productionCostTotal: true,
  notes: true,
  clientSyncId: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      marketOffers: true,
    },
  },
} as const;

type CropRecordRow = Prisma.CropProfileGetPayload<{
  select: typeof CROP_SELECT;
}>;

function toCropDto(row: CropRecordRow): CropProfileDto {
  return {
    id: row.id,
    cropName: row.cropName,
    variety: row.variety,
    quantityQuintals: roundQuantity(row.quantityQuintals),
    productionSeason: row.productionSeason,
    harvestDate: row.harvestDate ? row.harvestDate.toISOString() : null,
    productionCostTotal:
      row.productionCostTotal !== null ? roundMoney(row.productionCostTotal) : null,
    notes: row.notes,
    clientSyncId: row.clientSyncId,
    offerCount: row._count.marketOffers,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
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

function parseStartOfDay(raw: string | undefined): Date | undefined {
  if (!raw) return undefined;
  const parsed = parseDateInput(raw);
  if (!parsed.ok || !parsed.value) return undefined;
  return parsed.value;
}

export async function listCrops(
  userId: string,
  rawQuery: Record<string, string | undefined> = {},
): Promise<PaginatedCropsResult> {
  const parsed = cropQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid crop filter parameters.",
      400,
      mapZodIssuesToFieldErrors(parsed.error.issues),
    );
  }

  const { search, season, dateFrom, dateTo, page, pageSize } = parsed.data;
  const where: Prisma.CropProfileWhereInput = { userId };

  if (search) {
    where.OR = [
      { cropName: { contains: search, mode: "insensitive" } },
      { variety: { contains: search, mode: "insensitive" } },
      { notes: { contains: search, mode: "insensitive" } },
    ];
  }

  if (season) {
    where.productionSeason = season;
  }

  const start = parseStartOfDay(dateFrom);
  const end = parseEndOfDay(dateTo);
  if (start || end) {
    where.createdAt = {
      ...(start ? { gte: start } : {}),
      ...(end ? { lte: end } : {}),
    };
  }

  const total = await prisma.cropProfile.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);

  const rows = await prisma.cropProfile.findMany({
    where,
    select: CROP_SELECT,
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    skip: (safePage - 1) * pageSize,
    take: pageSize,
  });

  return {
    items: rows.map(toCropDto),
    total,
    page: safePage,
    pageSize,
    totalPages,
  };
}

export async function listAllUserCropOptions(
  userId: string,
): Promise<Array<{ id: string; cropName: string; variety: string | null; quantityQuintals: number; productionSeason: string; productionCostTotal: number | null }>> {
  const rows = await prisma.cropProfile.findMany({
    where: { userId },
    select: {
      id: true,
      cropName: true,
      variety: true,
      quantityQuintals: true,
      productionSeason: true,
      productionCostTotal: true,
    },
    orderBy: [{ cropName: "asc" }, { createdAt: "desc" }],
  });

  return rows.map((row) => ({
    ...row,
    quantityQuintals: roundQuantity(row.quantityQuintals),
    productionCostTotal:
      row.productionCostTotal !== null ? roundMoney(row.productionCostTotal) : null,
  }));
}

export async function getCropById(
  userId: string,
  cropId: string,
): Promise<CropProfileDto> {
  const row = await prisma.cropProfile.findFirst({
    where: { id: cropId, userId },
    select: CROP_SELECT,
  });

  if (!row) {
    throw new ServiceError(
      "CROP_NOT_FOUND",
      "Crop profile not found.",
      404,
    );
  }

  return toCropDto(row);
}

export async function createCropIdempotent(
  userId: string,
  payload: unknown,
): Promise<{ crop: CropProfileDto; deduplicated: boolean }> {
  const parsed = createCropSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Please check the highlighted crop fields.",
      400,
      mapZodIssuesToFieldErrors(parsed.error.issues),
    );
  }

  const {
    cropName,
    variety,
    quantityQuintals,
    productionSeason,
    harvestDate,
    productionCostTotal,
    notes,
    clientSyncId,
  } = parsed.data;

  if (clientSyncId) {
    const existingSync = await prisma.cropProfile.findUnique({
      where: { userId_clientSyncId: { userId, clientSyncId } },
      select: CROP_SELECT,
    });
    if (existingSync) {
      return { crop: toCropDto(existingSync), deduplicated: true };
    }
  }

  try {
    const created = await prisma.cropProfile.create({
      data: {
        userId,
        cropName,
        variety: variety ?? null,
        quantityQuintals: roundQuantity(quantityQuintals),
        productionSeason,
        harvestDate: harvestDate ?? null,
        productionCostTotal:
          productionCostTotal !== undefined && productionCostTotal !== null
            ? roundMoney(productionCostTotal)
            : null,
        notes: notes ?? null,
        clientSyncId: clientSyncId ?? null,
      },
      select: CROP_SELECT,
    });

    return { crop: toCropDto(created), deduplicated: false };
  } catch (error) {
    if (
      clientSyncId &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const existingSync = await prisma.cropProfile.findUnique({
        where: { userId_clientSyncId: { userId, clientSyncId } },
        select: CROP_SELECT,
      });
      if (existingSync) {
        return { crop: toCropDto(existingSync), deduplicated: true };
      }
    }
    throw error;
  }
}

export async function createCrop(
  userId: string,
  payload: unknown,
): Promise<CropProfileDto> {
  const result = await createCropIdempotent(userId, payload);
  return result.crop;
}

export async function updateCrop(
  userId: string,
  cropId: string,
  payload: unknown,
): Promise<CropProfileDto> {
  const parsed = updateCropSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Please check the highlighted crop fields.",
      400,
      mapZodIssuesToFieldErrors(parsed.error.issues),
    );
  }

  const existing = await prisma.cropProfile.findFirst({
    where: { id: cropId, userId },
    select: CROP_SELECT,
  });

  if (!existing) {
    throw new ServiceError(
      "CROP_NOT_FOUND",
      "Crop profile not found.",
      404,
    );
  }

  if (parsed.data.expectedUpdatedAt) {
    const expectedMs = new Date(parsed.data.expectedUpdatedAt).getTime();
    if (Number.isFinite(expectedMs) && existing.updatedAt.getTime() > expectedMs) {
      throw new ServiceError(
        "SYNC_CONFLICT",
        "A newer version of this crop profile exists on the server.",
        409,
        undefined,
        { serverRecord: toCropDto(existing) },
      );
    }
  }

  const data: Prisma.CropProfileUpdateInput = {};
  if (parsed.data.cropName !== undefined) data.cropName = parsed.data.cropName;
  if (parsed.data.variety !== undefined) data.variety = parsed.data.variety;
  if (parsed.data.quantityQuintals !== undefined) {
    data.quantityQuintals = roundQuantity(parsed.data.quantityQuintals);
  }
  if (parsed.data.productionSeason !== undefined) {
    data.productionSeason = parsed.data.productionSeason;
  }
  if (parsed.data.harvestDate !== undefined) {
    data.harvestDate = parsed.data.harvestDate;
  }
  if (parsed.data.productionCostTotal !== undefined) {
    data.productionCostTotal =
      parsed.data.productionCostTotal === null
        ? null
        : roundMoney(parsed.data.productionCostTotal);
  }
  if (parsed.data.notes !== undefined) data.notes = parsed.data.notes;

  const updated = await prisma.cropProfile.update({
    where: { id: existing.id },
    data,
    select: CROP_SELECT,
  });

  return toCropDto(updated);
}

export async function deleteCrop(
  userId: string,
  cropId: string,
): Promise<{ deletedId: string }> {
  const existing = await prisma.cropProfile.findFirst({
    where: { id: cropId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new ServiceError(
      "CROP_NOT_FOUND",
      "Crop profile not found.",
      404,
    );
  }

  await prisma.cropProfile.delete({
    where: { id: existing.id },
  });

  return { deletedId: existing.id };
}
