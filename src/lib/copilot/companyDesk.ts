/**
 * Company desk: deterministic price and headline requests about one company, with an
 * optional conversation context symbol for follow-ups ("and the news?"). Numbers come
 * from the site's own /api/market-quote and /api/news endpoints; nothing is invented,
 * and unavailable data is said out loud instead of being filled in.
 */
import { matchCompany } from "./dividendDesk";
import { isNegatedAsk } from "./negatedAsk";
import type { NewsItem } from "../newsClient";
import type { Provenance } from "../intelligence/envelope";

export type CompanyAsk = { kind: "price" | "news"; symbol: string };
const DEFINITIONAL = /^(?:(?:what|מה) (?:is|are|זה|זאת|הם)|מהי|מהו|הסבר(?:י)?|תסביר(?:י)?|explain)/i;
const PRICE_EXPLICIT = /\b(?:share|stock)?\s*price\b|\bquote\b|מחיר|שער|כמה עולה|כמה שווה/i;
const PRICE_CONTEXT = /מחיר|שער|כמה עולה|כמה שווה|כמה עלת[הו]|כמה עלה|\b(?:price|quote|cost|worth|trading at)\b/i;
const NEWS_CUE = /\bnews\b|headlines|what(?:'s| is) new|עדכונים|חדשות|מה חדש/i;

export function needsSingleCompany(text: string): boolean {
  return (PRICE_EXPLICIT.test(text) || NEWS_CUE.test(text) || /\bdividends?\b|דיבידנד/i.test(text))
    && !isNegatedAsk(text)
    && !/\bcompar(?:e|ison)\b|השוו|השווא/i.test(text)
    && matchCompany(text).ambiguous;
}

const CONTEXT_ONLY = /^(?:and\s+)?(?:(?:what(?:'s| is| are)\s+)?(?:the\s+)?(?:price|quote|news summary|(?:latest\s+)?(?:news|headlines))(?:\s+(?:now|today|(?:for|about|on) (?:it|that company|this company)))?|(?:what(?:'s| is) new))(?:[?!.]*)$|^(?:ו?כמה |ו?מה |ו?תני לי )?(?:(?:ה)?מחיר|(?:ה)?שער|(?:ה)?חדשות|(?:סיכום|תקציר) חדשות|כמה עולה|כמה שווה|מה חדש)(?: (?:כרגע|עכשיו|היום|שלה|שלו))?[?!.]*$/i;

const PRICE_NOT_CURRENT = /\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b|\b(?:19|20|21)\d{2}\b|\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2}\b|\b(?:yesterday|tomorrow|historical(?:ly)?|last (?:week|month|year|session|quarter|friday|monday|tuesday|wednesday|thursday)|next (?:week|month|year|session|quarter)|\d+ (?:days?|weeks?|months?|years?) ago)\b|אתמול|מחר|היסטורי|בשנה שעברה|בחודש שעבר|בשבוע שעבר|לפני (?:שבוע|חודש|שנה|\d)|בשנה הבאה|בחודש הבא/i;
/** A provider's current quote cannot answer a dated, past-period, or future price request. */
export function needsDatedCompanyPrice(text: string, contextSymbol: string | null = null): boolean {
  const t = text.trim();
  if (!t || t.length > 200 || isNegatedAsk(t) || !PRICE_CONTEXT.test(t) || !PRICE_NOT_CURRENT.test(t)) return false;
  const match = matchCompany(t);
  const bareFollowup = /^(?:and\s+)?(?:what (?:was|will be|will) (?:the )?|the )?(?:price|quote)\b|^(?:ומה|ומה היה|מה היה|כמה היה|המחיר|והמחיר|כמה עלתה|כמה עלה)\s/i.test(t);
  return Boolean(match.symbol || match.canInherit && contextSymbol && bareFollowup);
}

