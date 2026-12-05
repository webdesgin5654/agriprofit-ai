import { formatDateShort, formatINR, formatQuintals } from "@/lib/format";
import type { SellingComparisonSnapshot } from "@/server/services/selling-analysis.service";

function escapeHtml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatFilenameSlug(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 48) || "selling-report"
  );
}

export function buildSellingReportHtml(params: {
  title: string;
  snapshot: SellingComparisonSnapshot;
}): string {
  const { title, snapshot } = params;
  const {
    cropSnapshot,
    selectedQuantity,
    comparison,
    recommendation,
    simulation,
    scenarioType,
    calculationVersion,
    calculatedAt,
  } = snapshot;

  const offerRowsHtml = comparison.allOffers
    .map((offer) => {
      const rankLabel =
        offer.rankTag === "BEST"
          ? "#1 Best"
          : offer.rankTag === "SECOND_BEST"
            ? "#2 Second-Best"
            : offer.rankTag === "LOWEST"
              ? `#${offer.rank ?? "-"} Lowest`
              : offer.rankTag === "INELIGIBLE"
                ? "Ineligible (Stock)"
                : `#${offer.rank ?? "-"}`;

      return `
        <tr>
          <td>
            <strong>${escapeHtml(offer.marketName)}</strong><br />
            <span class="muted">${escapeHtml(offer.location || "Location not specified")}${offer.buyerName ? ` · Buyer: ${escapeHtml(offer.buyerName)}` : ""}</span><br />
            <span class="tag">${escapeHtml(rankLabel)} · User-Entered Data</span>
          </td>
          <td class="num">${escapeHtml(formatINR(offer.offeredPricePerQuintal))}</td>
          <td class="num">${escapeHtml(formatQuintals(offer.availableQuantity))}</td>
          <td class="num">${escapeHtml(formatINR(offer.grossRevenue))}</td>
          <td class="num">
            <strong>${escapeHtml(formatINR(offer.totalExpenses))}</strong><br />
            <span class="muted">
              Tr: ${escapeHtml(formatINR(offer.expenses.transportCost))},
              Com: ${escapeHtml(formatINR(offer.expenses.commissionCost))},
              Pkg: ${escapeHtml(formatINR(offer.expenses.packagingCost))},
              Ld: ${escapeHtml(formatINR(offer.expenses.loadingCost))},
              St: ${escapeHtml(formatINR(offer.expenses.storageCost))},
              Oth: ${escapeHtml(formatINR(offer.expenses.otherExpenses))}
            </span>
          </td>
          <td class="num">
            <strong>${escapeHtml(formatINR(offer.netSellingEarnings))}</strong><br />
            <span class="muted">${escapeHtml(formatINR(offer.netEarningsPerQuintal))}/qtl</span>
          </td>
        </tr>
      `;
    })
    .join("");

  const simulationSectionHtml = simulation
    ? `
      <section class="card">
        <h2>What-If Scenario Comparison (Non-Destructive Simulation)</h2>
        <p class="muted">Original market offer in database was preserved unchanged.</p>
        <table>
          <thead>
            <tr>
              <th>Metric</th>
              <th class="num">Original Offer</th>
              <th class="num">Simulated Scenario</th>
              <th class="num">Difference</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Offered Price / Quintal</td>
              <td class="num">${escapeHtml(formatINR(simulation.original.offeredPricePerQuintal))}</td>
              <td class="num">${escapeHtml(formatINR(simulation.simulated.offeredPricePerQuintal))}</td>
              <td class="num">${escapeHtml(formatINR(simulation.simulated.offeredPricePerQuintal - simulation.original.offeredPricePerQuintal))}</td>
            </tr>
            <tr>
              <td>Gross Revenue</td>
              <td class="num">${escapeHtml(formatINR(simulation.original.grossRevenue))}</td>
              <td class="num">${escapeHtml(formatINR(simulation.simulated.grossRevenue))}</td>
              <td class="num">${escapeHtml(formatINR(simulation.deltas.grossRevenueDelta))}</td>
            </tr>
            <tr>
              <td>Total Selling Expenses</td>
              <td class="num">${escapeHtml(formatINR(simulation.original.totalExpenses))}</td>
              <td class="num">${escapeHtml(formatINR(simulation.simulated.totalExpenses))}</td>
              <td class="num">${escapeHtml(formatINR(simulation.deltas.totalExpensesDelta))}</td>
            </tr>
            <tr>
              <td><strong>${escapeHtml(comparison.earningsLabel)}</strong></td>
              <td class="num">${escapeHtml(formatINR(simulation.original.netSellingEarnings))}</td>
              <td class="num"><strong>${escapeHtml(formatINR(simulation.simulated.netSellingEarnings))}</strong></td>
              <td class="num"><strong>${escapeHtml(formatINR(simulation.deltas.netSellingEarningsDelta))}</strong></td>
            </tr>
          </tbody>
        </table>
      </section>
    `
    : "";

  const reasonsHtml = recommendation.reasons
    .map((r) => `<li>${escapeHtml(r)}</li>`)
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} — AgriProfit AI Selling Report</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #17211b; background: #f8faf7; margin: 0; padding: 24px; line-height: 1.5; }
    .container { max-width: 960px; margin: 0 auto; }
    .header { background: #14532d; color: #ffffff; padding: 20px 24px; border-radius: 12px; margin-bottom: 20px; }
    .header h1 { margin: 0 0 6px 0; font-size: 22px; }
    .header p { margin: 0; font-size: 13px; color: #e2efe6; }
    .card { background: #ffffff; border: 1px solid #dce5d8; border-radius: 12px; padding: 18px 20px; margin-bottom: 18px; }
    .card h2 { margin: 0 0 10px 0; font-size: 16px; color: #14532d; }
    .meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
    .meta-item { border: 1px solid #dce5d8; border-radius: 8px; padding: 10px 12px; background: #f8faf7; }
    .meta-label { font-size: 11px; color: #4b5e52; text-transform: uppercase; letter-spacing: 0.04em; }
    .meta-val { font-size: 15px; font-weight: 700; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
    th, td { border-bottom: 1px solid #dce5d8; padding: 10px 8px; text-align: left; vertical-align: top; }
    th { background: #f1f6ef; color: #4b5e52; font-size: 12px; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .muted { font-size: 11px; color: #4b5e52; white-space: normal; }
    .tag { display: inline-block; font-size: 11px; font-weight: 600; color: #14532d; margin-top: 2px; }
    ul { margin: 8px 0 0 18px; padding: 0; font-size: 13px; }
    .disclaimer { font-size: 12px; color: #4b5e52; border-top: 1px solid #dce5d8; padding-top: 12px; margin-top: 12px; }
    @media print { body { background: #ffffff; padding: 0; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>AgriProfit AI — Deterministic Selling Comparison Report</h1>
      <p>${escapeHtml(title)} · Scenario: ${escapeHtml(scenarioType)} · Calculation Engine v${escapeHtml(calculationVersion)} · Generated ${escapeHtml(formatDateShort(calculatedAt))}</p>
    </div>

    <section class="card">
      <h2>Crop &amp; Quantity Summary</h2>
      <div class="meta-grid">
        <div class="meta-item">
          <div class="meta-label">Crop Profile</div>
          <div class="meta-val">${escapeHtml(cropSnapshot.cropName)}${cropSnapshot.variety ? ` (${escapeHtml(cropSnapshot.variety)})` : ""}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Production Season</div>
          <div class="meta-val">${escapeHtml(cropSnapshot.productionSeason)}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Selected Selling Quantity</div>
          <div class="meta-val">${escapeHtml(formatQuintals(selectedQuantity))}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Total Harvest Listed</div>
          <div class="meta-val">${escapeHtml(formatQuintals(cropSnapshot.quantityQuintals))}</div>
        </div>
      </div>
    </section>

    <section class="card">
      <h2>Explainable Recommendation (${escapeHtml(comparison.earningsLabel)})</h2>
      <p><strong>${escapeHtml(recommendation.headline)}</strong></p>
      <p>${escapeHtml(recommendation.summary)}</p>
      <ul>${reasonsHtml}</ul>
      <p class="disclaimer">${escapeHtml(recommendation.disclaimer)}</p>
    </section>

    <section class="card">
      <h2>Market Comparison &amp; Itemized Expense Breakdown</h2>
      <table>
        <thead>
          <tr>
            <th>Market &amp; Ranking</th>
            <th class="num">Price / qtl</th>
            <th class="num">Available Stock</th>
            <th class="num">Gross Revenue</th>
            <th class="num">Total Expenses</th>
            <th class="num">${escapeHtml(comparison.earningsLabel)}</th>
          </tr>
        </thead>
        <tbody>
          ${offerRowsHtml}
        </tbody>
      </table>
    </section>

    ${simulationSectionHtml}
  </div>
</body>
</html>`;
}

export function downloadSellingReportHtml(params: {
  title: string;
  snapshot: SellingComparisonSnapshot;
}): void {
  const html = buildSellingReportHtml(params);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const datePart = params.snapshot.calculatedAt.slice(0, 10) || "report";
  link.href = url;
  link.download = `agriprofit-${formatFilenameSlug(params.title)}-${datePart}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
