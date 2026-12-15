// ---------------------------------------------------------------------------
// InvestED — Filing-grounded earnings desk (client)
//
// Answers "what was X's revenue / net income / operating income / EPS /
// operating cash flow / margin" for a first set of ten US companies, from
// official SEC EDGAR XBRL company facts only. Every number carries the
// fiscal period, the form, the filing date and the accession it came from.
// A computed figure (margin, year-over-year change) always shows its
// formula. When the requested figure is not in the filings — an unreported
// metric, a period not yet filed, a company outside coverage, or a quarter
// that was only disclosed year-to-date — the desk says exactly that instead
// of substituting another figure.
// ---------------------------------------------------------------------------

import { FILING_CALCULATIONS } from "../calc/registry.js";
import type { CompanyEntry, CompanyFacts, EarningsMetricKey, FactRow, MetricFacts } from "../sec/companyFacts.js";
import { edgarFilingUrl } from "../sec/companyFacts.js";
import { EARNINGS_COMPANIES, type EarningsCompany } from "../sec/earningsCompanies.js";

export type EarningsMetric = EarningsMetricKey | "operatingMargin" | "netMargin" | "freeCashFlow" | "grossMargin";

export interface EarningsPeriod {
  kind: "latest-fy" | "latest-q" | "fy" | "q";
  fy?: number;
  fp?: "Q1" | "Q2" | "Q3" | "Q4";
}

export interface EarningsRequest {
  company: EarningsCompany | null;
  /** The company token the question named, when it is outside coverage. */
  outsideCompany: string | null;
  metric: EarningsMetric;
  period: EarningsPeriod;
  compare: boolean;
  scopeBlocked?: boolean;
}

export type EarningsRefusalReason = "unsupported-company" | "unsupported-metric" | "not-reported" | "not-yet-reported" | "ytd-only" | "unsupported-scope";

export interface EarningsCitation {
  form: string;
  filed: string;
  accn: string;
  url: string;
}

export interface EarningsAnswer {
  status: "ok" | "refused";
  company: { ticker: string; name: { en: string; he: string }; entity: string };
  metric: EarningsMetric;
  reason?: EarningsRefusalReason;
  period?: { span: "fy" | "q"; fy: number | null; fp: string | null; start: string; end: string };
  value?: number;
  unit?: string;
  citation?: EarningsCitation;
  compare?: { prior: { end: string; value: number; accn: string; citation?: EarningsCitation }; changePct: number } | null;
  margin?: { which: "op" | "net"; numerator: { metric: EarningsMetricKey; value: number; accn: string }; denominator: { metric: "revenue"; value: number; accn: string }; marginPct: number };
  /** Latest period that IS available, so a refusal can point at it. */
  latestAvailableEnd?: string;
}

const METRIC_RES: [EarningsMetric, RegExp][] = [
  ["operatingCashFlow", /\boperating cash flow\b|\bcash flow from operations\b|תזרים(?:\s+מזומנים)?\s+(?:ה)?תפעולי|תזרים מתפעול/i],
  ["freeCashFlow", /\bfree cash flow\b|תזרים\s+(?:ה)?חופשי/i],
  ["operatingMargin", /\boperating margin\b|שוליים תפעוליים|השוליים התפעוליים/i],
  ["netMargin", /\bnet margin\b|\bprofit margin\b|שוליים נקיים|השוליים הנקיים/i],
  ["grossMargin", /\bgross margin\b|שוליים גולמיים|השוליים הגולמיים/i],
  ["epsDiluted", /\b(?:diluted )?eps\b|\bearnings per share\b|\bdiluted earnings per share\b|רווח(?: המדולל| מדולל)? למניה(?: המדולל| מדולל)?/i],
  ["operatingIncome", /\boperating (?:income|profit|earnings)\b|רווח תפעולי|הרווח התפעולי/i],
  ["netIncome", /\bnet (?:income|profit|earnings)\b|\bearn(?:s|ed)?\b|\b(?:the )?bottom line\b|רווח נקי|הרווח הנקי|(?<![א-ת])הרוויח(?:ה|ו)?(?![א-ת])/i],
  ["revenue", /\brevenues?\b|\bsales\b|\btop line\b|ה?הכנס(?:ות|ה)/i],
];

