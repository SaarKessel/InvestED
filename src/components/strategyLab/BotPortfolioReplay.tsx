import { useEffect, useId, useState } from "react";
import { Activity, Gamepad2, Pause, Play, RotateCcw } from "lucide-react";
import { useLanguage } from "@/context/languageContext";
import type { VirtualLedgerFrame } from "@/lib/algo/backtest";
import { BOT_DEMO_ASSUMPTIONS, formatLedgerCents } from "@/lib/algo/botSimulation";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const axisUsd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const START = BOT_DEMO_ASSUMPTIONS.startingCash;
const tickMs = 220;
const control = "inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 py-2 text-xs font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

export function BotPortfolioReplay({ frames, name, desk = false, importedDates, historicalMarket = false }: { frames: readonly VirtualLedgerFrame[]; name: string; desk?: boolean; importedDates?: readonly string[]; historicalMarket?: boolean }) {
  const { t, language } = useLanguage();
  const he = language === "he";
  const historical = importedDates?.length === frames.length;
  const label = (key: string) => t(`bot_studio_${key}`);
  const id = useId();
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = Math.max(0, frames.length - 1);
  const active = playing && cursor < last;
  useEffect(() => {
    if (!active) return;
    const wake = setTimeout(() => setCursor(i => Math.min(i + 1, last)), tickMs);
    return () => clearTimeout(wake);
  }, [active, cursor, last]);

  const frame = frames[cursor];
  if (!frame) return null;
  const balance = frame.cash + frame.positionValue;
  const display = formatLedgerCents(frame);
  const visible = frames.slice(0, cursor + 1).map(point => point.cash + point.positionValue);
  const low = Math.min(START - 30, ...visible), high = Math.max(START + 30, ...visible);
  const y = (value: number) => 7 + (high - value) / (high - low) * 87;
  const x = (i: number) => 7 + i / Math.max(1, last) * 306;
  const seek = (step: number) => {
    setPlaying(false);
    setCursor(step);
  };
  const series = visible.map((value, i) => `${x(i)},${y(value)}`).join(" ");
  const HeaderIcon = desk ? Activity : Gamepad2;
  const legend = label("replay_step").replace("{n}", String(cursor + 1)).replace("{total}", String(frames.length));
  return <section aria-labelledby={`${id}-title`} data-bot-replay className="mt-3 rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/10 via-background to-background p-3 sm:p-4">
    <h4 id={`${id}-title`} className="flex items-center gap-2 text-sm font-bold text-foreground"><HeaderIcon size={17} aria-hidden="true"/>{label("replay_title")}</h4>
    <p className="mt-1 text-xs leading-5 text-muted-foreground"><bdi dir="auto" className="font-bold text-foreground">{name}</bdi> · {historical ? historicalMarket ? (he ? "מחירים מארכיון Quandl WIKI, לא ציטוט חי" : "Archived Quandl WIKI prices, not a live quote") : (he ? "היסטוריה מהקובץ שלכם, לא ציטוט חי" : "History from your file, not a live quote") : label("replay_source")}</p>
    <dl className="mt-2 grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-3" data-replay-balances>
      <div className="col-span-2 min-w-0 rounded-xl bg-background/80 p-2 sm:col-span-1"><dt>{label("replay_total")}</dt><dd><bdi dir="ltr" className="text-base font-bold tabular-nums text-primary" data-replay-total>{usd.format(display.total / 100)}</bdi></dd></div>
      <div className="min-w-0 rounded-xl bg-background/60 p-2"><dt>{label("replay_cash")}</dt><dd><bdi dir="ltr" className="font-bold tabular-nums text-foreground">{usd.format(display.availableCash / 100)}</bdi></dd></div>
      <div className="min-w-0 rounded-xl bg-background/60 p-2"><dt>{label("replay_held")}</dt><dd><bdi dir="ltr" className="font-bold tabular-nums text-foreground">{usd.format(display.holdings / 100)}</bdi></dd></div>
    </dl>
    <figure data-replay-figure className="mt-3">
      <div data-replay-chart-frame={desk ? true : undefined} dir={desk ? "ltr" : undefined}>
      <svg role="img" aria-label={label("replay_chart")} viewBox="0 0 320 102" preserveAspectRatio="none" className="h-28 w-full cursor-pointer rounded-xl border border-border bg-background/70 text-primary" data-replay-chart onClick={event => {
        const bounds = event.currentTarget.getBoundingClientRect();
        if (bounds.width <= 0) return;
        const localX = (event.clientX - bounds.left) / bounds.width * 320;
        seek(Math.min(last, Math.max(0, Math.round((localX - 7) / 306 * last))));
      }}>
        {desk && <g aria-hidden="true">
          <defs><linearGradient id={`${id}-area`} x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="currentColor" stopOpacity=".23"/><stop offset="1" stopColor="currentColor" stopOpacity=".015"/></linearGradient></defs>
          {[7, 29, 50.5, 72, 94].map(py => <line key={`y${py}`} x1="7" x2="313" y1={py} y2={py} stroke="currentColor" opacity=".14" vectorEffect="non-scaling-stroke" />)}
          {[7, 83.5, 160, 236.5, 313].map(px => <line key={`x${px}`} x1={px} x2={px} y1="7" y2="94" stroke="currentColor" opacity=".11" vectorEffect="non-scaling-stroke" />)}
          {cursor > 0 && <polygon points={`7,94 ${series} ${x(cursor)},94`} fill={`url(#${id}-area)`} />}
          <line x1={x(cursor)} x2={x(cursor)} y1="7" y2="94" stroke="currentColor" opacity=".24" vectorEffect="non-scaling-stroke" />
        </g>}
        <line x1="7" x2="313" y1={y(START)} y2={y(START)} stroke="currentColor" opacity=".35" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        <polyline points={series} stroke="currentColor" strokeWidth="2" fill="none" strokeLinejoin="round" vectorEffect="non-scaling-stroke" data-replay-line />
        {frames.slice(0, cursor + 1).map((point, i) => {
          if (!point.opened && !point.closed) return null;
          const px = x(i), py = y(visible[i]);
          // Use shapes as well as color: upward triangle for buy, square for sell.
          return <g key={i} aria-hidden="true" data-replay-trade-step={i}>
            {point.opened > 0 && <path d={`M ${px - 3} ${py + 3} L ${px} ${py - 4} L ${px + 3} ${py + 3} Z`} fill={desk ? "#7cebbb" : "#148357"} stroke={desk ? "#0d1621" : "white"} strokeWidth=".55"/>}
            {point.closed > 0 && <rect x={px - 2.5} y={point.opened ? py + 4 : py - 2.5} width="5" height="5" rx=".5" fill={desk ? "#ff9bae" : "#b34263"} stroke={desk ? "#0d1621" : "white"} strokeWidth=".55"/>}
          </g>;
        })}
        <circle cx={x(cursor)} cy={y(balance)} r="3" fill="currentColor" />
      </svg>
      {desk && <div aria-hidden="true" className="algo-chart-axis">{[high, (high + low) / 2, low].map((value, i) => <span key={i} style={{ top: `${y(value) / 102 * 100}%` }}>{axisUsd.format(value)}</span>)}</div>}
      </div>
      <figcaption id={`${id}-chart-note`} className="mt-1 text-xs leading-5 text-muted-foreground">{label("replay_chart_note")}</figcaption>
      <p className="flex flex-wrap gap-x-3 text-xs leading-5 text-muted-foreground" data-replay-legend>
        <span><span aria-hidden="true" className={desk ? "font-bold text-[#7cebbb]" : "font-bold text-[#148357]"}>▲</span> {label("replay_legend_buy")}</span>
        <span><span aria-hidden="true" className={desk ? "font-bold text-[#ff9bae]" : "font-bold text-[#b34263]"}>■</span> {label("replay_legend_sell")}</span>
      </p>
    </figure>
    <label className="mt-2 block text-xs font-bold text-foreground" htmlFor={`${id}-seek`}>{label("replay_seek")}</label>
    <input id={`${id}-seek`} data-replay-slider type="range" dir="ltr" min={0} max={last} value={cursor} aria-valuetext={legend} aria-describedby={`${id}-chart-note`} onChange={e => seek(Number(e.target.value))} className="mt-2 block h-9 w-full rounded-md accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2" />
    <div className="flex flex-wrap items-center gap-2">
      <button data-replay-play className={`${control} bg-primary/10 text-primary`} type="button" disabled={last === 0} onClick={() => { if (active) setPlaying(false); else { if (cursor === last) setCursor(0); setPlaying(true); } }}>
        {active ? <Pause size={15} aria-hidden="true"/> : <Play size={15} aria-hidden="true"/>}{label(active ? "replay_pause" : "replay_play")}
      </button>
      <button data-replay-reset className={control} type="button" onClick={() => { setPlaying(false); setCursor(0); }}><RotateCcw size={15} aria-hidden="true"/>{label("replay_reset")}</button>
      <p data-replay-step className="text-xs tabular-nums text-muted-foreground"><bdi dir="auto">{legend}</bdi>{historical && <> · <time dateTime={importedDates[cursor]}><bdi dir="ltr">{importedDates[cursor]}</bdi></time></>}</p>
    </div>
    <p data-replay-events className="mt-2 min-h-5 text-xs leading-5 text-muted-foreground">{frame.opened || frame.closed ? <>{frame.opened > 0 && <>{label("replay_buy")} <bdi dir="ltr">{frame.opened}</bdi>. </>}{frame.closed > 0 && <>{label("replay_sell")} <bdi dir="ltr">{frame.closed}</bdi>.</>}</> : label("replay_no_fill")}</p>
  </section>;
}
