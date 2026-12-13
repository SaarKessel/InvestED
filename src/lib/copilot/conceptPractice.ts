import { findConceptsInText } from "@/lib/knowledge/concepts/registry";
import { isNegatedAsk } from "./negatedAsk";
type Bi = { en: string; he: string };
const b = (en: string, he: string): Bi => ({ en, he });
interface Practice { prompt: Bi; options: readonly Bi[]; correct: number; explanation: Bi }
const EXERCISES = {
  "compound-interest": {
    prompt: b("A fictional account starts with 100 units and grows 10% per year. No money is added. What is the balance after two years?", "חשבון דמיוני מתחיל עם 100 יחידות וצומח ב־10% בכל שנה. אין הפקדות נוספות. מה היתרה אחרי שנתיים?"),
    options: [b("110 units", "110 יחידות"), b("120 units", "120 יחידות"), b("121 units", "121 יחידות")], correct: 2,
    explanation: b("After the first year the balance is 110. The second year's 10% applies to 110, so it adds 11 and the balance becomes 121.", "אחרי השנה הראשונה היתרה היא 110. בשנה השנייה מחשבים 10% מתוך 110, ולכן נוספים 11 והיתרה מגיעה ל־121."),
  },
  inflation: {
    prompt: b("Prices rise by 10% while the cash in an envelope stays the same. What happens to its purchasing power?", "המחירים עולים ב־10%, אבל כמות הכסף במעטפה לא משתנה. מה קורה לכוח הקנייה שלו?"),
    options: [b("It buys less", "אפשר לקנות איתו פחות"), b("It buys the same", "אפשר לקנות איתו אותו דבר"), b("It buys more", "אפשר לקנות איתו יותר")], correct: 0,
    explanation: b("The amount of cash did not change, but the same goods cost more. A fixed amount therefore buys less.", "כמות הכסף לא השתנתה, אבל אותם מוצרים עולים יותר. לכן באותו סכום אפשר לקנות פחות."),
  },
  diversification: {
    prompt: b("Two fictional portfolios fall during a market downturn, even though one is diversified. Which statement is true?", "שני תיקים דמיוניים יורדים בזמן ירידת שוק, אף שאחד מהם מפוזר. איזה משפט נכון?"),
    options: [b("A diversified portfolio cannot lose", "תיק מפוזר לא יכול להפסיד"), b("Diversification can reduce exposure to one holding but cannot prevent losses", "פיזור יכול לצמצם תלות בנכס בודד, אבל לא למנוע הפסדים"), b("Diversification guarantees a higher return", "פיזור מבטיח תשואה גבוהה יותר")], correct: 1,
    explanation: b("Diversification spreads exposure. It does not remove market-wide risk or guarantee a return.", "פיזור מחלק את החשיפה בין נכסים. הוא לא מבטל סיכון כלל־שוקי ולא מבטיח תשואה."),
  },
} satisfies Record<string, Practice>;
export function practiceForQuestion(question: string) {
  if (!/^(?:(?:what (?:is|does)|explain|define)\s|(?:מה זה|מהי|מהו|הסבר|הסבירי|תסבירי)\s)/i.test(question.trim()) || isNegatedAsk(question)) return null;
  const concepts = findConceptsInText(question, 2);
  if (concepts.length !== 1 || !Object.prototype.hasOwnProperty.call(EXERCISES, concepts[0].id)) return null;
  const id = concepts[0].id as keyof typeof EXERCISES;
  return { id, ...EXERCISES[id] };
}
