// Saved research workspace card: the same reported metrics, definitions and
// span for two to four companies, each figure linked to its filing. A saved
// snapshot reopens from a link; refreshing marks changed cells instead of
// silently replacing the original numbers.
import { useMemo, useState } from "react";
import { Check, Clipboard, ExternalLink, RefreshCw, X } from "lucide-react";
import { useLanguage } from "@/context/languageContext";
import { EARNINGS_METRIC_LABEL, formatEarningsValue } from "@/lib/copilot/earningsDesk";
import { EARNINGS_COMPANIES } from "@/lib/sec/earningsCompanies";
import { COMPARE_ALL_METRICS, diffComparison, loadComparison, type CompareCell, type CompareResult } from "@/lib/sec/compareDesk";
import { encodeSnapshot } from "@/lib/sec/compareSnapshot";

const STORE_KEY = "ie.savedComparisons.v1";
const METRIC_ORDER = COMPARE_ALL_METRICS;

type Dict = { en: string; he: string };
const T: Record<string, Dict> = {
  title: { en: "Filings comparison", he: "השוואת דוחות" },
  spanFy: { en: "Latest fiscal year for each company", he: "שנת הכספים האחרונה של כל חברה" },
  spanQ: { en: "Latest standalone reported quarter for each company", he: "הרבעון האחרון שדווח בנפרד של כל חברה" },
  checked: { en: "Checked", he: "נבדק" },
  calculated: { en: "Calculated", he: "מחושב" },
  noFigure: { en: "No verified figure", he: "אין נתון מאומת" },
  "ytd-only": { en: "Only a year-to-date figure in the covered SEC data, not a standalone quarter", he: "בנתוני ה־SEC שבכיסוי יש רק נתון מצטבר מתחילת השנה, לא נתון לרבעון בנפרד" },
  "annual-covers-quarter": { en: "No standalone quarter in the covered SEC data; the latest filing is the annual report", he: "אין נתון נפרד לרבעון בנתוני ה־SEC שבכיסוי; הדוח העדכני הוא הדוח השנתי" },
  "metric-absent": { en: "This metric is not reported for this company in the covered SEC data", he: "המדד הזה לא מדווח עבור החברה בנתוני ה־SEC שבכיסוי" },
  "unavailable": { en: "SEC data temporarily unavailable; try again later", he: "נתוני ה־SEC לא זמינים זמנית; נסו שוב מאוחר יותר" },
  "margin-not-computed": { en: "Not computed: an input above has no verified figure", he: "לא חושב: לאחד המרכיבים אין נתון מאומת" },
  filing: { en: "SEC filing", he: "לדוח ב־SEC" },
  save: { en: "Save comparison", he: "שמירת ההשוואה" },
  saved: { en: "Saved, link copied", he: "נשמר, הקישור הועתק" },
  export: { en: "Copy summary with sources", he: "העתקת סיכום עם מקורות" },
  exported: { en: "Copied", he: "הועתק" },
  snapshotBanner: { en: "Saved snapshot. The figures below are the original ones from the check date, not live data.", he: "תמונת מצב שמורה. המספרים למטה הם המקוריים מתאריך הבדיקה, לא נתונים חיים." },
  refresh: { en: "Refresh against current data", he: "רענון מול נתונים עדכניים" },
  refreshing: { en: "Checking…", he: "בודקת…" },
  noChanges: { en: "No figure, period or filing changed since the snapshot.", he: "אף מספר, תקופה או דוח לא השתנו מאז תמונת המצב." },
  changesFound: { en: "Changed since the snapshot (highlighted):", he: "השתנה מאז תמונת המצב (מסומן):" },
  close: { en: "Close snapshot", he: "סגירת תמונת המצב" },
  loadFailed: { en: "Could not load current SEC data right now. The saved snapshot is unchanged.", he: "לא הצלחתי לטעון עכשיו את נתוני ה־SEC העדכניים. תמונת המצב לא השתנתה." },
};
/** Compact cell labels for each known refusal reason; the full sentence stays
 * available in the expandable detail. Unknown or legacy reasons get noFigure. */
const REASON_SHORT: Record<string, { en: string; he: string }> = {
  "ytd-only": { en: "Year-to-date only", he: "נתון מצטבר בלבד" },
  "annual-covers-quarter": { en: "No standalone quarter", he: "אין רבעון נפרד" },
  "metric-absent": { en: "Not in covered data", he: "לא בנתוני הכיסוי" },
  "unavailable": { en: "Temporarily unavailable", he: "לא זמין זמנית" },
  "margin-not-computed": { en: "Not computed", he: "לא חושב" },
};

