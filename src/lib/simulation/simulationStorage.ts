// ---------------------------------------------------------------------------
// InvestED — Simulation persistence (localStorage, this device only)
//
// The leaderboard is LOCAL. Remote identity/backend does not exist in the
// product, so a multi-user leaderboard would be fabricated — the UI labels
// the local scope explicitly instead.
// ---------------------------------------------------------------------------

import type { LeaderboardEntry, PortfolioSimulation } from "./simulationEngine";

const CURRENT_KEY = "invested_simulation_current";
const LEADERBOARD_KEY = "invested_simulation_leaderboard";

const item = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const number = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const positive = (v: unknown): v is number => number(v) && v > 0;
const date = (v: unknown): v is string => typeof v === "string" && Number.isFinite(Date.parse(v));
const windowDays = (v: unknown) => v === 7 || v === 30;
const currency = (v: unknown) => typeof v === "string" && /^[A-Z]{3}$/i.test(v);

function isSimulation(v: unknown): v is PortfolioSimulation {
  if (!item(v) || !text(v.id) || !text(v.nickname) || !positive(v.budget) || !currency(v.currency)
    || !windowDays(v.windowDays) || !date(v.startedAt) || !date(v.endsAt) || Date.parse(v.startedAt) >= Date.parse(v.endsAt)
    || (v.status !== "active" && v.status !== "completed") || !Array.isArray(v.positions) || !v.positions.length || v.positions.length > 6) return false;
  if (!v.positions.every(p => item(p) && text(p.symbol) && text(p.name) && positive(p.weightPct) && p.weightPct <= 100
    && p.currency === v.currency && positive(p.entryPrice) && positive(p.units) && text(p.entryDataSource)
    && (p.entryTimestamp === null || date(p.entryTimestamp)))) return false;
  return v.status !== "completed" || (date(v.completedAt) && number(v.finalReturnPct) && positive(v.finalValue));
}

function isEntry(v: unknown): v is LeaderboardEntry {
  return item(v) && text(v.id) && text(v.nickname) && windowDays(v.windowDays) && date(v.startedAt) && date(v.completedAt)
    && number(v.returnPct) && positive(v.finalValue) && positive(v.budget) && currency(v.currency);
}

export function getCurrentSimulation(): PortfolioSimulation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CURRENT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSimulation(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveCurrentSimulation(simulation: PortfolioSimulation): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CURRENT_KEY, JSON.stringify(simulation));
}

export function clearCurrentSimulation(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(CURRENT_KEY);
}

export function getLeaderboard(): LeaderboardEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
  } catch {
    return [];
  }
}

/** Adds an entry (replacing any prior entry for the same simulation id). */
export function addLeaderboardEntry(entry: LeaderboardEntry): LeaderboardEntry[] {
  const entries = getLeaderboard().filter((item) => item.id !== entry.id);
  entries.push(entry);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(entries));
  }
  return entries;
}
