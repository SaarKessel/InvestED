import type { BotSplit, BotStrategyChoice } from "./botAllocation";
import type { BotRisk } from "./botSimulation";
import type { ArchiveSymbol } from "./botWikiHistory";

type Common = { symbol: ArchiveSymbol; risk: BotRisk; split: BotSplit };
export type CustomRsi = { period: number; entry: number; exit: number; mode?: "cross" };
export type CustomMacd = { fast: number; slow: number; signal: number };
export type PaperDraft = Common & ({strategy: BotStrategyChoice; custom?: never; macd?: never} | {strategy:"custom_rsi"; custom:CustomRsi; macd?: never} | {strategy:"custom_macd"; macd:CustomMacd; custom?: never});
type DraftValues = Common & {strategy: PaperDraft["strategy"]} & Omit<CustomRsi, "mode"> & CustomMacd & {entryCrossing?: true; exitCrossing?: true};
export type DraftState = { values: Partial<DraftValues>; unresolved: string[]; ambiguousNumber?: true };
export const EMPTY_DRAFT: DraftState = { values: {}, unresolved: [] };
export type DraftField = keyof DraftValues;
export function nextField({values}: DraftState): DraftField | null {
  if (!values.symbol) return "symbol";
  if (!values.strategy) return "strategy";
  if (values.strategy === "mix" && !values.split) return "split";
  if (values.strategy === "custom_rsi") {
    if (values.period === undefined) return "period";
    if (values.entry === undefined) return "entry";
    if (values.exit === undefined) return "exit";
  }
  if (values.strategy === "custom_macd") {
    if (values.fast === undefined) return "fast";
    if (values.slow === undefined) return "slow";
    if (values.signal === undefined) return "signal";
  }
  if (!values.risk) return "risk";
  return null;
}
export function verifiedDraft(draft: DraftState): PaperDraft | null {
  const {symbol, strategy, split, risk,period,entry,exit,fast,slow,signal} = draft.values;
  if (draft.unresolved.length || nextField(draft) || !symbol || !strategy || !risk) return null;
  if (strategy === "custom_rsi") {
    if (period === undefined || entry === undefined || exit === undefined || entry >= exit || invalidRsiCrossing(draft)) return null;
    return {symbol,strategy,risk,split:"even",custom:{period,entry,exit,...(draft.values.entryCrossing ? {mode:"cross" as const} : {})}};
  }
  if (strategy === "custom_macd") {
    if (fast === undefined || slow === undefined || signal === undefined || !validMacdPeriods(fast,slow,signal)) return null;
    return {symbol,strategy,risk,split:"even",macd:{fast,slow,signal}};
  }
  return {symbol, strategy, risk, split:strategy === "mix" ? split! : "even"};
}
export function invalidThresholds({values}: DraftState) {
  return values.strategy === "custom_rsi" && values.entry !== undefined && values.exit !== undefined && values.entry >= values.exit;
}
export function invalidRsiCrossing({values}: DraftState) {
  return values.strategy === "custom_rsi" && values.entry !== undefined && values.exit !== undefined && Boolean(values.entryCrossing) !== Boolean(values.exitCrossing);
}
export const hasRsiCrossing = (draft: DraftState) => Boolean(draft.values.entryCrossing || draft.values.exitCrossing);
// Current archive has 60 sessions. Reserve time for the signal period, a cross and a possible next close.
function validMacdPeriods(fast: number, slow: number, signal: number) {
  return [fast,slow,signal].every(Number.isInteger) && fast >= 1 && fast < slow && signal >= 2 && slow+signal <= 59;
}
export function invalidMacdPeriods({values}: DraftState) {
  const {strategy,fast,slow,signal}=values;
  return strategy === "custom_macd" && fast !== undefined && slow !== undefined && signal !== undefined && !validMacdPeriods(fast,slow,signal);
}
const symbolMap = { msft: "MSFT", microsoft: "MSFT", "מיקרוסופט": "MSFT", c:"C", citigroup:"C", "סיטיגרופ":"C" } as const;
const strategyMap = { rsi: "rsi", "r s i":"rsi", "אר אס איי":"rsi", macd: "macd", "m a c d":"macd", "אם איי סי די":"macd", mix:"mix", both:"mix", "שילוב":"mix", "שניהם":"mix", "custom rsi":"custom_rsi", "rsi מותאם":"custom_rsi", "rsi מותאם אישית":"custom_rsi", "custom macd":"custom_macd", "macd מותאם":"custom_macd" } as const;
const splitMap = { "50/50": "even", "70/30": "rsi_more", "30/70": "macd_more", "equal": "even", "שווה":"even", "חצי חצי":"even", "seventy thirty":"rsi_more", "thirty seventy":"macd_more", "שבעים מול שלושים":"rsi_more", "שלושים מול שבעים":"macd_more" } as const;
const riskMap = { "10": "small", "25": "medium", "50": "large", "ten percent":"small", "twenty five percent":"medium", "twenty-five percent":"medium", "fifty percent":"large", "עשרה אחוזים":"small", "עשרים וחמישה אחוזים":"medium", "חמישים אחוזים":"large" } as const;
function lookup<T extends string>(map: Readonly<Record<string,T>>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(map,key) ? map[key] : undefined;
}
/** Accept a whole natural-language RSI instruction, or fall back to the clause grammar.
 * "Crosses" is deliberately excluded: threshold and crossing are different rules. */
