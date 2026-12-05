import { z } from "zod";

export const PRODUCTION_SEASONS = [
  "Kharif",
  "Rabi",
  "Zaid",
  "Perennial",
  "Other",
] as const;

export type ProductionSeason = (typeof PRODUCTION_SEASONS)[number];

function parseOptionalNullableString(maxLen: number, label: string) {
  return z
    .string()
    .trim()
    .max(maxLen, `${label} must be ${maxLen} characters or fewer.`)
    .nullable()
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      if (val === null || val.length === 0) return null;
      return val;
    });
}

export function parseDateInput(
  raw: unknown,
): { ok: true; value: Date | null } | { ok: false } {
  if (raw === null || raw === undefined || raw === "") {
    return { ok: true, value: null };
  }
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime())
      ? { ok: false }
      : { ok: true, value: raw };
  }
  if (typeof raw !== "string") {
    return { ok: false };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  const isoCandidate = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T00:00:00.000Z`
    : trimmed;
  const parsed = new Date(isoCandidate);
  if (Number.isNaN(parsed.getTime())) {
    return { ok: false };
  }
  return { ok: true, value: parsed };
}

const optionalHarvestDateSchema = z
  .union([z.string(), z.date()])
  .nullable()
  .optional()
  .transform((val, ctx) => {
    if (val === undefined) return undefined;
    const parsed = parseDateInput(val);
    if (!parsed.ok) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid harvest date.",
      });
      return z.NEVER;
    }
    return parsed.value;
  });

const optionalProductionCostSchema = z
  .union([z.number(), z.string()])
  .nullable()
  .optional()
  .transform((val, ctx) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (trimmed.length === 0) return null;
      const num = Number(trimmed);
      if (!Number.isFinite(num) || num < 0 || num > 100000000) {
        ctx.addIssue({
          code: "custom",
          message: "Total production cost must be between ₹0 and ₹10,00,00,000.",
        });
        return z.NEVER;
      }
      return num;
    }
    if (!Number.isFinite(val) || val < 0 || val > 100000000) {
      ctx.addIssue({
        code: "custom",
        message: "Total production cost must be between ₹0 and ₹10,00,00,000.",
      });
      return z.NEVER;
    }
    return val;
  });

export const createCropSchema = z.object({
  cropName: z
    .string({ error: "Crop name is required." })
    .trim()
    .min(2, "Crop name must be at least 2 characters.")
    .max(80, "Crop name must be 80 characters or fewer."),
  variety: parseOptionalNullableString(80, "Variety"),
  quantityQuintals: z.coerce
    .number({ error: "Quantity in quintals must be a valid number." })
    .finite("Quantity must be a finite number.")
    .positive("Quantity must be greater than 0 quintals.")
    .max(100000, "Quantity cannot exceed 100,000 quintals."),
  productionSeason: z.enum(PRODUCTION_SEASONS, {
    error: "Select a valid production season.",
  }),
  harvestDate: optionalHarvestDateSchema,
  productionCostTotal: optionalProductionCostSchema,
  notes: parseOptionalNullableString(1000, "Notes"),
  clientSyncId: z.string().trim().min(8).max(64).optional(),
});

export const updateCropSchema = createCropSchema
  .omit({ clientSyncId: true })
  .partial()
  .extend({
    expectedUpdatedAt: z.string().datetime().optional(),
  })
  .refine(
    (data) =>
      Object.entries(data).some(
        ([k, v]) => k !== "expectedUpdatedAt" && v !== undefined,
      ),
    {
      message: "Provide at least one field to update.",
    },
  );

export const cropQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  season: z
    .string()
    .trim()
    .optional()
    .transform((v) =>
      v && v !== "ALL" && (PRODUCTION_SEASONS as readonly string[]).includes(v)
        ? (v as ProductionSeason)
        : undefined,
    ),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export type CreateCropInput = z.infer<typeof createCropSchema>;
export type UpdateCropInput = z.infer<typeof updateCropSchema>;
export type CropQueryInput = z.infer<typeof cropQuerySchema>;
