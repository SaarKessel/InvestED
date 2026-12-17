import { useId, useRef, useState, type ChangeEvent } from "react";
import { FileUp } from "lucide-react";
import { useLanguage } from "@/context/languageContext";
import { runImportedBotHistory, type BotSplit, type BotStrategyChoice } from "@/lib/algo/botAllocation";
import { BOT_HISTORY_MAX_BYTES, parseBotHistoryCsv, type BotHistoryImport } from "@/lib/algo/botHistoryImport";
import type { BotRisk, BotSimulationResultV1 } from "@/lib/algo/botSimulation";
import { BotPortfolioReplay } from "./BotPortfolioReplay";

const copy = {
  en: {
    header: "Replay your own price history", badge: "On this device", pick: "Choose a CSV file", clear: "Clear file", run: "Replay this file",
    scope: "Historical simulation only. The file stays on this device and is not saved. We cannot verify its prices or source.",
    format: "Use one instrument in USD: 40 to 252 daily closes, oldest first; only dates before today (UTC). The header must be",
    reading: "Reading file…", rows: "Daily closes", window: "Date range", fill: "Orders are simulated at the next recorded close with the preset costs. Gaps are not filled in. This is not a live quote.",
    error: { size: "The file is too large (maximum 24 KiB).", format: "Use exactly two columns: date,close.", length: "Include 40 to 252 rows of daily closes.", date: "Dates must be valid, distinct, oldest first and before today (UTC).", price: "Each close must be a positive USD decimal, without symbols or formulas." },
    stale: "The settings changed. Replay the file again to use the new settings.", net: "Net return after modeled costs", drawdown: "Worst drawdown", unavailable: "Unavailable",
  },
  he: {
    header: "הרצה חוזרת על מחירים מהקובץ שלכם", badge: "במכשיר הזה", pick: "בחירת קובץ CSV", clear: "ניקוי הקובץ", run: "הרצה על נתוני הקובץ",
    scope: "סימולציה היסטורית בלבד. הקובץ נשאר במכשיר ולא נשמר. איננו יכולים לאמת את המחירים או את המקור שלו.",
    format: "השתמשו בנכס אחד בדולרים: 40 עד 252 מחירי סגירה יומיים, מהישן לחדש. תאריכים לפני היום לפי UTC בלבד. הכותרת חייבת להיות",
    reading: "קוראת את הקובץ…", rows: "מחירי סגירה יומיים", window: "טווח תאריכים", fill: "העסקאות מדומות לפי מחיר הסגירה הבא שקיים בקובץ, עם העלויות שנקבעו מראש. פערים בנתונים אינם מושלמים. זה אינו ציטוט חי.",
    error: { size: "הקובץ גדול מדי (עד 24 קילובייט).", format: "השתמשו בדיוק בשתי עמודות: date,close.", length: "הוסיפו בין 40 ל־252 שורות של מחירי סגירה יומיים.", date: "התאריכים חייבים להיות תקינים, ללא כפילויות, מהישן לחדש ולפני היום לפי UTC.", price: "כל מחיר סגירה חייב להיות מספר עשרוני חיובי בדולרים, ללא סמלים או נוסחאות." },
    stale: "ההגדרות השתנו. הריצו שוב כדי להשתמש בהגדרות החדשות.", net: "תשואה לאחר עלויות מדומות", drawdown: "ירידה מרבית מהשיא", unavailable: "לא זמין",
  },
} as const;

