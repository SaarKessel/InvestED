import { describe, expect, it } from "vitest";
import { loadCompanyNews, loadQuote, needsSingleCompany, parseCompanyAsk } from "./companyDesk";
import { parseDividendRequest } from "./dividendDesk";
import { planQuestion } from "./planner";
import { planExplicitRequest } from "./engineRelease";

describe("company ask parsing", () => {
  it.each([
    ["מה מחיר מניית אפל?", "price", "AAPL"], ["What is the AAPL stock price?", "price", "AAPL"],
    ["חדשות אפל", "news", "AAPL"], ["AAPL news", "news", "AAPL"],
    ["סיכום חדשות", "news", "AAPL"], ["וכמה המחיר עכשיו?", "price", "AAPL"],
  ])("resolves %s", (text, kind, symbol) => {
    expect(parseCompanyAsk(text, "AAPL")).toEqual({ kind, symbol });
  });
  it.each(["מה זה מניית אפל?", "מה זה דיבידנד?", "explain compound interest"])("leaves %s to the existing paths", (text) => {
    expect(parseCompanyAsk(text, "AAPL")).toBeNull();
  });
  it("requires a symbol or a remembered one", () => expect(parseCompanyAsk("מה החדשות?")).toBeNull());
  it.each(["AAPL and MSFT news", "חדשות על טסלה ואמזון", "What is the Nasdaq price?", "מחיר מדד S&P 500"])("does not invent a single company for %s", (text) => {
    expect(parseCompanyAsk(text, "META")).toBeNull();
  });
  it.each([["מחיר המניה של טסלה", "TSLA"], ["מחיר המניה של אפלייד מטריאלס", "AMAT"], ["Google GOOG stock price", "GOOG"], ["BRK.B stock price", "BRK-B"], ["What is the latest price of AAPL on Nasdaq?", "AAPL"]])("preserves the named security for %s", (text, symbol) => {
    expect(parseCompanyAsk(text)?.symbol).toBe(symbol);
  });
  it("asks for a single company instead of routing any of the mentioned entities", () => {
    expect(needsSingleCompany("AAPL and MSFT news")).toBe(true);
    expect(needsSingleCompany("Compare AAPL and MSFT stock prices")).toBe(false);
  });
  it("does not inherit a company for a different unrecognized explicit target", () => {
    expect(parseCompanyAsk("stock price of Acme Robotics", "AAPL")).toBeNull();
    expect(parseDividendRequest("How much dividend will I get from Acme Robotics on 100 shares?", "AAPL")).toBeNull();
  });
  it("never takes a position-value question as a price quote", () => expect(parseCompanyAsk("כמה שווה 199 מניות של TSLA?")).toBeNull());
  it.each([["מה מחיר מניית טסלה?", "TSLA"], ["Tesla news", "TSLA"], ["דיבידנד קוקה קולה", "KO"], ["מחיר אמזון", "AMZN"], ["חדשות אנבידיה", "NVDA"], ["Google stock price", "GOOGL"]])("resolves the widened name table: %s", (text, symbol) => {
    expect(parseCompanyAsk(text)?.symbol ?? parseDividendRequest(text)?.symbol).toBe(symbol);
  });
});

describe("dividend follow-ups with a remembered company", () => {
  it("answers the user's example without re-naming the company", () => {
    expect(parseDividendRequest("וכמה דיבידנד אקבל על 100 מניות?", "AAPL")).toMatchObject({ symbol: "AAPL", shares: 100, focus: "expected" });
    expect(parseDividendRequest("וכמה דיבידנד אקבל על 100 מניות?")).toBeNull();
  });
  it("never hijacks a definitional question", () => expect(parseDividendRequest("מה זה דיבידנד?", "AAPL")).toBeNull());
});

