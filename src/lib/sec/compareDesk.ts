// ---------------------------------------------------------------------------
// Saved research workspace: peer comparison from SEC filings.
// Same metrics, same definitions and the same span for every company in the
// table; each figure keeps its own fiscal period, form, filing date and link.
// A snapshot of a result can be saved and reopened; refreshing marks what
// changed instead of silently replacing the original numbers.
// ---------------------------------------------------------------------------

import { FILING_CALCULATIONS } from "../calc/registry.js";
import { EARNINGS_COMPANIES } from "./earningsCompanies.js";
import type { CompanyEntry, CompanyFacts, EarningsMetricKey, FactRow } from "./companyFacts.js";
import { edgarFilingUrl } from "./companyFacts.js";
import { periodRows, latestReportedQuarter } from "./fiscalPeriods.js";
import type { CompanyFacts as Facts } from "./companyFacts.js";

export const COMPARE_METRICS: readonly EarningsMetricKey[] = ["revenue", "operatingIncome", "netIncome", "epsDiluted", "operatingCashFlow"];

export type CompareSpan = "fy" | "q";

export interface CompareRequest {
  companies: CompanyEntry[];
  span: CompareSpan;
  /** True when the user explicitly asked for annual or quarterly. */
  explicitSpan: boolean;
}

export interface CompareCitation { form: string; filed: string; accn: string; url: string }

export interface CompareCellOk {
  status: "ok";
  value: number;
  unit: "USD" | "USD/shares";
  period: { span: CompareSpan; fy: number; fp: string; end: string };
  citation: CompareCitation;
}

export interface CompareMarginOk {
  status: "ok";
  computed: true;
  marginPct: number;
  numerator: { value: number; accn: string };
  denominator: { value: number; accn: string };
  period: { span: CompareSpan; fy: number; fp: string; end: string };
  citation: CompareCitation;
}

/** Refusal causes the comparison card can honestly distinguish. Legacy saved
 * snapshots may carry only "not-reported"; new values are additive. */
export type CompareRefusalReason = "not-reported" | "not-yet-reported" | "metric-absent" | "ytd-only" | "annual-covers-quarter" | "unavailable" | "margin-not-computed";
export interface CompareCellRefused { status: "refused"; reason: CompareRefusalReason }

export type CompareCell = CompareCellOk | CompareMarginOk | CompareCellRefused;

export interface CompareResult {
  kind: "sec-comparison";
  span: CompareSpan;
  tickers: string[];
  /** metric -> ticker -> cell */
  cells: Record<string, Record<string, CompareCell>>;
  /** ISO date the data was checked. */
  generatedAt: string;
}

const UNIT: Record<EarningsMetricKey, "USD" | "USD/shares"> = {
  revenue: "USD", operatingIncome: "USD", netIncome: "USD", epsDiluted: "USD/shares", operatingCashFlow: "USD",
};

const COMPARE_INTENT = /השוו?|השוואה|מול\s|לעומת|\bcompar|\bversus\b|\bvs\.?\b/i;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The shared company regexes reject a name directly after a one-letter
 * Hebrew prefix (למיקרוסופט). Comparison phrasing does that constantly, so
 * allow the canonical Hebrew name after a prefix letter here. */
function companyMentioned(c: (typeof EARNINGS_COMPANIES)[number], text: string): boolean {
  return c.re.test(text) || new RegExp(`[ולבהמכשה]${esc(c.name.he)}(?![א-ת])`).test(text);
}
const QUARTER_RE = /רבעון|\bquarter(?:ly)?\b/i;
const ANNUAL_RE = /שנתי|שנת הכספים|\bannual|\bfiscal year\b/i;

/**
 * Parses a request to compare two to four supported companies. Returns null
 * for anything else, including single-company questions (the earnings desk
 * owns those) and comparisons with no comparison word.
 */
export function parseCompareRequest(text: string): CompareRequest | null {
  if (text.length > 220 || !COMPARE_INTENT.test(text)) return null;
  const found = EARNINGS_COMPANIES.filter((c) => companyMentioned(c, text));
  const companies = found.filter((c, i) => found.findIndex((o) => o.ticker === c.ticker) === i);
  if (companies.length < 2 || companies.length > 4) return null;
  const span: CompareSpan = QUARTER_RE.test(text) ? "q" : "fy";
  return { companies, span, explicitSpan: QUARTER_RE.test(text) || ANNUAL_RE.test(text) };
}

function citationOf(company: CompanyEntry, row: FactRow): CompareCitation {
  return { form: row.form, filed: row.filed, accn: row.accn, url: edgarFilingUrl(company.cik, row.accn) };
}

