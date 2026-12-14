import { describe, expect, it } from "vitest";
import { planExplicitRequest } from "./engineRelease";
import { planQuestion } from "./planner";
import { groundAnswer } from "./groundedAnswer";
import { UNKNOWN_ANSWER } from "../copilotResponse";
import { loadDividends, summarizeDividends } from "./dividendDesk";
import { parseYahooDividends } from "../api/dividendHandler";

const now = new Date("2026-12-14T10:00:00Z");
const request = { symbol: "AAPL", shares: 100, focus: "expected" } as const;
const valid = { symbol: "AAPL", name: "Apple Inc.", currency: "USD", price: 250, priceAsOf: "2026-12-11", dividends: [{ date: "2026-08-10", amount: 0.25 }, { date: "2026-11-10", amount: 0.26 }] };
const fetcher = (data: object) => (async () => Response.json({ data })) as typeof fetch;
const routes = (text: string, context?: string) => planExplicitRequest(text, context)?.steps.map((s) => s.plan ? `${s.plan.route}:${s.plan.quote?.symbol ?? s.plan.companynews?.symbol ?? s.plan.dividends?.symbol ?? ""}` : `clarify-${s.clarification}`);

describe("frozen 80019dd core baseline and after matrix", () => {
  it.each([
    ["What is Apple's stock price and what are the latest headlines for it?", ["quote:AAPL", "companynews:AAPL"]],
    ["מה מחיר מניית אפל ומה החדשות שלה?", ["quote:AAPL", "companynews:AAPL"]],
    ["Show the price of AAPL and the latest headlines for MSFT", ["quote:AAPL", "companynews:MSFT"]],
    ["מה המחיר של אפל ומה מחיר מיקרוסופט?", ["quote:AAPL", "quote:MSFT"]],
    ["Show the price of AAPL, then the latest headlines for MSFT", ["quote:AAPL", "companynews:MSFT"]],
    ["מה מחיר אפל ואז מה החדשות על מיקרוסופט?", ["quote:AAPL", "companynews:MSFT"]],
  ] as const)("routes %s in order", (text, expected) => expect(routes(text)).toEqual(expected));
  it.each(["Compare Apple and Microsoft stock prices", "What is the price of Apple and Microsoft?", "Don't show Apple price and show Microsoft news", "What is Apple's stock price and should I buy it?"])("does not split %s", (q) => expect(routes(q)).toBeUndefined());
  it("uses conversation context only for an explicit referent", () => {
    expect(planQuestion("latest headlines for it?", "AAPL").companynews?.symbol).toBe("AAPL");
    expect(planQuestion("latest headlines for an unknown company?", "AAPL").companynews).toBeUndefined();
    expect(planQuestion("מה החדשות שלה?", "AAPL").companynews?.symbol).toBe("AAPL");
  });
  it.each([
    ["general", "en", "What is the current Sharpe ratio of my portfolio today?", "unknown"],
    ["general", "he", "מהו יחס שארפ של התיק שלי היום?", "unknown"],
    ["general", "en", "Explain the Sharpe ratio", "grounded"],
    ["general", "he", "מהו יחס שארפ?", "grounded"],
    ["educational_question", "en", "How does compound interest work?", "grounded"],
    ["general", "en", "qqqzzz xxxccc", "unknown"],
  ] as const)("grounds %s / %s / %s", (intent, lang, text, expected) => expect(groundAnswer(text, lang, intent, UNKNOWN_ANSWER[lang])?.kind).toBe(expected));
  it("does not disclose an alternate company's dividend data as AAPL", async () => {
    expect(await loadDividends(request, fetcher({ ...valid, symbol: "MSFT" }), now)).toBeNull();
  });
  it("does not assume USD when a dividend payload has no currency", async () => {
    expect(await loadDividends(request, fetcher({ ...valid, currency: undefined }), now)).toBeNull();
    expect(parseYahooDividends({ chart: { result: [{ meta: {} }] } }, "AAPL")).toBeNull();
  });
  it("does not show future or invalid events as paid or let them seed an estimate", async () => {
    const poisoned = [...valid.dividends, { date: "2027-01-10", amount: 25 }, { date: "2026-11-99", amount: 50 }];
    const result = await loadDividends(request, fetcher({ ...valid, dividends: poisoned }), now);
    expect(result?.payments).toEqual(valid.dividends);
    expect(result?.trailing12mPerShare).toBe(0.51);
    expect(result?.estimate?.annualPerShare).toBe(1.04);
  });
  it("keeps same-day payments but does not estimate a schedule from a single date", () => {
    const same = [{ date: "2026-11-10", amount: 0.25 }, { date: "2026-11-10", amount: 0.1 }];
    const result = summarizeDividends(request, { ...valid, dividends: same }, now);
    expect(result.trailing12mPerShare).toBe(0.35);
    expect(result.estimate).toBeNull();
  });
  it("keeps valid and explicitly empty provider data distinct from unavailable", async () => {
    expect((await loadDividends(request, fetcher(valid), now))?.payments).toEqual(valid.dividends);
    expect((await loadDividends(request, fetcher({ ...valid, dividends: [] }), now))?.payments).toEqual([]);
    expect(await loadDividends(request, (async () => new Response(null, { status: 503 })) as typeof fetch, now)).toBeNull();
  });
});

it("does not treat an all-invalid nonempty feed as a verified empty dividend history", async () => {
  expect(await loadDividends(request, fetcher({ ...valid, dividends: [{ date: "not-a-date", amount: 42 }] }), now)).toBeNull();
});
