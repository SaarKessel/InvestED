import { afterEach, expect, it, vi } from "vitest";

function recorder() {
  return { headers: {} as Record<string, string>, code: 0, body: null as unknown,
    setHeader(name: string, value: string) { this.headers[name] = value; },
    status(code: number) { this.code = code; return { json: (body: unknown) => { this.body = body; } }; } };
}
afterEach(() => vi.unstubAllGlobals());

it.each(["outage", "no matching stories"])("does not store unavailable company news after %s", async reason => {
  vi.resetModules();
  const { default: news } = await import("../../../api/news");
  const item = { title: "Apple (AAPL) releases new products", publisher: "Example", link: "https://example.com/aapl", providerPublishTime: Math.floor(Date.now() / 1000) };
  const fetchMock = vi.fn().mockResolvedValueOnce(reason === "outage" ? new Response(null, { status: 503 }) : Response.json({ news: [] }))
    .mockImplementation(async () => Response.json({ news: [item] }));
  vi.stubGlobal("fetch", fetchMock);
  const first = recorder(); await news({ query: { symbol: "AAPL" } }, first);
  const second = recorder(); await news({ query: { symbol: "AAPL" } }, second);
  const third = recorder(); await news({ query: { symbol: "AAPL" } }, third);
  expect(first.body).toMatchObject({ available: false, items: [] });
  expect(second.body).toMatchObject({ available: true, items: [{ title: item.title }] });
  expect(first.headers["Cache-Control"]).toBe("no-store");
  expect(second.headers["Cache-Control"]).toContain("s-maxage=900");
  expect(third.body).toEqual(second.body);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
});

it("joins concurrent requests only for the same normalized ticker", async () => {
  vi.resetModules();
  const { default: news } = await import("../../../api/news");
  const quotes = new Map([["AAPL", "Apple"], ["MSFT", "Microsoft"]]);
  const fetchMock = vi.fn(async (url: string) => {
    const ticker = new URL(url).searchParams.get("q")!;
    const title = `${quotes.get(ticker)} (${ticker}) releases new products`;
    return Response.json({ news: [{ title, publisher: "Example", link: `https://example.com/${ticker}`, providerPublishTime: Math.floor(Date.now() / 1000) }] });
  });
  vi.stubGlobal("fetch", fetchMock);
  const results = [recorder(), recorder(), recorder()];
  await Promise.all(["AAPL", "aapl", "MSFT"].map((symbol, i) => news({ query: { symbol } }, results[i])));
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(results[0].body).toEqual(results[1].body);
  expect(results[2].body).toMatchObject({ available: true, items: [{ symbols: ["MSFT"] }] });
});
