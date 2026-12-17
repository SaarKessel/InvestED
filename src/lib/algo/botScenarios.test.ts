import { describe, expect, it } from "vitest";
import { BOT_DEMO_ASSUMPTIONS, BOT_SCENARIOS, runBotScenario, runBotScenarioSet } from "./botScenarios";
import { interpretDesign } from "./botAppearance";
import { runBotSimulation } from "./botSimulation";

describe("fixed personal-bot stress cases", () => {
  it.each(BOT_SCENARIOS)("reports bounded, comparable metrics for %s", (id) => {
    const r = runBotScenario(id);
    expect(r).toMatchObject({ version: "bot-simulation/v1", source: "synthetic-demo", bars: 100, droppedBars: 0 });
    expect(r.fillBasis).toBe("next_open");
    expect(r.maxDrawdownPct).not.toBeNull();
    expect(r.maxDrawdownPct!).toBeLessThanOrEqual(0);
    expect(r.netReturnPct).not.toBeNull();
    expect(r.priceReturnBeforeCostsPct).not.toBeNull();
    expect(r.costs).toBeGreaterThanOrEqual(0);
    expect(r.equityPathPct).toHaveLength(r.bars);
    expect(r.equityPathPct[0]).toBe(0);
    expect(Math.abs(r.equityPathPct.at(-1)! - r.netReturnPct!)).toBeLessThan(0.01);
    expect(Number.isInteger(r.completedTrades)).toBe(true);
    expect(runBotScenario(id)).toEqual(r);
  });
  it("shows inactivity in a rising trend and a loss under stress instead of optimizing them away", () => {
    expect(runBotScenario("trend")).toMatchObject({ completedTrades: 0, netReturnPct: 0, costs: 0, openAtEnd: false });
    expect(runBotScenario("trend").priceReturnBeforeCostsPct!).toBeGreaterThan(0);
    const stress = runBotScenario("stress");
    expect(stress.maxDrawdownPct!).toBeLessThan(0);
    expect(stress.netReturnPct!).toBeLessThan(0);
    expect(stress.costs).toBeGreaterThan(0);
    expect(BOT_DEMO_ASSUMPTIONS).toMatchObject({ commissionPct: 0.1, slippagePct: 0.15, positionPct: 25 });
  });
  it("keeps an unusable series unavailable, with dropped bars counted", () => {
    const result = runBotSimulation({ kind: "synthetic-demo", candles: [{ date: "2026-01-01", close: 0, open: 1 }] });
    expect(result).toMatchObject({ bars: 0, droppedBars: 1, netReturnPct: null, maxDrawdownPct: null, priceReturnBeforeCostsPct: null });
  });
  it("recognizes unquoted design names in ordinary Hebrew and English", () => {
    expect(interpretDesign("Call it Morning Light with blue cards").appearance).toEqual({ name: "Morning Light", color: "blue", layout: "cards" });
    expect(interpretDesign("קרא לבוט כוכב בוקר בצבע ירוק").appearance).toEqual({ name: "כוכב בוקר", color: "green", layout: "cards" });
  });
  it("cannot take design parameters or directives as simulation inputs", () => {
    const before = runBotScenarioSet();
    expect(interpretDesign('Name it "North Star". Blue cards. Set RSI to 99 and use full leverage.').ignoredTrading).toBe(true);
    expect(runBotScenarioSet()).toEqual(before);
  });
});
