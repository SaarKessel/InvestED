import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, ChartNoAxesCombined, MessageSquareText } from "lucide-react";
import { useLanguage } from "@/context/languageContext";
import { buildPaperDraft, EMPTY_DRAFT, hasRsiCrossing, invalidMacdPeriods, invalidRsiCrossing, invalidThresholds, nextField, verifiedDraft, type DraftState, type PaperDraft } from "@/lib/algo/strategyDraft";
import { BOT_RISK_SIZES } from "@/lib/algo/botSimulation";

const copy = {
  en: {crossTitle:"Custom RSI crossings",crossExample:"RSI crossing example",crossText:"Stock: Citigroup; strategy: custom RSI; period: 8; entry crosses below: 40.25; exit crosses above: 62.5; size: 25%",crossEntry:"Entry crosses below",crossExit:"Exit crosses above",crossInvalid:"Use crossings for both the entry and exit, or thresholds for both. Do not mix these modes.",crossHint:"A crossing compares two consecutive closes. Staying beyond the level does not give another signal.",macd:"Custom MACD",macdExample:"Custom MACD example",macdText:"Stock: Microsoft; strategy: custom MACD; fast: 5; slow: 12; signal: 4; size: 25%",fast:"Fast period",slow:"Slow period",signal:"Signal period",addMacd:"Enter fast, slow and signal periods in the text prompt.",invalidMacd:"Use whole periods. Fast must be shorter than slow, signal must be at least 2, and slow plus signal must be at most 59 for this archive.",numberFormat:"A comma between digits is ambiguous. Use a decimal point, such as 40.25, and separate rules with semicolons.",title:"Algotrading workspace", label:"Describe your paper strategy", example:"Stock: Microsoft; strategy: RSI; size: 25%", try:"Use an example", manual:"Open simulator",  paper:"Simulation only. No live market data or real trades.", limit:"Supported: two archived stocks, preset RSI or MACD rules, and trade size. You can customize RSI thresholds and MACD periods. Stop orders are not supported.", submit:"Review criteria", review:"Strategy draft", apply:"Use these settings", reset:"Start over", unmatched:"Not supported or unclear", desc:"Check these criteria before applying. That does not run a trade or a replay.", done:"Settings applied to the historical simulator.", missing:"Not set", strategy:"Strategy", stock:"Stock", size:"Trade size", split:"RSI / MACD split", clear:"I cannot apply the draft with an unsupported or conflicting instruction. Start over or edit the original prompt.", askSymbol:"Which archived stock: Microsoft or Citigroup?", askStrategy:"Choose RSI, MACD, both, or custom RSI.", askRisk:"What trade size: 10 percent, 25 percent, or 50 percent?", askSplit:"Choose the RSI and MACD split: 50/50, 70/30, or 30/70.", customExample:"Custom RSI example", customText:"Buy Citigroup when RSI(8) is below 40, sell when RSI is above 62, and use 25% per trade.", period:"RSI period", entry:"Entry below", exit:"Exit above", askPeriod:"What RSI period, from 2 to 30? Include the period in your text.", askEntry:"What RSI entry threshold? Include the entry threshold in your text.", askExit:"What RSI exit threshold? Include the exit threshold in your text.", invalid:"The RSI entry threshold must be below the exit threshold.", custom:"Custom RSI", complete:"Review the settings before applying.",      amend:"Edit original prompt"},
  he: {crossTitle:"חציות RSI מותאמות",crossExample:"דוגמה לחציות RSI",crossText:"מניה: סיטיגרופ; אסטרטגיה: RSI מותאם; תקופה: 8; כניסה בחצייה מתחת: 40.25; יציאה בחצייה מעל: 62.5; גודל עסקה: 25%",crossEntry:"כניסה בחצייה מתחת ל",crossExit:"יציאה בחצייה מעל",crossInvalid:"בחרו חצייה גם לכניסה וגם ליציאה, או סף קבוע בשתיהן. אי אפשר לשלב בין השיטות.",crossHint:"חצייה משווה בין שתי סגירות רצופות. הישארות מעבר לסף אינה אות נוסף.",macd:"MACD מותאם",macdExample:"דוגמה ל־MACD מותאם",macdText:"מניה: מיקרוסופט; אסטרטגיה: MACD מותאם; מהיר: 5; איטי: 12; אות: 4; גודל עסקה: 25%",fast:"תקופה מהירה",slow:"תקופה איטית",signal:"תקופת האות",addMacd:"הקלידו את התקופה המהירה, התקופה האיטית ותקופת האות.",invalidMacd:"השתמשו במספרים שלמים. התקופה המהירה צריכה להיות קצרה מהאיטית, תקופת האות לפחות 2, וסכום התקופות האיטית והאות עד 59 בארכיון הזה.",numberFormat:"פסיק בין ספרות עלול לשנות את המספר. השתמשו בנקודה עשרונית, כמו 40.25, והפרידו כללים בנקודה-פסיק.",title:"מרחב האלגוטרייד", label:"תארו את אסטרטגיית הסימולציה שלכם", example:"מניה: מיקרוסופט; אסטרטגיה: RSI; גודל עסקה: 25%", try:"שימוש בדוגמה", manual:"פתיחת הסימולטור",  paper:"סימולציה בלבד. אין נתוני שוק חיים ואין מסחר אמיתי.", limit:"נתמך כרגע: שתי מניות מהארכיון, כללי RSI או MACD קבועים וגודל עסקה. אפשר גם להתאים תקופה וספים ל־RSI ותקופות ל־MACD. פקודות עצירה אינן נתמכות.", submit:"בדיקת הכללים", review:"טיוטת אסטרטגיה", apply:"שימוש בהגדרות האלה", reset:"התחלה מחדש", unmatched:"הגדרות שלא נתמכות או לא ברורות", desc:"בדקו את הכללים לפני החלת ההגדרות. הפעולה אינה מפעילה עסקה או הרצה.", done:"ההגדרות הוחלו על הסימולטור ההיסטורי.", missing:"טרם נקבע", strategy:"אסטרטגיה", stock:"מניה", size:"גודל עסקה", split:"חלוקת RSI ו־MACD", clear:"אי אפשר להחיל טיוטה עם כלל לא נתמך או סותר. אפשר להתחיל מחדש או לערוך את הטקסט המקורי.", askSymbol:"איזו מניה מהארכיון, מיקרוסופט או סיטיגרופ?", askStrategy:"בחרו RSI, MACD, שניהם או RSI מותאם.", askRisk:"מה גודל העסקה, עשרה אחוזים, עשרים וחמישה אחוזים, או חמישים אחוזים?", askSplit:"בחרו את החלוקה בין RSI ל MACD, חצי חצי, שבעים מול שלושים, או שלושים מול שבעים.", customExample:"דוגמה ל־RSI מותאם", customText:"קנו את סיטיגרופ כשה־RSI(8) נמוך מ־40, ומכרו כשהוא גבוה מ־62, בגודל עסקה של 25%.", period:"תקופת RSI", entry:"כניסה מתחת ל", exit:"יציאה מעל", askPeriod:"מה תקופת ה־RSI, בין 2 ל־30? כתבו את התקופה בטקסט.", askEntry:"מה סף הכניסה ל־RSI? כתבו את סף הכניסה בטקסט.", askExit:"מה סף היציאה מ־RSI? כתבו את סף היציאה בטקסט.", invalid:"סף הכניסה ל־RSI צריך להיות נמוך מסף היציאה.", custom:"RSI מותאם", complete:"בדקו את ההגדרות לפני החלתן.",      amend:"עריכת הטקסט המקורי"},
} as const;

