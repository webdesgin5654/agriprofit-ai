import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import {
  mapZodIssuesToFieldErrors,
  roundMoney,
  roundQuantity,
  ServiceError,
} from "@/server/services/errors";
import { parseDateInput } from "@/server/validation/crop";
import {
  createOfferSchema,
  offerQuerySchema,
  updateOfferSchema,
} from "@/server/validation/offer";

export interface MarketOfferDto {
  id: string;
  cropProfileId: string;
  cropName: string;
  cropVariety: string | null;
  cropQuantityQuintals: number;
  marketName: string;
  location: string;
  buyerName: string | null;
  offeredPricePerQuintal: number;
  availableQuantity: number;
  transportCost: number;
  commissionCost: number;
  packagingCost: number;
  loadingCost: number;
  storageCost: number;
  otherExpenses: number;
  totalExpenses: number;
  estimatedGrossRevenue: number;
  estimatedNetValue: number;
  offerDate: string;
  dataSource: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedOffersResult {
  items: MarketOfferDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  distinctMarkets: string[];
}

const OFFER_SELECT = {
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

type OfferRecordRow = Prisma.MarketOfferGetPayload<{
  select: typeof OFFER_SELECT;
}>;

function toOfferDto(row: OfferRecordRow): MarketOfferDto {
  const offeredPrice = roundMoney(row.offeredPricePerQuintal);
  const availQty = roundQuantity(
    row.availableQuantity ?? row.cropProfile.quantityQuintals,
  );
  const transportCost = roundMoney(row.transportCost);
  const commissionCost = roundMoney(row.commissionCost);
  const packagingCost = roundMoney(row.packagingCost);
  const loadingCost = roundMoney(row.loadingCost);
  const storageCost = roundMoney(row.storageCost);
  const otherExpenses = roundMoney(row.otherExpenses);

  const totalExpenses = roundMoney(
    transportCost +
      commissionCost +
      packagingCost +
      loadingCost +
      storageCost +
      otherExpenses,
  );
  const estimatedGrossRevenue = roundMoney(offeredPrice * availQty);
  const estimatedNetValue = roundMoney(estimatedGrossRevenue - totalExpenses);

  return {
    id: row.id,
    cropProfileId: row.cropProfileId,
    cropName: row.cropProfile.cropName,
    cropVariety: row.cropProfile.variety,
    cropQuantityQuintals: roundQuantity(row.cropProfile.quantityQuintals),
    marketName: row.marketName,
    location: row.location ?? "",
    buyerName: row.buyerName,
    offeredPricePerQuintal: offeredPrice,
    availableQuantity: availQty,
    transportCost,
    commissionCost,
    packagingCost,
    loadingCost,
    storageCost,
    otherExpenses,
    totalExpenses,
    estimatedGrossRevenue,
    estimatedNetValue,
    offerDate: row.offerDate.toISOString(),
    dataSource: row.dataSource,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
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

export async function listOffers(
  userId: string,
  rawQuery: Record<string, string | undefined> = {},
): Promise<PaginatedOffersResult> {
  const parsed = offerQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Invalid market offer filter parameters.",
      400,
      mapZodIssuesToFieldErrors(parsed.error.issues),
    );
  }

  const {
    search,
    cropProfileId,
    marketName,
    dateFrom,
    dateTo,
    sortBy,
    page,
    pageSize,
  } = parsed.data;

  const where: Prisma.MarketOfferWhereInput = { userId };

  if (search) {
    where.OR = [
      { marketName: { contains: search, mode: "insensitive" } },
      { location: { contains: search, mode: "insensitive" } },
      { buyerName: { contains: search, mode: "insensitive" } },
      { notes: { contains: search, mode: "insensitive" } },
      { cropProfile: { cropName: { contains: search, mode: "insensitive" } } },
    ];
  }

  if (cropProfileId) {
    where.cropProfileId = cropProfileId;
  }

  if (marketName) {
    where.marketName = { contains: marketName, mode: "insensitive" };
  }

  const start = parseStartOfDay(dateFrom);
  const end = parseEndOfDay(dateTo);
  if (start || end) {
    where.offerDate = {
      ...(start ? { gte: start } : {}),
      ...(end ? { lte: end } : {}),
    };
  }

  let orderBy: Prisma.MarketOfferOrderByWithRelationInput[];
  switch (sortBy) {
    case "price_desc":
      orderBy = [{ offeredPricePerQuintal: "desc" }, { offerDate: "desc" }];
      break;
    case "price_asc":
      orderBy = [{ offeredPricePerQuintal: "asc" }, { offerDate: "desc" }];
      break;
    case "date_asc":
      orderBy = [{ offerDate: "asc" }, { createdAt: "asc" }];
      break;
    case "date_desc":
    default:
      orderBy = [{ offerDate: "desc" }, { createdAt: "desc" }];
      break;
  }

  const [total, marketRows] = await Promise.all([
    prisma.marketOffer.count({ where }),
    prisma.marketOffer.findMany({
      where: { userId },
      select: { marketName: true },
      distinct: ["marketName"],
      orderBy: { marketName: "asc" },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);

  const rows = await prisma.marketOffer.findMany({
    where,
    select: OFFER_SELECT,
    orderBy,
    skip: (safePage - 1) * pageSize,
    take: pageSize,
  });

  return {
    items: rows.map(toOfferDto),
    total,
    page: safePage,
    pageSize,
    totalPages,
    distinctMarkets: marketRows.map((m) => m.marketName),
  };
}

export async function listAllUserOffers(
  userId: string,
): Promise<MarketOfferDto[]> {
  const rows = await prisma.marketOffer.findMany({
    where: { userId },
    select: OFFER_SELECT,
    orderBy: [{ offerDate: "desc" }, { createdAt: "desc" }],
    take: 250,
  });

  return rows.map(toOfferDto);
}

export async function getOfferById(
  userId: string,
  offerId: string,
): Promise<MarketOfferDto> {
  const row = await prisma.marketOffer.findFirst({
    where: { id: offerId, userId },
    select: OFFER_SELECT,
  });

  if (!row) {
    throw new ServiceError(
      "OFFER_NOT_FOUND",
      "Market offer not found.",
      404,
    );
  }

  return toOfferDto(row);
}

export async function createOfferIdempotent(
  userId: string,
  payload: unknown,
): Promise<{ offer: MarketOfferDto; deduplicated: boolean }> {
  const parsed = createOfferSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Please check the highlighted market offer fields.",
      400,
      mapZodIssuesToFieldErrors(parsed.error.issues),
    );
  }

  const { clientSyncId } = parsed.data;
  if (clientSyncId) {
    const existingSync = await prisma.marketOffer.findUnique({
      where: { userId_clientSyncId: { userId, clientSyncId } },
      select: OFFER_SELECT,
    });
    if (existingSync) {
      return { offer: toOfferDto(existingSync), deduplicated: true };
    }
  }

  // Verify associated crop belongs to the authenticated user (IDOR protection)
  const ownedCrop = await prisma.cropProfile.findFirst({
    where: { id: parsed.data.cropProfileId, userId },
    select: { id: true },
  });

  if (!ownedCrop) {
    throw new ServiceError(
      "CROP_NOT_FOUND",
      "Selected crop profile was not found in your account.",
      404,
      { cropProfileId: ["Select one of your saved crop profiles."] },
    );
  }

  try {
    const created = await prisma.marketOffer.create({
      data: {
        userId,
        cropProfileId: ownedCrop.id,
        marketName: parsed.data.marketName,
        location: parsed.data.location,
        buyerName: parsed.data.buyerName ?? null,
        offeredPricePerQuintal: roundMoney(parsed.data.offeredPricePerQuintal),
        availableQuantity: roundQuantity(parsed.data.availableQuantity),
        transportCost: roundMoney(parsed.data.transportCost),
        commissionCost: roundMoney(parsed.data.commissionCost),
        packagingCost: roundMoney(parsed.data.packagingCost),
        loadingCost: roundMoney(parsed.data.loadingCost),
        storageCost: roundMoney(parsed.data.storageCost),
        otherExpenses: roundMoney(parsed.data.otherExpenses),
        offerDate: parsed.data.offerDate,
        dataSource: "USER_ENTERED",
        notes: parsed.data.notes ?? null,
        clientSyncId: clientSyncId ?? null,
      },
      select: OFFER_SELECT,
    });

    return { offer: toOfferDto(created), deduplicated: false };
  } catch (error) {
    if (
      clientSyncId &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const existingSync = await prisma.marketOffer.findUnique({
        where: { userId_clientSyncId: { userId, clientSyncId } },
        select: OFFER_SELECT,
      });
      if (existingSync) {
        return { offer: toOfferDto(existingSync), deduplicated: true };
      }
    }
    throw error;
  }
}

export async function createOffer(
  userId: string,
  payload: unknown,
): Promise<MarketOfferDto> {
  const result = await createOfferIdempotent(userId, payload);
  return result.offer;
}

export async function updateOffer(
  userId: string,
  offerId: string,
  payload: unknown,
): Promise<MarketOfferDto> {
  const parsed = updateOfferSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Please check the highlighted market offer fields.",
      400,
      mapZodIssuesToFieldErrors(parsed.error.issues),
    );
  }

  const existing = await prisma.marketOffer.findFirst({
    where: { id: offerId, userId },
    select: OFFER_SELECT,
  });

  if (!existing) {
    throw new ServiceError(
      "OFFER_NOT_FOUND",
      "Market offer not found.",
      404,
    );
  }

  if (parsed.data.expectedUpdatedAt) {
    const expectedMs = new Date(parsed.data.expectedUpdatedAt).getTime();
    if (Number.isFinite(expectedMs) && existing.updatedAt.getTime() > expectedMs) {
      throw new ServiceError(
        "SYNC_CONFLICT",
        "A newer version of this market offer exists on the server.",
        409,
        undefined,
        { serverRecord: toOfferDto(existing) },
      );
    }
  }

  let targetCropId: string | undefined;
  if (
    parsed.data.cropProfileId !== undefined &&
    parsed.data.cropProfileId !== existing.cropProfileId
  ) {
    const ownedCrop = await prisma.cropProfile.findFirst({
      where: { id: parsed.data.cropProfileId, userId },
      select: { id: true },
    });
    if (!ownedCrop) {
      throw new ServiceError(
        "CROP_NOT_FOUND",
        "Selected crop profile was not found in your account.",
        404,
        { cropProfileId: ["Select one of your saved crop profiles."] },
      );
    }
    targetCropId = ownedCrop.id;
  }

  const data: Prisma.MarketOfferUpdateInput = {};
  if (targetCropId !== undefined) {
    data.cropProfile = { connect: { id: targetCropId } };
  }
  if (parsed.data.marketName !== undefined) data.marketName = parsed.data.marketName;
  if (parsed.data.location !== undefined) data.location = parsed.data.location;
  if (parsed.data.buyerName !== undefined) data.buyerName = parsed.data.buyerName;
  if (parsed.data.offeredPricePerQuintal !== undefined) {
    data.offeredPricePerQuintal = roundMoney(parsed.data.offeredPricePerQuintal);
  }
  if (parsed.data.availableQuantity !== undefined) {
    data.availableQuantity = roundQuantity(parsed.data.availableQuantity);
  }
  if (parsed.data.transportCost !== undefined) {
    data.transportCost = roundMoney(parsed.data.transportCost);
  }
  if (parsed.data.commissionCost !== undefined) {
    data.commissionCost = roundMoney(parsed.data.commissionCost);
  }
  if (parsed.data.packagingCost !== undefined) {
    data.packagingCost = roundMoney(parsed.data.packagingCost);
  }
  if (parsed.data.loadingCost !== undefined) {
    data.loadingCost = roundMoney(parsed.data.loadingCost);
  }
  if (parsed.data.storageCost !== undefined) {
    data.storageCost = roundMoney(parsed.data.storageCost);
  }
  if (parsed.data.otherExpenses !== undefined) {
    data.otherExpenses = roundMoney(parsed.data.otherExpenses);
  }
  if (parsed.data.offerDate !== undefined) {
    data.offerDate = parsed.data.offerDate;
  }
  if (parsed.data.notes !== undefined) data.notes = parsed.data.notes;

  const updated = await prisma.marketOffer.update({
    where: { id: existing.id },
    data,
    select: OFFER_SELECT,
  });

  return toOfferDto(updated);
}

export async function deleteOffer(
  userId: string,
  offerId: string,
): Promise<{ deletedId: string }> {
  const existing = await prisma.marketOffer.findFirst({
    where: { id: offerId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new ServiceError(
      "OFFER_NOT_FOUND",
      "Market offer not found.",
      404,
    );
  }

  await prisma.marketOffer.delete({
    where: { id: existing.id },
  });

  return { deletedId: existing.id };
}
