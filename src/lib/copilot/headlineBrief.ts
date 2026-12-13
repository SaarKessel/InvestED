import type { NewsItem } from "../newsClient";
import { eventTypeLabel, type EventType } from "../newsIntelligence";

type BriefItem = Pick<NewsItem, "title" | "source" | "publishedAt" | "eventType">;
const KNOWN: readonly EventType[] = ["earnings", "guidance", "merger_acquisition", "regulatory", "macroeconomic", "analyst_action", "management_change", "corporate_announcement", "market_move"];
const normalize = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[^\p{Letter}\p{Number}]+/gu, " ").trim();

/** Counts the supplied headlines, never articles, distinct developments or independently verified facts. */
export function headlineBrief<T extends BriefItem>(items: readonly T[], language: "he" | "en") {
  const seen = new Set<string>();
  const visible: T[] = [];
  for (const item of [...items].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))) {
    const title = normalize(item.title);
    if (!title || seen.has(title)) continue;
    seen.add(title);
    visible.push(item);
  }
  const sources = new Set(visible.map((item) => normalize(item.source)).filter(Boolean)).size;
  const counts = new Map<EventType, number>();
  for (const item of visible) {
    const event = KNOWN.find((candidate) => candidate === item.eventType);
    if (event) counts.set(event, (counts.get(event) ?? 0) + 1);
  }
  const themes = [...counts].sort((a, b) => b[1] - a[1] || KNOWN.indexOf(a[0]) - KNOWN.indexOf(b[0]))
    .map(([event, count]) => ({ event, count, label: eventTypeLabel(event, language) }));
  return { items: visible, sources, themes, unclassified: visible.length - themes.reduce((sum, t) => sum + t.count, 0) };
}
