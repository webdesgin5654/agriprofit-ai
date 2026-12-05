import Decimal from "decimal.js";
import { formatINR, formatQuintals } from "@/lib/format";

export const CALCULATION_VERSION = "1.0.0";
export const EARNINGS_LABEL_BEFORE_PRODUCTION =
  "Net Selling Earnings Before Production Costs";

export class SellingCalculationError extends Error {
  readonly code: string;
  readonly statusCode: number = 400;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SellingCalculationError";
    this.code = code;
  }
}

export interface SellingEngineOfferInput {
  offerId: string;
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
  offerDate: string;
  dataSource: string;
  notes: string | null;
}

export interface CalculatedOfferResult {
  offerId: string;
  marketName: string;
  location: string;
  buyerName: string | null;
  offeredPricePerQuintal: number;
  availableQuantity: number;
  selectedQuantity: number;
  offerDate: string;
  dataSource: string;
  notes: string | null;
  expenses: {
    transportCost: number;
    commissionCost: number;
    packagingCost: number;
    loadingCost: number;
    storageCost: number;
    otherExpenses: number;
  };
  grossRevenue: number;
  totalExpenses: number;
  netSellingEarnings: number;
  netEarningsPerQuintal: number;
  effectiveSellingPricePerQuintal: number;
  exactDecimals: {
    grossRevenue: string;
    totalExpenses: string;
    netSellingEarnings: string;
    netEarningsPerQuintal: string;
  };
  eligible: boolean;
  eligibilityStatus: "ELIGIBLE" | "INSUFFICIENT_STOCK";
  ineligibilityReason: string | null;
  isNegativeNetEarnings: boolean;
  rank: number | null;
  rankTag: "BEST" | "SECOND_BEST" | "LOWEST" | "RANKED" | "INELIGIBLE";
  earningsLabel: string;
}

export interface ComparisonEngineOutput {
  calculationVersion: string;
  selectedQuantity: number;
  earningsLabel: string;
  eligibleOffers: CalculatedOfferResult[];
  ineligibleOffers: CalculatedOfferResult[];
  allOffers: CalculatedOfferResult[];
  bestOffer: CalculatedOfferResult | null;
  secondBestOffer: CalculatedOfferResult | null;
  lowestOffer: CalculatedOfferResult | null;
  hasTieAtTop: boolean;
  allEligibleNegative: boolean;
  advantageOverNext: number;
  spreadVsLowest: number;
  estimatedProductionProfit: number | null;
}

export interface SimulationEngineOutput {
  calculationVersion: string;
  selectedQuantity: number;
  earningsLabel: string;
  original: CalculatedOfferResult;
  simulated: CalculatedOfferResult;
  deltas: {
    grossRevenueDelta: number;
    totalExpensesDelta: number;
    netSellingEarningsDelta: number;
    netEarningsPerQuintalDelta: number;
  };
}

export interface SellingRecommendation {
  status: "RECOMMENDED" | "TIE" | "ALL_NEGATIVE" | "NO_ELIGIBLE_OFFERS";
  headline: string;
  summary: string;
  reasons: string[];
  guidanceSteps: string[];
  bestMarketName: string | null;
  recommendedOfferId: string | null;
  advantageOverNext: number;
  isProfitable: boolean;
  disclaimer: string;
}

const DATA_DISCLAIMER =
  "Calculated deterministically from user-entered crop quantities, buyer price quotes, and selling expenses. Does not represent guaranteed profits, live mandi prices, or buyer commitments.";

function toDecimal(value: number | string, label: string): Decimal {
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new SellingCalculationError(
      "INVALID_NUMBER",
      `${label} must be a finite number.`,
    );
  }
  try {
    return new Decimal(value);
  } catch {
    throw new SellingCalculationError(
      "INVALID_NUMBER",
      `${label} must be a valid decimal number.`,
    );
  }
}

function assertNonNegative(dec: Decimal, label: string): void {
  if (dec.lt(0)) {
    throw new SellingCalculationError(
      "NEGATIVE_VALUE",
      `${label} cannot be negative.`,
    );
  }
}

