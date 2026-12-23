import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowDownRight, Bot, ChartNoAxesCombined, FlaskConical, Play, SlidersHorizontal, Sparkles } from "lucide-react";
import { BotPortfolioReplay } from "./BotPortfolioReplay";
import { WikiBotHistoryPanel } from "./WikiBotHistoryPanel";
import { ImportedBotHistoryPanel } from "./ImportedBotHistoryPanel";
import { useLanguage } from "@/context/languageContext";
import { examples, interpretDesign } from "@/lib/algo/botAppearance";
import { BOT_RISK_SIZES, type BotRisk } from "@/lib/algo/botSimulation";
import { DEMO_RULES } from "@/lib/algo/botDemo";
import { BOT_DEMO_ASSUMPTIONS, BOT_SCENARIOS, type BotScenario } from "@/lib/algo/botScenarios";
import { createBotAllocationRunner, resolveBotWeights, type runBotAllocation, type BotSplit, type BotStrategyChoice } from "@/lib/algo/botAllocation";

import type { PaperDraft } from "@/lib/algo/strategyDraft";

const palettes = {
  violet: "border-violet-500/30 bg-gradient-to-br from-violet-500/15 via-violet-500/5 to-background text-violet-800 dark:text-violet-200",
  blue: "border-sky-500/30 bg-gradient-to-br from-sky-500/15 via-sky-500/5 to-background text-sky-800 dark:text-sky-200",
  green: "border-emerald-500/30 bg-gradient-to-br from-emerald-500/15 via-emerald-500/5 to-background text-emerald-800 dark:text-emerald-200",
} as const;
const button = "min-h-11 rounded-xl px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const primary = `${button} bg-primary text-primary-foreground`;
const secondary = `${button} border border-border text-foreground hover:bg-muted`;
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

function EquityLine({ title, values }: { title: string; values: readonly number[] }) {
  if (values.length < 2) return null;
  const width = 320, height = 86, inset = 5;
  const low = Math.min(-1, ...values), high = Math.max(1, ...values);
  const vertical = (value: number) => inset + (high - value) / (high - low) * (height - inset * 2);
  const points = values.map((value, i) => `${inset + (width - inset * 2) * i / (values.length - 1)},${vertical(value)}`).join(" ");
  return <svg role="img" aria-label={title} viewBox={`0 0 ${width} ${height}`} className="mt-2 h-24 w-full rounded-lg bg-muted/40 text-primary" preserveAspectRatio="none">
    <line x1={inset} x2={width - inset} y1={vertical(0)} y2={vertical(0)} stroke="currentColor" opacity=".35" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
    <polyline fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" points={points} vectorEffect="non-scaling-stroke" />
  </svg>;
}

