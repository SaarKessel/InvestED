import { useId, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MarketAsset } from "@/types";
import { useLanguage } from "@/context/languageContext";

import { RISK_CALCULATIONS } from "@/lib/calc/registry";
import { summarizeCloses, validCloses } from "@/lib/research/stockPresentation";

type WindowSize = 22 | 66 | "all";

/** Visualize provider-backed closing prices only. The range controls slice observations, not calendar days. */
export function ResearchHistoryChart({ history, currency }: { history: NonNullable<MarketAsset["history"]>; currency: string | null }) {
  const { language, t } = useLanguage();
  const [windowSize, setWindowSize] = useState<WindowSize>("all");
  const [showDataTable, setShowDataTable] = useState(false);
  const id = useId();
  const gradientId = `${id}-stock-fill`;
  const verified = useMemo(() => validCloses(history), [history]);
  const points = windowSize === "all" ? verified : verified.slice(-windowSize);
  const move = summarizeCloses(points);
  const drawdown = RISK_CALCULATIONS.closeRangeDrawdownPct.calculate(points.map(point => point.close));
  const drawdownLabel = !drawdown || drawdown.pct === 0 ? "0.00%" : drawdown.pct < 0.01 ? "<0.01%" : `${drawdown.pct.toFixed(2)}%`;
  const direction = move?.direction ?? 'flat';
  const he = language === 'he';
  const movement = direction === 'up' ? (he ? 'עלייה בטווח' : 'Up over range') : direction === 'down' ? (he ? 'ירידה בטווח' : 'Down over range') : (he ? 'ללא שינוי בטווח' : 'Unchanged over range');
  const signed = move ? `${move.percent > 0 ? '+' : ''}${move.percent.toFixed(2)}%` : '';
  const money = (n: number) => `${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${currency ? ` ${currency}` : ''}`;
  const range = points.length ? `${points[0].date} – ${points[points.length - 1].date}` : "";
  const windows: { size: WindowSize; label: string }[] = [
    { size: 22, label: language === "he" ? "22 תצפיות" : "22 points" },
    { size: 66, label: language === "he" ? "66 תצפיות" : "66 points" },
    { size: "all", label: language === "he" ? "הכול" : "All" },
  ];
  if (verified.length < 2) return <p>{language === "he" ? "הנתונים אינם זמינים" : "Data unavailable"}</p>;

  return <div>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-muted-foreground">{language === "he" ? "מחירי סגירה היסטוריים בלבד, לא תחזית" : "Historical closing prices only, not a forecast"} · <bdi dir="ltr" className="inline-block whitespace-nowrap">{range}</bdi></p>
      <div className="inline-flex rounded-xl border border-border bg-background/70 p-1" role="group" aria-label={language === "he" ? "טווח תצפיות" : "Observation range"}>
        {windows.filter(({ size }) => size === "all" || verified.length > size).map(({ size, label }) => <button key={size} type="button" aria-pressed={windowSize === size} onClick={() => setWindowSize(size)} className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${windowSize === size ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{label}</button>)}
      </div>
    </div>
    <div className="stock-chart-summary mb-4 flex flex-wrap items-center justify-between gap-3" data-trend={direction} data-testid="research-range-summary">
      {move && <div><p className="text-xs font-semibold text-muted-foreground">{movement}</p><p className="stock-trend-ink mt-1 text-2xl font-extrabold tabular-nums"><bdi>{signed}</bdi></p></div>}
      {move && <dl className="grid grid-cols-2 gap-x-5 gap-y-1 text-xs">
        <div><dt className="text-muted-foreground">{he ? 'סגירה ראשונה' : 'First close'}</dt><dd className="font-bold"><bdi>{money(move.first.close)}</bdi></dd></div>
        <div><dt className="text-muted-foreground">{he ? 'סגירה אחרונה' : 'Last close'}</dt><dd className="font-bold"><bdi>{money(move.last.close)}</bdi></dd></div>
      </dl>}
    </div>
    <div className="orbit-price-plot h-[245px] w-full sm:h-[300px]" dir="ltr" role="img" data-trend={direction} aria-label={`${t("research_history_chart")}. ${points.length} ${he ? "תצפיות" : "observations"}. ${range}. ${movement}: ${signed}`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 12, right: 12, left: 4, bottom: 0 }}>
          <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--orbit-chart-fill,hsl(var(--primary)))" stopOpacity={0.35}/><stop offset="100%" stopColor="var(--orbit-chart-fill,hsl(var(--primary)))" stopOpacity={0}/></linearGradient></defs>
          <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 6" vertical={false} opacity={0.65}/>
          <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={28} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}/>
          <YAxis domain={["auto", "auto"]} tickLine={false} axisLine={false} width={54} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}/>
          <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12, color: "hsl(var(--foreground))" }} formatter={(value: number) => [`${value.toLocaleString(language === "he" ? "he-IL" : "en-US", { maximumFractionDigits: 2 })} ${currency ?? ""}`, language === "he" ? "מחיר סגירה" : "Close"]}/>
          <Area type="linear" dataKey="close" stroke="var(--orbit-chart-line,hsl(var(--primary)))" fill={`url(#${gradientId})`} strokeWidth={2.5} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: "hsl(var(--card))" }} isAnimationActive={false}/>
        </AreaChart>
      </ResponsiveContainer>
    </div>
    {drawdown && <section className="mt-3 rounded-xl border border-border bg-muted/20 p-3 text-start" aria-labelledby={`${id}-drawdown`} data-testid="research-close-drawdown">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h4 id={`${id}-drawdown`} className="text-sm font-bold">{t("research_drawdown_title")}</h4>
        <bdi dir="ltr" className="text-base font-extrabold tabular-nums">{drawdownLabel}</bdi>
      </div>
      {drawdown.peakIndex === null || drawdown.troughIndex === null ? <p className="mt-1 text-xs text-muted-foreground">{t("research_drawdown_none")}</p> :
        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>{t("research_drawdown_peak")} <time dateTime={points[drawdown.peakIndex].date}><bdi dir="ltr">{points[drawdown.peakIndex].date}</bdi></time></span>
          <span>{t("research_drawdown_trough")} <time dateTime={points[drawdown.troughIndex].date}><bdi dir="ltr">{points[drawdown.troughIndex].date}</bdi></time></span>
        </p>}
      <details className="mt-2 text-xs leading-5 text-muted-foreground">
        <summary className="w-fit cursor-pointer font-semibold text-foreground">{t("research_drawdown_how")}</summary>
        <p>{t("research_drawdown_formula")}</p>
      </details>
    </section>}
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
      {move && <p>{he ? 'טווח מחירי הסגירה' : 'Closing-price range'}: <bdi>{money(move.low)} – {money(move.high)}</bdi></p>}
      <button type="button" aria-expanded={showDataTable} aria-controls="research-history-data-table" onClick={() => setShowDataTable(current => !current)} className="min-h-9 rounded-lg border border-border px-3 font-semibold text-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{showDataTable ? (he ? "הסתר נתונים" : "Hide data") : (he ? "הצג נתונים בטבלה" : "View data as table")}</button>
    </div>
    {showDataTable && <div id="research-history-data-table" className="mt-4 max-h-80 overflow-auto rounded-xl border border-border" tabIndex={0}>
      <table className="w-full min-w-[260px] border-collapse text-sm tabular-nums">
        <caption className="sr-only">{language === "he" ? "מחירי סגירה היסטוריים בטווח הנבחר" : "Historical closing prices for the selected range"}</caption>
        <thead className="sticky top-0 bg-card"><tr className="border-b border-border"><th scope="col" className="p-2 text-start">{language === "he" ? "תאריך" : "Date"}</th><th scope="col" className="p-2 text-end">{language === "he" ? "מחיר סגירה" : "Close"}</th></tr></thead>
        <tbody>{points.map((point, index) => <tr key={`${point.date}-${index}`} className="border-b border-border/50 last:border-0"><th scope="row" className="p-2 text-start font-medium" dir="ltr">{point.date}</th><td className="p-2 text-end" dir="ltr">{point.close.toLocaleString(language === "he" ? "he-IL" : "en-US", { maximumFractionDigits: 2 })} {currency ?? ""}</td></tr>)}</tbody>
      </table>
    </div>}
  </div>;
}
