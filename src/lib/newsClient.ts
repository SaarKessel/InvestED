// ---------------------------------------------------------------------------
// InvestED — AI News client: fetches /api/news and types the payload.
// ---------------------------------------------------------------------------

export interface NewsKeyFact { label: string; value: string }
export interface NewsImplication { scope: "company" | "transaction" | "sector" | "macro"; text: string }

export interface NewsItem {
  id: string;
  title: string;
  url: string;
  source: string;
  publishedAt: string;
  summary?: string;
  symbols: string[];
  eventType: string;
  classificationSource: "deterministic_headline_rules";
  implicationsSource: "invested_educational_template" | "none";
  eventLabel: { he: string; en: string };
  keyFacts: { he: NewsKeyFact[]; en: NewsKeyFact[] };
  implications: { he: NewsImplication[]; en: NewsImplication[] };
}

export interface NewsResult {
  available: boolean;
  feedProvider?: "yahoo_finance_search";
  cacheTtlSeconds?: number;
  staleWhileRevalidateSeconds?: number;
  items: NewsItem[];
  fetchedAt: string;
}

export async function fetchNews(): Promise<NewsResult> {
  const response = await fetch("/api/news");
  if (!response.ok) throw new Error(`news responded ${response.status}`);
  const payload = (await response.json()) as Partial<NewsResult> | null;
  if (!payload || typeof payload.available !== "boolean" || !Array.isArray(payload.items) || typeof payload.fetchedAt !== "string" || !Number.isFinite(Date.parse(payload.fetchedAt))) {
    throw new Error("invalid news payload");
  }
  return payload as NewsResult;
}
