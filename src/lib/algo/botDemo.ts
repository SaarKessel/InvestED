import { simulate } from "./backtest";
import { DEFAULT_STRATEGY } from "./rules";

const entry = DEFAULT_STRATEGY.entry[0];
const exit = DEFAULT_STRATEGY.exit[0];
if (entry.kind !== "rsi_below" || exit.kind !== "rsi_above" || entry.period !== exit.period || DEFAULT_STRATEGY.entry.length !== 1 || DEFAULT_STRATEGY.exit.length !== 1) {
  throw new Error("The local bot demo expects the existing single RSI threshold pair");
}
export const DEMO_RULES = { period: entry.period, entry: entry.level, exit: exit.level } as const;

export function runFixedDemo() {
  const synthetic = Array.from({ length: 100 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    close: Number((100 + 12 * Math.sin(i / 5) + 0.06 * i).toFixed(2)),
    open: Number((100 + 12 * Math.sin((i - 0.3) / 5) + 0.06 * i).toFixed(2)),
  }));
  return simulate(synthetic, DEFAULT_STRATEGY);
}
