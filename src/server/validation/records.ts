import { z } from "zod";

export const recordsQuerySchema = z.object({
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
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export type RecordsQueryInput = z.infer<typeof recordsQuerySchema>;
