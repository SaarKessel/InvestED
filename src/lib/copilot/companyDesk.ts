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
const PRICE_CONTEXT = /מחיר|שער|כמה עולה|כמה שווה|\b(?:price|quote|worth|trading at)\b/i;
const NEWS_CUE = /\bnews\b|headlines|what(?:'s| is) new|עדכונים|חדשות|מה חדש/i;

export function needsSingleCompany(text: string): boolean {
  return (PRICE_EXPLICIT.test(text) || NEWS_CUE.test(text) || /\bdividends?\b|דיבידנד/i.test(text))
    && !isNegatedAsk(text)
    && !/\bcompar(?:e|ison)\b|השוו|השווא/i.test(text)
    && matchCompany(text).ambiguous;
}

const CONTEXT_ONLY = /^(?:and\s+)?(?:(?:what(?:'s| is)\s+)?(?:the\s+)?(?:price|quote|news|headlines|news summary|latest news)(?:\s+(?:now|today|for it|for that company))?|(?:what(?:'s| is) new))(?:[?!.]*)$|^(?:ו?כמה |ו?מה |ו?תני לי )?(?:(?:ה)?מחיר|(?:ה)?שער|(?:ה)?חדשות|(?:סיכום|תקציר) חדשות|כמה עולה|כמה שווה|מה חדש)(?: (?:כרגע|עכשיו|היום|שלה|שלו))?[?!.]*$/i;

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
  if (!hasShareCount && (PRICE_EXPLICIT.test(t) || (!own && PRICE_CONTEXT.test(t)))) return { kind: "price", symbol };
  return null;
}

export interface QuoteResult { symbol: string; name: string; price: number; currency: string | null; changePercent: number | null; timestamp: string | null; freshness: string; dataSource: string | null }
export async function loadQuote(symbol: string, fetcher: typeof fetch = fetch): Promise<QuoteResult | null> {
  try {
  const r = await fetcher(`/api/market-quote?symbols=${encodeURIComponent(symbol)}&view=quote`);
  if (!r.ok) return null;
  const j = (await r.json()) as { assets?: Record<string, unknown>[] };
  const a = j.assets?.[0];
  if (!a || typeof a.price !== "number" || a.freshness === "unavailable" || a.isMock === true) return null;
  return { symbol: String(a.symbol), name: String(a.name ?? a.symbol), price: a.price, currency: typeof a.currency === "string" ? a.currency : null, changePercent: typeof a.changePercent === "number" ? a.changePercent : null, timestamp: typeof a.timestamp === "string" ? a.timestamp : null, freshness: typeof a.freshness === "string" ? a.freshness : "recent", dataSource: typeof a.dataSource === "string" ? a.dataSource : null };
  } catch { return null; }
}

export interface CompanyNewsResult { symbol: string; items: NewsItem[]; fetchedAt: string }
export async function loadCompanyNews(symbol: string, fetcher: typeof fetch = fetch): Promise<CompanyNewsResult | null> {
  try {
  const r = await fetcher(`/api/news?symbol=${encodeURIComponent(symbol)}`);
  if (!r.ok) return null;
  const j = (await r.json()) as { available?: boolean; items?: NewsItem[]; fetchedAt?: string };
  if (!j.available || !Array.isArray(j.items) || j.items.length === 0) return null;
  return { symbol, items: j.items.slice(0, 8), fetchedAt: j.fetchedAt ?? new Date().toISOString() };
  } catch { return null; }
}

export function quoteProvenance(quote: QuoteResult): Provenance {
  return { state: "live", source: { en: "Market data provider through the site server", he: "ספק נתוני שוק דרך שרת האתר" }, asOf: quote.timestamp ?? undefined };
}
export function companyNewsProvenance(news: CompanyNewsResult): Provenance {
  return { state: "live", source: { en: "Yahoo Finance headline search through the site server", he: "חיפוש כותרות של Yahoo Finance דרך שרת האתר" }, asOf: news.fetchedAt, note: { en: "Headlines, dates and sources only. Full articles were not read.", he: "כותרות, תאריכים ומקורות בלבד. המאמרים המלאים לא נקראו." } };
}
