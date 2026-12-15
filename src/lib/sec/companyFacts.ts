// ---------------------------------------------------------------------------
// InvestED — SEC EDGAR company facts (server side)
//
// Fetches the official XBRL companyfacts document for one company and
// normalizes the small set of income-statement and cash-flow metrics the
// earnings desk answers from. Every kept row carries its own provenance:
// fiscal period, form, filing date and accession number, so a number on a
// card can always be traced back to the exact filing that disclosed it.
//
// Only original-period rows are kept: annual figures from 10-K filings and
// quarterly figures from 10-Q filings. Trailing-twelve-month and
// year-to-date rows are classified, never silently substituted for a
// quarter or a year.
// ---------------------------------------------------------------------------

export type FactSpan = "q" | "fy" | "ytd" | "other";

export interface FactRow {
  start: string;
  end: string;
  val: number;
  fy: number | null;
  fp: string | null;
  form: string;
  filed: string;
  accn: string;
  span: FactSpan;
}

export interface MetricFacts {
  tag: string;
  unit: "USD" | "USD/shares" | string;
  rows: FactRow[];
}

export interface CompanyFacts {
  cik: string;
  ticker: string;
  entity: string;
  fiscalYearEndMonth: number;
  metrics: Partial<Record<EarningsMetricKey, MetricFacts>>;
  snapshotUtc: string;
  source: "SEC EDGAR companyfacts";
}

export type EarningsMetricKey = "revenue" | "operatingIncome" | "netIncome" | "epsDiluted" | "operatingCashFlow";

/** Candidate XBRL tags per metric, in preference order. The tag with the newest coverage wins per company. */
export const METRIC_TAGS: Record<EarningsMetricKey, string[]> = {
  revenue: ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet"],
  operatingIncome: ["OperatingIncomeLoss"],
  netIncome: ["NetIncomeLoss", "ProfitLoss"],
  epsDiluted: ["EarningsPerShareDiluted"],
  operatingCashFlow: ["NetCashProvidedByUsedInOperatingActivities", "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations"],
};

export interface CompanyEntry {
  cik: string;
  ticker: string;
  entity: string;
  fiscalYearEndMonth: number;
}

export const DAY = 86_400_000;

function spanDays(start: string, end: string): number {
  return Math.round((Date.parse(end) - Date.parse(start)) / DAY);
}

export function classifySpan(start: string, end: string): FactSpan {
  const d = spanDays(start, end);
  if (d >= 75 && d <= 100) return "q";
  if (d >= 340 && d <= 380) return "fy";
  if (d >= 150 && d <= 320) return "ytd";
  return "other";
}

const FORMS = new Set(["10-K", "10-Q", "10-K/A", "10-Q/A"]);

interface RawFactRow {
  start?: string; end?: string; val?: number; fy?: number; fp?: string; form?: string; filed?: string; accn?: string;
}

/** The URL of the filing index page a fact row came from. */
export function edgarFilingUrl(cik: string, accn: string): string {
  return `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accn.replace(/-/g, "")}/${accn}-index.html`;
}

/** Normalize raw companyfacts JSON into the compact shape the desk consumes. Deterministic. */
export function normalizeCompanyFacts(raw: unknown, company: CompanyEntry, snapshotUtc: string): CompanyFacts {
  const gaap = (raw as { facts?: { "us-gaap"?: Record<string, { units?: Record<string, RawFactRow[]> }> } })?.facts?.["us-gaap"] ?? {};
  const metrics: CompanyFacts["metrics"] = {};
  for (const key of Object.keys(METRIC_TAGS) as EarningsMetricKey[]) {
    let best: { tag: string; unit: string; rows: RawFactRow[]; latest: string } | null = null;
    for (const tag of METRIC_TAGS[key]) {
      const entry = gaap[tag];
      if (!entry?.units) continue;
      for (const [unit, rows] of Object.entries(entry.units)) {
        const usable = rows.filter((r) =>
          typeof r.val === "number" && r.start && r.end && (r.fy ?? 0) >= 2023 &&
          classifySpan(r.start, r.end) !== "other" && !!r.form && FORMS.has(r.form));
        if (usable.length === 0) continue;
        const latest = usable.reduce((m, r) => (r.end! > m ? r.end! : m), "");
        if (!best || latest > best.latest) best = { tag, unit, rows: usable, latest };
      }
    }
    if (!best) continue;
    // One row per (start, end, value): when several filings disclose the same
    // figure, the earliest filing is cited — the original disclosure.
    const seen = new Map<string, RawFactRow>();
    for (const r of best.rows) {
      const k = `${r.start}|${r.end}|${r.val}`;
      const prev = seen.get(k);
      if (!prev || (r.filed ?? "") < (prev.filed ?? "")) seen.set(k, r);
    }
    const rows: FactRow[] = [...seen.values()].map((r) => ({
      start: r.start!, end: r.end!, val: r.val!, fy: r.fy ?? null, fp: r.fp ?? null,
      form: r.form!, filed: r.filed ?? "", accn: r.accn ?? "", span: classifySpan(r.start!, r.end!),
    }));
    rows.sort((a, b) => (a.end === b.end ? a.filed.localeCompare(b.filed) : a.end.localeCompare(b.end)));
    metrics[key] = { tag: best.tag, unit: best.unit === "pure" ? "USD/shares" : best.unit, rows };
  }
  return {
    cik: company.cik, ticker: company.ticker, entity: company.entity,
    fiscalYearEndMonth: company.fiscalYearEndMonth, metrics, snapshotUtc, source: "SEC EDGAR companyfacts",
  };
}

export class SecUnavailableError extends Error {}

export type SecFetch = (url: string) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;

/** Fetch and normalize one company's facts. Throws SecUnavailableError on network/HTTP/parse failure. */
export async function fetchCompanyFacts(company: CompanyEntry, fetchSec: SecFetch, snapshotUtc: string): Promise<CompanyFacts> {
  const url = `https://data.sec.gov/api/xbrl/companyfacts/CIK${company.cik}.json`;
  let res: { ok: boolean; status: number; text: () => Promise<string> };
  try {
    res = await fetchSec(url);
  } catch (e) {
    throw new SecUnavailableError(e instanceof Error ? e.message : "fetch failed");
  }
  if (!res.ok) throw new SecUnavailableError(`HTTP ${res.status}`);
  let raw: unknown;
  try {
    raw = JSON.parse(await res.text());
  } catch {
    throw new SecUnavailableError("unreadable companyfacts JSON");
  }
  const facts = normalizeCompanyFacts(raw, company, snapshotUtc);
  if (Object.keys(facts.metrics).length === 0) throw new SecUnavailableError("no usable metrics");
  return facts;
}
