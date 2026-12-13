// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider, LanguageOverride } from "@/context/languageContext";
import { createLocalUserMemory } from "@/lib/account/userMemory";
import DataControlsPage from "./DataControlsPage";

vi.mock("@/components/layout/Layout", () => ({ Layout: ({children}: {children: ReactNode}) => <>{children}</> }));
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
const key = "invested_user_memory_v1";
let host: HTMLDivElement;
let root: Root;
const store = () => createLocalUserMemory(localStorage);
const seed = (userId: string) => store().put({ userId, id: "one", scope: "preferences", value: { example: true }, createdAt: "", updatedAt: "" });
function mount() { act(() => root.render(<LanguageProvider><LanguageOverride language="en"><DataControlsPage /></LanguageOverride></LanguageProvider>)); }
const button = (label: string) => [...host.querySelectorAll("button")].find(b => b.textContent === label)!;
const click = (label: string) => act(() => button(label).click());
beforeEach(() => { localStorage.clear(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("Local memory controls", () => {
  it("does not delete before confirmation and only deletes the named local profile", () => {
    seed("local-owner"); seed("different-owner"); localStorage.setItem("unrelated", "keep");
    mount(); expect(host.textContent).toContain("Local memory records: 1");
    click("Delete local memory…"); expect(store().list("local-owner")).toHaveLength(1);
    click("Cancel"); expect(store().list("local-owner")).toHaveLength(1);
    click("Delete local memory…"); click("Delete local records");
    expect(store().list("local-owner")).toEqual([]);
    expect(store().list("different-owner")).toHaveLength(1);
    expect(localStorage.getItem("unrelated")).toBe("keep");
    expect(host.textContent).toContain("The local memory records were deleted.");
    expect(button("Download local memory").disabled).toBe(true);
  });
  it("downloads scoped JSON without modifying stored records", async () => {
    seed("local-owner"); seed("different-owner");
    const create = vi.fn((_blob: Blob) => "blob:invested-test");
    const revoke = vi.fn();
    const injected = class extends URL { static createObjectURL = create; static revokeObjectURL = revoke; };
    vi.stubGlobal("URL", injected);
    const start = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { expect(this.download).toBe("invested-local-memory.json"); });
    mount(); click("Download local memory");
    expect(start).toHaveBeenCalledOnce();
    const body = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsText(create.mock.calls[0][0]); });
    expect(JSON.parse(body).records.map((r: {userId: string}) => r.userId)).toEqual(["local-owner"]);
    expect(store().list("local-owner")).toHaveLength(1);
  });
  it("refuses to report success on corruption or blocked writes", () => {
    seed("local-owner"); mount(); click("Delete local memory…");
    const set = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    click("Delete local records");
    expect(store().list("local-owner")).toHaveLength(1);
    expect(host.textContent).toContain("The action could not be confirmed");
    expect(host.textContent).not.toContain("The local memory records were deleted.");
    set.mockRestore(); localStorage.setItem(key, "invalid");
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key })); });
    expect(button("Delete local memory…").disabled).toBe(true);
    expect(host.textContent).toContain("Local memory could not be read");
    expect(localStorage.getItem(key)).toBe("invalid");
  });
});
