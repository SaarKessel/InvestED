import { runMathDesk, type MathDeskResult } from "./mathDesk";
import type { Provenance } from "@/lib/intelligence/envelope";

const NUMBER = "(-?\\d{1,12}(?:\\.\\d{1,8})?)";
const REF = "(?:that result|the (?:previous|last) result)";
const RULES: [RegExp, string][] = [
  [new RegExp(`^(?:add ${NUMBER}% to|increase) ${REF}(?: by ${NUMBER}%)?$`, "i"), "pct+"],
  [new RegExp(`^(?:subtract ${NUMBER}% from|decrease|reduce) ${REF}(?: by ${NUMBER}%)?$`, "i"), "pct-"],
  [new RegExp(`^(?:הוסף|הוסיפי|הוסיפו|תוסיף|תוסיפי) ${NUMBER}% לתוצאה (?:הקודמת|האחרונה|הזאת)$`, "i"), "pct+"],
  [new RegExp(`^(?:הפחת|הפחיתי|הפחיתו) ${NUMBER}% מהתוצאה (?:הקודמת|האחרונה|הזאת)$`, "i"), "pct-"],

  [new RegExp(`^add ${NUMBER} to ${REF}$`, "i"), "+"],
  [new RegExp(`^subtract ${NUMBER} from ${REF}$`, "i"), "-"],
  [new RegExp(`^multiply ${REF} by ${NUMBER}$`, "i"), "*"],
  [new RegExp(`^divide ${REF} by ${NUMBER}$`, "i"), "/"],
  [new RegExp(`^(?:הוסף|הוסיפי|הוסיפו|תוסיף|תוסיפי) ${NUMBER} לתוצאה (?:הקודמת|האחרונה|הזאת)$`, "i"), "+"],
  [new RegExp(`^(?:הפחת|הפחיתי|הפחיתו) ${NUMBER} מהתוצאה (?:הקודמת|האחרונה|הזאת)$`, "i"), "-"],
  [new RegExp(`^(?:הכפל|הכפילי|הכפילו) את התוצאה (?:הקודמת|האחרונה|הזאת) ב[ -]?${NUMBER}$`, "i"), "*"],
  [new RegExp(`^(?:חלק|חלקי|חלקו) את התוצאה (?:הקודמת|האחרונה|הזאת) ב[ -]?${NUMBER}$`, "i"), "/"],
];
export function parseResultOperation(raw: string) {
  const text = raw.trim().replace(/[!?؟.]+$/, "").replace(/^(?:then|ואז)\s+/i, "").replace(/\s+/g, " ");
  for (const [rule, operator] of RULES) {
    const m = rule.exec(text);
    if (m) {
      const operand = operator.startsWith("pct") ? (m[2] ?? m[1]) : m[1];
      if (!operand) return null;
      return { operator, operand };
    }
  }
  return null;
}

export function isArithmeticReference(text: string) {
  return !!parseResultOperation(text) || /^(?:(?:then\s+)?(?:add|subtract|multiply|divide|double|halve)\b.{0,120}\b(?:that|it|the (?:previous|last|first|second|above))(?:\s+(?:result|amount|value|number))?(?=\s|[.?!]|$)|(?:ואז\s+)?(?:הוסף|הוסיפי|הוסיפו|תוסיף|תוסיפי|הפחת|הפחיתי|הכפל|הכפילי|חלק|חלקי)(?=\s).{0,120}(?:תוצאה|סכום))/i.test(text.trim());
}

/** Only a structured result from the fixed calculator, with demonstrably unitless input. */
export function verifiedScalar(input: string, math?: MathDeskResult, prov?: Provenance): number | null {
  if (prov?.state !== "calculated" || !math?.ok || typeof math.value !== "number" || !Number.isFinite(math.value)) return null;
  const plain = input.trim().replace(/^(?:calculate|compute|what is|how much is|חשב(?:י)?|כמה זה)\s+/i, "").replace(/[!?؟.]+$/, "");
  if (!/^[\d\s.,()+*/^×÷−-]+$/.test(plain) && !/^\d+(?:\.\d+)?\s*%\s*(?:of|מתוך|של)\s*\d+(?:\.\d+)?$/i.test(plain)) return null;
  return math.value;
}

export function calculateWithPrior(prior: number | null, text: string): MathDeskResult | null {
  const op = parseResultOperation(text);
  if (!op || prior === null || !Number.isFinite(prior)) return null;
  // Do not silently round a source the parser cannot represent (e.g. scientific notation).
  const exact = String(prior);
  if (!/^-?\d+(?:\.\d+)?$/.test(exact)) return null;
  if (op.operator === "pct+") return runMathDesk(`(${exact}) + (${exact}) * (${op.operand} / 100)`);
  if (op.operator === "pct-") return runMathDesk(`(${exact}) - (${exact}) * (${op.operand} / 100)`);
  return runMathDesk(`(${exact}) ${op.operator} (${op.operand})`);
}
