// ---------------------------------------------------------------------------
// InvestED — Investment Growth Chart
// Portfolio Growth Visualization
// ---------------------------------------------------------------------------
import { useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { useLanguage } from "@/context/languageContext";
import { getCurrencyByCode } from "@/lib/currencies";

interface ProjectionPoint {
  year: number;
  balance: number;
  contributed: number;
}

interface Props {
  data: ProjectionPoint[];
  currency?: string;
  inflationPct?: number;
  targetAmount?: number | null;
}

export function InvestmentGrowthChart({ data, currency = "ILS", inflationPct, targetAmount }: Props) {
  const { t, language } = useLanguage();
  const [windowYears, setWindowYears] = useState<number | "all">("all");
  const [inRealTerms, setInRealTerms] = useState(false);
  const real = inRealTerms && inflationPct !== undefined;
  const realBalanceLabel = t("chart_real_balance");
  const balanceLabel = real ? realBalanceLabel : t("investment_chart_balance_label");
  const [showDataTable, setShowDataTable] = useState(false);
  const lastYear = data.at(-1)?.year ?? 0;
  const visibleData = useMemo(() => {
    const ranged = windowYears === "all" ? data : data.filter(point => point.year >= lastYear - windowYears);
    return real ? ranged.map((point) => ({ ...point, balance: point.balance / (1 + inflationPct! / 100) ** point.year })) : ranged;
  }, [data, lastYear, windowYears, real, inflationPct]);
  const chartGoal = !real && Number.isFinite(targetAmount) && targetAmount! > 0 ? targetAmount : null;
  const windows = [5, 10].filter(years => lastYear > years);

  const locale = language === "he" ? "he-IL" : "en-US";

  const currencyInfo = getCurrencyByCode(currency);

  function formatCurrency(value: number): string {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currencyInfo.currency,
      maximumFractionDigits: 0,
    }).format(value);
  }

  function formatAxisValue(value: number): string {
    const numericValue = Number(value);

    if (numericValue >= 1_000_000) {
      return `${currencyInfo.symbol}${(numericValue / 1_000_000).toFixed(1)}M`;
    }

    if (numericValue >= 1_000) {
      return `${currencyInfo.symbol}${Math.round(numericValue / 1_000)}K`;
    }

    return `${currencyInfo.symbol}${Math.round(numericValue)}`;
  }

  if (!data || data.length === 0) {
    return (
    <section
      dir={language === "he" ? "rtl" : "ltr"}
      className="
          mt-8
          rounded-3xl
          border
          border-border
          bg-card
          p-6
          shadow-soft
        "
      >
        <h2 className="text-2xl font-bold">
          {t("investment_chart_title", "📈 Investment Growth Over Time")}
        </h2>

        <p className="mt-2 text-sm text-muted-foreground">
          {t("investment_chart_empty", "Not enough data to display the growth chart.")}
        </p>
      </section>
    );
  }

  return (
    <section
      dir={language === "he" ? "rtl" : "ltr"}
      aria-label={t("investment_chart_aria", "Investment growth chart")}
      className="projection-surface mt-8 rounded-3xl border border-primary/20 bg-card p-4 shadow-soft sm:p-6"
    >
      <div className="mb-6">
        <h2 className="text-2xl font-bold">
          {t("investment_chart_title", "📈 Investment Growth Over Time")}
        </h2>

        <p className="mt-2 text-sm text-muted-foreground">
          {t("investment_chart_subtitle", "Comparison between the money contributed and the value accumulated from the investment over the years.")}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">{language === "he" ? "סימולציה לפי ההנחות שהוזנו, לא תשואה מובטחת" : "Simulation from entered assumptions, not guaranteed returns"}</p>
          {windows.length > 0 && <div role="group" aria-label={language === "he" ? "טווח שנות הסימולציה" : "Simulation year range"} className="inline-flex rounded-xl border border-border bg-background/80 p-1">
            {windows.map(years => <button type="button" key={years} aria-pressed={windowYears === years} onClick={() => setWindowYears(years)} className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-3 py-2 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${windowYears === years ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{years} {language === "he" ? "שנים" : "years"}</button>)}
            <button type="button" aria-pressed={windowYears === "all"} onClick={() => setWindowYears("all")} className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-3 py-2 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${windowYears === "all" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{language === "he" ? "הכול" : "All"}</button>
          </div>}
        </div>
        {inflationPct !== undefined && <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label={t("proj_display")}>
          {[false, true].map((mode) => <button key={String(mode)} type="button" aria-pressed={mode === real} onClick={() => setInRealTerms(mode)} className="min-h-11 min-w-11 rounded-lg border border-border px-3 text-xs font-semibold aria-pressed:border-primary aria-pressed:text-primary">{t(mode ? "proj_real" : "proj_nominal")}</button>)}
          {real && <p className="w-full text-xs text-muted-foreground">{t("chart_real_note")} <bdi>{inflationPct}%</bdi>.</p>}
        </div>}
        {chartGoal && <p className="mt-3 text-sm font-semibold text-muted-foreground">{t("chart_nominal_goal")} <bdi dir="ltr">{formatCurrency(chartGoal)}</bdi></p>}
        <button type="button" aria-expanded={showDataTable} aria-controls="projection-data-table" onClick={() => setShowDataTable(current => !current)} className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-primary/30 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          {showDataTable ? (language === "he" ? "הסתר נתונים" : "Hide data") : (language === "he" ? "הצג נתונים בטבלה" : "View data as table")}
        </button>
      </div>

      <div className="mb-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs font-medium text-foreground" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5"><span className="h-0 w-4 border-t-[3px] border-primary" />{balanceLabel}</span>
        {!real && <span className="inline-flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-secondary" />{t("investment_chart_contributed_label", "Total Contributions")}</span>}{chartGoal && <span className="inline-flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dotted border-amber-600" />{t("chart_goalline")}</span>}
      </div>
      <div className="h-[320px] w-full min-w-0 sm:h-[350px]" role="img" aria-label={`${t("investment_chart_aria", "Investment growth chart")}. ${language === "he" ? "שנים" : "Years"} ${visibleData[0]?.year ?? 0}–${visibleData.at(-1)?.year ?? 0}. ${t("investment_chart_end_balance", "Ending portfolio value")}: ${formatCurrency(visibleData.at(-1)?.balance ?? 0)}. ${real ? "" : `${t("investment_chart_end_contributed", "Ending total contributions")}: ${formatCurrency(visibleData.at(-1)?.contributed ?? 0)}. `}${real ? `${realBalanceLabel}. ` : ""}${chartGoal ? `${t("chart_nominal_goal")} ${formatCurrency(chartGoal)}. ` : ""}${t("investment_chart_simulation_note", "Simulated from entered assumptions, not guaranteed returns")}.`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={visibleData}
            margin={{
              top: 10,
              right: 10,
              left: 10,
              bottom: 10,
            }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              className="stroke-border"
            />

            <XAxis
              dataKey="year"
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              tickFormatter={(value) => `${value}`}
            />

            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tickFormatter={formatAxisValue}
              width={70}
            />

            <Tooltip
              wrapperStyle={{ maxWidth: "min(200px, 65vw)" }}
              formatter={(value, name) => [
                formatCurrency(Number(value)),
                name === "balance"
                  ? balanceLabel
                  : t("investment_chart_tooltip_contributed", "Total Contributions"),
              ]}
              labelFormatter={(label) => `${t("investment_chart_label_year", "Year")} ${label}`}
              contentStyle={{
                borderRadius: "12px",
                border: "1px solid hsl(var(--border))",
                backgroundColor: "hsl(var(--card))",
                color: "hsl(var(--foreground))",
                whiteSpace: "normal",
                overflowWrap: "anywhere",
                fontSize: "11px",
              }}
              labelStyle={{
                fontWeight: 600,
              }}
            />

            {chartGoal && <ReferenceLine y={chartGoal} stroke="#b45309" strokeDasharray="3 5" ifOverflow="extendDomain" />}
            <Line
              type="monotone"
              dataKey="balance"
              name="balance"
              stroke="hsl(var(--primary))"
              strokeWidth={3}
              dot={false}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />

            {!real && <Line
              type="monotone"
              dataKey="contributed"
              name="contributed"
              stroke="hsl(var(--secondary))"
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {showDataTable && <div id="projection-data-table" className="mt-4 max-h-80 overflow-auto rounded-xl border border-border" tabIndex={0}>
        <table className="w-full min-w-[340px] border-collapse text-sm tabular-nums">
          <caption className="sr-only">{language === "he" ? "ערכי הסימולציה לפי שנה, בהתאם לטווח הנבחר" : "Simulated annual values for the selected range"}</caption>
          <thead className="sticky top-0 bg-card"><tr className="border-b border-border text-start"><th scope="col" className="p-3 text-start">{t("investment_chart_label_year", "Year")}</th><th scope="col" className="p-3 text-end">{balanceLabel}</th>{!real && <th scope="col" className="p-3 text-end">{t("investment_chart_contributed_label", "Total Contributions")}</th>}</tr></thead>
          <tbody>{visibleData.map(point => <tr key={point.year} className="border-b border-border/50 last:border-0"><th scope="row" className="p-3 text-start font-semibold">{point.year}</th><td className="p-3 text-end" dir="ltr">{formatCurrency(point.balance)}</td>{!real && <td className="p-3 text-end" dir="ltr">{formatCurrency(point.contributed)}</td>}</tr>)}</tbody>
        </table>
      </div>}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-muted/30 p-4">
          <p className="text-sm text-muted-foreground">
            {balanceLabel}
          </p>

          <p className="mt-1 font-semibold">
            {real ? t("chart_real_balance_desc") : t("investment_chart_balance_desc", "The accumulated value including investment growth.")}
          </p>
        </div>

        {!real && <div className="rounded-2xl border border-border bg-muted/30 p-4">
          <p className="text-sm text-muted-foreground">
            {t("investment_chart_contributed_label", "Total Contributions")}
          </p>

          <p className="mt-1 font-semibold">
            {t("investment_chart_contributed_desc", "The money actually invested over the period.")}
          </p>
        </div>}
      </div>
    </section>
  );
}