function latestCell(company: CompanyEntry, facts: CompanyFacts, metric: EarningsMetricKey, span: CompareSpan): CompareCell {
  const reported = facts.metrics[metric];
  if (!reported) return { status: "refused", reason: "metric-absent" };
  if (reported.unit !== UNIT[metric]) return { status: "refused", reason: "not-reported" };
  const rows = periodRows(reported, span, facts.fiscalYearEndMonth);
  const row = rows.at(-1);
  // The newest quarter known from any metric. A year-to-date row ending at the
  // anchor is evidence of cumulative-only reporting; an annual anchor means
  // the newest filing covering the period is the annual report. Both are
  // stated as facts about the covered data, never substituted as a quarter.
  const anchor = span === "q" ? latestReportedQuarter(facts) : null;
  const ytdAtAnchor = anchor ? reported.rows.some((r) => r.span === "ytd" && r.end === anchor.end) : false;
  if (!row) {
    if (ytdAtAnchor) return { status: "refused", reason: "ytd-only" };
    return { status: "refused", reason: "not-reported" };
  }
  if (anchor && anchor.end > row.end) {
    if (ytdAtAnchor) return { status: "refused", reason: "ytd-only" };
    if (anchor.span === "fy") return { status: "refused", reason: "annual-covers-quarter" };
    return { status: "refused", reason: "not-reported" };
  }
  if (row.fy == null || row.fp == null) return { status: "refused", reason: "not-reported" };
  return { status: "ok", value: row.val, unit: UNIT[metric], period: { span, fy: row.fy, fp: row.fp, end: row.end }, citation: citationOf(company, row) };
}

/**
 * Builds the comparison table. Every company uses the same metric list and
 * the same span; each cell carries its own period and filing. A company that
 * lacks a verified standalone quarter (for example Apple after its 10-K) gets
 * a refusal cell, never the older quarter.
 */
export function buildComparison(factsByTicker: Record<string, CompanyFacts>, req: CompareRequest, generatedAt: string): CompareResult {
  const cells: CompareResult["cells"] = {};
  for (const metric of COMPARE_METRICS) {
    cells[metric] = {};
    for (const company of req.companies) {
      const facts = factsByTicker[company.ticker];
      cells[metric][company.ticker] = facts ? latestCell(company, facts, metric, req.span) : { status: "refused", reason: "unavailable" };
    }
  }
  const margin = FILING_CALCULATIONS.operatingMargin;
  cells.operatingMargin = {};
  for (const company of req.companies) {
    const facts = factsByTicker[company.ticker];
    const op = cells[margin.numerator][company.ticker];
    const rev = cells[margin.denominator][company.ticker];
    if (!facts || op.status !== "ok" || rev.status !== "ok" || !("value" in op) || !("value" in rev) || op.period.end !== rev.period.end) {
      cells.operatingMargin[company.ticker] = { status: "refused", reason: "margin-not-computed" };
      continue;
    }
    const marginPct = margin.calculate(op.value, rev.value);
    if (marginPct === null) {
      cells.operatingMargin[company.ticker] = { status: "refused", reason: "margin-not-computed" };
      continue;
    }
    cells.operatingMargin[company.ticker] = {
      status: "ok", computed: true, marginPct,
      numerator: { value: op.value, accn: op.citation.accn }, denominator: { value: rev.value, accn: rev.citation.accn },
      period: op.period, citation: op.citation,
    };
  }
  return { kind: "sec-comparison", span: req.span, tickers: req.companies.map((c) => c.ticker), cells, generatedAt };
}

export const COMPARE_ALL_METRICS: readonly string[] = [...COMPARE_METRICS, "operatingMargin"];

/**
 * Cell-by-cell diff between a saved snapshot and freshly fetched data, so a
 * reopened comparison shows exactly what moved instead of swapping numbers.
 * Keys are "metric:ticker" for cells whose value, period end or filing changed.
 */
export function diffComparison(saved: CompareResult, fresh: CompareResult): Record<string, { before: CompareCell; after: CompareCell }> {
  const changed: Record<string, { before: CompareCell; after: CompareCell }> = {};
  for (const metric of COMPARE_ALL_METRICS) {
    for (const ticker of fresh.tickers) {
      const before = saved.cells[metric]?.[ticker];
      const after = fresh.cells[metric]?.[ticker];
      if (!before || !after) continue;
      const sameValue = "value" in before && "value" in after && before.value === after.value;
      const sameMargin = "marginPct" in before && "marginPct" in after && before.marginPct === after.marginPct;
      const beforePeriod = "period" in before ? before.period.end : null;
      const afterPeriod = "period" in after ? after.period.end : null;
      const beforeAccn = "citation" in before ? before.citation.accn : null;
      const afterAccn = "citation" in after ? after.citation.accn : null;
      if (before.status !== after.status || beforePeriod !== afterPeriod || beforeAccn !== afterAccn || !(sameValue || sameMargin) || ("value" in before) !== ("value" in after)) {
        changed[`${metric}:${ticker}`] = { before, after };
      }
    }
  }
  return changed;
}

/** Loads each company's facts through the shared cached SEC route, in
 * parallel, and builds the table. Null only when every fetch failed; a
 * single failed company still gets refusal cells. */
export async function loadComparison(req: CompareRequest, fetcher: typeof fetch = fetch): Promise<CompareResult | null> {
  const entries = await Promise.all(req.companies.map(async (c) => {
    try {
      const r = await fetcher(`/api/sec-facts?ticker=${encodeURIComponent(c.ticker)}`);
      if (!r.ok) return [c.ticker, null] as const;
      const body = (await r.json()) as { facts?: Facts };
      return [c.ticker, body.facts ?? null] as const;
    } catch {
      return [c.ticker, null] as const;
    }
  }));
  if (entries.every(([, f]) => !f)) return null;
  const factsByTicker: Record<string, Facts> = {};
  for (const [t, f] of entries) if (f) factsByTicker[t] = f;
  return buildComparison(factsByTicker, req, new Date().toISOString().slice(0, 10));
}
