import { describe, expect, it, vi } from "vitest";
import { planQuestion } from "./planner";
import { loadEarnings, type EarningsAnswer } from "./earningsDesk";
import { runTool } from "../intelligence/tools";

const rejected = [
  "What is Apple's revenue forecast for next quarter?",
  "What was Apple's adjusted net income for fiscal 2025?",
  "What was Apple's revenue in calendar Q3 2025?",
  "מה היו ההכנסות של אפל ברבעון הבא?",
  "מה הרווח הנקי של מיקרוסופט בשנה הקרובה?",
  "מה היו ההכנסות של אמזון ברבעון קלנדרי?",
];

describe("refuse unsupported scope before external filings lookup", () => {
  it.each(rejected)("refuses without fetching even if a provider would fail: %s", async (text) => {
    const plan = planQuestion(text);
    expect(plan.earnings?.scopeBlocked).toBe(true);
    const notCalled = vi.fn<typeof fetch>().mockResolvedValue(new Response("offline", { status: 503 }));
    const result = await loadEarnings(plan.earnings!, notCalled);
    expect(notCalled).not.toHaveBeenCalled();
    expect(result).toMatchObject({ facts: null, answer: { status: "refused", reason: "unsupported-scope", company: { ticker: plan.earnings?.company?.ticker } } });
    expect(result?.answer.value).toBeUndefined();
    expect(result?.answer.citation).toBeUndefined();
  });

  it("keeps source provenance honest at the actual answer tool boundary", async () => {
    const plan = planQuestion(rejected[0]);
    const fetch = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("fixture: blocked provider"));
    try {
      const result = await runTool<EarningsAnswer>(plan.tools[0], plan.earnings);
      expect(result).toMatchObject({ ok: true, result: { value: { status: "refused", reason: "unsupported-scope" }, trust: "ANALYSIS", provenance: { state: "static" } } });
      if (!result.ok) return;
      expect(result.result.provenance.source.en).not.toContain("SEC EDGAR");
      expect(result.result.provenance.asOf).toBeUndefined();
      expect(fetch).not.toHaveBeenCalled();
    } finally { fetch.mockRestore(); }
  });

  it("continues to fetch exactly once for a supported historical reporting period", async () => {
    for (const text of ["What was Apple revenue for fiscal 2025?", "מה היו ההכנסות של אפל בשנת הכספים 2025?"]) {
      const plan = planQuestion(text);
      expect(plan.earnings?.scopeBlocked).toBeUndefined();
      const upstream = vi.fn<typeof fetch>().mockResolvedValue(new Response("offline", { status: 503 }));
      expect(await loadEarnings(plan.earnings!, upstream)).toBeNull();
      expect(upstream).toHaveBeenCalledExactlyOnceWith("/api/sec-facts?ticker=AAPL");
    }
  });
});
