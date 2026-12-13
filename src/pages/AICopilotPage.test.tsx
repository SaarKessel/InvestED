// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/context/languageContext";
import { ThemeProvider } from "@/context/themeContext";

vi.mock("@/components/dashboard/AIChatCard", () => ({ AIChatCard: ({ workstation, onHomeEngage }: { workstation?: boolean; onHomeEngage?: () => void }) => <div data-testid={workstation ? "chat-workstation" : "chat-only"}><button type="button" onClick={onHomeEngage}>Engage</button></div> }));
let authed = true;
vi.mock("@/context/useAuth", () => ({ useAuth: () => ({ user: authed ? { email: "owner@example.invalid", id: "u1" } : null, loading: false }) }));

import AICopilotPage from "./AICopilotPage";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root; let el: HTMLDivElement;
beforeEach(() => { authed = true; localStorage.clear(); localStorage.setItem("invested_language_preference", "en"); el = document.createElement("div"); document.body.append(el); root = createRoot(el); });
afterEach(() => { vi.restoreAllMocks(); act(() => root.unmount()); el.remove(); });
function mount(path = "/") { act(() => root.render(<LanguageProvider><ThemeProvider><MemoryRouter initialEntries={[path]}><AICopilotPage /></MemoryRouter></ThemeProvider></LanguageProvider>)); }

it("signed-in users land in the chat-only shell", () => {
  mount();
  expect(el.querySelector('[data-testid="chat-only"]')).not.toBeNull();
  expect(el.querySelector('.orbit-shell[data-surface=work]')).not.toBeNull();
});

it("ignores the removed ?shell=terminal fallback and stays in the chat shell", () => {
  mount("/news?shell=terminal");
  expect(el.querySelector('[data-testid="chat-only"]')).not.toBeNull();
  expect(el.querySelector('.orbit-shell[data-surface=work]')).not.toBeNull();
});

it("signed-out visitors see the entry screen without the workspace links", () => {
  authed = false;
  mount();
  expect(el.querySelector('.orbit-shell[data-surface=entry]')).not.toBeNull();
  expect(el.querySelector('nav')).toBeNull();
});

it("marks the active tool and keeps the workspace navigation scoped", () => {
  mount("/research");
  expect(el.querySelector("nav a[aria-current=page]")?.getAttribute("href")).toBe("/research");
  expect(el.querySelectorAll("nav a")).toHaveLength(3);
});


it("switches the signed-out entry between Hebrew and English without exposing workspace links", () => {
  authed = false;
  mount();
  const switcher = el.querySelector<HTMLButtonElement>(".orbit-language")!;
  act(() => switcher.click());
  expect(document.documentElement.dir).toBe("rtl");
  expect(el.querySelector("nav")).toBeNull();
  expect(switcher.textContent).toBe("EN");
  act(() => switcher.click());
  expect(document.documentElement.dir).toBe("ltr");
  expect(switcher.textContent).toBe("HE");
});


it("removes the product logo on the home screen but keeps its return link in a tool", () => {
  mount();
  expect(el.querySelector("[data-home=true] .orbit-brand")).toBeNull();
  expect(el.querySelector("[data-home=true] nav")).toBeNull();
  act(() => root.unmount());
  root = createRoot(el);
  mount("/research");
  expect(el.querySelector(".orbit-brand")?.getAttribute("href")).toBe("/");
});

it("changes to a curated tint without immediately repeating, and only on home", () => {
  vi.spyOn(Math, "random").mockReturnValue(0);
  mount();
  const shell = el.querySelector(".orbit-shell")!;
  const engage = el.querySelector<HTMLButtonElement>('[data-testid="chat-only"] button')!;
  expect(shell.hasAttribute("data-home-tint")).toBe(false);
  act(() => engage.click());
  expect(shell.getAttribute("data-home-tint")).toBe("lavender");
  act(() => engage.click());
  expect(shell.getAttribute("data-home-tint")).toBe("mist");
  act(() => root.unmount());
  root = createRoot(el);
  mount("/research");
  act(() => el.querySelector<HTMLButtonElement>('[data-testid="chat-only"] button')!.click());
  expect(el.querySelector(".orbit-shell")?.hasAttribute("data-home-tint")).toBe(false);
});
