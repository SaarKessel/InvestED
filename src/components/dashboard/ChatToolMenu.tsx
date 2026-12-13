import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bookmark, Bot, History, LogOut, Paperclip, Plus, Search, Table2, type LucideIcon } from "lucide-react";
import { useLanguage } from "@/context/languageContext";
import { isOwner } from "@/lib/knowledge/knowledgeClient";
import { LEVELS, type Level } from "@/lib/copilot/levels";
import { CHAT_TOOLS, type ChatTool } from "./chatTools";
import { searchCommands } from "./commandSearch";
import { stashGapSheetImport } from "@/features/gapsheet/lib/pendingImport";

const GROUPS: ChatTool["group"][] = ["learn", "practice", "tools", "account", "about"];

/** The "+" in the composer: every former tab, one tap away, opening inside the chat. */
export type ChatActionId = "history" | "agents" | "saved" | "signout";
const CHAT_ACTIONS: { id: ChatActionId; labelKey: string; icon: LucideIcon }[] = [
  { id: "history", labelKey: "history_open", icon: History },
  { id: "agents", labelKey: "action_agents", icon: Bot },
  { id: "saved", labelKey: "sidebar_saved", icon: Bookmark },
  { id: "signout", labelKey: "auth_sign_out", icon: LogOut },
];