export function roundInrDecimal(dec: Decimal): Decimal {
  return dec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function toInrNumber(dec: Decimal): number {
  return roundInrDecimal(dec).toNumber();
}

export function calculateOfferOutcomePure(
  offer: SellingEngineOfferInput,
  selectedQuantity: number,
  options: { requireSufficientStock?: boolean } = {},
): CalculatedOfferResult {
  const qtyDec = toDecimal(selectedQuantity, "Selected quantity");
  if (qtyDec.lte(0)) {
    throw new SellingCalculationError(
      "INVALID_QUANTITY",
      "Selling quantity must be greater than 0 quintals.",
    );
  }

  const priceDec = toDecimal(
    offer.offeredPricePerQuintal,
    "Offered price per quintal",
  );
  assertNonNegative(priceDec, "Offered price per quintal");

  const availDec = toDecimal(offer.availableQuantity, "Available quantity");
  if (availDec.lte(0)) {
    throw new SellingCalculationError(
      "INVALID_QUANTITY",
      "Offer available quantity must be greater than 0 quintals.",
    );
  }

  const transportDec = toDecimal(offer.transportCost, "Transportation expense");
  const commissionDec = toDecimal(offer.commissionCost, "Commission");
  const packagingDec = toDecimal(offer.packagingCost, "Packaging expense");
  const loadingDec = toDecimal(offer.loadingCost, "Loading expense");
  const storageDec = toDecimal(offer.storageCost, "Storage expense");
  const otherDec = toDecimal(offer.otherExpenses, "Other expenses");

  assertNonNegative(transportDec, "Transportation expense");
  assertNonNegative(commissionDec, "Commission");
  assertNonNegative(packagingDec, "Packaging expense");
  assertNonNegative(loadingDec, "Loading expense");
  assertNonNegative(storageDec, "Storage expense");
  assertNonNegative(otherDec, "Other expenses");

  const hasSufficientStock = availDec.gte(qtyDec);
  if (!hasSufficientStock && options.requireSufficientStock) {
    throw new SellingCalculationError(
      "INSUFFICIENT_AVAILABLE_QUANTITY",
      `Selected quantity (${toInrNumber(qtyDec)} qtl) exceeds available quantity (${toInrNumber(availDec)} qtl) for ${offer.marketName}.`,
    );
  }

  // Formula 1: Gross Revenue = Quantity * Offered Price Per Quintal
  const grossDec = qtyDec.mul(priceDec);

  // Formula 2: Total Expenses = Transport + Commission + Packaging + Loading + Storage + Other
  const totalExpensesDec = transportDec
    .plus(commissionDec)
    .plus(packagingDec)
    .plus(loadingDec)
    .plus(storageDec)
    .plus(otherDec);

  // Formula 3: Net Selling Earnings = Gross Revenue - Total Expenses
  const netEarningsDec = grossDec.minus(totalExpensesDec);

  // Formula 4 & 5: Net Earnings Per Quintal / Effective Selling Price Per Quintal
  const netPerQuintalDec = qtyDec.gt(0)
    ? netEarningsDec.div(qtyDec)
    : new Decimal(0);

  const netRounded = toInrNumber(netEarningsDec);

  return {
    offerId: offer.offerId,
    marketName: offer.marketName,
    location: offer.location,
    buyerName: offer.buyerName,
    offeredPricePerQuintal: toInrNumber(priceDec),
    availableQuantity: toInrNumber(availDec),
    selectedQuantity: toInrNumber(qtyDec),
    offerDate: offer.offerDate,
    dataSource: offer.dataSource,
    notes: offer.notes,
    expenses: {
      transportCost: toInrNumber(transportDec),
      commissionCost: toInrNumber(commissionDec),
      packagingCost: toInrNumber(packagingDec),
      loadingCost: toInrNumber(loadingDec),
      storageCost: toInrNumber(storageDec),
      otherExpenses: toInrNumber(otherDec),
    },
    grossRevenue: toInrNumber(grossDec),
    totalExpenses: toInrNumber(totalExpensesDec),
    netSellingEarnings: netRounded,
    netEarningsPerQuintal: toInrNumber(netPerQuintalDec),
    effectiveSellingPricePerQuintal: toInrNumber(netPerQuintalDec),
    exactDecimals: {
      grossRevenue: grossDec.toString(),
      totalExpenses: totalExpensesDec.toString(),
      netSellingEarnings: netEarningsDec.toString(),
      netEarningsPerQuintal: netPerQuintalDec.toString(),
    },
    eligible: hasSufficientStock,
    eligibilityStatus: hasSufficientStock ? "ELIGIBLE" : "INSUFFICIENT_STOCK",
    ineligibilityReason: hasSufficientStock
      ? null
      : `Available offer quantity (${toInrNumber(availDec)} qtl) is less than selected selling quantity (${toInrNumber(qtyDec)} qtl).`,
    isNegativeNetEarnings: netEarningsDec.lt(0),
    rank: null,
    rankTag: hasSufficientStock ? "RANKED" : "INELIGIBLE",
    earningsLabel: EARNINGS_LABEL_BEFORE_PRODUCTION,
  };
}

export function compareCalculatedOffersPure(params: {
  offers: SellingEngineOfferInput[];
  selectedQuantity: number;
  productionCostTotal?: number | null;
}): ComparisonEngineOutput {
  const { offers, selectedQuantity, productionCostTotal } = params;

  if (offers.length === 0) {
    throw new SellingCalculationError(
      "NO_OFFERS_SELECTED",
      "Select at least one market offer to compare.",
    );
  }

  const calculated = offers.map((offer) =>
    calculateOfferOutcomePure(offer, selectedQuantity, {
      requireSufficientStock: false,
    }),
  );

  const eligibleRaw = calculated.filter((item) => item.eligible);
  const ineligible = calculated.filter((item) => !item.eligible);

  eligibleRaw.sort((a, b) => {
    const netDiff = new Decimal(b.exactDecimals.netSellingEarnings).comparedTo(
      new Decimal(a.exactDecimals.netSellingEarnings),
    );
    if (netDiff !== 0) return netDiff;

    const expDiff = new Decimal(a.exactDecimals.totalExpenses).comparedTo(
      new Decimal(b.exactDecimals.totalExpenses),
    );
    if (expDiff !== 0) return expDiff;

    const priceDiff = b.offeredPricePerQuintal - a.offeredPricePerQuintal;
    if (priceDiff !== 0) return priceDiff;

    return a.marketName.localeCompare(b.marketName);
  });

  const eligibleOffers = eligibleRaw.map((item, idx) => {
    let rankTag: CalculatedOfferResult["rankTag"] = "RANKED";
    if (idx === 0) rankTag = "BEST";
    else if (idx === 1 && eligibleRaw.length >= 2) rankTag = "SECOND_BEST";
    if (eligibleRaw.length >= 3 && idx === eligibleRaw.length - 1) {
      rankTag = "LOWEST";
    } else if (eligibleRaw.length === 2 && idx === 1) {
      rankTag = "SECOND_BEST";
    }
    return {
      ...item,
      rank: idx + 1,
      rankTag,
    };
  });

  const bestOffer = eligibleOffers[0] ?? null;
  const secondBestOffer = eligibleOffers[1] ?? null;
  const lowestOffer =
    eligibleOffers.length >= 2
      ? eligibleOffers[eligibleOffers.length - 1] ?? null
      : null;

  const hasTieAtTop =
    Boolean(bestOffer && secondBestOffer) &&
    new Decimal(bestOffer!.exactDecimals.netSellingEarnings).equals(
      new Decimal(secondBestOffer!.exactDecimals.netSellingEarnings),
    );

  const allEligibleNegative =
    eligibleOffers.length > 0 &&
    eligibleOffers.every((item) => item.isNegativeNetEarnings);

  const advantageOverNext =
    bestOffer && secondBestOffer
      ? toInrNumber(
          new Decimal(bestOffer.exactDecimals.netSellingEarnings).minus(
            new Decimal(secondBestOffer.exactDecimals.netSellingEarnings),
          ),
        )
      : 0;

  const spreadVsLowest =
    bestOffer && lowestOffer
      ? toInrNumber(
          new Decimal(bestOffer.exactDecimals.netSellingEarnings).minus(
            new Decimal(lowestOffer.exactDecimals.netSellingEarnings),
          ),
        )
      : 0;

  let estimatedProductionProfit: number | null = null;
  if (
    bestOffer &&
    productionCostTotal !== null &&
    productionCostTotal !== undefined &&
    Number.isFinite(productionCostTotal)
  ) {
    estimatedProductionProfit = toInrNumber(
      new Decimal(bestOffer.exactDecimals.netSellingEarnings).minus(
        new Decimal(productionCostTotal),
      ),
    );
  }

  return {
    calculationVersion: CALCULATION_VERSION,
    selectedQuantity: toInrNumber(toDecimal(selectedQuantity, "Selected quantity")),
    earningsLabel: EARNINGS_LABEL_BEFORE_PRODUCTION,
    eligibleOffers,
    ineligibleOffers: ineligible,
    allOffers: [...eligibleOffers, ...ineligible],
    bestOffer,
    secondBestOffer,
    lowestOffer,
    hasTieAtTop,
    allEligibleNegative,
    advantageOverNext,
    spreadVsLowest,
    estimatedProductionProfit,
  };
}

export function simulateOfferScenarioPure(params: {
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
  const { baseOffer, selectedQuantity, overrides } = params;

  const original = calculateOfferOutcomePure(baseOffer, selectedQuantity, {
    requireSufficientStock: true,
  });

  const simulatedOfferInput: SellingEngineOfferInput = {
    ...baseOffer,
    offeredPricePerQuintal: overrides.offeredPricePerQuintal,
    transportCost: overrides.transportCost,
    commissionCost: overrides.commissionCost,
    packagingCost: overrides.packagingCost,
    loadingCost: overrides.loadingCost,
    storageCost: overrides.storageCost,
    otherExpenses: overrides.otherExpenses,
  };

  const simulated = calculateOfferOutcomePure(
    simulatedOfferInput,
    selectedQuantity,
    { requireSufficientStock: true },
  );

  const grossDelta = toInrNumber(
    new Decimal(simulated.exactDecimals.grossRevenue).minus(
      new Decimal(original.exactDecimals.grossRevenue),
    ),
  );
  const expDelta = toInrNumber(
    new Decimal(simulated.exactDecimals.totalExpenses).minus(
      new Decimal(original.exactDecimals.totalExpenses),
    ),
  );
  const netDelta = toInrNumber(
    new Decimal(simulated.exactDecimals.netSellingEarnings).minus(
      new Decimal(original.exactDecimals.netSellingEarnings),
    ),
  );
  const perQtlDelta = toInrNumber(
    new Decimal(simulated.exactDecimals.netEarningsPerQuintal).minus(
      new Decimal(original.exactDecimals.netEarningsPerQuintal),
    ),
  );

  return {
    calculationVersion: CALCULATION_VERSION,
    selectedQuantity: original.selectedQuantity,
    earningsLabel: EARNINGS_LABEL_BEFORE_PRODUCTION,
    original: { ...original, rank: 1, rankTag: "BEST" },
    simulated: { ...simulated, rank: 1, rankTag: "BEST" },
    deltas: {
      grossRevenueDelta: grossDelta,
      totalExpensesDelta: expDelta,
      netSellingEarningsDelta: netDelta,
      netEarningsPerQuintalDelta: perQtlDelta,
    },
  };
}

export function buildSellingRecommendationPure(params: {
  cropName: string;
  comparison: ComparisonEngineOutput;
}): SellingRecommendation {
  const { cropName, comparison } = params;
  const {
    selectedQuantity,
    eligibleOffers,
    ineligibleOffers,
    bestOffer,
    secondBestOffer,
    hasTieAtTop,
    allEligibleNegative,
    advantageOverNext,
  } = comparison;

  if (!bestOffer || eligibleOffers.length === 0) {
    return {
      status: "NO_ELIGIBLE_OFFERS",
      headline: "No eligible market offer can fulfill the selected quantity.",
      summary: `None of the selected offers have enough available stock for ${formatQuintals(selectedQuantity)} of ${cropName}.`,
      reasons: ineligibleOffers.map(
        (offer) =>
          `${offer.marketName}: ${offer.ineligibilityReason ?? "Insufficient available quantity."}`,
      ),
      guidanceSteps: [
        "Lower the selling quantity to fit within an offer's available quantity.",
        "Record a new market offer with sufficient capacity in Market Offers.",
      ],
      bestMarketName: null,
      recommendedOfferId: null,
      advantageOverNext: 0,
      isProfitable: false,
      disclaimer: DATA_DISCLAIMER,
    };
  }

  if (allEligibleNegative) {
    return {
      status: "ALL_NEGATIVE",
      headline:
        "All available options produce negative net selling earnings before production costs.",
      summary: `For ${formatQuintals(selectedQuantity)} of ${cropName}, every eligible offer leaves negative net selling earnings after subtracting recorded expenses. Even the highest-ranked option (${bestOffer.marketName}) yields ${formatINR(bestOffer.netSellingEarnings)}.`,
      reasons: [
        `Highest-ranked option (${bestOffer.marketName}): Gross Revenue ${formatINR(bestOffer.grossRevenue)} minus Total Expenses ${formatINR(bestOffer.totalExpenses)} = ${formatINR(bestOffer.netSellingEarnings)} (${formatINR(bestOffer.netEarningsPerQuintal)}/qtl).`,
        secondBestOffer
          ? `It loses ${formatINR(Math.abs(advantageOverNext))} less than the next eligible option (${secondBestOffer.marketName}, ${formatINR(secondBestOffer.netSellingEarnings)}).`
          : "No other eligible offer was compared.",
      ],
      guidanceSteps: [
        "Review transportation, commission, packaging, and loading expenses to verify whether costs were overstated or can be reduced.",
        "Seek additional buyer quotes or delay sale if storage conditions allow, without assuming future price increases.",
      ],
      bestMarketName: bestOffer.marketName,
      recommendedOfferId: bestOffer.offerId,
      advantageOverNext,
      isProfitable: false,
      disclaimer: DATA_DISCLAIMER,
    };
  }

  if (hasTieAtTop && secondBestOffer) {
    const reasons = [
      `Equal Net Selling Earnings: ${bestOffer.marketName} and ${secondBestOffer.marketName} both calculate to ${formatINR(bestOffer.netSellingEarnings)} (${formatINR(bestOffer.netEarningsPerQuintal)}/qtl) before production costs.`,
      `${bestOffer.marketName}: Gross Revenue ${formatINR(bestOffer.grossRevenue)} − Expenses ${formatINR(bestOffer.totalExpenses)}.`,
      `${secondBestOffer.marketName}: Gross Revenue ${formatINR(secondBestOffer.grossRevenue)} − Expenses ${formatINR(secondBestOffer.totalExpenses)}.`,
    ];

    if (ineligibleOffers.length > 0) {
      reasons.push(
        `${ineligibleOffers.length} offer(s) were marked ineligible because their available quantity is below ${formatQuintals(selectedQuantity)}.`,
      );
    }

    return {
      status: "TIE",
      headline: `Tie between ${bestOffer.marketName} and ${secondBestOffer.marketName} at ${formatINR(bestOffer.netSellingEarnings)}`,
      summary: `Both markets yield identical net selling earnings before production costs for ${formatQuintals(selectedQuantity)} of ${cropName}. Difference between top two offers: ${formatINR(0)}.`,
      reasons,
      guidanceSteps: [
        "Compare payment terms, weighing transparency, and travel time between the tied buyers.",
        "Verify whether transport or loading expenses can be negotiated lower at either market.",
      ],
      bestMarketName: bestOffer.marketName,
      recommendedOfferId: bestOffer.offerId,
      advantageOverNext: 0,
      isProfitable: bestOffer.netSellingEarnings > 0,
      disclaimer: DATA_DISCLAIMER,
    };
  }

  const reasons = [
    `Ranks #1 among ${eligibleOffers.length} eligible offer(s) with the highest calculated Net Selling Earnings Before Production Costs of ${formatINR(bestOffer.netSellingEarnings)} (${formatINR(bestOffer.netEarningsPerQuintal)}/qtl).`,
    `Gross Revenue: ${formatINR(bestOffer.grossRevenue)} (${formatQuintals(selectedQuantity)} × ${formatINR(bestOffer.offeredPricePerQuintal)}/qtl) minus Total Expenses: ${formatINR(bestOffer.totalExpenses)}.`,
  ];

  if (secondBestOffer) {
    reasons.push(
      `Outperforms second-best option (${secondBestOffer.marketName} at ${formatINR(secondBestOffer.netSellingEarnings)}) by ${formatINR(advantageOverNext)}.`,
    );
  }

  if (ineligibleOffers.length > 0) {
    reasons.push(
      `${ineligibleOffers.length} offer(s) could not fulfill ${formatQuintals(selectedQuantity)} and were excluded from top ranking.`,
    );
  }

  return {
    status: "RECOMMENDED",
    headline: `${bestOffer.marketName} ranks #1 with ${formatINR(bestOffer.netSellingEarnings)} net selling earnings`,
    summary: secondBestOffer
      ? `For ${formatQuintals(selectedQuantity)} of ${cropName}, ${bestOffer.marketName} leaves ${formatINR(advantageOverNext)} more than ${secondBestOffer.marketName} before production costs.`
      : `For ${formatQuintals(selectedQuantity)} of ${cropName}, ${bestOffer.marketName} calculates to ${formatINR(bestOffer.netSellingEarnings)} before production costs.`,
    reasons,
    guidanceSteps: [
      "Verify quoted rate, moisture/quality deductions, and weighing rules directly with the buyer before dispatch.",
      "Keep written receipts for transport, commission, and loading expenses to compare against your estimate.",
    ],
    bestMarketName: bestOffer.marketName,
    recommendedOfferId: bestOffer.offerId,
    advantageOverNext,
    isProfitable: bestOffer.netSellingEarnings > 0,
    disclaimer: DATA_DISCLAIMER,
  };
}
