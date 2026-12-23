import { classifySpan, edgarFilingUrl } from "../sec/companyFacts.js";
import { isObservedIsoDay } from "../copilot/observationDate.js";
import { FILING_CALCULATIONS } from "../calc/registry.js";

const definitions = {
  revenue: { tags: ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet"], unit: "USD", duration: true },
  netIncome: { tags: ["NetIncomeLoss"], unit: "USD", duration: true },
  epsDiluted: { tags: ["EarningsPerShareDiluted"], unit: "USD/shares", duration: true },
  equity: { tags: ["StockholdersEquity"], unit: "USD", duration: false },
  liabilities: { tags: ["Liabilities"], unit: "USD", duration: false },
  longTermDebt: { tags: ["LongTermDebt", "LongTermDebtNoncurrent"], unit: "USD", duration: false },
} as const;
export type AnnualMetric = keyof typeof definitions;
export type FilingFact = Readonly<{
  key: AnnualMetric; tag: string; unit: "USD" | "USD/shares"; value: number; start: string | null; end: string; filed: string; accession: string; form: "10-K"; url: string;
}>;
type DenominatorBasis = "netSales" | "totalRevenue";
type CheckedIncomeStatement = { accession: string; tag: string; denominator: number; income: number; basis: DenominatorBasis; start: string; end: string; source: string };
// Exact consolidated statements checked independently of Company Facts. A taxonomy tag alone is not this check.
const checkedStatements: Readonly<Record<string, CheckedIncomeStatement | undefined>> = {
  "0000320193": { accession: "0000320193-26-000026", tag: "RevenueFromContractWithCustomerExcludingAssessedTax", denominator: 478_834_000_000, income: 132_175_000_000, basis: "netSales", start: "2025-09-28", end: "2026-09-26", source: "https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/R3.htm" },
  "0000104169": { accession: "0000104169-26-000055", tag: "Revenues", denominator: 713_163_000_000, income: 21_893_000_000, basis: "totalRevenue", start: "2025-02-01", end: "2026-01-31", source: "https://www.sec.gov/Archives/edgar/data/104169/000010416926000055/R3.htm" },
};
export type ProfileEvidence = Readonly<{ rows: FilingFact[]; netMargin: { pct: number; income: FilingFact; revenue: FilingFact; basis: DenominatorBasis; source: string } | null }>;
const matchesStatement = (row: FilingFact, checked: CheckedIncomeStatement) => row.start === checked.start && row.end === checked.end && row.accession === checked.accession;

type PublicFact = { start?: unknown; end?: unknown; val?: unknown; fp?: unknown; form?: unknown; filed?: unknown; accn?: unknown };
const KEYS = Object.keys(definitions) as AnnualMetric[];
const accessionRE = /^\d{10}-\d{2}-\d{6}$/u;
const validCik = (cik: string) => /^\d{10}$/u.test(cik) && Number(cik) > 0;

/** A verified annual observation on one filing. Do not use SEC's filing fiscal-year tag as the observation year. */
function validRow(key: AnnualMetric, tag: string, row: PublicFact, cik: string, now: Date): FilingFact | null {
  const { unit, duration } = definitions[key];
  if (!row || row.fp !== "FY" || row.form !== "10-K" || typeof row.val !== "number" || !Number.isFinite(row.val)
      || typeof row.end !== "string" || !isObservedIsoDay(row.end, now)
      || typeof row.filed !== "string" || !isObservedIsoDay(row.filed, now) || row.filed < row.end
      || typeof row.accn !== "string" || !accessionRE.test(row.accn)) return null;
  const start = typeof row.start === "string" ? row.start : null;
  if (duration ? !start || !isObservedIsoDay(start, now) || classifySpan(start, row.end) !== "fy" : row.start !== undefined) return null;
  return { key, tag, unit, value: row.val, start, end: row.end, filed: row.filed, accession: row.accn, form: "10-K", url: edgarFilingUrl(cik, row.accn) };
}

export function extractAnnualFilingEvidence(json: unknown, cik: string, now = new Date()): FilingFact[] {
  if (!validCik(cik) || !Number.isFinite(now.getTime())) return [];
  const g = (json as { facts?: { "us-gaap"?: Record<string, { units?: Record<string, unknown> }> } } | null)?.facts?.["us-gaap"];
  if (!g) return [];
  const selected = KEYS.flatMap(key => {
    const { tags, unit } = definitions[key];
    const checked = key === "revenue" ? checkedStatements[cik] : undefined;
    const candidates = [...tags].flatMap(tag => {
      const raw = g[tag]?.units?.[unit];
      if (!Array.isArray(raw)) return [];
      const ordered = raw.flatMap(row => validRow(key, tag, row, cik, now) ?? []).sort((a, b) => b.end.localeCompare(a.end) || a.filed.localeCompare(b.filed) || a.accession.localeCompare(b.accession));
      const first = ordered[0];
      if (!first) return [];
      const contradiction = ordered.some(row => row.end === first.end && row.filed === first.filed && (row.value !== first.value || row.start !== first.start));
      return [{ first, contradiction }];
    });
    const defaultChoice = candidates[0];
    const checkedChoice = checked && candidates.find(({ first }) => first.tag === checked.tag && first.value === checked.denominator && matchesStatement(first, checked));
    const choice = checkedChoice && (!defaultChoice || checkedChoice.first.end >= defaultChoice.first.end) ? checkedChoice : defaultChoice;
    return choice && !choice.contradiction ? [choice.first] : [];
  });
  // ProfitLoss can include noncontrolling interests. Its annual period is evidence of recency only.
  const consolidatedIncome = g.ProfitLoss?.units?.USD;
  const latestConsolidatedPeriod = Array.isArray(consolidatedIncome) ? consolidatedIncome.reduce<string>((latest, raw) => {
    const row = validRow("netIncome", "ProfitLoss", raw, cik, now);
    return row && row.end > latest ? row.end : latest;
  }, "") : "";
  const latestAnnualPeriod = selected.reduce((latest, row) => row.end > latest ? row.end : latest, latestConsolidatedPeriod);
  return selected.filter(row => row.key !== "netIncome" || row.end === latestAnnualPeriod);
}

export function profileEvidence(rows: readonly FilingFact[] | undefined, cik: string | undefined, now = new Date()): ProfileEvidence {
  const valid = !cik || !validCik(cik) || !Array.isArray(rows) ? [] : KEYS.flatMap(key => {
    const matches: FilingFact[] = rows.filter(row => row?.key === key);
    if (matches.length !== 1) return [];
    const r = matches[0];
    const def = definitions[key];
    if (r.unit !== def.unit || !def.tags.some(tag => tag === r.tag)) return [];
    const verified = validRow(key, r.tag, { fp: "FY", form: r.form, val: r.value, start: r.start === null ? undefined : r.start, end: r.end, filed: r.filed, accn: r.accession }, cik, now);
    return verified ? [verified] : [];
  });
  const latest = valid.reduce((end, row) => row.end > end ? row.end : end, "");
  // Avoid presenting long-discontinued tags (sometimes years old) as the current profile.
  // A normal 52/53-week prior fiscal period remains eligible with its own date.
  const displayed = valid.filter(row => row.key === "netIncome" ? row.end === latest : (Date.parse(latest) - Date.parse(row.end)) / 86_400_000 <= 400);
  const income = displayed.find(r => r.key === "netIncome"), revenue = displayed.find(r => r.key === "revenue");
  const checked = cik ? checkedStatements[cik] : undefined;
  const pct = checked && income && revenue && revenue.value > 0 && revenue.tag === checked.tag
      && revenue.value === checked.denominator && income.value === checked.income
      && matchesStatement(income, checked) && matchesStatement(revenue, checked) && income.filed === revenue.filed
    ? FILING_CALCULATIONS.netMargin.calculate(income.value, revenue.value) : null;
  return { rows: displayed, netMargin: pct !== null && Number.isFinite(pct) && income && revenue && checked ? { pct, income, revenue, basis: checked.basis, source: checked.source } : null };
}

/** Unchecked revenue lines are filing detail, not a company headline or comparison input. */
export function splitProfilePresentation(profile: ProfileEvidence) {
  const primary = profile.rows.filter(row => row.key !== "revenue" || row === profile.netMargin?.revenue);
  const uncheckedRevenue = profile.rows.find(row => row.key === "revenue" && row !== profile.netMargin?.revenue);
  return { highlights: primary.slice(0, 2), more: primary.slice(2), uncheckedRevenue };
}
