import { useState } from "react";
import { useLanguage } from "@/context/languageContext";
import { DEFAULT_FIELDS, evaluateProjection, type ProjectionFields } from "@/lib/analytics/projectionWorkbench";
import { formatCurrency } from "@/lib/format";

export function ProjectionWorkbench({ currency, prefill }: { currency: string; prefill?: ProjectionFields }) {
  const { t, language } = useLanguage();
  const [fields, setFields] = useState<ProjectionFields>(() => prefill ?? DEFAULT_FIELDS);
  const [real, setReal] = useState(false);
  const data = evaluateProjection(fields, currency);
  const money = (value: number) => <bdi dir="ltr">{formatCurrency(value, currency, language)}</bdi>;
  return <section id="projection-workbench" aria-labelledby="projection-workbench-title" className="my-8 scroll-mt-3 rounded-3xl border border-primary/20 bg-card p-4 sm:p-6">
    <h2 id="projection-workbench-title" className="text-xl font-bold">{t("proj_title")}</h2>
    <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">{t("proj_intro")}</p>
    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">{(Object.keys(DEFAULT_FIELDS) as (keyof ProjectionFields)[]).map((key) => <label key={key} className="min-w-0 text-sm font-semibold">{t(`proj_${key}`)}<input dir="ltr" inputMode={key === "years" ? "numeric" : "decimal"} value={fields[key]} onChange={(e) => setFields((prev) => ({ ...prev, [key]: e.target.value }))} className="mt-1 block min-h-10 w-full min-w-0 rounded-xl border border-border bg-background px-3 font-normal" /></label>)}</div>
    {data ? <>
      <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label={t("proj_display")}>
        {([false, true] as const).map((mode) => <button type="button" key={String(mode)} aria-pressed={mode === real} onClick={() => setReal(mode)} className={`min-h-10 rounded-xl border px-3 text-xs font-semibold ${mode === real ? "border-primary bg-primary/10 text-primary" : "border-border"}`}>{t(mode ? "proj_real" : "proj_nominal")}</button>)}
      </div>
      <dl className="mt-3 grid gap-2 sm:grid-cols-3">{data.variants.map((variant, i) => <div key={i} className="rounded-xl border border-border p-3"><dt className="text-xs text-muted-foreground">{t(`proj_variant_${i}`)} · <bdi dir="ltr">{variant.rate}%</bdi></dt><dd className="mt-1 text-lg font-bold">{money(real ? variant.projection.realValueAfterInflation : variant.projection.finalBalance)}</dd></div>)}</dl>
      {data.goal && <p className="mt-3 rounded-xl bg-muted/50 p-3 text-sm">{t("proj_goal_monthly")} <strong>{money(data.goal.requiredMonthlyContribution)}</strong>. {t("proj_goal_gap")} <strong>{money(data.goal.gap)}</strong>.</p>}
    </> : <p className="mt-3 rounded-xl border border-amber-500/40 p-3 text-sm" role="status">{t("proj_invalid")}</p>}
    <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t("proj_limit")}</p>
  </section>;
}
