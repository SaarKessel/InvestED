// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { getCurrentSimulation, saveCurrentSimulation, clearCurrentSimulation, getLeaderboard, addLeaderboardEntry } from "./simulationStorage";
import type { LeaderboardEntry, PortfolioSimulation } from "./simulationEngine";

const date = '2026-12-01T20:00:00Z';
const end = '2026-12-08T20:00:00Z';
const sim: PortfolioSimulation = {id:'s1',nickname:'Fixture',windowDays:7,startedAt:date,endsAt:end,status:'active',budget:10_000,currency:'USD',positions:[{symbol:'SPY',name:'SPY',weightPct:100,currency:'USD',entryPrice:100,units:100,entryDataSource:'yahoo_finance',entryTimestamp:date}]};
const entry = (id: string, score = 10): LeaderboardEntry => ({ id, nickname:'Fixture',windowDays:7,startedAt:date,completedAt:end,returnPct:score,finalValue:11_000,budget:10_000,currency:'USD' });

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("current simulation storage", () => {
  it("round-trips a saved simulation", () => {
    expect(getCurrentSimulation()).toBeNull();
    saveCurrentSimulation(sim);
    expect(getCurrentSimulation()).toEqual(sim);
    clearCurrentSimulation();
    expect(getCurrentSimulation()).toBeNull();
  });
  it.each(['{not json','{"nope":1}','{"id":"s1","status":"active"}',JSON.stringify({...sim,positions:[null]}),JSON.stringify({...sim,endsAt:'bad'})])('rejects broken saved simulation %s', raw => {
    window.localStorage.setItem("invested_simulation_current", raw);
    expect(getCurrentSimulation()).toBeNull();
  });
});
describe("leaderboard storage", () => {
  it("handles blocked storage or malformed rows without taking down the panel", () => {
    expect(getLeaderboard()).toEqual([]);
    window.localStorage.setItem("invested_simulation_leaderboard", JSON.stringify([null,{id:'bad'},entry('s1')]));
    expect(getLeaderboard()).toEqual([entry('s1')]);
    vi.spyOn(Storage.prototype,'getItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(getLeaderboard()).toEqual([]);
  });
  it("adds entries and replaces the same simulation id", () => {
    expect(addLeaderboardEntry(entry("s1", 10))).toHaveLength(1);
    expect(addLeaderboardEntry(entry("s2", 20))).toHaveLength(2);
    const replaced = addLeaderboardEntry(entry("s1", 99));
    expect(replaced).toHaveLength(2);
    expect(replaced.find((e) => e.id === "s1")?.returnPct).toBe(99);
    expect(getLeaderboard()).toHaveLength(2);
  });
});
