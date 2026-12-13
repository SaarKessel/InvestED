import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/context/languageContext";
import { fetchMarketAssetBySymbol } from "@/lib/marketData";
import { resolveAssetSymbol } from "@/lib/market/symbolResolution";
import { researchAsset, type AssetResearch } from "@/lib/research/assetResearchEngine";
import { researchCodeLabel } from "@/lib/research/researchLabels";

export function ResearchComparison({ primary }: { primary: AssetResearch }) {
  const { language, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [second, setSecond] = useState<AssetResearch | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "same" | "error">("idle");
  const request = useRef(0);
  useEffect(() => () => { request.current += 1; }, []);

  async function compare(event: React.FormEvent) {
    event.preventDefault();
    const id = ++request.current;
    setSecond(null);
    const symbol = resolveAssetSymbol(query)?.symbol;
    if (!symbol || symbol === primary.symbol) { setStatus(symbol ? "same" : "error"); return; }
    setStatus("loading");
    try {
      const result = await researchAsset(symbol, { fetchAsset: fetchMarketAssetBySymbol });
      if (request.current !== id) return;
      setSecond(result);
      setStatus(result ? "idle" : "error");
    } catch { if (request.current === id) setStatus("error"); }
  }

  const missing = t("research_comparison_missing");
  const values = (asset: AssetResearch) => {
    const { quote, indicators, provenance } = asset;
    const he = language === "he";
    const stamp = provenance.timestamp && Number.isFinite(Date.parse(provenance.timestamp))
      ? new Intl.DateTimeFormat(he ? "he-IL" : "en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jerusalem" }).format(new Date(provenance.timestamp)) : missing;
    return [
      <><bdi>{quote.price.toFixed(2)}{quote.currency ? ` ${quote.currency}` : ""}</bdi>{provenance.isMock && <span className="block text-muted-foreground">{t("research_simulated")}</span>}</>,
      quote.changeKnown ? <bdi>{quote.changePercent.toFixed(2)}%</bdi> : missing,
      indicators.rsi14.value == null ? missing : <bdi>{indicators.rsi14.value.toFixed(2)}</bdi>,
      indicators.volatilityPct.value == null ? missing : <bdi>{indicators.volatilityPct.value.toFixed(2)}%</bdi>,
      <><bdi>{researchCodeLabel("source", provenance.source, language)}</bdi> · {t(`copilot_freshness_${provenance.freshness}`, provenance.freshness)}<br/><bdi>{stamp}</bdi></>,
    ];
  };
  const columns = second ? [values(primary), values(second)] : [];
  return <div className="mt-4 space-y-3 rounded-xl bg-background p-3" data-testid="research-comparison">
    <form onSubmit={compare} className="flex flex-wrap items-end gap-2" aria-label={t("research_compare")}>
      <div className="min-w-0 flex-1"><label htmlFor="research-comparison-symbol" className="text-sm font-bold">{t("research_comparison_second")}</label><input id="research-comparison-symbol" autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder={t("research_search_placeholder")} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3" /></div>
      <button disabled={!query.trim() || status === "loading"} className="min-h-11 rounded-lg border border-primary px-3 text-sm font-bold text-primary disabled:opacity-50">{t("research_comparison_run")}</button>
    </form>
    <p className="text-xs text-muted-foreground">{t("research_comparison_scope")}</p>
    <div role="status" className="text-sm text-muted-foreground">{status === "loading" ? t("research_loading") : status === "error" ? t("research_error") : status === "same" ? t("research_comparison_same") : null}</div>
    {second && <table className="w-full table-fixed border-collapse text-start text-xs sm:text-sm">
      <caption className="sr-only">{t("research_compare")}</caption>
      <thead><tr><th scope="col" className="p-2 text-start">{t("research_comparison_metric")}</th>{[primary, second].map(asset => <th key={asset.symbol} scope="col" className="break-words p-2 text-start"><bdi>{asset.symbol}</bdi></th>)}</tr></thead>
      <tbody>{["research_latest", "research_comparison_change", "research_comparison_rsi", "research_comparison_volatility", "research_comparison_source"].map((key, i) => <tr key={key} className="border-t border-border"><th scope="row" className="break-words p-2 text-start font-medium">{t(key)}</th>{columns.map((column, j) => <td key={j} className="break-words p-2 align-top">{column[i]}</td>)}</tr>)}</tbody>
    </table>}
  </div>;
}
