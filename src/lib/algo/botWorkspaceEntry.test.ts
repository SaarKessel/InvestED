import { describe, expect, it } from "vitest";
import { BOT_WORKSPACE_PATH, botWorkspaceReturn, isBotWorkspacePath } from "./botWorkspaceEntry";

describe("algotrade workspace navigation", () => {
  it("recognizes only the dedicated page, including a trailing slash", () => {
    expect(isBotWorkspacePath(BOT_WORKSPACE_PATH)).toBe(true);
    expect(isBotWorkspacePath(`${BOT_WORKSPACE_PATH}/`)).toBe(true);
    for (const path of ["/", "/strategy-lab", "/algotrade/history", "/research"]) expect(isBotWorkspacePath(path)).toBe(false);
  });
  it("returns to the exact in-app path, query and hash without draft content", () => {
    expect(botWorkspaceReturn({ botReturnTo: "/research?symbol=AAPL#existing" })).toBe("/research?symbol=AAPL#existing");
    expect(botWorkspaceReturn({ botReturnTo: "/chat" })).toBe("/chat");
  });
  it("falls back to home on direct entry, external paths or routes back into the workspace", () => {
    for (const state of [undefined, null, {}, { botReturnTo: 42 }, { botReturnTo: "https://example.test" },
      { botReturnTo: "//example.test" }, { botReturnTo: "/\\example.test" }, { botReturnTo: "/algotrade/?page=1" },
      { botReturnTo: "/%2e/algotrade" }]) expect(botWorkspaceReturn(state)).toBe("/");
  });
});