function cellText(cell: CompareCell, he: boolean, locale: string): { main: string; sub: string; detail?: string; accn?: string; url?: string; computed?: boolean } {
  if (cell.status !== "ok") {
    const lang = he ? "he" : "en";
    const keyed = (T as Record<string, { en: string; he: string }>)[cell.reason];
    const short = REASON_SHORT[cell.reason];
    return { main: "—", sub: short ? short[lang] : T.noFigure[lang], detail: keyed && short ? keyed[lang] : undefined };
  }
  const period = he ? `הסתיימה ב־${cell.period.end}` : `ended ${cell.period.end}`;
  if ("marginPct" in cell) return { main: `${cell.marginPct.toLocaleString(locale)}%`, sub: period, accn: cell.citation.accn, url: cell.citation.url, computed: true };
  return { main: formatEarningsValue(cell.value, cell.unit, he), sub: period, accn: cell.citation.accn, url: cell.citation.url };
}

function exportText(data: CompareResult, he: boolean): string {
  const lang = he ? "he" : "en";
  const lines = data.tickers.map((t) => {
    const company = EARNINGS_COMPANIES.find((c) => c.ticker === t);
    const name = company?.name[lang] ?? t;
    const parts = METRIC_ORDER.map((m) => {
      const cell = data.cells[m]?.[t];
      if (!cell || cell.status !== "ok") return null;
      const label = EARNINGS_METRIC_LABEL[m as keyof typeof EARNINGS_METRIC_LABEL][lang];
      const value = "marginPct" in cell ? `${cell.marginPct}% (${T.calculated[lang]})` : formatEarningsValue(cell.value, cell.unit, he);
      return `${label}: ${value} (${cell.period.end}) ${cell.citation.url}`;
    }).filter(Boolean);
    return `${name} (${t})\n${parts.join("\n")}`;
  });
  const header = `${T.title[lang]} · ${data.span === "fy" ? T.spanFy[lang] : T.spanQ[lang]} · ${T.checked[lang]} ${data.generatedAt}`;
  return `${header}\n${lines.join("\n\n")}\n${he ? "המקור: SEC EDGAR, נתונים כפי שהוגשו. לא ייעוץ." : "Source: SEC EDGAR, figures as filed. Not advice."}`;
}

