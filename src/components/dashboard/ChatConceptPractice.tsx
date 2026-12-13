import { useId, useState } from "react";
import { getConcept } from "@/lib/knowledge/concepts/registry";
import { nextPractice, practiceForConcept, practiceForQuestion } from "@/lib/copilot/conceptPractice";

export function ChatConceptPractice({ question }: { question: string }) {
  const first = practiceForQuestion(question);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const id = useId();
  if (!first) return null;
  const he = /[א-ת]/.test(question);
  const lang = he ? "he" : "en";
  const exercise = (currentId && practiceForConcept(currentId)) || first;
  const correct = checked && selected === exercise.correct;
  const next = correct ? nextPractice(exercise.id, done) : null;
  const nextName = next ? getConcept(next) : undefined;
  return <section dir={he ? "rtl" : "ltr"} className="mt-3 rounded-xl border border-primary/25 bg-primary/5 p-3 text-sm" data-testid="concept-practice">
    <button type="button" aria-expanded={open} aria-controls={id} className="min-h-10 font-semibold text-primary" onClick={() => setOpen(!open)}>{he ? "תרגול קצר" : "Try a quick exercise"}</button>
    {open && <div id={id}><fieldset className="space-y-2"><legend className="mb-2 font-medium leading-relaxed">{exercise.prompt[lang]}</legend>
      {exercise.options.map((option, i) => <label key={i} className="flex min-h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 py-2"><input type="radio" name={`${id}-${exercise.id}`} checked={selected === i} onChange={() => { setSelected(i); setChecked(false); }} /><span>{option[lang]}</span></label>)}
    </fieldset><button type="button" disabled={selected === null} className="mt-2 min-h-10 rounded-lg bg-primary px-3 text-primary-foreground disabled:opacity-50" onClick={() => setChecked(true)}>{he ? "בדיקת תשובה" : "Check answer"}</button>
    {checked && <p role="status" className="mt-3 rounded-lg bg-card p-3"><strong>{correct ? (he ? "נכון." : "Correct.") : (he ? "לא בדיוק." : "Not quite.")}</strong> {exercise.explanation[lang]}</p>}
    {next && nextName && <button type="button" className="mt-2 min-h-10 font-semibold text-primary" onClick={() => { setDone([...done, exercise.id]); setCurrentId(next); setSelected(null); setChecked(false); }}>{he ? `תרגיל נוסף: ${nextName.he}` : `Next exercise: ${nextName.en}`}</button>}
    <p className="mt-2 text-xs text-muted-foreground">{he ? "תרגיל לדוגמה. לא נשמר ציון." : "Practice example. No score is saved."}</p></div>}
  </section>;
}
