import React from "react";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  calculateOfferOutcome,
  compareCalculatedOffers,
  simulateOfferScenario,
  type SellingEngineOfferInput,
} from "@/server/services/selling-engine.service";
import { buildSellingRecommendation } from "@/server/services/selling-recommendation.service";
import {
  startTestPostgresDatabase,
  type TestPostgresInstance,
} from "./helpers/pg-test-db";

let pgDb: TestPostgresInstance | undefined;

let prismaClient: typeof import("@/server/db/prisma").prisma;
let registerPOST: typeof import("@/app/api/auth/register/route").POST;
let cropsPOST: typeof import("@/app/api/crops/route").POST;
let offersPOST: typeof import("@/app/api/offers/route").POST;
let offerIdPATCH: typeof import("@/app/api/offers/[id]/route").PATCH;
let offerIdDELETE: typeof import("@/app/api/offers/[id]/route").DELETE;
let comparePOST: typeof import("@/app/api/selling/compare/route").POST;
let simulatePOST: typeof import("@/app/api/selling/simulate/route").POST;
let analysesGET: typeof import("@/app/api/selling/analyses/route").GET;
let analysesPOST: typeof import("@/app/api/selling/analyses/route").POST;
let analysisIdGET: typeof import("@/app/api/selling/analyses/[id]/route").GET;
let analysisIdDELETE: typeof import("@/app/api/selling/analyses/[id]/route").DELETE;
let recordsGET: typeof import("@/app/api/records/route").GET;
let proxyFn: typeof import("@/proxy").proxy;
let SESSION_COOKIE_NAME: string;

function extractSessionCookie(setCookieHeader: string | null): string | null {
  if (!setCookieHeader) return null;
  const prefix = `${SESSION_COOKIE_NAME}=`;
  const start = setCookieHeader.indexOf(prefix);
  if (start === -1) return null;
  const rest = setCookieHeader.slice(start + prefix.length);
  const end = rest.indexOf(";");
  return end === -1 ? rest : rest.slice(0, end);
}

