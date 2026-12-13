import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Search, RefreshCw, GitCompareArrows, Bot, Database } from "lucide-react";
import { useLanguage } from "@/context/languageContext";
import { fetchMarketAssetBySymbol } from "@/lib/marketData";
import { researchAsset, type AssetResearch } from "@/lib/research/assetResearchEngine";
import { useAnalysis } from "@/context/useAnalysis";
import { indicatorLabel, researchCodeLabel } from "@/lib/research/researchLabels";
import { InvestmentDebateSection } from "./InvestmentDebateSection";
import { ScenarioBriefSection } from "./ScenarioBriefSection";
import { PersonaLensSection } from "./PersonaLensSection";
import { ResearchCompanyNews } from "./ResearchCompanyNews";
import { ResearchComparison } from "./ResearchComparison";
import { ResearchHistoryChart } from "./ResearchHistoryChart";

const unavailable = (language: string) => language === "he" ? "הנתונים אינם זמינים" : "Data unavailable";
const formattedTimestamp = (timestamp: string | null, language: string) => {
  if (!timestamp || !Number.isFinite(Date.parse(timestamp))) return unavailable(language);
  return new Date(timestamp).toLocaleString(language === "he" ? "he-IL" : "en-US", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jerusalem",
  });
};
export function AssetResearchView() {
  const { language, t } = useLanguage(); const { askCopilot } = useAnalysis();
  const initialSymbol = (useLocation().state as { symbol?: string } | null)?.symbol;
  const [query, setQuery] = useState(initialSymbol ?? "NVDA"); const [research, setResearch] = useState<AssetResearch | null>(null);
  const [loading, setLoading] = useState(false); const [error, setError] = useState(false);
  const [ai, setAi] = useState<{ status: "idle" | "loading" | "ready" | "error"; text?: string }>({ status: "idle" });
  const [comparing, setComparing] = useState(false);
  const revision = useRef(0);
  const pendingAsk = useRef<number | null>(null);
  useEffect(() => () => { revision.current += 1; }, []);

  async function load(event?: React.FormEvent) {
    event?.preventDefault();
    const requested = query.trim();
    if (!requested) return;
    const id = ++revision.current;
    setLoading(true); setError(false); setResearch(null); setComparing(false); setAi({ status: "idle" });
    try {
      const result = await researchAsset(requested, { fetchAsset: fetchMarketAssetBySymbol });
      if (id !== revision.current) return;
      if (!result) setError(true);
      else setResearch(result);
    } catch {
      if (id === revision.current) setError(true);
    } finally {
      if (id === revision.current) setLoading(false);
    }
  }

  async function ask() {
    if (!research || loading || pendingAsk.current === revision.current) return;
    const id = revision.current;
    pendingAsk.current = id;
    setAi({ status: "loading" });
    try {
      const prompt = language === "he" ? `ניתוח של ${research.symbol}` : `Analyze ${research.symbol}`;
      const turn = await askCopilot(prompt);
      const text = turn.response.text.trim();
      if (id === revision.current) setAi(text ? { status: "ready", text } : { status: "error" });
    } catch {
      if (id === revision.current) setAi({ status: "error" });
    } finally {
      if (pendingAsk.current === id) pendingAsk.current = null;
    }
  }
  return <div className="space-y-6">
    <form onSubmit={load} className="orbit-research-search flex flex-col gap-3 sm:flex-row" role="search">
      <label className="sr-only" htmlFor="asset-search">{t("research_search")}</label>
      <input id="asset-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("research_search_placeholder")} className="min-h-11 flex-1 rounded-xl border border-border bg-background px-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
      <button disabled={loading || !query.trim()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 font-bold text-primary-foreground disabled:opacity-50"><Search className="h-4 w-4" />{loading ? t("research_loading") : t("research_analyze")}</button>
    </form>
    {error && <div role="alert" className="flex items-center justify-between rounded-xl border border-destructive/30 bg-destructive/10 p-4"><span>{t("research_error")}</span><button onClick={() => load()} className="inline-flex items-center gap-2 underline"><RefreshCw className="h-4 w-4" />{t("research_retry")}</button></div>}
    {!research && !error && !loading && <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">{t("research_empty")}</div>}
    {research && <>
      <section className="orbit-quote rounded-2xl border border-border bg-card p-5 shadow-sm" aria-labelledby="asset-title">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm font-bold text-primary">{researchCodeLabel("asset", research.assetType as "stock" | "etf" | "fund" | "index" | "unknown", language)}</p><h2 id="asset-title" className="text-2xl font-extrabold">{research.name} <span dir="ltr">({research.symbol})</span></h2><p className="mt-2 text-xs text-muted-foreground"><Database className="me-1 inline h-3.5 w-3.5" />{researchCodeLabel("source", research.provenance.source, language)} · {t(`copilot_freshness_${research.provenance.freshness}`, research.provenance.freshness)} · <time dateTime={research.provenance.timestamp ?? undefined}>{formattedTimestamp(research.provenance.timestamp, language)}</time></p></div><div className="orbit-price text-end"><p className="text-3xl font-black tabular-nums" dir="ltr">{research.quote.price.toFixed(2)} {research.quote.currency ?? ""}</p>{research.quote.changeKnown ? <p className={research.quote.changePercent >= 0 ? "text-emerald-600" : "text-destructive"} dir="ltr">{research.quote.changePercent >= 0 ? "+" : ""}{research.quote.changePercent.toFixed(2)}%</p> : <p className="text-sm text-muted-foreground">{t("research_change_unavailable")}</p>}<p className="text-xs text-muted-foreground">{research.provenance.isMock ? t("research_simulated") : t("research_latest")}</p></div></div>
        <dl className="orbit-quote-facts mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">{[[t("research_previous"),research.quote.previousClose],[t("research_volume"),research.quote.volume?.toLocaleString(language === "he" ? "he-IL" : "en-US")],[t("research_status"),researchCodeLabel("status", research.quote.marketStatus as "open" | "closed" | "pre_market" | "after_hours" | "unknown", language)],[t("research_freshness"),t(`copilot_freshness_${research.provenance.freshness ?? "unavailable"}`, research.provenance.freshness)]].map(([label,value])=><div className="rounded-xl bg-muted/50 p-3" key={String(label)}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-bold" dir={typeof value === "number" ? "ltr" : undefined}>{value ?? unavailable(language)}</dd></div>)}</dl>
      </section>
      <section className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="orbit-chart-card min-w-0 rounded-2xl border border-border bg-card p-5"><h3 className="mb-4 text-lg font-bold">{t("research_history")}</h3><ResearchHistoryChart history={research.history} currency={research.quote.currency}/></div>
        <div className="rounded-2xl border border-border bg-card p-5"><h3 className="mb-4 text-lg font-bold">{t("research_indicators")}</h3><dl className="space-y-3">{Object.entries(research.indicators).map(([key,item])=><div key={key} className="flex items-center justify-between border-b border-border pb-2"><dt className="uppercase text-xs font-bold">{indicatorLabel(key, language)}</dt><dd dir="ltr">{item.status === "available" ? typeof item.value === "object" ? (item.value as { macd: number }).macd : item.value : unavailable(language)}</dd></div>)}</dl></div>
      </section>
      <section className="grid gap-4 md:grid-cols-2"><div className="rounded-2xl border border-border bg-card p-5"><h3 className="font-bold">{t("research_fundamentals")}</h3><p className="mt-2 text-sm text-muted-foreground">{unavailable(language)}. {t("research_no_fundamentals_provider")}</p></div><ResearchCompanyNews key={research.symbol} symbol={research.symbol} /></section>
      <ScenarioBriefSection key={research.symbol} research={research} />
      <PersonaLensSection key={`lens-${research.symbol}`} research={research} />
      <InvestmentDebateSection key={`debate-${research.symbol}`} research={research} />
      <section className="rounded-2xl border border-primary/20 bg-primary/5 p-5"><h3 className="flex items-center gap-2 font-bold"><Bot className="h-5 w-5" />{t("research_ai")}</h3><p className="mt-2 text-sm text-muted-foreground">{t("research_ai_boundary")}</p><div className="mt-4 flex flex-wrap gap-3"><button type="button" onClick={ask} disabled={ai.status === "loading"} className="rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground disabled:opacity-50">{t("research_ask")}</button><button type="button" aria-expanded={comparing} onClick={() => setComparing(value => !value)} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 font-bold"><GitCompareArrows className="h-4 w-4" />{t("research_compare")}</button></div>{comparing && <ResearchComparison primary={research} />}<div role="status" data-testid="research-copilot-status">{ai.status === "loading" && <p className="mt-4 text-sm text-muted-foreground">{t("research_ai_loading")}</p>}{ai.status === "error" && <p className="mt-4 text-sm text-muted-foreground">{t("research_ai_error")}</p>}{ai.status === "ready" && <p className="mt-4 rounded-xl bg-background p-4 text-sm leading-7" dir={language === "he" ? "rtl" : "ltr"}>{ai.text}</p>}</div></section>
    </>}
  </div>;
}
