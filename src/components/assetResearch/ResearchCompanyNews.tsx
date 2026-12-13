import { useEffect, useRef, useState } from "react";
import { ChatCompanyNewsCard } from "@/components/dashboard/ChatCompanyNewsCard";
import { useLanguage } from "@/context/languageContext";
import type { CompanyNewsResult } from "@/lib/copilot/companyDesk";
import { runInDomain } from "@/lib/intelligence/domains";

export function ResearchCompanyNews({ symbol }: { symbol: string }) {
  const { t } = useLanguage();
  const [result, setResult] = useState<CompanyNewsResult | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "unavailable">("idle");
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  async function load() {
    setState("loading");
    const response = await runInDomain<CompanyNewsResult>("news", "companynews", symbol).catch(() => null);
    if (!active.current) return;
    if (response?.ok) { setResult(response.result.value); setState("ready"); }
    else { setResult(null); setState("unavailable"); }
  }
  return <section className="rounded-2xl border border-border bg-card p-5" data-testid="research-company-news">
    <h3 className="font-bold">{t("research_news")} <bdi>({symbol})</bdi></h3>
    {state === "idle" && <p className="mt-2 text-sm text-muted-foreground">{t("research_news_scope")}</p>}
    {state === "loading" && <p className="mt-2 text-sm text-muted-foreground" role="status">{t("news_loading")}</p>}
    {state === "unavailable" && <p className="mt-2 text-sm text-muted-foreground" role="status">{t("research_news_none")}</p>}
    {(state === "idle" || state === "unavailable") && <button type="button" onClick={() => void load()} className="mt-2 min-h-11 font-semibold text-primary underline underline-offset-4">
      {t(state === "idle" ? "research_news_load" : "research_retry")}
    </button>}
    {result && <ChatCompanyNewsCard data={result} />}
  </section>;
}
