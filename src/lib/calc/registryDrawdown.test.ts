import { describe, expect, it } from 'vitest';
import { RISK_CALCULATIONS } from './registry';

const calculate = RISK_CALCULATIONS.closeRangeDrawdownPct.calculate;

describe('observed close-range drawdown', () => {
  it('finds the worst later loss, not the full-period return or a low before the high', () => {
    expect(calculate([60, 100, 75, 120, 90, 140, 135])).toEqual({ pct: 25, peakIndex: 1, troughIndex: 2 });
    expect(calculate([80, 100, 120, 72, 105])).toEqual({ pct: 40, peakIndex: 2, troughIndex: 3 });
  });
  it('uses the first equal loss and only peaks inside the selected data', () => {
    expect(calculate([200, 100, 150, 75])).toEqual({ pct: 62.5, peakIndex: 0, troughIndex: 3 });
    expect(calculate([200, 100, 150, 75].slice(1))).toEqual({ pct: 50, peakIndex: 1, troughIndex: 2 });
    expect(calculate([100, 100, 80, 80])).toEqual({ pct: 20, peakIndex: 0, troughIndex: 2 });
  });
  it('distinguishes real zero or small loss from missing data', () => {
    expect(calculate([100, 100, 101])).toEqual({ pct: 0, peakIndex: null, troughIndex: null });
    expect(calculate([100, 99.999])?.pct).toBeCloseTo(.001);
    for (const bad of [[], [100], [100, 0, 150], [NaN, 100], [100, Infinity], [-1, 3]]) expect(calculate(bad)).toBeNull();
  });
});
