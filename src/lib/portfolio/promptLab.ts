export const ASSETS = ["stocks", "bonds", "cash", "other"] as const;
export type Bucket = typeof ASSETS[number];
export type Currency = "ILS" | "USD" | "EUR" | "GBP";
export interface PortfolioDraft { amount: number; currency: Currency; weights: Record<Bucket, number> }
export type LabIssue = "too_long" | "advice" | "amount" | "currency" | "weights" | "weight_total" | "unsupported";
export type ParseResult = { ok: true; draft: PortfolioDraft } | { ok: false; issue: LabIssue };
const BUCKET: Record<Bucket, string> = {
  stocks: "(?:stocks?|equities|מניות)", bonds: "(?:bonds?|fixed income|אג[\"״']?ח)",
  cash: "(?:cash|מזומן)", other: "(?:other|אחר)",
};
const NUMBER = "(?:[0-9]{1,3}(?:,[0-9]{3})+(?:\\.[0-9]{1,2})?|[0-9]+(?:\\.[0-9]{1,2})?)";
const CCY = "(?:ILS|USD|EUR|GBP|₪|\\$|€|£|ש[\"״']?ח|שקל(?:ים)?|דולר(?:ים)?|אירו|יורו)";
const ADVICE = /\b(?:should I|what should|which stocks? (?:should|to)|recommend|pick stocks|best (?:portfolio|investment)|buy .* (?:today|now)|guarantee|leverage|short sell)\b|מה (?:לקנות|למכור|כדאי)|איזה מניות|באילו מניות|תמליצ|מומלץ|מובטח|מינוף|שורט/i;
const NEGATED = /\b(?:no|not|without|exclude|except)\b|(?:^|\s)(?:בלי|ללא|לא|מלבד|להוציא)(?=\s|$)/i;
const num = (value: string) => Number(value.replace(/,/g, ""));
const trustedCurrency = (value: string): Currency => {
  const s = value.toUpperCase();
  if (/^ILS$|₪|ש/.test(s)) return "ILS";
  if (/^USD$|\$|דולר/.test(s)) return "USD";
  if (/^EUR$|€|אירו|יורו/.test(s)) return "EUR";
  return "GBP";
};
const units = (value: number) => Math.round(value * 100);

export function parsePortfolioPrompt(raw: string): ParseResult {
  if (raw.length > 500) return { ok: false, issue: "too_long" };
  const text = raw.trim().replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/(?<![א-ת])ו־(?=\d)/g, "ו ");
  if (ADVICE.test(text)) return { ok: false, issue: "advice" };
  if (NEGATED.test(text) || /[-−+][ \t]*\d/.test(text)) return { ok: false, issue: "unsupported" };
  const weights: Record<Bucket, number> = { stocks: 0, bonds: 0, cash: 0, other: 0 };
  const allocationPattern = `(?<![\\d.,])(${NUMBER})\\s*%\\s*(?:(?:in|of)\\s+|ב-?\\s*)?(${Object.values(BUCKET).join("|")})(?![\\p{L}])`;
  const percentages = [...text.matchAll(new RegExp(allocationPattern, "giu"))];
  if (!percentages.length || percentages.length !== (text.match(/%/g) ?? []).length) return { ok: false, issue: "weights" };
  const seen = new Set<Bucket>();
  for (const [, value, label] of percentages) {
    const bucket = ASSETS.find((key) => new RegExp(`^${BUCKET[key]}$`, "iu").test(label))!;
    const pct = num(value);
    if (seen.has(bucket) || !Number.isFinite(pct) || pct > 100) return { ok: false, issue: "weights" };
    seen.add(bucket); weights[bucket] = pct;
  }
  if (ASSETS.reduce((sum, key) => sum + units(weights[key]), 0) !== 10000) return { ok: false, issue: "weight_total" };
  const remainder = text.replace(new RegExp(allocationPattern, "giu"), " ");
  const amounts = [...remainder.matchAll(new RegExp(`(?<![\\p{L}\\d.,])(?:(${CCY})\\s*(${NUMBER})|(${NUMBER})\\s*(${CCY}))(?![\\p{L}\\d]|[.,]\\d)`, "giu"))];
  if (!amounts.length) return { ok: false, issue: /\d/.test(remainder) ? "currency" : "amount" };
  if (amounts.length !== 1) return { ok: false, issue: "currency" };
  const [full, firstCurrency, firstAmount, secondAmount, secondCurrency] = amounts[0];
  const leftover = remainder.slice(0, amounts[0].index) + remainder.slice(amounts[0].index! + full.length);
  // Never silently ignore a security symbol, a second number, or a separate request.
  const clean = leftover.replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLowerCase();
  const allowed = new Set("simulate hypothetical example educational portfolio with budget starting initial amount and allocation allocate mix build a an the of for at please use starting capital model test דמה דמיוני דוגמה לימודית לימודי תיק השקעות עם סכום התחלתי ו חלוקה הקצאה בנה בני בבקשה בדוק בדקי תקציב של הרץ הריצי תרחיש".split(" "));
  if (clean.split(/\s+/).some((word) => word && !allowed.has(word))) return { ok: false, issue: "unsupported" };
  const amount = num(firstAmount ?? secondAmount);
  if (amount <= 0 || amount > 1e8 || !Number.isFinite(amount)) return { ok: false, issue: "amount" };
  return { ok: true, draft: { amount, currency: trustedCurrency(firstCurrency ?? secondCurrency), weights } };
}

export const STRESS = {
  equity: { stocks: -30, bonds: -5, cash: 0, other: -15 },
  rates: { stocks: -10, bonds: -15, cash: 0, other: -10 },
} as const;

export function analyzePortfolio(draft: PortfolioDraft) {
  const amountMinor = units(draft.amount);
  const shares = ASSETS.map((key) => {
    const numerator = amountMinor * units(draft.weights[key]);
    return { key, pct: draft.weights[key], minor: Math.floor(numerator / 10000), remainder: numerator % 10000 };
  });
  const centsLeft = amountMinor - shares.reduce((sum, x) => sum + x.minor, 0);
  [...shares].sort((a, b) => b.remainder - a.remainder).slice(0, centsLeft).forEach((x) => { x.minor++; });
  const positions = shares.filter((x) => x.pct > 0).map(({ key, pct, minor }) => ({ key, pct, amount: minor / 100 }));
  const largest = positions.reduce((a, b) => a.pct >= b.pct ? a : b);
  const scenarios = (Object.keys(STRESS) as (keyof typeof STRESS)[]).map((key) => {
    const pct = ASSETS.reduce((sum, bucket) => sum + units(draft.weights[bucket]) * STRESS[key][bucket], 0) / 10000;
    const change = Math.round(amountMinor * pct / 100) / 100;
    return { key, pct, change, ending: (amountMinor + units(change)) / 100 };
  });
  return { positions, largest, scenarios };
}
