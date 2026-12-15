import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { answerEarnings, parseEarningsRequest } from "../copilot/earningsDesk";
import type { CompanyFacts } from "../sec/companyFacts";
import { buildComparison } from "../sec/compareDesk";
import { FILING_CALCULATIONS } from "./registry";

const fixture = (ticker: string) => JSON.parse(readFileSync(join(__dirname, "../benchmark/fixtures", `${ticker}.json`), "utf8")) as CompanyFacts;

function compareSameFacts(ticker: string, company: string, span: "fy" | "q", expected: number) {
  const facts = fixture(ticker);
  const req = parseEarningsRequest(`What was ${company} operating margin ${span === "q" ? "last quarter" : ""}?`)!;
  const chat = answerEarnings(facts, req);
  const peer = buildComparison({ [ticker]: facts }, { companies: [req.company!], span, explicitSpan: true }, "2026-12-15").cells.operatingMargin[ticker];
  expect(chat).toMatchObject({ status: "ok", margin: { marginPct: expected } });
  expect(peer).toMatchObject({ status: "ok", marginPct: expected, computed: true });
  if (peer.status !== "ok" || !("marginPct" in peer)) throw new Error("Expected a cited margin cell");
  expect(peer.period).toMatchObject({ span, fy: chat.period?.fy, fp: chat.period?.fp, end: chat.period?.end });
  expect(peer.numerator).toMatchObject({ value: chat.margin?.numerator.value, accn: chat.margin?.numerator.accn });
  expect(peer.denominator).toMatchObject({ value: chat.margin?.denominator.value, accn: chat.margin?.denominator.accn });
}

describe("filing margin registry foundation", () => {
  it("names both existing numerator definitions, units and fiscal scope", () => {
    expect(FILING_CALCULATIONS.operatingMargin.numerator).toBe("operatingIncome");
    expect(FILING_CALCULATIONS.netMargin.numerator).toBe("netIncome");
    for (const spec of Object.values(FILING_CALCULATIONS)) {
      expect(spec).toMatchObject({ denominator: "revenue", inputUnit: "USD", outputUnit: "%", period: "same-company-and-fiscal-period", spans: ["fy", "q"], decimalPlaces: 1 });
      expect(spec.calculate(2, 3)).toBe(66.7);
      expect(spec.calculate(-2, 3)).toBe(-66.7);
      expect(spec.calculate(0, 3)).toBe(0);
      expect(spec.calculate(10, 0)).toBeNull();
    }
  });
  it.each([
    ["AAPL", "Apple", "fy", 33],
    ["MSFT", "Microsoft", "fy", 46.8],
    ["NVDA", "Nvidia", "fy", 60.4],
    ["NVDA", "Nvidia", "q", 66.9],
  ] as const)("matches chat and research comparison for %s", compareSameFacts);
  it("keeps net margin on the same cited Apple fiscal year", () => {
    const a = answerEarnings(fixture("AAPL"), parseEarningsRequest("What was Apple net margin in fiscal 2026?")!);
    expect(a).toMatchObject({ status: "ok", period: { span: "fy", fy: 2026 }, margin: { marginPct: 27.6, numerator: { metric: "netIncome", value: 132175000000 }, denominator: { metric: "revenue", value: 478834000000 } } });
  });
  it("refuses a zero denominator in both callers instead of substituting another period", () => {
    const facts = fixture("AAPL");
    for (const record of facts.metrics.revenue!.rows) {
      if (record.span === "fy" && record.end === "2026-09-26") record.val = 0;
    }
    const req = parseEarningsRequest("What was Apple operating margin in fiscal 2026?")!;
    expect(answerEarnings(facts, req)).toMatchObject({ status: "refused", reason: "not-reported" });
    const comparison = buildComparison({ AAPL: facts }, { companies: [req.company!], span: "fy", explicitSpan: true }, "2026-12-15");
    expect(comparison.cells.operatingMargin.AAPL).toMatchObject({ status: "refused" }); // original frozen regression: still refuses
    expect(comparison.cells.operatingMargin.AAPL).toEqual({ status: "refused", reason: "margin-not-computed" }); // additive: grounded reason detail
  });
  it("keeps missing latest Apple quarter a refusal in both callers", () => {
    const facts = fixture("AAPL");
    const req = parseEarningsRequest("What was Apple operating margin last quarter?")!;
    const chat = answerEarnings(facts, req);
    const comparison = buildComparison({ AAPL: facts }, { companies: [req.company!], span: "q", explicitSpan: true }, "2026-12-15");
    expect(chat).toMatchObject({ status: "refused", reason: "not-reported" });
    expect(comparison.cells.operatingMargin.AAPL).toMatchObject({ status: "refused" }); // original frozen regression: still refuses
    expect(comparison.cells.operatingMargin.AAPL).toEqual({ status: "refused", reason: "margin-not-computed" }); // additive: grounded reason detail
  });
});