function makeRequest(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string;
    headers?: Record<string, string>;
  } = {},
): NextRequest {
  const headers: Record<string, string> = {
    host: "localhost:3000",
    origin: "http://localhost:3000",
    ...options.headers,
  };
  if (options.body !== undefined) {
    headers["content-type"] = "application/json";
  }
  if (options.token) {
    headers.cookie = `${SESSION_COOKIE_NAME}=${options.token}`;
  }
  return new NextRequest(url, {
    method: options.method ?? "GET",
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
}

function makeOfferInput(
  overrides: Partial<SellingEngineOfferInput> = {},
): SellingEngineOfferInput {
  return {
    offerId: "offer-1",
    marketName: "Patna APMC Mandi",
    location: "Patna, Bihar",
    buyerName: "Kisan Traders",
    offeredPricePerQuintal: 2400,
    availableQuantity: 50,
    transportCost: 1500,
    commissionCost: 800,
    packagingCost: 400,
    loadingCost: 300,
    storageCost: 200,
    otherExpenses: 100,
    offerDate: "2026-12-01T00:00:00.000Z",
    dataSource: "USER_ENTERED",
    notes: null,
    ...overrides,
  };
}

describe("Phase 4 Smart Selling Engine — Unit & Calculation Accuracy", () => {
  it("1-6. calculates gross revenue, transport & commission deductions, total expenses, net selling earnings, and net per quintal", () => {
    const offer = makeOfferInput({
      offeredPricePerQuintal: 2450,
      availableQuantity: 40,
      transportCost: 2100,
      commissionCost: 1200,
      packagingCost: 600,
      loadingCost: 450,
      storageCost: 250,
      otherExpenses: 150,
    });

    const result = calculateOfferOutcome(offer, 25);

    expect(result.grossRevenue).toBe(61250); // 25 * 2450
    expect(result.expenses.transportCost).toBe(2100);
    expect(result.expenses.commissionCost).toBe(1200);
    expect(result.totalExpenses).toBe(4750); // 2100+1200+600+450+250+150
    expect(result.netSellingEarnings).toBe(56500); // 61250 - 4750
    expect(result.netEarningsPerQuintal).toBe(2260); // 56500 / 25
    expect(result.eligible).toBe(true);
    expect(result.earningsLabel).toBe(
      "Net Selling Earnings Before Production Costs",
    );
  });

  it("7. preserves decimal precision and applies half-up INR rounding", () => {
    const offer = makeOfferInput({
      offeredPricePerQuintal: 2450.75,
      availableQuantity: 50,
      transportCost: 1000.33,
      commissionCost: 500.22,
      packagingCost: 0,
      loadingCost: 0,
      storageCost: 0,
      otherExpenses: 0,
    });

    // 33.33 * 2450.75 = 81683.4975 -> 81683.50
    // totalExpenses = 1500.55
    // net = 80182.9475 -> 80182.95
    // netPerQtl = 80182.9475 / 33.33 = 2405.72900... -> 2405.73
    const result = calculateOfferOutcome(offer, 33.33);

    expect(result.grossRevenue).toBe(81683.5);
    expect(result.totalExpenses).toBe(1500.55);
    expect(result.netSellingEarnings).toBe(80182.95);
    expect(result.netEarningsPerQuintal).toBe(2405.73);
  });

  it("8. rejects zero or negative selling quantity", () => {
    const offer = makeOfferInput();
    expect(() => calculateOfferOutcome(offer, 0)).toThrow(
      /greater than 0 quintals/i,
    );
    expect(() => calculateOfferOutcome(offer, -5)).toThrow(
      /greater than 0 quintals/i,
    );
  });

  it("9. rejects negative expenses", () => {
    const badOffer = makeOfferInput({ transportCost: -10 });
    expect(() => calculateOfferOutcome(badOffer, 10)).toThrow(
      /cannot be negative/i,
    );
  });

  it("10. marks insufficient available quantity ineligible in comparison and rejects it in strict simulation", () => {
    const offer = makeOfferInput({ availableQuantity: 15 });

    const comparisonItem = calculateOfferOutcome(offer, 20, {
      requireSufficientStock: false,
    });
    expect(comparisonItem.eligible).toBe(false);
    expect(comparisonItem.eligibilityStatus).toBe("INSUFFICIENT_STOCK");
    expect(comparisonItem.ineligibilityReason).toMatch(/less than selected/i);

    expect(() =>
      simulateOfferScenario({
        baseOffer: offer,
        selectedQuantity: 20,
        overrides: {
          offeredPricePerQuintal: 2500,
          transportCost: 1000,
          commissionCost: 500,
          packagingCost: 200,
          loadingCost: 100,
          storageCost: 0,
          otherExpenses: 0,
        },
      }),
    ).toThrow(/exceeds available quantity/i);
  });

  it("11 & 14. ranks multiple markets accurately and generates explainable recommendation reasons and spread", () => {
    const lowNetHighPrice = makeOfferInput({
      offerId: "offer-high-price",
      marketName: "Distant Wholesale Market",
      offeredPricePerQuintal: 2600,
      transportCost: 9000,
      commissionCost: 2000,
      packagingCost: 500,
      loadingCost: 500,
      storageCost: 0,
      otherExpenses: 0,
    }); // 20*2600 - 12000 = 40000

    const bestMarket = makeOfferInput({
      offerId: "offer-best",
      marketName: "Bihta Local Buyer",
      offeredPricePerQuintal: 2450,
      transportCost: 1200,
      commissionCost: 500,
      packagingCost: 300,
      loadingCost: 0,
      storageCost: 0,
      otherExpenses: 0,
    }); // 20*2450 - 2000 = 47000

    const middleMarket = makeOfferInput({
      offerId: "offer-mid",
      marketName: "Arrah Mandi",
      offeredPricePerQuintal: 2400,
      transportCost: 2500,
      commissionCost: 1000,
      packagingCost: 300,
      loadingCost: 200,
      storageCost: 0,
      otherExpenses: 0,
    }); // 20*2400 - 4000 = 44000

    const comparison = compareCalculatedOffers({
      offers: [lowNetHighPrice, bestMarket, middleMarket],
      selectedQuantity: 20,
    });

    expect(comparison.bestOffer?.offerId).toBe("offer-best");
    expect(comparison.bestOffer?.rankTag).toBe("BEST");
    expect(comparison.secondBestOffer?.offerId).toBe("offer-mid");
    expect(comparison.secondBestOffer?.rankTag).toBe("SECOND_BEST");
    expect(comparison.lowestOffer?.offerId).toBe("offer-high-price");
    expect(comparison.lowestOffer?.rankTag).toBe("LOWEST");
    expect(comparison.advantageOverNext).toBe(3000); // 47000 - 44000
    expect(comparison.spreadVsLowest).toBe(7000); // 47000 - 40000

    const recommendation = buildSellingRecommendation({
      cropName: "Wheat",
      comparison,
    });
    expect(recommendation.status).toBe("RECOMMENDED");
    expect(recommendation.bestMarketName).toBe("Bihta Local Buyer");
    expect(recommendation.advantageOverNext).toBe(3000);
    expect(recommendation.reasons.join(" ")).toContain("3,000");
    expect(recommendation.disclaimer).toMatch(/user-entered/i);
  });

  it("12. detects exact net earnings ties accurately", () => {
    const offer1 = makeOfferInput({
      offerId: "tie-1",
      marketName: "Mandi A",
      offeredPricePerQuintal: 2500,
      transportCost: 2000,
      commissionCost: 0,
      packagingCost: 0,
      loadingCost: 0,
      storageCost: 0,
      otherExpenses: 0,
    }); // 10*2500 - 2000 = 23000

    const offer2 = makeOfferInput({
      offerId: "tie-2",
      marketName: "Mandi B",
      offeredPricePerQuintal: 2400,
      transportCost: 1000,
      commissionCost: 0,
      packagingCost: 0,
      loadingCost: 0,
      storageCost: 0,
      otherExpenses: 0,
    }); // 10*2400 - 1000 = 23000

    const comparison = compareCalculatedOffers({
      offers: [offer1, offer2],
      selectedQuantity: 10,
    });

    expect(comparison.hasTieAtTop).toBe(true);
    expect(comparison.advantageOverNext).toBe(0);

    const rec = buildSellingRecommendation({
      cropName: "Maize",
      comparison,
    });
    expect(rec.status).toBe("TIE");
    expect(rec.headline).toContain("Tie between");
  });

  it("13. handles all-negative net selling earnings transparently without claiming profit", () => {
    const neg1 = makeOfferInput({
      offerId: "neg-1",
      marketName: "Mandi Loss 1",
      offeredPricePerQuintal: 1000,
      transportCost: 15000,
      commissionCost: 0,
      packagingCost: 0,
      loadingCost: 0,
      storageCost: 0,
      otherExpenses: 0,
    }); // 10*1000 - 15000 = -5000

    const neg2 = makeOfferInput({
      offerId: "neg-2",
      marketName: "Mandi Loss 2",
      offeredPricePerQuintal: 1000,
      transportCost: 18000,
      commissionCost: 0,
      packagingCost: 0,
      loadingCost: 0,
      storageCost: 0,
      otherExpenses: 0,
    }); // -8000

    const comparison = compareCalculatedOffers({
      offers: [neg2, neg1],
      selectedQuantity: 10,
    });

    expect(comparison.allEligibleNegative).toBe(true);
    expect(comparison.bestOffer?.offerId).toBe("neg-1");

    const rec = buildSellingRecommendation({
      cropName: "Paddy",
      comparison,
    });
    expect(rec.status).toBe("ALL_NEGATIVE");
    expect(rec.isProfitable).toBe(false);
    expect(rec.headline).toBe(
      "All available options produce negative net selling earnings before production costs.",
    );
  });

  it("15. computes What-If simulation deltas accurately", () => {
    const baseOffer = makeOfferInput({
      offeredPricePerQuintal: 2200,
      transportCost: 2000,
      commissionCost: 500,
      packagingCost: 300,
      loadingCost: 200,
      storageCost: 0,
      otherExpenses: 0,
    }); // 20*2200 - 3000 = 41000

    const sim = simulateOfferScenario({
      baseOffer,
      selectedQuantity: 20,
      overrides: {
        offeredPricePerQuintal: 2350, // +3000 gross
        transportCost: 1500, // -500 expenses
        commissionCost: 500,
        packagingCost: 300,
        loadingCost: 200,
        storageCost: 0,
        otherExpenses: 0,
      },
    }); // 20*2350 - 2500 = 44500

    expect(sim.original.netSellingEarnings).toBe(41000);
    expect(sim.simulated.netSellingEarnings).toBe(44500);
    expect(sim.deltas.grossRevenueDelta).toBe(3000);
    expect(sim.deltas.totalExpensesDelta).toBe(-500);
    expect(sim.deltas.netSellingEarningsDelta).toBe(3500);
    expect(sim.deltas.netEarningsPerQuintalDelta).toBe(175);
  });
});

describe("Phase 4 Smart Selling API, Snapshot Persistence & Security Integration", () => {
  let userAToken = "";
  let userAId = "";
  let userBToken = "";
  let cropAId = "";
  let offerA1Id = "";
  let offerA2Id = "";
  let savedAnalysisId = "";

  beforeAll(async () => {
    pgDb = await startTestPostgresDatabase();
    process.env.DATABASE_URL = pgDb.databaseUrl;
    process.env.SESSION_SECRET =
      "phase4-test-session-secret-minimum-32-chars-2026";
    process.env.APP_URL = "http://localhost:3000";

    vi.resetModules();

    prismaClient = (await import("@/server/db/prisma")).prisma;
    registerPOST = (await import("@/app/api/auth/register/route")).POST;
    cropsPOST = (await import("@/app/api/crops/route")).POST;
    offersPOST = (await import("@/app/api/offers/route")).POST;
    offerIdPATCH = (await import("@/app/api/offers/[id]/route")).PATCH;
    offerIdDELETE = (await import("@/app/api/offers/[id]/route")).DELETE;
    comparePOST = (await import("@/app/api/selling/compare/route")).POST;
    simulatePOST = (await import("@/app/api/selling/simulate/route")).POST;
    analysesGET = (await import("@/app/api/selling/analyses/route")).GET;
    analysesPOST = (await import("@/app/api/selling/analyses/route")).POST;
    analysisIdGET = (await import("@/app/api/selling/analyses/[id]/route"))
      .GET;
    analysisIdDELETE = (await import("@/app/api/selling/analyses/[id]/route"))
      .DELETE;
    recordsGET = (await import("@/app/api/records/route")).GET;
    proxyFn = (await import("@/proxy")).proxy;
    SESSION_COOKIE_NAME = (await import("@/server/auth/session"))
      .SESSION_COOKIE_NAME;

    // Register User A
    const regA = await registerPOST(
      makeRequest("http://localhost:3000/api/auth/register", {
        method: "POST",
        body: {
          name: "Bihar Farmer A",
          email: "farmer.a.phase4@example.com",
          password: "StrongPassword!1",
          confirmPassword: "StrongPassword!1",
          acceptTerms: true,
        },
      }),
    );
    expect(regA.status).toBe(201);
    const bodyA = (await regA.json()) as { user: { id: string } };
    userAId = bodyA.user.id;
    userAToken = extractSessionCookie(regA.headers.get("set-cookie"))!;

    // Register User B
    const regB = await registerPOST(
      makeRequest("http://localhost:3000/api/auth/register", {
        method: "POST",
        body: {
          name: "Bihar Farmer B",
          email: "farmer.b.phase4@example.com",
          password: "StrongPassword!1",
          confirmPassword: "StrongPassword!1",
          acceptTerms: true,
        },
      }),
    );
    expect(regB.status).toBe(201);
    userBToken = extractSessionCookie(regB.headers.get("set-cookie"))!;

    // Seed Crop & 2 Offers for User A
    const cropRes = await cropsPOST(
      makeRequest("http://localhost:3000/api/crops", {
        method: "POST",
        token: userAToken,
        body: {
          cropName: "Wheat",
          variety: "HD-2967",
          quantityQuintals: 40,
          productionSeason: "Rabi",
        },
      }),
    );
    expect(cropRes.status).toBe(201);
    cropAId = ((await cropRes.json()) as { crop: { id: string } }).crop.id;

    const offer1Res = await offersPOST(
      makeRequest("http://localhost:3000/api/offers", {
        method: "POST",
        token: userAToken,
        body: {
          cropProfileId: cropAId,
          marketName: "Patna Bazar Samiti",
          location: "Patna, Bihar",
          offeredPricePerQuintal: 2450,
          availableQuantity: 40,
          transportCost: 2200,
          commissionCost: 900,
          packagingCost: 400,
          loadingCost: 300,
          storageCost: 0,
          otherExpenses: 200,
        },
      }),
    );
    expect(offer1Res.status).toBe(201);
    offerA1Id = ((await offer1Res.json()) as { offer: { id: string } }).offer.id;

    const offer2Res = await offersPOST(
      makeRequest("http://localhost:3000/api/offers", {
        method: "POST",
        token: userAToken,
        body: {
          cropProfileId: cropAId,
          marketName: "Muzaffarpur Mandi",
          location: "Muzaffarpur, Bihar",
          offeredPricePerQuintal: 2520,
          availableQuantity: 40,
          transportCost: 6500,
          commissionCost: 1400,
          packagingCost: 500,
          loadingCost: 400,
          storageCost: 300,
          otherExpenses: 200,
        },
      }),
    );
    expect(offer2Res.status).toBe(201);
    offerA2Id = ((await offer2Res.json()) as { offer: { id: string } }).offer.id;
  });

  afterAll(async () => {
    await prismaClient?.$disconnect();
    await pgDb?.stop();
  });

  it("19. rejects unauthenticated API calls (401) and redirects unauthenticated /dashboard/selling", async () => {
    const proxyRes = proxyFn(
      makeRequest("http://localhost:3000/dashboard/selling"),
    );
    expect(proxyRes.status).toBe(307);
    expect(proxyRes.headers.get("location")).toContain("/login");

    const r1 = await comparePOST(
      makeRequest("http://localhost:3000/api/selling/compare", {
        method: "POST",
        body: { cropProfileId: cropAId, selectedQuantity: 20, offerIds: [offerA1Id] },
      }),
    );
    expect(r1.status).toBe(401);

    const r2 = await simulatePOST(
      makeRequest("http://localhost:3000/api/selling/simulate", {
        method: "POST",
        body: {
          cropProfileId: cropAId,
          offerId: offerA1Id,
          selectedQuantity: 20,
          overrides: {
            offeredPricePerQuintal: 2500,
            transportCost: 1000,
            commissionCost: 500,
            packagingCost: 200,
            loadingCost: 100,
            storageCost: 0,
            otherExpenses: 0,
          },
        },
      }),
    );
    expect(r2.status).toBe(401);

    const r3 = await analysesGET(
      makeRequest("http://localhost:3000/api/selling/analyses"),
    );
    expect(r3.status).toBe(401);

    const r4 = await analysesPOST(
      makeRequest("http://localhost:3000/api/selling/analyses", {
        method: "POST",
        body: {
          cropProfileId: cropAId,
          selectedQuantity: 20,
          offerIds: [offerA1Id],
        },
      }),
    );
    expect(r4.status).toBe(401);
  });

  it("20 & 21. enforces strict cross-user crop and offer isolation (IDOR returns 404)", async () => {
    const compareCross = await comparePOST(
      makeRequest("http://localhost:3000/api/selling/compare", {
        method: "POST",
        token: userBToken,
        body: {
          cropProfileId: cropAId,
          selectedQuantity: 10,
          offerIds: [offerA1Id],
        },
      }),
    );
    expect(compareCross.status).toBe(404);

    // User B creates their own crop, then tries to use User A's offer
    const cropBRes = await cropsPOST(
      makeRequest("http://localhost:3000/api/crops", {
        method: "POST",
        token: userBToken,
        body: {
          cropName: "Wheat",
          quantityQuintals: 25,
          productionSeason: "Rabi",
        },
      }),
    );
    const cropBId = ((await cropBRes.json()) as { crop: { id: string } }).crop.id;

    const offerCross = await simulatePOST(
      makeRequest("http://localhost:3000/api/selling/simulate", {
        method: "POST",
        token: userBToken,
        body: {
          cropProfileId: cropBId,
          offerId: offerA1Id,
          selectedQuantity: 10,
          overrides: {
            offeredPricePerQuintal: 2500,
            transportCost: 1000,
            commissionCost: 500,
            packagingCost: 200,
            loadingCost: 100,
            storageCost: 0,
            otherExpenses: 0,
          },
        },
      }),
    );
    expect(offerCross.status).toBe(404);
  });

  it("22. rejects invalid inputs (400) and blocks cross-site CSRF requests (403)", async () => {
    const csrfBlocked = await comparePOST(
      makeRequest("http://localhost:3000/api/selling/compare", {
        method: "POST",
        token: userAToken,
        headers: { "sec-fetch-site": "cross-site" },
        body: {
          cropProfileId: cropAId,
          selectedQuantity: 20,
          offerIds: [offerA1Id],
        },
      }),
    );
    expect(csrfBlocked.status).toBe(403);

    const exceedCropQty = await comparePOST(
      makeRequest("http://localhost:3000/api/selling/compare", {
        method: "POST",
        token: userAToken,
        body: {
          cropProfileId: cropAId,
          selectedQuantity: 99, // Crop only has 40 qtl
          offerIds: [offerA1Id],
        },
      }),
    );
    expect(exceedCropQty.status).toBe(400);

    const negativeOverride = await simulatePOST(
      makeRequest("http://localhost:3000/api/selling/simulate", {
        method: "POST",
        token: userAToken,
        body: {
          cropProfileId: cropAId,
          offerId: offerA1Id,
          selectedQuantity: 20,
          overrides: {
            offeredPricePerQuintal: 2500,
            transportCost: -50,
            commissionCost: 500,
            packagingCost: 200,
            loadingCost: 100,
            storageCost: 0,
            otherExpenses: 0,
          },
        },
      }),
    );
    expect(negativeOverride.status).toBe(400);
  });

  it("16. leaves original MarketOffer and CropProfile unchanged after What-If simulation", async () => {
    const beforeOffer = await prismaClient.marketOffer.findUnique({
      where: { id: offerA1Id },
    });

    const simRes = await simulatePOST(
      makeRequest("http://localhost:3000/api/selling/simulate", {
        method: "POST",
        token: userAToken,
        body: {
          cropProfileId: cropAId,
          offerId: offerA1Id,
          selectedQuantity: 30,
          overrides: {
            offeredPricePerQuintal: 2999,
            transportCost: 0,
            commissionCost: 0,
            packagingCost: 0,
            loadingCost: 0,
            storageCost: 0,
            otherExpenses: 0,
          },
        },
      }),
    );
    expect(simRes.status).toBe(200);
    const simJson = (await simRes.json()) as {
      simulation: {
        original: { netSellingEarnings: number };
        simulated: { netSellingEarnings: number };
        deltas: { netSellingEarningsDelta: number };
      };
    };
    expect(simJson.simulation.simulated.netSellingEarnings).toBe(89970);
    expect(simJson.simulation.original.netSellingEarnings).toBe(69500); // 30*2450 - 4000

    const afterOffer = await prismaClient.marketOffer.findUnique({
      where: { id: offerA1Id },
    });
    expect(afterOffer?.offeredPricePerQuintal).toBe(
      beforeOffer?.offeredPricePerQuintal,
    );
    expect(afterOffer?.transportCost).toBe(beforeOffer?.transportCost);
    expect(afterOffer?.commissionCost).toBe(beforeOffer?.commissionCost);

    // Ensure simulation alone did NOT auto-save to SellingAnalysis
    const countAfterSim = await prismaClient.sellingAnalysis.count({
      where: { userId: userAId },
    });
    expect(countAfterSim).toBe(0);
  });

  it("17 & 23. persists SellingAnalysis on explicit save and prevents duplicate creation via clientSyncId", async () => {
    const syncId = "sync-phase4-unique-key-101";

    const save1 = await analysesPOST(
      makeRequest("http://localhost:3000/api/selling/analyses", {
        method: "POST",
        token: userAToken,
        body: {
          cropProfileId: cropAId,
          selectedQuantity: 30,
          title: "Patna vs Muzaffarpur Wheat 30 qtl",
          scenarioType: "COMPARISON",
          offerIds: [offerA1Id, offerA2Id],
          clientSyncId: syncId,
        },
      }),
    );
    expect(save1.status).toBe(201);
    const save1Json = (await save1.json()) as {
      analysis: {
        id: string;
        bestMarketName: string;
        bestNetEarnings: number;
        selectedQuantity: number;
      };
      deduplicated: boolean;
    };
    expect(save1Json.deduplicated).toBe(false);
    expect(save1Json.analysis.bestMarketName).toBe("Patna Bazar Samiti");
    // 30*2450 - 4000 = 69500 vs Muzaffarpur 30*2520 - 9300 = 66300
    expect(save1Json.analysis.bestNetEarnings).toBe(69500);
    expect(save1Json.analysis.selectedQuantity).toBe(30);
    savedAnalysisId = save1Json.analysis.id;

    // Duplicate retry with same clientSyncId
    const save2 = await analysesPOST(
      makeRequest("http://localhost:3000/api/selling/analyses", {
        method: "POST",
        token: userAToken,
        body: {
          cropProfileId: cropAId,
          selectedQuantity: 30,
          title: "Patna vs Muzaffarpur Wheat 30 qtl",
          scenarioType: "COMPARISON",
          offerIds: [offerA1Id, offerA2Id],
          clientSyncId: syncId,
        },
      }),
    );
    expect(save2.status).toBe(200);
    const save2Json = (await save2.json()) as {
      analysis: { id: string };
      deduplicated: boolean;
    };
    expect(save2Json.deduplicated).toBe(true);
    expect(save2Json.analysis.id).toBe(savedAnalysisId);

    const totalAnalyses = await prismaClient.sellingAnalysis.count({
      where: { userId: userAId },
    });
    expect(totalAnalyses).toBe(1);
  });

  it("18. preserves immutable historical SellingAnalysis snapshot even after source MarketOffer is edited and deleted", async () => {
    // Edit offerA1 price/expenses, then delete offerA2
    const patchRes = await offerIdPATCH(
      makeRequest(`http://localhost:3000/api/offers/${offerA1Id}`, {
        method: "PATCH",
        token: userAToken,
        body: { offeredPricePerQuintal: 1800, transportCost: 9000 },
      }),
      { params: Promise.resolve({ id: offerA1Id }) },
    );
    expect(patchRes.status).toBe(200);

    const delRes = await offerIdDELETE(
      makeRequest(`http://localhost:3000/api/offers/${offerA2Id}`, {
        method: "DELETE",
        token: userAToken,
      }),
      { params: Promise.resolve({ id: offerA2Id }) },
    );
    expect(delRes.status).toBe(200);

    // Saved analysis detail & Selling Records must retain the original 2-offer snapshot!
    const getDetail = await analysisIdGET(
      makeRequest(`http://localhost:3000/api/selling/analyses/${savedAnalysisId}`, {
        token: userAToken,
      }),
      { params: Promise.resolve({ id: savedAnalysisId }) },
    );
    expect(getDetail.status).toBe(200);
    const detailJson = (await getDetail.json()) as {
      analysis: {
        bestMarketName: string;
        bestNetEarnings: number;
        snapshot: {
          comparison: { allOffers: Array<{ marketName: string; netSellingEarnings: number }> };
        };
      };
    };
    expect(detailJson.analysis.bestMarketName).toBe("Patna Bazar Samiti");
    expect(detailJson.analysis.bestNetEarnings).toBe(69500);
    expect(detailJson.analysis.snapshot.comparison.allOffers).toHaveLength(2);
    expect(
      detailJson.analysis.snapshot.comparison.allOffers[1]?.marketName,
    ).toBe("Muzaffarpur Mandi");

    // Cross-user analysis access blocked (404)
    const crossGet = await analysisIdGET(
      makeRequest(`http://localhost:3000/api/selling/analyses/${savedAnalysisId}`, {
        token: userBToken,
      }),
      { params: Promise.resolve({ id: savedAnalysisId }) },
    );
    expect(crossGet.status).toBe(404);

    // Records list shows saved record with snapshot
    const recRes = await recordsGET(
      makeRequest("http://localhost:3000/api/records", { token: userAToken }),
    );
    expect(recRes.status).toBe(200);
    const recJson = (await recRes.json()) as {
      items: Array<{ id: string; selectedQuantity: number; snapshot: unknown }>;
    };
    expect(recJson.items[0]?.id).toBe(savedAnalysisId);
    expect(recJson.items[0]?.selectedQuantity).toBe(30);
    expect(recJson.items[0]?.snapshot).toBeTruthy();

    // Cross-user delete blocked (404), then owner delete succeeds (200)
    const crossDel = await analysisIdDELETE(
      makeRequest(`http://localhost:3000/api/selling/analyses/${savedAnalysisId}`, {
        method: "DELETE",
        token: userBToken,
      }),
      { params: Promise.resolve({ id: savedAnalysisId }) },
    );
    expect(crossDel.status).toBe(404);

    const ownerDel = await analysisIdDELETE(
      makeRequest(`http://localhost:3000/api/selling/analyses/${savedAnalysisId}`, {
        method: "DELETE",
        token: userAToken,
      }),
      { params: Promise.resolve({ id: savedAnalysisId }) },
    );
    expect(ownerDel.status).toBe(200);
  });

  it("24. renders SmartSellingWorkspace SSR cleanly without hydration crashes", async () => {
    const { SmartSellingWorkspace } = await import(
      "@/components/dashboard/SmartSellingWorkspace"
    );
    const html = renderToStaticMarkup(
      React.createElement(SmartSellingWorkspace, {
        crops: [],
        offers: [],
        savedAnalysesCount: 0,
      }),
    );
    expect(html).toContain("Add a crop profile to start comparing offers");
  });
});
