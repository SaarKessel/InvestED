import { describe, expect, it } from "vitest";
import { extractAnnualFilingEvidence, profileEvidence, splitProfilePresentation } from "./annualFilingEvidence";

const now = new Date("2026-12-16T09:00:00Z"), cik = "0000320193";
const original = { start: "2024-09-29", end: "2025-09-27", filed: "2025-11-01", fp: "FY", form: "10-K", accn: "0000320193-25-000100", fy: 2025 };
const raw = (rev = [{ ...original, val: 500 }], ni = [{ ...original, val: 50 }]) => ({ facts: { "us-gaap": {
  RevenueFromContractWithCustomerExcludingAssessedTax: { units: { USD: rev, EUR: [{ ...original, val: 666 }] } },
  NetIncomeLoss: { units: { USD: ni } },
  StockholdersEquity: { units: { USD: [{ end: original.end, filed: original.filed, fp: original.fp, form: original.form, accn: original.accn, val: 900 }] } },
  LongTermDebt: { units: { USD: [{ end: original.end, filed: original.filed, fp: original.fp, form: original.form, accn: original.accn, val: 0 }] } },
} } });
const extract = (data: unknown) => extractAnnualFilingEvidence(data, cik, now);
const find = (data: unknown, key: string) => extract(data).find(row => row.key === key);

