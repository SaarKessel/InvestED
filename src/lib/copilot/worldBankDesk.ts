/**
 * Country statistics from the World Bank open data API (CC BY 4.0, free, no key), through our own /api/worldbank pass-through because the browser cannot call it reliably.
 * Yearly values, published with a delay, so the card shows the year of every number.
 */
import { isNegatedAsk } from "./negatedAsk";
import { isObservedIsoDay } from "./observationDate";

export type WbIndicator = "inflation" | "gdp_growth" | "unemployment" | "gdp";
interface WbCountry { country: string; countryName: { en: string; he: string } }
interface WbYears { start: number; end: number }
export interface WbRequest extends WbCountry { indicator: WbIndicator; compareWith?: WbCountry; years?: WbYears }
export interface WbPoint { year: string; value: number }
export interface WbComparisonRow { year: string; left: number | null; right: number | null }
export interface WbResult extends WbRequest { points: WbPoint[]; lastUpdated: string; comparison?: WbComparisonRow[]; window?: {year:string;value:number|null}[] }

const IND: Record<WbIndicator, { code: string; unit?: "usd"; re: RegExp; label: { en: string; he: string } }> = {
  inflation: { code: "FP.CPI.TOTL.ZG", re: /inflation|\bcpi\b|consumer prices?|אינפלציה|עליית מחירים|מדד המחירים/i, label: { en: "Inflation, consumer prices (annual %)", he: "אינפלציה, מדד המחירים לצרכן (שנתי, %)" } },
  gdp_growth: { code: "NY.GDP.MKTP.KD.ZG", re: /gdp growth|economic growth|צמיחה|צמיחת/i, label: { en: "GDP growth (annual %)", he: "צמיחת התוצר (שנתי, %)" } },
  unemployment: { code: "SL.UEM.TOTL.ZS", re: /unemployment|jobless|אבטלה/i, label: { en: "Unemployment (% of labor force)", he: "אבטלה (% מכוח העבודה)" } },
  // listed last so "GDP growth" matches the growth indicator first
  gdp: { code: "NY.GDP.MKTP.CD", unit: "usd", re: /\bgdp\b|gross domestic product|תוצר/i, label: { en: "GDP (current US$)", he: "תוצר (דולר נוכחי)" } },
};
/** One value as the card and the depth lines print it: percent for rates, dollars in billions or trillions for GDP. */
export function formatWbValue(i: WbIndicator, v: number, digits = 1): string {
  if (IND[i].unit === "usd") return Math.abs(v) >= 1e12 ? `$${(v / 1e12).toFixed(2)}T` : `$${(v / 1e9).toFixed(1)}B`;
  return `${Number(v.toFixed(digits))}%`;
}
export const wbLabel = (i: WbIndicator) => IND[i].label;

