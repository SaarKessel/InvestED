import { getSupabase } from "../account/supabaseClient";
import { FIXED_CHECK_QUESTIONS, relevantHits, tokenizeQuestion, type KnowledgeItem } from "./knowledge";

/** Best-effort: any failure returns an empty list so the chat never depends on this. */
async function loadRelevantKnowledge(question: string, tokens: string[]): Promise<KnowledgeItem[]> {
  try {
    if (!tokens.length) return [];
    const { data, error } = await getSupabase().rpc("search_knowledge", { tokens, lim: 5 });
    if (error || !Array.isArray(data)) return [];
    return relevantHits(question, data as KnowledgeItem[]);
  } catch { return []; }
}

/** Owner diagnostics ask the fixed, built-in check questions, not user chat. */
export function searchKnowledge(question: string): Promise<KnowledgeItem[]> {
  return FIXED_CHECK_QUESTIONS.includes(question) ? loadRelevantKnowledge(question, tokenizeQuestion(question)) : Promise.resolve([]);
}

const CHAT_CONCEPTS = [
  { matches: /\bbank of israel interest rate\b|ריבית בנק ישראל/u, tokens: ["interest", "israel", "ריבית", "ישראל"] },
  { matches: /\bmanagement fees?\b|דמי ניהול/u, tokens: ["management", "fees", "דמי", "ניהול"] },
  { matches: /\bpension fund yields?\b|תשוא(?:ת|ות) קרן פנסיה/u, tokens: ["pension", "yields", "פנסיה", "תשואות"] },
] as const;

/** Chat sends fixed topic words only. Relevance uses the original question locally. */
export function searchChatKnowledge(question: string): Promise<KnowledgeItem[]> {
  const clean = question.toLowerCase().normalize("NFKC");
  const matches = CHAT_CONCEPTS.filter(entry => entry.matches.test(clean));
  return matches.length === 1 ? loadRelevantKnowledge(question, [...matches[0].tokens]) : Promise.resolve([]);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function submitFeedback(rating: 1 | -1, knowledgeIds: string[], lang: string): Promise<boolean> {
  if ((rating !== 1 && rating !== -1) || (lang !== "he" && lang !== "en")) return false;
  try {
    const ids = [...new Set(knowledgeIds.filter(id => UUID.test(id)))].slice(0, 5);
    // The legacy schema requires a non-null value. Never use the question.
    const { error } = await getSupabase().from("answer_feedback").insert({ question: "", rating, knowledge_ids: ids, lang });
    return !error;
  } catch { return false; }
}

export async function isOwner(): Promise<boolean> {
  try { const { data } = await getSupabase().rpc("is_owner"); return data === true; } catch { return false; }
}

export interface KnowledgeStats { items: number; up: number; down: number; gaps: number }

export async function loadOwnerData() {
  const sb = getSupabase();
  const [items, gaps, fb] = await Promise.all([
    sb.from("knowledge_items").select("id,title,body,lang,source_label,source_url,published_at,kind,created_at").order("created_at", { ascending: false }).limit(200),
    sb.from("knowledge_gaps").select("id,question,lang,reason,created_at").order("created_at", { ascending: false }).limit(100),
    sb.from("answer_feedback").select("rating").limit(5000),
  ]);
  const ratings = (fb.data ?? []) as Array<{ rating: number }>;
  return {
    items: (items.data ?? []) as Array<KnowledgeItem & { kind: string; created_at: string }>,
    gaps: (gaps.data ?? []) as Array<{ id: string; question: string; lang: string; reason: string; created_at: string }>,
    stats: { items: items.data?.length ?? 0, up: ratings.filter((r) => r.rating === 1).length, down: ratings.filter((r) => r.rating === -1).length, gaps: gaps.data?.length ?? 0 } as KnowledgeStats,
  };
}

export async function addKnowledge(item: { title: string; body: string; lang: "he" | "en"; source_label: string; source_url: string | null; kind?: "curated" | "feed"; published_at?: string | null }): Promise<string | null> {
  const { error } = await getSupabase().from("knowledge_items").insert({ kind: "curated", ...item });
  return error ? error.message : null;
}
export async function deleteKnowledge(id: string): Promise<void> { await getSupabase().from("knowledge_items").delete().eq("id", id); }
export async function deleteGap(id: string): Promise<void> { await getSupabase().from("knowledge_gaps").delete().eq("id", id); }

export async function importFeeds(notes: Array<{ title: string; body: string; lang: "he" | "en"; source_label: string; source_url: string | null; published_at: string | null }>): Promise<number> {
  const sb = getSupabase();
  let n = 0;
  for (const note of notes) {
    await sb.from("knowledge_items").delete().eq("kind", "feed").eq("title", note.title);
    const { error } = await sb.from("knowledge_items").insert({ kind: "feed", ...note });
    if (!error) n += 1;
  }
  return n;
}