const COMPARE_RE = /\b(?:versus|vs\.?|compared (?:to|with)|compare|growth|grew|grow|change[sd]?|increase[sd]?|decrease[sd]?|year over year|yoy|same quarter (?:a year|last year)|year earlier)\b|מול|לעומת|בהשוואה|השתנה|גדלו|גדלה|עלה|עלו|ירדו|ירדה|צמיחה|הרבעון המקביל/i;

const FORWARD_OR_DIFFERENT = /\b(?:forecast|guidance|this quarter|current quarter|next (?:quarter|year|fiscal year)|estimates?|predict(?:ion)?|projected|non[- ]gaap|adjusted|exclud(?:e|ing|es)|constant.currency|basic eps|basic earnings per share|calendar year|calendar quarter|calendar q[1-4]|segment revenue|trailing twelve months|ttm)\b|תחזית|צפי|הרבעון הנוכחי|הרבעון הבא|השנה הבאה|מתואמ[םת]|ללא |לפני התאמות|שנה קלנדרית|רבעון קלנדרי|בסיסי למניה|למניה הבסיסי/iu;

const LATEST_Q_RE = /\blatest (?:reported )?quarter\b|\blast quarter\b|\bmost recent quarter\b|\bthis quarter\b|הרבעון האחרון(?: שדווח)?|ברבעון האחרון/i;

function parseQuarterRef(text: string): { fp: EarningsPeriod["fp"]; fy: number } | null {
  let m = text.match(/\b(?:fiscal )?q([1-4])\s*(?:of\s*)?(?:fiscal\s*(?:year\s*)?|fy\s*)?(20\d{2})\b/i);
  if (m) return { fp: `Q${m[1]}` as EarningsPeriod["fp"], fy: Number(m[2]) };
  m = text.match(/רבעון (?:ה)?(ראשון|שני|שלישי|רביעי)(?: של)?(?: שנת הכספים|שנת)?\s*(20\d{2})/);
  if (m) return { fp: `Q${["ראשון", "שני", "שלישי", "רביעי"].indexOf(m[1]) + 1}` as EarningsPeriod["fp"], fy: Number(m[2]) };
  m = text.match(/רבעון\s+([1-4])(?:\s+של)?(?:\s+שנת הכספים|\s+שנת)?\s*(20\d{2})/);
  if (m) return { fp: `Q${m[1]}` as EarningsPeriod["fp"], fy: Number(m[2]) };
  return null;
}

function parseYearRef(text: string): number | null {
  const m = text.match(/\bfy\s*(20\d{2})\b/i) ?? text.match(/\bfiscal (?:year\s*)?(20\d{2})\b/i) ?? text.match(/שנת הכספים (20\d{2})/) ?? text.match(/\b(?:in|for|of)\s+(20\d{2})\b/) ?? text.match(/שנת (20\d{2})/) ?? text.match(/בשנת (20\d{2})/) ?? text.match(/ב־?(20\d{2})/);
  return m ? Number(m[1]) : null;
}

