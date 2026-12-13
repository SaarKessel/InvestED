import { useState } from "react";
import { Layout } from "@/components/layout/Layout";
import { useLanguage } from "@/context/languageContext";
import { clearTraces, loadTraces, summarize } from "@/lib/intelligence/traceStore";

/** Observability: how recent questions on this device were answered. Reads the device-local trace log only; questions are stored as hashes, so none appear here. */
export default function SystemHealthPage() {
  const { language } = useLanguage();
  const he = language === "he";
  const [traces, setTraces] = useState(() => loadTraces());
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearResult, setClearResult] = useState<"ok" | "error" | null>(null);
  const sum = summarize(traces);
  const recent = [...traces].reverse().slice(0, 20);
  return (
    <Layout>
      <section className="container max-w-4xl py-10" dir={he ? "rtl" : "ltr"}>
        <h1 className="text-3xl font-extrabold">{he ? "בריאות המערכת" : "System health"}</h1>
        <p className="mt-3 text-muted-foreground">{he ? "יומן אבחון מקומי של תשובות אחרונות בדפדפן הזה. היומן שומר טביעת אצבע קצרה, לא את נוסח השאלה. זמן התגובה והבדיקה העצמית אינם מדד לזמינות השירות או לנכונות התשובה." : "Local diagnostics for recent answers in this browser. This log keeps a short fingerprint, not the question text. Its timing and self-check results do not measure service uptime or guarantee answer accuracy."}</p>
        {traces.length === 0 ? <p className="mt-6" data-testid="health-empty">{he ? "עדיין אין נתונים. שאלו שאלת מחקר מעמיק כדי לראות כאן תוצאות." : "No data yet. Ask a deep research question to see results here."}</p> : (
          <>
            <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4" data-testid="health-summary">
              <div className="rounded-xl border p-4"><dt className="text-xs text-muted-foreground">{he ? "תשובות" : "Answers"}</dt><dd className="text-2xl font-bold">{sum.count}</dd></div>
              <div className="rounded-xl border p-4"><dt className="text-xs text-muted-foreground">{he ? "עברו בדיקה עצמית" : "Passed self-check"}</dt><dd className="text-2xl font-bold">{Math.round((sum.okRate ?? 0) * 100)}%</dd></div>
              <div className="rounded-xl border p-4"><dt className="text-xs text-muted-foreground">{he ? "זמן חציוני (מ״ש)" : "Median time (ms)"}</dt><dd className="text-2xl font-bold">{sum.p50}</dd></div>
              <div className="rounded-xl border p-4"><dt className="text-xs text-muted-foreground">p95 (ms)</dt><dd className="text-2xl font-bold">{sum.p95}</dd></div>
            </dl>
            {Object.keys(sum.failures).length > 0 && <p className="mt-4 text-sm">{he ? "בדיקות שנכשלו: " : "Failed checks: "}{Object.entries(sum.failures).map(([k, v]) => `${k} (${v})`).join(", ")}</p>}
            <table className="mt-6 w-full text-sm">
              <thead><tr className="text-start"><th className="p-2 text-start">{he ? "זמן" : "Time"}</th><th className="p-2 text-start">{he ? "מסלול" : "Route"}</th><th className="p-2 text-start">ms</th><th className="p-2 text-start">{he ? "תוצאה" : "Result"}</th></tr></thead>
              <tbody>{recent.map((t, i) => <tr key={i} className="border-t"><td className="p-2">{new Date(t.at).toLocaleString(he ? "he-IL" : "en-US")}</td><td className="p-2">{t.route}</td><td className="p-2">{t.ms}</td><td className="p-2">{t.ok ? (he ? "עבר" : "passed") : t.failedChecks.join(", ")}</td></tr>)}</tbody>
            </table>
            <button type="button" onClick={() => { setConfirmClear(true); setClearResult(null); }} disabled={confirmClear} className="mt-6 rounded-xl border border-destructive/40 px-4 py-2 text-sm font-bold text-destructive disabled:opacity-50">{he ? "ניקוי יומן האבחון…" : "Clear local diagnostics…"}</button>
            {confirmClear && <div className="mt-3 rounded-xl border p-4" data-testid="health-clear-confirm">
              <p className="text-sm">{he ? "למחוק את יומן האבחון מהדפדפן הזה? שיחות ונתונים אחרים לא יימחקו." : "Clear the diagnostics log in this browser? This does not delete chats or other data."}</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button type="button" autoFocus onClick={() => setConfirmClear(false)} className="rounded-lg border px-3 py-2 text-sm">{he ? "ביטול" : "Cancel"}</button>
                <button type="button" onClick={() => {
                  if (clearTraces()) { setTraces([]); setClearResult("ok"); }
                  else setClearResult("error");
                  setConfirmClear(false);
                }} className="rounded-lg border border-destructive/40 px-3 py-2 text-sm font-bold text-destructive">{he ? "מחיקת יומן האבחון" : "Delete diagnostics log"}</button>
              </div>
            </div>}
          </>
        )}
        <p role="status" className="mt-4 text-sm">{clearResult === "ok" ? (he ? "יומן האבחון המקומי נמחק." : "Local diagnostics cleared.") : clearResult === "error" ? (he ? "לא ניתן היה לאמת את המחיקה. היומן עדיין מוצג." : "Deletion could not be confirmed. The log is still shown.") : null}</p>
      </section>
    </Layout>
  );
}
