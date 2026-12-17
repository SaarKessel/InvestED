import { describe, expect, it, vi } from "vitest";
import { createBotAllocationRunner, resolveBotWeights, runBotAllocation, type BotSplit, type BotStrategyChoice } from "./botAllocation";
import { BOT_SCENARIOS, runBotScenario } from "./botScenarios";

const cases: [BotStrategyChoice, BotSplit, number[]][] = [
  ["rsi", "even", [100]], ["macd", "rsi_more", [100]],
  ["mix", "even", [50, 50]], ["mix", "rsi_more", [70, 30]], ["mix", "macd_more", [30, 70]],
];

describe("predefined bot allocations", () => {
  it.each(cases)("maps %s and %s to visible percentages", (choice, split, desired) => {
    const weights = resolveBotWeights(choice, split);
    expect(weights.map(w => w.weightPct)).toEqual(desired);
    expect(weights.reduce((sum, w) => sum + w.weightPct, 0)).toBe(100);
    expect(weights.map(w => w.id)).toEqual(choice === "mix" ? ["rsi", "macd"] : [choice]);
  });

  it.each(BOT_SCENARIOS)("combines equity and costs before calculating mixed %s risk", (id) => {
    const row = runBotAllocation("mix", "rsi_more").find(x => x.id === id)!;
    const rsi = runBotScenario(id, "rsi"), macd = runBotScenario(id, "macd");
    expect(row.equityPathPct).toHaveLength(100);
    const expected = row.equityPathPct.map((_, i) => 0.7 * rsi.equityPathPct[i] + 0.3 * macd.equityPathPct[i]);
    for (let i = 0; i < 100; i++) expect(row.equityPathPct[i]).toBeCloseTo(expected[i], 10);
    const drawdown = Math.min(...expected.map((x, i) => ((100 + x) / (100 + Math.max(0, ...expected.slice(0, i + 1))) - 1) * 100));
    expect(row.maxDrawdownPct).toBeCloseTo(drawdown, 2);
    expect(row.netReturnPct).toBeCloseTo(expected.at(-1)!, 2);
    expect(row.completedTrades).toBe(rsi.completedTrades + macd.completedTrades);
    expect(row.openPositions).toBe(rsi.openPositions + macd.openPositions);
    expect(row.replay.reduce((n, frame) => n + frame.closed, 0)).toBe(row.completedTrades);
    for (const [i, frame] of row.replay.entries()) {
      expect((frame.cash + frame.positionValue) / 100 - 100).toBeCloseTo(row.equityPathPct[i], 8);
      expect(frame.opened).toBe(rsi.replay[i].opened + macd.replay[i].opened);
    }
    expect(row.costs).toBeCloseTo(0.7 * rsi.costs + 0.3 * macd.costs, 2);
  });

  it("keeps standalone runs exact and different weights meaningful", () => {
    for (const choice of ["rsi", "macd"] as const) {
      expect(runBotAllocation(choice, "even")).toEqual(BOT_SCENARIOS.map(id => ({ id, ...runBotScenario(id, choice) })));
    }
    expect(runBotAllocation("mix", "rsi_more").map(x => x.netReturnPct)).not.toEqual(runBotAllocation("mix", "macd_more").map(x => x.netReturnPct));
  });

  it("changes funded trade size without changing strategy weights or trading rules", () => {
    const stress = (size: "small" | "medium" | "large") => runBotAllocation("mix", "even", size).find(x => x.id === "stress")!;
    const small = stress("small"), medium = stress("medium"), large = stress("large");
    expect(small.completedTrades).toBe(large.completedTrades);
    expect(large.openPositions).toBe(small.openPositions);
    expect(Math.abs(large.maxDrawdownPct!)).toBeGreaterThan(Math.abs(medium.maxDrawdownPct!));
    expect(Math.abs(medium.maxDrawdownPct!)).toBeGreaterThan(Math.abs(small.maxDrawdownPct!));
    expect(large.costs).toBeGreaterThan(small.costs);
    expect(resolveBotWeights("mix", "even").map(x=>x.weightPct)).toEqual([50, 50]);
  });

  it("runs each scenario and strategy once even when the split changes", () => {
    const evaluate = vi.fn(runBotScenario);
    const run = createBotAllocationRunner(evaluate);
    run("rsi", "even");
    expect(evaluate).toHaveBeenCalledTimes(3);
    run("mix", "even"); run("mix", "macd_more"); run("mix", "rsi_more"); run("macd", "even");
    expect(evaluate).toHaveBeenCalledTimes(6);
    run("mix", "even", "small"); run("mix", "rsi_more", "small");
    expect(evaluate).toHaveBeenCalledTimes(12);
  });
});
