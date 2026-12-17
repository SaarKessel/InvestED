import { describe, expect, it } from "vitest";
import { parseBotHistoryCsv, BOT_HISTORY_MAX_BYTES } from "./botHistoryImport";
import { runImportedBotHistory } from "./botAllocation";

const today = "2025-02-01";
const rows = Array.from({ length: 80 }, (_, index) => `${new Date(Date.UTC(2024, 7, index + 1)).toISOString().slice(0, 10)},${(100 + Math.sin(index / 4) * 16).toFixed(2)}`);
const csv = (x = rows) => `date,close\n${x.join("\n")}\n`;

describe("local-only imported historical Bot replay", () => {
  it("accepts one bounded date/close series, with Unix and spreadsheet line endings", () => {
    const result = parseBotHistoryCsv(`\uFEFF${csv().replaceAll("\n", "\r\n")}`, today);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.history.candles).toHaveLength(80);
    expect(result.history.candles[0]).toEqual({ date: "2024-08-01", close: 100, open: Number.NaN, ohlcAvailable: false });
    expect(Object.isFrozen(result.history.candles)).toBe(true);
  });
  it("rejects extra metadata, headers, blank lines and oversized or undersized files", () => {
    expect(parseBotHistoryCsv(csv().replace("date,close", "date,close,name"), today).status).toBe("format");
    expect(parseBotHistoryCsv(csv([rows[0], "", ...rows.slice(1)]), today).status).toBe("format");
    expect(parseBotHistoryCsv(csv(rows.slice(0, 39)), today).status).toBe("length");
    expect(parseBotHistoryCsv("x".repeat(BOT_HISTORY_MAX_BYTES + 1), today).status).toBe("size");
    expect(parseBotHistoryCsv(csv(Array.from({ length: 253 }, () => rows[0])), today).status).toBe("length");
  });
  it.each(["2024-08-02", "2024-02-30", "2025-02-01", "2025-02-02", "2024-8-1"])("rejects impossible, duplicated, out-of-order, current or future dates: %s", date => {
    expect(parseBotHistoryCsv(csv([...rows.slice(0, 3), `${date},100`, ...rows.slice(4)]), today).status).toBe("date");
  });
  it.each(["=SUM(A1:A9)", "0", "-1", "Infinity", "1e9", "\"18\"", "2025/1", "USD 1.20"])("rejects values without a bounded positive decimal: %s", price => {
    expect(parseBotHistoryCsv(csv([`2024-08-01,${price}`, ...rows.slice(1)]), today).status).toBe("price");
  });
  it("runs the exact submitted bars through independent sleeves at next recorded close, never as a quote", () => {
    const parsed = parseBotHistoryCsv(csv(), today);
    expect(parsed.status).toBe("ready");
    if (parsed.status !== "ready") return;
    const x = parsed.history;
    const r = runImportedBotHistory(x, "rsi", "even", "large");
    const m = runImportedBotHistory(x, "macd", "even", "large");
    const split = runImportedBotHistory(x, "mix", "macd_more", "large");
    expect(split).toMatchObject({ source: "imported-history", fillBasis: "next_close", bars: 80, droppedBars: 0 });
    expect(split.replay).toHaveLength(80);
    expect(split.replay[0]).toMatchObject({ cash: 10_000, positionValue: 0 });
    expect(split.completedTrades).toBe(r.completedTrades + m.completedTrades);
    expect(split.replay.some(f => f.opened || f.closed)).toBe(true);
    expect(split.equityPathPct.at(-1)).toBeCloseTo(r.equityPathPct.at(-1)! * .3 + m.equityPathPct.at(-1)! * .7, 8);
    const last = split.replay.at(-1)!;
    expect(split.netReturnPct).toBeCloseTo((last.cash + last.positionValue) / 100 - 100, 2);
    expect(split.priceReturnBeforeCostsPct).toBeCloseTo((x.candles.at(-1)!.close / x.candles[0].close - 1) * 100, 2);
  });
});