export function PersonalBotStudio({ standalone = false, preset }: { standalone?: boolean; preset?: PaperDraft } = {}) {
  const { language, t } = useLanguage();
  const he = language === "he";
  const label = (key: string) => t(`bot_studio_${key}`);
  const id = useId();
  const [prompt, setPrompt] = useState("");
  const [strategy, setStrategy] = useState<BotStrategyChoice>("rsi");
  const [split, setSplit] = useState<BotSplit>("even");
  const [risk, setRisk] = useState<BotRisk>("medium");
  const sizePct = BOT_RISK_SIZES[risk];
  const key = `${strategy}:${strategy === "mix" ? split : "single"}:${risk}`;
  const [lastRun, setLastRun] = useState<{ key: string; data: ReturnType<typeof runBotAllocation> } | null>(null);
  const [runAllocation] = useState(createBotAllocationRunner);
  const result = lastRun?.key === key ? lastRun.data : null;
  const resultHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!standalone || !lastRun) return;
    resultHeading.current?.focus({ preventScroll: true });
    resultHeading.current?.scrollIntoView?.({ block: "start", behavior: "instant" });
  }, [lastRun, standalone]);
  const weights = resolveBotWeights(strategy, split);
  function run() {
    const rows = runAllocation(strategy, split, risk);
    setLastRun({ key, data: rows });
    if (standalone) setReplayOpen(true);
  }
  const [scenario, setScenario] = useState<BotScenario>("range");
  const [replayOpen, setReplayOpen] = useState(false);
  const [layout, setLayout] = useState<"auto" | "cards" | "compact">("auto");
  const [detail, setDetail] = useState<"quick" | "guided">("quick");
  useLayoutEffect(() => {
    if (!preset || (preset.strategy === "custom_rsi" || preset.strategy === "custom_macd") || !standalone) return;
    setStrategy(preset.strategy); setSplit(preset.split); setRisk(preset.risk); setLastRun(null); setReplayOpen(false);
  }, [preset, standalone]);
  const parsed = interpretDesign(prompt);
  const { recognized, ignoredTrading } = parsed;
  const appearance = { ...parsed.appearance, layout: layout === "auto" ? parsed.appearance.layout : layout };
  const row = result?.find((item) => item.id === scenario);
  const worst = result?.reduce<number | null>((min, item) => item.maxDrawdownPct === null ? min : Math.min(min ?? 0, item.maxDrawdownPct), null) ?? null;
  const pct = (value: number | null) => value === null ? label("unavailable") : `${value > 0 ? "+" : ""}${value}%`;
  const outcome = (value: number | null) => label(value === null ? "outcome_unknown" : value > 0 ? "outcome_gain" : value < 0 ? "outcome_loss" : "outcome_flat");
  return (
    <section id="personal-bot" className="mb-8 min-w-0 rounded-3xl border border-primary/25 bg-gradient-to-br from-primary/[.045] via-card to-card p-3.5 sm:p-6" aria-labelledby={`${id}-heading`}>
      {!standalone && <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-2.5 py-1 text-xs font-bold text-primary"><FlaskConical size={14} aria-hidden="true"/>{label("local")}</span>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">{label("sample_mode")}</span>
      </div>}
      <h2 id={`${id}-heading`} className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{standalone ? (he ? "בניית הבוט" : "Build your bot") : label("title")}</h2>
      <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">{standalone ? (he ? "העיצוב שלכם. כללי מסחר קבועים לסימולציה." : "Your design. Preset trading rules for the simulation.") : label("subtitle")}</p>
      <div data-bot-build-grid className="mt-4 grid min-w-0 gap-3 xl:grid-cols-2">
        <div data-bot-design className="min-w-0 rounded-2xl border border-border bg-background/40 p-3 sm:p-4 xl:col-start-1 xl:row-start-1">
          <label htmlFor={`${id}-prompt`} className="flex items-center gap-2 text-sm font-bold text-foreground"><Sparkles size={16} aria-hidden="true"/>{label("prompt")}</label>
          <p id={`${id}-hint`} className="mb-2 mt-1 text-xs leading-5 text-muted-foreground">{label("hint")}</p>
          <textarea id={`${id}-prompt`} className="w-full min-w-0 rounded-xl border border-border bg-background p-3 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-primary" dir="auto" rows={2} maxLength={400} placeholder={examples[language]} value={prompt} aria-describedby={`${id}-hint`} onChange={(e) => setPrompt(e.target.value)}/>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={secondary} onClick={() => setPrompt(examples[language])}>{label("example")}</button>
            <button type="button" className={`${button} text-muted-foreground hover:bg-muted`} disabled={!prompt && layout === "auto" && detail === "quick"} onClick={() => { setPrompt(""); setLayout("auto"); setDetail("quick"); }}>{label("reset")}</button>
          </div>
          {ignoredTrading ? <p role="status" className="mt-2 text-xs leading-5 text-muted-foreground">{label("ignored")}</p> : prompt.trim() && !recognized ? <p className="mt-2 text-xs leading-5 text-muted-foreground">{label("no_match")}</p> : null}
        </div>
        <div data-layout={appearance.layout} data-palette={appearance.color} className={`min-w-0 rounded-2xl border xl:col-start-2 xl:row-start-1 xl:row-span-2 ${palettes[appearance.color]} ${appearance.layout === "compact" ? "p-3" : "p-4 sm:p-5"}`}>
          <span className="text-xs font-bold">{standalone ? (he ? "תצוגה מקדימה של הבוט" : "Bot preview") : label("preview")}</span>
          <div className={`flex min-w-0 items-center gap-3 ${appearance.layout === "compact" ? "mt-2" : "mt-4"}`}>
            <span className="shrink-0 rounded-2xl border border-current/25 bg-background/70 p-2.5 ring-4 ring-current/10"><Bot size={appearance.layout === "compact" ? 23 : 31} aria-hidden="true"/></span>
            <div className="min-w-0">
              <h3 data-bot-name dir="auto" className="break-words text-lg font-extrabold">{appearance.name ?? label("default_name")}</h3>
              <p className="text-xs font-semibold">{label("fixed")}</p>
            </div>
          </div>
          <div className="mt-3 rounded-xl border border-current/20 bg-background/70 p-2.5 text-xs text-foreground">
            <p className="font-bold">{label("funding")}</p>
            {standalone && <span aria-hidden="true" className="algo-allocation-bar">{weights.map(({ id, weightPct }) => <i key={id} data-sleeve={id} style={{ flexGrow: weightPct }} />)}</span>}
            <ul data-bot-weights className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
              {weights.map(({ id: strategyId, weightPct }) => <li key={strategyId}>{label(`strategy_${strategyId}`)} <bdi dir="ltr" className="font-bold tabular-nums">{weightPct}%</bdi></li>)}
            </ul>
            <p data-risk-preview className="mt-2 flex items-start gap-1.5 border-t border-border pt-2 leading-5"><SlidersHorizontal size={14} aria-hidden="true" className="mt-0.5 shrink-0"/><span>{label(`risk_${risk}`)} · <bdi dir="ltr" className="font-bold tabular-nums">{sizePct}%</bdi> {label("per_position")}</span></p>
          </div>
          <p className="mt-2 text-xs leading-5" data-preview-calibration>{label(`color_${appearance.color}`)} · {label(`layout_${appearance.layout}`)} · {label(`detail_${detail}`)}</p>
          {layout !== "auto" && parsed.recognized && layout !== parsed.appearance.layout && <p className="text-xs leading-5">{label("layout_override")}</p>}
          <details className="mt-2 text-xs leading-5"><summary className="min-h-8 cursor-pointer py-1 font-semibold">{label("how")}</summary>
            {strategy !== "macd" && <p><bdi dir="ltr">RSI</bdi> · {label("rules").split(/(\{(?:period|entry|exit)\})/).map((part, i) => {
              const key = part.slice(1, -1) as keyof typeof DEMO_RULES;
              return part.startsWith("{") && key in DEMO_RULES ? <bdi dir="ltr" key={i}>{DEMO_RULES[key]}</bdi> : part;
            })}</p>}
            {strategy !== "rsi" && <p><bdi dir="ltr">MACD</bdi> · {label("macd_rules")}</p>}
          </details>
        </div>
        <div data-bot-choices className="min-w-0 rounded-2xl border border-border bg-background/40 p-3 xl:col-start-1 xl:row-start-2">
            <fieldset className="min-w-0 py-1"><legend className="text-xs font-bold text-foreground">{label("strategy_question")}</legend>
              <div className="flex flex-wrap gap-1.5">
                {(["rsi", "macd", "mix"] as const).map(value => <button key={value} data-strategy-choice={value} type="button" aria-pressed={strategy === value} onClick={() => { setStrategy(value); setReplayOpen(false); }} className={`${secondary} px-2 text-xs aria-pressed:border-primary/50 aria-pressed:bg-primary/10 aria-pressed:text-primary`}>{label(`strategy_choice_${value}`)}</button>)}
              </div>
              <p className="mt-1 text-xs leading-5 text-muted-foreground" data-strategy-explanation>{label(`strategy_help_${strategy}`)}</p>
            </fieldset>
            {strategy === "mix" && <fieldset className="mt-1 min-w-0 py-1"><legend className="text-xs font-bold text-foreground">{label("split_question")}</legend>
              <div className="flex flex-wrap gap-1.5">
                {(["even", "rsi_more", "macd_more"] as const).map(value => <button key={value} type="button" data-split-choice={value} aria-pressed={split === value} onClick={() => { setSplit(value); setReplayOpen(false); }} className={`${secondary} px-2 text-xs aria-pressed:border-primary/50 aria-pressed:bg-primary/10 aria-pressed:text-primary`}>{label(`split_${value}`)}</button>)}
              </div>
            </fieldset>}
            <fieldset className="mt-1 min-w-0 py-1"><legend className="text-xs font-bold text-foreground">{label("risk_question")}</legend>
              <div className="flex flex-wrap gap-1.5">
                {(["small", "medium", "large"] as const).map(value => <button key={value} type="button" data-risk-choice={value} aria-pressed={risk === value} onClick={() => { setRisk(value); setReplayOpen(false); }} className={`${secondary} px-2 text-xs aria-pressed:border-primary/50 aria-pressed:bg-primary/10 aria-pressed:text-primary`}><span>{label(`risk_${value}`)} <bdi dir="ltr">{BOT_RISK_SIZES[value]}%</bdi></span></button>)}
              </div>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{label("risk_help")}</p>
            </fieldset>
            <details className="mt-1 border-t border-border text-xs leading-5"><summary className="min-h-11 cursor-pointer py-2 font-semibold text-primary" data-display-choices>{label("display_choices")}</summary>
            <p className="mb-1 text-xs leading-5 text-muted-foreground">{label("choices_note")}</p>
            <fieldset className="min-w-0 py-1"><legend className="text-xs font-bold text-foreground">{label("layout_question")}</legend>
              <div className="flex flex-wrap gap-1.5">
                {(["auto", "cards", "compact"] as const).map(value => <button key={value} data-layout-choice={value} type="button" aria-pressed={layout === value} onClick={() => setLayout(value)} className={`${secondary} px-2 text-xs aria-pressed:border-primary/50 aria-pressed:bg-primary/10 aria-pressed:text-primary`}>{label(`layout_${value}`)}</button>)}
              </div>
            </fieldset>
            <fieldset className="mt-1 min-w-0 py-1"><legend className="text-xs font-bold text-foreground">{label("detail_question")}</legend>
              <div className="flex flex-wrap gap-1.5">
                {(["quick", "guided"] as const).map(value => <button key={value} data-detail-choice={value} type="button" aria-pressed={detail === value} onClick={() => setDetail(value)} className={`${secondary} px-2 text-xs aria-pressed:border-primary/50 aria-pressed:bg-primary/10 aria-pressed:text-primary`}>{label(`detail_${value}`)}</button>)}
              </div>
            </fieldset>
            </details>
        </div>
      </div>
      {standalone && <WikiBotHistoryPanel preset={preset} strategy={strategy} split={split} risk={risk} name={appearance.name ?? label("default_name")} />}
      <div data-bot-run-bar className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <button className={`${primary} inline-flex items-center gap-2`} type="button" onClick={run}><Play size={15} aria-hidden="true"/>{label("run_scenarios")}</button>
        <p data-bot-caveat className="min-w-0 text-xs leading-5 text-muted-foreground">{label("note")}</p>
      </div>
      <p data-quote-state className="mt-2 text-xs leading-5 text-muted-foreground">{standalone ? (he ? "תרחישי הדוגמה משתמשים במחירים מומצאים. אין ציטוטים חיים." : "Sample scenarios use invented prices. No live quotes.") : label("no_stock_quote")}</p>
      {lastRun && !result && <p className="mt-2 text-xs leading-5 text-muted-foreground" role="status">{label("rerun")}</p>}
      <div data-bot-result>
        {row && <section data-bot-result-panel className="mt-4 min-w-0 rounded-2xl border border-border bg-background/65 p-3 sm:p-4" aria-labelledby={`${id}-result`}>
          <div className="flex flex-wrap justify-between gap-2">
            <h3 id={`${id}-result`} ref={standalone ? resultHeading : undefined} tabIndex={standalone ? -1 : undefined} data-desk-result-heading={standalone ? true : undefined} className="flex items-center gap-2 text-sm font-bold text-foreground"><ChartNoAxesCombined size={17} aria-hidden="true"/>{label("result_title")}</h3>
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">{label("scenario_results")}</span>
          </div>
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-foreground"><ArrowDownRight size={15} aria-hidden="true" className="mt-0.5 shrink-0"/><span>{label("worst_all")} <bdi dir="ltr" className="font-bold tabular-nums">{pct(worst)}</bdi></span></p>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={label("choose_scenario")}>
            {BOT_SCENARIOS.map((item) => <button key={item} type="button" data-scenario-choice={item} aria-pressed={scenario === item} onClick={() => { setScenario(item); setReplayOpen(standalone); }} className={`${secondary} px-2.5 text-xs aria-pressed:border-primary/50 aria-pressed:bg-primary/10 aria-pressed:text-primary`}>{label(`${item}_short`)}</button>)}
          </div>
          <div data-bot-scenario={row.id} key={row.id} className="mt-3 text-foreground">
            <p className="text-sm font-bold" aria-live="polite">{label(row.id)}: {outcome(row.netReturnPct)}</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground" data-trade-summary>
              {row.completedTrades === 0 ? label(row.openPositions > 1 ? "still_open_multiple" : row.openAtEnd ? "still_open" : "no_trades") : <><bdi dir="ltr">{row.completedTrades}</bdi> {label(row.completedTrades === 1 ? "trade_closed_one" : "trade_closed_many")}{row.openAtEnd ? ` ${label(row.openPositions > 1 ? "also_open_multiple" : "also_open")}` : ""}</>}
            </p>
            {detail === "guided" && <p data-guided className="mt-2 text-xs leading-5 text-muted-foreground">{label("guided_text")}</p>}
            <dl className="mt-2 grid grid-cols-2 gap-2" data-metrics>
              <div className="min-w-0 rounded-xl bg-muted/55 p-2"><dt className="text-xs leading-4 text-muted-foreground">{label("net")}</dt><dd><bdi dir="ltr" className="font-bold tabular-nums">{pct(row.netReturnPct)}</bdi></dd></div>
              <div className="min-w-0 rounded-xl bg-muted/55 p-2"><dt className="text-xs leading-4 text-muted-foreground">{label("drawdown")}</dt><dd><bdi dir="ltr" className="font-bold tabular-nums">{pct(row.maxDrawdownPct)}</bdi></dd></div>
            </dl>
            <button type="button" data-replay-toggle aria-expanded={replayOpen} className={`${secondary} mt-2`} onClick={() => setReplayOpen(open => !open)}>{label(replayOpen ? "replay_close" : "replay_open")}</button>
            {replayOpen && <BotPortfolioReplay key={`${key}:${scenario}`} name={appearance.name ?? label("default_name")} frames={row.replay} desk={standalone}/>}
            <details className="mt-1 text-xs leading-5 text-muted-foreground">
              <summary className="min-h-11 cursor-pointer py-2 font-semibold text-primary">{label("details")}</summary>
              <p>{label("cost")}: <bdi dir="ltr" className="tabular-nums">{usd.format(row.costs)}</bdi></p>
              <p>{label("benchmark")}: <bdi dir="ltr" className="tabular-nums">{pct(row.priceReturnBeforeCostsPct)}</bdi></p>
              <p>{label(row.openPositions > 1 ? "open_positions" : row.openAtEnd ? "open_position" : "no_position")}</p>
              <EquityLine title={label("curve")} values={row.equityPathPct}/>
              <p>{label("curve_help")}</p>
            </details>
          </div>
          <details className="border-t border-border text-xs leading-5 text-muted-foreground"><summary className="min-h-11 cursor-pointer py-2 font-semibold text-primary">{label("assumptions")}</summary>
            <dl className="mb-1 grid grid-cols-2 gap-2">
              <div><dt>{label("starting_cash")}</dt><dd><bdi dir="ltr">{usd.format(BOT_DEMO_ASSUMPTIONS.startingCash)}</bdi></dd></div>
              <div><dt>{label("allocation")}</dt><dd><bdi dir="ltr">{sizePct}%</bdi></dd></div>
              <div><dt>{label("commission")}</dt><dd><bdi dir="ltr">{BOT_DEMO_ASSUMPTIONS.commissionPct}%</bdi></dd></div>
              <div><dt>{label("slippage")}</dt><dd><bdi dir="ltr">{BOT_DEMO_ASSUMPTIONS.slippagePct}%</bdi></dd></div>
            </dl>
            <p>{label("fill")}</p>
            <p>{label("sleeves_note")}</p>
          </details>
        </section>}
      </div>
      {standalone && <ImportedBotHistoryPanel strategy={strategy} split={split} risk={risk} name={appearance.name ?? label("default_name")} />}
      {!standalone && <nav aria-label={label("other_tools")} className="mt-2 flex flex-wrap gap-x-4 text-xs font-semibold text-primary">
        <a className="inline-flex min-h-11 items-center underline underline-offset-2" href="#strategy-catalog">{label("browse")}</a>
        <a className="inline-flex min-h-11 items-center underline underline-offset-2" href="#strategy-rule-builder">{label("rule_builder")}</a>
      </nav>}
    </section>
  );
}
