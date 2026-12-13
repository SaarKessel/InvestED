import { useRef, useState } from "react";
import PortfolioPromptLab from "@/components/calculator/PortfolioPromptLab";
import { ProjectionWorkbench } from "@/components/calculator/ProjectionWorkbench";
import { DcfCard } from "@/components/calculator/DcfCard";
import { Link } from "react-router-dom";
import {
  analyzeFinancialScenario,
  buildAIExplanationResult,
  DEFAULT_INFLATION_PCT,
  detectExplicitAnnualReturnPct,
  computeProjection,
  ASSET_CLASSES
} from "@/lib/calculatorEngine";
import { analyzeFinancialGoal } from "@/lib/goalEngine";
import {
  createConversationSession,
  type ConversationSession,
} from "@/lib/conversationContext";
import type { UnifiedFinancialAnalysis } from "@/lib/calculatorEngine";
import { generateAIInsight } from "@/lib/aiExplanationEngine";
import { AIInsightCard } from "@/components/AIInsightCard";
import { InvestmentInsightCard } from "@/components/InvestmentInsightCard";
import { AIExplanationCard } from "@/components/AIExplanationCard";
import { InvestmentGrowthChart } from "@/components/InvestmentGrowthChart";
import { GoalPlannerCard } from "@/components/GoalPlannerCard";
import { useLanguage } from "@/context/languageContext";
import { useEmbedded } from "@/components/layout/embed";
import { formatCurrency, calculatorGoalLabel } from "@/lib/format";
import { CURRENCIES, DEFAULT_CURRENCY } from "@/lib/currencies";
import { ShowYourWork } from "@/components/scratchpad/ShowYourWork";

