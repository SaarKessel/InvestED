import { useEffect, useState } from "react";
import { Layout } from "@/components/layout/Layout";
import { useLanguage } from "@/context/languageContext";
import { createLocalUserMemory, exportUserMemory } from "@/lib/account/userMemory";

const localProfile = "local-owner";
const openStore = () => createLocalUserMemory(window.localStorage, { strict: true });
type Status = "data_exported" | "data_deleted" | "data_action_failed";

export default function DataControlsPage() {
  const { t } = useLanguage();
  const [count, setCount] = useState<number | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    const refresh = () => {
      try { setCount(openStore().list(localProfile).length); }
      catch { setCount(null); }
    };
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  function download() {
    try {
      const blob = new Blob([exportUserMemory(openStore(), localProfile)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "invested-local-memory.json";
      document.body.append(link);
      try { link.click(); }
      finally { link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1_000); }
      setStatus("data_exported");
    } catch { setStatus("data_action_failed"); }
  }

  function remove() {
    try {
      const store = openStore();
      store.clear(localProfile);
      const remaining = store.list(localProfile).length;
      setCount(remaining);
      setStatus(remaining === 0 ? "data_deleted" : "data_action_failed");
    } catch { setStatus("data_action_failed"); }
    finally { setConfirm(false); }
  }

  return <Layout><section className="container max-w-3xl py-10" data-testid="local-memory-controls">
    <h1 className="text-3xl font-extrabold">{t("data_controls_title")}</h1>
    <p className="mt-3 text-muted-foreground">{t("data_controls_desc")}</p>
    <p className="mt-5 rounded-xl bg-muted p-4 text-sm">{t("data_local_boundary")}</p>
    <p className="mt-6 text-sm font-semibold" aria-live="polite">{count === null ? t("data_read_failed") : count === 0 ? t("data_empty") : <>{t("data_count")} <bdi>{count}</bdi></>}</p>
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      <button type="button" disabled={!count} className="rounded-xl border p-4 text-start font-bold disabled:opacity-50" onClick={download}>{t("data_export")}</button>
      <button type="button" disabled={!count || confirm} className="rounded-xl border border-destructive/40 p-4 text-start font-bold text-destructive disabled:opacity-50" onClick={() => { setStatus(null); setConfirm(true); }}>{t("data_delete")}</button>
    </div>
    {confirm && <section aria-labelledby="local-memory-confirm" className="mt-4 rounded-xl border border-destructive/40 p-4">
      <p id="local-memory-confirm" className="text-sm font-semibold">{t("data_confirm")}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" autoFocus onClick={() => setConfirm(false)} className="rounded-lg border px-4 py-2 font-semibold">{t("data_cancel")}</button>
        <button type="button" disabled={!count} onClick={remove} className="rounded-lg bg-destructive px-4 py-2 font-semibold text-destructive-foreground disabled:opacity-50">{t("data_confirm_delete")}</button>
      </div>
    </section>}
    <p className="mt-4" role="status">{status && t(status)}</p>
  </section></Layout>;
}
