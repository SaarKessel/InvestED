import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LanguageOverride, LanguageProvider } from "@/context/languageContext";
import { ToolResultCards } from "./resultCards";
import type { EarningsAnswer } from "@/lib/copilot/earningsDesk";

const ok: EarningsAnswer = {
  status: "ok",
  company: { ticker: "AAPL", name: { en: "Apple", he: "אפל" }, entity: "Apple Inc." },
  metric: "revenue",
  period: { span: "fy", fy: 2026, fp: "FY", start: "2025-09-28", end: "2026-09-26" },
  value: 478834000000, unit: "USD",
  citation: { form: "10-K", filed: "2026-11-03", accn: "0000320193-26-000026", url: "https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/" },
  compare: { prior: { end: "2025-09-27", value: 416161000000, accn: "0000320193-25-000079" }, changePct: 15.1 },
};
const refused: EarningsAnswer = {
  status: "refused",
  company: { ticker: "JPM", name: { en: "JPMorgan Chase", he: "ג'יי פי מורגן" }, entity: "JPMorgan Chase & Co." },
  metric: "operatingIncome", reason: "not-reported", latestAvailableEnd: "2026-09-30",
};
const render = (lang: "he" | "en", data: EarningsAnswer) => renderToStaticMarkup(<LanguageProvider><LanguageOverride language={lang}><ToolResultCards message={{ earnings: data }} onAsk={() => {}} /></LanguageOverride></LanguageProvider>);

describe("earnings card in the registry", () => {
  it("renders the figure, exact period, comparison and SEC citation in English", () => {
    const html = render("en", ok);
    expect(html).toContain('data-testid="earnings-card"');
    expect(html).toContain("478,834,000,000 USD");
    expect(html).toContain("fiscal year 2026 (ended 2026-09-26)");
    expect(html).toContain("+15.1%");
    expect(html).toContain("Form 10-K");
    expect(html).toContain("2026-11-03");
    expect(html).toContain("0000320193-26-000026");
    expect(html).toContain("sec.gov/Archives");
    expect(html).not.toMatch(/[א-ת]/);
  });
  it("renders fully in Hebrew", () => {
    const html = render("he", ok);
    expect(html).toContain("אפל");
    expect(html).toContain("הכנסות");
    expect(html).toContain("שנת הכספים 2026");
    expect(html).toContain("לפי כללי החשבונאות האמריקאיים");
  });
  it("renders an honest refusal with the latest available period, not a number", () => {
    const html = render("he", refused);
    expect(html).toContain("לא מצאתי בנתוני ה־SEC");
    expect(html).toContain("2026-09-30");
    expect(html).not.toContain("$");
    const en = render("en", refused);
    expect(en).toContain("could not verify this metric");
  });
});
