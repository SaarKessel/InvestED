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

// Volatility calculations: one shared arithmetic core, with each caller's
// existing semantics recorded explicitly. The two current paths disagree by
// design (population vs sample dispersion, unannualized vs annualized, whole
// series vs rolling window), so both keep their own definition here instead
// of collapsing into one formula. No caller output changes.
export type RiskCalculationId = "historyVolatilityPct" | "rollingAnnualizedVolatilityPct" | "closeRangeDrawdownPct";

function guardedSimpleReturns(values: readonly number[]): number[] {
  return values.slice(1).map((value, index) => {
    const prior = values[index];
    return prior > 0 ? (value - prior) / prior : 0;
  });
}

/** "population" divides by n (indicators path); "sample" divides by n-1 (report-card path). */
function stdev(values: readonly number[], kind: "population" | "sample"): number {
  const m = values.reduce((sum, v) => sum + v, 0) / values.length;
  const divisor = kind === "population" ? values.length : values.length - 1;
  return Math.sqrt(values.reduce((sum, v) => sum + (v - m) ** 2, 0) / divisor);
}

type HistoryVolatilityDefinition = {
  input: "close-series";
  returns: "simple, zero-guard on non-positive base";
  dispersion: "population-stdev";
  annualized: false;
  outputUnit: "%";
  decimalPlaces: 2;
  insufficientData: 0;
  calculate: (closes: readonly number[]) => number;
};

type RollingVolatilityDefinition = {
  input: "return-window";
  returns: "simple, pre-cleaned positive closes";
  dispersion: "sample-stdev";
  annualized: "sqrt(periods-per-year)";
  outputUnit: "%";
  decimalPlaces: 2;
  calculate: (windowReturns: readonly number[], periodsPerYear: number) => number;
};

type RangeDrawdown = { pct: 0; peakIndex: null; troughIndex: null }
  | { pct: number; peakIndex: number; troughIndex: number };

type RangeDrawdownDefinition = {
  input: "chronological-positive-closes";
  outputUnit: "%";
  calculate: (closes: readonly number[]) => RangeDrawdown | null;
};

function rangeDrawdown(closes: readonly number[]): RangeDrawdown | null {
  if (closes.length < 2) return null;
  let peak = closes[0], peakIndex = 0;
  if (!Number.isFinite(peak) || peak <= 0) return null;
  let result: RangeDrawdown = { pct: 0, peakIndex: null, troughIndex: null };
  for (let i = 1; i < closes.length; i++) {
    const close = closes[i];
    if (!Number.isFinite(close) || close <= 0) return null;
    if (close > peak) {
      peak = close;
      peakIndex = i;
    } else {
      const pct = (peak - close) / peak * 100;
      if (pct > result.pct) result = { pct, peakIndex, troughIndex: i };
    }
  }
  return result;
}

export const RISK_CALCULATIONS = {
  historyVolatilityPct: {
    input: "close-series",
    returns: "simple, zero-guard on non-positive base",
    dispersion: "population-stdev",
    annualized: false,
    outputUnit: "%",
    decimalPlaces: 2,
    insufficientData: 0,
    calculate: (closes: readonly number[]): number => {
      // Preserve the indicators edge semantics: fewer than two closes yields 0, never null.
      if (closes.length < 2) return 0;
      return Number((stdev(guardedSimpleReturns(closes), "population") * 100).toFixed(2));
    },
  },
  rollingAnnualizedVolatilityPct: {
    input: "return-window",
    returns: "simple, pre-cleaned positive closes",
    dispersion: "sample-stdev",
    annualized: "sqrt(periods-per-year)",
    outputUnit: "%",
    decimalPlaces: 2,
    calculate: (windowReturns: readonly number[], periodsPerYear: number): number =>
      Number((stdev(windowReturns, "sample") * Math.sqrt(periodsPerYear) * 100).toFixed(2)),
  },
  closeRangeDrawdownPct: {
    input: "chronological-positive-closes",
    outputUnit: "%",
    calculate: rangeDrawdown,
  },
} as const satisfies Record<RiskCalculationId, HistoryVolatilityDefinition | RollingVolatilityDefinition | RangeDrawdownDefinition>;
