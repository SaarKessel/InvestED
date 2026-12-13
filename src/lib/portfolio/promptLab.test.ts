import { describe, expect, it } from "vitest";
import { analyzePortfolio, parsePortfolioPrompt, type PortfolioDraft } from "./promptLab";
import en from "@/locales/en.json";
import he from "@/locales/he.json";

describe("portfolio prompt intake", () => {
  it.each([en.portfolio_lab_example, he.portfolio_lab_example])("extracts and preserves the supplied example: %s", (text) => {
    expect(parsePortfolioPrompt(text)).toEqual({ ok: true, draft: { amount: 100000, currency: "ILS", weights: { stocks: 60, bonds: 30, cash: 10, other: 0 } } });
  });
  it.each([["$25,000.50, 100% cash.", 25000.5, "USD"], ["100% cash, EUR 100.01.", 100.01, "EUR"], ["100% stocks, 100 GBP.", 100, "GBP"], ["100% מזומן, 500 שקל.", 500, "ILS"]])("parses amount and currency for %s", (text, amount, currency) => {
    expect(parsePortfolioPrompt(String(text))).toMatchObject({ ok: true, draft: { amount, currency } });
  });
  it.each([
    ["100,000, 60% stocks and 40% bonds", "currency"], ["100 USD and 100 ILS; 100% cash", "currency"],
    ["100 USD, 60% stocks and 39% bonds", "weight_total"], ["100 USD, 60% stocks and 40% stocks", "weights"],
    ["100 USD, 60% SPY and 40% cash", "weights"], ["100 USD, 100% stocks, exclude Tesla", "unsupported"],
    ["100 USD, 100% cash with 10 years", "unsupported"], ["100 USD, -100% cash", "unsupported"],
    ["100 USD, 100% cash and 8% return", "weights"], ["100 USD, 100% stocks. What should I buy?", "advice"],
    ["100 USD, 100% stocks SPY", "unsupported"], ["1.234,56 USD, 100% cash", "currency"],
    ["0 USD, 100% cash", "amount"], ["100 USD, 60% stocks and 33.333% bonds", "weights"],
  ])("does not fill gaps or drop unsupported terms: %s", (text, issue) => expect(parsePortfolioPrompt(text)).toEqual({ ok: false, issue }));
});

describe("fixed allocation and shock math", () => {
  it("reproduces cash amounts and independently calculated stress outcomes", () => {
    const draft: PortfolioDraft = { amount: 100000, currency: "ILS", weights: { stocks: 60, bonds: 30, cash: 10, other: 0 } };
    expect(analyzePortfolio(draft)).toMatchObject({ positions: [{ amount: 60000 }, { amount: 30000 }, { amount: 10000 }], largest: { key: "stocks", pct: 60 }, scenarios: [{ key: "equity", pct: -19.5, change: -19500, ending: 80500 }, { key: "rates", pct: -10.5, change: -10500, ending: 89500 }] });
  });
  it("conserves minor units for rounding and keeps cash flat in the defined shock, not as a general guarantee", () => {
    const r = analyzePortfolio({ amount: 1.01, currency: "USD", weights: { stocks: 0, bonds: 33.33, cash: 33.33, other: 33.34 } });
    expect(r.positions.reduce((sum, p) => sum + Math.round(p.amount * 100), 0)).toBe(101);
    expect(analyzePortfolio({ amount: 1.01, currency: "USD", weights: { stocks: 0, bonds: 0, cash: 100, other: 0 } }).scenarios.map((s) => s.ending)).toEqual([1.01, 1.01]);
  });
});
