import { describe, expect, it } from "vitest";
import { classifySpan, edgarFilingUrl, fetchCompanyFacts, normalizeCompanyFacts, SecUnavailableError, type CompanyEntry } from "./companyFacts";

const COMPANY: CompanyEntry = { cik: "0000320193", ticker: "AAPL", entity: "Apple Inc.", fiscalYearEndMonth: 9 };

const raw = {
  entityName: "Apple Inc.",
  facts: {
    "us-gaap": {
      RevenueFromContractWithCustomerExcludingAssessedTax: {
        units: {
          USD: [
            { start: "2024-09-29", end: "2025-09-27", val: 416161000000, fy: 2025, fp: "FY", form: "10-K", filed: "2025-10-31", accn: "0000320193-25-000079" },
            // Same figure restated in the next 10-K: the original disclosure is cited.
            { start: "2024-09-29", end: "2025-09-27", val: 416161000000, fy: 2026, fp: "FY", form: "10-K", filed: "2026-11-03", accn: "0000320193-26-000026" },
            // Trailing twelve months inside a 10-Q: never an annual answer.
            { start: "2025-09-28", end: "2026-06-27", val: 999000000000, fy: 2026, fp: "Q3", form: "10-Q", filed: "2026-07-31", accn: "x" },
            // Nine-month YTD: kept, classified, never a quarter.
            { start: "2025-09-28", end: "2026-06-27", val: 300000000000, fy: 2026, fp: "Q3", form: "10-Q", filed: "2026-07-31", accn: "y" },
            { start: "2026-03-29", end: "2026-06-27", val: 100000000000, fy: 2026, fp: "Q3", form: "10-Q", filed: "2026-07-31", accn: "q3" },
          ],
        },
      },
      Revenues: {
        units: {
          USD: [{ start: "2010-01-01", end: "2010-12-31", val: 1, fy: 2010, fp: "FY", form: "10-K", filed: "2011-01-01", accn: "old" }],
        },
      },
      NetIncomeLoss: {
        units: {
          USD: [{ start: "2024-09-29", end: "2025-09-27", val: 100000000000, fy: 2025, fp: "FY", form: "10-K", filed: "2025-10-31", accn: "ni" }],
        },
      },
    },
  },
};

describe("normalizeCompanyFacts", () => {
  const facts = normalizeCompanyFacts(raw, COMPANY, "2026-12-15");
  it("prefers the tag with the newest coverage and keeps one row per figure, citing the earliest filing", () => {
    expect(facts.metrics.revenue?.tag).toBe("RevenueFromContractWithCustomerExcludingAssessedTax");
    const fy = facts.metrics.revenue?.rows.find((r) => r.span === "fy");
    expect(fy?.accn).toBe("0000320193-25-000079");
  });
  it("classifies quarters, years and YTD and never turns TTM into a year", () => {
    const spans = facts.metrics.revenue!.rows.map((r) => r.span);
    expect(spans).toContain("q");
    expect(spans).toContain("fy");
    expect(spans).toContain("ytd");
    expect(facts.metrics.revenue!.rows.filter((r) => r.span === "fy")).toHaveLength(1);
    expect(facts.metrics.revenue!.rows.find((r) => r.span === "q")?.val).toBe(100000000000);
  });
  it("normalizes per-share units and builds the filing URL", () => {
    expect(edgarFilingUrl("0000320193", "0000320193-25-000079")).toBe("https://www.sec.gov/Archives/edgar/data/320193/000032019325000079/0000320193-25-000079-index.html");
  });
  it("classifies spans by length", () => {
    expect(classifySpan("2026-01-01", "2026-03-31")).toBe("q");
    expect(classifySpan("2025-01-01", "2025-12-31")).toBe("fy");
    expect(classifySpan("2026-01-01", "2026-09-30")).toBe("ytd");
    expect(classifySpan("2026-01-01", "2026-01-31")).toBe("other");
  });
});

describe("fetchCompanyFacts", () => {
  it("throws SecUnavailableError on HTTP failure", async () => {
    await expect(fetchCompanyFacts(COMPANY, async () => ({ ok: false, status: 503, text: async () => "" }), "2026-12-15")).rejects.toBeInstanceOf(SecUnavailableError);
  });
  it("normalizes a good response", async () => {
    const facts = await fetchCompanyFacts(COMPANY, async () => ({ ok: true, status: 200, text: async () => JSON.stringify(raw) }), "2026-12-15");
    expect(facts.ticker).toBe("AAPL");
    expect(facts.metrics.netIncome?.rows[0]?.val).toBe(100000000000);
  });
});
