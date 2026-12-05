import { z } from "zod";
import { parseDateInput } from "@/server/validation/crop";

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

function moneyField(label: string) {
  return z.coerce
    .number({ error: `${label} must be a valid number.` })
    .finite(`${label} must be a finite number.`)
    .min(0, `${label} cannot be negative.`)
    .max(10000000, `${label} is too large.`)
    .default(0);
}

const offerDateSchema = z
  .union([z.string(), z.date()])
  .optional()
  .transform((val, ctx) => {
    if (val === undefined || val === "") {
      return new Date();
    }
    const parsed = parseDateInput(val);
    if (!parsed.ok || !parsed.value) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid offer date.",
      });
      return z.NEVER;
    }
    return parsed.value;
  });

const optionalUpdateOfferDateSchema = z
  .union([z.string(), z.date()])
  .optional()
  .transform((val, ctx) => {
    if (val === undefined) return undefined;
    if (val === "") {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid offer date.",
      });
      return z.NEVER;
    }
    const parsed = parseDateInput(val);
    if (!parsed.ok || !parsed.value) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid offer date.",
      });
      return z.NEVER;
    }
    return parsed.value;
  });

export const OFFER_SORT_OPTIONS = [
  "date_desc",
  "date_asc",
  "price_desc",
  "price_asc",
] as const;

export type OfferSortOption = (typeof OFFER_SORT_OPTIONS)[number];

export const createOfferSchema = z.object({
  cropProfileId: z
    .string({ error: "Select an associated crop profile." })
    .trim()
    .min(1, "Select an associated crop profile.")
    .max(64, "Invalid crop profile identifier."),
  marketName: z
    .string({ error: "Market name is required." })
    .trim()
    .min(2, "Market name must be at least 2 characters.")
    .max(100, "Market name must be 100 characters or fewer."),
  location: z
    .string({ error: "Market location is required." })
    .trim()
    .min(2, "Market location must be at least 2 characters.")
    .max(120, "Market location must be 120 characters or fewer."),
  buyerName: parseOptionalNullableString(100, "Buyer name"),
  offeredPricePerQuintal: z.coerce
    .number({ error: "Offered price per quintal must be a valid number." })
    .finite("Offered price must be a finite number.")
    .positive("Offered price must be greater than ₹0 per quintal.")
    .max(1000000, "Offered price cannot exceed ₹10,00,000 per quintal."),
  availableQuantity: z.coerce
    .number({ error: "Available quantity must be a valid number." })
    .finite("Available quantity must be a finite number.")
    .positive("Available quantity must be greater than 0 quintals.")
    .max(100000, "Available quantity cannot exceed 100,000 quintals."),
  transportCost: moneyField("Transportation expense"),
  commissionCost: moneyField("Commission"),
  packagingCost: moneyField("Packaging expense"),
  loadingCost: moneyField("Loading expense"),
  storageCost: moneyField("Storage expense"),
  otherExpenses: moneyField("Other expenses"),
  offerDate: offerDateSchema,
  notes: parseOptionalNullableString(1000, "Offer notes"),
  clientSyncId: z.string().trim().min(8).max(64).optional(),
});

export const updateOfferSchema = z
  .object({
    cropProfileId: z
      .string()
      .trim()
      .min(1, "Select an associated crop profile.")
      .max(64, "Invalid crop profile identifier.")
      .optional(),
    marketName: z
      .string()
      .trim()
      .min(2, "Market name must be at least 2 characters.")
      .max(100, "Market name must be 100 characters or fewer.")
      .optional(),
    location: z
      .string()
      .trim()
      .min(2, "Market location must be at least 2 characters.")
      .max(120, "Market location must be 120 characters or fewer.")
      .optional(),
    buyerName: parseOptionalNullableString(100, "Buyer name"),
    offeredPricePerQuintal: z.coerce
      .number({ error: "Offered price per quintal must be a valid number." })
      .finite("Offered price must be a finite number.")
      .positive("Offered price must be greater than ₹0 per quintal.")
      .max(1000000, "Offered price cannot exceed ₹10,00,000 per quintal.")
      .optional(),
    availableQuantity: z.coerce
      .number({ error: "Available quantity must be a valid number." })
      .finite("Available quantity must be a finite number.")
      .positive("Available quantity must be greater than 0 quintals.")
      .max(100000, "Available quantity cannot exceed 100,000 quintals.")
      .optional(),
    transportCost: moneyField("Transportation expense").optional(),
    commissionCost: moneyField("Commission").optional(),
    packagingCost: moneyField("Packaging expense").optional(),
    loadingCost: moneyField("Loading expense").optional(),
    storageCost: moneyField("Storage expense").optional(),
    otherExpenses: moneyField("Other expenses").optional(),
    offerDate: optionalUpdateOfferDateSchema,
    notes: parseOptionalNullableString(1000, "Offer notes"),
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

export const offerQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  cropProfileId: z
    .string()
    .trim()
    .max(64)
    .optional()
    .transform((v) => (v && v !== "ALL" && v.length > 0 ? v : undefined)),
  marketName: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v && v !== "ALL" && v.length > 0 ? v : undefined)),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
  sortBy: z.enum(OFFER_SORT_OPTIONS).default("date_desc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export type CreateOfferInput = z.infer<typeof createOfferSchema>;
export type UpdateOfferInput = z.infer<typeof updateOfferSchema>;
export type OfferQueryInput = z.infer<typeof offerQuerySchema>;