/** The company a question names, or a non-null outsideCompany token when it names one outside coverage. */
function findCompany(text: string): { company: EarningsCompany | null; outsideCompany: string | null } {
  const hit = EARNINGS_COMPANIES.find((c) => c.re.test(text));
  if (hit) return { company: hit, outsideCompany: null };
  let m = text.match(/(?:\bof|\bfor)\s+([A-Z][A-Za-z&.' ]{2,30})\s*(?:\?|$|\bin\b)/) ?? text.match(/של\s+([א-ת'"־-]{2,25})/);
  if (m) return { company: null, outsideCompany: m[1].trim() };
  // "What was Shopify revenue…": leading capitalized tokens after the question words, before the metric word.
  const stripped = text.replace(/^\s*(?:what (?:was|were|is|are|did)|how (?:much|many)(?:\s+\w+)*|tell me)\s+/i, "");
  m = stripped.match(/^([A-Z][A-Za-z&.'-]*(?:\s+[A-Z][A-Za-z&.'-]*){0,2})\s+[a-z]/);
  return { company: null, outsideCompany: m ? m[1].trim() : null };
}

/**
 * Parses an earnings question. Returns null when this is not one, so other
 * desks keep their questions. A named company or an explicit context symbol
 * is required; a bare "what was revenue?" is left for clarification elsewhere.
 */
export function parseEarningsRequest(text: string, contextSymbol: string | null = null): EarningsRequest | null {
  if (text.length > 220) return null;
  const metricHit = METRIC_RES.find(([, re]) => re.test(text));
  if (!metricHit) return null;
  const metric = metricHit[0];
  const { company, outsideCompany } = findCompany(text);
  const resolved = company ?? (!outsideCompany && contextSymbol ? EARNINGS_COMPANIES.find((c) => c.ticker === contextSymbol) ?? null : null);
  if (!resolved && !outsideCompany) return null;
  const qRef = parseQuarterRef(text);
  const yRef = parseYearRef(text);
  let period: EarningsPeriod;
  if (qRef) period = { kind: "q", fy: qRef.fy, fp: qRef.fp };
  else if (LATEST_Q_RE.test(text)) period = { kind: "latest-q" };
  else if (yRef) period = { kind: "fy", fy: yRef };
  else period = { kind: "latest-fy" };
  const compare = COMPARE_RE.test(text);
  const mentionedYears = [...new Set(Array.from(text.matchAll(/\b(20\d{2})\b/g), (m) => Number(m[1])))];
  const numerousMetrics = METRIC_RES.filter(([, re]) => re.test(text)).length > 1;
  const alternativeComparison = compare && (mentionedYears.length > 2 || (mentionedYears.length === 2 && mentionedYears[1] !== mentionedYears[0] - 1) || /\b(?:prior|previous|last) quarter\b|quarter over quarter|רבעון קודם|הרבעון הקודם/i.test(text));
  const ambiguousExplicitQuarter = !!qRef && !!resolved && resolved.fiscalYearEndMonth !== 12 && !/\bfiscal\b|\bfy\b|שנת הכספים/i.test(text);
  const scopeBlocked = FORWARD_OR_DIFFERENT.test(text) || numerousMetrics || alternativeComparison || ambiguousExplicitQuarter || EARNINGS_COMPANIES.filter((c) => c.re.test(text)).length > 1 ||
    (!compare && mentionedYears.length > 1) || /\b20\d{2}-\d{2}-\d{2}\b/.test(text);
  return { company: resolved, outsideCompany, metric, period, compare, ...(scopeBlocked ? { scopeBlocked } : {}) };
}

/** SEC's fy/fp describe the submitting filing, not each historical row in it.
 * Use the fact's actual end date, and the supported company's fiscal calendar.
 * A week-based close can land a few days on either side of month end.
 * Reject windows we cannot label rather than treating a later comparative filing as the requested period.
 */
export function fiscalLabel(end: string, fyEndMonth: number, span: "fy" | "q"): { fy: number; fp: string } | null {
  const dt = new Date(end);
  if (!Number.isFinite(dt.getTime()) || !Number.isInteger(fyEndMonth) || fyEndMonth < 1 || fyEndMonth > 12) return null;
  const calendarMonth = dt.getUTCMonth();
  const year = dt.getUTCFullYear();
  for (const candidateMonth of [calendarMonth, calendarMonth - 1]) {
    const monthEnd = new Date(Date.UTC(year, candidateMonth + 1, 0));
    if (Math.abs(monthEnd.getTime() - dt.getTime()) > 8 * 86_400_000) continue;
    const month = monthEnd.getUTCMonth() + 1;
    const offset = (month - fyEndMonth + 12) % 12;
    if (offset % 3 !== 0 || (span === "fy" && offset !== 0)) continue;
    const fy = monthEnd.getUTCFullYear() + (month > fyEndMonth ? 1 : 0);
    return { fy, fp: span === "fy" ? "FY" : `Q${offset / 3 || 4}` };
  }
  return null;
}

export function periodRows(facts: MetricFacts | undefined, span: "fy" | "q", month: number): FactRow[] {
  if (!facts) return [];
  return facts.rows.flatMap((r) => {
    if (r.span !== span) return [];
    const label = fiscalLabel(r.end, month, span);
    if (!label || !r.accn || !r.filed) return [];
    const acceptedForm = span === "fy" || label.fp === "Q4" ? /^10-K(?:\/A)?$/ : /^10-Q(?:\/A)?$/;
    return acceptedForm.test(r.form) ? [{ ...r, ...label }] : [];
  });
}

/** For latest quarter, the newest annual filing is evidence of the Q4 close,
 * not evidence of any standalone quarter value. It can block a silent fallback to Q3.
 */
export function latestReportedQuarter(facts: CompanyFacts): FactRow | null {
  const rows = Object.values(facts.metrics).flatMap((m) => [
    ...periodRows(m, "q", facts.fiscalYearEndMonth),
    ...periodRows(m, "fy", facts.fiscalYearEndMonth).map((r) => ({...r, fp: "Q4"})),
  ]);
  return rows.reduce<FactRow | null>((a, b) => !a || b.end > a.end ? b : a, null);
}

function resolvePeriod(rows: FactRow[], period: EarningsPeriod): { row: FactRow | null; latest: FactRow | null } {
  if (rows.length === 0) return { row: null, latest: null };
  const latest = rows[rows.length - 1];
  if (period.kind === "latest-fy" || period.kind === "latest-q") return { row: latest, latest };
  if (period.kind === "fy") {
    const cand = rows.filter((r) => r.fy === period.fy);
    return { row: cand.length ? cand.reduce((a, b) => (a.end > b.end ? a : b)) : null, latest };
  }
  const cand = rows.filter((r) => r.fy === period.fy && r.fp === period.fp);
  return { row: cand.length ? cand.reduce((a, b) => (a.end > b.end ? a : b)) : null, latest };
}

function yearAgo(rows: FactRow[], row: FactRow): FactRow | null {
  const end = Date.parse(row.end);
  let best: FactRow | null = null;
  for (const r of rows) {
    const d = Math.round((end - Date.parse(r.end)) / 86_400_000);
    if (d >= 350 && d <= 380 && (!best || r.end > best.end)) best = r;
  }
  return best;
}

const METRIC_BASE: Record<string, EarningsMetricKey | null> = {
  revenue: "revenue", operatingIncome: "operatingIncome", netIncome: "netIncome",
  epsDiluted: "epsDiluted", operatingCashFlow: "operatingCashFlow", freeCashFlow: null, grossMargin: null,
};

function citation(company: CompanyEntry, r: FactRow): EarningsCitation {
  return { form: r.form, filed: r.filed, accn: r.accn, url: edgarFilingUrl(company.cik, r.accn) };
}

function latestEnd(facts: CompanyFacts): string | undefined {
  let end = "";
  for (const m of Object.values(facts.metrics)) {
    for (const span of ["q", "fy"] as const) {
      const rs = periodRows(m, span, facts.fiscalYearEndMonth);
      if (rs.length && rs[rs.length - 1].end > end) end = rs[rs.length - 1].end;
    }
  }
  return end || undefined;
}

function coversQuarterYtdOnly(facts: CompanyFacts, key: EarningsMetricKey, period: EarningsPeriod): boolean {
  const m = facts.metrics[key];
  if (!m || period.kind !== "q") return false;
  return m.rows.some((r) => {
    if (r.span !== "ytd") return false;
    const label = fiscalLabel(r.end, facts.fiscalYearEndMonth, "q");
    return !!label && label.fy === period.fy && label.fp === period.fp;
  });
}

/** Answers a parsed request from normalized facts. Pure: no fetch, no clock (uses facts' own rows). */
export function answerEarnings(facts: CompanyFacts, req: EarningsRequest): EarningsAnswer {
  const company = { ticker: facts.ticker, name: EARNINGS_COMPANIES.find((c) => c.ticker === facts.ticker)?.name ?? { en: facts.entity, he: facts.entity }, entity: facts.entity };
  if (req.company === null) {
    return { status: "refused", company, metric: req.metric, reason: "unsupported-company" };
  }
  if (req.scopeBlocked || req.company.ticker !== facts.ticker || req.company.cik !== facts.cik) {
    return { status: "refused", company, metric: req.metric, reason: "unsupported-scope" };
  }
  if (req.metric === "freeCashFlow" || req.metric === "grossMargin") {
    return { status: "refused", company, metric: req.metric, reason: "unsupported-metric", latestAvailableEnd: latestEnd(facts) };
  }
  if (req.metric === "operatingMargin" || req.metric === "netMargin") {
    const which = req.metric === "operatingMargin" ? "op" : "net";
    const calculation = FILING_CALCULATIONS[req.metric];
    const numKey = calculation.numerator;
    const span = req.period.kind === "latest-q" || req.period.kind === "q" ? "q" : "fy";
    const numRows = periodRows(facts.metrics[numKey], span, facts.fiscalYearEndMonth);
    const revRows = periodRows(facts.metrics[calculation.denominator], span, facts.fiscalYearEndMonth);
    if (!facts.metrics[numKey] || numRows.length === 0) {
      return { status: "refused", company, metric: req.metric, reason: "not-reported", latestAvailableEnd: latestEnd(facts) };
    }
    const { row: num, latest } = resolvePeriod(numRows, req.period);
    if (!num) {
      const latestReported = span === "q" ? latestReportedQuarter(facts) : latest;
      const reason: EarningsRefusalReason = latestReported && isFutureAsk(req, latestReported) ? "not-yet-reported" : "not-reported";
      return { status: "refused", company, metric: req.metric, reason, latestAvailableEnd: latest?.end };
    }
    if (req.period.kind === "latest-q" && (latestReportedQuarter(facts)?.end ?? "") > num.end) {
      return { status: "refused", company, metric: req.metric, reason: "not-reported" };
    }
    const rev = revRows.find((r) => r.start === num.start && r.end === num.end);
    if (!rev || rev.accn !== num.accn || facts.metrics[numKey]?.unit !== calculation.inputUnit || facts.metrics[calculation.denominator]?.unit !== calculation.inputUnit) return { status: "refused", company, metric: req.metric, reason: "not-reported", latestAvailableEnd: latest?.end };
    const marginPct = calculation.calculate(num.val, rev.val);
    if (marginPct === null) return { status: "refused", company, metric: req.metric, reason: "not-reported", latestAvailableEnd: latest?.end };
    return {
      status: "ok", company, metric: req.metric,
      period: { span, fy: num.fy, fp: num.fp, start: num.start, end: num.end },
      citation: citation(req.company, num),
      margin: { which, numerator: { metric: numKey, value: num.val, accn: num.accn }, denominator: { metric: calculation.denominator, value: rev.val, accn: rev.accn }, marginPct },
    };
  }
  const key = METRIC_BASE[req.metric];
  if (!key) return { status: "refused", company, metric: req.metric, reason: "unsupported-metric", latestAvailableEnd: latestEnd(facts) };
  const factsForMetric = facts.metrics[key];
  const span = req.period.kind === "latest-q" || req.period.kind === "q" ? "q" : "fy";
  const rows = periodRows(factsForMetric, span, facts.fiscalYearEndMonth);
  if (!factsForMetric || rows.length === 0) {
    // A quarterly figure that exists only year-to-date must not be substituted.
    if (span === "q" && factsForMetric && coversQuarterYtdOnly(facts, key, req.period)) {
      return { status: "refused", company, metric: req.metric, reason: "ytd-only", latestAvailableEnd: latestEnd(facts) };
    }
    return { status: "refused", company, metric: req.metric, reason: "not-reported", latestAvailableEnd: latestEnd(facts) };
  }
  const { row, latest } = resolvePeriod(rows, req.period);
  if (row && req.period.kind === "latest-q") {
    const anchor = latestReportedQuarter(facts);
    if (anchor && anchor.end > row.end) {
      const ytd = factsForMetric?.rows.some((r) => r.span === "ytd" && r.end === anchor.end);
      return { status: "refused", company, metric: req.metric, reason: ytd ? "ytd-only" : "not-reported" };
    }
  }
  if (!row) {
    if (span === "q" && coversQuarterYtdOnly(facts, key, req.period)) {
      return { status: "refused", company, metric: req.metric, reason: "ytd-only", latestAvailableEnd: latest?.end };
    }
    const latestReported = span === "q" ? latestReportedQuarter(facts) : latest;
    const reason: EarningsRefusalReason = latestReported && isFutureAsk(req, latestReported) ? "not-yet-reported" : "not-reported";
    return { status: "refused", company, metric: req.metric, reason, latestAvailableEnd: latest?.end };
  }
  const answer: EarningsAnswer = {
    status: "ok", company, metric: req.metric,
    period: { span, fy: row.fy, fp: row.fp, start: row.start, end: row.end },
    value: row.val, unit: factsForMetric!.unit, citation: citation(req.company, row), compare: null,
  };
  if (req.compare) {
    const prior = yearAgo(rows, row);
    if (!prior || prior.val === 0) return { status: "refused", company, metric: req.metric, reason: "not-reported" };
    if (prior.val !== 0) {
      answer.compare = { prior: { end: prior.end, value: prior.val, accn: prior.accn, citation: citation(req.company, prior) }, changePct: Math.round(((row.val - prior.val) / Math.abs(prior.val)) * 1000) / 10 };
    }
  }
  return answer;
}

/** True when the asked period sits after the latest available one (nothing filed yet). */
function isFutureAsk(req: EarningsRequest, latest: FactRow): boolean {
  if (req.period.kind === "fy") return (req.period.fy ?? 0) > (latest.fy ?? 0);
  if (req.period.kind === "q") {
    const order = (fy: number | null, fp: string | null) => (fy ?? 0) * 10 + (fp ? Number(fp.slice(1)) : 0);
    return order(req.period.fy ?? null, req.period.fp ?? null) > order(latest.fy, latest.fp);
  }
  return false;
}

/** Fetches facts for a request through the site's SEC endpoint and answers. Null on transport failure. A company outside coverage is a clean refusal, not a failure. */
export async function loadEarnings(req: EarningsRequest, fetcher: typeof fetch = fetch): Promise<{ facts: CompanyFacts | null; answer: EarningsAnswer } | null> {
  if (!req.company) {
    const name = { en: req.outsideCompany ?? "", he: req.outsideCompany ?? "" };
    return { facts: null, answer: { status: "refused", company: { ticker: "", name, entity: req.outsideCompany ?? "" }, metric: req.metric, reason: "unsupported-company" } };
  }
  try {
    const r = await fetcher(`/api/sec-facts?ticker=${encodeURIComponent(req.company.ticker)}`);
    if (!r.ok) return null;
    const facts = (await r.json()) as { facts?: CompanyFacts };
    if (!facts.facts || !facts.facts.metrics) return null;
    return { facts: facts.facts, answer: answerEarnings(facts.facts, req) };
  } catch {
    return null;
  }
}

export function formatEarningsValue(v: number, unit: string, he: boolean): string {
  if (unit === "USD/shares") return he ? `${v.toFixed(2)} דולר למניה` : `$${v.toFixed(2)} per share`;
  const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(v);
  return he ? `${number} דולר` : `${number} USD`;
}

export const EARNINGS_METRIC_LABEL: Record<EarningsMetric, { en: string; he: string }> = {
  revenue: { en: "revenue", he: "הכנסות" },
  operatingIncome: { en: "operating income", he: "רווח תפעולי" },
  netIncome: { en: "net income", he: "רווח נקי" },
  epsDiluted: { en: "diluted EPS", he: "רווח מדולל למניה" },
  operatingCashFlow: { en: "operating cash flow", he: "תזרים תפעולי" },
  operatingMargin: { en: "operating margin", he: "שוליים תפעוליים" },
  netMargin: { en: "net margin", he: "שוליים נקיים" },
  freeCashFlow: { en: "free cash flow", he: "תזרים חופשי" },
  grossMargin: { en: "gross margin", he: "שוליים גולמיים" },
};

/** "fiscal year 2026 (ended Sep 26, 2026)" / "fiscal Q3 2027 (quarter ended Oct 25, 2026)", bilingual. */
export function formatEarningsPeriod(p: NonNullable<EarningsAnswer["period"]>, he: boolean): string {
  const end = p.end;
  if (p.span === "fy") {
    return he ? `שנת הכספים ${p.fy} (הסתיימה ב־${end})` : `fiscal year ${p.fy} (ended ${end})`;
  }
  return he ? `רבעון ${p.fp} של שנת הכספים ${p.fy} (הסתיים ב־${end})` : `fiscal ${p.fp} ${p.fy} (quarter ended ${end})`;
}

/** Aliases for the comparison desk; same functions, import-cycle-safe names. */
export { fiscalLabel as fiscalLabelOf, periodRows as periodRowsOf, latestReportedQuarter as latestReportedQuarterOf };
