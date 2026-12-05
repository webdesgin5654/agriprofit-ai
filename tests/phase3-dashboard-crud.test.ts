import React from "react";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  startTestPostgresDatabase,
  type TestPostgresInstance,
} from "./helpers/pg-test-db";

let pgDb: TestPostgresInstance | undefined;

let prismaClient: typeof import("@/server/db/prisma").prisma;
let registerPOST: typeof import("@/app/api/auth/register/route").POST;
let dashboardGET: typeof import("@/app/api/dashboard/route").GET;
let cropsGET: typeof import("@/app/api/crops/route").GET;
let cropsPOST: typeof import("@/app/api/crops/route").POST;
let cropIdGET: typeof import("@/app/api/crops/[id]/route").GET;
let cropIdPATCH: typeof import("@/app/api/crops/[id]/route").PATCH;
let cropIdDELETE: typeof import("@/app/api/crops/[id]/route").DELETE;
let offersGET: typeof import("@/app/api/offers/route").GET;
let offersPOST: typeof import("@/app/api/offers/route").POST;
let offerIdGET: typeof import("@/app/api/offers/[id]/route").GET;
let offerIdPATCH: typeof import("@/app/api/offers/[id]/route").PATCH;
let offerIdDELETE: typeof import("@/app/api/offers/[id]/route").DELETE;
let recordsGET: typeof import("@/app/api/records/route").GET;
let profileGET: typeof import("@/app/api/profile/route").GET;
let profilePATCH: typeof import("@/app/api/profile/route").PATCH;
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

