import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Globe } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useLanguage } from "@/context/languageContext";
import { botWorkspaceReturn } from "@/lib/algo/botWorkspaceEntry";
import { WikiBotHistoryPanel } from "@/components/strategyLab/WikiBotHistoryPanel";
import { PersonalBotStudio } from "@/components/strategyLab/PersonalBotStudio";
import { AlgoPromptBuilder } from "@/components/strategyLab/AlgoPromptBuilder";
import type { PaperDraft } from "@/lib/algo/strategyDraft";
import "./algo-workspace.css";
import "./algo-gold.css";

export default function AlgoWorkspacePage() {
  const { dir, language, toggleLanguage, t } = useLanguage();
  const { state } = useLocation();
  const he = language === "he";
  const shell = useRef<HTMLDivElement>(null);
  const lab = useRef<HTMLHeadingElement>(null);
  const [preset,setPreset]=useState<PaperDraft>();
  const [open,setOpen]=useState<"preset"|"custom"|null>(null);
  const Back = he ? ArrowRight : ArrowLeft;
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    shell.current?.querySelector<HTMLElement>("#algo-title")?.focus({preventScroll:true});
  }, []);
  useEffect(() => {
    if (!open) return;
    lab.current?.scrollIntoView?.({block:"start",behavior:"instant"});
    lab.current?.focus({preventScroll:true});
  }, [open,preset]);
  return <div ref={shell} data-algo-workspace data-algo-gold dir={dir}>
    <section className="chat-shell orbit-shell algo-home" data-home="true" data-surface="work" aria-label={he ? "בניית אסטרטגיית אלגוטרייד" : "Build an algotrading strategy"}>
      <header className="orbit-header">
        <div className="orbit-header-inner">
          <Link replace to={botWorkspaceReturn(state)} data-algo-return className="algo-home-back"><Back size={16} aria-hidden="true"/>{he ? "חזרה ל־InvestED" : "Back to InvestED"}</Link>
          <button type="button" onClick={toggleLanguage} aria-label={he ? t("nav_lang_en_label") : t("nav_lang_he_label")} className="chat-shell-action orbit-language"><Globe size={15} aria-hidden="true"/>{he ? "EN" : "HE"}</button>
        </div>
      </header>
      <main className="orbit-main"><AlgoPromptBuilder onDraftChange={()=>setOpen(null)} onApply={p=>{setPreset(p);setOpen(p.strategy === "custom_rsi" || p.strategy === "custom_macd" ? "custom" : "preset");}} onManual={()=>{if(open === "preset"){lab.current?.scrollIntoView?.({block:"start",behavior:"instant"});lab.current?.focus({preventScroll:true});}else setOpen("preset");}} /></main>
    </section>
    <section className="algo-desk" hidden={!open} aria-labelledby="algo-lab-title">
      <div className="mx-auto max-w-[1240px] px-3 py-5 sm:px-6 sm:py-8">
        <h2 className="sr-only" id="algo-lab-title" ref={lab} tabIndex={-1}>{he ? "הסימולטור ההיסטורי" : "Historical paper simulator"}</h2>
        <div hidden={open !== "preset"}><PersonalBotStudio standalone preset={preset?.strategy === "custom_rsi" || preset?.strategy === "custom_macd" ? undefined : preset}/></div>
        {open === "custom" && (preset?.strategy === "custom_rsi" || preset?.strategy === "custom_macd") && <div data-custom-paper-lab className="mb-4"><WikiBotHistoryPanel custom={preset.custom} customMacd={preset.macd} preset={preset} strategy={preset.strategy === "custom_macd" ? "macd" : "rsi"} split="even" risk={preset.risk} name={preset.strategy === "custom_macd" ? (he ? "אסטרטגיית MACD מותאמת" : "Custom MACD strategy") : (he ? "אסטרטגיית RSI מותאמת" : "Custom RSI strategy")}/></div> }
        <button type="button" className="algo-header-action" onClick={()=>{setOpen(null);shell.current?.querySelector<HTMLElement>("#algo-title")?.focus();window.scrollTo({top:0,behavior:"instant"});}}>{he ? "חזרה לטיוטת האסטרטגיה" : "Back to strategy draft"}</button>
      </div>
    </section>
  </div>;
}
