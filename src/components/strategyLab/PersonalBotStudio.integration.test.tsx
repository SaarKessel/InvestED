// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/context/languageContext";
import { ThemeProvider } from "@/hooks/useTheme";
import { AnalysisProvider } from "@/context/AnalysisContext";
import { ChatToolPanel } from "@/components/dashboard/ChatToolPanel";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLDivElement;
const findButton = (text: string) => [...host.querySelectorAll("button")].find((button) => button.textContent?.trim() === text)!;
const click = (label: string) => act(() => findButton(label).click());
const results = () => host.querySelector("[data-bot-result]")?.textContent;

beforeEach(() => {
  vi.stubEnv("VITE_LOCAL_BOT_STUDIO", "1");
  localStorage.clear();
  sessionStorage.clear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function render(language: "en" | "he") {
  localStorage.setItem("invested_language_preference", language);
  await act(async () => {
    root.render(<MemoryRouter initialEntries={["/strategy-lab"]}><LanguageProvider><ThemeProvider><AnalysisProvider><ChatToolPanel/></AnalysisProvider></ThemeProvider></LanguageProvider></MemoryRouter>);
  });
  await vi.waitFor(async () => {
    // Give the lazy chat-tool page and then its lazy studio boundary a flush.
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)); });
    expect(host.querySelector("#personal-bot")).not.toBeNull();
  }, { timeout: 3000 });
}

const locales = [
  { lang: "en", run: "Run 3 sample scenarios", sample: "Use example", reset: "Reset design", name: "North Star", color: "blue", original: "My trading bot" },
  { lang: "he", run: "הרצת 3 תרחישים לדוגמה", sample: "שימוש בדוגמה", reset: "איפוס עיצוב", name: "כוכב הצפון", color: "green", original: "בוט המסחר שלי" },
] as const;

describe("personal bot via the existing Strategy Lab chat-tool wrapper", () => {
  it.each(locales)("changes appearance only and writes no storage or network ($lang)", async ({ lang, run, sample, reset, name, color, original }) => {
    const network = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Unexpected network request"));
    await render(lang);
    expect(host.querySelector('[data-testid="chat-tool-panel"] #personal-bot')).not.toBeNull();
    const storage = vi.spyOn(Storage.prototype, "setItem");
    click(run);
    const before = results();
    expect(host.querySelectorAll("#personal-bot textarea")).toHaveLength(1);
    expect(host.querySelectorAll("[data-scenario-choice]")).toHaveLength(3);
    expect(before).toContain("%");
    click(sample);
    expect(host.querySelector("[data-bot-name]")?.textContent).toBe(name);
    expect(host.querySelector(`[data-layout="compact"][data-palette="${color}"]`)).not.toBeNull();
    act(() => host.querySelector<HTMLButtonElement>("[data-layout-choice=cards]")!.click());
    expect(host.querySelector(`[data-layout="cards"][data-palette="${color}"]`)).not.toBeNull();
    act(() => host.querySelector<HTMLButtonElement>("[data-detail-choice=guided]")!.click());
    expect(host.querySelector("[data-guided]")).not.toBeNull();
    const metrics = host.querySelector("[data-metrics]")?.textContent;
    click(run);
    expect(host.querySelector("[data-metrics]")?.textContent).toBe(metrics);
    act(() => host.querySelector<HTMLButtonElement>("[data-scenario-choice=trend]")!.click());
    expect(host.querySelector("[data-bot-scenario=trend] [data-trade-summary]")?.textContent).toBe(lang === "he" ? "הבוט נשאר במזומן. לא היו עסקאות." : "The bot stayed in cash. No trades.");
    act(() => host.querySelector<HTMLButtonElement>("[data-scenario-choice=range]")!.click());
    click(reset);
    expect(host.querySelector("[data-bot-name]")?.textContent).toBe(original);
    expect(results()).toBe(before);
    const choose = (selector: string) => act(() => host.querySelector<HTMLButtonElement>(selector)!.click());
    choose("[data-strategy-choice=mix]");
    choose("[data-split-choice=rsi_more]");
    expect(host.querySelector("[data-bot-weights]")?.textContent).toContain("RSI 70%");
    expect(host.querySelector("[data-bot-weights]")?.textContent).toContain("MACD 30%");
    expect(host.querySelector("[data-metrics]")).toBeNull();
    click(run);
    expect(results()).not.toBe(before);
    expect(host.querySelector("[data-metrics]")).not.toBeNull();
    const beforeRisk = host.querySelector("[data-metrics]")?.textContent;
    choose("[data-risk-choice=large]");
    expect(host.querySelector("[data-risk-preview]")?.textContent).toContain("50%");
    expect(host.querySelector("[data-bot-weights]")?.textContent).toContain("RSI 70%");
    expect(host.querySelector("[data-metrics]")).toBeNull();
    click(run);
    expect(host.querySelector("[data-metrics]")?.textContent).not.toBe(beforeRisk);
    choose("[data-replay-toggle]");
    expect(host.querySelector("[data-replay-total]")?.textContent).toBe("$10,000.00");
    expect(host.querySelector("[data-replay-slider]")?.getAttribute("max")).toBe("99");
    expect(host.querySelector("[data-replay-line]")?.getAttribute("points")?.split(" ")).toHaveLength(1);
    choose("[data-scenario-choice=trend]");
    expect(host.querySelector("[data-bot-replay]")).toBeNull();
    expect(storage).not.toHaveBeenCalled();
    expect(network).not.toHaveBeenCalled();
  });
});
