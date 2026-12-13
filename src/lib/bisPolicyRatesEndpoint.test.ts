// /api/bis-policy-rates cache contract: an outage is never edge-cached; the next request retries and a success is cached normally.
import { describe, it, expect, vi, afterEach } from "vitest";

async function load() {
  vi.resetModules();
  return (await import("../../../api/bis-policy-rates")).default;
}
const recorder = () => {
  const res = { headers: {} as Record<string, string>, body: undefined as unknown,
    setHeader(n: string, v: string) { this.headers[n] = v; },
    status() { return { json: (b: unknown) => { this.body = b; } }; } };
  return res;
};
const XML = '<message:StructureSpecificData><data:Series FREQ="M" REF_AREA="IL"><Obs TIME_PERIOD="2026-07" OBS_VALUE="3.5"/></data:Series></message:StructureSpecificData>';
afterEach(() => vi.unstubAllGlobals());

describe("/api/bis-policy-rates caching", () => {
  it("does not edge-cache an outage and recovers on the next request", async () => {
    let healthy = false;
    const fetchMock = vi.fn(async () => {
      if (!healthy) throw new Error("down");
      return { ok: true, text: async () => XML } as unknown as Response;
    });
    vi.stubGlobal("fetch", fetchMock);
    const handler = await load();
    const outage = recorder();
    await handler({}, outage);
    expect((outage.body as { status: string }).status).toBe("unavailable");
    expect(outage.headers["Cache-Control"]).toBe("no-store");
    healthy = true;
    const recovered = recorder();
    await handler({}, recovered);
    const body = recovered.body as { status: string; points: unknown[] };
    expect(body.status).toBe("live");
    expect(body.points.length).toBe(1);
    const calls = fetchMock.mock.calls.length;
    const warm = recorder();
    await handler({}, warm);
    expect(fetchMock.mock.calls.length).toBe(calls);
    expect((warm.body as { status: string }).status).toBe("cached");
  });
});