export interface ChatToolMenuHandle { keyDown: (key: string) => boolean; }
interface ChatToolMenuProps { query: string | null; onPlus: () => void; onPick: () => void; onAttach: () => void; onAction: (id: ChatActionId) => void; level: Level; onLevel: (l: Level) => void; hasAccount?: boolean; onQuery?: (q: string) => void; }
export const ChatToolMenu = forwardRef<ChatToolMenuHandle, ChatToolMenuProps>(function ChatToolMenu({ query, onPlus, onPick, onAttach, onAction, level, onLevel, hasAccount, onQuery }, ref) {
  const { t } = useLanguage();
  const [owner, setOwner] = useState(false);
  const [active, setActive] = useState<{ query: string; index: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dataFile = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const open = query !== null;
  const needle = (query ?? "").trim();
  const visible = CHAT_TOOLS.filter((tool) => tool.id !== "knowledge" || owner);
  const ranked = searchCommands(visible, needle, (tool) => t(tool.labelKey));
  const tools = needle ? ranked : GROUPS.flatMap((group) => ranked.filter((tool) => tool.group === group));
  const actions = searchCommands(hasAccount === false ? [] : CHAT_ACTIONS, needle, (a) => t(a.labelKey));
  const keyboard = [...tools, ...(needle ? actions.filter((action) => action.id !== "signout") : [])];
  const index = active?.query === needle ? Math.min(active.index, keyboard.length - 1) : needle && keyboard.length ? 0 : -1;
  const listId = useId();
  const focusedItem = keyboard[index]?.id;
  const go = (tool: ChatTool) => { setActive(null); onPick(); navigate(tool.path); };
  const keyDown = (key: string) => {
    if (!open) return false;
    if (key === "Escape") { setActive(null); onPick(); if (box.current?.contains(document.activeElement)) triggerRef.current?.focus(); return true; }
    if (key === "Enter") { if (index >= 0) { const item = keyboard[index]; if ("path" in item) go(item); else { setActive(null); onPick(); onAction(item.id); } } return true; }
    if (key !== "ArrowDown" && key !== "ArrowUp") return false;
    if (keyboard.length) {
      const next = index < 0 ? (key === "ArrowDown" ? 0 : keyboard.length - 1) : (index + (key === "ArrowDown" ? 1 : -1) + keyboard.length) % keyboard.length;
      setActive({ query: needle, index: next });
      document.getElementById(`${listId}-${keyboard[next].id}`)?.scrollIntoView?.({ block: "nearest" });
    }
    return true;
  };
  useImperativeHandle(ref, () => ({ keyDown }));
  useEffect(() => { let live = true; void isOwner().then((value) => { if (live) setOwner(value); }).catch(() => {}); return () => { live = false; }; }, []);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (event.target instanceof Node && !box.current?.parentElement?.contains(event.target)) { setActive(null); onPick(); } };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open, onPick]);
  const toolLink = (item: ChatTool) => <Link key={item.id} id={`${listId}-${item.id}`} to={item.path} role="menuitem" data-active={keyboard[index]?.id === item.id || undefined} onFocus={() => setActive(null)} onClick={() => { setActive(null); onPick(); }} className="flex min-h-10 items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary data-[active=true]:bg-primary/10 data-[active=true]:text-primary"><span>{t(item.labelKey)}</span>{keyboard[index]?.id === item.id && <kbd aria-hidden="true" className="rounded border border-primary/30 px-1 text-[11px]">↵</kbd>}</Link>;
  return (
    <div ref={box} className="relative">
      <button type="button" ref={triggerRef} onClick={() => { setActive(null); onPlus(); if (!open) requestAnimationFrame(() => searchRef.current?.focus()); }} aria-expanded={open} aria-haspopup="menu" aria-label={t("tools_menu")} title={t("tools_menu")} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground"><Plus className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" /></button>
      {open && (
        <div role="menu" onKeyDown={(event) => { if (event.defaultPrevented || event.key !== "Escape") return; event.preventDefault(); keyDown(event.key); }} aria-label={t("commands_title")} className="absolute bottom-full start-0 z-30 mb-2 max-h-[min(58dvh,27rem)] w-[min(19rem,calc(100vw-2.5rem))] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-background p-2 shadow-2xl [scrollbar-width:thin] [scrollbar-color:hsl(var(--border))_transparent]">
          <div className="sticky -top-2 z-10 -mx-2 -mt-2 mb-1 border-b border-border/70 bg-background px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-semibold"><Search className="h-4 w-4" aria-hidden="true" />{t("commands_title")}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t("commands_hint")}</p>
            {onQuery && <input ref={searchRef} aria-label={t("commands_title")} aria-describedby={`${listId}-status`} className="mt-2 min-h-10 w-full rounded-lg border border-border bg-card px-2.5 text-base" value={query ?? ""} onChange={(event) => { setActive(null); onQuery(event.target.value); }} onKeyDown={(event) => { if (!event.nativeEvent.isComposing && keyDown(event.key)) event.preventDefault(); }} />}
            <span id={`${listId}-status`} role="status" className="sr-only">{focusedItem ? t(keyboard[index].labelKey) : ""}</span>
          </div>
          {needle && <div className="py-1">{tools.map(toolLink)}{!tools.length && !actions.length && <p className="px-3 py-3 text-sm text-muted-foreground" role="status">{t("commands_no_results")}</p>}</div>}
          <div className="py-1">
            <button type="button" role="menuitem"  onClick={() => { onPick(); onAttach(); }} className={`${needle ? "hidden" : "flex"} w-full items-center gap-2 rounded-xl px-3 py-2 text-start text-sm text-foreground hover:bg-accent`}><Paperclip className="h-4 w-4 shrink-0" aria-hidden="true" />{t("tools_attach_file")}</button>
            <button type="button" role="menuitem"  onClick={() => dataFile.current?.click()} className={`${needle ? "hidden" : "flex"} w-full items-center gap-2 rounded-xl px-3 py-2 text-start text-sm text-foreground hover:bg-accent`}><Table2 className="h-4 w-4 shrink-0" aria-hidden="true" />{t("tools_attach_data")}</button>
            <input ref={dataFile} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" tabIndex={-1} aria-hidden="true" onChange={(event) => { const f = event.target.files?.[0]; event.target.value = ""; if (f) { stashGapSheetImport(f); onPick(); navigate("/gapsheet"); } }} />
            {!needle && <p className="px-3 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t("level_title")}</p>}
            {!needle && <div role="listbox" aria-label={t("level_title")} className="px-1 pb-1">
              {LEVELS.map((l) => (
                <button key={l.id} type="button" role="option" aria-selected={l.id === level} disabled={!l.available} onClick={() => { onLevel(l.id); onPick(); }} className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-sm ${l.available ? "text-foreground hover:bg-accent" : "cursor-not-allowed text-muted-foreground/60"}`}>
                  <span><span className="block font-medium">{t(`level_${l.id}`)}</span><span className="block text-xs text-muted-foreground">{t(`level_${l.id}_desc`)}</span></span>
                  {l.available ? (l.id === level ? <span aria-hidden="true" className="text-primary">&#10003;</span> : null) : <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] uppercase tracking-wide">{t("level_soon")}</span>}
                </button>
              ))}
            </div>}
            {!needle && <p className="px-3 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t("tools_group_chat")}</p>}
            {actions.map((a) => (
              <button key={a.id} id={`${listId}-${a.id}`} type="button" role="menuitem" data-active={keyboard[index]?.id === a.id || undefined} onClick={() => { setActive(null); onPick(); onAction(a.id); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-start text-sm text-foreground hover:bg-accent data-[active=true]:bg-primary/10 data-[active=true]:text-primary"><a.icon className="h-4 w-4 shrink-0" aria-hidden="true" />{t(a.labelKey)}</button>
            ))}
          </div>
          {!needle && GROUPS.map((group) => {
            const items = tools.filter((x) => x.group === group);
            if (!items.length) return null;
            return (
              <div key={group} className="py-1">
                <p className="px-3 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t(`tools_group_${group}`)}</p>
                {items.map(toolLink)}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
