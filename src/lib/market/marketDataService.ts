// ---------------------------------------------------------------------------
// InvestED — MarketDataService (Phase 4)
//
// The single entry point for real market data:
//
//   UI / AI / Calculator
//     ↓
//   MarketDataService
//     ↓                     ↓ (miss/stale)
//   Cache (quotes, short TTL; history, long TTL)
//     ↓
//   ProviderRouter (preferred provider, fallback only on availability)
//     ↓
//   Unified MarketAsset (source, timestamp, freshness, mock status)
//
// The service never fabricates data: it has no mock path. Simulated
// fallback for local development lives in the client layer
// (src/lib/marketData.ts) and is always labeled mock/simulated.
// ---------------------------------------------------------------------------

import type { CandleDatum, MarketAsset } from "../../types/index.js";
import type { TtlCache } from "./cache.js";
import { SymbolNotFoundError } from "./errors.js";
import { computeFreshness } from "./freshness.js";
import { findKnownAsset } from "./knownAssets.js";
import type { ProviderRouter } from "./router.js";
import { resolveAssetSymbol } from "./symbolResolution.js";
import type { HistoryRange, NormalizedQuote } from "./providers/types.js";

export interface CachedQuote {
  quote: NormalizedQuote;
  fetchedAt: number;
}

export function createMarketInFlight() {
  return { quotes: new Map<string, Promise<CachedQuote>>(), history: new Map<string, Promise<CandleDatum[]>>() };
}

export interface MarketDataServiceConfig {
  router: ProviderRouter;
  /** Short-TTL quote cache. */
  quoteCache: TtlCache<CachedQuote>;
  /** Long-TTL history cache. */
  historyCache: TtlCache<CandleDatum[]>;
  now?: () => number;
  /** Shared only by callers in the same provider lane. Stores pending work, not responses. */
  inFlight?: ReturnType<typeof createMarketInFlight>;
}

export interface MarketDataService {
  getAsset(symbolInput: string, options?: { range?: HistoryRange; includeHistory?: boolean }): Promise<MarketAsset>;
}

export function createMarketDataService(config: MarketDataServiceConfig): MarketDataService {
  const now = config.now ?? (() => Date.now());
  const inFlight = config.inFlight ?? createMarketInFlight();

  async function cachedLoad<T>(key: string, cache: TtlCache<T>, pending: Map<string, Promise<T>>, load: () => Promise<T>): Promise<T> {
    const value = cache.get(key);
    if (value !== null) return value;
    const existing = pending.get(key);
    if (existing) return existing;
    const work = load().then(value => { cache.set(key, value); return value; });
    pending.set(key, work);
    try { return await work; }
    finally { pending.delete(key); }
  }

  return {
    async getAsset(symbolInput, options = {}) {
      const resolution = resolveAssetSymbol(symbolInput);
      if (!resolution) {
        throw new SymbolNotFoundError(`Cannot resolve "${symbolInput}" to a supported asset`);
      }
      const symbol = resolution.symbol;
      const range = options.range ?? "3mo";

      const cached = await cachedLoad(symbol, config.quoteCache, inFlight.quotes, async () => ({
        quote: (await config.router.getQuote(symbol)).value,
        fetchedAt: now(),
      }));
      const history = options.includeHistory === false ? [] : await cachedLoad(`${symbol}:${range}`, config.historyCache, inFlight.history,
        async () => (await config.router.getHistory(symbol, range)).value);

      const known = findKnownAsset(symbol);
      const quote = cached.quote;

      const freshness = computeFreshness({
        dataSource: quote.dataSource,
        timestamp: quote.timestamp,
        fetchedAt: cached.fetchedAt,
        now,
      });

      const asset: MarketAsset = {
        symbol,
        // Providers that supply no name keep the known-assets name.
        name: quote.name !== symbol ? quote.name : known?.name ?? quote.name,
        assetType: quote.assetType !== "unknown" ? quote.assetType : known?.assetType ?? "unknown",
        price: quote.price,
        previousClose: quote.previousClose,
        change: quote.change,
        changePercent: quote.changePercent,
        currency: quote.currency,
        volume: quote.volume,
        marketStatus: quote.marketStatus,
        history,
        dataSource: quote.dataSource,
        timestamp: quote.timestamp,
        freshness,
        isMock: false,
      };
      return asset;
    },
  };
}
