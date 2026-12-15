import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LanguageOverride, LanguageProvider } from "@/context/languageContext";
import { ToolResultCards } from "./resultCards";
import type { CompareCell, CompareResult } from "@/lib/sec/compareDesk";

const okCell: CompareCell = { status: "ok", value: 400000000000, unit: "USD", period: { span: "fy", fy: 2026, fp: "FY", end: "2026-09-26" }, citation: { form: "10-K", filed: "2026-11-03", accn: "0000320193-26-000026", url: "https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/0000320193-26-000026-index.html" } };
const refused = (reason: CompareCell extends never ? never : string): CompareCell => ({ status: "refused", reason: reason as never });

function tableWith(reason: string): CompareResult {
  return {
    kind: "sec-comparison", span: "fy", tickers: ["AAPL", "MSFT"], generatedAt: "2026-12-15",
    cells: {
      revenue: { AAPL: okCell, MSFT: refused(reason) },
      operatingIncome: { AAPL: okCell, MSFT: refused(reason) },
      netIncome: { AAPL: okCell, MSFT: refused(reason) },
      epsDiluted: { AAPL: okCell, MSFT: refused(reason) },
      operatingCashFlow: { AAPL: okCell, MSFT: refused(reason) },
      operatingMargin: { AAPL: okCell, MSFT: refused(reason) },
    },
  };
}
const render = (data: CompareResult, lang: "he" | "en") => renderToStaticMarkup(<LanguageProvider><LanguageOverride language={lang}><ToolResultCards message={{ comparesec: data }} onAsk={() => {}} /></LanguageOverride></LanguageProvider>);

describe("SEC comparison card refusal reasons", () => {
  it.each([
    ["ytd-only", "Only a year-to-date figure in the covered SEC data", "בנתוני ה־SEC שבכיסוי יש רק נתון מצטבר"],
    ["annual-covers-quarter", "the latest filing is the annual report", "הדוח העדכני הוא הדוח השנתי"],
    ["metric-absent", "not reported for this company in the covered SEC data", "לא מדווח עבור החברה בנתוני ה־SEC"],
    ["unavailable", "temporarily unavailable", "לא זמינים זמנית"],
    ["margin-not-computed", "an input above has no verified figure", "לאחד המרכיבים אין נתון מאומת"],
  ])("renders grounded copy for %s in both languages", (reason, en, he) => {
    expect(render(tableWith(reason), "en")).toContain(en);
    expect(render(tableWith(reason), "he")).toContain(he);
  });

  it("keeps the generic message for legacy and unknown reasons", () => {
    expect(render(tableWith("not-reported"), "en")).toContain("No verified figure");
    expect(render(tableWith("not-reported"), "he")).toContain("אין נתון מאומת");
    expect(render(tableWith("some-future-reason"), "en")).toContain("No verified figure");
  });

  it("renders a compact one-line chip in a closed summary with the full sentence in the detail", () => {
    const html = render(tableWith("annual-covers-quarter"), "en");
    expect(html).toContain("<details");
    expect(html).toContain("<summary");
    expect(html).toContain("No standalone quarter</summary>");
    expect(html).not.toContain("<details open");
    const heHtml = render(tableWith("ytd-only"), "he");
    expect(heHtml).toContain("נתון מצטבר בלבד</summary>");
    expect(heHtml).toContain("בנתוני ה־SEC שבכיסוי יש רק נתון מצטבר מתחילת השנה");
  });

  it("keeps legacy and unknown reasons flat with no expansion", () => {
    expect(render(tableWith("not-reported"), "en")).not.toContain("<details");
    expect(render(tableWith("some-future-reason"), "en")).not.toContain("<details");
  });

  it("does not show a reason for valid cells", () => {
    const html = render(tableWith("ytd-only"), "en");
    expect(html).toContain("400,000,000,000 USD");
  });
});
