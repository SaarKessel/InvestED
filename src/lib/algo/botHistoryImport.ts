/** Strict single-instrument, USD, close-only CSV. No parser interprets an external formula or metadata. */
export const BOT_HISTORY_MAX_BYTES = 24_576;
const minimumBars = 40, maximumBars = 252;
export type ImportedBotHistory = Readonly<{ candles: readonly Readonly<{ date: string; close: number; open: number; ohlcAvailable: false }>[] }>;
export type BotHistoryImport = { status: "ready"; history: ImportedBotHistory } | { status: "size" | "format" | "length" | "date" | "price" };

/** The selected data are user-provided, not provider-licensed, authenticated, or a quote. */
export function parseBotHistoryCsv(csv: string, todayUtc: string): BotHistoryImport {
  if (csv.length > BOT_HISTORY_MAX_BYTES) return { status: "size" };
  const lines = csv.replace(/^\uFEFF/u, "").trimEnd().split(/\r?\n/u);
  if (lines[0] !== "date,close" || !/^\d{4}-\d{2}-\d{2}$/u.test(todayUtc)) return { status: "format" };
  if (lines.length - 1 < minimumBars || lines.length - 1 > maximumBars) return { status: "length" };
  const candles: Array<ImportedBotHistory["candles"][number]> = [];
  let prev = "";
  for (const line of lines.slice(1)) {
    const fields = line.split(",");
    if (fields.length !== 2) return { status: "format" };
    const [date, value] = fields;
    if (!/^\d{4}-\d{2}-\d{2}$/u.test(date) || date < "1900-01-01" || date >= todayUtc || date <= prev) return { status: "date" };
    const instant = new Date(`${date}T00:00:00Z`);
    if (!Number.isFinite(instant.getTime()) || instant.toISOString().slice(0, 10) !== date) return { status: "date" };
    if (!/^\d{1,8}(?:\.\d{1,6})?$/u.test(value)) return { status: "price" };
    const close = Number(value);
    if (!Number.isFinite(close) || close < 0.0001) return { status: "price" };
    candles.push(Object.freeze({ date, close, open: Number.NaN, ohlcAvailable: false }));
    prev = date;
  }
  return { status: "ready", history: Object.freeze({ candles: Object.freeze(candles) }) };
}