describe("planner routes for the company desk", () => {
  it("routes price and news", () => {
    expect(planQuestion("מה מחיר מניית אפל?").route).toBe("quote");
    expect(planQuestion("חדשות אפל").route).toBe("companynews");
  });
  it("threads the company through an ordered compound request", () => {
    const plan = planExplicitRequest("מחיר מניית אפל; כמה דיבידנד אקבל על 100 מניות; סיכום חדשות");
    expect(plan?.steps.map((step) => step.plan?.route)).toEqual(["quote", "dividends", "companynews"]);
    expect(plan?.steps[1].plan?.dividends).toMatchObject({ symbol: "AAPL", shares: 100 });
    expect(plan?.steps[2].plan?.companynews?.symbol).toBe("AAPL");
  });
});

describe("company desk loaders", () => {
  it("returns only verified quotes", async () => {
    const asset = { symbol: "AAPL", name: "Apple", price: 250.5, currency: "USD", changePercent: 1.2, timestamp: "2026-12-12T21:00:00Z", freshness: "recent", dataSource: "yahoo_finance", isMock: false, history: [] };
    expect(await loadQuote("AAPL", (async () => ({ ok: true, json: async () => ({ assets: [asset] }) })) as unknown as typeof fetch)).toMatchObject({ symbol: "AAPL", price: 250.5 });
    expect(await loadQuote("AAPL", (async () => ({ ok: true, json: async () => ({ assets: [{ ...asset, price: null, freshness: "unavailable" }] }) })) as unknown as typeof fetch)).toBeNull();
    expect(await loadQuote("AAPL", (async () => ({ ok: true, json: async () => ({ assets: [{ ...asset, isMock: true }] }) })) as unknown as typeof fetch)).toBeNull();
    expect(await loadQuote("AAPL", (async () => { throw new Error("network"); }) as unknown as typeof fetch)).toBeNull();
    expect(await loadQuote("AAPL", (async () => ({ ok: true, json: async () => { throw new Error("html"); } }) as unknown as typeof fetch))).toBeNull();
  });
  it("rejects quotes with mismatched symbols or unusable source fields", async () => {
    const asset = { symbol: "AAPL", price: 250, currency: "USD", timestamp: "2026-12-12T21:00:00Z", freshness: "recent", dataSource: "yahoo_finance", isMock: false };
    for (const override of [{ symbol: "MSFT" }, { price: -1 }, { dataSource: null }, { timestamp: "invalid" }, { currency: null }, { freshness: "simulated" }]) {
      const fetcher = (async () => ({ ok: true, json: async () => ({ assets: [{ ...asset, ...override }] }) })) as unknown as typeof fetch;
      expect(await loadQuote("AAPL", fetcher)).toBeNull();
    }
  });
  it("serves headline items or nothing", async () => {
    const item = { id: "1", title: "t", url: "https://example.com", source: "s", publishedAt: "2026-12-12T10:00:00Z", symbols: ["AAPL"], eventType: "earnings", classificationSource: "deterministic_headline_rules", implicationsSource: "none", eventLabel: { he: "דוחות", en: "Earnings" }, keyFacts: { he: [], en: [] }, implications: { he: [], en: [] } };
    expect(await loadCompanyNews("AAPL", (async () => ({ ok: true, json: async () => ({ available: true, items: [item], fetchedAt: "2026-12-13T10:00:00Z" }) })) as unknown as typeof fetch)).toMatchObject({ symbol: "AAPL" });
    expect(await loadCompanyNews("AAPL", (async () => ({ ok: true, json: async () => ({ available: false, items: [] }) })) as unknown as typeof fetch)).toBeNull();
    const fetcher = (async () => ({ ok: true, json: async () => ({ available: true, items: [{ ...item, symbols: ["MSFT"] }, { ...item, url: "http://example.com" }], fetchedAt: "2026-12-13T10:00:00Z" }) })) as unknown as typeof fetch;
    expect(await loadCompanyNews("AAPL", fetcher)).toBeNull();
  });
});
