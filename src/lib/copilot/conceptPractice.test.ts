import { describe, expect, it } from "vitest";
import { practiceForQuestion } from "./conceptPractice";
describe("concept practice gate", () => {
  it.each([["Explain compound interest", "compound-interest"], ["What is inflation?", "inflation"], ["מה זה פיזור?", "diversification"]])("matches a specific teaching question: %s", (question, id) => expect(practiceForQuestion(question)?.id).toBe(id));
  it.each(["Inflation in Germany", "What is inflation and diversification?", "Do not explain inflation", "What is a bond?"])("leaves unrelated or mixed requests alone: %s", (q) => expect(practiceForQuestion(q)).toBeNull());
  it("uses the verified answer 121 for the fixed compounding exercise", () => { const practice = practiceForQuestion("Explain compound interest")!; expect(practice.options[practice.correct].en).toBe("121 units"); });
});
