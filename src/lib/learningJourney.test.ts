// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_LEARNING_JOURNEY, LEARNING_JOURNEY_KEY, journeyProgress, nextJourneyStep, readLearningJourney, saveLearningJourney } from "./learningJourney";

describe("learning journey", () => {
  beforeEach(() => localStorage.clear());
  it("starts safely with no diagnosis", () => {
    expect(readLearningJourney()).toEqual(EMPTY_LEARNING_JOURNEY);
    expect(nextJourneyStep(EMPTY_LEARNING_JOURNEY)).toBe("diagnostic");
    expect(journeyProgress(EMPTY_LEARNING_JOURNEY)).toBe(0);
  });
  it("persists a local journey and computes progress", () => {
    const state = { diagnostic: { level: "foundation" as const, goal: "confidence" as const, minutesPerWeek: 30 as const, completedAt: "2026-01-01" }, completedSteps: ["lesson" as const, "practice" as const], reflection: "Diversification reduces concentration risk.", updatedAt: "" };
    saveLearningJourney(state);
    expect(readLearningJourney().reflection).toContain("Diversification");
    expect(journeyProgress(state)).toBe(60);
    expect(nextJourneyStep(state)).toBe("simulation");
  });
  it("treats malformed storage as empty", () => {
    localStorage.setItem("invested_learning_journey_v1", "not json");
    expect(readLearningJourney()).toEqual(EMPTY_LEARNING_JOURNEY);
  });
  it("restarts a malformed diagnostic without carrying its stale steps into a fresh plan", () => {
    localStorage.setItem(LEARNING_JOURNEY_KEY, JSON.stringify({ diagnostic: { level: "foundation", goal: "not-a-goal", minutesPerWeek: 60 }, completedSteps: ["lesson"] }));
    expect(readLearningJourney()).toEqual(EMPTY_LEARNING_JOURNEY);
  });
  it("deduplicates steps and validates topics without changing valid progress", () => {
    localStorage.setItem(LEARNING_JOURNEY_KEY, JSON.stringify({ diagnostic: { level: "foundation", goal: "confidence", minutesPerWeek: 60, completedAt: "2026-12-01", knownTopics: ["risk", "risk", "nonsense", 1] }, completedSteps: ["lesson", "lesson", "practice", "simulation", "reflection", "extra"] }));
    const state = readLearningJourney();
    expect(state.diagnostic?.knownTopics).toEqual(["risk"]);
    expect(state.completedSteps).toEqual(["lesson", "practice", "simulation", "reflection"]);
    expect(journeyProgress(state)).toBe(100);
  });
  it("falls back without throwing when browser storage is denied and reports unsuccessful writes", () => {
    const read = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("denied"); });
    const write = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied"); });
    try { expect(readLearningJourney()).toEqual(EMPTY_LEARNING_JOURNEY); expect(saveLearningJourney(EMPTY_LEARNING_JOURNEY)).toBe(false); }
    finally { read.mockRestore(); write.mockRestore(); }
  });

});
