import { useId, useState } from "react";
import { practiceForQuestion } from "@/lib/copilot/conceptPractice";

export function ChatConceptPractice({ question }: { question: string }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const id = useId();
  const exercise = practiceForQuestion(question);
  if (!exercise) return null;
  const he = /[א-ת]/.test(question);
  const lang = he ? "he" : "en";
  return <section dir={he ? "rtl" : "ltr"} className="mt-3 rounded-xl border border-primary/25 bg-primary/5 p-3 text-sm" data-testid="concept-practice">
    <button type="button" aria-expanded={open} aria-controls={id} className="min-h-10 font-semibold text-primary" onClick={() => setOpen(!open)}>{he ? "תרגול קצר" : "Try a quick exercise"}</button>
    {open && <div id={id}><fieldset className="space-y-2"><legend className="mb-2 font-medium leading-relaxed">{exercise.prompt[lang]}</legend>
      {exercise.options.map((option, i) => <label key={i} className="flex min-h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 py-2"><input type="radio" name={id} checked={selected === i} onChange={() => { setSelected(i); setChecked(false); }} /><span>{option[lang]}</span></label>)}
    </fieldset><button type="button" disabled={selected === null} className="mt-2 min-h-10 rounded-lg bg-primary px-3 text-primary-foreground disabled:opacity-50" onClick={() => setChecked(true)}>{he ? "בדיקת תשובה" : "Check answer"}</button>
    {checked && <p role="status" className="mt-3 rounded-lg bg-card p-3"><strong>{selected === exercise.correct ? (he ? "נכון." : "Correct.") : (he ? "לא בדיוק." : "Not quite.")}</strong> {exercise.explanation[lang]}</p>}
    <p className="mt-2 text-xs text-muted-foreground">{he ? "תרגיל לדוגמה. לא נשמר ציון." : "Practice example. No score is saved."}</p></div>}
  </section>;
}
