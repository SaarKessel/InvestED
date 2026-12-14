/**
 * Dividends in chat: what a stock or ETF paid (history) and what it may pay next (estimate).
 * History is the real list of paid amounts from Yahoo Finance's public chart data, through the site's own /api/dividends.
 * The forward part is NOT a declared payout: no free keyless source gives declared amounts, so it is a labeled estimate
 * (last paid amount x observed payment frequency) and it is withheld when the payments look like they stopped.
 * Nothing is invented; a symbol with no dividend data comes back as "none found" or unavailable.
 */
import { isNegatedAsk } from "./negatedAsk";

export interface DividendRequest { symbol: string; shares: number | null; focus: "history" | "expected" }
export interface DividendPayment { date: string; amount: number }
export interface DividendEstimate { perYear: number; lastAmount: number; annualPerShare: number; nextDateApprox: string | null; yieldPct: number | null }
export interface DividendResult extends DividendRequest {
  name: string; currency: string; price: number | null; priceAsOf: string | null;
  payments: DividendPayment[]; recent: DividendPayment[]; trailing12mPerShare: number; trailing12mCount: number;
  trailingYieldPct: number | null; estimate: DividendEstimate | null; stopped: boolean; asOf: string;
}

const NAMES: [RegExp, string][] = [
  [/\bapple\b|אפל/i, "AAPL"], [/\bmicrosoft\b|מיקרוסופט/i, "MSFT"], [/\bcoca[- ]?cola\b|קוקה[- ]?קולה/i, "KO"], [/\bjohnson\s*(?:&|and)\s*johnson\b|ג'?ונסון/i, "JNJ"],
  [/\bpepsi(?:co)?\b|פפסי/i, "PEP"], [/\bexxon\b|אקסון/i, "XOM"], [/\bchevron\b|שברון/i, "CVX"], [/\bmcdonald'?s\b|מקדונלד/i, "MCD"], [/\bverizon\b|וריזון/i, "VZ"],
  [/\bprocter\b|פרוקטר/i, "PG"], [/\bwalmart\b|וולמארט/i, "WMT"], [/\bjpmorgan\b|ג'?יי ?פי ?מורגן/i, "JPM"], [/\bnvidia\b|אנבידיה|אנבדיה/i, "NVDA"], [/\bintel\b|אינטל/i, "INTC"],
  [/\bat&t\b/i, "T"], [/\bdisney\b|דיסני/i, "DIS"], [/\bvisa\b|ויזה/i, "V"], [/\bpfizer\b|פייזר/i, "PFE"], [/\bcisco\b|סיסקו/i, "CSCO"],
  [/\btesla\b|טסלה/i, "TSLA"], [/\bamazon\b|אמזון/i, "AMZN"], [/\b(?:alphabet|google)\b|אלפבית|גוגל/i, "GOOGL"], [/\bmeta\b|מטא/i, "META"],
  [/\bnetflix\b|נטפליקס/i, "NFLX"], [/\bbroadcom\b|ברודקום/i, "AVGO"], [/\bberkshire\b|ברקשייר/i, "BRK-B"],
  [/\beli lilly\b|אלי לילי/i, "LLY"], [/\btoyota\b|טויוטה/i, "TM"], [/\bmastercard\b|מסטרקארד/i, "MA"], [/\bhome depot\b|הום דיפו/i, "HD"],
  [/\bcostco\b|קוסטקו/i, "COST"], [/\bamd\b|איי אם די/i, "AMD"], [/\boracle\b|אורקל/i, "ORCL"], [/\bsalesforce\b|סיילספורס/i, "CRM"],
  [/\badobe\b|אדובי/i, "ADBE"], [/\bnike\b|נייקי/i, "NKE"], [/\bstarbucks\b|סטארבקס/i, "SBUX"], [/\bboeing\b|בואינג/i, "BA"],
  [/\bcaterpillar\b|קטרפילר/i, "CAT"], [/\bgoldman sachs\b|גולדמן/i, "GS"], [/\bmorgan stanley\b|מורגן סטנלי/i, "MS"], [/\bamerican express\b|אמריקן אקספרס/i, "AXP"],
  [/\bunitedhealth\b|יונייטד הלת'?/i, "UNH"], [/\bmoderna\b|מודרנה/i, "MRNA"], [/\bpalantir\b|פלנטיר/i, "PLTR"], [/\bcrowdstrike\b|קראודסטרייק/i, "CRWD"],
  [/\bcoinbase\b|קוינבייס/i, "COIN"], [/\bshopify\b|שופיפיי/i, "SHOP"], [/\buber\b|אובר/i, "UBER"], [/\bairbnb\b|אירביאנבי/i, "ABNB"],
  [/\bqualcomm\b|קוואלקום/i, "QCOM"], [/\btexas instruments\b|טקסס אינסטרומנטס/i, "TXN"], [/\bmicron\b|מיקרון/i, "MU"], [/\bapplied materials\b|אפלייד מטריאלס/i, "AMAT"],
  [/\bnovo nordisk\b|נובו נורדיסק/i, "NVO"], [/\bsap\b/i, "SAP"], [/\basml\b/i, "ASML"], [/\btaiwan semiconductor\b|\btsmc\b|טייוואן סמיקונדקטור/i, "TSM"],
  [/\bshell\b|של אנרגיה/i, "SHEL"], [/\btotalenergies\b|טוטאל אנרג׳?יז/i, "TTE"], [/\bsofi\b|סופיי/i, "SOFI"],
  [/\brivian\b|ריביאן/i, "RIVN"], [/\blucid\b|לוסיד/i, "LCID"], [/\bford\b|פורד/i, "F"], [/\bgeneral motors\b|ג'?נרל מוטורס/i, "GM"],
];
const NAME_MATCHERS = NAMES.map(([re, symbol]) => ({ re, symbol, global: new RegExp(re.source, `${re.flags}g`) }));
const HEBREW_LETTER = /[א-ת]/;
const NOT_TICKERS = new Set(["ETF", "ETFS", "USD", "ILS", "NIS", "EUR", "SEC", "USA", "THE", "AND", "FOR", "HOW", "MUCH", "DID", "PAY", "PAID", "DO", "I", "A", "AI", "FAQ", "IRA", "GDP", "CPI", "TTM", "DRIP", "YIELD", "EPS", "IPO", "ATM", "AM", "PM", "IS", "OF", "TO", "IN", "ON", "OR", "MY", "ME", "WILL", "GET", "CAN", "WHAT", "WHEN", "ARE", "HAS", "ANY", "US", "UK", "EU", "OK", "CAGR", "CEO", "CFO", "YTD", "NYSE", "ATH", "AUM", "NEWS", "PRICE", "STOCK", "QUOTE", "SHARE", "TODAY", "TOTAL", "NASDAQ", "COSTS", "TAX", "BEFORE", "AFTER"]);
const DIV_CUE = /dividends?|payouts?|דיבידנד|דיבידנדים|דיביד/i;
const EXPECT_CUE = /expect|will |next|forecast|upcoming|going to|receive|per year|annual|yield|אמור|צפוי|יקבל|אקבל|לקבל|תשואת|הקרוב|הבא/i;

/** One company only. Refuse index-to-fund substitutions and multi-company matches. */
export function matchCompany(text: string): { symbol: string | null; canInherit: boolean; ambiguous: boolean } {
  const indexMention = /\bs\s*&\s*p\s*500\b|אס ?אנד ?פי|\bnasdaq\b|נאסד[״"׳']?ק/i.test(text);
  const listingExchangeOnly = /\b(?:on|listed on|traded on) nasdaq\b|בבורסת נאסד/i.test(text);
  const symbols = new Set<string>();
  for (const { global, symbol } of NAME_MATCHERS) {
    // A Hebrew name must not match inside a different Hebrew word (e.g. אפל in אפלייד).
    const hits = text.matchAll(global);
    const hasWholeMatch = [...hits].some((hit) => {
      const before = text[hit.index - 1] ?? "";
      const after = text[hit.index + hit[0].length] ?? "";
      const precededByVav = before === "ו" && !HEBREW_LETTER.test(text[hit.index - 2] ?? "");
      return !(HEBREW_LETTER.test(hit[0][0]) && HEBREW_LETTER.test(before) && !precededByVav)
        && !(HEBREW_LETTER.test(hit[0].at(-1) ?? "") && HEBREW_LETTER.test(after));
    });
    if (!hasWholeMatch) continue;
    symbols.add(symbol);
  }
  const cashtags = [...text.matchAll(/\$([A-Z][A-Z0-9]*(?:[.-][A-Z0-9]+)?)(?![A-Za-z0-9.])/g)].map((hit) => hit[1]);
  const caps: string[] = text.match(/(?<![A-Za-z0-9])[A-Z]{2,5}(?:[.-][A-Z0-9]{1,5})?(?![A-Za-z0-9])/g) ?? [];
  for (const candidate of [...cashtags, ...caps]) {
    if (!NOT_TICKERS.has(candidate) && !NAMES.some(([re, symbol]) => re.test(candidate) && symbols.has(symbol) && symbol !== candidate)) symbols.add(candidate === "BRK.B" ? "BRK-B" : candidate);
  }
  // An explicitly named share class is more specific than the company's default alias.
  if (symbols.has("GOOG") && symbols.has("GOOGL") && !caps.includes("GOOGL") && !cashtags.includes("GOOGL")) symbols.delete("GOOGL");
  if (symbols.size > 1 || (indexMention && !listingExchangeOnly)) return { symbol: null, canInherit: false, ambiguous: symbols.size > 1 };
  return { symbol: [...symbols][0] ?? null, canInherit: symbols.size === 0 && !indexMention, ambiguous: false };
}

export function symbolFromText(text: string): string | null { return matchCompany(text).symbol; }

const DEFINITIONAL = /^(?:(?:what|מה) (?:is|are|זה|זאת|הם)|מהי|מהו|הסבר(?:י)?|תסביר(?:י)?|explain)/i;

export function parseDividendRequest(text: string, contextSymbol: string | null = null): DividendRequest | null {
  if (text.length > 160 || !DIV_CUE.test(text) || isNegatedAsk(text) || DEFINITIONAL.test(text.trim())) return null;
  const match = matchCompany(text);
  let symbol = match.symbol;
  if (!symbol && contextSymbol && match.canInherit) {
    // A follow-up about the company we just discussed: only when the message asks for something concrete.
    const explicitTarget = /\b(?:of|from|for)\s+(?!\d|(?:it|this|that|the same)\b)|(?:^|\s)של\s+(?!\d|אות[וה])|(?:^|\s)מניית\s+/i;
    if (!explicitTarget.test(text) && (EXPECT_CUE.test(text) || /(?:shares?|מניות|מניה|יחידות)/i.test(text))) symbol = contextSymbol;
  }
  if (!symbol) return null;
  const sh = /(\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:\.\d+)?|\d[\d,]*(?:\.\d+)?)\s*(?:[A-Z]{1,5}\s+)?(?:shares?|stocks?|units?|מניות|מניה|יחידות)/i.exec(text) ?? /(?:מניות|מניה)\s*(?:של)?\s*\d/.exec(text) ;
  const shares = sh && sh[1] ? Number(/^\d+,\d{1,2}$/.test(sh[1]) ? sh[1].replace(",", ".") : sh[1].replace(/[,\u00a0\u202f ]/g, "")) : null;
  const focus = EXPECT_CUE.test(text) ? "expected" : "history";
  return { symbol, shares: shares && shares > 0 && Number.isFinite(shares) ? shares : null, focus };
}

const DAY = 86400000;
const isCalendarDate = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

/** Pure: turn the payment list and price into the card data. `now` is injected so tests are deterministic. */
export function summarizeDividends(req: DividendRequest, d: { name: string; currency: string; price: number | null; priceAsOf: string | null; dividends: DividendPayment[] }, now: Date): DividendResult {
  const nowMs = now.getTime();
  const payments = d.dividends.filter(p => p && isCalendarDate(p.date) && Date.parse(p.date) <= nowMs && Number.isFinite(p.amount) && p.amount > 0).sort((a, b) => a.date.localeCompare(b.date));
  const paidDates = [...new Set(payments.map(p => p.date))];
  const t12 = payments.filter((p) => nowMs - Date.parse(p.date) <= 365 * DAY && Date.parse(p.date) <= nowMs);
  const trailing = r4(t12.reduce((s, p) => s + p.amount, 0));
  const trailingYieldPct = d.price && trailing > 0 ? Math.round((trailing / d.price) * 1e4) / 100 : null;
  let estimate: DividendEstimate | null = null;
  let stopped = false;
  if (paidDates.length >= 2) {
    const last = payments[payments.length - 1];
    const lastMs = Date.parse(last.date);
    const window = paidDates.slice(-5);
    const gaps = window.slice(1).map((date, i) => (Date.parse(date) - Date.parse(window[i])) / DAY).sort((a, b) => a - b);
    const gap = gaps[Math.floor(gaps.length / 2)];
    const perYear = gap < 45 ? 12 : gap < 135 ? 4 : gap < 250 ? 2 : 1;
    const interval = 365 / perYear;
    if (nowMs - lastMs > interval * 1.6 * DAY) stopped = true;
    else {
      const annual = r4(last.amount * perYear);
      let next = lastMs + gap * DAY;
      while (next < nowMs) next += gap * DAY;
      estimate = { perYear, lastAmount: last.amount, annualPerShare: annual, nextDateApprox: iso(next), yieldPct: d.price ? Math.round((annual / d.price) * 1e4) / 100 : null };
    }
  } else if (paidDates.length === 1 && nowMs - Date.parse(payments[0].date) > 400 * DAY) stopped = true;
  return { ...req, name: d.name, currency: d.currency, price: d.price, priceAsOf: d.priceAsOf, payments, recent: payments.slice(-8).reverse(), trailing12mPerShare: trailing, trailing12mCount: t12.length, trailingYieldPct, estimate, stopped, asOf: iso(nowMs) };
}

export async function loadDividends(req: DividendRequest, fetcher: typeof fetch = fetch, now: Date = new Date()): Promise<DividendResult | null> {
  try {
    const r = await fetcher(`/api/dividends?symbol=${encodeURIComponent(req.symbol)}`);
    if (!r.ok) return null;
    const j = (await r.json()) as { data?: { symbol?: unknown; name?: unknown; currency?: unknown; price?: unknown; priceAsOf?: unknown; dividends?: unknown } };
    const d = j.data;
    if (!d || d.symbol !== req.symbol || typeof d.currency !== "string" || !/^[A-Za-z]{3}$/.test(d.currency) || !Array.isArray(d.dividends)) return null;
    const dividends = (d.dividends as DividendPayment[]).filter((p) => p && isCalendarDate(p.date) && Date.parse(p.date) <= now.getTime() && p.amount > 0 && Number.isFinite(p.amount));
    if (d.dividends.length && !dividends.length) return null;
    return summarizeDividends(req, { name: typeof d.name === "string" ? d.name : req.symbol, currency: d.currency, price: typeof d.price === "number" && Number.isFinite(d.price) && d.price > 0 ? d.price : null, priceAsOf: isCalendarDate(d.priceAsOf) && Date.parse(d.priceAsOf) <= now.getTime() ? d.priceAsOf : null, dividends }, now);
  } catch { return null; }
}