const COUNTRIES: { iso: string; re: RegExp; name: { en: string; he: string } }[] = [
  { iso: "ISR", re: /\bisrael(?:i)?\b|ישראל/i, name: { en: "Israel", he: "ישראל" } },
  { iso: "USA", re: /(?<!\b(?:tell|show|give|send|help|let|ask|remind|teach)\s)\bus\b|\bu\.s\.(?:a\.)?|\busa\b|united states|america|ארה["״'׳]?ב|\bthe states\b|ארצות הברית|אמריקה/i, name: { en: "United States", he: "ארצות הברית" } },
  { iso: "GBR", re: /\buk\b|\bu\.k\.?(?!\w)|united kingdom|britain|british|בריטניה/i, name: { en: "United Kingdom", he: "בריטניה" } },
  { iso: "DEU", re: /german(?:y)?|גרמניה/i, name: { en: "Germany", he: "גרמניה" } },
  { iso: "EMU", re: /euro\s?(?:area|zone)|גוש היורו/i, name: { en: "Euro area", he: "גוש היורו" } },
  { iso: "JPN", re: /japan|יפן/i, name: { en: "Japan", he: "יפן" } },
  { iso: "CHN", re: /china|chinese|סין/i, name: { en: "China", he: "סין" } },
  { iso: "IND", re: /\bindia(?:n)?\b|הודו/i, name: { en: "India", he: "הודו" } },
];

const UNSUPPORTED_PERIOD = /\b(?:last (?:year|month)|this month|yesterday|quarterly|monthly|quarter|Q[1-4]|quarter-to-date)\b|בשנה שעברה|בחודש|רבעו[ןנ]|חודשי/i;
const COMPARISON = /\b(?:compare|comparison|versus|vs\.?|side by side)\b|השוו|השווא|לעומת/i;
const YEAR = /\b[12]\d{3}\b/g;
const DIFFERENT_MEASURE = /\b(?:forecast(?:s|ed)?|project(?:ed|ions?)|target(?:s|ed)?|core|harmonized|harmonised|youth unemployment|real gdp|gdp (?:deflator|at constant prices)|unemployment (?:claims|benefits))\b|תחזית|תחזיות|צפי|יעד(?:י|ים)?\s+(?:ה?אינפלציה|ה?צמיחה|ה?אבטלה)|אינפלציית (?:ה)?ליבה|אינפלציה ללא|אבטלת צעירים|תוצר ריאלי|דפלייטור/i;
const YEAR_RANGE = /^\s*(?:-|–|—|־|to|through|and|עד|ו[-־]?|ל[-־]?)\s*$/i;
const RANGE_PREFIX = /\b(?:from|between|since|through|until|to|before|after)\s*$|(?:מ[-־]?|בין|עד|לפני|אחרי)\s*$/i;
const DATE_TAIL = /^(?:\s+[.!?؟]*|[.!?؟]*)$/;
function matchingSeries(text: string) {
  const indicators = (Object.keys(IND) as WbIndicator[]).filter((k) => IND[k].re.test(text));
  const topics = indicators.includes("gdp_growth") && !/\b(?:and|vs\.?)\s+(?:the\s+)?gdp\b|ו(?:תוצר|תמ["״׳']?ג)/i.test(text) ? indicators.filter((k) => k !== "gdp") : indicators;
  return { topics, countries: COUNTRIES.flatMap(c => { const m = c.re.exec(text); return m ? [{...c, at:m.index, end:m.index+m[0].length}] : []; }).sort((a,b)=>a.at-b.at) };
}
function parseYears(text: string, now: Date): WbYears | null | undefined {
  const hits = [...text.matchAll(YEAR)];
  if (!hits.length) return undefined;
  const first = hits[0], last = hits[hits.length - 1];
  if (hits.length > 2 || !DATE_TAIL.test(text.slice(last.index + 4))) return null;
  if (hits.length === 2) {
    if (!YEAR_RANGE.test(text.slice(first.index + 4, last.index))) return null;
  } else if (RANGE_PREFIX.test(text.slice(0, first.index))) return null;
  const start = Number(first[0]), end = Number(last[0]);
  return start >= 1960 && end <= now.getUTCFullYear() && end >= start && end - start < 12 ? {start, end} : null;
}

export function unsupportedWbRequest(text: string): boolean {
  if (text.length > 140 || isNegatedAsk(text) || /\bimf\b|international monetary fund|קרן המטבע/i.test(text)) return false;
  const { topics, countries } = matchingSeries(text);
  return topics.length > 0 && countries.length > 0 && !parseWbRequest(text) && (/[12]\d{3}/.test(text) || UNSUPPORTED_PERIOD.test(text) || COMPARISON.test(text) || /per capita|לנפש/i.test(text) || DIFFERENT_MEASURE.test(text));
}

/** One supported indicator, one country or an explicit pair, and an optional bounded annual window. */
export function parseWbRequest(text: string, now = new Date()): WbRequest | null {
  text = text.trim();
  if (text.length > 140 || isNegatedAsk(text) || UNSUPPORTED_PERIOD.test(text) || /per capita|לנפש/i.test(text) || DIFFERENT_MEASURE.test(text)) return null;
  const { topics, countries } = matchingSeries(text);
  const compare = COMPARISON.test(text);
  if (topics.length !== 1 || (!compare && countries.length !== 1) || (compare && countries.length !== 2)) return null;
  const [indicator] = topics;
  const [a, b] = countries;
  const startAt = [...text.matchAll(YEAR)][0]?.index;
  if (compare && b) {
    // Require a clean join; a third unsupported country cannot silently vanish.
    if (!/^\s*(?:and|versus|vs\.?|to|with|לעומת|מול|ו[-־]?)\s*(?:ב[-־]?)?$/i.test(text.slice(a.end,b.at))) return null;
    const rest = text.slice(b.end, startAt);
    if (!/^\s*(?:(?:from|between|in|for|since|during)\s*|(?:בשנת|בשנים|בין|מ[-־]?|ב[-־]?)\s*)?[.!?؟]*$/i.test(rest)) return null;
  } else if (/what is|מה זה|מהי|מהו|explain|הסבר/i.test(text) && !/\b(?:in|of|rate)\b|(?:^|\s)ב(?=[א-ת])|של/i.test(text)) return null;
  const years = parseYears(text, now);
  if (years === null) return null;
  return { indicator, country:a.iso, countryName:a.name, ...(b ? { compareWith: { country:b.iso, countryName:b.name } } : {}), ...(years ? {years} : {}) };
}

export async function loadWb(req: WbRequest, fetcher: typeof fetch = fetch, now = new Date()): Promise<WbResult | null> {
  try {
    const code = IND[req.indicator].code;
    const pair = [req.country, ...(req.compareWith ? [req.compareWith.country] : [])];
    if (new Set(pair).size !== pair.length || !pair.every(iso => COUNTRIES.some(c=>c.iso===iso))) return null;
    const query = new URLSearchParams({country:pair.join(";"),code});
    if (req.years) {
      const {start, end} = req.years;
      if (![start,end].every(Number.isInteger) || start < 1960 || end > now.getUTCFullYear() || end < start || end - start >= 12) return null;
      query.set("start", String(start)); query.set("end", String(end));
    }
    const r = await fetcher(`/api/worldbank?${query}`, { signal: AbortSignal.timeout(12_000) });
    if (!r.ok) return null;
    const j = (await r.json()) as [{ lastupdated?: string }, { date?: string; value?: number | null; countryiso3code?: string; indicator?: { id?: string } }[] | null];
    if (!Array.isArray(j?.[1])) return null;
    const series = new Map(pair.map(iso => [iso, new Map<string, number>()]));
    for (const x of j[1]) {
      if (!x || !x.countryiso3code || x.indicator?.id !== code || typeof x.value !== "number" || !Number.isFinite(x.value) || typeof x.date !== "string" || !/^\d{4}$/.test(x.date) || +x.date < 1960 || +x.date > now.getUTCFullYear()) continue;
      if (req.years && (+x.date < req.years.start || +x.date > req.years.end)) continue;
      const values = series.get(x.countryiso3code);
      if (!values) continue;
      const stored = values.get(x.date);
      if (stored !== undefined && stored !== x.value) return null;
      values.set(x.date, x.value);
    }
    const left = series.get(req.country)!;
    const right = req.compareWith ? series.get(req.compareWith.country) : undefined;
    if (!left.size && !right?.size) return null;
    const last = j[0]?.lastupdated;
    const points = Array.from(left, ([year, value]) => ({ year, value })).sort((a, b) => a.year.localeCompare(b.year));
    const years = req.years ? Array.from({length:req.years.end-req.years.start+1}, (_,i)=>String(req.years!.start+i)) : Array.from(new Set([...left.keys(), ...(right?.keys() ?? [])])).sort().slice(-6);
    const comparison = right ? years.map(year => ({year,left:left.get(year) ?? null,right:right.get(year) ?? null})) : undefined;
    const window = !right && req.years ? years.map(year => ({year,value:left.get(year) ?? null})) : undefined;
    return { ...req, points, lastUpdated: isObservedIsoDay(last, now) ? last : "", ...(comparison ? {comparison} : {}), ...(window ? {window} : {}) };
  } catch { return null; }
}
