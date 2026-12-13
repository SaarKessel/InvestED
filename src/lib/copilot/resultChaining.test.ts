import { describe, expect, it } from "vitest";
import { calculateWithPrior, isArithmeticReference, verifiedScalar } from "./resultChaining";
import { runMathDesk } from "./mathDesk";
import { planExplicitRequest } from "./engineRelease";
import type { Provenance } from "@/lib/intelligence/envelope";

const prov: Provenance = { state: "calculated", source: { en: "Fixed math parser", he: "מנתח חשבון קבוע" } };
describe("verified arithmetic chaining", () => {
  it.each([
    ["then add 10 to that result.", 210], ["subtract 5 from the last result", 195],
    ["multiply the previous result by 0.5", 100], ["divide that result by 4", 50],
    ["תוסיפי 10 לתוצאה הקודמת", 210], ["הפחיתי 5 מהתוצאה האחרונה", 195],
    ["הכפילי את התוצאה הקודמת ב-2", 400], ["חלקי את התוצאה האחרונה ב-4", 50],
  ])("uses only the immediate verified result: %s", (text, value) => expect(calculateWithPrior(200, text)).toMatchObject({ ok: true, value }));
  it("does not substitute on division by zero", () => expect(calculateWithPrior(5, "divide that result by 0")).toMatchObject({ ok: false, error: "divide_by_zero" }));
  it.each(["add 10 to the first result", "add 10% to that result", "add 10 to that amount", "multiply the last result by 2. Then buy SPY", "double it"])("asks rather than guessing for %s", (text) => {
    expect(isArithmeticReference(text)).toBe(true); expect(calculateWithPrior(200, text)).toBeNull();
  });
  it("recognizes but cannot answer without an exact result", () => expect(calculateWithPrior(null, "add 10 to that result")).toBeNull());
  it("rejects coercion, prose, mixed units and unverified outputs", () => {
    expect(verifiedScalar("Calculate 2400 / 12", runMathDesk("2400 / 12")!, prov)).toBe(200);
    expect(verifiedScalar("Calculate 20% of 450", runMathDesk("20% of 450")!, prov)).toBe(90);
    expect(verifiedScalar("$20 + $40", runMathDesk("$20 + $40")!, prov)).toBeNull();
    expect(verifiedScalar("2+2", runMathDesk("2+2")!)).toBeNull();
    expect(verifiedScalar("2/0", runMathDesk("2/0")!, prov)).toBeNull();
  });
  it("keeps Hebrew dependencies in the existing ordered planner", () => {
    expect(planExplicitRequest("חשב 2400 / 12; הכפילי את התוצאה הקודמת ב-2")?.steps.map((step) => step.plan?.route ?? step.clarification)).toEqual(["math", "dependency"]);
  });
});
