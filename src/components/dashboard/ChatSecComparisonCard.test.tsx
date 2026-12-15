import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LanguageOverride, LanguageProvider } from "@/context/languageContext";
import { ToolResultCards } from "./resultCards";
import { decodeSnapshot, encodeSnapshot } from "@/lib/sec/compareSnapshot";
import type { CompareResult } from "@/lib/sec/compareDesk";

const data: CompareResult = {
  kind: "sec-comparison", span: "fy", tickers: ["AAPL", "MSFT"], generatedAt: "2026-12-15",
  cells: {
    revenue: {
      AAPL: { status: "ok", value: 478834000000, unit: "USD", period: { span: "fy", fy: 2026, fp: "FY", end: "2026-09-26" }, citation: { form: "10-K", filed: "2026-11-03", accn: "0000320193-26-000026", url: "https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/0000320193-26-000026-index.html" } },
      MSFT: { status: "ok", value: 281724000000, unit: "USD", period: { span: "fy", fy: 2026, fp: "FY", end: "2026-06-30" }, citation: { form: "10-K", filed: "2026-07-30", accn: "0000789019-26-000099", url: "https://www.sec.gov/Archives/edgar/data/789019/000078901926000099/0000789019-26-000099-index.html" } },
    },
    operatingIncome: {
      AAPL: { status: "ok", value: 150000000000, unit: "USD", period: { span: "fy", fy: 2026, fp: "FY", end: "2026-09-26" }, citation: { form: "10-K", filed: "2026-11-03", accn: "0000320193-26-000026", url: "https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/0000320193-26-000026-index.html" } },
      MSFT: { status: "refused", reason: "not-reported" },
    },
    netIncome: { AAPL: { status: "refused", reason: "not-reported" }, MSFT: { status: "refused", reason: "not-reported" } },
    epsDiluted: { AAPL: { status: "refused", reason: "not-reported" }, MSFT: { status: "refused", reason: "not-reported" } },
    operatingCashFlow: { AAPL: { status: "refused", reason: "not-reported" }, MSFT: { status: "refused", reason: "not-reported" } },
    operatingMargin: {
      AAPL: { status: "ok", computed: true, marginPct: 31.3, numerator: { value: 150000000000, accn: "0000320193-26-000026" }, denominator: { value: 478834000000, accn: "0000320193-26-000026" }, period: { span: "fy", fy: 2026, fp: "FY", end: "2026-09-26" }, citation: { form: "10-K", filed: "2026-11-03", accn: "0000320193-26-000026", url: "https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/0000320193-26-000026-index.html" } },
      MSFT: { status: "refused", reason: "not-reported" },
    },
  },
};

const render = (lang: "he" | "en") => renderToStaticMarkup(<LanguageProvider><LanguageOverride language={lang}><ToolResultCards message={{ comparesec: data }} onAsk={() => {}} /></LanguageOverride></LanguageProvider>);

describe("SEC comparison card", () => {
  it("renders each company with its own period, citation and a labeled calculation in English", () => {
    const html = render("en");
    expect(html).toContain('data-testid="sec-comparison-card"');
    expect(html).toContain("478,834,000,000 USD");
    expect(html).toContain("281,724,000,000 USD");
    expect(html).toContain("ended 2026-09-26");
    expect(html).toContain("ended 2026-06-30");
    expect(html).toContain("31.3%");
    expect(html).toContain("Calculated");
    expect(html).toContain("No verified figure");
    expect(html).toContain("sec.gov/Archives/edgar/data/320193");
    expect(html).toContain("Checked");
    expect(html).toContain("Save comparison");
    expect(html).toContain("Copy summary with sources");
  });
  it("renders in Hebrew with Hebrew labels", () => {
    const html = render("he");
    expect(html).toContain("השוואת דוחות");
    expect(html).toContain("הכנסות");
    expect(html).toContain("מחושב");
    expect(html).toContain("אין נתון מאומת");
    expect(html).toContain("שמירת ההשוואה");
  });
  it("round-trips a snapshot through the share-link encoding", () => {
    const decoded = decodeSnapshot(encodeSnapshot(data));
    expect(decoded).toEqual(data);
    expect(decodeSnapshot("not-a-snapshot")).toBeNull();
  });
});
