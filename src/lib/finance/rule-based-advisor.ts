import Decimal from "decimal.js";
import { formatINR, formatQuintals } from "@/lib/format";
import type {
  CalculatedOfferResult,
  ComparisonEngineOutput,
  SellingRecommendation,
} from "@/lib/finance/selling-calculator";

export type AdvisorLanguage = "en" | "hi";

export interface RuleBasedGuidanceInput {
  cropSnapshot: {
    cropName: string;
    variety: string | null;
    quantityQuintals: number;
    productionSeason: string;
    productionCostTotal: number | null;
  };
  selectedQuantity: number;
  comparison: ComparisonEngineOutput;
  recommendation: SellingRecommendation;
}

export interface RuleBasedGuidanceOutput {
  sourceType: "RULE_BASED_LOCAL";
  label: string;
  language: AdvisorLanguage;
  summary: string;
  explanation: string[];
  expenseInsights: string[];
  opportunities: string[];
  risksAndMissingInfo: string[];
  nextSteps: string[];
  highestExpenseCategory: {
    key: string;
    label: string;
    amount: number;
    shareOfTotalExpensesPercent: number;
  } | null;
  disclaimer: string;
}

const EXPENSE_LABELS: Array<{
  key: keyof CalculatedOfferResult["expenses"];
  en: string;
  hi: string;
}> = [
  { key: "transportCost", en: "Transportation", hi: "परिवहन (Transport)" },
  { key: "commissionCost", en: "Mandi / Buyer Commission", hi: "कमीशन (Commission)" },
  { key: "packagingCost", en: "Packaging", hi: "पैकेजिंग (Packaging)" },
  { key: "loadingCost", en: "Loading & Unloading", hi: "लोडिंग / अनलोडिंग" },
  { key: "storageCost", en: "Storage", hi: "भंडारण (Storage)" },
  { key: "otherExpenses", en: "Other Selling Expenses", hi: "अन्य बिक्री खर्च" },
];

function findHighestExpenseCategory(
  offer: CalculatedOfferResult,
  language: AdvisorLanguage,
): RuleBasedGuidanceOutput["highestExpenseCategory"] {
  if (offer.totalExpenses <= 0) return null;

  let top = EXPENSE_LABELS[0]!;
  let topAmount = offer.expenses[top.key];

  for (const item of EXPENSE_LABELS.slice(1)) {
    const val = offer.expenses[item.key];
    if (val > topAmount) {
      top = item;
      topAmount = val;
    }
  }

  if (topAmount <= 0) return null;

  const pct = new Decimal(topAmount)
    .div(offer.totalExpenses)
    .mul(100)
    .toDecimalPlaces(1, Decimal.ROUND_HALF_UP)
    .toNumber();

  return {
    key: top.key,
    label: language === "hi" ? top.hi : top.en,
    amount: topAmount,
    shareOfTotalExpensesPercent: pct,
  };
}

