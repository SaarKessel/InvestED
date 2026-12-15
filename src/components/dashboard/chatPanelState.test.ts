import { describe, expect, it } from "vitest";
import { hasVisuals, panelIndexFor } from "./chatPanelState";

describe("side panel opens only for visual answers", () => {
  it("plain text does not open it", () => expect(hasVisuals({})).toBe(false));
  it("a stock answer opens it", () => expect(hasVisuals({ response: { assets: [{}] } })).toBe(true));
  it("a learning path opens it", () => expect(hasVisuals({ learnPath: true })).toBe(true));
  it("an empty comparison does not", () => expect(hasVisuals({ response: { comparison: null } })).toBe(false));
});

describe("side panel never shows stale context beside an unrelated answer", () => {
  const visual = { role: "copilot" as const, response: { assets: [{ symbol: "TSLA" }] } };
  const plain = { role: "copilot" as const, text: "answer without visuals" };
  const user = { role: "user" as const, text: "q" };
  it("stays open while the visual answer is the latest copilot turn", () => {
    expect(panelIndexFor([user, visual])).toBe(1);
    expect(panelIndexFor([user, visual, user])).toBe(1);
  });
  it("closes when a newer copilot answer has no visuals", () => {
    expect(panelIndexFor([user, visual, user, plain])).toBe(-1);
  });
  it("moves to the newest visual answer", () => {
    expect(panelIndexFor([visual, user, visual])).toBe(2);
  });
  it("stays closed with no visuals at all", () => {
    expect(panelIndexFor([user, plain])).toBe(-1);
  });
});