describe("annual evidence profile", () => {
  it("keeps raw units, exact periods, own filing evidence, and real zero", () => {
    const rows = extract(raw());
    expect(rows.find(row => row.key === "revenue")).toMatchObject({ value: 500, unit: "USD", accession: original.accn, start: original.start, end: original.end, filed: original.filed,
      url: "https://www.sec.gov/Archives/edgar/data/320193/000032019325000100/0000320193-25-000100-index.html" });
    expect(rows.find(row => row.key === "longTermDebt")).toMatchObject({ value: 0, start: null });
    expect(profileEvidence(rows, cik, now).netMargin).toBeNull();
  });
  it("does not confuse the filing's FY tag with an annual duration or original newer observation", () => {
    const bad = [
      { ...original, val: 9, start: "2025-06-28" },
      { ...original, val: 8, start: "2025-09-28", end: "2026-09-26", filed: "2026-12-17" },
      { ...original, val: 7, start: "2025-09-28", end: "2026-09-26", filed: "2026-05-01" },
      { ...original, val: 6, start: "2025-09-28", end: "2026-09-26", filed: "2026-10-28", accn: "invalid" },
      { ...original, val: 5, start: "2025-09-28", end: "2026-09-26", filed: "2026-10-28", form: "10-Q" },
    ];
    expect(find(raw(bad), "revenue")).toBeUndefined();
    expect(find(raw([...bad, { ...original, val: 500, fy: 2026 }]), "revenue")?.end).toBe(original.end);
  });
  it("chooses the earliest cited filing for the most recent verifiable period, not an unstated later restatement", () => {
    const revised = { ...original, val: 600, filed: "2026-11-01", accn: "0000320193-26-000100" };
    expect(find(raw([revised, { ...original, val: 500 }]), "revenue")?.value).toBe(500);
    expect(find(raw([{ ...original, val: 500 }, { ...original, val: 600 }]), "revenue")).toBeUndefined();
  });
  it("shows facts but never constructs margin across periods or filings or on nonpositive revenues", () => {
    const later = { ...original, filed: "2025-11-02", accn: "0000320193-25-000101", val: 50 };
    for (const x of [raw(undefined, [later]), raw(undefined, [{ ...original, start: "2024-09-28", val: 50 }]), raw([{ ...original, val: 0 }]), raw([{ ...original, val: -100 }])]) {
      const report = profileEvidence(extract(x), cik, now);
      expect(report.rows.some(row => row.key === "netIncome")).toBe(true);
      expect(report.netMargin).toBeNull();
    }
  });
  it("omits a discontinued metric more than 400 days older than the latest verified period", () => {
    const rows = extract(raw());
    const aged = rows.map(row => row.key === "longTermDebt" ? { ...row, end: "2023-09-30", filed: "2023-11-01", accession: "0000320193-23-000100" } : row);
    const result = profileEvidence(aged, cik, now);
    expect(result.rows.some(row => row.key === "longTermDebt")).toBe(false);
    expect(result.netMargin).toBeNull();
  });
  it("uses the line from the checked Walmart income statement rather than the net sales subset", () => {
    const wmt = "0000104169";
    const period = { ...original, start: "2025-02-01", end: "2026-01-31", filed: "2026-03-13", accn: "0000104169-26-000055" };
    const data = raw([{ ...period, val: 706_413_000_000 }], [{ ...period, val: 21_893_000_000 }]);
    const g = { ...data.facts["us-gaap"], Revenues: { units: { USD: [{ ...period, val: 713_163_000_000 }] } } };
    const evidence = extractAnnualFilingEvidence({ facts: { "us-gaap": g } }, wmt, now);
    const profile = profileEvidence(evidence, wmt, now);
    expect(profile.rows.find(row => row.key === "revenue")).toMatchObject({ value: 713_163_000_000, tag: "Revenues" });
    expect(profile.netMargin).toMatchObject({ pct: 3.1, basis: "totalRevenue", source: "https://www.sec.gov/Archives/edgar/data/104169/000010416926000055/R3.htm" });
    expect(profileEvidence(extractAnnualFilingEvidence(data, wmt, now), wmt, now).netMargin).toBeNull();
    expect(profileEvidence(evidence.map(row => row.key === "netIncome" ? { ...row, value: 22_270_000_000 } : row), wmt, now).netMargin).toBeNull();
  });
  it("uses the audited net-sales basis for the exact Apple statement, not unchecked periods", () => {
    const period = { ...original, start: "2025-09-28", end: "2026-09-26", filed: "2026-11-03", accn: "0000320193-26-000026" };
    const rows = extract(raw([{ ...period, val: 478_834_000_000 }], [{ ...period, val: 132_175_000_000 }]));
    expect(profileEvidence(rows, cik, now).netMargin).toMatchObject({ pct: 27.6, basis: "netSales", source: "https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/R3.htm" });
    expect(profileEvidence(rows.map(row => row.key === "revenue" ? { ...row, accession: "0000320193-26-000027" } : row), cik, now).netMargin).toBeNull();
  });
  it("suppresses prior parent income when a later annual consolidated profit is filed, without using that profit as parent income", () => {
    const current = { ...original, start: "2025-09-28", end: "2026-09-26", filed: "2026-11-03", accn: "0000320193-26-000026", val: 250 };
    const g = { ...raw().facts["us-gaap"], ProfitLoss: { units: { USD: [current] } } };
    const rows = extract({ facts: { "us-gaap": g } });
    expect(rows.find(row => row.key === "netIncome")).toBeUndefined();
    expect(profileEvidence(rows, cik, now).netMargin).toBeNull();
    const onlyQuarter = { ...g, ProfitLoss: { units: { USD: [{ ...current, start: "2026-06-28", form: "10-Q" }] } } };
    expect(find({ facts: { "us-gaap": onlyQuarter } }, "netIncome")?.value).toBe(50);
  });
  it("fails closed for an old checked pair if other annual profile evidence is newer", () => {
    const period = { ...original, start: "2025-02-01", end: "2026-01-31", filed: "2026-03-13", accn: "0000104169-26-000055" };
    const wmt = "0000104169";
    const data = raw([], [{ ...period, val: 21_893_000_000 }]);
    const g = { ...data.facts["us-gaap"], Revenues: { units: { USD: [{ ...period, val: 713_163_000_000 }] } } };
    const rows = extractAnnualFilingEvidence({ facts: { "us-gaap": g } }, wmt, now);
    const equity = rows.find(row => row.key === "equity")!;
    const newerEquity = { ...equity, end: "2026-10-31", filed: "2026-12-01" };
    const profile = profileEvidence(rows.map(row => row.key === 'equity' ? newerEquity : row), wmt, now);
    expect(profile.rows.find(row => row.key === "netIncome")).toBeUndefined();
    expect(profile.netMargin).toBeNull();
  });
  it("keeps unchecked revenue out of company highlights and preserves separately checked figures", () => {
    const unchecked = profileEvidence(extract(raw()), cik, now);
    const split = splitProfilePresentation(unchecked);
    expect(split.uncheckedRevenue?.value).toBe(500);
    expect([...split.highlights, ...split.more].some(row => row.key === "revenue")).toBe(false);
    const period = { ...original, start: "2025-09-28", end: "2026-09-26", filed: "2026-11-03", accn: "0000320193-26-000026" };
    const checked = profileEvidence(extract(raw([{ ...period, val: 478_834_000_000 }], [{ ...period, val: 132_175_000_000 }])), cik, now);
    expect(splitProfilePresentation(checked).highlights[0].key).toBe("revenue");
    expect(splitProfilePresentation(checked).uncheckedRevenue).toBeUndefined();
  });
  it("handles legacy/malformed responses without showing a metric or trusting a supplied link", () => {
    const snapshot = extract(raw());
    expect(profileEvidence(undefined, cik, now)).toEqual({ rows: [], netMargin: null });
    expect(profileEvidence(snapshot, "bad-cik", now)).toEqual({ rows: [], netMargin: null });
    const all = profileEvidence(snapshot.map(row => ({ ...row, url: "https://not-sec.invalid" })), cik, now);
    expect(all.rows.every(row => row.url.startsWith("https://www.sec.gov/"))).toBe(true);
    const duplicate = profileEvidence([...snapshot, snapshot[0]], cik, now);
    expect(duplicate.rows.some(row => row.key === "revenue")).toBe(false);
    expect(duplicate.netMargin).toBeNull();
  });
});
