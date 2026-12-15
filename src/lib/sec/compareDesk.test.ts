import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CompanyFacts } from "./companyFacts";
import { buildComparison, diffComparison, parseCompareRequest, type CompareResult } from "./compareDesk";
import { EARNINGS_COMPANIES } from "./earningsCompanies";

const entry = (t: string) => EARNINGS_COMPANIES.find((c) => c.ticker === t)!;

const fx = (t: string) => JSON.parse(readFileSync(join(__dirname, "../benchmark/fixtures", `${t}.json`), "utf8")) as CompanyFacts;
const AAPL = fx("AAPL"), MSFT = fx("MSFT"), GOOGL = fx("GOOGL"), NVDA = fx("NVDA");
const ALL = { AAPL, MSFT, GOOGL, NVDA };
const DAY = "2026-12-15";

function build(tickers: string[], span: "fy" | "q" = "fy"): CompareResult {
  const req = { companies: tickers.map(entry), span, explicitSpan: true };
  return buildComparison(Object.fromEntries(tickers.map((t) => [t, ALL[t as keyof typeof ALL]])), req, DAY);
}

describe("parseCompareRequest", () => {
  it("parses two and three companies, Hebrew and English", () => {
    expect(parseCompareRequest("השווי את אפל למיקרוסופט")?.companies.map((c) => c.ticker)).toEqual(["AAPL", "MSFT"]);
    expect(parseCompareRequest("Compare Apple, Microsoft and NVIDIA")?.companies.map((c) => c.ticker)).toEqual(["AAPL", "MSFT", "NVDA"]);
    expect(parseCompareRequest("אפל מול גוגל")?.span).toBe("fy");
    expect(parseCompareRequest("Compare Apple vs Microsoft this quarter")?.span).toBe("q");
  });
  it("leaves single-company, company-less and unsupported questions alone", () => {
    expect(parseCompareRequest("מה ההבדל בין מניה לאג״ח?")).toBeNull();
    expect(parseCompareRequest("מה היו ההכנסות של אפל?")).toBeNull();
    expect(parseCompareRequest("Compare Apple with Berkshire Hathaway")).toBeNull();
    expect(parseCompareRequest("What was Apple revenue in fiscal 2026?")).toBeNull();
  });
});

describe("buildComparison", () => {
  it("gives each company its own fiscal period with a filing citation", () => {
    const r = build(["AAPL", "MSFT", "NVDA"]);
    const a = r.cells.revenue.AAPL, m = r.cells.revenue.MSFT, n = r.cells.revenue.NVDA;
    expect(a).toMatchObject({ status: "ok", value: 478834000000, period: { span: "fy", fy: 2026, end: "2026-09-26" } });
    expect(m).toMatchObject({ status: "ok", period: { span: "fy", end: "2026-06-30" } });
    expect(n).toMatchObject({ status: "ok", period: { span: "fy", end: "2026-01-25" } });
    for (const cell of [a, m, n]) {
      if (cell.status !== "ok" || !("citation" in cell)) throw new Error("expected cited cell");
      expect(cell.citation.url).toContain("https://www.sec.gov/Archives/edgar/data/");
      expect(cell.citation.accn).toBeTruthy();
    }
    expect(r.generatedAt).toBe(DAY);
  });
  it("labels the margin as computed with both raw figures", () => {
    const r = build(["NVDA"]);
    const g = r.cells.operatingMargin.NVDA;
    expect(g).toMatchObject({ status: "ok", computed: true, marginPct: 60.4 });
    if (g.status !== "ok" || !("marginPct" in g)) throw new Error("expected margin");
    expect(g.numerator.value).toBeTruthy();
    expect(g.denominator.value).toBeTruthy();
  });
  it("refuses Apple latest standalone quarter instead of substituting Q3", () => {
    const r = build(["AAPL", "MSFT"], "q");
    expect(r.cells.revenue.AAPL.status).toBe("refused");
    expect(r.cells.revenue.MSFT.status).toBe("ok");
  });
  it("refuses a missing company rather than inventing numbers", () => {
    const req = { companies: [entry("AAPL"), entry("MSFT")], span: "fy" as const, explicitSpan: true };
    const r = buildComparison({ AAPL }, req, DAY);
    expect(r.cells.revenue.MSFT.status).toBe("refused");
  });
});

describe("diffComparison", () => {
  it("reports only the cells whose value, period or filing moved", () => {
    const saved = build(["AAPL", "MSFT"]);
    const fresh = build(["AAPL", "MSFT"]);
    expect(diffComparison(saved, fresh)).toEqual({});
    const moved: CompareResult = JSON.parse(JSON.stringify(fresh));
    const cell = moved.cells.revenue.MSFT;
    if (cell.status !== "ok" || !("value" in cell)) throw new Error("expected value cell");
    cell.value += 1;
    const diff = diffComparison(saved, moved);
    expect(Object.keys(diff)).toEqual(["revenue:MSFT"]);
  });
});
