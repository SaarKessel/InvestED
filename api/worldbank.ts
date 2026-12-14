// Server-side pass-through to World Bank open data (CC BY 4.0). The browser cannot call it reliably (CORS is inconsistent), so this fixed allowlist forwards only four indicators for eight countries.
interface Req { query?: Record<string, string | string[] | undefined> }
interface Response { setHeader(name: string, value: string): void; status(code: number): { json(body: unknown): void } }
const COUNTRIES = new Set(['ISR', 'USA', 'GBR', 'DEU', 'EMU', 'JPN', 'CHN', 'IND']);
const INDICATORS = new Set(['FP.CPI.TOTL.ZG', 'NY.GDP.MKTP.KD.ZG', 'SL.UEM.TOTL.ZS', 'NY.GDP.MKTP.CD']);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
export default async function handler(req: Req, res: Response) {
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
  const country = one(req.query?.country), code = one(req.query?.code);
  const countries = country.split(';');
  const start = one(req.query?.start), end = one(req.query?.end);
  const dated = Boolean(start || end);
  const validWindow = !dated || (/^\d{4}$/.test(start) && /^\d{4}$/.test(end) && +start >= 1960 && +end <= new Date().getUTCFullYear() && +end >= +start && +end - +start < 12);
  if (countries.length > 2 || new Set(countries).size !== countries.length || !countries.every(iso => COUNTRIES.has(iso)) || !INDICATORS.has(code) || !validWindow) { res.status(400).json({ error: 'unsupported' }); return; }
  try {
    const params = new URLSearchParams({format:'json',per_page:dated ? '24' : String(6*countries.length)});
    if (dated) params.set('date',`${start}:${end}`); else params.set('mrv','6');
    const r = await fetch(`https://api.worldbank.org/v2/country/${countries.join(';')}/indicator/${code}?${params}`, { signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error('upstream');
    res.status(200).json(await r.json());
  } catch { res.status(502).json({ error: 'unavailable' }); }
}
