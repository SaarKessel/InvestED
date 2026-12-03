import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/context/languageContext";
import { Spreadsheet } from "@/features/gapsheet/components/Spreadsheet";
import type { WorkbookState } from "@/features/gapsheet/types/workbook";
import type { Action } from "@/features/gapsheet/types/actions";
import type { Explanation } from "@/features/gapsheet/types/ai";
import { newWorkbook } from "@/features/gapsheet/lib/workbook/sample";
import { parseInput, setCells } from "@/features/gapsheet/lib/workbook/engine";
import { buildContext } from "@/features/gapsheet/lib/ai/context";
import { parseIntent } from "@/features/gapsheet/lib/ai/intent";
import { explainActions } from "@/features/gapsheet/lib/ai/explain";
import { executeActions } from "@/features/gapsheet/lib/actions/executor";
import type { Lang } from "@/features/gapsheet/lib/i18n";
import { csvToWorkbook, sheetToCsv, ImportError } from "@/features/gapsheet/lib/io";
import { xlsxToWorkbook } from "@/features/gapsheet/lib/xlsxRead";
import { takeGapSheetImport } from "@/features/gapsheet/lib/pendingImport";
import { sheetToXlsx } from "@/features/gapsheet/lib/xlsx";
import { LearnPanel } from "@/features/gapsheet/components/LearnPanel";
import type { LedgerEntry } from "@/features/gapsheet/lib/learning/ledger";
import { recalc } from "@/features/gapsheet/lib/workbook/engine";
import { parseAddress } from "@/features/gapsheet/lib/workbook/ranges";

const STORE = "invested.gapsheet.workbook.v1";
const LEDGER = "invested.gapsheet.ledger.v1";
function loadLedger(): LedgerEntry[] { try { const v = JSON.parse(localStorage.getItem(LEDGER) ?? "[]"); return Array.isArray(v) ? v.filter(e => e && typeof e.skill === "string") : []; } catch { return []; } }
function loadSaved(): WorkbookState | null {
  try {
    const raw = localStorage.getItem(STORE); if (!raw) return null;
    const w = JSON.parse(raw) as WorkbookState;
    if (!w || !Array.isArray(w.sheets) || !w.sheets.length || !w.sheets.some(x => x.id === w.activeSheetId)) return null;
    return recalc(w);
  } catch { return null; }
}

type Msg =
  | { role: "user"; text: string }
  | { role: "ai"; kind: "ok"; ex: Explanation }
  | { role: "ai"; kind: "ask"; text: string; options: string[] }
  | { role: "ai"; kind: "info"; text: string }
  | { role: "ai"; kind: "confirm"; text: string; actions: Action[]; focus: string; done?: boolean };

