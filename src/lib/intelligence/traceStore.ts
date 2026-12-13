/** Observability: a small on-device log of how each question was answered (route, tools, timing, checks). Questions are never stored, only a short hash, the raw prompt is not stored by this log. */
export interface TraceEntry { at: number; route: string; tools: string[]; ms: number; ok: boolean; failedChecks: string[]; /** short hash of the question, to spot repeats */ q: string; live: "live" | "cached" | "unavailable" | "none" }
const KEY = "invested.traces.v1";
export const MAX_TRACES = 200;
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const ls = (): Store | null => { try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; } };
const validTrace = (x: TraceEntry | null): x is TraceEntry => Boolean(x && typeof x.route === "string" && x.route.trim() && Number.isFinite(x.at) && Math.abs(x.at) <= 8.64e15 && Number.isFinite(x.ms) && x.ms >= 0 && typeof x.ok === "boolean" && Array.isArray(x.failedChecks) && x.failedChecks.every(f => typeof f === "string") && Array.isArray(x.tools) && x.tools.every(t => typeof t === "string") && typeof x.q === "string" && ["live", "cached", "unavailable", "none"].includes(x.live));
export const hashQuestion = (q: string): string => { let h = 5381; for (const c of q.trim().toLowerCase()) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };
export function loadTraces(store: Store | null = ls()): TraceEntry[] {
  try { const v = JSON.parse(store?.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter(validTrace).slice(-MAX_TRACES) : []; } catch { return []; }
}
export function recordTrace(e: Omit<TraceEntry, "q"> & { question: string }, store: Store | null = ls()): TraceEntry[] {
  const { question, ...rest } = e;
  const next = [...loadTraces(store), { ...rest, q: hashQuestion(question) }].slice(-MAX_TRACES);
  try { store?.setItem(KEY, JSON.stringify(next)); } catch { /* not remembered */ }
  return next;
}
export const clearTraces = (store: Store | null = ls()): boolean => {
  try { if (!store) return false; store.removeItem(KEY); return store.getItem(KEY) === null; }
  catch { return false; }
};
const pct = (sorted: number[], p: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : 0);
export function summarize(list: TraceEntry[]) {
  const ms = list.map((t) => t.ms).sort((a, b) => a - b);
  const byRoute: Record<string, number> = Object.create(null); const failures: Record<string, number> = Object.create(null);
  for (const t of list) { byRoute[t.route] = (byRoute[t.route] ?? 0) + 1; for (const f of t.failedChecks) failures[f] = (failures[f] ?? 0) + 1; }
  return { count: list.length, okRate: list.length ? list.filter((t) => t.ok).length / list.length : null, p50: pct(ms, 0.5), p95: pct(ms, 0.95), byRoute, failures };
}
