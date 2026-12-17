export type Appearance = { name: string | null; color: "violet" | "blue" | "green"; layout: "compact" | "cards" };
export const defaults: Appearance = { name: null, color: "violet", layout: "cards" };
export const examples = {
  en: 'Name it "North Star". Use a blue, compact layout.',
  he: 'קרא לבוט "כוכב הצפון". עיצוב ירוק, תצוגה קומפקטית.',
};

export function interpretDesign(prompt: string): { appearance: Appearance; recognized: boolean; ignoredTrading: boolean } {
  const input = prompt.slice(0, 400).normalize("NFKC");
  const quotedName = /(?:\bname(?:\s+it)?|\bcall\s+it|שם הבוט|קרא(?:י)? (?:לבוט|לו))\s*[:=]?\s*["“״]([\p{L}\p{M}\p{N} ._'-]{1,32})["”״]/iu.exec(input);
  // The prompt is ordinary language; quotation marks only help disambiguate.
  const plainName = /(?:\bname it|\bcall it|קרא(?:י)? (?:לבוט|לו)|שם הבוט)\s*[:=]?\s*([\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} _'-]{0,31}?)(?=\s+(?:with|and|in|please|use|בצבע|עם|בעיצוב|ותן|ושהוא)(?=\s|[.!?,;]|$)|[.!?,;\n]|$)/iu.exec(input);
  const name = quotedName?.[1].trim() || plainName?.[1].trim() || null;
  const design = input.replace(quotedName?.[0] ?? plainName?.[0] ?? "", " ").replace(/["“״][^"”״]*["”״]/gu, " ");
  const clauses = design.split(/[.!?;\n]/u);
  const directive = /\b(?:buy|sell|trade|trading|risk|broker|threshold|universe|ticker|rebalance|leverage|rsi|macd|strategy|portfolio|algorithm)\b|(?:קנייה|מכירה|מסחר|סיכון|מינוף|הקצאה|ברוקר|אלגוריתם|אסטרטגיה)/iu;
  const ignoredTrading = clauses.some((clause) => directive.test(clause));
  const visual = clauses.filter((clause) => !directive.test(clause)).join(" ");
  const palette = /\b(?:blue|green|violet|purple)\b|(?:כחול|ירוק|סגול)/iu.exec(visual)?.[0].toLowerCase();
  const layoutToken = /\b(?:compact|cards)\b|(?:קומפקטי(?:ת)?|כרטיסים)/iu.exec(visual)?.[0];
  const color = palette && ["blue", "כחול"].includes(palette) ? "blue" : palette && ["green", "ירוק"].includes(palette) ? "green" : "violet";
  const layout = layoutToken && /^(?:compact|קומפקטי)/iu.test(layoutToken) ? "compact" : "cards";
  return { appearance: { name, color, layout }, recognized: Boolean(name || palette || layoutToken), ignoredTrading };
}
