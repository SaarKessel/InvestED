import { describe, expect, it } from "vitest";
import { formatLedgerCents, runBotSimulation } from "./botSimulation";

// Hand-computable fixture for mechanics only, not a historical or alpha result.
// At day 15 the 14 closes have all fallen by 1. Day 16 gaps down at the
// open, then closes at 140; its +54 change pushes Wilder RSI above 70.
const candles = [
  ...Array.from({ length: 15 }, (_, i) => ({ open: 100 - i, close: 100 - i })),
  { open: 70, close: 140 },
  { open: 90, close: 118 },
  { open: 116, close: 90 },
].map((bar, i) => ({ ...bar, date: `2026-01-${String(i + 1).padStart(2, "0")}` }));
const run = (series: typeof candles) => runBotSimulation({ kind: "synthetic-demo", candles: series });

// Independent worked calculation. Do not use simulator assumptions/helpers
// in expectations: a future change to them must not move this test's target.
const shares = 2500 / (70 * 1.0015 * 1.001);
const buyCost = 2500 - 70 * shares;
const firstMark = 7500 + 140 * shares;
const finalCash = 7500 + 90 * 0.9985 * 0.999 * shares;
const totalCost = buyCost + 90 * shares - (finalCash - 7500);
const pct = (value: number) => (value / 10_000 - 1) * 100;

describe("personal bot fixed strategy, independently reconciled", () => {
  it("does not buy at the signal close and marks an unclosed next-open purchase without a sale fee", () => {
    const beforeFill = run(candles.slice(0, 15));
    expect(beforeFill).toMatchObject({ openAtEnd: false, completedTrades: 0, costs: 0, netReturnPct: 0 });
    const held = run(candles.slice(0, 16));
    expect(held).toMatchObject({ openAtEnd: true, completedTrades: 0, fillBasis: "next_open" });
    expect(held.costs).toBeCloseTo(buyCost, 2);
    expect(held.equityPathPct[14]).toBe(0);
    expect(held.equityPathPct[15]).toBeCloseTo(pct(firstMark), 8);
  });

  it("reconciles both fills, cash, fees, slippage and drawdown after the exit gap", () => {
    const result = run(candles);
    expect(result).toMatchObject({ openAtEnd: false, completedTrades: 1, fillBasis: "next_open", droppedBars: 0 });
    expect(result.equityPathPct[16]).toBeCloseTo(pct(finalCash), 8);
    expect(result.equityPathPct[17]).toBeCloseTo(pct(finalCash), 8);
    expect(Math.abs(result.netReturnPct! - pct(finalCash))).toBeLessThan(0.0051);
    expect(result.costs).toBeCloseTo(totalCost, 2);
    expect(result.maxDrawdownPct).toBeCloseTo((finalCash / firstMark - 1) * 100, 2);
  });

  it("captures the actual virtual cash, holding value and events at each step", () => {
    const result = run(candles);
    expect(result.replay[14]).toEqual({ cash: 10_000, positionValue: 0, opened: 0, closed: 0 });
    expect(result.replay[15]).toMatchObject({ cash: 7500, opened: 1, closed: 0 });
    expect(result.replay[15].positionValue).toBeCloseTo(140 * shares, 8);
    expect(result.replay[16]).toMatchObject({ positionValue: 0, opened: 0, closed: 1 });
    expect(result.replay[16].cash).toBeCloseTo(finalCash, 8);
    for (const [i, frame] of result.replay.entries()) expect(pct(frame.cash + frame.positionValue)).toBeCloseTo(result.equityPathPct[i], 8);
  });

  it("keeps displayed cash and holdings reconciled to the independently rounded balance", () => {
    const shown = formatLedgerCents({ cash: 4677.646, positionValue: 4562.225 });
    expect(shown).toEqual({ total: 923987, availableCash: 467765, holdings: 456222 });
    expect(shown.availableCash + shown.holdings).toBe(shown.total);
  });

  it("does not change prior equity when all prices from a later bar are changed", () => {
    const result = run(candles);
    const shifted = candles.map((bar, i) => i < 16 ? bar : { ...bar, open: 210, close: 200 });
    const alternative = run(shifted);
    expect(alternative.equityPathPct.slice(0, 16)).toEqual(result.equityPathPct.slice(0, 16));
    expect(alternative.equityPathPct[16]).not.toBe(result.equityPathPct[16]);
  });
});
