import { useLanguage } from "@/context/languageContext";
import type { CompanyNewsResult } from "@/lib/copilot/companyDesk";

/** Headline digest for one company. Explicitly headline-based: full articles were not read. */
export function ChatCompanyNewsCard({ data }: { data: CompanyNewsResult }) {
  const { language } = useLanguage();
  const he = language === "he";
  const locale = he ? "he-IL" : "en-US";
  return (
    <div className="mt-3 rounded-lg border border-border/70 bg-background/70 p-3 text-xs" data-testid="company-news-card">
      <p className="font-semibold">
        {he ? `תקציר כותרות: ${data.symbol}` : `Headline digest: ${data.symbol}`}
        <span className="ms-1.5 font-normal text-muted-foreground">{he ? `מבוסס על ${data.items.length} כותרות בלבד` : `based on ${data.items.length} headline${data.items.length === 1 ? "" : "s"} only`}</span>
      </p>
      <ul className="mt-2 space-y-2">
        {data.items.map((item) => (
          <li key={item.id}>
            <a href={item.url} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">{item.title}</a>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {item.eventLabel[he ? "he" : "en"]} · {item.source} · {new Date(item.publishedAt).toLocaleString(locale, { timeZone: "Asia/Jerusalem", dateStyle: "short", timeStyle: "short" })}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-2 rounded border border-amber-500/40 p-2 text-[11px] text-muted-foreground">
        {he ? "גבול כיסוי: נקראו כותרות, תאריכים ומקורות בלבד, לא המאמרים המלאים, ולכן זה אינו סיכום מאומת של תוכנם. ייתכן שחסרות חדשות שהמקור לא החזיר." : "Coverage limit: only headlines, dates and sources were read, not the full articles, so this is not a verified summary of their contents. Items the source did not return are missing."}
      </p>
    </div>
  );
}
