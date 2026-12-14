/**
 * Currency conversion from one sentence. The rate is the European Central Bank daily
 * reference rate, served by Frankfurter (free, no key). It is a reference rate for a
 * working day, not a live trading quote, and the card says so with its date.
 */
import { isNegatedAsk } from "./negatedAsk";
import { isObservedIsoDay } from "./observationDate";

export interface FxRequest { amount: number; from: string; to: string }
export interface FxResult extends FxRequest { rate: number; date: string; result: number }

const NAMES: [RegExp, string][] = [
  [/\b(?:cad|canadian dollars?)\b|דולר קנדי/i, "CAD"], [/\b(?:aud|australian dollars?)\b|דולר אוסטרלי/i, "AUD"],
  [/\b(?:usd|us dollars?|dollars?)\b|\$|דולר(?:ים)?|(?<![א-ת])דולר/i, "USD"],
  [/\b(?:ils|nis|shekels?|sheqels?)\b|₪|שקל(?:ים)?|ש"ח|שח(?![א-ת])/i, "ILS"],
  [/\b(?:eur|euros?)\b|€|יורו|אירו/i, "EUR"],
  [/\b(?:gbp|pounds?|sterling)\b|£|לירה שטרלינג|פאונד/i, "GBP"],
  [/\b(?:jpy|yen)\b|¥|ין(?![א-ת])/i, "JPY"],
  [/\b(?:chf|swiss francs?)\b|פרנק(?:ים)?(?: שוויצרי(?:ם)?)?/i, "CHF"],
];


function currencies(text: string) {
  const found: { code: string; at: number; end: number }[] = [];
  // Compound names (Canadian dollars) come first and are blanked out so their "dollars" is not also read as USD.
  let work = text;
  for (const [re, code] of NAMES) {
    const flags = re.flags.includes("g") ? re.flags : re.flags + "g";
    for (const m of work.matchAll(new RegExp(re.source, flags))) {
      found.push({ code, at: m.index, end: m.index + m[0].length });
      work = work.slice(0, m.index) + " ".repeat(m[0].length) + work.slice(m.index! + m[0].length);
    }
  }
  return found.sort((a, b) => a.at - b.at);
}

const ASK = /\b(?:convert|exchange|rate|how much|how many)\b|[=→/]|\b(?:to|into|in)\b|שער|(?:ת)?ה?מיר|המר|כמה|ל-?(?=[א-ת])|ב-?(?=[א-ת])/i;
const AMOUNT = /(?:\d{1,3}(?:[ ,\u00a0\u202f]\d{3})+(?:\.\d+)?|\d+(?:[.,]\d{1,2}(?!\d)|\.\d+)?)(?:\s*(bn\b|billion\b|million\b|thousand\b|[km]\b|מיליארד|מיליון|אלף))?/gi;
const QUALIFIERS = /\b(?:please|convert|exchange|rate|reference|currency|foreign|how|much|many|what|is|are|the|current|latest|today|now|equals?|of|for|to|into|in|at|thanks)\b|כמה|זה|שער|יחס|מטבע|המר(?:י|ו|ה)?|תמיר(?:י|ו)?|היום|כרגע|עכשיו|בבקשה|הנוכחי|העדכני|שווה|שווים|(?:^|\s)[בל](?=\s|[-־])/gi;

export function unsupportedFxRequest(text: string): boolean {
  return text.length <= 120 && !isNegatedAsk(text) && currencies(text).length >= 2 && !parseFxRequest(text)
    && /\b(?:convert|exchange|exchange rate|how many|how much)\b|המר|תמיר|שער|כמה/i.test(text);
}

/** Only convert one stated amount or give one pair's daily reference rate. No historical or mixed request is treated as today's conversion. */
export function parseFxRequest(text: string): FxRequest | null {
  const t = text.trim();
  if (t.length > 120 || isNegatedAsk(t) || !ASK.test(t)) return null;
  const pair = currencies(t);
  if (pair.length !== 2 || pair[0].code === pair[1].code) return null;
  const [a, b] = pair;
  const skeleton = t.slice(0, a.at) + " @ " + t.slice(a.end, b.at) + " @ " + t.slice(b.end);
  const amounts = [...skeleton.matchAll(AMOUNT)];
  if (amounts.length > 1) return null;
  const n = amounts[0];
  const before = n ? skeleton.slice(0, n.index) : "";
  const after = n ? skeleton.slice(n.index + n[0].length) : "";
  if (n && /[-−–]\s*$/.test(before)) return null;
  const stripped = skeleton.replace(AMOUNT, " # ").replace(QUALIFIERS, " ");
  if (!/^[\s@#/:=?→.,!?؟־-]+$/.test(stripped) || /[-−–]\s*#/.test(stripped)) return null;
  let from = a.code, to = b.code;
  if (n && [...before.matchAll(/@/g)].length === 1 && /^\s*@/.test(after) && /\bhow (?:many|much)\b/i.test(t)) [from, to] = [to, from];
  else if (n && !/^\s*@/.test(after) && !/@\s*$/.test(before)) return null;
  if (!n) return { amount: 1, from, to };
  const unit = n[1]?.toLowerCase();
  const scale = unit === "bn" || unit === "billion" || unit === "מיליארד" ? 1e9 : unit === "m" || unit === "million" || unit === "מיליון" ? 1e6 : unit ? 1e3 : 1;
  const raw = (unit ? n[0].slice(0, -unit.length) : n[0]).trim();
  const digits = /^\d+,\d{1,2}$/.test(raw) ? raw.replace(",", ".") : raw.replace(/[ ,\u00a0\u202f]/g, "");
  const amount = Number(digits) * scale;
  return Number.isFinite(amount) && amount > 0 ? { amount, from, to } : null;
}

export async function loadFx(req: FxRequest, fetcher: typeof fetch = fetch, now = new Date()): Promise<FxResult | null> {
  try {
    const r = await fetcher(`https://api.frankfurter.dev/v1/latest?base=${req.from}&symbols=${req.to}`, { signal: AbortSignal.timeout(8_000) });
    if (!r.ok) return null;
    const j = (await r.json()) as { base?: string; date?: string; rates?: Record<string, number> };
    const rate = j.rates?.[req.to];
    if (j.base !== req.from || typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0 || !isObservedIsoDay(j.date, now)) return null;
    const result = req.amount * rate;
    return Number.isFinite(result) && result > 0 ? { ...req, rate, date: j.date, result } : null;
  } catch { return null; }
}
