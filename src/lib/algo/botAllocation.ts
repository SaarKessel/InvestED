import { BOT_SCENARIOS, runBotScenario } from "./botScenarios";
import { runBotSimulation, type BotRisk, type BotSimulationResultV1, type BotStrategy } from "./botSimulation";
import type { ImportedBotHistory } from "./botHistoryImport";

export type BotStrategyChoice = BotStrategy | "mix";
export type BotSplit = "even" | "rsi_more" | "macd_more";
export type BotWeight = Readonly<{ id: BotStrategy; weightPct: number }>;

/** Explicit UI inputs only. No prompt or free-form strategy rule reaches here. */
export function resolveBotWeights(choice: BotStrategyChoice, split: BotSplit): readonly BotWeight[] {
  if (choice !== "mix") return [{ id: choice, weightPct: 100 }];
  const rsi = split === "rsi_more" ? 70 : split === "macd_more" ? 30 : 50;
  return [{ id: "rsi", weightPct: rsi }, { id: "macd", weightPct: 100 - rsi }];
}

function roundPct(n: number): number { return Number(n.toFixed(2)); }

/** Independent proportional sleeves. No inter-sleeve transfers or rebalancing. */
function combineSleeves(weights: readonly BotWeight[], run: (strategy: BotStrategy) => BotSimulationResultV1): BotSimulationResultV1 {
  const sleeves = weights.map(({ id, weightPct }) => ({ weight: weightPct / 100, run: run(id) }));
  const reference = sleeves[0].run;
  if (sleeves.length === 1) return reference;
  const equityPathPct = reference.equityPathPct.map((_, i) => sleeves.reduce((v, sleeve) => v + sleeve.run.equityPathPct[i] * sleeve.weight, 0));
  let peak = 1, worst = 0;
  for (const value of equityPathPct) {
    const equity = 1 + value / 100;
    peak = Math.max(peak, equity);
    worst = Math.min(worst, (equity / peak - 1) * 100);
  }
  const openPositions = sleeves.reduce((total, sleeve) => total + sleeve.run.openPositions, 0);
  const replay = reference.replay.map((_, i) => sleeves.reduce((total, sleeve) => {
    const frame = sleeve.run.replay[i];
    return { cash: total.cash + sleeve.weight * frame.cash, positionValue: total.positionValue + sleeve.weight * frame.positionValue,
      opened: total.opened + frame.opened, closed: total.closed + frame.closed };
  }, { cash: 0, positionValue: 0, opened: 0, closed: 0 }));
  const result: BotSimulationResultV1 = {
    ...reference,
    equityPathPct,
    replay,
    netReturnPct: reference.netReturnPct === null ? null : roundPct(equityPathPct.at(-1)!),
    maxDrawdownPct: reference.maxDrawdownPct === null ? null : roundPct(worst),
    costs: roundPct(sleeves.reduce((v, sleeve) => v + sleeve.run.costs * sleeve.weight, 0)),
    completedTrades: sleeves.reduce((v, sleeve) => v + sleeve.run.completedTrades, 0),
    openAtEnd: openPositions > 0,
    openPositions,
  };
  return result;
}

export function runBotAllocation(choice: BotStrategyChoice, split: BotSplit, risk: BotRisk = "medium", evaluate = runBotScenario) {
  const weights = resolveBotWeights(choice, split);
  return BOT_SCENARIOS.map(id => ({ id, ...combineSleeves(weights, strategy => evaluate(id, strategy, risk)) }));
}

/** One replay from one browser-local history. No caching, provider or live quote gate. */
export function runImportedBotHistory(history: ImportedBotHistory, choice: BotStrategyChoice, split: BotSplit, risk: BotRisk = "medium") {
  return combineSleeves(resolveBotWeights(choice, split), strategy => runBotSimulation({ kind: "imported-history", candles: history.candles, strategy, risk }));
}

/** Instance-local cache for the bounded deterministic synthetic sleeve paths only.
 * No browser storage, user identity, prompt, provider state or live data.
 */
export function createBotAllocationRunner(evaluate = runBotScenario) {
  const cache = new Map<string, ReturnType<typeof runBotScenario>>();
  return (choice: BotStrategyChoice, split: BotSplit, risk: BotRisk = "medium") => runBotAllocation(choice, split, risk, (id, strategy, risk) => {
    const key = `${id}:${strategy}:${risk}`;
    const stored = cache.get(key);
    if (stored) return stored;
    const fresh = evaluate(id, strategy, risk);
    cache.set(key, fresh);
    return fresh;
  });
}
