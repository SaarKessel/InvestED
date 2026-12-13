// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageOverride, LanguageProvider } from "@/context/languageContext";
import { researchAsset } from "@/lib/research/assetResearchEngine";
import { ScenarioBriefSection } from "./ScenarioBriefSection";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
const mount = async () => {
  const info = await researchAsset("AAPL", { fetchAsset: async (symbol) => ({ symbol, name: "Apple", price: 123, changePercent: 0, currency: "USD", assetType: "stock", history: [], dataSource: "yahoo_finance", isMock: false, freshness: "recent" }) });
  const host = document.createElement("div"); document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<LanguageProvider><LanguageOverride language="en"><ScenarioBriefSection research={info!} /></LanguageOverride></LanguageProvider>));
  return { host, click: () => act(async () => host.querySelector("button")!.click()), clean: () => { act(() => root.unmount()); host.remove(); } };
};
afterEach(() => vi.unstubAllGlobals());

describe("Research scenario evidence", () => {
  it("requests only validated selected-company headlines and keeps publisher titles out of the model facts", async () => {
    const fetchMock = vi.fn(async (input: string, _options?: RequestInit) => {
      if (input === "/api/research-brief") return Response.json({ fallback: true });
      const headline = { id: "1", title: "Apple releases update", source: "Example News", url: "https://example.com/story", publishedAt: "2026-12-12T10:00:00Z", symbols: ["AAPL"], eventLabel: { en: "General", he: "כללי" } };
      return Response.json({ available: true, fetchedAt: "2026-12-13T16:00:00Z", items: [headline, { ...headline, id: "2", title: "MSFT headline", symbols: ["MSFT"] }, { ...headline, id: "3", title: "Invalid link", url: "http://example.com/bad" }] });
    });
    vi.stubGlobal("fetch", fetchMock);
    const p = await mount();
    try {
      expect(fetchMock).not.toHaveBeenCalled(); await p.click();
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(["/api/news?symbol=AAPL", "/api/research-brief"]);
      expect(fetchMock.mock.calls[1][1]?.body).not.toContain("Apple releases update");
      expect(p.host.textContent).toContain("Last price 123.00 USD");
      expect(p.host.textContent).toContain("Example News");
      expect(p.host.querySelector("a")?.href).toBe("https://example.com/story");
      expect(p.host.textContent).not.toContain("MSFT headline");
      expect(p.host.textContent).not.toContain("Invalid link");
    } finally { p.clean(); }
  });
  it("still shows computed facts when headlines and the AI estimate both fail", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const p = await mount();
    try {
      await p.click();
      expect(p.host.textContent).toContain("Last price 123.00 USD");
      expect(p.host.textContent).toContain("The AI estimate is not available right now");
      expect(p.host.textContent).toContain("Company headlines (separate from the AI estimate)");
      expect(p.host.querySelector("a")).toBeNull();
      expect(p.host.querySelector("button")?.disabled).toBe(false);
    } finally { p.clean(); }
  });

});
