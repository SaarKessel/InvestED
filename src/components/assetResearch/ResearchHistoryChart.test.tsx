// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
class TestResizeObserver { observe() {} unobserve() {} disconnect() {} }
globalThis.ResizeObserver = TestResizeObserver as unknown as typeof ResizeObserver;
import { LanguageProvider } from "@/context/languageContext";
import type { CandleDatum } from "@/types";
import { ResearchHistoryChart } from "./ResearchHistoryChart";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
const history: CandleDatum[] = Array.from({ length: 90 }, (_, index) => ({
  date: new Date(Date.UTC(2026, 5, 1 + index)).toISOString().slice(0, 10), open: 100 + index, high: 101 + index,
  low: 99 + index, close: 100 + index, price: 100 + index,
}));
let root: Root;
let container: HTMLDivElement;
beforeEach(() => { container = document.createElement("div"); document.body.append(container); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); container.remove(); });
const render = (data: CandleDatum[]) => act(() => root.render(<LanguageProvider><ResearchHistoryChart history={data} currency="USD"/></LanguageProvider>));

describe("research chart observation ranges", () => {
  it("starts with all observations and switches to 22 without changing the data", () => {
    render(history);
    expect(container.querySelector('[role="img"]')?.getAttribute("aria-label")).toContain("90 תצפיות");
    const first = [...container.querySelectorAll("button")].find(button => button.textContent?.includes("22"));
    expect(first).toBeTruthy();
    act(() => first!.click());
    expect(first!.getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelector('[role="img"]')?.getAttribute("aria-label")).toContain("22 תצפיות");
    expect(history).toHaveLength(90);
    const tableToggle = [...container.querySelectorAll("button")].find(button => button.textContent?.includes("הצג נתונים בטבלה"));
    expect(tableToggle).toBeTruthy();
    act(() => tableToggle!.click());
    expect(tableToggle!.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelectorAll("#research-history-data-table tbody tr")).toHaveLength(22);
    expect([...container.querySelectorAll("button")].some(button => button.textContent?.includes("66"))).toBe(true);
  });
  it("does not offer a range longer than the available history", () => {
    render(history.slice(0, 60));
    expect([...container.querySelectorAll("button")].some(button => button.textContent?.includes("66"))).toBe(false);
    expect(container.querySelector('[role="img"]')?.getAttribute("aria-label")).toContain("60 תצפיות");
  });
  it("recolors on selected period, does not infer trend from the daily quote, and supports neutral", () => {
    const changing = history.map((row, i) => ({...row, close:i < 68 ? 100 + i : 190 - i / 2}));
    render(changing);
    const plot = container.querySelector('[role="img"]')!;
    expect(plot.getAttribute('data-trend')).toBe('up');
    act(() => [...container.querySelectorAll('button')].find(b=>b.textContent?.includes('22'))!.click());
    expect(plot.getAttribute('data-trend')).toBe('down');
    render(history.map(row=>({...row, close:100})));
    expect(plot.getAttribute('data-trend')).toBe('flat');
  });
  it("recalculates the worst historical close decline and dates when the range changes", () => {
    const closes = history.map((row, i) => ({ ...row, close: i === 4 ? 200 : i === 5 ? 100 : i === 73 ? 125 : 150 }));
    render(closes);
    const drawdown = () => container.querySelector('[data-testid="research-close-drawdown"]')!;
    expect(drawdown().textContent).toContain("50.00%");
    expect([...drawdown().querySelectorAll('time')].map(item => item.dateTime)).toEqual([history[4].date, history[5].date]);
    act(() => [...container.querySelectorAll('button')].find(b => b.textContent?.includes('22'))!.click());
    expect(drawdown().textContent).toContain("16.67%");
    expect([...drawdown().querySelectorAll('time')].map(item => item.dateTime)).toEqual([history[68].date, history[73].date]);
    expect(drawdown().textContent).toContain("איך מחשבים?");
  });
  it("marks absent history unavailable rather than drawing an invented curve", () => {
    render([]);
    expect(container.textContent).toContain("הנתונים אינם זמינים");
    expect(container.querySelector('[role="img"]')).toBeNull();
  });
});
