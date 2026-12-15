import { describe, expect, it, vi } from "vitest";
import { fetchCompanyFacts } from "./companyFacts";
import { loadComparison } from "./compareDesk";
import { EARNINGS_COMPANIES } from "./earningsCompanies";
import { decodeSnapshot, encodeSnapshot } from "./compareSnapshot";
import type { CompareResult } from "./compareDesk";

const TAG: Record<string, string> = {
  revenue: "RevenueFromContractWithCustomerExcludingAssessedTax",
  operatingIncome: "OperatingIncomeLoss",
  netIncome: "NetIncomeLoss",
  epsDiluted: "EarningsPerShareDiluted",
  operatingCashFlow: "NetCashProvidedByUsedInOperatingActivities",
};
const r = (start: string, end: string, val: number, form: string, filed: string, accn: string) =>
  ({ start, end, val, fy: 2026, fp: "Q3", form, filed, accn });
type MetricSpec = Record<string, { unit: string; rows: ReturnType<typeof r>[] }>;

async function run(spec: Record<string, MetricSpec>, span: "fy" | "q", failTicker?: string) {
  const companies = Object.keys(spec).map(t => EARNINGS_COMPANIES.find(c => c.ticker === t)!);
  const fetcher: typeof fetch = vi.fn(async (input) => {
    const ticker = new URL(String(input), "https://fixture.invalid").searchParams.get("ticker")!;
    if (ticker === failTicker) return new Response("upstream error", { status: 502 });
    const gaap: Record<string, unknown> = {};
    for (const [m, s] of Object.entries(spec[ticker])) gaap[TAG[m]] = { units: { [s.unit]: s.rows } };
    const company = companies.find(c => c.ticker === ticker)!;
    const facts = await fetchCompanyFacts(company, async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ facts: { "us-gaap": gaap } }) }) as never, "2026-12-15");
    return Response.json({ facts, cached: false });
  });
  const table = await loadComparison({ companies, span, explicitSpan: true }, fetcher);
  return table!;
}

// AAPL-shaped: standalone quarters through Q3, then a 10-K whose annual row
// is newer; no year-to-date row at the annual anchor end.
const aaplAnnual = (accn: string) => ({
  unit: "USD", rows: [
    r("2025-09-28", "2025-12-27", 100, "10-Q", "2026-01-30", `${accn}-q1`),
    r("2025-12-28", "2026-03-28", 100, "10-Q", "2026-05-01", `${accn}-q2`),
    r("2026-03-29", "2026-06-27", 100, "10-Q", "2026-07-31", `${accn}-q3`),
    r("2025-09-29", "2026-09-26", 400, "10-K", "2026-11-03", `${accn}-fy`),
  ],
});
// MSFT-shaped: standalone quarters through the newest quarter.
const msftQuarterly = (accn: string) => ({
  unit: "USD", rows: [
    r("2026-01-01", "2026-03-31", 100, "10-Q", "2026-04-25", `${accn}-q3`),
    r("2026-04-01", "2026-06-30", 100, "10-Q", "2026-07-29", `${accn}-q4`),
    r("2026-07-01", "2026-09-30", 100, "10-Q", "2026-10-28", `${accn}-q1`),
  ],
});

describe("SEC comparison refusal reasons v1", () => {
  it("marks a quarter covered only by a newer annual filing as annual-covers-quarter", async () => {
    const table = await run({
      AAPL: { revenue: aaplAnnual("a1") },
      MSFT: { revenue: msftQuarterly("m1") },
    }, "q");
    expect(table.cells.revenue.AAPL).toEqual({ status: "refused", reason: "annual-covers-quarter" });
    expect(table.cells.revenue.MSFT).toMatchObject({ status: "ok", value: 100, period: { end: "2026-09-30" } });
  });

  it("marks a metric reported only year-to-date at the anchor as ytd-only", async () => {
    const table = await run({
      MSFT: {
        revenue: msftQuarterly("m2"),
        operatingCashFlow: { unit: "USD", rows: [
          r("2026-01-01", "2026-03-31", 50, "10-Q", "2026-04-25", "m2-q3"),
          r("2026-04-01", "2026-06-30", 50, "10-Q", "2026-07-29", "m2-q4"),
          r("2026-01-01", "2026-09-30", 150, "10-Q", "2026-10-28", "m2-ytd"),
        ] },
      },
      AAPL: { revenue: aaplAnnual("a2") },
    }, "q");
    expect(table.cells.revenue.MSFT).toMatchObject({ status: "ok", period: { end: "2026-09-30" } });
    expect(table.cells.operatingCashFlow.MSFT).toEqual({ status: "refused", reason: "ytd-only" });
    expect(table.cells.revenue.AAPL).toEqual({ status: "refused", reason: "annual-covers-quarter" });
  });

  it("marks a metric the filer does not carry as metric-absent and the margin as margin-not-computed", async () => {
    const table = await run({
      JPM: { revenue: { unit: "USD", rows: [r("2025-01-01", "2025-12-31", 170, "10-K", "2026-02-15", "j1-fy")] } },
      AAPL: {
        revenue: { unit: "USD", rows: [r("2025-09-29", "2026-09-26", 400, "10-K", "2026-11-03", "a3-fy")] },
        operatingIncome: { unit: "USD", rows: [r("2025-09-29", "2026-09-26", 120, "10-K", "2026-11-03", "a3-fy")] },
      },
    }, "fy");
    expect(table.cells.operatingIncome.JPM).toEqual({ status: "refused", reason: "metric-absent" });
    expect(table.cells.operatingMargin.JPM).toEqual({ status: "refused", reason: "margin-not-computed" });
    expect(table.cells.revenue.JPM).toMatchObject({ status: "ok", value: 170 });
    expect(table.cells.operatingMargin.AAPL).toMatchObject({ status: "ok", marginPct: 30 });
  });

  it("marks cells unavailable only when the loader sees a fetch failure", async () => {
    const table = await run({
      AAPL: { revenue: { unit: "USD", rows: [r("2025-09-29", "2026-09-26", 400, "10-K", "2026-11-03", "a4-fy")] } },
      MSFT: { revenue: { unit: "USD", rows: [r("2025-07-01", "2026-06-30", 280, "10-K", "2026-07-29", "m4-fy")] } },
    }, "fy", "MSFT");
    expect(table.cells.revenue.MSFT).toEqual({ status: "refused", reason: "unavailable" });
    expect(table.cells.operatingMargin.MSFT).toEqual({ status: "refused", reason: "margin-not-computed" });
    expect(table.cells.revenue.AAPL).toMatchObject({ status: "ok" });
  });

  it("stays generic when a metric has no qualifying quarter and no year-to-date row", async () => {
    const table = await run({
      KO: { revenue: { unit: "USD", rows: [r("2025-01-01", "2025-12-31", 47, "10-K", "2026-02-20", "k1-fy")] } },
      AAPL: { revenue: aaplAnnual("a5") },
    }, "q");
    expect(table.cells.revenue.KO).toEqual({ status: "refused", reason: "not-reported" });
  });

  it("keeps legacy saved snapshots decodable with their original reason", () => {
    const legacy = {
      kind: "sec-comparison", span: "fy", tickers: ["AAPL", "MSFT"], generatedAt: "2026-12-01",
      cells: { revenue: { AAPL: { status: "refused", reason: "not-reported" }, MSFT: { status: "refused", reason: "not-reported" } } },
    } as unknown as CompareResult;
    expect(decodeSnapshot(encodeSnapshot(legacy))).toEqual(legacy);
  });
});
