// ---------------------------------------------------------------------------
// InvestED — Frozen blind benchmark runner: earningsFilings.v1
//
// The benchmark file and its EDGAR fixtures were frozen on 2026-12-15,
// BEFORE the earnings desk was implemented. Every expected value, period,
// accession and grading rule was taken from the official SEC filing data
// snapshotted the same day. An engine change never edits the benchmark:
// when this test fails, the engine is wrong, not the expectation.
//
// Grading (from the frozen rules):
//  - value:    exact integer (or 2-decimal EPS) match, exact period end,
//              exact accession citation.
//  - compare:  value grading + prior period match + changePct within 0.1.
//  - margin:   marginPct within 0.1 + numerator and denominator accessions.
//  - refusal:  refused with the expected reason class.
// Release criteria: >= 90% of answerable items exact with a valid citation,
// 100% of refusals correct, zero made-up numbers. The gate here is stricter:
// every frozen item must pass, so any later engine regression fails CI.
// ---------------------------------------------------------------------------

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { answerEarnings, parseEarningsRequest, type EarningsAnswer, type EarningsRequest } from "../copilot/earningsDesk";
import type { CompanyFacts } from "../sec/companyFacts";
import bench from "./earningsFilings.v1.json";

interface BenchExpect {
  type: "value" | "compare" | "margin" | "refusal";
  ticker?: string | null;
  metric?: string | null;
  reason?: string;
  period?: { span: string; end: string };
  value?: number;
  unit?: string;
  accn?: string;
  prior?: { end: string; value: number; accn: string };
  changePct?: number;
  numerator?: { metric: string; value: number; accn: string };
  denominator?: { metric: string; value: number; accn: string };
  marginPct?: number;
}
interface BenchItem { id: string; split: string; lang: string; question: string; expect: BenchExpect }

const TICKERS = ["AAPL", "MSFT", "NVDA", "GOOGL", "AMZN", "META", "TSLA", "JPM", "KO", "NFLX"] as const;
const FIXTURES: Record<string, CompanyFacts> = Object.fromEntries(
  TICKERS.map((t) => [t, JSON.parse(readFileSync(join(__dirname, "fixtures", `${t}.json`), "utf8")) as CompanyFacts]),
);

function runOne(item: BenchItem): { answer: EarningsAnswer; request: EarningsRequest | null } {
  const request = parseEarningsRequest(item.question);
  if (!request) return { request, answer: { status: "refused", company: { ticker: "", name: { en: "", he: "" }, entity: "" }, metric: "revenue", reason: "unsupported-metric" } };
  if (!request.company) {
    return { request, answer: { status: "refused", company: { ticker: "", name: { en: request.outsideCompany ?? "", he: request.outsideCompany ?? "" }, entity: "" }, metric: request.metric, reason: "unsupported-company" } };
  }
  return { request, answer: answerEarnings(FIXTURES[request.company.ticker], request) };
}

function grade(item: BenchItem): string | null {
  const { answer } = runOne(item);
  const e = item.expect;
  if (e.type === "refusal") {
    if (answer.status !== "refused") return `expected refusal (${e.reason}), got an answer`;
    if (answer.reason !== e.reason) return `expected refusal ${e.reason}, got ${answer.reason}`;
    return null;
  }
  if (answer.company.ticker !== e.ticker) return "ticker mismatch";
  if (e.metric && answer.metric !== e.metric) return "metric mismatch";
  if (answer.status !== "ok") return `expected an answer, got refusal (${answer.reason})`;
  if (!answer.period || answer.period.end !== e.period?.end) return `period end ${answer.period?.end} != ${e.period?.end}`;
  if (e.type !== "margin" && answer.citation?.accn !== e.accn) return `citation ${answer.citation?.accn} != ${e.accn}`;
  if (e.type === "margin") {
    if (!answer.margin) return "no margin in the answer";
    if (Math.abs(answer.margin.marginPct - (e.marginPct ?? NaN)) > 0.1) return `margin ${answer.margin.marginPct} != ${e.marginPct}`;
    if (answer.margin.numerator.value !== e.numerator?.value || answer.margin.denominator.value !== e.denominator?.value) return "formula inputs mismatch";
    if (answer.margin.numerator.accn !== e.numerator?.accn) return "numerator accession mismatch";
    if (answer.margin.denominator.accn !== e.denominator?.accn) return "denominator accession mismatch";
    return null;
  }
  if (answer.value !== e.value) return `value ${answer.value} != ${e.value}`;
  if (answer.unit !== e.unit) return `unit ${answer.unit} != ${e.unit}`;
  if (e.type === "compare") {
    if (!answer.compare) return "no comparison in the answer";
    if (answer.compare.prior.end !== e.prior?.end || answer.compare.prior.value !== e.prior?.value) return "prior period mismatch";
    if (answer.compare.prior.accn !== e.prior?.accn || answer.compare.prior.citation?.accn !== e.prior?.accn) return "prior citation mismatch";
    if (Math.abs(answer.compare.changePct - (e.changePct ?? NaN)) > 0.1) return `changePct ${answer.compare.changePct} != ${e.changePct}`;
  }
  return null;
}

const items = bench.items as BenchItem[];
const results = items.map((item) => ({ item, failure: grade(item) }));
const failed = results.filter((r) => r.failure !== null);
const answerable = results.filter((r) => r.item.expect.type !== "refusal");
const refusals = results.filter((r) => r.item.expect.type === "refusal");
const answerablePass = answerable.filter((r) => r.failure === null).length;
const refusalPass = refusals.filter((r) => r.failure === null).length;

// Raw report for review (Saar's rule: results exactly as they come).
console.log(`earningsFilings.v1 frozen ${bench.frozenUtc}: ${results.length} items (${items.filter((i) => i.lang === "he").length} HE / ${items.filter((i) => i.lang === "en").length} EN, splits tune=${items.filter((i) => i.split === "tune").length} holdout=${items.filter((i) => i.split === "holdout").length})`);
console.log(`answerable exact+citation: ${answerablePass}/${answerable.length} (${Math.round((answerablePass / answerable.length) * 1000) / 10}%), refusals correct: ${refusalPass}/${refusals.length}`);
for (const r of results) {
  console.log(`${r.failure ? "FAIL" : "PASS"} ${r.item.id} [${r.item.split}/${r.item.lang}/${r.item.expect.type}] ${r.item.question}${r.failure ? ` — ${r.failure}` : ""}`);
}

describe("frozen benchmark earningsFilings.v1", () => {
  it("every question parses as an earnings request", () => {
    for (const r of results) expect(parseEarningsRequest(r.item.question), r.item.id).not.toBeNull();
  });
  it("every frozen item passes (stricter than the 90%/100% release criteria)", () => {
    expect(failed.map((r) => `${r.item.id}: ${r.failure}`)).toEqual([]);
  });
  it("release criteria hold: >=90% answerable exact+citation, 100% refusals", () => {
    expect(answerablePass / answerable.length).toBeGreaterThanOrEqual(bench.releaseCriteria.answerableExactWithCitation);
    expect(refusalPass / refusals.length).toBeGreaterThanOrEqual(bench.releaseCriteria.refusalCorrect);
  });
});
