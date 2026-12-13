import type { ChatTool } from "./chatTools";

const aliases: Record<string, string> = {
  start: "onboarding beginner התחלה מתחילים",
  learn: "education course lesson study שיעורים קורס לימוד",
  research: "stocks stock ticker analysis asset equity מניה מניות נכס מחקר ניתוח",
  calculator: "compound interest savings חישוב ריבית דריבית רבית דריבית חיסכון מחשבון תיק השקעות portfolio builder inflation",
  gapsheet: "excel spreadsheet csv xlsx אקסל גיליון טבלה",
  simulation: "paper portfolio virtual practice מסחר תיק וירטואלי סימולטור",
  trivia: "quiz test questions חידון שאלות מבחן",
  strategy: "backtest strategy lab אסטרטגיה סימולציה מעבדה",
  markets: "market prices שוק שערים",
  loans: "loan mortgage debt הלוואה הלוואות משכנתא חוב",
  news: "headlines חדשות כותרות",
  career: "game jobs career קריירה תפקידים משחק",
};

function normalize(text: string): string {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function searchCommands<T extends Pick<ChatTool, "id">>(entries: readonly T[], query: string, label: (entry: T) => string): T[] {
  const needle = normalize(query);
  if (!needle) return [...entries];
  const tokens = needle.split(" ");
  return entries.map((entry, order) => {
    const id = normalize(entry.id);
    const name = normalize(label(entry));
    const keywords = `${id} ${name} ${normalize(aliases[entry.id] ?? "")}`;
    const score = tokens.every((token) => keywords.includes(token))
      ? id === needle || name === needle ? 4 : name.startsWith(needle) || id.startsWith(needle) ? 3 : name.includes(needle) ? 2 : 1
      : 0;
    return { entry, order, score };
  }).filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score || a.order - b.order).map(({ entry }) => entry);
}
