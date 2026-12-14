/**
 * Country statistics from the World Bank open data API (CC BY 4.0, free, no key), through our own /api/worldbank pass-through because the browser cannot call it reliably.
 * Yearly values, published with a delay, so the card shows the year of every number.
 */
import { isNegatedAsk } from "./negatedAsk";
import { isObservedIsoDay } from "./observationDate";

export type WbIndicator = "inflation" | "gdp_growth" | "unemployment" | "gdp";
export interface WbRequest { indicator: WbIndicator; country: string; countryName: { en: string; he: string } }
export interface WbPoint { year: string; value: number }
export interface WbResult extends WbRequest { points: WbPoint[]; lastUpdated: string }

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

const PERIOD = /\b(?:19|20)\d{2}\b|\b(?:last (?:year|month)|this month|yesterday|quarterly|monthly)\b|בשנה שעברה|בחודש|רבעוני|חודשי/i;
const COMPARISON = /\b(?:compare|comparison|versus|vs\.?)\b|השוו|השווא|לעומת/i;
function matchingSeries(text: string) {
  const indicators = (Object.keys(IND) as WbIndicator[]).filter((k) => IND[k].re.test(text));
  const topics = indicators.includes("gdp_growth") && !/\b(?:and|vs\.?)\s+(?:the\s+)?gdp\b|ו(?:תוצר|תמ["״׳']?ג)/i.test(text) ? indicators.filter((k) => k !== "gdp") : indicators;
  return { topics, countries: COUNTRIES.filter((x) => x.re.test(text)) };
}

export function unsupportedWbRequest(text: string): boolean {
  if (text.length > 120 || isNegatedAsk(text) || /\bimf\b|international monetary fund|קרן המטבע/i.test(text)) return false;
  const { topics, countries } = matchingSeries(text);
  return topics.length > 0 && countries.length > 0 && (PERIOD.test(text) || COMPARISON.test(text) || (/per capita|לנפש/i.test(text)));
}

/** Needs exactly one indicator and an unambiguous country to show a yearly series. */
export function parseWbRequest(text: string): WbRequest | null {
  if (text.length > 120 || isNegatedAsk(text) || unsupportedWbRequest(text)) return null;
  const { topics, countries } = matchingSeries(text);
  if (topics.length !== 1 || countries.length !== 1) return null;
  const [ind] = topics;
  const [c] = countries;
  if (/per capita|לנפש/i.test(text)) return null;
  if (/what is|מה זה|מהי|מהו|explain|הסבר/i.test(text) && !/\b(?:in|of|rate)\b|\bב(?=[א-ת])|של/i.test(text)) return null;
  return { indicator: ind, country: c.iso, countryName: c.name };
}

export async function loadWb(req: WbRequest, fetcher: typeof fetch = fetch, now = new Date()): Promise<WbResult | null> {
  try {
    const code = IND[req.indicator].code;
    const r = await fetcher(`/api/worldbank?country=${req.country}&code=${code}`, { signal: AbortSignal.timeout(12_000) });
    if (!r.ok) return null;
    const j = (await r.json()) as [{ lastupdated?: string }, { date?: string; value?: number | null; countryiso3code?: string; indicator?: { id?: string } }[] | null];
    if (!Array.isArray(j?.[1])) return null;
    const values = new Map<string, number>();
    for (const x of j[1]) {
      if (!x || x.countryiso3code !== req.country || x.indicator?.id !== code || typeof x.value !== "number" || !Number.isFinite(x.value) || typeof x.date !== "string" || !/^\d{4}$/.test(x.date) || +x.date < 1960 || +x.date > now.getUTCFullYear()) continue;
      const stored = values.get(x.date);
      if (stored !== undefined && stored !== x.value) return null;
      values.set(x.date, x.value);
    }
    if (!values.size) return null;
    const last = j[0]?.lastupdated;
    return { ...req, points: Array.from(values, ([year, value]) => ({ year, value })).sort((a, b) => a.year.localeCompare(b.year)), lastUpdated: isObservedIsoDay(last, now) ? last : "" };
  } catch { return null; }
}