export function ChatSecComparisonCard({ data, diff, readOnly = false }: { data: CompareResult; diff?: Record<string, { before: CompareCell; after: CompareCell }>; readOnly?: boolean }) {
  const { language } = useLanguage();
  const he = language === "he";
  const lang = he ? "he" : "en";
  const locale = he ? "he-IL" : "en-US";
  const [savedState, setSavedState] = useState<"" | "saved" | "copied">("");
  const save = async () => {
    try {
      const list = JSON.parse(localStorage.getItem(STORE_KEY) ?? "[]") as { savedAt: string; data: CompareResult }[];
      list.unshift({ savedAt: new Date().toISOString(), data });
      localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, 20)));
      const link = `${location.origin}${location.pathname}#comparison=${encodeSnapshot(data)}`;
      await navigator.clipboard.writeText(link);
      setSavedState("saved");
    } catch { setSavedState(""); }
  };
  const doExport = async () => {
    try {
      await navigator.clipboard.writeText(exportText(data, he));
      setSavedState("copied");
    } catch { setSavedState(""); }
  };
  return (
    <div className="mt-3 rounded-lg border border-border/70 bg-background/70 p-3 text-xs" data-testid="sec-comparison-card">
      <p className="font-semibold">{T.title[lang]} · <span dir="ltr">{data.tickers.join(" · ")}</span></p>
      <p className="mt-0.5 text-muted-foreground">{data.span === "fy" ? T.spanFy[lang] : T.spanQ[lang]} · {T.checked[lang]} <bdi dir="ltr">{data.generatedAt}</bdi></p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-start">
          <thead>
            <tr className="text-muted-foreground">
              <th scope="col" className="pb-1 text-start font-medium">{he ? "מדד" : "Metric"}</th>
              {data.tickers.map((t) => <th key={t} scope="col" className="pb-1 text-end font-medium" dir="ltr">{t}</th>)}
            </tr>
          </thead>
          <tbody>
            {METRIC_ORDER.map((m) => (
              <tr key={m} className="border-t border-border/50">
                <th scope="row" className="py-1 text-start font-medium">{EARNINGS_METRIC_LABEL[m as keyof typeof EARNINGS_METRIC_LABEL][lang]}</th>
                {data.tickers.map((t) => {
                  const cell = data.cells[m]?.[t];
                  if (!cell) return <td key={t} className="py-1 text-end">—</td>;
                  const v = cellText(cell, he, locale);
                  const changed = !!diff?.[`${m}:${t}`];
                  return (
                    <td key={t} className={`py-1 text-end align-top ${changed ? "rounded bg-amber-500/15 ring-1 ring-amber-500/50" : ""}`} data-changed={changed || undefined}>
                      <span className="font-mono" dir="ltr">{v.main}</span>
                      {v.computed && <span className="ms-1 rounded bg-muted px-1 text-[10px]">{T.calculated[lang]}</span>}
                      {v.detail ? (
                        <details className="text-[10px] text-muted-foreground" dir="auto">
                          <summary className="cursor-pointer whitespace-nowrap underline decoration-dotted underline-offset-2">{v.sub}</summary>
                          <span className="mt-0.5 block min-w-48 max-w-64">{v.detail}</span>
                        </details>
                      ) : (
                        <span className="block text-[10px] text-muted-foreground" dir="auto">{v.sub}</span>
                      )}
                      {v.url && <a href={v.url} target="_blank" rel="noreferrer" className="text-[10px] text-primary underline">{T.filing[lang]}</a>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!readOnly && (
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={save} className="orbit-turn-action" aria-label={T.save[lang]}>{savedState === "saved" ? <Check className="h-3 w-3" /> : <Clipboard className="h-3 w-3" />}{savedState === "saved" ? T.saved[lang] : T.save[lang]}</button>
          <button type="button" onClick={doExport} className="orbit-turn-action" aria-label={T.export[lang]}>{savedState === "copied" ? <Check className="h-3 w-3" /> : <ExternalLink className="h-3 w-3" />}{savedState === "copied" ? T.exported[lang] : T.export[lang]}</button>
        </div>
      )}
    </div>
  );
}

/** Reopened saved snapshot: original figures plus an explicit refresh that marks what changed. */
export function SavedComparisonPanel({ snapshot, onClose }: { snapshot: CompareResult; onClose: () => void }) {
  const { language } = useLanguage();
  const he = language === "he";
  const lang = he ? "he" : "en";
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [diff, setDiff] = useState<Record<string, { before: CompareCell; after: CompareCell }> | null>(null);
  const [fresh, setFresh] = useState<CompareResult | null>(null);
  const refresh = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const companies = snapshot.tickers.map((t) => EARNINGS_COMPANIES.find((c) => c.ticker === t)).filter((c): c is NonNullable<typeof c> => Boolean(c));
      const result = await loadComparison({ companies, span: snapshot.span, explicitSpan: true });
      if (!result) { setFailed(true); return; }
      setFresh(result);
      setDiff(diffComparison(snapshot, result));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const changedLabels = useMemo(() => !diff ? [] : Object.keys(diff).map((k) => {
    const [m, t] = k.split(":");
    return `${EARNINGS_METRIC_LABEL[m as keyof typeof EARNINGS_METRIC_LABEL][lang]} · ${t}`;
  }), [diff, lang]);
  return (
    <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-3" data-testid="saved-comparison-panel">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold">{T.snapshotBanner[lang]}</p>
        <button type="button" onClick={onClose} className="orbit-turn-action" aria-label={T.close[lang]}><X className="h-3 w-3" />{T.close[lang]}</button>
      </div>
      <ChatSecComparisonCard data={fresh ?? snapshot} diff={diff ?? undefined} readOnly />
      <div className="mt-2">
        <button type="button" onClick={refresh} disabled={busy} className="orbit-turn-action" aria-label={T.refresh[lang]}><RefreshCw className={`h-3 w-3 ${busy ? "animate-spin" : ""}`} />{busy ? T.refreshing[lang] : T.refresh[lang]}</button>
        {failed && <p className="mt-1 text-xs text-muted-foreground">{T.loadFailed[lang]}</p>}
        {diff && Object.keys(diff).length === 0 && <p className="mt-1 text-xs text-muted-foreground">{T.noChanges[lang]}</p>}
        {diff && Object.keys(diff).length > 0 && <p className="mt-1 text-xs font-medium">{T.changesFound[lang]} <span dir="ltr">{changedLabels.join(", ")}</span></p>}
      </div>
    </div>
  );
}
