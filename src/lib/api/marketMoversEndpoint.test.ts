import { afterEach, expect, it, vi } from 'vitest';

const reply = () => ({ headers: {} as Record<string, string>, body: null as unknown,
  setHeader(name: string, value: string) { this.headers[name] = value; },
  status() { return { json: (value: unknown) => { this.body = value; } }; },
});
const fixture = (url: string) => Response.json({ finance: { result: [{ quotes: [{ symbol: url.includes('day_gainers') ? 'UP' : 'DOWN', regularMarketPrice: 20, regularMarketChangePercent: url.includes('day_gainers') ? 3 : -3 }] }] } });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetModules(); });

it('does not cache an outage at the edge or in a warm instance', async () => {
  let healthy = false;
  const upstream = vi.fn(async (url: string) => healthy ? fixture(url) : new Response(null, { status: 503 }));
  vi.stubGlobal('fetch', upstream);
  vi.stubEnv('ALPHA_VANTAGE_API_KEY', '');
  const { default: handler } = await import('../../../api/market-movers');
  const unavailable = reply(); await handler({}, unavailable);
  expect(unavailable.body).toMatchObject({ available: false });
  expect(unavailable.headers['Cache-Control']).toBe('no-store');
  healthy = true;
  const recovered = reply(); await handler({}, recovered);
  expect(recovered.body).toMatchObject({ available: true, coverage: 'screener' });
  const providerCalls = upstream.mock.calls.length;
  const warm = reply(); await handler({}, warm);
  expect(upstream).toHaveBeenCalledTimes(providerCalls);
  expect(warm.body).toEqual(recovered.body);
});

it('shares the same cold screener lookup across overlapping requests', async () => {
  const upstream = vi.fn(async (url: string) => fixture(url));
  vi.stubGlobal('fetch', upstream);
  const { default: handler } = await import('../../../api/market-movers');
  const concurrent = Array.from({ length: 8 }, reply);
  await Promise.all(concurrent.map(res => handler({}, res)));
  expect(upstream).toHaveBeenCalledTimes(2);
  expect(concurrent.every(res => res.body === concurrent[0].body)).toBe(true);
});
