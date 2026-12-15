import { afterEach, describe, expect, it, vi } from "vitest";
import handler from "./sec13fHandler";

// Fixed legacy boundary; intentionally not imported from the new registry.
const SIX_HOURS = 21_600_000;
const COLD_START = 1_700_000_000_000;
const CDN = "s-maxage=3600, stale-while-revalidate=21600";

const submissions = JSON.stringify({
  name: "Fixture Manager",
  filings: { recent: {
    form: ["13F-HR", "13F-HR"], accessionNumber: ["0001-26-2", "0001-26-1"],
    filingDate: ["2026-08-14", "2026-05-15"], reportDate: ["2026-06-30", "2026-03-31"],
  } },
});
const index = JSON.stringify({ directory: { item: [{ name: "primary_doc.xml" }, { name: "info.xml" }] } });
const row = (issuer: string, cusip: string, value: number, shares: number) =>
  `<infoTable><nameOfIssuer>${issuer}</nameOfIssuer><titleOfClass>COM</titleOfClass><cusip>${cusip}</cusip><value>${value}</value><shrsOrPrnAmt><sshPrnamt>${shares}</sshPrnamt><sshPrnamtType>SH</sshPrnamtType></shrsOrPrnAmt></infoTable>`;
const table = (prev: boolean) => `<informationTable>${row("One", "02005N100", 700, prev ? 3 : 7)}${row("Two", "037833100", 300, 3)}</informationTable>`;

function mockSec() {
  let unavailable = false;
  const fetcher = vi.fn(async (url: string) => {
    if (unavailable) return { ok: false, status: 503, text: async () => "" };
    const body = url.includes("/submissions/") ? submissions : url.endsWith("/index.json") ? index
      : url.endsWith("/primary_doc.xml") ? "<edgarSubmission />" : table(url.includes("/0001261/"));
    return { ok: true, status: 200, text: async () => body };
  });
  vi.stubGlobal("fetch", fetcher);
  return { fetcher, fail: () => { unavailable = true; }, restore: () => { unavailable = false; } };
}

async function run(query: Record<string, string>) {
  const headers: Record<string, string> = {};
  let status = 0;
  let body: unknown;
  await handler({ query }, {
    setHeader: (k, v) => { headers[k] = v; },
    status(code) { return { json(value) { status = code; body = value; } }; },
  });
  return { status, body, headers };
}

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("13F cache policy parity", () => {
  it.each([
    ["919001", { top: "2" }, "filing", 4],
    ["919002", { compare: "1" }, "comparison", 7],
  ] as const)("uses the legacy six-hour edge and same provider load (%s)", async (cik, mode, resultKey, upstreamCalls) => {
    const clock = vi.spyOn(Date, "now").mockReturnValue(COLD_START);
    const sec = mockSec();
    const q = { cik, ...mode };
    const first = await run(q);
    expect(first).toMatchObject({ status: 200, body: { [resultKey]: expect.any(Object), source: "sec_edgar" }, headers: { "Cache-Control": CDN } });
    expect(sec.fetcher).toHaveBeenCalledTimes(upstreamCalls);
    clock.mockReturnValue(COLD_START + SIX_HOURS - 1);
    expect(await run(q)).toEqual(first);
    clock.mockReturnValue(COLD_START + SIX_HOURS);
    expect(await run(q)).toEqual(first);
    expect(sec.fetcher).toHaveBeenCalledTimes(upstreamCalls);
    clock.mockReturnValue(COLD_START + SIX_HOURS + 1);
    expect(await run(q)).toEqual(first);
    expect(sec.fetcher).toHaveBeenCalledTimes(upstreamCalls * 2);
    expect(await run(q)).toEqual(first);
    expect(sec.fetcher).toHaveBeenCalledTimes(upstreamCalls * 2);
  });

  it("keeps normalized CIK, top and compare cache identities separate as before", async () => {
    const sec = mockSec();
    const latest = await run({ cik: "919003", top: "1" });
    expect(latest.body).toMatchObject({ filing: { holdings: [expect.any(Object)] } });
    expect(await run({ cik: "CIK0000919003", top: "1" })).toEqual(latest);
    expect(sec.fetcher).toHaveBeenCalledTimes(4);
    const differentTop = await run({ cik: "919003", top: "2" });
    expect(differentTop.body).toMatchObject({ filing: { holdings: [expect.any(Object), expect.any(Object)] } });
    expect(sec.fetcher).toHaveBeenCalledTimes(8);
    const compare = await run({ cik: "919003", compare: "1", top: "1" });
    expect(compare.body).toMatchObject({ comparison: expect.any(Object) });
    expect(await run({ cik: "919003", compare: "1", top: "2" })).toEqual(compare);
    expect(sec.fetcher).toHaveBeenCalledTimes(15);
  });

  it("returns the same outage instead of a stale result beyond the in-process TTL; retry can recover", async () => {
    const clock = vi.spyOn(Date, "now").mockReturnValue(COLD_START);
    const sec = mockSec();
    const q = { cik: "919004", compare: "1" };
    const first = await run(q);
    expect(first.status).toBe(200);
    sec.fail();
    clock.mockReturnValue(COLD_START + SIX_HOURS + 1);
    expect(await run(q)).toMatchObject({ status: 503, body: { error: "sec_unavailable" }, headers: { "Cache-Control": CDN } });
    expect(sec.fetcher).toHaveBeenCalledTimes(8);
    sec.restore();
    expect(await run(q)).toEqual(first);
    expect(sec.fetcher).toHaveBeenCalledTimes(15);
  });
});
