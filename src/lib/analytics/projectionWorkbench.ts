import { computeProjection } from "@/lib/calculatorEngine";
import { analyzeFinancialGoal } from "@/lib/goalEngine";

export type ProjectionFields = Record<"initial" | "monthly" | "years" | "rate" | "inflation" | "target", string>;
export const DEFAULT_FIELDS: ProjectionFields = { initial: "10000", monthly: "500", years: "10", rate: "5", inflation: "2.5", target: "" };
export function evaluateProjection(fields: ProjectionFields, currency: string) {
  const parse = (key: keyof ProjectionFields, min: number, max: number) => {
    const text = fields[key].trim();
    if (!/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(text)) return null;
    const n = Number(text);
    return n >= min && n <= max ? n : null;
  };
  const initial = parse("initial", 0, 1e8), monthly = parse("monthly", 0, 1e6), years = parse("years", 1, 60);
  const rate = parse("rate", -30, 30), inflation = parse("inflation", 0, 30);
  const target = fields.target.trim() ? parse("target", 0.01, 1e9) : undefined;
  if (initial === null || monthly === null || years === null || !Number.isInteger(years) || rate === null || inflation === null || target === null) return null;
  const variants = [rate - 2, rate, rate + 2].map((r) => ({ rate: r, projection: computeProjection(initial, monthly, years, r, inflation, currency) }));
  const goal = target === undefined ? null : analyzeFinancialGoal(initial, target, years, rate, monthly);
  return { variants, goal, inflation };
}
