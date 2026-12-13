import { expect, it } from "vitest";
import { headlineBrief } from "./headlineBrief";

const row = (title: string, source: string, eventType: string, publishedAt = "2026-12-12T10:00:00Z") => ({ title, source, eventType, publishedAt });
it("removes same-title repetitions, keeps the newest, and reports only evidenced topic counts", () => {
  const brief = headlineBrief([
    row("Company reports earnings!", "Old", "earnings", "2026-12-11T10:00:00Z"),
    row("Company reports earnings", "Publisher One", "earnings"),
    row("Markets close", "Publisher One", "unknown"),
    row("Company gives guidance", "Publisher Two", "guidance"),
  ], "en");
  expect(brief.items).toHaveLength(3);
  expect(brief.items[0].source).toBe("Publisher One");
  expect(brief.sources).toBe(2);
  expect(brief.themes.map(({ label, count }) => [label, count])).toEqual([["Earnings", 1], ["Guidance", 1]]);
  expect(brief.unclassified).toBe(1);
});
it("does not guess a theme from unknown or invalid labels", () => {
  expect(headlineBrief([row("An item", "One", "unknown"), row("Another item", "One", "other")], "he")).toMatchObject({ sources: 1, themes: [], unclassified: 2 });
  expect(headlineBrief([row("Title", "One", "earnings")], "he").themes[0].label).toBe("דוחות כספיים");
});
