import { MemoryRouter } from "react-router-dom";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "@/context/languageContext";
import { simulateMarketEvent } from "@/lib/simulator/marketEvents";
import { ToolResultCards } from "./resultCards";
import { RESULT_KEYS } from "./resultKeys";

describe("result card registry", () => {
  it("covers the twenty approved result types", () => {
    expect([...RESULT_KEYS].sort()).toEqual(["calc", "companynews", "comparesec", "copyfund", "desk", "dividends", "earnings", "etf", "filings", "fx", "historicalclose", "ledger", "macro", "marketsim", "math", "oos", "prov", "quote", "scenario", "symbol", "wb"]);
  });
  it("renders nothing when the message has no structured result", () => {
    expect(renderToStaticMarkup(<LanguageProvider><ToolResultCards message={{}} onAsk={() => {}} /></LanguageProvider>)).toBe("");
  });
  it("places source below the financial result and isolates its exact date", () => {
    const html = renderToStaticMarkup(<MemoryRouter><LanguageProvider><ToolResultCards message={{ historicalclose:{symbol:"AAPL",date:"2024-03-01",close:179.66,currency:"USD"},prov:{state:"provider",source:{en:"Yahoo Finance",he:"Yahoo Finance"},asOf:"2024-03-01"} }} onAsk={() => {}} /></LanguageProvider></MemoryRouter>);
    expect(html.indexOf('data-testid="historical-close-card"')).toBeGreaterThan(-1);
    expect(html.indexOf('data-testid="provenance"')).toBeGreaterThan(html.indexOf('data-testid="historical-close-card"'));
    expect(html).toContain('<time dateTime="2024-03-01"><bdi>2024-03-01</bdi></time>');
  });
  it("renders the card registered for a result type", () => {
    const html = renderToStaticMarkup(<LanguageProvider><ToolResultCards message={{ marketsim: simulateMarketEvent({ kind: "bubble" }) }} onAsk={() => {}} /></LanguageProvider>);
    expect(html).toContain('data-testid="market-sim-label-top"');
  });
});