export function ImportedBotHistoryPanel({ strategy, split, risk, name }: { strategy: BotStrategyChoice; split: BotSplit; risk: BotRisk; name: string }) {
  const { language } = useLanguage();
  const c = copy[language];
  const id = useId();
  const readRevision = useRef(0);
  const [status, setStatus] = useState<BotHistoryImport | { status: "idle" | "reading" }>({ status: "idle" });
  const [last, setLast] = useState<{ key: string; result: BotSimulationResultV1 } | null>(null);
  const key = `${strategy}:${strategy === "mix" ? split : "single"}:${risk}`;
  const current = status.status === "ready" ? status.history : null;
  const result = last?.key === key ? last.result : null;
  const displayPct = (v: number | null) => v === null ? c.unavailable : `${v}%`;
  function clear() { readRevision.current++; setStatus({ status: "idle" }); setLast(null); }
  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const revision = ++readRevision.current;
    setLast(null);
    if (file.size > BOT_HISTORY_MAX_BYTES) { setStatus({ status: "size" }); return; }
    setStatus({ status: "reading" });
    try {
      const csv = await file.text();
      if (revision !== readRevision.current) return;
      setStatus(parseBotHistoryCsv(csv, new Date().toISOString().slice(0, 10)));
    } catch {
      if (revision === readRevision.current) setStatus({ status: "format" });
    }
  }
  return <details data-imported-history className="mt-4 min-w-0 rounded-2xl border border-border bg-card/70 p-3 sm:p-4">
    <summary className="min-h-10 cursor-pointer text-sm font-bold text-foreground"><FileUp className="inline size-4 align-text-bottom" aria-hidden="true" /> {c.header}</summary>
    <p className="mt-1 text-xs font-bold text-primary" data-import-source>{c.badge}</p>
    <p className="mt-1 max-w-prose text-xs leading-5 text-muted-foreground">{c.scope}</p>
    <p id={`${id}-format`} className="mt-2 max-w-prose break-words text-xs leading-5 text-muted-foreground">{c.format} <bdi dir="ltr" className="whitespace-nowrap font-semibold">date,close</bdi>. <bdi dir="ltr" className="whitespace-nowrap">YYYY-MM-DD</bdi> {language === "he" ? "ומחיר סגירה חיובי בדולרים." : "and a positive close price in USD."}</p>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <input className="peer sr-only" id={`${id}-file`} data-bot-history-file type="file" accept=".csv,text/csv" aria-describedby={`${id}-format`} onChange={choose}/>
      <label htmlFor={`${id}-file`} className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-border px-3 py-2 text-xs font-bold text-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-primary">{c.pick}</label>
      {status.status !== "idle" && <button type="button" className="min-h-11 rounded-xl px-3 text-xs font-semibold text-muted-foreground" onClick={clear}>{c.clear}</button>}
      {current && <button type="button" data-run-imported className="min-h-11 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground" onClick={() => setLast({ key, result: runImportedBotHistory(current, strategy, split, risk) })}>{c.run}</button>}
    </div>
    {status.status === "reading" && <p role="status" className="mt-2 text-xs">{c.reading}</p>}
    {status.status in c.error && <p data-import-error role="alert" className="mt-2 text-xs font-semibold text-destructive">{c.error[status.status as keyof typeof c.error]}</p>}
    {current && <div className="mt-2 text-xs leading-5 text-muted-foreground" data-import-period>
      <p>{c.rows}: <bdi dir="ltr">{current.candles.length}</bdi></p>
      <p>{c.window}: <bdi dir="ltr" className="inline-block whitespace-nowrap">{current.candles[0].date} → {current.candles.at(-1)!.date}</bdi></p>
    </div>}
    {last && !result && <p role="status" className="mt-2 text-xs text-muted-foreground">{c.stale}</p>}
    {result && current && result.replay.length === current.candles.length && <div data-import-result className="mt-3 min-w-0">
      <p className="mb-2 max-w-prose text-xs leading-5 text-muted-foreground">{c.fill}</p>
      <dl className="grid grid-cols-2 gap-2 text-xs"><div className="rounded-lg bg-muted/55 p-2"><dt>{c.net}</dt><dd><bdi dir="ltr">{displayPct(result.netReturnPct)}</bdi></dd></div><div className="rounded-lg bg-muted/55 p-2"><dt>{c.drawdown}</dt><dd><bdi dir="ltr">{displayPct(result.maxDrawdownPct)}</bdi></dd></div></dl>
      <BotPortfolioReplay key={`${key}:${readRevision.current}`} frames={result.replay} name={name} desk importedDates={current.candles.map(r => r.date)} />
    </div>}
  </details>;
}
