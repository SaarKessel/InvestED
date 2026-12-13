// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageOverride, LanguageProvider } from "@/context/languageContext";
import { researchAsset } from "@/lib/research/assetResearchEngine";
import { InvestmentDebateSection } from "./InvestmentDebateSection";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
async function mount(simulated = false, language: "he" | "en" = "en") {
  const report = await researchAsset("AAPL", { fetchAsset: async (symbol) => ({ symbol, name: "Apple", price: 123, changePercent: 0, currency: "USD", assetType: "stock", history: [], dataSource: simulated ? "mock" : "yahoo_finance", isMock: simulated, freshness: simulated ? "simulated" : "recent" }) });
  const host = document.createElement("div"); document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<LanguageProvider><LanguageOverride language={language}><InvestmentDebateSection research={report!} /></LanguageOverride></LanguageProvider>));
  return { host, click: () => act(async () => host.querySelector("button")!.click()), clean: () => { act(() => root.unmount()); host.remove(); } };
}
afterEach(() => vi.unstubAllGlobals());

describe("Investment Committee inputs", () => {
  it("sends market facts only and keeps the inputs visible if the model is unavailable", async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => url === "/api/news" ? Response.json({ available: true, fetchedAt: "2026-12-13T16:00:00Z", items: [{ title: "Apple releases update", publishedAt: "2026-12-12T10:00:00Z", symbols: ["AAPL"] }] }) : Response.json({ fallback: true }));
    vi.stubGlobal("fetch", fetchMock);
    const ui = await mount();
    try {
      expect(fetchMock).not.toHaveBeenCalled(); await ui.click();
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(["/api/research-debate"]);
      const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
      expect(body.facts.lines).toContain("Last price 123.00 USD.");
      expect(body.facts.lines.join(" ")).not.toContain("Apple releases update");
      expect(ui.host.textContent).toContain("Last price 123.00 USD.");
      expect(ui.host.textContent).toContain("The AI debate is unavailable");
      expect(ui.host.querySelector("button")?.disabled).toBe(false);
    } finally { ui.clean(); }
  });

  it("does not ask for a debate from simulated figures, and labels them in Hebrew", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ fallback: true }));
    vi.stubGlobal("fetch", fetchMock);
    const ui = await mount(true, "he");
    try {
      await ui.click();
      expect(fetchMock).not.toHaveBeenCalled();
      expect(ui.host.textContent).toContain("נתוני הדמיה");
      expect(ui.host.querySelector("button")?.disabled).toBe(true);
    } finally { ui.clean(); }
  });
});
