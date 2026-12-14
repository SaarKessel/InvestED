import { findConceptsInText, relatedConcepts } from "@/lib/knowledge/concepts/registry";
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
  "rule-of-72": {
    prompt: b("A fictional balance grows 6% per year. Using the Rule of 72, about how many years does it take to double?", "יתרה דמיונית צומחת ב־6% בשנה. לפי כלל ה־72, בעוד כמה שנים בערך היא תכפיל את עצמה?"),
    options: [b("About 6 years", "בערך 6 שנים"), b("About 12 years", "בערך 12 שנים"), b("About 72 years", "בערך 72 שנים")], correct: 1,
    explanation: b("72 divided by 6 is 12. The rule is a quick estimate, not an exact calculation.", "מחלקים 72 ב־6 ומקבלים 12. זה כלל אצבע להערכה מהירה, לא חישוב מדויק."),
  },
  "dollar-cost-averaging": {
    prompt: b("A fictional saver invests 100 units of money each time. One unit of the investment costs 10 on the first purchase and 5 on the second. What is the average cost per unit purchased?", "חוסך דמיוני משקיע 100 יחידות כסף בכל פעם. מחיר יחידת השקעה הוא 10 בקנייה הראשונה ו־5 בשנייה. מה העלות הממוצעת ליחידה שנקנתה?"),
    options: [b("6.67", "6.67"), b("7.5", "7.5"), b("10", "10")], correct: 0,
    explanation: b("The first 100 buys 10 units, and the second buys 20. The saver spends 200 for 30 units, so the average is about 6.67 per unit. The same cash contribution buys more units when the price is lower. This does not guarantee a profit.", "ב־100 הראשונים נקנות 10 יחידות, וב־100 הבאים נקנות 20. החוסך משלם 200 על 30 יחידות, כלומר כ־6.67 ליחידה בממוצע. אותו סכום קונה יותר יחידות כשהמחיר נמוך יותר, אבל אין בכך הבטחה לרווח."),
  },
  "expense-ratio": {
    prompt: b("Two fictional funds hold the same assets. Fund A charges 0.2% per year and Fund B charges 2% per year. Over many years, what is the main effect?", "שני קרנות דמיוניות מחזיקות אותם נכסים. קרן א׳ גובה 0.2% בשנה וקרן ב׳ גובה 2% בשנה. מה ההשפעה העיקרית לאורך שנים?"),
    options: [b("No difference, fees do not matter", "אין הבדל, דמי ניהול לא משנים"), b("Fund B keeps less of its return because the higher fee is charged every year", "בקרן ב׳ נשאר פחות מהתשואה כי העמלה הגבוהה נגבית מחדש בכל שנה"), b("Fund B must perform better, so it is safer", "קרן ב׳ חייבת להשיג תשואה טובה יותר, לכן היא בטוחה יותר")], correct: 1,
    explanation: b("Fees are charged every year, so a higher expense ratio compounds against the saver. Same assets minus higher fees means less money left.", "דמי הניהול נגבים בכל שנה, ולכן עמלה גבוהה יותר פוגעת בחיסכון באופן מצטבר. אותם נכסים פחות עמלה גבוהה יותר משאירים פחות כסף."),
  },
} satisfies Record<string, Practice>;
export type PracticeId = keyof typeof EXERCISES;
export function practiceForConcept(id: string) {
  return Object.prototype.hasOwnProperty.call(EXERCISES, id) ? { id: id as PracticeId, ...EXERCISES[id as PracticeId] } : null;
}
/** Next exercise in the concept graph after a correct answer: a neighbour that also has one, skipping concepts already practiced. */
export function nextPractice(id: string, done: readonly string[] = []) {
  return relatedConcepts(id, 8).map((c) => c.id).find((next) => next !== id && !done.includes(next) && Object.prototype.hasOwnProperty.call(EXERCISES, next)) ?? null;
}
export function practiceForQuestion(question: string) {
  if (!/^(?:(?:what (?:is|does)|explain|define)\s|(?:מה זה|מהי|מהו|הסבר|הסבירי|תסבירי)\s)/i.test(question.trim()) || isNegatedAsk(question)) return null;
  const concepts = findConceptsInText(question, 2);
  if (concepts.length !== 1 || !Object.prototype.hasOwnProperty.call(EXERCISES, concepts[0].id)) return null;
  return practiceForConcept(concepts[0].id);
}
