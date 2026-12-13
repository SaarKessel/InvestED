// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageOverride, LanguageProvider } from "@/context/languageContext";
import { AssetResearchView } from "./AssetResearchView";
import type { MarketAsset } from "@/types";

const { quote, ask } = vi.hoisted(() => ({ quote: vi.fn(), ask: vi.fn() }));
vi.mock("@/lib/marketData", () => ({ fetchMarketAssetBySymbol: quote }));
vi.mock("@/context/useAnalysis", () => ({ useAnalysis: () => ({ askCopilot: ask }) }));
vi.mock("./ResearchHistoryChart", () => ({ ResearchHistoryChart: () => null }));
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const asset = (symbol: string) => ({ symbol, name: symbol, price: 100, changePercent: 0, assetType: "stock", history: [] } as MarketAsset);
let host: HTMLDivElement;
let root: Root;
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}
function mount(language: "en" | "he" = "en") {
  act(() => root.render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><LanguageProvider><LanguageOverride language={language}><AssetResearchView /></LanguageOverride></LanguageProvider></MemoryRouter>));
}
const input = () => host.querySelector<HTMLInputElement>("#asset-search")!;
async function search(symbol: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), symbol);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
}
const button = (label: string) => [...host.querySelectorAll("button")].find((item) => item.textContent === label)!;
async function click(label: string) { await act(async () => button(label).click()); }
beforeEach(() => {
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  quote.mockReset().mockImplementation(async (symbol: string) => asset(symbol)); ask.mockReset();
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("Asset Research request lifecycle", () => {
  it("discards an old Copilot reply when a new asset is selected", async () => {
    const old = deferred<{ response: { text: string } }>();
    ask.mockReturnValueOnce(old.promise).mockResolvedValueOnce({ response: { text: "MSFT answer" } });
    mount(); await search("AAPL"); await click("Ask Copilot");
    await search("MSFT"); await click("Ask Copilot");
    await act(async () => old.resolve({ response: { text: "Old AAPL answer" } }));
    expect(host.textContent).toContain("MSFT answer");
    expect(host.textContent).not.toContain("Old AAPL answer");
  });
  it("keeps the newer quote when earlier search resolves later", async () => {
    const old = deferred<MarketAsset>();
    quote.mockReturnValueOnce(old.promise);
    mount(); await search("AAPL"); await search("MSFT");
    await act(async () => old.resolve(asset("AAPL")));
    expect(host.querySelector("#asset-title")?.textContent).toContain("MSFT");
  });
  it("shows pending and retry states without sending duplicate requests", async () => {
    const failure = deferred<{ response: { text: string } }>();
    ask.mockReturnValueOnce(failure.promise).mockResolvedValueOnce({ response: { text: "Explanation" } });
    mount(); await search("AAPL"); await click("Ask Copilot"); await click("Ask Copilot");
    expect(ask).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("Copilot is preparing the explanation");
    await act(async () => failure.resolve({ response: { text: " " } }));
    expect(host.textContent).toContain("Try asking again.");
    await click("Ask Copilot");
    expect(host.textContent).toContain("Explanation");
    expect(ask).toHaveBeenCalledTimes(2);
  });
  it("compares a second asset without refetching the first or inventing absent figures", async () => {
    quote.mockImplementation(async (symbol: string) => symbol === "MSFT"
      ? { ...asset(symbol), price: 200, currency: "USD", dataSource: "yahoo_finance", freshness: "recent", isMock: false, timestamp: "2026-12-11T21:00:00Z" }
      : { ...asset(symbol), price: 100, currency: "ILS" });
    mount(); await search("AAPL"); await click("Compare another asset");
    const panel = host.querySelector("[data-testid=research-comparison]")!;
    const input = panel.querySelector("input")!;
    async function compare(value: string) {
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await click("Compare");
    }
    await compare("Apple");
    expect(panel.textContent).toContain("Choose a different asset");
    expect(quote).toHaveBeenCalledTimes(1);
    await compare("MSFT");
    const table = panel.querySelector("table")!;
    expect(table.textContent).toContain("AAPLMSFT");
    expect(table.textContent).toContain("100.00 ILS");
    expect(table.textContent).toContain("200.00 USD");
    expect(table.textContent).toContain("Unavailable");
    expect(table.textContent).toContain("Yahoo Finance");
    expect(quote.mock.calls.map(([symbol]) => symbol)).toEqual(["AAPL", "MSFT"]);
    await search("NVDA");
    expect(host.querySelector("[data-testid=research-comparison]")).toBeNull();
  });
  it("uses a Hebrew question when the Research UI is Hebrew", async () => {
    ask.mockResolvedValue({ response: { text: "תשובה" } });
    mount("he"); await search("AAPL"); await click("שאל את ה-Copilot");
    expect(ask).toHaveBeenCalledWith(expect.stringMatching(/[\u0590-\u05FF].*AAPL/));
  });
});
