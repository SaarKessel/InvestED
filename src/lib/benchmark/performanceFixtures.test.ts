import { readFileSync } from "node:fs";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { describe, expect, it, vi } from "vitest";
import { loadEarnings } from "../copilot/earningsDesk";
import { planQuestion } from "../copilot/planner";
import { loadComparison } from "../sec/compareDesk";

const stocks = ["AAPL", "MSFT", "NVDA"] as const;
const fixtures = new Map<string, string>(stocks.map((s) => {
  const text = readFileSync(join(__dirname, "fixtures", `${s}.json`), "utf8");
  return [s, `{"facts":${text}}`];
}));

const CASES = [
  { id: "calculator", question: "Calculate sqrt(25)" },
  { id: "earnings", question: "Show me Apple's revenue" },
  { id: "comparison", question: "Compare Apple, Microsoft and Nvidia" },
] as const;

function displayOrder(values: number[]) {
  return values.map((v) => Number(v.toFixed(3)));
}

// A repeatable work/answer regression gate, not a hard wall-clock SLA on shared CI runners.
describe("fixture-only performance baseline", () => {
  it("preserves the core outputs and makes exactly 0, 1 and 3 fixture requests", async () => {
    const sockets = vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      throw new Error("Network is not allowed in the fixture baseline");
    });
    const requested: string[] = [];
    const fixtureFetch: typeof fetch = async (input) => {
      const url = new URL(String(input), "http://fixture.invalid");
      const ticker = url.searchParams.get("ticker") ?? "";
      if (url.origin !== "http://fixture.invalid" || url.pathname !== "/api/sec-facts" || !fixtures.has(ticker)) throw new Error(`Unexpected fixture request: ${url}`);
      requested.push(ticker);
      return new Response(fixtures.get(ticker), { headers: { "Content-Type": "application/json" } });
    };
    const report: Array<{ path: string; samplesMs: number[]; medianMs: number }> = [];
    try {
      for (const { id, question } of CASES) {
        const samples: number[] = [];
        for (let run = 0; run < 7; run++) {
          requested.length = 0;
          const start = performance.now();
          const p = planQuestion(question);
          const data = id === "calculator" ? p.math
            : id === "earnings" && p.earnings ? await loadEarnings(p.earnings, fixtureFetch)
            : id === "comparison" && p.comparesec ? await loadComparison(p.comparesec, fixtureFetch) : null;
          samples.push(performance.now() - start);
          if (id === "calculator") {
            expect(data).toMatchObject({ ok: true, value: 5 });
            expect(requested).toEqual([]);
          } else if (id === "earnings") {
            expect(data).toMatchObject({ answer: { status: "ok", value: 478834000000, citation: { accn: "0000320193-26-000026" } } });
            expect(requested).toEqual(["AAPL"]);
          } else {
            expect(data).toMatchObject({ tickers: [...stocks], cells: { operatingMargin: { AAPL: { marginPct: 33 }, MSFT: { marginPct: 46.8 }, NVDA: { marginPct: 60.4 } } } });
            expect([...requested].sort()).toEqual(["AAPL", "MSFT", "NVDA"]);
          }
        }
        report.push({ path: id, samplesMs: displayOrder(samples), medianMs: displayOrder([...samples].sort((a, b) => a - b))[3] });
      }
      expect(sockets).not.toHaveBeenCalled();
      console.log(JSON.stringify({ protocol: "invested-engine-fixtures-v1", measure: "plan plus calculation or fixture-backed loader; excludes DOM and network", results: report }));
    } finally {
      sockets.mockRestore();
    }
  });
});