export function parseCompanyAsk(text: string, contextSymbol: string | null = null): CompanyAsk | null {
  const t = text.trim();
  if (!t || t.length > 200 || isNegatedAsk(t)) return null;
  const match = matchCompany(t);
  const own = match.symbol;
  if (!own && !CONTEXT_ONLY.test(t)) return null;
  // "What is AAPL?" is a definitional ask, but "What is the AAPL stock price?" is a price ask: the cue decides.
  if (DEFINITIONAL.test(t) && !PRICE_EXPLICIT.test(t) && !NEWS_CUE.test(t)) return null;
  const symbol = own ?? (match.canInherit ? contextSymbol : null);
  if (!symbol) return null;
  if (NEWS_CUE.test(t)) return { kind: "news", symbol };
  // A share count makes it a position-value question, not a price quote; the asset analysis path owns those.
  const hasShareCount = /\d[\d, ]*\s*(?:מניות|מניה|יחידות|shares?|units?)/i.test(t);
  if (!hasShareCount && !needsDatedCompanyPrice(t, contextSymbol) && (PRICE_EXPLICIT.test(t) || (!own && PRICE_CONTEXT.test(t)))) return { kind: "price", symbol };
  return null;
}

type QuoteFreshness = "current" | "recent" | "stale";
type QuoteSource = "yahoo_finance" | "alpha_vantage";
export interface QuoteResult { symbol: string; name: string; price: number; currency: string; changePercent: number | null; timestamp: string; freshness: QuoteFreshness; dataSource: QuoteSource }
const validDate = (value: unknown): value is string => typeof value === "string" && Number.isFinite(Date.parse(value));
const safeUrl = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  try { const u = new URL(value); return u.protocol === "https:" && !u.username && !u.password; } catch { return false; }
};

export async function loadQuote(symbol: string, fetcher: typeof fetch = fetch): Promise<QuoteResult | null> {
  try {
    const r = await fetcher(`/api/market-quote?symbols=${encodeURIComponent(symbol)}&view=quote`);
    if (!r.ok) return null;
    const j = (await r.json()) as { assets?: Record<string, unknown>[] };
    const a = j.assets?.[0];
    if (!a || a.symbol !== symbol || typeof a.price !== "number" || !Number.isFinite(a.price) || a.price <= 0
      || a.isMock !== false || (a.freshness !== "current" && a.freshness !== "recent" && a.freshness !== "stale")
      || (a.dataSource !== "yahoo_finance" && a.dataSource !== "alpha_vantage")
      || typeof a.currency !== "string" || !/^[A-Za-z]{3}$/.test(a.currency) || !validDate(a.timestamp)) return null;
    return { symbol, name: typeof a.name === "string" && a.name.trim() ? a.name : symbol, price: a.price, currency: a.currency, changePercent: typeof a.changePercent === "number" && Number.isFinite(a.changePercent) ? a.changePercent : null, timestamp: a.timestamp, freshness: a.freshness, dataSource: a.dataSource };
  } catch { return null; }
}

export interface CompanyNewsResult { symbol: string; items: NewsItem[]; fetchedAt: string }
export async function loadCompanyNews(symbol: string, fetcher: typeof fetch = fetch): Promise<CompanyNewsResult | null> {
  try {
    const r = await fetcher(`/api/news?symbol=${encodeURIComponent(symbol)}`);
    if (!r.ok) return null;
    const j = (await r.json()) as { available?: boolean; items?: NewsItem[]; fetchedAt?: string };
    if (!j.available || !Array.isArray(j.items) || !validDate(j.fetchedAt)) return null;
    const items = j.items.filter((item) => item && typeof item.id === "string" && typeof item.title === "string" && Boolean(item.title.trim())
      && typeof item.source === "string" && Boolean(item.source.trim()) && validDate(item.publishedAt) && safeUrl(item.url)
      && Array.isArray(item.symbols) && item.symbols.includes(symbol) && typeof item.eventLabel?.he === "string" && typeof item.eventLabel?.en === "string").slice(0, 8);
    return items.length ? { symbol, items, fetchedAt: j.fetchedAt } : null;
  } catch { return null; }
}

export function quoteProvenance(quote: QuoteResult): Provenance {
  const provider = quote.dataSource === "yahoo_finance" ? "Yahoo Finance" : "Alpha Vantage";
  return { state: "provider", source: { en: provider, he: provider }, asOf: quote.timestamp,
    note: { en: "Provider figure, not a real-time trading quote.", he: "נתון מהספק, לא שער מסחר בזמן אמת." } };
}
export function companyNewsProvenance(news: CompanyNewsResult): Provenance {
  return { state: "live", source: { en: "Yahoo Finance headline search through the site server", he: "חיפוש כותרות של Yahoo Finance דרך שרת האתר" }, asOf: news.fetchedAt, note: { en: "Headlines, dates and sources only. Full articles were not read.", he: "כותרות, תאריכים ומקורות בלבד. המאמרים המלאים לא נקראו." } };
}
