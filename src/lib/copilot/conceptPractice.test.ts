import { describe, expect, it } from "vitest";
import { nextPractice, practiceForConcept, practiceForQuestion } from "./conceptPractice";
describe("concept practice gate", () => {
  it.each([["Explain compound interest", "compound-interest"], ["What is inflation?", "inflation"], ["מה זה פיזור?", "diversification"]])("matches a specific teaching question: %s", (question, id) => expect(practiceForQuestion(question)?.id).toBe(id));
  it.each(["Inflation in Germany", "What is inflation and diversification?", "Do not explain inflation", "What is a bond?"])("leaves unrelated or mixed requests alone: %s", (q) => expect(practiceForQuestion(q)).toBeNull());
  it("uses the verified answer 121 for the fixed compounding exercise", () => { const practice = practiceForQuestion("Explain compound interest")!; expect(practice.options[practice.correct].en).toBe("121 units"); });
  it("verifies every fixed exercise's stated math", () => {
    expect(practiceForConcept("rule-of-72")!.options[practiceForConcept("rule-of-72")!.correct].en).toBe("About 12 years");
    expect(practiceForConcept("dollar-cost-averaging")!.options[practiceForConcept("dollar-cost-averaging")!.correct].en).toBe("6.67");
    expect(72 / 6).toBe(12); expect((200 / (100 / 10 + 100 / 5)).toFixed(2)).toBe("6.67");
  });
  it("offers only a related concept that has an exercise, without repeats", () => {
    const next = nextPractice("compound-interest"); expect(next).toBeTruthy(); expect(practiceForConcept(next!)).toBeTruthy();
    expect(nextPractice("compound-interest", ["compound-interest", next!])).not.toBe(next);
  });
});
