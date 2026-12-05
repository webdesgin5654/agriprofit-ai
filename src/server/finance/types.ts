export type OfferDataSource =
  | "USER_ENTERED"
  | "VERIFIED_EXTERNAL"
  | "ILLUSTRATIVE_EXAMPLE";

export interface OfferExpenseBreakdown {
  transportCost: number;
  commissionCost: number;
  packagingCost: number;
  loadingCost: number;
  storageCost: number;
  otherExpenses: number;
}

export interface MarketOfferCalculationInput extends OfferExpenseBreakdown {
  offerId: string;
  marketName: string;
  quantityQuintals: number;
  offeredPricePerQuintal: number;
  productionCostTotal?: number | null;
  dataSource: OfferDataSource;
}

export interface MarketOfferCalculationOutput {
  offerId: string;
  marketName: string;
  grossRevenue: number;
  totalSellingExpenses: number;
  netSellingEarnings: number;
  estimatedFarmingProfit: number | null;
  dataSource: OfferDataSource;
}
