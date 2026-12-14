import { describe, expect, it } from "vitest";
import { loadFx, parseFxRequest } from "./fxDesk";
import { loadWb, parseWbRequest } from "./worldBankDesk";
import { runMathDesk } from "./mathDesk";
import { practiceForConcept } from "./conceptPractice";
import { loanExpression } from "./scenarioDesk";
const now = new Date("2026-12-14T09:00:00Z");
const response = (data: unknown) => (async () => Response.json(data)) as typeof fetch;
const wb = { country: "DEU", indicator: "inflation" as const, countryName: { en: "Germany", he: "גרמניה" } };
const fx = { amount: 100, from: "USD", to: "EUR" };
const row = (year: string, value: number, countryiso3code = "DEU", id = "FP.CPI.TOTL.ZG") => ({ date: year, value, countryiso3code, indicator: { id } });

describe("fixed product workflows, FX and country data", () => {
  it.each([
    ["Convert 100 USD to EUR", fx],
    ["כמה זה 100 דולר באירו", fx],
    ["Convert 100 USD to EUR on 2024-03-01", { ...fx, requestedDate: "2024-03-01" }],
    ["כמה זה 100 דולר באירו בשנת 2024?", null],
    ["Convert 100 USD to EUR and JPY", null],
    ["What is USD/EUR today?", { amount: 1, from: "USD", to: "EUR" }],
    ["How many EUR is 100 USD?", fx],
    ["How many euros is 100 dollars?", fx],
    ["What is the difference between USD and EUR?", null],
    ["convert 100-200 USD to EUR", null],
    ["The fee is 5. Convert 100 USD to EUR", null],
  ])("preserves the requested currency, amount and time: %s", (prompt, expected) => expect(parseFxRequest(prompt)).toEqual(expected));
  it.each([0, -1, Infinity])("rejects invalid FX rate %s", async (rate) => expect(await loadFx(fx, response({ base: "USD", date: "2026-12-11", rates: { EUR: rate } }), now)).toBeNull());
  it.each([
    { base: "JPY", date: "2026-12-11" }, { base: "USD", date: "2026-12-15" }, { base: "USD", date: "2026-02-30" },
  ])("rejects a mismatched or impossible FX observation %#", async (quote) => expect(await loadFx(fx, response({ ...quote, rates: { EUR: 0.92 } }), now)).toBeNull());
  it("accepts the valid reference result and labels its actual observation date", async () => expect(await loadFx(fx, response({ base: "USD", date: "2026-12-11", rates: { EUR: 0.92 } }), now)).toEqual({ ...fx, date: "2026-12-11", rate: 0.92, result: 92 }));
  it.each(["Compare inflation and unemployment in Germany", "Inflation in Germany in 2099", "אינפלציה בגרמניה בשנת 2099", "Compare inflation in Germany and France"])("never reports a different series as the requested one: %s", (q) => expect(parseWbRequest(q)).toBeNull());
  it("accepts valid WB rows and discards wrong geography, indicator and future rows", async () => {
    const points = await loadWb(wb, response([{}, [row("2024", 3), row("2025", 2), row("2026", 80, "JPN"), row("2023", 81, "DEU", "SL.UEM.TOTL.ZS"), row("2028", 82)]]), now);
    expect(points?.points).toEqual([{ year: "2024", value: 3 }, { year: "2025", value: 2 }]);
  });
  it("does not put conflicting same-year values on an observed data card", async () => expect(await loadWb(wb, response([{}, [row("2024", 3), row("2024", 8)]]), now)).toBeNull());
});

describe("fixed product workflows, learning and exact calculations", () => {
  it.each([["-2^2", -4], ["(-2)^2", 4], ["2^-2", .25], ["2^3^2", 512]])("follows arithmetic precedence: %s", (q, expected) => expect(runMathDesk(q)?.value).toBe(expected));
  it("does not strip a negative loan rate and display a positive one", () => expect(loanExpression("a loan of 200000 at -5% for 30 years")).toBeNull());
  it("does not present a variable rate as fixed", () => expect(loanExpression("a mortgage of 200000 at a variable 5% rate for 30 years")).toBeNull());
  it("teaches fixed-dollar DCA, not fixed-share purchases", () => {
    const p = practiceForConcept("dollar-cost-averaging")!;
    expect(p.options[p.correct]).toEqual({ en: "6.67", he: "6.67" });
    expect(p.prompt.en).toContain("100 units of money each time");
    expect(p.explanation.en).toContain("30 units");
    expect(p.explanation.he).toContain("30 יחידות");
  });
});
