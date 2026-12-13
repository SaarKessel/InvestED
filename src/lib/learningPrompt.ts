import type { TopicId } from "./learningPath";

const QUESTIONS: Record<TopicId, [string, string]> = {
  basics: ["What is an ETF?", "מה זה קרן סל?"],
  risk: ["What is investment risk?", "מהו סיכון בהשקעות?"],
  fees: ["What is an expense ratio?", "מה זה דמי ניהול?"],
  diversification: ["What is diversification?", "מה זה פיזור השקעות?"],
  compound: ["What is compound interest?", "מה זה ריבית דריבית?"],
  emergency: ["What is an emergency fund?", "מהי קרן חירום?"],
  valuation: ["What is valuation?", "מהי הערכת שווי?"],
};

/** Navigation carries only a known topic ID. It cannot carry arbitrary chat text. */
export function learningPrompt(state: unknown, language: "he" | "en"): string | null {
  if (!state || typeof state !== "object" || !("learningTopic" in state)) return null;
  const id = state.learningTopic;
  if (typeof id !== "string" || !Object.prototype.hasOwnProperty.call(QUESTIONS, id)) return null;
  return QUESTIONS[id as TopicId][language === "he" ? 1 : 0];
}
