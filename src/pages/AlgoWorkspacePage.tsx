import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, CircuitBoard, FlaskConical, Globe } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useLanguage } from "@/context/languageContext";
import { botWorkspaceReturn } from "@/lib/algo/botWorkspaceEntry";
import { PersonalBotStudio } from "@/components/strategyLab/PersonalBotStudio";
import "./algo-workspace.css";

export default function AlgoWorkspacePage() {
  const { dir, language, toggleLanguage, t } = useLanguage();
  const { state } = useLocation();
  const he = language === "he";
  const heading = useRef<HTMLHeadingElement>(null);
  const Back = he ? ArrowRight : ArrowLeft;
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, []);
  const steps = he ? ["עיצוב", "אסטרטגיה וסיכון", "תיק מדומה"] : ["Design", "Strategy and risk", "Virtual portfolio"];
  return <div data-algo-workspace dir={dir} className="algo-desk min-h-screen">
    <header className="algo-mast sticky top-0 z-20">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
        <div className="algo-brand hidden items-center gap-2.5 min-[540px]:flex"><span className="algo-mark"><CircuitBoard size={18} aria-hidden="true"/></span><bdi dir="ltr">InvestED <strong>Algo</strong></bdi></div>
        <div className="flex w-full justify-between gap-2 min-[540px]:w-auto min-[540px]:justify-end">
          <Link replace to={botWorkspaceReturn(state)} data-algo-return className="algo-header-action"><Back size={16} aria-hidden="true"/>{he ? "חזרה ל־InvestED" : "Back to InvestED"}</Link>
          <button type="button" onClick={toggleLanguage} aria-label={he ? t("nav_lang_en_label") : t("nav_lang_he_label")} className="algo-header-action min-w-11 justify-center"><Globe size={15} aria-hidden="true"/>{he ? "EN" : "HE"}</button>
        </div>
      </div>
    </header>
    <main className="mx-auto max-w-[1240px] px-3 py-5 sm:px-6 sm:py-8">
      <section className="algo-intro" aria-labelledby="algo-title">
        <div className="algo-eyebrow"><span className="min-[540px]:hidden">InvestED Algo <span aria-hidden="true">/</span>{" "}</span>{he ? "מעבדת סימולציה" : "Simulation desk"}</div>
        <h1 id="algo-title" tabIndex={-1} ref={heading}>{he ? "מרחב האלגוטרייד" : "Algotrading workspace"}</h1>
        <p className="algo-intro-copy">{he ? "עצבו בוט, בחרו אסטרטגיה וגודל עסקה, וצפו בתיק מדומה בגרף אינטראקטיבי." : "Design a bot, choose its strategy and trade size, and watch its virtual portfolio on an interactive chart."}</p>
        <div className="algo-mode"><FlaskConical size={16} aria-hidden="true"/><p data-algo-demo-note>{he ? "סימולציה בלבד. אין נתוני שוק חיים ואין מסחר אמיתי." : "Simulation only. No live market data or real trades."}</p></div>
      </section>
      <ol className="algo-rail" aria-label={he ? "שלבי העבודה" : "Workflow"}>
        {steps.map((step, i) => <li key={step}><bdi dir="ltr">0{i + 1}</bdi><span>{step}</span></li>)}
      </ol>
      <PersonalBotStudio standalone />
    </main>
  </div>;
}
