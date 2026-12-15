import { describe, expect, it, vi } from "vitest";
import { processAIMessage } from "../aiConversationService";
import { createConversationSession } from "../conversationContext";
import { planQuestion } from "./planner";

// Frozen follow-up cases from the hosted preview. Earlier benchmark criteria stay unchanged.
describe("Hebrew routing follow-up", () => {
  it.each([
    ["כמה הרוויחה טסלה בשנת הכספים 2025?", "TSLA"],
    ["כמה הרוויח אמזון בשנת הכספים 2025?", "AMZN"],
    ["What did Tesla earn in fiscal year 2025?", "TSLA"],
  ])("routes past earnings to filed net income: %s", (question, ticker) => {
    expect(planQuestion(question)).toMatchObject({
      route: "earnings",
      earnings: { company: { ticker }, metric: "netIncome", period: { kind: "fy", fy: 2025 } },
    });
  });

  it.each([
    ["השווי את אפל", "he", /לפחות שני נכסים/],
    ["השווה את מיקרוסופט", "he", /לפחות שני נכסים/],
    ["תשוו את אנבידיה", "he", /לפחות שני נכסים/],
    ["Compare Nvidia", "en", /at least two/],
  ])("asks for a second asset instead of requesting a quote: %s", async (question, language, copy) => {
    expect(planQuestion(question).route).toBe("copilot");
    const fetchAsset = vi.fn(async () => null);
    const result = await processAIMessage(createConversationSession(), question, language, {
      fetchAsset,
      enhance: async () => null,
    });
    expect(result.resolution).toMatchObject({ status: "needs_clarification", intent: "comparison" });
    expect(result.response.text).toMatch(copy);
    expect(result.assetAnalyses).toEqual([]);
    expect(fetchAsset).not.toHaveBeenCalled();
  });

  it.each([
    ["מה מחיר מניית אפל?", "quote"],
    ["כמה שווה אפל?", "quote"],
    ["What is Apple's stock price?", "quote"],
    ["השווי את אפל ומיקרוסופט", "comparesec"],
    ["Compare Apple, Microsoft and Nvidia", "comparesec"],
  ])("keeps valid quote and SEC comparisons: %s", (question, route) => {
    expect(planQuestion(question).route).toBe(route);
  });
});
