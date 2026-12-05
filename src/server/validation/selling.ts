import { z } from "zod";

function nonNegativeDecimalInput(label: string) {
  return z.coerce
    .number({ error: `${label} must be a valid number.` })
    .finite(`${label} must be a finite number.`)
    .min(0, `${label} cannot be negative.`)
    .max(100000000, `${label} exceeds supported limit.`);
}

export const selectedQuantitySchema = z.coerce
  .number({ error: "Selling quantity must be a valid number." })
  .finite("Selling quantity must be a finite number.")
  .positive("Selling quantity must be greater than 0 quintals.")
  .max(100000, "Selling quantity cannot exceed 100,000 quintals.");

export const compareOffersSchema = z.object({
  cropProfileId: z
    .string({ error: "Select a crop profile." })
    .trim()
    .min(1, "Select a crop profile.")
    .max(64, "Invalid crop profile identifier."),
  selectedQuantity: selectedQuantitySchema,
  offerIds: z
    .array(z.string().trim().min(1).max(64))
    .min(1, "Select at least one market offer to compare.")
    .max(20, "You can compare up to 20 market offers at once.")
    .transform((ids) => Array.from(new Set(ids))),
});

export const simulationOverridesSchema = z.object({
  offeredPricePerQuintal: nonNegativeDecimalInput("Offered price per quintal"),
  transportCost: nonNegativeDecimalInput("Transportation expense"),
  commissionCost: nonNegativeDecimalInput("Commission"),
  packagingCost: nonNegativeDecimalInput("Packaging expense"),
  loadingCost: nonNegativeDecimalInput("Loading expense"),
  storageCost: nonNegativeDecimalInput("Storage expense"),
  otherExpenses: nonNegativeDecimalInput("Other expenses"),
});

export const simulateOfferSchema = z.object({
  cropProfileId: z
    .string({ error: "Select a crop profile." })
    .trim()
    .min(1, "Select a crop profile.")
    .max(64, "Invalid crop profile identifier."),
  offerId: z
    .string({ error: "Select a market offer to simulate." })
    .trim()
    .min(1, "Select a market offer to simulate.")
    .max(64, "Invalid market offer identifier."),
  selectedQuantity: selectedQuantitySchema,
  overrides: simulationOverridesSchema,
});

export const saveSellingAnalysisSchema = z
  .object({
    cropProfileId: z
      .string({ error: "Select a crop profile." })
      .trim()
      .min(1, "Select a crop profile.")
      .max(64, "Invalid crop profile identifier."),
    selectedQuantity: selectedQuantitySchema,
    title: z
      .string()
      .trim()
      .max(120, "Analysis title must be 120 characters or fewer.")
      .optional(),
    scenarioType: z.enum(["COMPARISON", "WHAT_IF"]).default("COMPARISON"),
    offerIds: z
      .array(z.string().trim().min(1).max(64))
      .min(1, "Select at least one market offer.")
      .max(20, "You can save up to 20 offers per comparison.")
      .transform((ids) => Array.from(new Set(ids)))
      .optional(),
    simulatedOffer: z
      .object({
        offerId: z.string().trim().min(1).max(64),
        overrides: simulationOverridesSchema,
      })
      .optional(),
    clientSyncId: z
      .string()
      .trim()
      .min(8)
      .max(64)
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.scenarioType === "COMPARISON") {
      if (!data.offerIds || data.offerIds.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["offerIds"],
          message: "Select at least one market offer to save.",
        });
      }
    } else if (data.scenarioType === "WHAT_IF") {
      if (!data.simulatedOffer) {
        ctx.addIssue({
          code: "custom",
          path: ["simulatedOffer"],
          message: "Provide simulated offer parameters to save a What-if analysis.",
        });
      }
    }
  });

export type CompareOffersInput = z.infer<typeof compareOffersSchema>;
export type SimulateOfferInput = z.infer<typeof simulateOfferSchema>;
export type SimulationOverridesInput = z.infer<typeof simulationOverridesSchema>;
export type SaveSellingAnalysisInput = z.infer<typeof saveSellingAnalysisSchema>;
