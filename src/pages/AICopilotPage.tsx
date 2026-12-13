import { AIChatCard } from "@/components/dashboard/AIChatCard";
import { useAuth } from "@/context/useAuth";
import { useLanguage } from "@/context/languageContext";
import { Globe } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

export default function AICopilotPage() {
  const { user, guest, loading } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
  const { pathname } = useLocation();
  const he = language === "he";
  const home = pathname === "/";
  const canUseTools = !!user || guest;
  const nav = [{ path: "/research", key: "nav_research" }, { path: "/learn", key: "nav_learn" }, { path: "/calculator", key: "nav_calculator" }];
  return (
    <div className="chat-shell orbit-shell" data-home={home || undefined} data-surface={canUseTools || loading ? "work" : "entry"}>
      <header className="orbit-header">
        <div className="orbit-header-inner">
          {!home && <Link to="/" className="orbit-brand" aria-label="InvestED+">
            <img src="/logo-mark-blue.png" alt="" width="32" height="32" />
            <span dir="ltr">InvestED<span>+</span></span>
          </Link>}
          {canUseTools && <nav className="orbit-nav" aria-label={he ? "ניווט ראשי" : "Main navigation"}>
            {nav.map(({path,key}) => <Link key={path} to={path} aria-current={pathname === path ? "page" : undefined}>{t(key)}</Link>)}
          </nav>}
          <button type="button" onClick={toggleLanguage} aria-label={he ? t("nav_lang_en_label") : t("nav_lang_he_label")} className="chat-shell-action orbit-language"><Globe className="h-4 w-4" aria-hidden="true" />{he ? "EN" : "HE"}</button>
        </div>
      </header>
      <main className="orbit-main"><AIChatCard /></main>
    </div>
  );
}
