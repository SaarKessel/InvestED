import { useRef, useState } from "react";
import { useLanguage } from "@/context/languageContext";
import type { AssetResearch } from "@/lib/research/assetResearchEngine";
import { fetchDebate, type Debate } from "@/lib/research/investmentDebate";
import { buildBriefFacts, type BriefFacts } from "@/lib/research/scenarioBrief";

type State = { facts: BriefFacts; debate: Debate | null } | null;

/** Educational committee debate: bull and bear read the same engine facts, then what would change the picture. No verdict, ever. */
export function InvestmentDebateSection({ research }: { research: AssetResearch }) {
  const { language } = useLanguage();
  const he = language === "he";
  const [state, setState] = useState<State>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  async function run() {
    if (running.current || research.provenance.isMock) return;
    running.current = true;
    setBusy(true);
    const facts = buildBriefFacts(research, [], he ? "he" : "en", { excludeNews: true });
    try {
      setState({ facts, debate: await fetchDebate(facts, he ? "he" : "en") });
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const list = (items: string[]) => <ul className="mt-1 list-disc space-y-1 ps-5 text-sm leading-6">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
  return (
    <section className="rounded-2xl border border-border bg-card p-5" aria-label={he ? "ועדת השקעות: ויכוח לימודי" : "Investment committee debate"} data-testid="investment-debate">
      <h3 className="font-bold">{he ? "ועדת השקעות: ויכוח לימודי" : "Investment committee debate"}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{he ? "צד אופטימי וצד זהיר מתווכחים רק על הנתונים שהמערכת החזירה, בלי כותרות חדשות. אין כאן המלצה או פסק דין, רק שיעור בחשיבה משני הצדדים. הניסוח הוא הערכת בינה מלאכותית, לא ייעוץ השקעות." : "An optimistic and a cautious analyst argue only from the numbers the engine returned, without news headlines. There is no recommendation and no verdict, only a lesson in thinking from both sides. The wording is an AI estimate, not investment advice."}</p>
      <button type="button" onClick={() => void run()} disabled={busy || research.provenance.isMock} className="mt-4 rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground disabled:opacity-50">{busy ? (he ? "טוען..." : "Loading...") : (he ? "הפעל את הוועדה" : "Run the committee")}</button>
      {research.provenance.isMock && <p className="mt-3 text-sm text-muted-foreground" role="status">{he ? "אלה נתוני הדמיה. הוועדה דורשת נתוני שוק מהמקור." : "These are simulated figures. The committee requires sourced market data."}</p>}
      {state && (state.debate ? (
        <div className="mt-4 space-y-3" data-testid="debate-result">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl bg-muted/40 p-3"><p className="text-sm font-bold">{he ? "הצד האופטימי" : "The bull case"}</p>{list(state.debate.bull)}</div>
            <div className="rounded-xl bg-muted/40 p-3"><p className="text-sm font-bold">{he ? "הצד הזהיר" : "The bear case"}</p>{list(state.debate.bear)}</div>
          </div>
          {state.debate.risk && <p className="text-sm"><b>{he ? "סיכון מרכזי: " : "Main risk: "}</b>{state.debate.risk}</p>}
          <div><p className="text-sm font-bold">{he ? "מה היה משנה את התמונה" : "What would change my mind"}</p>{list(state.debate.changeMyMind)}</div>
          <p className="text-xs text-muted-foreground">{he ? "הוועדה לא מחליטה. ההחלטה, אם בכלל, שלכם." : "The committee does not decide. Any decision is yours."}</p>
        </div>
      ) : <p className="mt-4 text-sm text-muted-foreground" role="status">{he ? "הדיון של הבינה המלאכותית אינו זמין כרגע. נתוני השוק שעליהם הוא היה מסתמך מופיעים למטה." : "The AI debate is unavailable right now. The market data it would use is shown below."}</p>)}
      {state && <div className="mt-3 rounded-xl bg-muted/40 p-3"><p className="text-xs font-bold">{he ? "הנתונים שהוועדה ראתה" : "The facts the committee saw"}</p><ul className="mt-1 list-disc space-y-0.5 ps-5 text-xs text-muted-foreground" dir={he ? "rtl" : "ltr"}>{state.facts.lines.map((l, i) => <li key={i}>{l}</li>)}</ul><p className="mt-2 text-xs font-bold">{he ? "נתונים שאינם זמינים" : "Unavailable inputs"}</p><ul className="mt-1 list-disc space-y-0.5 ps-5 text-xs text-muted-foreground" dir={he ? "rtl" : "ltr"}>{state.facts.unavailable.map((l, i) => <li key={i}>{l}</li>)}</ul></div>}
    </section>
  );
}