/** GapSheet inside InvestED: natural-language spreadsheet work with the Excel formula shown. Runs fully in the browser; no sheet data leaves the device. */
export default function GapSheetPage() {
  const { language } = useLanguage();
  const lang: Lang = language === "he" ? "he" : "en";
  const t = (he: string, en: string) => (lang === "he" ? he : en);
  const [state, setState] = useState<WorkbookState>(() => loadSaved() ?? newWorkbook());
  const [note, setNote] = useState("");
  const [tab, setTab] = useState<"ask" | "learn">("ask");
  const [ledger, setLedger] = useState<LedgerEntry[]>(loadLedger);
  useEffect(() => { try { localStorage.setItem(LEDGER, JSON.stringify(ledger)); } catch { /* storage blocked */ } }, [ledger]);
  const fileRef = useRef<HTMLInputElement>(null);
  // DOT voice edits write the workbook to storage and fire this event; reload so the page never overwrites them with stale state.
  useEffect(() => { const h = () => { const w = loadSaved(); if (w) setState(w); }; window.addEventListener("invested:gapsheet-reload", h); return () => window.removeEventListener("invested:gapsheet-reload", h); }, []);
  useEffect(() => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* storage full or blocked: the sheet still works */ } }, [state]);
  const [history, setHistory] = useState<WorkbookState[]>([]);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [selection, setSelection] = useState<string | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const examples = useMemo(() => lang === "he"
    ? ["בנה טבלה עם כותרות: שם, מחיר, כמות", "חשב סך מכירות", "מיין מהגבוה לנמוך", "הפוך את הכותרות למודגשות"]
    : ["Build a table with headers: Name, Price, Qty", "Add up Sales", "Sort from high to low", "Make the headers bold"], [lang]);

  // The grid widens beyond the default 6 columns when the active sheet uses more (e.g. a created table).
  const activeSheet = state.sheets.find((s) => s.id === state.activeSheetId) ?? state.sheets[0];
  const gridCols = useMemo(() => {
    let max = 6;
    for (const addr of Object.keys(activeSheet?.cells ?? {})) {
      const c = parseAddress(addr)?.col ?? 1;
      if (c > max) max = c;
    }
    return max;
  }, [activeSheet]);
  // Same for rows: taller than the default 14 when the active sheet has data further down.
  const gridRows = useMemo(() => {
    let max = 14;
    for (const addr of Object.keys(activeSheet?.cells ?? {})) {
      const r = parseAddress(addr)?.row ?? 1;
      if (r + 2 > max) max = r + 2;
    }
    return max;
  }, [activeSheet]);

  const push = (...m: Msg[]) => { setMsgs(prev => [...prev, ...m]); setTimeout(() => log.current?.scrollTo({ top: 1e6 }), 0); };
  const commit = (after: WorkbookState) => { setHistory(h => [...h, state]); setState(after); };

  function run(text: string) {
    const message = text.trim();
    if (!message) return;
    setInput("");
    push({ role: "user", text: message });
    const ctx = buildContext(state, selection);
    const r = parseIntent(message, ctx, state, lang);
    if (r.kind === "unsupported") return push({ role: "ai", kind: "info", text: r.message });
    if (r.kind === "clarification") return push({ role: "ai", kind: "ask", text: r.question, options: r.options });
    const res = executeActions(r.actions, state, { source: "ai", lang });
    if (res.status === "rejected") return push({ role: "ai", kind: "info", text: res.error });
    if (res.status === "confirmation_required") return push({ role: "ai", kind: "confirm", text: t("הפעולה משנה נתונים קיימים. לאשר?", "This changes existing data. Confirm?"), actions: r.actions, focus: r.focus });
    commit(res.after);
    push({ role: "ai", kind: "ok", ex: explainActions(r.actions, r.focus, res.after, lang) });
  }
  function confirm(i: number, yes: boolean) {
    const m = msgs[i];
    if (m.role !== "ai" || m.kind !== "confirm" || m.done !== undefined) return;
    setMsgs(prev => prev.map((x, j) => (j === i && x.role === "ai" && x.kind === "confirm" ? { ...x, done: yes } : x)));
    if (!yes) return;
    const res = executeActions(m.actions, state, { source: "ai", confirmed: true, lang });
    if (res.status === "success") { commit(res.after); push({ role: "ai", kind: "ok", ex: explainActions(m.actions, m.focus, res.after, lang) }); }
    else if (res.status === "rejected") push({ role: "ai", kind: "info", text: res.error });
  }
  const undo = () => { const prev = history[history.length - 1]; if (!prev) return; setState(prev); setHistory(h => h.slice(0, -1)); };
  const edit = (address: string, raw: string) => { const p = parseInput(raw); void p; commit(setCells(state, state.activeSheetId, [{ address, raw }])); };
  const paste = (edits: { address: string; raw: string }[]) => commit(setCells(state, state.activeSheetId, edits));

  function exportCsv() {
    const sheet = state.sheets.find(x => x.id === state.activeSheetId)!;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([sheetToCsv(sheet)], { type: "text/csv;charset=utf-8" }));
    a.download = `${(sheet.name || state.name || "gapsheet").replace(/[^\w\u0590-\u05ff-]+/g, "_")}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function exportXlsx() {
    const sheet = state.sheets.find(x => x.id === state.activeSheetId)!;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([sheetToXlsx(sheet, { rtl: lang === "he" }) as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    a.download = `${(sheet.name || state.name || "gapsheet").replace(/[^\w\u0590-\u05ff-]+/g, "_")}.xlsx`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setNote(t("הקובץ הורד למחשב (ערכים בלבד, בלי נוסחאות).", "Downloaded to your computer (values only, no formulas)."));
  }
  async function importCsv(f: File) {
    setNote("");
    if (!/\.(csv|xlsx)$/i.test(f.name)) return setNote(t("אפשר לייבא קובץ CSV או Excel (‎.xlsx‎).", "You can import a CSV or Excel (.xlsx) file."));
    try { commit(/\.xlsx$/i.test(f.name) ? await xlsxToWorkbook(await f.arrayBuffer(), f.name) : csvToWorkbook(await f.text(), f.name)); setMsgs([]); setNote(t("הקובץ יובא. אפשר לבטל.", "File imported. You can undo.")); }
    catch (e) { setNote(e instanceof ImportError ? t("הקובץ לא תקין, ריק או גדול מדי (עד 5MB, 5,000 שורות, 100 עמודות).", "The file is invalid, empty or too large (5MB, 5,000 rows, 100 columns max).") : t("לא הצלחתי לקרוא את הקובץ.", "Could not read the file.")); }
  }
  // A data file stashed by the chat "+" menu is imported once on mount.
  useEffect(() => { const f = takeGapSheetImport(); if (f) void importCsv(f); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function reset() { commit(newWorkbook()); setMsgs([]); setNote(t("הגיליון אופס לדוגמה. אפשר לבטל.", "Sheet reset to the sample. You can undo.")); }

  return (
    <main className="mx-auto max-w-6xl space-y-4 p-4" dir={lang === "he" ? "rtl" : "ltr"} data-testid="gapsheet-page">
      <header className="space-y-1">
        <span className="terminal-eyebrow">GAPSHEET / SPREADSHEET LAB</span>
        <h1 className="text-2xl font-bold">{t("GapSheet: אקסל בשפה שלך", "GapSheet: Excel in your own words")}</h1>
        <p className="text-sm text-muted-foreground">{t("כתבו מה לעשות בטבלה, ראו את השינוי ואת נוסחת האקסל המקבילה. הכול רץ בדפדפן, הנתונים לא יוצאים מהמכשיר.", "Say what to do with the table, see the change and the equivalent Excel formula. Everything runs in your browser; your data stays on your device.")}</p>
      </header>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-label={t("גיליון", "Sheet")} className="terminal-panel overflow-hidden" dir={lang === "he" ? "rtl" : "ltr"}>
          <div className="flex flex-wrap items-center gap-2 border-b border-border p-2 text-xs">
            <button type="button" className="rounded border border-border px-2 py-1" onClick={() => fileRef.current?.click()}>{t("ייבוא CSV/XLSX", "Import CSV/XLSX")}</button>
            <button type="button" className="rounded border border-border px-2 py-1" onClick={exportCsv}>{t("ייצוא CSV", "Export CSV")}</button>
            <button type="button" className="rounded border border-border bg-primary/10 px-2 py-1 font-semibold" onClick={exportXlsx}>{t("הורדה כקובץ Excel (.xlsx)", "Download as Excel (.xlsx)")}</button>
            <button type="button" className="rounded border border-border px-2 py-1" onClick={reset}>{t("איפוס לדוגמה", "Reset to sample")}</button>
            <input ref={fileRef} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" aria-label={t("בחירת קובץ CSV או Excel", "Choose a CSV or Excel file")} onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void importCsv(f); }} />
            <span className="text-muted-foreground" role="status">{note || t("נשמר אוטומטית במכשיר הזה בלבד.", "Saved automatically on this device only.")}</span>
          </div>
          {state.sheets.length > 1 && (
            <div className="flex flex-wrap gap-1 border-b border-border p-1.5 text-xs" role="tablist" aria-label={t("גיליונות", "Sheets")}>
              {state.sheets.map((s) => (
                <button key={s.id} type="button" role="tab" aria-selected={s.id === state.activeSheetId} onClick={() => setState({ ...state, activeSheetId: s.id })} className={`rounded px-2 py-1 ${s.id === state.activeSheetId ? "bg-primary/20 font-semibold" : "border border-border"}`}>{s.name}</button>
              ))}
            </div>
          )}
          <div dir="ltr">
          <Spreadsheet state={state} onEdit={edit} onPaste={paste} onSelect={setSelection} cols={gridCols} rows={gridRows} lang={lang} />
          </div>
        </section>
        <section aria-label={t("בקשות", "Requests")} className="terminal-panel flex min-h-[360px] flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-border p-2">
            <div role="tablist" className="flex gap-1">
              <button type="button" role="tab" aria-selected={tab === "ask"} onClick={() => setTab("ask")} className={`rounded px-3 py-1 text-sm ${tab === "ask" ? "bg-primary/20 font-semibold" : ""}`}>{t("בקשה", "Ask")}</button>
              <button type="button" role="tab" aria-selected={tab === "learn"} onClick={() => setTab("learn")} className={`rounded px-3 py-1 text-sm ${tab === "learn" ? "bg-primary/20 font-semibold" : ""}`}>{t("למידה", "Learn")}</button>
            </div>
            {tab === "ask" && <button type="button" onClick={undo} disabled={!history.length} className="rounded border border-border px-2 py-1 text-xs disabled:opacity-40">{t("בטל", "Undo")}</button>}
          </div>
          {tab === "learn" ? <div className="flex-1 overflow-auto"><LearnPanel lang={lang} ledger={ledger} onLedger={setLedger} /></div> : <>
          <div ref={log} className="flex-1 space-y-2 overflow-auto p-3 text-sm" aria-live="polite">
            {!msgs.length && <div className="flex flex-wrap gap-2">{examples.map(e => <button key={e} type="button" className="welcome-chip rounded-full border border-border px-3 py-1 text-xs" onClick={() => run(e)}>{e}</button>)}</div>}
            {msgs.map((m, i) => m.role === "user"
              ? <p key={i} className="ms-auto w-fit max-w-[85%] rounded-lg bg-primary/20 px-3 py-1.5">{m.text}</p>
              : m.kind === "ok"
                ? <div key={i} className="space-y-1 rounded-lg border border-border bg-muted/40 p-3"><p className="font-semibold">{m.ex.summary}</p>{m.ex.whatChanged.map((w, j) => <p key={j} className="text-xs text-muted-foreground">{w}</p>)}{m.ex.excelEquivalent && <p className="text-xs" dir="ltr">Excel: <code className="rounded bg-background px-1 py-0.5 font-mono">{m.ex.excelEquivalent}</code></p>}{m.ex.whyItWorks && <p className="text-xs text-muted-foreground">{m.ex.whyItWorks}</p>}</div>
                : m.kind === "ask"
                  ? <div key={i} className="space-y-2 rounded-lg border border-border p-3"><p>{m.text}</p><div className="flex flex-wrap gap-2">{m.options.map(o => <button key={o} type="button" className="welcome-chip rounded-full border border-border px-3 py-1 text-xs" onClick={() => run(o)}>{o}</button>)}</div></div>
                  : m.kind === "info"
                    ? <p key={i} className="rounded-lg border border-border p-3">{m.text}</p>
                    : <div key={i} className="space-y-2 rounded-lg border border-border p-3"><p>{m.text}</p>{m.done === undefined ? <div className="flex gap-2"><button type="button" className="terminal-primary rounded px-3 py-1 text-xs" onClick={() => confirm(i, true)}>{t("אישור", "Confirm")}</button><button type="button" className="rounded border border-border px-3 py-1 text-xs" onClick={() => confirm(i, false)}>{t("ביטול", "Cancel")}</button></div> : <p className="text-xs text-muted-foreground">{m.done ? t("אושר", "Confirmed") : t("בוטל", "Cancelled")}</p>}</div>)}
          </div>
          <form className="flex gap-2 border-t border-border p-2" onSubmit={e => { e.preventDefault(); run(input); }}>
            <input value={input} onChange={e => setInput(e.target.value)} aria-label={t("בקשה לטבלה", "Request for the table")} placeholder={t("למשל: חשב סך מכירות", "e.g. Add up Sales")} className="min-w-0 flex-1 rounded border border-input bg-background px-3 py-2 text-sm" />
            <button type="submit" className="terminal-primary rounded px-4 py-2 text-sm">{t("שלח", "Send")}</button>
          </form>
          </>}
        </section>
      </div>
    </main>
  );
}
