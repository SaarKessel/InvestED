import type { CandleDatum } from "../../types/index";
import type { VirtualLedgerFrame } from "./backtest";
import { buildReportCard } from "./reportCard";
import { DEFAULT_STRATEGY, MACD_CROSS_STRATEGY, type RuleStrategy } from "./rules";

const BUILT_IN = { rsi: DEFAULT_STRATEGY, macd: MACD_CROSS_STRATEGY } as const;
export type BotStrategy = keyof typeof BUILT_IN;
export const BOT_RISK_SIZES = Object.freeze({ small: 10, medium: 25, large: 50 } as const);
export type BotRisk = keyof typeof BOT_RISK_SIZES;

/** Local simulation boundary. Data adapters normalize candles
 * before this call. No API, fetching, persistence, prompt or execution here. */
export type BotSimulationInputV1 = Readonly<{
  kind: "synthetic-demo" | "imported-history";
  strategy?: BotStrategy;
  risk?: BotRisk;
  candles: ReadonlyArray<Readonly<Pick<CandleDatum, "date" | "close" | "open" | "ohlcAvailable">>>;
}>;

export interface BotSimulationResultV1 {
  readonly version: "bot-simulation/v1";
  readonly source: BotSimulationInputV1["kind"];
  readonly netReturnPct: number | null;
  readonly maxDrawdownPct: number | null;
  readonly priceReturnBeforeCostsPct: number | null;
  readonly openAtEnd: boolean;
  readonly openPositions: number;
  readonly completedTrades: number;
  readonly costs: number;
  readonly fillBasis: "next_open" | "next_close";
  readonly equityPathPct: readonly number[];
  readonly replay: readonly VirtualLedgerFrame[];
  readonly bars: number;
  readonly droppedBars: number;
}

// Fixed, illustrative inputs. They are not broker quotes or measured prices.
export const BOT_DEMO_ASSUMPTIONS = Object.freeze({ startingCash: 10_000, positionPct: 25, commissionPct: 0.1, slippagePct: 0.15 });

export function runBotSimulation(input: BotSimulationInputV1): BotSimulationResultV1 {
  return simulatePaperRules(input, BUILT_IN[input.strategy ?? "rsi"]);
}

/** Controlled rules are validated by the existing simulator; no free text enters this boundary. */
export function simulatePaperRules(input: BotSimulationInputV1, rules: RuleStrategy): BotSimulationResultV1 {
  const card = buildReportCard(input.candles, rules, { ...BOT_DEMO_ASSUMPTIONS, positionPct: BOT_RISK_SIZES[input.risk ?? "medium"], captureLedger: true });
  const strategy = card.strategy.status === "computed" ? card.strategy.value : null;
  const drawdown = strategy?.maxDrawdown;
  return {
    version: "bot-simulation/v1",
    source: input.kind,
    netReturnPct: strategy?.totalReturnPct ?? null,
    maxDrawdownPct: drawdown?.status === "computed" ? drawdown.value.maxDrawdownPct : null,
    priceReturnBeforeCostsPct: card.buyAndHold.status === "computed" ? card.buyAndHold.value.totalReturnPct : null,
    openAtEnd: card.sim.openPosition !== null,
    openPositions: card.sim.openPosition ? 1 : 0,
    completedTrades: card.trades.count,
    costs: card.sim.totalCosts,
    fillBasis: card.sim.fillBasis,
    equityPathPct: card.sim.equity.map(({ close }) => (close / BOT_DEMO_ASSUMPTIONS.startingCash - 1) * 100),
    replay: card.sim.ledger ?? [],
    bars: card.sim.equity.length,
    droppedBars: card.sim.droppedPoints,
  };
}

/** Presentation-only cent rounding. Put the fractional-cent residual in
 * holdings so component display and the displayed total reconcile. */
export function formatLedgerCents({ cash, positionValue }: Pick<VirtualLedgerFrame, "cash" | "positionValue">) {
  const total = Math.round((cash + positionValue) * 100);
  const availableCash = Math.round(cash * 100);
  return { total, availableCash, holdings: total - availableCash };
}
