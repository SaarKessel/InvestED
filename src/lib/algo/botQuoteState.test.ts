import { describe, it, expect } from "vitest";
import { evaluateBotQuote, type QuotePolicy, type QuoteSample, type VerifiedSession } from "./botQuoteState";

// Invented venue, instrument, clock and prices. This is not feed verification.
const feed = { source: "Fixture only", instrument: "DEMO.A", venue: "FIXTURE", currency: "USD" };
const opensAtMs = 1_000_000, closesAtMs = 30_000_000;
const nowMs = opensAtMs + 1_000_000;
const approved: QuotePolicy = { ...feed, maxLiveAgeMs: 5_000, delayMs: 900_000, maxDelayedOverrunMs: 20_000 };
const session: VerifiedSession = { ...feed, phase: "open", opensAtMs, closesAtMs, validUntilMs: closesAtMs };
const sample: QuoteSample = { ...feed, kind: "realtime", price: 42, asOfMs: nowMs - 2_000 };
const read = (overrides: Partial<Parameters<typeof evaluateBotQuote>[0]> = {}) =>
  evaluateBotQuote({ approved, session, sample, nowMs, ...overrides });
const closed = { ...session, phase: "closed" as const, validUntilMs: closesAtMs + 8_000_000 };
const blocked = (state: string) => ({ state, display: null, canAdvance: false });

describe("market quote state (synthetic fixtures only)", () => {
  it("does not expose any price without independent feed and session proof", () => {
    expect(read({ approved: null })).toEqual(blocked("missing"));
    expect(read({ session: null })).toEqual(blocked("missing"));
    expect(read({ session: { ...session, source: "the wrong source" } })).toEqual(blocked("missing"));
    expect(read({ approved: { ...approved, maxLiveAgeMs: Infinity } })).toEqual(blocked("missing"));
  });
  it("does not accept missing prints or substitute synthetic replay", () => {
    expect(read({ sample: null })).toEqual(blocked("missing"));
    expect(read({ sample: { ...sample, kind: "synthetic" } })).toEqual(blocked("missing"));
  });
  it.each([{ instrument: "DEMO.B" }, { currency: "EUR" }, { venue: "OTHER" }, { source: "OTHER" },
    { price: NaN }, { price: -1 }, { price: 0 }, { asOfMs: Infinity }, { asOfMs: nowMs + 1 }])("rejects malformed or wrong scope: %o", changes => {
    expect(read({ sample: { ...sample, ...changes } })).toEqual(blocked("missing"));
  });
  it("labels a fresh quote with exact provenance and permits a new timestamp once", () => {
    const display = { ...feed, price: 42, asOfMs: sample.asOfMs };
    expect(read()).toEqual({ state: "live", display, canAdvance: true });
    expect(read({ lastAppliedAsOfMs: sample.asOfMs })).toEqual({ state: "live", display, canAdvance: false });
    expect(read({ lastAppliedAsOfMs: sample.asOfMs + 1 })).toEqual(blocked("stale"));
  });
  it("fails stale when a quote expires or comes from before the verified session", () => {
    expect(read({ nowMs: sample.asOfMs + approved.maxLiveAgeMs }).canAdvance).toBe(true);
    expect(read({ nowMs: sample.asOfMs + approved.maxLiveAgeMs + 1 })).toEqual(blocked("stale"));
    expect(read({ nowMs: opensAtMs + 1, sample: { ...sample, asOfMs: opensAtMs - 1 } })).toEqual(blocked("stale"));
    expect(read({ nowMs: session.validUntilMs })).toEqual(blocked("missing"));
  });
  it("makes a properly delayed print display-only; rejects mislabelled or excessively old prints", () => {
    const delayed = { ...sample, kind: "delayed" as const, asOfMs: nowMs - approved.delayMs };
    expect(read({ sample: delayed })).toEqual({ state: "delayed", display: { ...feed, price: 42, asOfMs: delayed.asOfMs }, canAdvance: false });
    expect(read({ sample: { ...delayed, asOfMs: delayed.asOfMs + 1 } })).toEqual(blocked("missing"));
    expect(read({ sample: delayed, nowMs: nowMs + approved.maxDelayedOverrunMs + 1 })).toEqual(blocked("stale"));
  });
  it("handles closed market separately, without advancing on even the official close", () => {
    const official = { ...sample, kind: "official_close" as const, asOfMs: closesAtMs };
    const state = { nowMs: closesAtMs, session: closed };
    expect(read({ ...state, sample: official })).toEqual({ state: "market_closed", display: { ...feed, price: 42, asOfMs: closesAtMs }, canAdvance: false });
    expect(read({ ...state, sample: { ...official, asOfMs: closesAtMs - 1 } })).toEqual(blocked("market_closed"));
    expect(read({ ...state, sample: null })).toEqual(blocked("market_closed"));
    expect(read({ ...state, sample: { ...sample, asOfMs: closesAtMs - 1 } })).toEqual(blocked("market_closed"));
    expect(read({ ...state, nowMs: closed.validUntilMs, sample: official })).toEqual(blocked("missing"));
    expect(read({ sample: { ...official, asOfMs: opensAtMs - 1 } })).toEqual(blocked("stale"));
  });
});