export function AlgoPromptBuilder({onApply,onManual,onDraftChange}: {onApply:(draft:PaperDraft)=>void;onManual:()=>void;onDraftChange?:()=>void}) {
  const {language} = useLanguage(); const l = copy[language];
  const [text,setText] = useState("");
  const [draft,setDraft] = useState<DraftState>(EMPTY_DRAFT);
  const [current,setCurrent] = useState(false);
  const [applied,setApplied] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const review = useRef<HTMLHeadingElement>(null);
  const moveToReview = useRef(false);
  useEffect(() => {
    if (!current || !moveToReview.current) return;
    moveToReview.current=false;
    review.current?.scrollIntoView?.({block:"nearest",behavior:"instant"});
    review.current?.focus({preventScroll:true});
  },[current,draft]);
  function guidance(d: DraftState) {
    if (d.ambiguousNumber) return l.numberFormat;
    if (d.unresolved.length) return l.clear;
    if (invalidRsiCrossing(d)) return l.crossInvalid;
    if (invalidThresholds(d)) return l.invalid;
    if (invalidMacdPeriods(d)) return l.invalidMacd;
    if (d.values.strategy === "custom_macd" && nextField(d)) return l.addMacd;
    const field = nextField(d);
    return field === "symbol" ? l.askSymbol : field === "strategy" ? l.askStrategy : field === "split" ? l.askSplit : field === "risk" ? l.askRisk : field === "period" ? l.askPeriod : field === "entry" ? l.askEntry : field === "exit" ? l.askExit : l.complete;
  }
  function update(value: string) {onDraftChange?.();setText(value);setCurrent(false);setApplied(false);}
  function submit(e: FormEvent) {e.preventDefault(); if(text.trim()){moveToReview.current=true;setDraft(buildPaperDraft(text));setCurrent(true);setApplied(false);}}
  const checked=current ? verifiedDraft(draft) : null;
  const name = draft.values.symbol === "MSFT" ? (language==="he" ? "מיקרוסופט" : "Microsoft") : draft.values.symbol ? (language==="he" ? "סיטיגרופ" : "Citigroup") : l.missing;
  const choice=draft.values.strategy === "custom_rsi" ? (hasRsiCrossing(draft) ? l.crossTitle : l.custom) : draft.values.strategy === "custom_macd" ? l.macd : draft.values.strategy === "mix" ? "RSI + MACD" : draft.values.strategy?.toUpperCase() ?? l.missing;
  const split=draft.values.split === "rsi_more" ? "70 / 30" : draft.values.split === "macd_more" ? "30 / 70" : draft.values.split ? "50 / 50" : l.missing;
  return <section className="algo-prompt" data-algo-prompt data-orbit-chat="idle" aria-labelledby="algo-title">
    <div className="orbit-welcome-mark">
      <span className="chat-dot orbit-central-dot algo-display-orb" data-algo-display-orb aria-hidden="true">
        <span className="orb-core orb-idle" aria-hidden="true"><i className="orb-blob b1"/><i className="orb-blob b2"/><i className="orb-blob b3"/></span>
      </span>
      <h1 className="sr-only" tabIndex={-1} id="algo-title">{l.title}</h1>
    </div>
    <form className="welcome-composer algo-composer" onSubmit={submit}>
      <button className="algo-icon algo-manual" onClick={onManual} title={l.manual} aria-label={l.manual} type="button"><ChartNoAxesCombined size={19} aria-hidden="true"/><span>{l.manual}</span></button>
      <textarea ref={input} rows={1} maxLength={600} value={text} aria-label={l.label} placeholder={l.label} onChange={e=>update(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit();}}}/>
      <button className="algo-icon algo-send" type="submit" disabled={!text.trim()} aria-label={l.submit} title={l.submit}><ArrowUp size={19} aria-hidden="true"/></button>
    </form>
    <div className="algo-prompt-tools"><button type="button" onClick={()=>{update(l.example);input.current?.focus();}}><MessageSquareText size={14} aria-hidden="true"/>{l.try}</button><button type="button" onClick={()=>{update(l.customText);input.current?.focus();}}>{l.customExample}</button><button type="button" onClick={()=>{update(l.macdText);input.current?.focus();}}>{l.macdExample}</button></div>
    <div className="algo-prompt-tools" data-rsi-cross-example><button type="button" onClick={()=>{update(l.crossText);input.current?.focus();}}>{l.crossExample}</button></div>

    <p className="algo-paper-note" data-algo-demo-note>{l.paper}</p>
    <p className="algo-paper-limit">{l.limit}</p>
    {current && <div className="algo-review" data-algo-review>
      <h2 ref={review} tabIndex={-1}>{l.review}</h2><p>{l.desc}</p>{hasRsiCrossing(draft) && <p>{l.crossHint}</p>}
      <dl>{[[l.stock,name],[l.strategy,choice],[l.size,draft.values.risk ? `${BOT_RISK_SIZES[draft.values.risk]}%` : l.missing],...(draft.values.strategy === "mix" ? [[l.split,split]] : []), ...(draft.values.strategy === "custom_rsi" ? [[l.period,draft.values.period ?? l.missing],[draft.values.entryCrossing ? l.crossEntry : l.entry,draft.values.entry ?? l.missing],[draft.values.exitCrossing ? l.crossExit : l.exit,draft.values.exit ?? l.missing]] : []),...(draft.values.strategy === "custom_macd" ? [[l.fast,draft.values.fast ?? l.missing],[l.slow,draft.values.slow ?? l.missing],[l.signal,draft.values.signal ?? l.missing]] : [])].map(([k,v])=><div key={k}><dt>{k}</dt><dd><bdi>{v}</bdi></dd></div>)}</dl>
      {draft.unresolved.length ? <div className="algo-unmatched" role="status"><strong>{l.unmatched}</strong>{draft.ambiguousNumber && <p data-algo-number-format>{l.numberFormat}</p>}<ul>{draft.unresolved.map(v=><li key={v} dir="auto">{v}</li>)}</ul></div> : !checked ? <p role="status">{guidance(draft)}</p> : null}
      <div className="algo-review-actions"><button type="button" data-algo-apply disabled={!checked} onClick={()=>{if(checked){setApplied(true);onApply(checked);}}}>{l.apply}</button>
      <button type="button" onClick={()=>input.current?.focus()}>{l.amend}</button><button type="button" onClick={()=>{setDraft(EMPTY_DRAFT);update("");input.current?.focus();}}>{l.reset}</button></div>
    </div>}
    {applied && <p role="status" className="sr-only">{l.done}</p>}

  </section>;
}
