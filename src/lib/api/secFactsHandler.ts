// ---------------------------------------------------------------------------
// InvestED — /api/sec-facts (read-only)
//
// Normalized income-statement and cash-flow facts for one of the companies
// the earnings desk covers, from SEC EDGAR XBRL companyfacts (free,
// official, no key). SEC requires a descriptive User-Agent with a contact
// address; SEC_USER_AGENT overrides the default. Facts are cached
// in-process for 6 hours and at the CDN for 1; a number on a card always
// traces to the filing (form, filing date, accession) that disclosed it.
//
// Usage: GET /api/sec-facts?ticker=AAPL
// ---------------------------------------------------------------------------

import { createTtlCache } from "../market/cache.js";
import { fetchCompanyFacts, SecUnavailableError, type CompanyFacts, type CompanyEntry, type SecFetch } from "../sec/companyFacts.js";
import { EARNINGS_COMPANIES } from "../sec/earningsCompanies.js";

interface Req { query?: Record<string, string | string[] | undefined> }
interface Res { setHeader(name: string, value: string): void; status(code: number): { json(body: unknown): void } }

const USER_AGENT = process.env.SEC_USER_AGENT || "InvestED educational app saar.kessel@gmail.com";
const cache = createTtlCache<CompanyFacts>({ ttlMs: 6 * 60 * 60 * 1000, maxEntries: 32 });

const fetchSec: SecFetch = async (url) => {
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, signal: AbortSignal.timeout(12_000) });
  return { ok: response.ok, status: response.status, text: () => response.text() };
};

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function handler(req: Req, res: Res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=21600");
  const ticker = (first(req.query?.ticker) ?? "").toUpperCase().trim();
  const cikRaw = (first(req.query?.cik) ?? "").replace(/\D/g, "").padStart(10, "0");
  const company: CompanyEntry | undefined =
    EARNINGS_COMPANIES.find((c) => c.ticker === ticker) ?? EARNINGS_COMPANIES.find((c) => c.cik === cikRaw);
  if (!company) {
    res.status(404).json({ error: "unsupported_company" });
    return;
  }
  const cached = cache.get(company.ticker);
  if (cached) {
    res.status(200).json({ facts: cached, cached: true });
    return;
  }
  try {
    const facts = await fetchCompanyFacts(company, fetchSec, new Date().toISOString().slice(0, 10));
    cache.set(company.ticker, facts);
    res.status(200).json({ facts, cached: false });
  } catch (error) {
    if (error instanceof SecUnavailableError) res.status(503).json({ error: "sec_unavailable" });
    else res.status(500).json({ error: "unknown_error" });
  }
}
