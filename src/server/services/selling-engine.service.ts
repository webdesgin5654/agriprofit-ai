import Decimal from "decimal.js";
import { ServiceError } from "@/server/services/errors";
import {
  CALCULATION_VERSION,
  EARNINGS_LABEL_BEFORE_PRODUCTION,
  SellingCalculationError,
  calculateOfferOutcomePure,
  compareCalculatedOffersPure,
  simulateOfferScenarioPure,
  type CalculatedOfferResult,
  type ComparisonEngineOutput,
  type SellingEngineOfferInput,
  type SimulationEngineOutput,
} from "@/lib/finance/selling-calculator";

export {
  CALCULATION_VERSION,
  EARNINGS_LABEL_BEFORE_PRODUCTION,
  type CalculatedOfferResult,
  type ComparisonEngineOutput,
  type SellingEngineOfferInput,
  type SimulationEngineOutput,
};

export function roundInrDecimal(dec: Decimal): Decimal {
  return dec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function toInrNumber(dec: Decimal): number {
  return roundInrDecimal(dec).toNumber();
}

export function calculateOfferOutcome(
  offer: SellingEngineOfferInput,
  selectedQuantity: number,
  options: { requireSufficientStock?: boolean } = {},
): CalculatedOfferResult {
  try {
    return calculateOfferOutcomePure(offer, selectedQuantity, options);
  } catch (error) {
    if (error instanceof SellingCalculationError) {
      throw new ServiceError(error.code, error.message, error.statusCode);
    }
    throw error;
  }
}

export function compareCalculatedOffers(params: {
  offers: SellingEngineOfferInput[];
  selectedQuantity: number;
  productionCostTotal?: number | null;
}): ComparisonEngineOutput {
  try {
    return compareCalculatedOffersPure(params);
  } catch (error) {
    if (error instanceof SellingCalculationError) {
      throw new ServiceError(error.code, error.message, error.statusCode);
    }
    throw error;
  }
}

export function simulateOfferScenario(params: {
  baseOffer: SellingEngineOfferInput;
  selectedQuantity: number;
  overrides: {
    offeredPricePerQuintal: number;
    transportCost: number;
    commissionCost: number;
    packagingCost: number;
    loadingCost: number;
    storageCost: number;
    otherExpenses: number;
  };
}): SimulationEngineOutput {
  try {
    return simulateOfferScenarioPure(params);
  } catch (error) {
    if (error instanceof SellingCalculationError) {
      throw new ServiceError(error.code, error.message, error.statusCode);
    }
    throw error;
  }
}
