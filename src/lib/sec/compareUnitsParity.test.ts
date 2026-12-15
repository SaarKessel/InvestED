import { describe, expect, it, vi } from "vitest";
import { fetchCompanyFacts } from "./companyFacts";
import { loadComparison, parseCompareRequest } from "./compareDesk";
import { decodeSnapshot, encodeSnapshot } from "./compareSnapshot";

const req = parseCompareRequest("Compare Apple and Microsoft")!;
const periods = {
  AAPL: { start: "2025-09-28", end: "2026-09-26", filed: "2026-11-03", accn: "0000320193-26-000999" },
  MSFT: { start: "2025-07-01", end: "2026-06-30", filed: "2026-07-29", accn: "0001193125-26-000999" },
};

// Frozen, synthetic EDGAR records. An existing covered company may legitimately
// receive a metric with a different unit; it must not be labeled as USD here.
async function fixtureRun(revenueUnit: string, epsUnit: string) {
  const delivered: string[] = [];
  const fetcher: typeof fetch = vi.fn(async (input) => {
    const ticker = new URL(String(input), "https://fixture.invalid").searchParams.get("ticker");
    const company = req.companies.find(c => c.ticker === ticker)!;
    const date = periods[company.ticker as keyof typeof periods];
    const row = { ...date, fy: 2026, fp: "FY", form: "10-K" };
    const raw = { facts: { "us-gaap": {
      RevenueFromContractWithCustomerExcludingAssessedTax: { units: { [ticker === "AAPL" ? revenueUnit : "USD"]: [{ ...row, val: 400 }] } },
      OperatingIncomeLoss: { units: { USD: [{ ...row, val: 120 }] } },
      EarningsPerShareDiluted: { units: { [ticker === "AAPL" ? epsUnit : "USD/shares"]: [{ ...row, val: 2.75 }] } },
    } } };
    // Exercise the normal SEC adapter, then pass the produced API payload to
    // the exact comparison loader, with no HTTP transport or exposure to a live provider.
    const facts = await fetchCompanyFacts(company, async () => ({ ok: true, status: 200, text: async () => JSON.stringify(raw) }), "2026-12-15");
    if (ticker === "AAPL") delivered.push(facts.metrics.revenue!.unit, facts.metrics.epsDiluted!.unit);
    return Response.json({ facts, cached: false });
  });
  const table = (await loadComparison(req, fetcher))!;
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(delivered).toEqual([revenueUnit, epsUnit]);
  return table;
}

describe("SEC comparison: unit boundary v1", () => {
  it("does not present EUR revenue or its USD-based margin when the normal adapter delivers EUR", async () => {
    const table = await fixtureRun("EUR", "USD/shares");
    expect(table.cells.revenue.AAPL).toEqual({ status: "refused", reason: "not-reported" });
    expect(table.cells.operatingMargin.AAPL).toMatchObject({ status: "refused" }); // original frozen regression: still refuses
    expect(table.cells.operatingMargin.AAPL).toEqual({ status: "refused", reason: "margin-not-computed" }); // additive: grounded reason detail
    expect(table.cells.epsDiluted.AAPL).toMatchObject({ status: "ok", value: 2.75, unit: "USD/shares" });
    expect(table.cells.operatingMargin.MSFT).toMatchObject({ status: "ok", marginPct: 30 });
  });

  it("does not label absolute USD as USD per share", async () => {
    const table = await fixtureRun("USD", "USD");
    expect(table.cells.epsDiluted.AAPL).toEqual({ status: "refused", reason: "not-reported" });
    expect(table.cells.revenue.AAPL).toMatchObject({ status: "ok", value: 400, unit: "USD" });
    expect(table.cells.epsDiluted.MSFT).toMatchObject({ status: "ok", value: 2.75, unit: "USD/shares" });
  });

  it("retains the valid units, each fiscal period and exact saved snapshot roundtrip", async () => {
    const table = await fixtureRun("USD", "USD/shares");
    expect(table).toMatchObject({ kind: "sec-comparison", span: "fy", tickers: ["AAPL", "MSFT"] });
    expect(table.cells.revenue.AAPL).toMatchObject({ status: "ok", value: 400, unit: "USD", period: { span: "fy", fy: 2026, fp: "FY", end: "2026-09-26" }, citation: { accn: periods.AAPL.accn } });
    expect(table.cells.epsDiluted.AAPL).toMatchObject({ status: "ok", value: 2.75, unit: "USD/shares" });
    expect(table.cells.revenue.MSFT).toMatchObject({ status: "ok", period: { span: "fy", fy: 2026, fp: "FY", end: "2026-06-30" }, citation: { accn: periods.MSFT.accn } });
    expect(decodeSnapshot(encodeSnapshot(table))).toEqual(table);
  });
});
