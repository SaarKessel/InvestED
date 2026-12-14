import { expect, it, vi } from "vitest";
import { resolveVerifiedRephrase, type AIProvider } from "./provider";
import type { CopilotResponse } from "../copilotResponse";

const original = { text: "The portfolio contains 100 units.", language: "en" } as CopilotResponse;
const base = { id: "gemini", label: "fixture", available: true, rephrase: async () => null } as const;
const args = ["What is the total?", "en", original, 100] as const;

it("returns the original during the request and never asks for provisional token callbacks", async () => {
  const rephraseStream: NonNullable<AIProvider["rephraseStream"]> = vi.fn(async (_q, _l, _r, opts) => {
    expect(opts?.onChunk).toBeUndefined();
    return { ok: true, acceptedFacts: [], text: "The portfolio has 100 units." };
  });
  expect(await resolveVerifiedRephrase({ ...base, rephraseStream }, ...args)).toBe("The portfolio has 100 units.");
});
it("rejects a stale figure even when an earlier exchange mentioned it", async () => {
  const provider = { ...base, rephraseStream: async () => ({ ok: true, acceptedFacts: [], text: "The portfolio has 700 units." }) };
  expect(await resolveVerifiedRephrase(provider, ...args, { context: [{ q: "Earlier?", a: "700 units three weeks ago." }] })).toBeNull();
});
it("allows an accepted current tool fact and rejects failed verdicts or thrown transport", async () => {
  const result = { ok: true, acceptedFacts: ["verified current fill: 136"], text: "The confirmed fill is 136." };
  expect(await resolveVerifiedRephrase({ ...base, rephraseStream: async () => result }, ...args)).toBe(result.text);
  expect(await resolveVerifiedRephrase({ ...base, rephraseStream: async () => ({ ...result, ok: false }) }, ...args)).toBeNull();
  expect(await resolveVerifiedRephrase({ ...base, rephraseStream: async () => { throw new Error("offline"); } }, ...args)).toBeNull();
});

it("decodes current Hebrew tool facts in a browser without Node Buffer", async () => {
  const { encodeFactsTrailer, splitStreamTrailer, VERDICT_OK } = await import("../copilot/streamGateway");
  const payload = `The verified value is 136.${encodeFactsTrailer(["ערך מאומת: 136"])}${VERDICT_OK}`;
  vi.stubGlobal("Buffer", undefined);
  try { expect(splitStreamTrailer(payload)).toEqual({ ok: true, text: "The verified value is 136.", acceptedFacts: ["ערך מאומת: 136"] }); }
  finally { vi.unstubAllGlobals(); }
});
