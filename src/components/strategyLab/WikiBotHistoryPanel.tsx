import { useId, useState } from "react";
import { History, Play } from "lucide-react";
import { useLanguage } from "@/context/languageContext";
import { runImportedBotHistory, type BotSplit, type BotStrategyChoice } from "@/lib/algo/botAllocation";
import { getArchiveHistory, ARCHIVE_SYMBOLS, ARCHIVE_PROVENANCE, type ArchiveSymbol } from "@/lib/algo/botWikiHistory";
import type { BotRisk, BotSimulationResultV1 } from "@/lib/algo/botSimulation";
import { BotPortfolioReplay } from "./BotPortfolioReplay";

type Props = { strategy: BotStrategyChoice; split: BotSplit; risk: BotRisk; name: string };
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 4 });

export function WikiBotHistoryPanel({strategy, split, risk, name}: Props) {
  const { language } = useLanguage();
  const he = language === "he";
  const label = (en: string, hebrew: string) => he ? hebrew : en;
  const id = useId();
  const [symbol, setSymbol] = useState<ArchiveSymbol>("MSFT");
  const [last, setLast] = useState<{ key: string; result: BotSimulationResultV1 } | null>(null);
  const data = getArchiveHistory(symbol);
  const key = `${symbol}:${strategy}:${strategy === "mix" ? split : "single"}:${risk}`;
  const result = last?.key === key ? last.result : null;
  const final = data?.candles.at(-1);
  return <section data-wiki-history className="mt-4 min-w-0 rounded-2xl border border-primary/30 bg-primary/5 p-3 sm:p-4" aria-labelledby={`${id}-title`}>
    <h3 className="flex items-center gap-2 text-sm font-bold text-foreground" id={`${id}-title`}><History size={17} aria-hidden="true" />{label("Replay real market history", "הרצה על נתוני שוק אמיתיים מהעבר")}</h3>
    <p className="mt-1 text-xs font-bold text-primary">{label("Fixed archive: two stocks. No live prices.", "ארכיון קבוע: שתי מניות. אין מחירים חיים.")}</p>
    <p className="mt-1 text-xs leading-5 text-muted-foreground">{label("Archived daily closes in US dollars. Orders are simulated using the next recorded close. Dividends are not included in returns.", "מחירי סגירה יומיים מהארכיון, בדולרים. עסקאות מדומות משתמשות במחיר הסגירה המתועד הבא. התשואה אינה כוללת דיבידנדים.")}</p>
    <div className="my-3 flex flex-wrap items-center gap-2">
      <label className="text-xs font-semibold" htmlFor={`${id}-symbol`}>{label("Replay stock", "מניה להרצה")}</label>
      <select data-wiki-symbol className="min-h-11 rounded-lg border border-border bg-background px-2 text-sm font-semibold" id={`${id}-symbol`} value={symbol} dir="ltr" onChange={e => {const selected = ARCHIVE_SYMBOLS.find(s => s === e.target.value); if (selected) {setSymbol(selected); setLast(null);} }}>
        {ARCHIVE_SYMBOLS.map(s => <option key={s} value={s}>{s}</option>)}
      </select>
      <button data-wiki-run type="button" disabled={!data} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50" onClick={() => { if (data) setLast({key,result:runImportedBotHistory(data,strategy,split,risk)}); }}><Play size={14} aria-hidden="true" />{label("Run historical replay", "הרצת סימולציה היסטורית")}</button>
    </div>
    {data && final ? <dl className="grid gap-1 text-xs text-muted-foreground" data-wiki-window>
      <div><dt className="inline">{label("Replay dates", "טווח ההרצה")}: </dt><dd className="inline"><bdi dir="ltr" className="inline-block">{data.candles[0].date} → {final.date}</bdi></dd></div>
      <div><dt className="inline">{label("Recorded sessions", "ימי מסחר מתועדים")}: </dt><dd className="inline"><bdi dir="ltr">{data.candles.length}</bdi></dd></div>
      <div><dt className="inline">{label("Last price in this archive", "מחיר אחרון בארכיון")}: </dt><dd className="inline" data-wiki-last-price><bdi dir="ltr">{usd.format(final.close)}</bdi></dd></div>
    </dl> : <p role="status" className="text-xs">{label("Historical data unavailable.", "הנתונים ההיסטוריים אינם זמינים.")}</p>}
    <p className="mt-2 text-xs leading-5 text-muted-foreground"><a className="font-semibold underline" href={ARCHIVE_PROVENANCE[symbol].source} target="_blank" rel="noreferrer">{label("Nasdaq Data Link / Quandl WIKI archive", "ארכיון Nasdaq Data Link / Quandl WIKI")}</a> · {label("Public-domain data", "נתונים בנחלת הכלל")}</p>
    {last && !result && <p role="status" className="text-xs">{label("Settings changed. Run the replay again to apply them.", "ההגדרות השתנו. הריצו שוב כדי להחיל אותן.")}</p>}
    {result && data && result.replay.length === data.candles.length && <div data-wiki-result><BotPortfolioReplay key={key} frames={result.replay} name={`${name} · ${symbol}`} desk importedDates={data.candles.map(r => r.date)} historicalMarket /></div>}
  </section>;
}
