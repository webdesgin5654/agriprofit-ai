export type AiExplanationStatus =
  | "NOT_REQUESTED"
  | "GENERATED"
  | "UNAVAILABLE";

export interface SellingExplanationSummary {
  status: AiExplanationStatus;
  recommendedReason: string;
  expenseDrivers: string[];
  costSavingOpportunities: string[];
  risksAndUncertainties: string[];
  practicalNextSteps: string[];
  availabilityMessage?: string;
}
