/** Explicit multi-part intake. Never feeds a prior result into a fresh tool by guessing. */
import { MAX_TASKS, splitParts } from "./decompose";
import { planQuestion, type Plan } from "./planner";
import { isArithmeticReference } from "./resultChaining";
import { needsDatedCompanyPrice } from "./companyDesk";
import { unsupportedWbRequest } from "./worldBankDesk";
import { isNegatedAsk } from "./negatedAsk";

export type Clarification = "dependency" | "fx" | "dated-price" | "wb-scope";
export type EngineStep = { text: string; plan: Plan; clarification?: never } | { text: string; plan?: never; clarification: Clarification };
export interface EngineReleasePlan { steps: EngineStep[]; dropped: number }

// Only newly orchestrate explicitly read-only desks. Navigation, prediction writes,
// open-ended model prompts and specialized simulations keep their original path.
const SUPPORTED = new Set<Plan["route"]>(["math", "calc", "fx", "wb", "macro", "dividends", "filings", "etf", "quote", "historicalclose", "companynews"]);
const EXPLAIN = /^(?:(?:please\s+)?(?:explain\b|what (?:is|are)\b)|(?:הסבר(?:י|ו)?|תסביר(?:י|ו)?|מה (?:זה|הם)|מה[יו])(?:\s|$))/i;
const FX_CUE = /^(?:(?:please\s+)?(?:convert|exchange)\b|(?:המר(?:י|ו)?|תמיר(?:י|ו)?)(?=\s))/i;
const DEPENDENCY = /\b(?:that|the previous|the first|the second|the above|the resulting|the converted|the calculated)\s+(?:answer|amount|figure|number|value|result|total|balance|rate)\b|^(?:(?:then\s+)?(?:double|halve)\s+it\b)|(?:אותו|את התוצאה|את הסכום)\s*(?:שקיבלנו|הקודם|הקודמת|הזה|הזאת)|(?:הכפל|חלק|הוסף|הוסיפי|תוסיף|תוסיפי)(?:י|ו)?\s+.{0,35}(?:לתוצאה|לסכום)|(?:הכפל|חלק)(?:י|ו)?\s+את (?:התוצאה|הסכום)/i;
const ADVICE = /\b(?:should I|what should|recommend(?:ation)?|tell me (?:which|what) to|best (?:stock|fund|investment)|guarantee)\b|כדאי לי|ממליצ|מה לקנות|מה למכור|מובטח/i;
const COMPANY_ROUTE = new Set<Plan["route"]>(["quote", "historicalclose", "companynews", "dividends"]);
const COMPANY_CONNECTOR = /\s*,?\s+and\s+|\s+ו(?=מה\s|מהו\s|מהי\s|כמה\s|החדשות\s|המחיר\s|הדיבידנד\s)/gi;
const COMPARE = /\b(?:compare|versus|vs\.?|difference between)\b|השוו|השווא|לעומת/i;
/** Bare conjunctions split only when both sides independently specify a company-data task. */
function splitCompanyRequests(part: string, context: string | null, depth = 0): string[] {
  if (COMPARE.test(part) || depth >= MAX_TASKS) return [part];
  for (const hit of [...part.matchAll(COMPANY_CONNECTOR)].slice(0, 8)) {
    const left = part.slice(0, hit.index).trim();
    const right = part.slice(hit.index + hit[0].length).trim();
    const a = planQuestion(left, context);
    if (!COMPANY_ROUTE.has(a.route) && !needsDatedCompanyPrice(left, context)) continue;
    const ctx = a.historicalclose?.symbol ?? a.quote?.symbol ?? a.companynews?.symbol ?? a.dividends?.symbol ?? null;
    const parts = splitCompanyRequests(right, ctx, depth + 1);
    if (COMPANY_ROUTE.has(planQuestion(parts[0], ctx).route) || needsDatedCompanyPrice(parts[0], ctx)) return [left, ...parts];
  }
  return [part];
}
const EXPLICIT_SEPARATOR = /[;\n]|[.!?؟]\s|\b(?:and then|and also|then|after that|also)\b|(?:^|\s)(?:ואז|וגם|אחר כך)(?=\s|$)/i;

export function planExplicitRequest(text: string, contextSymbol: string | null = null): EngineReleasePlan | null {
  if (text.length > 1800 || isNegatedAsk(text) || ADVICE.test(text)) return null;
  const wholeParts = EXPLICIT_SEPARATOR.test(text) ? splitParts(text) : [text];
  const parts = wholeParts.flatMap((part) => splitCompanyRequests(part, contextSymbol));
  if (parts.length < 2) return null;
  const steps: EngineStep[] = [];
  let deskCount = 0;
  let explanations = 0;
  let ctx = contextSymbol;
  for (const [index, part] of parts.entries()) {
    const clean = part.replace(/[.!?؟]+$/, "").trim();
    if (index > 0 && (DEPENDENCY.test(clean) || isArithmeticReference(clean))) { steps.push({ text: part, clarification: "dependency" }); continue; }
    const plan = planQuestion(clean, ctx);
    if (plan.route !== "historicalclose" && needsDatedCompanyPrice(clean, ctx)) { steps.push({ text: clean, clarification: "dated-price" }); continue; }
    if (unsupportedWbRequest(clean)) { steps.push({ text: clean, clarification: "wb-scope" }); continue; }
    ctx = plan.historicalclose?.symbol ?? plan.dividends?.symbol ?? plan.quote?.symbol ?? plan.companynews?.symbol ?? ctx;
    if (FX_CUE.test(clean) && plan.route !== "fx") { steps.push({ text: part, clarification: "fx" }); continue; }
    if (SUPPORTED.has(plan.route)) { deskCount++; steps.push({ text: clean, plan }); continue; }
    if (plan.route !== "copilot" || !EXPLAIN.test(clean) || ++explanations > 1) return null;
    steps.push({ text: clean, plan });
  }
  if (!deskCount || !steps.slice(0, MAX_TASKS).some((step) => step.plan && SUPPORTED.has(step.plan.route))) return null;
  return { steps: steps.slice(0, MAX_TASKS), dropped: Math.max(0, steps.length - MAX_TASKS) };
}

export function clarificationText(reason: Clarification, lang: "he" | "en"): string {
  if (reason === "wb-scope") return lang === "he"
    ? "הכלי מציג נתונים שנתיים שפורסמו בפועל, ולא יעדי אינפלציה, תחזיות או מדדים חלופיים. לא הצגתי נתון חלופי."
    : "This tool covers published annual observations, not inflation targets, forecasts or alternative measures. I haven't substituted a different statistic.";
  if (reason === "dated-price") return lang === "he"
    ? "אין לי כאן מחיר מניה מאומת לתאריך או לטווח שביקשת. לא אציג את המחיר האחרון במקום. למחירי סגירה קודמים אפשר לפתוח את גרף המניה."
    : "I can't verify the stock price for that date or period here. I won't substitute the latest quote. For past closes, open the stock chart.";
  if (reason === "dependency") return lang === "he"
    ? "השלב הזה תלוי בתוצאה קודמת. כדי שלא אנחש, כתבו את הערך המדויק ואת הפעולה שתרצו לבצע עליו."
    : "This step depends on an earlier result. To avoid guessing, enter the exact value and the operation you want to apply to it.";
  return lang === "he" ? "לא אוכל לבצע את ההמרה בלי סכום ברור ושני מטבעות. למשל: המירו 100 דולר לאירו."
    : "I need a clear amount and both currencies to convert. For example: convert 100 USD to EUR.";
}
