import { Link } from "react-router-dom";
import { TrendingDown, TrendingUp } from "lucide-react";
import { useLanguage } from "@/context/languageContext";
import type { QuoteResult } from "@/lib/copilot/companyDesk";

/** One verified provider quote, always with its source, freshness and own timestamp. Never simulated. */
export function ChatQuoteCard({ data }: { data: QuoteResult }) {
  const { t, language } = useLanguage();
  const he = language === "he";
  const up = (data.changePercent ?? 0) > 0;
  const down = (data.changePercent ?? 0) < 0;
  const cur = data.currency === "USD" ? "$" : data.currency ? `${data.currency} ` : "";
  return (
    <div className="mt-3 rounded-lg border border-border/70 bg-background/70 p-3 text-xs" data-testid="quote-card">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-bold" dir="ltr">{data.symbol} · {data.name}</span>
        <span className="font-mono text-base font-semibold" dir="ltr">{cur}{data.price.toLocaleString(he ? "he-IL" : "en-US", { maximumFractionDigits: 2 })}</span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-2">
        {data.changePercent !== null ? (
          <span className={`inline-flex items-center gap-1 font-semibold ${up ? "text-emerald-600 dark:text-emerald-400" : down ? "text-red-600 dark:text-red-400" : "text-muted-foreground"}`} dir="ltr">
            {up && <TrendingUp className="h-3 w-3" aria-hidden />}
            {down && <TrendingDown className="h-3 w-3" aria-hidden />}
            {data.changePercent > 0 ? "+" : ""}{data.changePercent.toFixed(2)}%
          </span>
        ) : <span />}
        <span className="text-[11px] text-muted-foreground" dir="ltr">{data.dataSource ?? "provider"} · {t(`copilot_freshness_${data.freshness}`, data.freshness)}</span>
      </div>
      {data.timestamp && (
        <p className="mt-1 text-[11px] text-muted-foreground" dir="ltr">
          {new Date(data.timestamp).toLocaleString(he ? "he-IL" : "en-US", { timeZone: "Asia/Jerusalem", dateStyle: "short", timeStyle: "short" })}
        </p>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">{he ? "נתון מספק חיצוני עם זמן עדכון משלו. לא שער מסחר בזמן אמת ולא המלצה." : "External provider figure with its own timestamp. Not a real-time trading quote or a recommendation."}</p>
      <Link to={`/research?symbol=${encodeURIComponent(data.symbol)}`} className="mt-2 inline-flex min-h-9 items-center font-semibold text-primary underline-offset-4 hover:underline">{he ? "לגרף ונתוני המניה" : "Chart and stock data"}</Link>
    </div>
  );
}
