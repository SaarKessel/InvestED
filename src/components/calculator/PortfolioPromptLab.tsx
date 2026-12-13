import { useState, type FormEvent } from "react";
import { ChartPie, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/context/languageContext";
import { analyzePortfolio, ASSETS, parsePortfolioPrompt, STRESS, type LabIssue, type PortfolioDraft } from "@/lib/portfolio/promptLab";

const COLORS = { stocks: "bg-blue-600", bonds: "bg-teal-600", cash: "bg-amber-600", other: "bg-violet-600" };
export default function PortfolioPromptLab() {
  const { t, language } = useLanguage();
  const [prompt, setPrompt] = useState("");
  const [draft, setDraft] = useState<PortfolioDraft | null>(null);
  const [issue, setIssue] = useState<LabIssue | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const out = draft && confirmed ? analyzePortfolio(draft) : null;
  const locale = language === "he" ? "he-IL" : "en-US";
  const money = (value: number) => draft && <bdi dir="ltr">{draft.currency}{" "}{new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)}</bdi>;
  const pct = (value: number) => <bdi dir="ltr">{new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(value / 100)}</bdi>;
  const update = (value: string) => { setPrompt(value); setConfirmed(false); setDraft(null); setIssue(null); };
  const parse = (event: FormEvent) => { event.preventDefault(); const result = parsePortfolioPrompt(prompt); setConfirmed(false); setDraft(result.ok ? result.draft : null); setIssue(result.ok ? null : result.issue); };
  return <section id="portfolio-lab" aria-labelledby="portfolio-lab-title" className="mb-8 scroll-mt-4 rounded-3xl border border-primary/20 bg-card p-4 shadow-soft sm:p-6" data-testid="portfolio-lab">
    <header className="mb-4">
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-primary"><ChartPie className="h-4 w-4" aria-hidden="true"/>{t("portfolio_lab_tag")}</p>
      <h2 id="portfolio-lab-title" className="text-xl font-bold sm:text-2xl">{t("portfolio_lab_title")}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("portfolio_lab_intro")}</p>
    </header>
    <form onSubmit={parse} className="space-y-3">
      <label className="block text-sm font-semibold" htmlFor="portfolio-lab-input">{t("portfolio_lab_input")}</label>
      <textarea id="portfolio-lab-input" className="min-h-24 w-full rounded-2xl border border-border bg-background px-3 py-2.5 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" value={prompt} onChange={(event) => update(event.target.value)} maxLength={500} aria-describedby="portfolio-lab-example" />
      <p id="portfolio-lab-example" className="text-xs leading-relaxed text-muted-foreground">{t("portfolio_lab_example")}</p>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={() => update(t("portfolio_lab_example"))} className="min-h-10 rounded-xl border border-border px-3 text-sm font-semibold hover:bg-muted">{t("portfolio_lab_fill")}</button><button type="submit" disabled={!prompt.trim()} className="min-h-10 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">{t("portfolio_lab_review")}</button></div>
    </form>
    {issue && <p role="status" className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">{t(`portfolio_lab_issue_${issue}`)}</p>}
    {draft && <div className="mt-5 rounded-2xl border border-border bg-muted/30 p-4">
      <h3 className="font-bold">{t("portfolio_lab_parsed")}</h3><p className="mt-2 text-sm">{t("portfolio_lab_capital")} <strong>{money(draft.amount)}</strong></p>
      <ul className="mt-2 flex flex-wrap gap-2">{ASSETS.filter((key) => draft.weights[key] > 0).map((key) => <li key={key} className="rounded-lg border border-border bg-card px-2.5 py-1 text-sm">{t(`portfolio_lab_${key}`)} {pct(draft.weights[key])}</li>)}</ul>
      {!confirmed && <button type="button" onClick={() => setConfirmed(true)} className="mt-3 min-h-10 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground">{t("portfolio_lab_analyze")}</button>}
    </div>}
    {out && <div className="mt-5 space-y-4" data-testid="portfolio-lab-output">
      <div className="flex h-3 overflow-hidden rounded-full bg-muted" aria-hidden="true">{out.positions.map((p) => <span key={p.key} className={COLORS[p.key]} style={{ width: `${p.pct}%` }} />)}</div>
      <dl className="grid gap-2 sm:grid-cols-2">{out.positions.map((p) => <div key={p.key} className="min-w-0 rounded-xl border border-border p-3"><dt className="flex items-center gap-2 text-sm text-muted-foreground"><span className={`h-2.5 w-2.5 rounded-full ${COLORS[p.key]}`} aria-hidden="true"/>{t(`portfolio_lab_${p.key}`)} {pct(p.pct)}</dt><dd className="mt-1 break-words text-lg font-bold">{money(p.amount)}</dd></div>)}</dl>
      <section className="rounded-2xl border border-border bg-muted/30 p-4" aria-label={t("portfolio_lab_bot")}>
        <h3 className="flex items-center gap-2 font-bold"><ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true"/>{t("portfolio_lab_bot")}</h3>
        <p className="mt-2 text-sm leading-relaxed">{out.positions.some((x) => x.key !== out.largest.key && x.pct === out.largest.pct) ? <>{t("portfolio_lab_tie")} <strong>{pct(out.largest.pct)}</strong></> : <>{t("portfolio_lab_largest")} <strong>{t(`portfolio_lab_${out.largest.key}`)} ({pct(out.largest.pct)})</strong>.</>} {t(out.largest.pct >= 60 ? "portfolio_lab_concentrated" : "portfolio_lab_diversification")}</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">{out.scenarios.map((s) => <li key={s.key} className="rounded-xl border border-border bg-card p-3 text-sm"><p className="font-semibold">{t(`portfolio_lab_stress_${s.key}`)}</p><p className="mt-1">{t("portfolio_lab_change")} <strong>{pct(s.pct)}</strong></p><p className="mt-1">{t("portfolio_lab_end")} <strong>{money(s.ending)}</strong></p></li>)}</ul>
        <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">{t("portfolio_lab_assumptions")}</summary><p className="mt-2 leading-relaxed text-muted-foreground">{t("portfolio_lab_method")}</p><ul className="mt-2 list-disc space-y-1 ps-5">{out.scenarios.map((s) => <li key={s.key}>{t(`portfolio_lab_stress_${s.key}`)}: {ASSETS.map((k) => <span key={k} className="me-2 inline-block">{t(`portfolio_lab_${k}`)} {pct(STRESS[s.key][k])}</span>)}</li>)}</ul></details>
      </section>
    </div>}
    <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{t("portfolio_lab_disclaimer")}</p>
  </section>;
}
