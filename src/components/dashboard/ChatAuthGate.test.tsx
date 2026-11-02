// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/context/languageContext";

const enterGuest = vi.fn();
vi.mock("@/context/useAuth", () => ({
  useAuth: () => ({ user: null, loading: false, guest: false, enterGuest, exitGuest: vi.fn(), signIn: vi.fn(async () => null), signUp: vi.fn(async () => null), signOut: vi.fn(async () => {}) }),
}));

import { ChatAuthGate } from "./ChatAuthGate";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root; let el: HTMLDivElement;
beforeEach(() => {
  enterGuest.mockClear();
  localStorage.clear(); localStorage.setItem("invested_language_preference", "en");
  el = document.createElement("div"); document.body.append(el); root = createRoot(el);
  act(() => root.render(<LanguageProvider><ChatAuthGate /></LanguageProvider>));
});
afterEach(() => { act(() => root.unmount()); el.remove(); });

it("offers guest entry alongside sign-in and sign-up", () => {
  const btn = el.querySelector('[data-testid="guest-enter"]');
  expect(btn).not.toBeNull();
  expect(btn!.textContent).toBe("Continue as guest");
});

it("clicking the guest button enters guest mode", () => {
  act(() => (el.querySelector('[data-testid="guest-enter"]') as HTMLButtonElement).click());
  expect(enterGuest).toHaveBeenCalledTimes(1);
});
