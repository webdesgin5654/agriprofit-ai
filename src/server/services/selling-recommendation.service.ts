import {
  buildSellingRecommendationPure,
  type ComparisonEngineOutput,
  type SellingRecommendation,
} from "@/lib/finance/selling-calculator";

export type { SellingRecommendation };

export function buildSellingRecommendation(params: {
  cropName: string;
  comparison: ComparisonEngineOutput;
}): SellingRecommendation {
  return buildSellingRecommendationPure(params);
}
