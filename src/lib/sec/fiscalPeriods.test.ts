import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { answerEarnings, parseEarningsRequest } from "../copilot/earningsDesk";
import type { CompanyFacts, FactRow } from "./companyFacts";
import { buildComparison } from "./compareDesk";
import { fiscalLabel, latestReportedQuarter, periodRows } from "./fiscalPeriods";

const fixture = (ticker: string) => JSON.parse(readFileSync(join(__dirname, "../benchmark/fixtures", `${ticker}.json`), "utf8")) as CompanyFacts;
const appleGrowth = "How much did Apple revenue grow in fiscal 2026 versus fiscal 2025?";
const nvidiaGrowth = "How much did Nvidia revenue grow in fiscal Q3 2027 versus the same quarter a year earlier?";

describe("shared SEC fiscal-period parity", () => {
  it.each([
    ["2026-09-26", 9, "fy", { fy: 2026, fp: "FY" }],
    ["2026-10-02", 9, "fy", { fy: 2026, fp: "FY" }],
    ["2026-10-25", 1, "q", { fy: 2027, fp: "Q3" }],
    ["2026-10-09", 9, "fy", null],
    ["2026-06-27", 9, "fy", null],
  ] as const)("labels by actual end date %s", (end, month, span, expected) => {
    expect(fiscalLabel(end, month, span)).toEqual(expected);
  });

  it("labels the actual underlying period, not the newer filing labels; rejects YTD and wrong forms", () => {
    const row: FactRow = { span: "q", start: "2026-07-27", end: "2026-10-25", val: 100, fy: 2028, fp: "Q1", form: "10-Q", filed: "2027-05-01", accn: "source" };
    expect(periodRows({ tag: "revenue", unit: "USD", rows: [row, { ...row, span: "ytd" }, { ...row, form: "10-K" }, { ...row, accn: "" }] }, "q", 1)).toEqual([{ ...row, fy: 2027, fp: "Q3" }]);
  });

  it("keeps the annual filing as a quarter anchor, not a substitute quarterly value", () => {
    const facts = fixture("AAPL");
    const req = parseEarningsRequest("What was Apple revenue in the latest reported quarter?")!;
    expect(latestReportedQuarter(facts)).toMatchObject({ end: "2026-09-26", fp: "Q4" });
    expect(answerEarnings(facts, req)).toMatchObject({ status: "refused" });
    const p = buildComparison({ AAPL: facts }, { companies: [req.company!], span: "q", explicitSpan: true }, "2026-12-15");
    expect(p.cells.revenue.AAPL).toMatchObject({ status: "refused" }); // original frozen regression: still refuses
    expect(p.cells.revenue.AAPL).toEqual({ status: "refused", reason: "annual-covers-quarter" }); // additive: grounded reason detail
  });

  it("retains the same fiscal-quarter comparison and cited prior despite date drift", () => {
    const facts = fixture("NVDA");
    const req = parseEarningsRequest(nvidiaGrowth)!;
    expect(answerEarnings(facts, req)).toMatchObject({ period: { span: "q", fy: 2027, fp: "Q3", end: "2026-10-25" }, compare: { changePct: 103.2, prior: { end: "2025-10-26", accn: "0001045810-25-000230" } } });
    const withoutPrior = facts.metrics.revenue!;
    withoutPrior.rows = withoutPrior.rows.filter((row) => row.end !== "2025-10-26");
    expect(answerEarnings(facts, req)).toMatchObject({ status: "refused", reason: "not-reported" });
  });

  it("does not replace a zero or YTD-only previous FY with a different annual value", () => {
    const req = parseEarningsRequest(appleGrowth)!;
    for (const mode of ["zero", "ytd"] as const) {
      const facts = fixture("AAPL");
      const previous = facts.metrics.revenue!.rows.filter((row) => row.span === "fy" && row.end === "2025-09-27");
      expect(previous.length).toBeGreaterThan(0);
      for (const row of previous) {
        if (mode === "zero") row.val = 0;
        else row.span = "ytd";
      }
      expect(answerEarnings(facts, req)).toMatchObject({ status: "refused", reason: "not-reported" });
    }
  });

  it("retains SEC YoY's absolute-prior convention for a negative prior", () => {
    const facts = fixture("AAPL");
    for (const row of facts.metrics.revenue!.rows) {
      if (row.span !== "fy") continue;
      if (row.end === "2025-09-27") row.val = -200;
      if (row.end === "2026-09-26") row.val = -100;
    }
    expect(answerEarnings(facts, parseEarningsRequest(appleGrowth)!)).toMatchObject({ status: "ok", compare: { changePct: 50, prior: { value: -200 } } });
  });
});
