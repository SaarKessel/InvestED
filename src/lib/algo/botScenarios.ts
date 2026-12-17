import { runBotSimulation, type BotStrategy, type BotRisk } from "./botSimulation";
export { BOT_DEMO_ASSUMPTIONS } from "./botSimulation";

export const BOT_SCENARIOS = ["range", "trend", "stress"] as const;
export type BotScenario = typeof BOT_SCENARIOS[number];

function price(scenario: BotScenario, i: number): number {
  if (scenario === "range") return 100 + 12 * Math.sin(i / 5) + 0.06 * i;
  if (scenario === "trend") return 75 + 0.68 * i + 2 * Math.sin(i / 6);
  // A regime break produces overnight gaps as well as daily moves.
  return 110 + 7 * Math.sin(i / 5) - (i >= 42 ? 26 : 0) - (i >= 42 ? (i - 42) * 0.38 : 0);
}

export function runBotScenario(scenario: BotScenario, strategy: BotStrategy = "rsi", risk: BotRisk = "medium") {
  const history = Array.from({ length: 100 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    close: Number(price(scenario, i).toFixed(2)),
    open: Number(price(scenario, i - 0.3).toFixed(2)),
  }));
  return runBotSimulation({ kind: "synthetic-demo", strategy, risk, candles: history });
}

export function runBotScenarioSet() {
  return BOT_SCENARIOS.map((id) => ({ id, ...runBotScenario(id) }));
}
