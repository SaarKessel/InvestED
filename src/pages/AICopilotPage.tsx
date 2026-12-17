import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { AIChatCard } from "@/components/dashboard/AIChatCard";
import { useAuth } from "@/context/useAuth";
import { useLanguage } from "@/context/languageContext";
import { Globe } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { isBotWorkspacePath, PAPER_REPLAY_ENABLED } from "@/lib/algo/botWorkspaceEntry";

const AlgoWorkspace = PAPER_REPLAY_ENABLED ? lazy(() => import("@/pages/AlgoWorkspacePage")) : null;

const HOME_PALETTES = ["lavender", "mist", "mint", "apricot", "rose", "periwinkle"] as const;

export default function AICopilotPage() {
  const { user, guest, loading } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
  const { pathname } = useLocation();
  const he = language === "he";
  const home = pathname === "/";
  const [tint, setTint] = useState<number | null>(null);
  function changeHomeTint() {
    if (!home) return;
    const random = Math.random();
    setTint((previous) => {
      if (previous === null) return Math.floor(random * HOME_PALETTES.length);
      const next = Math.floor(random * (HOME_PALETTES.length - 1));
      return next >= previous ? next + 1 : next;
    });
  }
  const canUseTools = !!user || guest;
  const inAlgo = !!AlgoWorkspace && canUseTools && isBotWorkspacePath(pathname);
  const lastAlgo = useRef(false);
  const chatHost = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!PAPER_REPLAY_ENABLED) return;
    if (lastAlgo.current && !inAlgo) chatHost.current?.querySelector<HTMLElement>("[data-algo-composer-entry]")?.focus({ preventScroll: true });
    lastAlgo.current = inAlgo;
  }, [inAlgo]);
  const nav = [{ path: "/research", key: "nav_research" }, { path: "/learn", key: "nav_learn" }, { path: "/calculator", key: "nav_calculator" }];
  const chat = (
    <div className="chat-shell orbit-shell" data-home={home || undefined} data-home-tint={home && tint !== null ? HOME_PALETTES[tint] : undefined} data-surface={canUseTools || loading ? "work" : "entry"}>
      <header className="orbit-header">
        <div className="orbit-header-inner">
          {!home && <Link to="/" className="orbit-brand" aria-label="InvestED+">
            <img src="/logo-mark-blue.png" alt="" width="32" height="32" />
            <span dir="ltr">InvestED<span>+</span></span>
          </Link>}
          {!home && canUseTools && <nav className="orbit-nav" aria-label={he ? "ניווט ראשי" : "Main navigation"}>
            {nav.map(({path,key}) => <Link key={path} to={path} aria-current={pathname === path ? "page" : undefined}>{t(key)}</Link>)}
          </nav>}
          <button type="button" onClick={toggleLanguage} aria-label={he ? t("nav_lang_en_label") : t("nav_lang_he_label")} className="chat-shell-action orbit-language"><Globe className="h-4 w-4" aria-hidden="true" />{he ? "EN" : "HE"}</button>
        </div>
      </header>
      <main className="orbit-main"><AIChatCard onHomeEngage={changeHomeTint} homeTint={home && tint !== null ? HOME_PALETTES[tint] : undefined} suspended={inAlgo} /></main>
    </div>
  );
  if (!AlgoWorkspace) return chat;
  return <>
    <div ref={chatHost} hidden={inAlgo} data-algo-chat-host>{chat}</div>
    {inAlgo && <Suspense fallback={<p role="status" className="p-6">{he ? "טוען את מרחב האלגוטרייד…" : "Loading the algotrading workspace…"}</p>}><AlgoWorkspace /></Suspense>}
  </>;
}