export default function CalculatorPage() {
  const { t, language } = useLanguage();
  const embedded = useEmbedded();
  const [promptCap, setPromptCap] = useState(false);

  const [input, setInput] = useState("");
  const [analysis, setAnalysis] = useState<UnifiedFinancialAnalysis | null>(null);
  const [currency, setCurrency] = useState<string>(DEFAULT_CURRENCY);
  const [comparisonRates, setComparisonRates] = useState<Record<string, string>>({});
  const [source, setSource] = useState<{ rate: "entered" | "inherited" | "illustrative"; currency: "entered" | "inherited" | "selector" } | null>(null);
  const [clarification, setClarification] = useState<string | null>(null);

  // Phase 3C: per-page (per-session) conversation context.
  // In-memory only; lives and dies with this page instance.
  const sessionRef = useRef<ConversationSession | null>(null);
  if (!sessionRef.current) {
    sessionRef.current = createConversationSession();
  }

  function calculate() {
    if (!input.trim()) return;
    if (input.length > 1200) { setAnalysis(null); setPromptCap(true); return; }
    setPromptCap(false);

    const session = sessionRef.current ?? createConversationSession();
    sessionRef.current = session;

    // The UI currency is only a fallback: explicit current-turn
    // currency and inherited conversation currency win over it.
    const resolution = session.processTurn(input, { fallbackCurrency: currency });

    // Missing context: ask for clarification instead of
    // guessing or silently dropping the question.
    if (resolution.status === "needs_clarification") {
      setAnalysis(null);
      setClarification(resolution.clarification?.question ?? null);
      return;
    }
    setClarification(null);

    const rawScenario = analyzeFinancialScenario(input);

    // Context-resolved scenario (follow-ups inherit unchanged
    // parameters; explicit current-turn values always win). When the
    // turn is not financial, the UI selection still outranks the
    // engine's safe default.
    const mergedScenario = resolution.scenario ?? { ...rawScenario, currency };

    // Single resolved currency for the whole result:
    // explicit current-turn > inherited context > UI selection >
    // engine safe default. The UI state never overwrites it.
    const resolvedCurrency = mergedScenario.currency ?? currency;

    if (
      !Number.isFinite(mergedScenario.initialInvestment) ||
      !Number.isFinite(mergedScenario.monthlyContribution) ||
      !Number.isFinite(mergedScenario.years) ||
      !Number.isFinite(mergedScenario.annualReturnPct) ||
      mergedScenario.years > 60 || mergedScenario.years <= 0 ||
      mergedScenario.initialInvestment < 0 || mergedScenario.initialInvestment > 100_000_000 ||
      mergedScenario.monthlyContribution < 0 || mergedScenario.monthlyContribution > 1_000_000 ||
      Math.abs(mergedScenario.annualReturnPct) > 30
    ) {
      setAnalysis(null);
      setClarification(t("proj_invalid"));
      return;
    }

    const projection = computeProjection(
      mergedScenario.initialInvestment,
      mergedScenario.monthlyContribution,
      mergedScenario.years,
      mergedScenario.annualReturnPct,
      undefined,
      resolvedCurrency
    );

    const goalPlan = (mergedScenario.targetAmount ?? 0) > 0
      ? analyzeFinancialGoal(
          mergedScenario.initialInvestment,
          mergedScenario.targetAmount ?? 0,
          mergedScenario.years,
          mergedScenario.annualReturnPct,
          mergedScenario.monthlyContribution
        )
      : undefined;

    setSource({
      rate: resolution.overrides.includes("annualReturnPct") ? "entered"
        : resolution.inheritedFromContext.includes("annualReturnPct") ? "inherited"
        : detectExplicitAnnualReturnPct(input) !== null ? "entered" : "illustrative",
      currency: resolution.overrides.includes("currency") ? "entered" : resolution.inheritedFromContext.includes("currency") ? "inherited" : "selector",
    });
    const resolved = { ...rawScenario, ...mergedScenario, currency: resolvedCurrency };
    setAnalysis({
      scenario: resolved,
      aiExplanation: buildAIExplanationResult(resolved, language),
      projection: {
        ...projection,
        currency: resolvedCurrency,
      },
      goalPlan,
    });
  }

  const scenario = analysis?.scenario ?? null;
  const projection = analysis?.projection ?? null;
  const goalPlan = analysis?.goalPlan ?? null;

  const assetLabel = t(
    ASSET_CLASSES.find(a => a.key === scenario?.assetClassKey)?.i18nKey ?? `asset_${scenario?.assetClassKey}`,
    ASSET_CLASSES.find(a => a.key === scenario?.assetClassKey)?.label ?? scenario?.assetClassKey ?? ""
  );

  const comparison = scenario
    ? ASSET_CLASSES.map(asset => {
        const configured = comparisonRates[asset.key] ?? String(asset.annualReturnPct);
        const rate = Number(configured);
        const valid = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(configured.trim()) && Number.isFinite(rate) && Math.abs(rate) <= 30;
        const result = valid ? computeProjection(scenario.initialInvestment, scenario.monthlyContribution, scenario.years, rate, undefined, scenario.currency) : null;
        return { ...asset, result, configured, rate };
      })
    : [];

  const comparisonScale = Math.max(0, ...comparison.map(asset => asset.result?.finalBalance ?? 0));

  const aiInsight = scenario && projection ? generateAIInsight(scenario, projection, language) : null;

  return (
    <div dir={language === "he" ? "rtl" : "ltr"} className="calculator-stage relative min-h-screen overflow-hidden bg-background p-4 text-foreground md:p-6">
      <div className="calculator-grid pointer-events-none absolute inset-x-0 top-0 h-[760px]" aria-hidden="true" />
      <main className="relative mx-auto max-w-6xl">
        {/* Hero */}
        {!embedded && (
        <div className="relative mb-10 overflow-hidden rounded-[2rem] border border-primary/15 bg-card/55 px-4 py-10 text-center shadow-[0_24px_80px_-50px_hsl(var(--primary)/0.35)] sm:px-8 md:py-14">
          <div className="pointer-events-none absolute left-1/2 top-0 h-40 w-80 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative mb-5 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
            <span aria-hidden="true">✨</span>
            {t("calc_hero_badge")}
          </div>
          <h1 className="relative mx-auto mb-5 max-w-4xl text-balance font-display text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl lg:text-6xl">
            {t("calc_hero_title")}
          </h1>
          <p className="relative mx-auto max-w-2xl text-base leading-7 text-muted-foreground md:text-lg md:leading-8">
            {t("calc_hero_desc")}
          </p>
          <div className="relative mt-6 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-muted-foreground sm:text-sm">
            <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5">{t("calc_hero_sim_full")}</span>
            <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5">{t("calc_hero_growth_full")}</span>
            <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5">{t("calc_hero_xai_full")}</span>
          </div>
        </div>
        )}

        <Link to="/loans" className="mb-8 flex min-h-11 items-center justify-center rounded-2xl border border-primary/30 bg-primary/5 px-5 text-center text-sm font-semibold text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{t("loan_calculator_link")}</Link>

        <nav aria-label={t("calc_sections")} className="mb-4 flex flex-wrap gap-2">
          {[["portfolio-lab", "portfolio_lab_title"], ["calc-prompt", "calc_box_title_what"], ["projection-workbench", "proj_title"], ["calc-dcf", "dcf_title"], ["calc-scratchpad", "calc_scratchpad"]].map(([id, label]) => <button key={id} type="button" onClick={() => document.getElementById(id)?.scrollIntoView({ block: "start" })} className="min-h-10 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted">{t(label)}</button>)}
        </nav>
        <PortfolioPromptLab />

        {/* Scenario Input */}
        <div id="calc-prompt" className="projection-surface relative mb-8 overflow-hidden rounded-3xl border border-primary/20 bg-card p-5 shadow-soft md:p-7">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent" />
          <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-sm" aria-hidden="true">✨</span>
                <h2 className="text-xl font-bold">{t("calc_box_title_what")}</h2>
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {t("calc_box_subtitle")}
              </p>
            </div>
            <span className="hidden items-center rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground md:inline-flex">
              {t("calc_natural_language")}
            </span>
          </div>

          <div className="relative rounded-2xl border border-border bg-background transition-all duration-200 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10">
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder={t("calc_box_placeholder")}
              aria-label={t("calc_aria_scenario")}
              className="min-h-40 w-full resize-none rounded-2xl bg-transparent p-5 pb-11 text-base leading-7 text-foreground placeholder:text-muted-foreground/60 outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
            <div className="pointer-events-none absolute bottom-3 start-4 text-xs text-muted-foreground">
              {t("calc_hint_natural")}
            </div>
          </div>

          {/* Example scenarios */}
          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-muted-foreground">
                {t("calc_try_example")}
              </p>
              <span className="text-xs text-muted-foreground">
                {t("calc_click_to_load")}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setInput(t("calc_example_growth_text"))}
                className="rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:translate-y-0"
              >
                {t("calc_example_growth_label")}
              </button>
              <button
                type="button"
                onClick={() => setInput(t("calc_example_goal_text"))}
                className="rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:translate-y-0"
              >
                {t("calc_example_goal_label")}
              </button>
              <button type="button" onClick={() => setInput(t("calc_example_explicit_text"))} className="min-h-11 rounded-full border border-border px-4 text-sm font-medium">{t("calc_example_explicit_label")}</button>
              <button
                type="button"
                onClick={() => setInput(t("calc_example_monthly_text"))}
                className="rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:translate-y-0"
              >
                {t("calc_example_monthly_label")}
              </button>
            </div>
          </div>

          {/* Currency selector */}
          <div className="mt-5">
            <label htmlFor="calculator-currency" className="mb-1.5 block text-xs font-medium text-muted-foreground">
              {t("calc_currency_label", "Currency")}
            </label>
            <select
              id="calculator-currency"
              value={currency}
              onChange={e => setCurrency(e.target.value)}
              className="min-h-11 rounded-xl border border-border bg-background px-3 py-2 text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {CURRENCIES.map(c => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.symbol} {language === "he" ? c.nameHe : c.name}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-muted-foreground">{t("calc_currency_selection_note")}</p>
          </div>

          {/* Bottom action row */}
          <div className="mt-7 flex flex-col gap-4 border-t border-border pt-5 md:flex-row md:items-center md:justify-between">
            <p className="max-w-xl text-sm leading-6 text-muted-foreground">
              {t("calc_disclaimer_full")}
            </p>
            <button
              type="button"
              onClick={calculate}
              disabled={!input.trim()}
              className="group w-full rounded-xl bg-primary px-8 py-3.5 font-bold text-primary-foreground shadow-lg shadow-primary/10 transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 md:w-auto"
            >
              <span className="inline-flex items-center gap-2">
                {t("calc_btn_run_full")}
                <span className="transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true">
                  🚀
                </span>
              </span>
            </button>
          </div>
        </div>

        {promptCap && <p role="status" className="my-3 text-sm">{t("calc_prompt_cap")}</p>}
        {/* Clarification (Phase 3C): shown when a follow-up lacks context */}
        {clarification && (
          <div
            role="status"
            className="mb-8 rounded-3xl border border-amber-300 bg-amber-50 p-5 text-sm font-medium leading-6 text-amber-900 md:p-6"
          >
            {clarification}
          </div>
        )}

        {/* Empty State */}
        {!scenario && (
          <div className="mb-8 rounded-3xl border border-border bg-card p-8 text-center md:p-12">
            <div className="mx-auto max-w-xl">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-2xl">
                📊
              </div>
              <h3 className="text-xl font-bold md:text-2xl">
                {t("calc_empty_state_title")}
              </h3>
              <p className="mt-3 text-base leading-7 text-muted-foreground md:text-lg">
                {t("calc_empty_state_subtitle")}
              </p>
            </div>
          </div>
        )}

        {/* Results */}
        {scenario && projection && (
          <div className="space-y-8">
            {source && <section className="rounded-2xl border border-border bg-muted/30 p-4 text-sm" aria-label={t("calc_source_title")} data-testid="calc-source">
              <h2 className="font-bold">{t("calc_source_title")}</h2>
              <ul className="mt-2 space-y-2"><li>{t("calc_mini_expected_return")}: <strong><bdi>{scenario.annualReturnPct}%</bdi></strong> · {t(`calc_source_${source.rate}`)}</li>
              <li>{t("calc_currency_label")}: <strong><bdi>{scenario.currency}</bdi></strong> · {t(`calc_source_${source.currency}`)}</li>
              <li>{t("proj_inflation")}: <strong><bdi>{DEFAULT_INFLATION_PCT}%</bdi></strong> · {t("calc_source_illustrative")}</li></ul>
              <p className="mt-3 text-xs text-muted-foreground">{t("calc_source_note")}</p>
            </section>}
            <InvestmentInsightCard
              finalBalance={projection.finalBalance}
              totalContributed={projection.totalContributed}
              growth={projection.growth}
              years={scenario.years}
              assetLabel={assetLabel}
              annualReturnPct={scenario.annualReturnPct}
              monthlyContribution={scenario.monthlyContribution}
              goal={scenario.goal}
              currency={scenario.currency}
            />

            {goalPlan && (
              <GoalPlannerCard
                targetAmount={goalPlan.targetAmount}
                currentAmount={scenario.initialInvestment}
                years={scenario.years}
                requiredMonthlyContribution={goalPlan.requiredMonthlyContribution}
                monthlyContribution={goalPlan.monthlyContribution}
                expectedFinalValue={goalPlan.expectedFinalValue}
                progressPercentage={goalPlan.progressPercentage}
                achievable={goalPlan.progressPercentage >= 100}
                gap={goalPlan.gap}
                currency={scenario.currency}
              />
            )}

            <AIExplanationCard
              initialInvestment={scenario.initialInvestment}
              monthlyContribution={scenario.monthlyContribution}
              years={scenario.years}
              annualReturnPct={scenario.annualReturnPct}
              assetLabel={assetLabel}
              riskProfile={aiInsight?.riskLevel}
              goal={scenario.goal}
              confidence={scenario.confidence}
              currency={scenario.currency}
            />

            {aiInsight && <AIInsightCard insight={aiInsight} />}

            <div className="rounded-3xl border border-border bg-card p-5 md:p-6">
              <h2 className="mb-5 text-xl font-bold md:text-2xl">
                {t("calc_chart_title_full")}
              </h2>
              <InvestmentGrowthChart data={projection.series} currency={scenario.currency} inflationPct={DEFAULT_INFLATION_PCT} targetAmount={scenario.targetAmount} />
            </div>

            {/* Scenario Understanding */}
            <div className="rounded-3xl border border-border bg-card p-5 md:p-6">
              <h2 className="mb-5 text-xl font-bold md:text-2xl">
                {t("calc_scenario_understood_title")}
              </h2>
              <div className="grid gap-4 md:grid-cols-4">
                <MiniCard
                  label={t("calc_mini_asset")}
                  value={assetLabel}
                />
                <MiniCard
                  label={t("calc_mini_expected_return")}
                  value={`${scenario.annualReturnPct}%`}
                />
                <MiniCard
                  label={t("calc_mini_horizon")}
                  value={t("calc_mini_horizon_value").replace("{years}", String(scenario.years))}
                />
                <MiniCard
                  label={t("calc_mini_goal")}
                  value={calculatorGoalLabel(scenario.goal, t)}
                />
              </div>
            </div>

            {/* Investment Insight */}
            <div className="rounded-3xl border border-border bg-card p-5 md:p-6">
              <h2 className="mb-5 text-xl font-bold md:text-2xl">
                {t("calc_insight_title_full")}
              </h2>
              <p className="text-base leading-8 text-muted-foreground md:text-lg">
                {t("calc_insight_intro")}{" "}
                <span className="font-bold text-foreground">{formatCurrency(scenario.initialInvestment, scenario.currency, language)}</span>
                {" "}{t("calc_insight_monthly_with")}{" "}
                <span className="font-bold text-foreground">{formatCurrency(scenario.monthlyContribution, scenario.currency, language)}</span>
                {" "}{t("calc_insight_future")}{" "}
                <span className="font-bold text-foreground">{formatCurrency(projection.finalBalance, scenario.currency, language)}</span>
              </p>
            </div>

            {/* Asset Comparison */}
            <div className="rounded-3xl border border-border bg-card p-5 md:p-6">
              <h2 className="mb-6 text-xl font-bold md:text-2xl">
                {t("calc_comparison_title_full")}
              </h2>
              <p className="mb-6 text-base leading-7 text-muted-foreground">
                {t("calc_comparison_subtitle_full")} {t("calc_comparison_assumptions_note")}
              </p>
              <button type="button" onClick={() => setComparisonRates({})} className="mb-4 min-h-10 rounded-lg border border-border px-3 text-sm font-medium">{t("calc_comparison_reset")}</button>
              <div className="grid gap-5 md:grid-cols-2" data-testid="calc-comparison">
                {comparison.map(asset => (
                  <div
                    key={asset.key}
                    className={`rounded-2xl border p-5 transition-all ${
                      asset.key === scenario.assetClassKey
                        ? "border-primary bg-primary/10"
                        : "border-border bg-background"
                    }`}
                  >
                     <h3 className="text-xl font-bold text-foreground">{t(asset.i18nKey, asset.label)}</h3>
                    <label className="mt-3 block text-sm font-medium text-muted-foreground">{t("calc_mini_expected_return")} (%)
                      <input dir="ltr" inputMode="decimal" value={asset.configured} onChange={(e) => { const value = e.target.value; setComparisonRates((p) => ({ ...p, [asset.key]: value })); }} aria-invalid={!asset.result} className="ms-2 min-h-10 w-20 rounded-lg border border-border bg-card px-2" />
                    </label>
                    {asset.result ? <>
                    <p className="mt-4 text-3xl font-bold tracking-tight text-foreground">
                      {formatCurrency(asset.result.finalBalance, scenario.currency, language)}
                    </p>
                    {comparisonScale > 0 && (() => {
                      const relativePercent = Math.min(100, Math.max(0, asset.result.finalBalance / comparisonScale * 100));
                      const relativeLabel = t("calc_comparison_relative_pct", "{percent}% of the highest simulated final value")
                        .replace("{percent}", new Intl.NumberFormat(language === "he" ? "he-IL" : "en-US", { maximumFractionDigits: 1 }).format(relativePercent));
                      return (
                        <div className="mt-4">
                          <div
                            role="img"
                            aria-label={`${t("calc_comparison_value_scale")}: ${t(asset.i18nKey, asset.label)} ${formatCurrency(asset.result.finalBalance, scenario.currency, language)}; ${relativeLabel}`}
                            className="h-3 overflow-hidden rounded-full bg-muted"
                            dir="ltr"
                          >
                            <div className="h-full rounded-full bg-primary" style={{ width: `${relativePercent}%` }} />
                          </div>
                          <p className="mt-1.5 text-xs text-muted-foreground" aria-hidden="true">{relativeLabel}</p>
                        </div>
                      );
                    })()}
                    <p className={`mt-3 text-base font-bold ${asset.result.growth < 0 ? "text-destructive" : "text-success"}`}>
                      {t("calc_comparison_profit")}{" "}
                      {formatCurrency(asset.result.growth, scenario.currency, language)}
                    </p>
                    </> : <p role="status" className="mt-3 text-sm text-destructive">{t("calc_comparison_bad_rate")}</p>}
                     {asset.key === scenario.assetClassKey && (
                       <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-primary">
                         {t("calc_comparison_selected", "Your selected scenario")}
                       </span>
                     )}
                  </div>
                ))}
              </div>
            </div>

            {/* Investment Summary */}
            <div className="rounded-3xl border border-border bg-card p-5 md:p-6">
              <h2 className="mb-5 text-xl font-bold md:text-2xl">
                {t("calc_summary_title_full")}
              </h2>
              <div className="grid gap-5 md:grid-cols-3">
                <InfoCard title={t("calc_summary_total_contributed")} value={formatCurrency(projection.totalContributed, scenario.currency, language)} />
                <InfoCard title={t("calc_summary_profit")} value={formatCurrency(projection.growth, scenario.currency, language)} />
                <InfoCard title={t("calc_summary_real_value")} value={formatCurrency(projection.realValueAfterInflation, scenario.currency, language)} />
              </div>
            </div>
          </div>
        )}
        <ProjectionWorkbench key={scenario ? JSON.stringify([scenario.initialInvestment, scenario.monthlyContribution, scenario.years, scenario.annualReturnPct, scenario.targetAmount]) : "default"} currency={scenario?.currency ?? currency} prefill={scenario ? { initial: String(scenario.initialInvestment), monthly: String(scenario.monthlyContribution), years: String(scenario.years), rate: String(scenario.annualReturnPct), inflation: String(DEFAULT_INFLATION_PCT), target: scenario.targetAmount ? String(scenario.targetAmount) : "" } : undefined} />
        <div id="calc-dcf" className="mt-8"><DcfCard /></div>
        <div id="calc-scratchpad" className="mt-8 px-4 pb-8 md:px-0"><ShowYourWork /></div>
      </main>
    </div>
  );
}

function InfoCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-background p-5">
      <p className="mb-2 text-sm font-medium text-muted-foreground">{title}</p>
      <p className="text-2xl font-bold tracking-tight text-foreground">{value}</p>
    </div>
  );
}

function MiniCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <p className="mb-2 text-sm font-medium leading-5 text-muted-foreground">{label}</p>
      <p className="text-base font-bold leading-6 text-foreground">{value}</p>
    </div>
  );
}
