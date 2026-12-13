/** Fixed before the engine change. Each case has an explicit expected intent sequence. */
export const ENGINE_RELEASE_CASES = [
  { id: "fx-macro", text: "Convert 100 USD to EUR; what is the ECB interest rate?", expected: ["fx", "macro"] },
  { id: "math-explain", text: "Calculate 20% of 450; calculate 2400 / 12; explain inflation.", expected: ["math", "math", "copilot"] },
  { id: "he-macro", text: "חשב 20% מתוך 450; מה הריבית של הבנק המרכזי האירופי?", expected: ["math", "macro"] },
  { id: "he-math-explain", text: "חשב 20% מתוך 450; חשב 2400 / 12; הסבר מהי אינפלציה.", expected: ["math", "math", "copilot"] },
  { id: "math-first-fx", text: "Calculate 2400 / 12; convert 100 USD to EUR.", expected: ["math", "fx"] },
  { id: "dependency", text: "Convert 100 USD to EUR; then double that amount.", expected: ["fx", "clarify-dependency"] },
  { id: "numeric-dependency", text: "Calculate 2400 / 12; then add 10 to that result.", expected: ["math", "clarify-dependency"] },
  { id: "partial-fx", text: "Calculate 2400 / 12; convert 100 USD.", expected: ["math", "clarify-fx"] },
  { id: "he-partial-fx", text: "חשב 2400 / 12; המר 100 דולר.", expected: ["math", "clarify-fx"] },
  { id: "malformed-arithmetic", text: "Calculate 2400 / 0; calculate 2 + 2.", expected: ["math-error", "math"] },
  { id: "single-fx", text: "Convert 100 USD to EUR.", expected: ["fx"] },
  { id: "single-wb", text: "Unemployment in Germany", expected: ["wb"] },
  { id: "single-macro", text: "What is the ECB interest rate?", expected: ["macro"] },
  { id: "single-math", text: "Calculate 20% of 450", expected: ["math"] },
  { id: "same-calculations", text: "Calculate 20% of 450; calculate 2400 / 12.", expected: ["math", "math"] },
] as const;
