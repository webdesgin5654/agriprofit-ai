import { z } from "zod";

export const advisorRequestSchema = z.object({
  analysisId: z
    .string({ error: "Select a saved selling analysis." })
    .trim()
    .min(1, "Select a saved selling analysis.")
    .max(64, "Invalid analysis identifier."),
  language: z.enum(["en", "hi"]).default("en"),
  mode: z.enum(["auto", "rule_based", "gemini"]).default("auto"),
  question: z
    .string()
    .trim()
    .max(500, "Question must be 500 characters or fewer.")
    .nullable()
    .optional()
    .transform((val) => {
      if (!val || val.length === 0) return null;
      return val;
    }),
});

export const advisorQuerySchema = z.object({
  analysisId: z.string().trim().max(64).optional(),
  language: z.enum(["en", "hi"]).default("en"),
});

export type AdvisorRequestInput = z.infer<typeof advisorRequestSchema>;
