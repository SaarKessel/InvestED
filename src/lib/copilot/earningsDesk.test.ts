import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { answerEarnings, loadEarnings, parseEarningsRequest } from "./earningsDesk";
import type { CompanyFacts } from "../sec/companyFacts";

const AAPL = JSON.parse(readFileSync(join(__dirname, "../benchmark/fixtures/AAPL.json"), "utf8")) as CompanyFacts;
const JPM = JSON.parse(readFileSync(join(__dirname, "../benchmark/fixtures/JPM.json"), "utf8")) as CompanyFacts;

describe("parseEarningsRequest", () => {
  it.each([
    "What was Apple revenue in fiscal 2026?",
    "מה היו ההכנסות של אפל בשנת הכספים 2026?",
    "What was JPMorgan operating income in fiscal 2025?",
    "מה התזרים התפעולי של מיקרוסופט בשנת הכספים 2026?",
    "What was Apple operating cash flow in Q3 of fiscal 2026?",
    "מה הרווח למניה המדולל של קוקה־קולה ברבעון האחרון?",
  ])("parses: %s", (q) => expect(parseEarningsRequest(q)).not.toBeNull());
  it.each([
    "What was Apple stock price on 2024-03-01?",
    "מה היה מחיר מניית אפל אתמול?",
    "What is inflation in Germany in 2024?",
    "Convert 100 USD to EUR",
    "מה התמחרון של קרן הסל?",
    "How many shares does Berkshire own?",
  ])("leaves non-earnings questions to other desks: %s", (q) => expect(parseEarningsRequest(q)).toBeNull());
  it("interprets a bare quarter as the company's fiscal quarter and keeps the year", () => {
    const r = parseEarningsRequest("What was Amazon revenue in Q3 2026?");
    expect(r?.period).toEqual({ kind: "q", fy: 2026, fp: "Q3" });
  });
  it("defaults a periodless question to the latest fiscal year", () => {
    expect(parseEarningsRequest("What was Tesla revenue?")?.period.kind).toBe("latest-fy");
  });
  it("names an outside-coverage company instead of falling through", () => {
    const r = parseEarningsRequest("What was Shopify revenue in 2025?");
    expect(r?.company).toBeNull();
    expect(r?.outsideCompany).toBe("Shopify");
  });
  it("uses the conversation symbol when the question names no company", () => {
    const r = parseEarningsRequest("ומה הרווח הנקי ברבעון האחרון?", "NVDA");
    expect(r?.company?.ticker).toBe("NVDA");
    expect(r?.period.kind).toBe("latest-q");
  });
});

describe("answerEarnings", () => {
  it("answers an annual figure with its exact period and citation", () => {
    const req = parseEarningsRequest("What was Apple revenue in fiscal 2026?")!;
    const a = answerEarnings(AAPL, req);
    expect(a.status).toBe("ok");
    expect(a.value).toBe(478834000000);
    expect(a.period?.end).toBe("2026-09-26");
    expect(a.citation?.accn).toBe("0000320193-26-000026");
    expect(a.citation?.form).toBe("10-K");
  });
  it("refuses a metric the company does not report, and points at the latest available period", () => {
    const a = answerEarnings(JPM, parseEarningsRequest("What was JPMorgan operating income in fiscal 2025?")!);
    expect(a.status).toBe("refused");
    expect(a.reason).toBe("not-reported");
    expect(a.latestAvailableEnd).toBeTruthy();
  });
  it("refuses to turn a YTD disclosure into a quarter", () => {
    const a = answerEarnings(AAPL, parseEarningsRequest("What was Apple operating cash flow in Q3 of fiscal 2026?")!);
    expect(a.status).toBe("refused");
    expect(a.reason).toBe("ytd-only");
  });
  it("never substitutes a different period or a restated TTM row", () => {
    const a = answerEarnings(AAPL, parseEarningsRequest("What was Apple revenue in fiscal 2026?")!);
    expect(a.period?.span).toBe("fy");
    expect(a.period?.start).toBe("2025-09-28");
  });
});

describe("loadEarnings", () => {
  it("returns a clean coverage refusal without fetching for an outside company", async () => {
    let fetched = false;
    const out = await loadEarnings(parseEarningsRequest("What was Shopify revenue in 2025?")!, (async () => { fetched = true; return new Response("{}"); }) as typeof fetch);
    expect(fetched).toBe(false);
    expect(out?.answer.status).toBe("refused");
    expect(out?.answer.reason).toBe("unsupported-company");
    expect(out?.answer.company.name.en).toBe("Shopify");
  });
  it("returns null on transport failure so the chat can say so", async () => {
    const out = await loadEarnings(parseEarningsRequest("What was Apple revenue in fiscal 2026?")!, (async () => new Response("x", { status: 503 })) as typeof fetch);
    expect(out).toBeNull();
  });
  it("answers from the site endpoint payload", async () => {
    const out = await loadEarnings(parseEarningsRequest("What was Apple revenue in fiscal 2026?")!, (async () => new Response(JSON.stringify({ facts: AAPL }))) as typeof fetch);
    expect(out?.answer.status).toBe("ok");
    expect(out?.answer.value).toBe(478834000000);
  });
});

it.each([
  'What is the forecast for Apple revenue in fiscal 2026?',
  'What was Apple adjusted net income in fiscal 2026?',
  'What was Apple basic EPS in fiscal 2026?',
  'What was Apple revenue in calendar Q3 2026?',
  'Compare Apple revenue in fiscal 2026 versus 2024',
  'Compare Apple and Microsoft revenue in fiscal 2026',
])('refuses a different measure or unsupported comparison instead of returning a substitute: %s', (q) => {
  const req = parseEarningsRequest(q)!;
  const r = answerEarnings(AAPL, req);
  expect(r).toMatchObject({ status: 'refused', reason: 'unsupported-scope' });
  expect(r.value).toBeUndefined();
});
it('does not present an earlier standalone quarter as the latest reported quarter', () => {
  const r = answerEarnings(AAPL, parseEarningsRequest('What was Apple operating cash flow in the latest reported quarter?')!);
  expect(r).toMatchObject({status:'refused',reason:'ytd-only'});
});
it('fetches neither a previous conversation company nor a numeric substitute for an explicitly named unsupported company', () => {
  expect(parseEarningsRequest('What was Shopify revenue in 2025?', 'AAPL')?.company).toBeNull();
});