function fullRsiSentence(text: string): string | null {
  const normalized = text.normalize("NFKC").toLowerCase().replace(/[\u200e\u200f]/g, "").trim();
  const en = /^(?:please )?buy (microsoft|msft|citigroup|c) when rsi\((\d{1,2})\) is below (\d{1,2}(?:\.\d{1,2})?),? (?:and )?sell when (?:rsi )?is above (\d{1,2}(?:\.\d{1,2})?),? (?:and )?(?:use|with) (10|25|50) ?% (?:per trade|trade size)[.!]?$/u.exec(normalized);
  const he = /^(?:קנה|קנו|לקנות) (?:את )?(מיקרוסופט|msft|סיטיגרופ|c) כש(?:ה[-־ ]?)?rsi\((\d{1,2})\) נמוך מ[-־ ]?(\d{1,2}(?:\.\d{1,2})?),? (?:ומכור|ומכרו|ולמכור) כשהוא גבוה מ[-־ ]?(\d{1,2}(?:\.\d{1,2})?),? (?:בגודל עסקה של |עם )(10|25|50) ?%(?: לעסקה)?[.!]?$/u.exec(normalized);
  const match = en ?? he;
  return match ? `${match[1]}; custom rsi; period ${match[2]}; entry below ${match[3]}; exit above ${match[4]}; size ${match[5]}%` : null;
}

/** No partial matches, defaults, previous unseen text, evaluation, or remote interpretation. */
export function buildPaperDraft(text: string, prior: DraftState = EMPTY_DRAFT): DraftState {
  // Split clauses only after rejecting an ambiguous number. Otherwise 40,25 can
  // become threshold 40 plus a valid standalone position size, silently changing the rule.
  const punctuation = /\p{Nd}\s*(?:[,،٫٬]\s*)+\p{Nd}/u;
  if (prior.ambiguousNumber || punctuation.test(text.normalize("NFKC").replace(/[\u200e\u200f]/gu, ""))) {
    return { values: {}, unresolved: [text.trim()], ambiguousNumber: true };
  }
  const values = {...prior.values}, unresolved = [...prior.unresolved];
  const seen: Partial<DraftValues> = {};
  const seenMode: Partial<Record<"entry" | "exit", boolean>> = {};
  const add = <K extends DraftField>(field: K, value: DraftValues[K], raw: string) => {
    if (seen[field] !== undefined && seen[field] !== value) { unresolved.push(raw); return; }
    seen[field] = value;
    values[field] = value;
  };
  for (const raw of (fullRsiSentence(text) ?? text.trim()).split(/[;\n,]+/).map(s => s.trim()).filter(Boolean)) {
    const part = raw.toLowerCase().normalize("NFKC").replace(/[\u200e\u200f]/g, "").replace(/[.!?]+$/g, "").trim();
    const sym = lookup(symbolMap, part.replace(/^(?:(?:stock|symbol|מניה|סמל)\s*[:=]?\s*)/u,""));
    const strategy = lookup(strategyMap, part.replace(/^(?:(?:strategy|אסטרטגיה)\s*[:=]?\s*)/u,""));
    const size = lookup(riskMap, part.replace(/^(?:(?:size|trade size|position size|גודל עסקה)\s*[:=]?\s*)/u,"").replace(/\s*%$/u,""));
    const split = lookup(splitMap, part.replace(/^(?:(?:split|allocation|חלוקה)\s*[:=]?\s*)/u,""));
    const rule = /^(rsi period|period|תקופת rsi|תקופה|entry crosses below|כניסה בחצייה מתחת|entry below|כניסה מתחת|exit crosses above|יציאה בחצייה מעל|exit above|יציאה מעל)\s*[:=]?\s*(\d{1,3}(?:\.\d{1,2})?)$/u.exec(part);
    const macd = /^(fast|slow|signal|מהיר|איטי|אות)\s*[:=]?\s*(\d{1,2})$/u.exec(part);
    if (sym) add("symbol", sym, raw);
    else if (strategy) add("strategy", strategy, raw);
    else if (size) add("risk", size, raw);
    else if (split) add("split", split, raw);
    else if (rule) {
      const field = /^(rsi period|period|תקופת rsi|תקופה)$/u.test(rule[1]) ? "period" : /^(entry|כניסה)/u.test(rule[1]) ? "entry" : "exit";
      const n = Number(rule[2]);
      const crossing = /crosses|בחצייה/u.test(rule[1]);
      if (!(field === "period" ? Number.isInteger(n) && n >= 2 && n <= 30 : n > 0 && n < 100)) { unresolved.push(raw); continue; }
      if (field !== "period") {
        if (seenMode[field] !== undefined && seenMode[field] !== crossing) { unresolved.push(raw); continue; }
        seenMode[field] = crossing;
        const key = field === "entry" ? "entryCrossing" : "exitCrossing";
        if (crossing) values[key] = true; else delete values[key];
      }
      add(field,n,raw);
    } else if (macd) {
      const field = /^(fast|מהיר)$/u.test(macd[1]) ? "fast" : /^(slow|איטי)$/u.test(macd[1]) ? "slow" : "signal";
      const n=Number(macd[2]);
      if (n>=1 && n<=59) add(field,n,raw); else unresolved.push(raw);
    } else unresolved.push(raw);
  }
  if (values.strategy && values.strategy !== "mix" && values.split) {
    if (seen.split) unresolved.push("split / חלוקה");
    delete values.split;
  }
  if (values.strategy && values.strategy !== "custom_rsi") {
    for (const key of ["period","entry","exit"] as const) {
      if (values[key] !== undefined) unresolved.push(`RSI ${key}: ${values[key]}`);
      delete values[key];
    }
    delete values.entryCrossing;
    delete values.exitCrossing;
  }
  if (values.strategy && values.strategy !== "custom_macd") {
    for (const key of ["fast","slow","signal"] as const) {
      if (values[key] !== undefined) unresolved.push(`MACD ${key}: ${values[key]}`);
      delete values[key];
    }
  }
  return {values, unresolved:[...new Set(unresolved)].slice(0,12)};
}
