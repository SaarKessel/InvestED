import { afterEach, describe, expect, it, vi } from "vitest";
import { rephraseWithGateway, rephraseWithGatewayStream } from "./copilotGateway";
import { runDeepResearch } from "./deepResearch";
import handler from "../../../api/copilot-chat";
import type { CopilotResponse } from "../copilotResponse";

const q = "Fictional test question. Do not forward this synthetic marker: canary-privacy-alpha.";
const a = "This is a synthetic deterministic answer.";
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("raw chat privacy hold", () => {
  it("does not post any browser rephrase payload or recent context", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const response = { text: a } as CopilotResponse;
    const context = [{ q, a }];
    expect(await rephraseWithGateway(q, "en", response, 100, context)).toBeNull();
    expect(await rephraseWithGatewayStream(q, "en", response, { context })).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("keeps the deterministic stored-text research brief without a POST", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const result = await runDeepResearch("Explain inflation and compound interest", "en", () => undefined);
    expect(result.text.length).toBeGreaterThan(0);
    expect(result.reworded).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it.each([false, true])("stale/direct caller falls back before provider access (stream=%s)", async (stream) => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    vi.stubEnv("GEMINI_API_KEY", "synthetic-not-a-credential");
    const req = { method: "POST", headers: {}, body: { question: q, answer: a, language: "en", facts: {}, context: [{ q, a }], stream } };
    const json = vi.fn();
    const response = { setHeader: vi.fn(), status: vi.fn(() => ({ json })), write: vi.fn(), end: vi.fn() };
    await handler(req, response);
    expect(response.status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ fallback: true, reason: "privacy_disabled" });
    expect(fetcher).not.toHaveBeenCalled();
    expect(response.write).not.toHaveBeenCalled();
  });
});