export function buildRuleBasedSellingGuidance(
  input: RuleBasedGuidanceInput,
  language: AdvisorLanguage = "en",
): RuleBasedGuidanceOutput {
  const { cropSnapshot, selectedQuantity, comparison, recommendation } = input;
  const {
    bestOffer,
    secondBestOffer,
    eligibleOffers,
    ineligibleOffers,
    hasTieAtTop,
    allEligibleNegative,
    advantageOverNext,
  } = comparison;

  const isHi = language === "hi";
  const label = isHi
    ? "नियम-आधारित बिक्री मार्गदर्शन (Rule-Based Selling Guidance)"
    : "Rule-Based Selling Guidance";

  const explanation: string[] = [];
  const expenseInsights: string[] = [];
  const opportunities: string[] = [];
  const risksAndMissingInfo: string[] = [];
  const nextSteps: string[] = [];

  if (!bestOffer || eligibleOffers.length === 0) {
    const summary = isHi
      ? `${cropSnapshot.cropName} की ${formatQuintals(selectedQuantity)} मात्रा के लिए कोई भी चयनित बाज़ार ऑफ़र पर्याप्त स्टॉक नहीं रखता।`
      : `None of the compared market offers have enough available stock to fulfill ${formatQuintals(selectedQuantity)} of ${cropSnapshot.cropName}.`;

    for (const offer of ineligibleOffers) {
      risksAndMissingInfo.push(
        isHi
          ? `${offer.marketName}: उपलब्ध स्टॉक ${formatQuintals(offer.availableQuantity)} है, जो आवश्यक ${formatQuintals(selectedQuantity)} से कम है।`
          : `${offer.marketName}: Available capacity (${formatQuintals(offer.availableQuantity)}) is below selected quantity (${formatQuintals(selectedQuantity)}).`,
      );
    }

    nextSteps.push(
      isHi
        ? "बिक्री की मात्रा घटाकर उपलब्ध स्टॉक के भीतर लाएँ या नया बाज़ार ऑफ़र जोड़ें।"
        : "Reduce the selling quantity to match an offer's available capacity or add another buyer quote.",
    );

    return {
      sourceType: "RULE_BASED_LOCAL",
      label,
      language,
      summary,
      explanation: [summary],
      expenseInsights,
      opportunities,
      risksAndMissingInfo,
      nextSteps,
      highestExpenseCategory: null,
      disclaimer: recommendation.disclaimer,
    };
  }

  // 1. Summary & Ranking Explanation
  let summary = "";
  if (allEligibleNegative) {
    summary = isHi
      ? `उत्पादन लागत घटाने से पहले सभी पात्र विकल्प नकारात्मक शुद्ध बिक्री आय (${formatINR(bestOffer.netSellingEarnings)}) दिखा रहे हैं।`
      : `All available options produce negative net selling earnings before production costs. Even the top-ranked market (${bestOffer.marketName}) yields ${formatINR(bestOffer.netSellingEarnings)}.`;
    risksAndMissingInfo.push(
      isHi
        ? `चेतावनी: ${bestOffer.marketName} में कुल बिक्री खर्च (${formatINR(bestOffer.totalExpenses)}) कुल सकल राजस्व (${formatINR(bestOffer.grossRevenue)}) से अधिक है।`
        : `Warning: Total selling expenses (${formatINR(bestOffer.totalExpenses)}) exceed Gross Revenue (${formatINR(bestOffer.grossRevenue)}) even in the highest-ranked option.`,
    );
  } else if (hasTieAtTop && secondBestOffer) {
    summary = isHi
      ? `${bestOffer.marketName} और ${secondBestOffer.marketName} दोनों से समान शुद्ध बिक्री आय ${formatINR(bestOffer.netSellingEarnings)} (${formatINR(bestOffer.netEarningsPerQuintal)}/क्विंटल) प्राप्त होती है।`
      : `Equal-earnings tie: ${bestOffer.marketName} and ${secondBestOffer.marketName} both calculate to ${formatINR(bestOffer.netSellingEarnings)} (${formatINR(bestOffer.netEarningsPerQuintal)}/qtl) before production costs.`;
    explanation.push(
      isHi
        ? `दोनों शीर्ष बाज़ारों के बीच शुद्ध आय का अंतर ₹0 है, हालांकि सकल राजस्व और खर्च अलग-अलग हो सकते हैं।`
        : `The net earnings difference between the top two markets is ${formatINR(0)}, even though their gross revenue and expense structures differ.`,
    );
  } else {
    summary = secondBestOffer
      ? isHi
        ? `${cropSnapshot.cropName} (${formatQuintals(selectedQuantity)}) के लिए ${bestOffer.marketName} #1 स्थान पर है, जो ${secondBestOffer.marketName} से ${formatINR(advantageOverNext)} अधिक शुद्ध बिक्री आय (${formatINR(bestOffer.netSellingEarnings)}) देता है।`
        : `${bestOffer.marketName} ranks #1 for ${formatQuintals(selectedQuantity)} of ${cropSnapshot.cropName}, delivering ${formatINR(bestOffer.netSellingEarnings)} net selling earnings (${formatINR(advantageOverNext)} more than ${secondBestOffer.marketName}).`
      : isHi
        ? `${cropSnapshot.cropName} (${formatQuintals(selectedQuantity)}) के लिए ${bestOffer.marketName} की गणना शुद्ध बिक्री आय ${formatINR(bestOffer.netSellingEarnings)} (${formatINR(bestOffer.netEarningsPerQuintal)}/क्विंटल) है।`
        : `${bestOffer.marketName} calculates to ${formatINR(bestOffer.netSellingEarnings)} net selling earnings (${formatINR(bestOffer.netEarningsPerQuintal)}/qtl) for ${formatQuintals(selectedQuantity)} of ${cropSnapshot.cropName}.`;
  }

  explanation.push(
    isHi
      ? `सकल राजस्व: ${formatINR(bestOffer.grossRevenue)} (${formatQuintals(selectedQuantity)} × ${formatINR(bestOffer.offeredPricePerQuintal)}/क्विंटल) − कुल बिक्री खर्च: ${formatINR(bestOffer.totalExpenses)} = ${formatINR(bestOffer.netSellingEarnings)}।`
      : `Gross Revenue: ${formatINR(bestOffer.grossRevenue)} (${formatQuintals(selectedQuantity)} × ${formatINR(bestOffer.offeredPricePerQuintal)}/qtl) minus Total Expenses: ${formatINR(bestOffer.totalExpenses)} = ${formatINR(bestOffer.netSellingEarnings)}.`,
  );

  // Explain why higher gross revenue did NOT win, if applicable
  const higherGrossLoser = eligibleOffers.find(
    (offer) =>
      offer.offerId !== bestOffer.offerId &&
      offer.grossRevenue > bestOffer.grossRevenue,
  );
  if (higherGrossLoser) {
    const grossDiff = new Decimal(higherGrossLoser.grossRevenue)
      .minus(bestOffer.grossRevenue)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      .toNumber();
    const expDiff = new Decimal(higherGrossLoser.totalExpenses)
      .minus(bestOffer.totalExpenses)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      .toNumber();
    explanation.push(
      isHi
        ? `${higherGrossLoser.marketName} में सकल राजस्व ${formatINR(grossDiff)} अधिक होने के बावजूद, वहाँ बिक्री खर्च ${formatINR(expDiff)} अधिक होने के कारण शुद्ध कमाई कम रही।`
        : `Why higher gross revenue did not win: ${higherGrossLoser.marketName} generated ${formatINR(grossDiff)} higher gross revenue, but ${formatINR(expDiff)} higher selling expenses reduced its net earnings below ${bestOffer.marketName}.`,
    );
  }

  if (secondBestOffer) {
    explanation.push(
      isHi
        ? `प्रति क्विंटल शुद्ध प्राप्ति तुलना: ${bestOffer.marketName} (${formatINR(bestOffer.netEarningsPerQuintal)}/क्विंटल) बनाम ${secondBestOffer.marketName} (${formatINR(secondBestOffer.netEarningsPerQuintal)}/क्विंटल)।`
        : `Net per-quintal realization: ${bestOffer.marketName} yields ${formatINR(bestOffer.netEarningsPerQuintal)}/qtl compared with ${secondBestOffer.marketName} at ${formatINR(secondBestOffer.netEarningsPerQuintal)}/qtl.`,
    );
  }

  // 2. Highest expense analysis
  const highestExpense = findHighestExpenseCategory(bestOffer, language);
  if (highestExpense) {
    expenseInsights.push(
      isHi
        ? `${bestOffer.marketName} में सबसे बड़ा खर्च "${highestExpense.label}" (${formatINR(highestExpense.amount)}) है, जो कुल बिक्री खर्च का ${highestExpense.shareOfTotalExpensesPercent}% है।`
        : `Largest expense in ${bestOffer.marketName}: ${highestExpense.label} at ${formatINR(highestExpense.amount)} (${highestExpense.shareOfTotalExpensesPercent}% of total selling expenses).`,
    );

    if (
      highestExpense.key === "transportCost" &&
      highestExpense.shareOfTotalExpensesPercent >= 40
    ) {
      opportunities.push(
        isHi
          ? `परिवहन खर्च कुल खर्च का ${highestExpense.shareOfTotalExpensesPercent}% है। साझा वाहन या नज़दीकी खरीदार के साथ किराया कम करने का प्रभाव What-If सिम्युलेटर में जाँचें।`
          : `Transportation represents ${highestExpense.shareOfTotalExpensesPercent}% of total expenses. Test shared transport or negotiated freight rates in the What-If simulator.`,
      );
    } else if (
      highestExpense.key === "commissionCost" &&
      highestExpense.shareOfTotalExpensesPercent >= 30
    ) {
      opportunities.push(
        isHi
          ? `कमीशन कुल खर्च का ${highestExpense.shareOfTotalExpensesPercent}% है। मंडी या खरीदार से कमीशन दर की पुष्टि पहले से कर लें।`
          : `Commission accounts for ${highestExpense.shareOfTotalExpensesPercent}% of total expenses. Confirm exact mandi/buyer commission terms before dispatch.`,
      );
    }
  } else {
    expenseInsights.push(
      isHi
        ? `${bestOffer.marketName} के लिए कोई बिक्री खर्च (₹0) दर्ज नहीं है — सुनिश्चित करें कि परिवहन और लोडिंग खर्च छूट तो नहीं गए हैं।`
        : `Zero selling expenses (₹0) are recorded for ${bestOffer.marketName}. Confirm that transport, loading, and packaging costs were not omitted.`,
    );
  }

  if (bestOffer.totalExpenses === 0) {
    risksAndMissingInfo.push(
      isHi
        ? "अनुपलब्ध जानकारी: इस ऑफ़र में ₹0 बिक्री खर्च दर्ज हैं; वास्तविक भाड़ा और मंडी शुल्क जोड़ने से शुद्ध कमाई बदल सकती है।"
        : "Missing expense detail: ₹0 total expenses recorded for the top offer; adding actual transport or loading costs may change the net result.",
    );
  }

  // 3. Insufficient stock & missing info honesty
  if (ineligibleOffers.length > 0) {
    for (const offer of ineligibleOffers) {
      risksAndMissingInfo.push(
        isHi
          ? `अपर्याप्त मात्रा: ${offer.marketName} में केवल ${formatQuintals(offer.availableQuantity)} उपलब्ध है, इसलिए ${formatQuintals(selectedQuantity)} के लिए यह शीर्ष रैंकिंग से बाहर है।`
          : `Insufficient stock: ${offer.marketName} only accepts ${formatQuintals(offer.availableQuantity)} and was excluded from fulfilling ${formatQuintals(selectedQuantity)}.`,
      );
    }
  }

  if (cropSnapshot.productionCostTotal === null) {
    risksAndMissingInfo.push(
      isHi
        ? "अनुपलब्ध जानकारी: फसल की उत्पादन लागत (खाद, बीज, सिंचाई) दर्ज नहीं है, इसलिए यह आंकड़ा उत्पादन लागत घटाने से पहले की शुद्ध बिक्री आय दिखाता है।"
        : "Missing information: Farm production cost is not recorded, so figures represent Net Selling Earnings Before Production Costs rather than full seasonal farm profit.",
    );
  }

  if (!bestOffer.buyerName || !bestOffer.location) {
    risksAndMissingInfo.push(
      isHi
        ? "अनुपलब्ध विवरण: शीर्ष ऑफ़र में खरीदार का नाम या पूरा स्थान दर्ज नहीं है। प्रेषण से पहले इसकी पुष्टि करें।"
        : "Missing quote metadata: Buyer name or exact market location is blank on the top offer—verify details directly before dispatch.",
    );
  }

  if (eligibleOffers.length === 1) {
    opportunities.push(
      isHi
        ? "अधिक बेहतर तुलना के लिए कम से कम 1–2 अन्य स्थानीय मंडी या खरीदार भाव जोड़ें।"
        : "Add at least one more local buyer or mandi quote to benchmark net earnings against competing offers.",
    );
  }

  // 4. Next Steps
  nextSteps.push(
    isHi
      ? `${bestOffer.marketName} के खरीदार से नमी कटौती, तौल नियम और भुगतान समय की पुष्टि करें।`
      : `Confirm moisture deductions, weighing standards, and payment settlement timeline with ${bestOffer.marketName} before loading.`,
  );
  nextSteps.push(
    isHi
      ? "परिवहन और लोडिंग रसीदें सुरक्षित रखें ताकि वास्तविक खर्च और अनुमान की तुलना हो सके।"
      : "Keep receipts for transport, commission, and loading expenses to reconcile actual earnings after sale.",
  );

  const disclaimer = isHi
    ? "यह नियम-आधारित मार्गदर्शन केवल उपयोगकर्ता द्वारा दर्ज भावों और खर्चों की गणितीय गणना पर आधारित है। यह बाज़ार भाव या लाभ की गारंटी नहीं देता।"
    : recommendation.disclaimer;

  return {
    sourceType: "RULE_BASED_LOCAL",
    label,
    language,
    summary,
    explanation,
    expenseInsights,
    opportunities,
    risksAndMissingInfo,
    nextSteps,
    highestExpenseCategory: highestExpense,
    disclaimer,
  };
}