describe("Phase 3 Dashboard, Crop CRUD, Market Offer CRUD, and Security", () => {
  let userAToken = "";
  let userAId = "";
  let userBToken = "";

  beforeAll(async () => {
    pgDb = await startTestPostgresDatabase();
    process.env.DATABASE_URL = pgDb.databaseUrl;
    process.env.SESSION_SECRET =
      "phase3-test-session-secret-minimum-32-chars-2026";
    process.env.APP_URL = "http://localhost:3000";

    vi.resetModules();

    prismaClient = (await import("@/server/db/prisma")).prisma;
    registerPOST = (await import("@/app/api/auth/register/route")).POST;
    dashboardGET = (await import("@/app/api/dashboard/route")).GET;
    cropsGET = (await import("@/app/api/crops/route")).GET;
    cropsPOST = (await import("@/app/api/crops/route")).POST;
    cropIdGET = (await import("@/app/api/crops/[id]/route")).GET;
    cropIdPATCH = (await import("@/app/api/crops/[id]/route")).PATCH;
    cropIdDELETE = (await import("@/app/api/crops/[id]/route")).DELETE;
    offersGET = (await import("@/app/api/offers/route")).GET;
    offersPOST = (await import("@/app/api/offers/route")).POST;
    offerIdGET = (await import("@/app/api/offers/[id]/route")).GET;
    offerIdPATCH = (await import("@/app/api/offers/[id]/route")).PATCH;
    offerIdDELETE = (await import("@/app/api/offers/[id]/route")).DELETE;
    recordsGET = (await import("@/app/api/records/route")).GET;
    profileGET = (await import("@/app/api/profile/route")).GET;
    profilePATCH = (await import("@/app/api/profile/route")).PATCH;
    proxyFn = (await import("@/proxy")).proxy;
    SESSION_COOKIE_NAME = (await import("@/server/auth/session"))
      .SESSION_COOKIE_NAME;

    // Register User A
    const regA = await registerPOST(
      makeRequest("http://localhost:3000/api/auth/register", {
        method: "POST",
        body: {
          name: "Farmer Alpha",
          email: "alpha.patna@example.com",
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
          name: "Farmer Beta",
          email: "beta.gaya@example.com",
          password: "StrongPassword!1",
          confirmPassword: "StrongPassword!1",
          acceptTerms: true,
        },
      }),
    );
    expect(regB.status).toBe(201);
    userBToken = extractSessionCookie(regB.headers.get("set-cookie"))!;
  });

  afterAll(async () => {
    await prismaClient?.$disconnect();
    await pgDb?.stop();
  });

  it("1. requires authentication on dashboard routes and all Phase 3 API endpoints", async () => {
    for (const route of [
      "/dashboard",
      "/dashboard/crops",
      "/dashboard/offers",
      "/dashboard/records",
      "/dashboard/analytics",
      "/dashboard/settings",
    ]) {
      const res = proxyFn(new NextRequest(`http://localhost:3000${route}`));
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe("http://localhost:3000/login");
    }

    expect(
      (await dashboardGET(makeRequest("http://localhost:3000/api/dashboard")))
        .status,
    ).toBe(401);
    expect(
      (await cropsGET(makeRequest("http://localhost:3000/api/crops"))).status,
    ).toBe(401);
    expect(
      (
        await cropsPOST(
          makeRequest("http://localhost:3000/api/crops", {
            method: "POST",
            body: { cropName: "Wheat", quantityQuintals: 10, productionSeason: "Rabi" },
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (await offersGET(makeRequest("http://localhost:3000/api/offers"))).status,
    ).toBe(401);
    expect(
      (await recordsGET(makeRequest("http://localhost:3000/api/records"))).status,
    ).toBe(401);
    expect(
      (await profileGET(makeRequest("http://localhost:3000/api/profile"))).status,
    ).toBe(401);
  });

  it("12. renders informative empty states when a user has no saved crops, offers, or selling records", async () => {
    vi.doMock("next/navigation", () => ({
      usePathname: () => "/dashboard/crops",
      useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
    }));

    const { CropsManager } = await import("@/components/dashboard/CropsManager");
    const { OffersManager } = await import("@/components/dashboard/OffersManager");
    const { RecordsViewer } = await import("@/components/dashboard/RecordsViewer");
    const { AnalyticsView } = await import("@/components/dashboard/AnalyticsView");

    const cropsHtml = renderToStaticMarkup(
      React.createElement(CropsManager, {
        initialData: { items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 },
      }),
    );
    expect(cropsHtml).toContain("No crop profiles added yet");

    const offersHtml = renderToStaticMarkup(
      React.createElement(OffersManager, {
        initialData: {
          items: [],
          total: 0,
          page: 1,
          pageSize: 10,
          totalPages: 1,
          distinctMarkets: [],
        },
        cropOptions: [],
      }),
    );
    expect(offersHtml).toContain("Create a crop profile before adding offers");

    const recordsHtml = renderToStaticMarkup(
      React.createElement(RecordsViewer, {
        initialData: { items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 },
        cropOptions: [],
      }),
    );
    expect(recordsHtml).toContain("No saved selling analyses yet");

    const analyticsHtml = renderToStaticMarkup(
      React.createElement(AnalyticsView, {
        overview: {
          metrics: {
            totalCropProfiles: 0,
            totalActiveMarketOffers: 0,
            totalQuantityQuintals: 0,
            totalSavedSellingAnalyses: 0,
          },
          recentCrops: [],
          recentOffers: [],
          recentAnalyses: [],
          analytics: {
            cropQuantities: [],
            offerComparisons: [],
            seasonDistribution: [],
          },
        },
      }),
    );
    expect(analyticsHtml).toContain("No analytics data available yet");
  });

  it("13. rejects invalid crop and market offer inputs with 400 validation errors", async () => {
    const badCrop = await cropsPOST(
      makeRequest("http://localhost:3000/api/crops", {
        method: "POST",
        token: userAToken,
        body: {
          cropName: "A",
          quantityQuintals: -5,
          productionSeason: "InvalidSeason",
          harvestDate: "not-a-date",
        },
      }),
    );
    expect(badCrop.status).toBe(400);
    const badCropBody = (await badCrop.json()) as {
      fieldErrors?: Record<string, string[]>;
    };
    expect(badCropBody.fieldErrors?.cropName).toBeTruthy();
    expect(badCropBody.fieldErrors?.quantityQuintals).toBeTruthy();
    expect(badCropBody.fieldErrors?.productionSeason).toBeTruthy();

    const badOffer = await offersPOST(
      makeRequest("http://localhost:3000/api/offers", {
        method: "POST",
        token: userAToken,
        body: {
          cropProfileId: "",
          marketName: "X",
          location: "",
          offeredPricePerQuintal: 0,
          availableQuantity: -2,
          transportCost: -100,
        },
      }),
    );
    expect(badOffer.status).toBe(400);
    const badOfferBody = (await badOffer.json()) as {
      fieldErrors?: Record<string, string[]>;
    };
    expect(badOfferBody.fieldErrors?.cropProfileId).toBeTruthy();
    expect(badOfferBody.fieldErrors?.offeredPricePerQuintal).toBeTruthy();
    expect(badOfferBody.fieldErrors?.transportCost).toBeTruthy();
  });

  it("2-6. supports full Crop Profile CRUD, search/filtering, and prevents cross-user IDOR access", async () => {
    // 2. Create crop profile
    const createRes = await cropsPOST(
      makeRequest("http://localhost:3000/api/crops", {
        method: "POST",
        token: userAToken,
        body: {
          cropName: "Wheat",
          variety: "HD-2967",
          quantityQuintals: 45.5,
          productionSeason: "Rabi",
          harvestDate: "2026-04-10",
          notes: "Stored in dry barn",
        },
      }),
    );
    expect(createRes.status).toBe(201);
    const { crop: createdCrop } = (await createRes.json()) as {
      crop: { id: string; cropName: string; quantityQuintals: number; productionSeason: string };
    };
    expect(createdCrop.cropName).toBe("Wheat");
    expect(createdCrop.quantityQuintals).toBe(45.5);
    expect(createdCrop.productionSeason).toBe("Rabi");

    // Create second crop for search/filter testing
    await cropsPOST(
      makeRequest("http://localhost:3000/api/crops", {
        method: "POST",
        token: userAToken,
        body: {
          cropName: "Paddy",
          variety: "Swarna",
          quantityQuintals: 30,
          productionSeason: "Kharif",
        },
      }),
    );

    // 3. View crop profiles (with search & season filter)
    const listAllRes = await cropsGET(
      makeRequest("http://localhost:3000/api/crops", { token: userAToken }),
    );
    expect(listAllRes.status).toBe(200);
    const listAll = (await listAllRes.json()) as { total: number; items: Array<{ id: string }> };
    expect(listAll.total).toBe(2);

    const searchRes = await cropsGET(
      makeRequest("http://localhost:3000/api/crops?search=hd-2967&season=Rabi", {
        token: userAToken,
      }),
    );
    const searchData = (await searchRes.json()) as {
      total: number;
      items: Array<{ id: string; cropName: string }>;
    };
    expect(searchData.total).toBe(1);
    expect(searchData.items[0]?.id).toBe(createdCrop.id);

    // 6. User B cannot access User A's crop profile
    expect(
      (
        await cropIdGET(
          makeRequest(`http://localhost:3000/api/crops/${createdCrop.id}`, {
            token: userBToken,
          }),
          { params: Promise.resolve({ id: createdCrop.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await cropIdPATCH(
          makeRequest(`http://localhost:3000/api/crops/${createdCrop.id}`, {
            method: "PATCH",
            token: userBToken,
            body: { cropName: "Hijacked" },
          }),
          { params: Promise.resolve({ id: createdCrop.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await cropIdDELETE(
          makeRequest(`http://localhost:3000/api/crops/${createdCrop.id}`, {
            method: "DELETE",
            token: userBToken,
          }),
          { params: Promise.resolve({ id: createdCrop.id }) },
        )
      ).status,
    ).toBe(404);

    // 4. User A updates own crop profile
    const updateRes = await cropIdPATCH(
      makeRequest(`http://localhost:3000/api/crops/${createdCrop.id}`, {
        method: "PATCH",
        token: userAToken,
        body: { quantityQuintals: 50 },
      }),
      { params: Promise.resolve({ id: createdCrop.id }) },
    );
    expect(updateRes.status).toBe(200);
    const { crop: updatedCrop } = (await updateRes.json()) as {
      crop: { quantityQuintals: number };
    };
    expect(updatedCrop.quantityQuintals).toBe(50);

    // 5. User A deletes second crop (Paddy)
    const paddyItem = listAll.items.find((c) => c.id !== createdCrop.id)!;
    const deleteRes = await cropIdDELETE(
      makeRequest(`http://localhost:3000/api/crops/${paddyItem.id}`, {
        method: "DELETE",
        token: userAToken,
      }),
      { params: Promise.resolve({ id: paddyItem.id }) },
    );
    expect(deleteRes.status).toBe(200);
    const afterDeleteList = (await (
      await cropsGET(
        makeRequest("http://localhost:3000/api/crops", { token: userAToken }),
      )
    ).json()) as { total: number };
    expect(afterDeleteList.total).toBe(1);
  });

  it("7-11. supports Market Offer CRUD, IDOR isolation, sorting/filtering, and reflects real DB metrics on Dashboard", async () => {
    const cropsList = (await (
      await cropsGET(
        makeRequest("http://localhost:3000/api/crops", { token: userAToken }),
      )
    ).json()) as { items: Array<{ id: string }> };
    const cropId = cropsList.items[0]!.id;

    // 10. User B cannot create an offer attached to User A's crop
    const idorOfferCreate = await offersPOST(
      makeRequest("http://localhost:3000/api/offers", {
        method: "POST",
        token: userBToken,
        body: {
          cropProfileId: cropId,
          marketName: "Unauthorized Mandi",
          location: "Gaya",
          offeredPricePerQuintal: 2500,
          availableQuantity: 20,
          offerDate: "2026-04-12",
        },
      }),
    );
    expect(idorOfferCreate.status).toBe(404);

    // 7. User A creates two market offers
    const offer1Res = await offersPOST(
      makeRequest("http://localhost:3000/api/offers", {
        method: "POST",
        token: userAToken,
        body: {
          cropProfileId: cropId,
          marketName: "Patna Bazar Samiti",
          location: "Patna, Bihar",
          buyerName: "Annapurna Traders",
          offeredPricePerQuintal: 2450,
          availableQuantity: 50,
          transportCost: 3500,
          commissionCost: 1200,
          packagingCost: 600,
          loadingCost: 500,
          storageCost: 0,
          otherExpenses: 200,
          offerDate: "2026-04-12",
          notes: "Direct mandi quote",
        },
      }),
    );
    expect(offer1Res.status).toBe(201);
    const { offer: offer1 } = (await offer1Res.json()) as {
      offer: { id: string; totalExpenses: number; dataSource: string };
    };
    expect(offer1.totalExpenses).toBe(6000);
    expect(offer1.dataSource).toBe("USER_ENTERED");

    const offer2Res = await offersPOST(
      makeRequest("http://localhost:3000/api/offers", {
        method: "POST",
        token: userAToken,
        body: {
          cropProfileId: cropId,
          marketName: "Bihta Mandi",
          location: "Bihta, Bihar",
          offeredPricePerQuintal: 2380,
          availableQuantity: 50,
          transportCost: 1200,
          offerDate: "2026-04-11",
        },
      }),
    );
    expect(offer2Res.status).toBe(201);
    const { offer: offer2 } = (await offer2Res.json()) as {
      offer: { id: string };
    };

    // Sort by price descending and search
    const sortedRes = await offersGET(
      makeRequest(
        `http://localhost:3000/api/offers?cropProfileId=${cropId}&sortBy=price_desc`,
        { token: userAToken },
      ),
    );
    const sortedData = (await sortedRes.json()) as {
      total: number;
      items: Array<{ id: string; offeredPricePerQuintal: number }>;
    };
    expect(sortedData.total).toBe(2);
    expect(sortedData.items[0]?.offeredPricePerQuintal).toBe(2450);

    // 10. User B cannot view, update, or delete User A's offer
    expect(
      (
        await offerIdGET(
          makeRequest(`http://localhost:3000/api/offers/${offer1.id}`, {
            token: userBToken,
          }),
          { params: Promise.resolve({ id: offer1.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await offerIdPATCH(
          makeRequest(`http://localhost:3000/api/offers/${offer1.id}`, {
            method: "PATCH",
            token: userBToken,
            body: { offeredPricePerQuintal: 9999 },
          }),
          { params: Promise.resolve({ id: offer1.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await offerIdDELETE(
          makeRequest(`http://localhost:3000/api/offers/${offer1.id}`, {
            method: "DELETE",
            token: userBToken,
          }),
          { params: Promise.resolve({ id: offer1.id }) },
        )
      ).status,
    ).toBe(404);

    // 8. User A updates own offer
    const updatedOfferRes = await offerIdPATCH(
      makeRequest(`http://localhost:3000/api/offers/${offer1.id}`, {
        method: "PATCH",
        token: userAToken,
        body: { offeredPricePerQuintal: 2490 },
      }),
      { params: Promise.resolve({ id: offer1.id }) },
    );
    expect(updatedOfferRes.status).toBe(200);
    const { offer: updatedOffer } = (await updatedOfferRes.json()) as {
      offer: { offeredPricePerQuintal: number };
    };
    expect(updatedOffer.offeredPricePerQuintal).toBe(2490);

    // Insert a real SellingAnalysis record for User A to verify records + metrics
    await prismaClient.sellingAnalysis.create({
      data: {
        userId: userAId,
        cropProfileId: cropId,
        title: "Wheat Rabi Comparison",
        recommendedOfferId: offer1.id,
        bestMarketName: "Patna Bazar Samiti",
        bestGrossRevenue: 124500,
        bestTotalExpenses: 6000,
        bestNetEarnings: 118500,
        comparisonSnapshotJson: "[]",
      },
    });

    // 11. Dashboard metrics reflect actual saved records (and User B stays isolated at 0)
    const dashARes = await dashboardGET(
      makeRequest("http://localhost:3000/api/dashboard", { token: userAToken }),
    );
    expect(dashARes.status).toBe(200);
    const dashA = (await dashARes.json()) as {
      metrics: {
        totalCropProfiles: number;
        totalActiveMarketOffers: number;
        totalQuantityQuintals: number;
        totalSavedSellingAnalyses: number;
      };
      recentAnalyses: Array<{ bestMarketName: string; bestNetEarnings: number }>;
    };
    expect(dashA.metrics.totalCropProfiles).toBe(1);
    expect(dashA.metrics.totalActiveMarketOffers).toBe(2);
    expect(dashA.metrics.totalQuantityQuintals).toBe(50);
    expect(dashA.metrics.totalSavedSellingAnalyses).toBe(1);
    expect(dashA.recentAnalyses[0]?.bestMarketName).toBe("Patna Bazar Samiti");

    const dashB = (await (
      await dashboardGET(
        makeRequest("http://localhost:3000/api/dashboard", { token: userBToken }),
      )
    ).json()) as {
      metrics: {
        totalCropProfiles: number;
        totalActiveMarketOffers: number;
        totalQuantityQuintals: number;
        totalSavedSellingAnalyses: number;
      };
    };
    expect(dashB.metrics.totalCropProfiles).toBe(0);
    expect(dashB.metrics.totalActiveMarketOffers).toBe(0);
    expect(dashB.metrics.totalQuantityQuintals).toBe(0);
    expect(dashB.metrics.totalSavedSellingAnalyses).toBe(0);

    // Records API returns User A's analysis and isolates User B
    const recordsA = (await (
      await recordsGET(
        makeRequest("http://localhost:3000/api/records", { token: userAToken }),
      )
    ).json()) as { total: number; items: Array<{ bestNetEarnings: number }> };
    expect(recordsA.total).toBe(1);
    expect(recordsA.items[0]?.bestNetEarnings).toBe(118500);

    const recordsB = (await (
      await recordsGET(
        makeRequest("http://localhost:3000/api/records", { token: userBToken }),
      )
    ).json()) as { total: number };
    expect(recordsB.total).toBe(0);

    // 9. User A deletes second market offer
    const deleteOfferRes = await offerIdDELETE(
      makeRequest(`http://localhost:3000/api/offers/${offer2.id}`, {
        method: "DELETE",
        token: userAToken,
      }),
      { params: Promise.resolve({ id: offer2.id }) },
    );
    expect(deleteOfferRes.status).toBe(200);

    // Profile Settings update works
    const patchProfileRes = await profilePATCH(
      makeRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        token: userAToken,
        body: {
          name: "Farmer Alpha Updated",
          phone: "+91 9876543210",
          district: "Nalanda",
          state: "Bihar",
          preferredLanguage: "hi",
        },
      }),
    );
    expect(patchProfileRes.status).toBe(200);
    const { profile } = (await patchProfileRes.json()) as {
      profile: { name: string; district: string; preferredLanguage: string };
    };
    expect(profile.name).toBe("Farmer Alpha Updated");
    expect(profile.district).toBe("Nalanda");
    expect(profile.preferredLanguage).toBe("hi");

    // 10. Optional productionCostTotal persists across crop create, update, and clear
    const costCropRes = await cropsPOST(
      makeRequest("http://localhost:3000/api/crops", {
        method: "POST",
        token: userAToken,
        body: {
          cropName: "Mustard",
          variety: "Varuna",
          quantityQuintals: 20,
          productionSeason: "Rabi",
          productionCostTotal: 28500.5,
        },
      }),
    );
    expect(costCropRes.status).toBe(201);
    const { crop: createdCostCrop } = (await costCropRes.json()) as {
      crop: { id: string; productionCostTotal: number | null };
    };
    expect(createdCostCrop.productionCostTotal).toBe(28500.5);

    const badCostRes = await cropIdPATCH(
      makeRequest(`http://localhost:3000/api/crops/${createdCostCrop.id}`, {
        method: "PATCH",
        token: userAToken,
        body: { productionCostTotal: -500 },
      }),
      { params: Promise.resolve({ id: createdCostCrop.id }) },
    );
    expect(badCostRes.status).toBe(400);

    const clearCostRes = await cropIdPATCH(
      makeRequest(`http://localhost:3000/api/crops/${createdCostCrop.id}`, {
        method: "PATCH",
        token: userAToken,
        body: { productionCostTotal: null },
      }),
      { params: Promise.resolve({ id: createdCostCrop.id }) },
    );
    expect(clearCostRes.status).toBe(200);
    const { crop: clearedCostCrop } = (await clearCostRes.json()) as {
      crop: { productionCostTotal: number | null };
    };
    expect(clearedCostCrop.productionCostTotal).toBeNull();
  });
});
