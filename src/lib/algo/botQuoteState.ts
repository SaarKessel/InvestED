/** Local, provider-free quote gate. No I/O, clock reads, or synthetic price fallback.
 * A future adapter must separately establish display rights and verify the venue/session.
 * Neither a quote packet nor a calendar inferred from a weekday grants those rights. */
type Feed = Readonly<{ source: string; instrument: string; venue: string; currency: string }>;
export type QuoteSample = Feed & Readonly<{
  kind: "realtime" | "delayed" | "official_close" | "synthetic";
  price: number;
  asOfMs: number;
}>;
export type QuotePolicy = Feed & Readonly<{
  maxLiveAgeMs: number;
  delayMs: number;
  maxDelayedOverrunMs: number;
}>;
export type VerifiedSession = Feed & Readonly<{
  phase: "open" | "closed";
  opensAtMs: number;
  closesAtMs: number;
  /** Upper bound of the verified market phase, e.g. the next opening after close. */
  validUntilMs: number;
}>;

type State = "missing" | "stale" | "delayed" | "market_closed" | "live";
type DisplayQuote = Omit<QuoteSample, "kind">;
export type QuoteDecision = Readonly<{
  state: State;
  display: DisplayQuote | null;
  canAdvance: boolean;
}>;

const withNoQuote = (state: State): QuoteDecision => ({ state, display: null, canAdvance: false });
const sameFeed = (a: Feed, b: Feed) => a.source === b.source && a.instrument === b.instrument
  && a.venue === b.venue && a.currency === b.currency;
const timestamp = (n: number) => Number.isSafeInteger(n) && n >= 0;

export function evaluateBotQuote(input: {
  /** Non-null only after source and product entitlement are verified outside this gate. */
  approved: QuotePolicy | null;
  session: VerifiedSession | null;
  sample: QuoteSample | null;
  nowMs: number;
  /** Watermark for this same feed and portfolio, not a provider-supplied field. */
  lastAppliedAsOfMs?: number;
}): QuoteDecision {
  const { approved, session, sample, nowMs, lastAppliedAsOfMs } = input;
  if (!approved || !session || !timestamp(nowMs) || !sameFeed(approved, session)
    || !timestamp(session.opensAtMs) || !timestamp(session.closesAtMs) || !timestamp(session.validUntilMs)
    || session.closesAtMs <= session.opensAtMs || nowMs >= session.validUntilMs
    || ![approved.maxLiveAgeMs, approved.delayMs, approved.maxDelayedOverrunMs].every(n => timestamp(n) && n > 0)) {
    return withNoQuote("missing");
  }
  const open = session.phase === "open" && nowMs >= session.opensAtMs && nowMs < session.closesAtMs;
  const closed = session.phase === "closed" && nowMs >= session.closesAtMs;
  if (!open && !closed) return withNoQuote("missing");
  if (!sample || sample.kind === "synthetic" || !sameFeed(approved, sample)
    || !Number.isFinite(sample.price) || sample.price <= 0 || !timestamp(sample.asOfMs)
    || sample.asOfMs > nowMs) return withNoQuote(closed ? "market_closed" : "missing");
  const { source, instrument, venue, currency, price, asOfMs } = sample;
  const display: DisplayQuote = { source, instrument, venue, currency, price, asOfMs };

  if (closed) {
    // Only a verified official close, normalized to the exchange close of this session.
    // No use of the last intraday tick or a previous session as the closing price.
    return { state: "market_closed", display: sample.kind === "official_close" && asOfMs === session.closesAtMs ? display : null, canAdvance: false };
  }
  if (asOfMs < session.opensAtMs || asOfMs >= session.closesAtMs || sample.kind === "official_close") return withNoQuote("stale");
  const age = nowMs - asOfMs;
  if (sample.kind === "delayed") {
    if (age < approved.delayMs) return withNoQuote("missing");
    return age - approved.delayMs <= approved.maxDelayedOverrunMs
      ? { state: "delayed", display, canAdvance: false }
      : withNoQuote("stale");
  }
  if (sample.kind !== "realtime") return withNoQuote("missing");
  if (age > approved.maxLiveAgeMs || (lastAppliedAsOfMs !== undefined
    && (!timestamp(lastAppliedAsOfMs) || asOfMs < lastAppliedAsOfMs))) return withNoQuote("stale");
  return { state: "live", display, canAdvance: lastAppliedAsOfMs !== asOfMs };
}
