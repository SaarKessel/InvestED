import { describe, expect, it } from "vitest";
import { rollingVolatility } from "../algo/reportCard";
import { calculateVolatility } from "../market/indicators";
import { RISK_CALCULATIONS } from "./registry";

const candles = (closes: number[]) => closes.map((close, i) => ({
  close, date: `2026-01-${String(i + 1).padStart(2, "0")}`, price: 100,
  high: close, low: close, open: close, volume: 1,
}));

function legacyHistory(closes: number[]) {
  const values = candles(closes).map((point) => point.close || point.price).filter(Number.isFinite);
  if (values.length < 2) return 0;
  const returns = values.slice(1).map((value, index) => values[index] > 0 ? (value - values[index]) / values[index] : 0);
  const mean = returns.reduce((sum, value) => sum + value, 0) / returns.length;
  const variance = returns.reduce((sum, value) => sum + (value - mean) ** 2, 0) / returns.length;
  return Number((Math.sqrt(variance) * 100).toFixed(2));
}

describe("registered volatility definitions", () => {
  it("preserves the distinct metric contracts and expected values", () => {
    expect(RISK_CALCULATIONS.historyVolatilityPct).toMatchObject({ dispersion: "population-stdev", annualized: false });
    expect(RISK_CALCULATIONS.rollingAnnualizedVolatilityPct).toMatchObject({ dispersion: "sample-stdev", annualized: "sqrt(periods-per-year)" });
    expect(calculateVolatility(candles([100, 110, 99, 108.9]))).toBe(9.43);
    expect(rollingVolatility(candles([100, 110, 99, 108.9]), 2)).toEqual({
      status: "computed", value: { windowBars: 2, points: [
        { date: "2026-01-03", volPct: 224.5 }, { date: "2026-01-04", volPct: 224.5 },
      ] },
    });
  });

  it.each([[], [100], [0, -10, 110, Infinity, 99], [100, 110, 99], [100, 100, 100]])(
    "preserves the market path result for %j", (...closes: number[]) => {
      expect(calculateVolatility(candles(closes))).toBe(legacyHistory(closes));
    },
  );

  it("retains spacing and minimum data refusals and the caller's cleaning", () => {
    const points = candles([100, 110, 99]);
    expect(rollingVolatility(points, 3)).toEqual({ status: "unavailable", reason: "Need at least 3 return observations (have 2)" });
    expect(rollingVolatility([{ date: "2026-01-01", close: 100 }, { date: "2026-03-01", close: 110 }], 2)).toEqual({
      status: "unavailable", reason: "Observation spacing is irregular",
    });
    expect(rollingVolatility([points[2], points[0], { ...points[1], close: -1 }, points[1]], 2)).toEqual(rollingVolatility(points, 2));
  });
});
