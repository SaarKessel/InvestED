// /api/news-feeds cache contract: an outage is never cached at the edge or in a warm instance; overlapping cold requests share one load.
import { describe, it, expect, vi, afterEach } from "vitest";

async function load() {
  vi.resetModules();
  return (await import("../../../api/news-feeds")).default;
}
const recorder = () => {
  const res = { headers: {} as Record<string, string>, body: undefined as unknown,
    setHeader(n: string, v: string) { this.headers[n] = v; },
    status() { return { json: (b: unknown) => { this.body = b; } }; } };
  return res;
};
const failing = () => vi.fn(async () => { throw new Error("down"); });
afterEach(() => vi.unstubAllGlobals());

describe("/api/news-feeds caching", () => {
  it("does not cache a full outage and retries the next request", async () => {
    const fetchMock = failing();
    vi.stubGlobal("fetch", fetchMock);
    const handler = await load();
    const first = recorder();
    await handler({ method: "GET" }, first);
    expect((first.body as { available: boolean }).available).toBe(false);
    expect(first.headers["Cache-Control"]).toBe("no-store");
    const callsAfterFirst = fetchMock.mock.calls.length;
    const second = recorder();
    await handler({ method: "GET" }, second);
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirst * 2);
    expect((second.body as { available: boolean }).available).toBe(false);
    expect(second.headers["Cache-Control"]).toBe("no-store");
  });
  it("shares one cold load across overlapping requests", async () => {
    const fetchMock = failing();
    vi.stubGlobal("fetch", fetchMock);
    const handler = await load();
    const responses = Array.from({ length: 6 }, recorder);
    await Promise.all(responses.map((r) => handler({ method: "GET" }, r)));
    expect(fetchMock.mock.calls.length).toBe(4);
  });
  it("recovers after an outage and caches only the successful digest", async () => {
    let healthy = false;
    const fetchMock = vi.fn(async (url: string) => {
      if (!healthy) throw new Error("down");
      const host = new URL(url).hostname;
      const xml = `<rss version="2.0"><channel><item><title>Decision from ${host}</title><link>https://${host}/news/1</link><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`;
      return { ok: true, url, headers: new Headers({ "content-type": "application/rss+xml" }), text: async () => xml, body: null } as unknown as Response;
    });
    vi.stubGlobal("fetch", fetchMock);
    const handler = await load();
    const outage = recorder();
    await handler({ method: "GET" }, outage);
    expect((outage.body as { available: boolean }).available).toBe(false);
    healthy = true;
    const recovered = recorder();
    await handler({ method: "GET" }, recovered);
    const body = recovered.body as { available: boolean; items: unknown[] };
    expect(body.available).toBe(true);
    expect(body.items.length).toBeGreaterThan(0);
    expect(recovered.headers["Cache-Control"]).toContain("s-maxage=900");
    const callsAfterRecovery = fetchMock.mock.calls.length;
    const warm = recorder();
    await handler({ method: "GET" }, warm);
    expect(fetchMock.mock.calls.length).toBe(callsAfterRecovery);
    expect((warm.body as { available: boolean }).available).toBe(true);
  });
});
