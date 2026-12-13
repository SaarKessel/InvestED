import { afterEach, expect, it, vi } from "vitest";
import { fetchNews } from "./newsClient";

afterEach(() => vi.unstubAllGlobals());
const reply = (payload: unknown) => vi.stubGlobal("fetch", vi.fn(async () => Response.json(payload)));

it("keeps an explicit unavailable feed distinct from a malformed upstream response", async () => {
  const empty = { available: false, items: [], fetchedAt: "2026-12-12T12:00:00Z" };
  reply(empty);
  await expect(fetchNews()).resolves.toEqual(empty);
  for (const malformed of [null, { ...empty, fetchedAt: "not a date" }, { ...empty, items: null }, { ...empty, available: "false" }]) {
    reply(malformed);
    await expect(fetchNews()).rejects.toThrow("invalid news payload");
  }
});
