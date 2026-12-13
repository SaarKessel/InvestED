import { describe, expect, it, vi } from "vitest";
import { ENGINE_RELEASE_CASES } from "./engineReleaseCases";
import { clarificationText, planExplicitRequest } from "./engineRelease";
import { planQuestion, type Plan } from "./planner";
import { decompose } from "./decompose";
import { shouldOrchestrate } from "./orchestrate";
import { runTool } from "@/lib/intelligence/tools";
import type { MathDeskResult } from "./mathDesk";

function score(text: string): string[] {
  const route = (plan: Plan) => plan.math && !plan.math.ok ? "math-error" : plan.route;
  const explicit = planExplicitRequest(text);
  if (explicit) return explicit.steps.map((step) => step.clarification ? `clarify-${step.clarification}` : route(step.plan));
  const whole = planQuestion(text), d = decompose(text);
  const legacy = shouldOrchestrate(text, d, whole.route) ? d.tasks.map((t) => planQuestion(t.text)) : [whole];
  return legacy.flatMap((p) => p.scenario?.filter((part) => part.kind !== "skipped").map((s) => s.kind) ?? [route(p)]);
}

describe("fixed release cases with expected ordered routes", () => {
  it.each(ENGINE_RELEASE_CASES)("$id", ({ text, expected }) => expect(score(text)).toEqual(expected));
});

describe("explicit engine boundaries", () => {
  it("calls the same math tools as single-question chat and preserves exact figures", async () => {
    const plan = planExplicitRequest(ENGINE_RELEASE_CASES[1].text)!;
    const amounts = await Promise.all(plan.steps.slice(0, 2).map(async (s) => {
      const tool = await runTool<MathDeskResult>(s.plan!.tools[0], s.text);
      return tool.ok && tool.result.value.value;
    }));
    expect(amounts).toEqual([90, 200]);
  });
  it("keeps conversions as the exact typed inputs and does not speculate about references", () => {
    const plan = planExplicitRequest(ENGINE_RELEASE_CASES[5].text)!;
    expect(plan.steps[0].plan?.fx).toEqual({ amount: 100, from: "USD", to: "EUR" });
    expect(plan.steps[1]).not.toHaveProperty("plan");
    expect(clarificationText("dependency", "he")).toContain("כדי שלא אנחש");
    expect(clarificationText("fx", "en")).toContain("both currencies");
  });
  it("uses the independent macro desk even when a conversion has no source response", async () => {
    const request = planExplicitRequest(ENGINE_RELEASE_CASES[0].text)!;
    const fetcher = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("frankfurter.dev")) return new Response(null, { status: 503 });
      if (!String(input).includes("data-api.ecb.europa.eu")) throw Error("unexpected request");
      return Response.json({ dataSets: [{ series: { only: { observations: { 0: [2.15] } } } }], structure: { dimensions: { observation: [{ values: [{ id: "2026-01-01" }] }] } } });
    });
    try {
      expect(await runTool("fx", request.steps[0].plan?.fx)).toEqual({ ok: false, reason: "unavailable" });
      expect(await runTool("macro", request.steps[1].plan?.macro)).toMatchObject({ ok: true, result: { value: { rate: { latest: { date: "2026-01-01", ratePct: 2.15 } } }, provenance: { asOf: "2026-01-01" } } });
      expect(fetcher).toHaveBeenCalledTimes(2);
    } finally { fetcher.mockRestore(); }
  });
  it("handles normal sentence-separated requests without splitting a decimal", () => {
    const p = planExplicitRequest("Convert 12.5 USD to EUR. What is the ECB interest rate?");
    expect(p?.steps.map((step) => step.plan?.route)).toEqual(["fx", "macro"]);
    expect(p?.steps[0].plan?.fx?.amount).toBe(12.5);
  });
  it("caps a long question at five steps and accounts for the rest", () => {
    const q = Array.from({ length: 8 }, (_, i) => `Calculate ${i + 12} / 2`).join("; ");
    expect(planExplicitRequest(q)).toMatchObject({ steps: expect.any(Array), dropped: 3 });
    expect(planExplicitRequest(q)?.steps).toHaveLength(5);
  });
  it.each([
    "Open the loans page; convert 100 USD to EUR.",
    "Don't convert 100 USD to EUR; calculate 2 + 2.",
    "Calculate 2 + 2; should I buy SPY?",
    "Calculate 2 + 2; tell me a story about dragons.",
    "Explain inflation; explain bonds.",
    "Convert 100 USD to EUR.",
  ])("does not newly orchestrate %s", (text) => expect(planExplicitRequest(text)).toBeNull());
});
