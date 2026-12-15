// Calculation definitions for the existing SEC filing margins only.
// The calling desk still decides which facts, filing and fiscal period qualify.
// Calculation functions receive already selected, same-period values in USD.
export type FilingMarginId = "operatingMargin" | "netMargin";

type FilingMarginDefinition = {
  numerator: "operatingIncome" | "netIncome";
  denominator: "revenue";
  inputUnit: "USD";
  outputUnit: "%";
  period: "same-company-and-fiscal-period";
  spans: readonly ["fy", "q"];
  decimalPlaces: 1;
  calculate: (income: number, revenue: number) => number | null;
};

function marginPct(income: number, revenue: number): number | null {
  if (revenue === 0) return null;
  // Preserve the existing evaluation order and one-decimal rounding.
  return Math.round((income / revenue) * 1000) / 10;
}

const MARGIN = {
  denominator: "revenue",
  inputUnit: "USD",
  outputUnit: "%",
  period: "same-company-and-fiscal-period",
  spans: ["fy", "q"],
  decimalPlaces: 1,
  calculate: marginPct,
} as const;

/** Income divided by revenue, multiplied by 100. No annualizing or filling gaps. */
export const FILING_CALCULATIONS = {
  operatingMargin: { ...MARGIN, numerator: "operatingIncome" },
  netMargin: { ...MARGIN, numerator: "netIncome" },
} as const satisfies Record<FilingMarginId, FilingMarginDefinition>;
