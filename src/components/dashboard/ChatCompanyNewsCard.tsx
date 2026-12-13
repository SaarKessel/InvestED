import { useLanguage } from "@/context/languageContext";
import { headlineBrief } from "@/lib/copilot/headlineBrief";
import type { CompanyNewsResult } from "@/lib/copilot/companyDesk";

/** Headline digest for one company. Explicitly headline-based: full articles were not read. */
export function ChatCompanyNewsCard({ data }: { data: CompanyNewsResult }) {
  const { language } = useLanguage();
  const he = language === "he";
  const brief = headlineBrief(data.items, he ? "he" : "en");
  const sourceCount = he ? (brief.sources === 1 ? "מקור אחד" : `${brief.sources} מקורות`) : `${brief.sources} publisher${brief.sources === 1 ? "" : "s"}`;
  const locale = he ? "he-IL" : "en-US";
  return (
    <div className="mt-3 rounded-lg border border-border/70 bg-background/70 p-3 text-xs" data-testid="company-news-card">
      <p className="font-semibold">
        {he ? `תקציר כותרות: ${data.symbol}` : `Headline digest: ${data.symbol}`}
        <span className="ms-1.5 font-normal text-muted-foreground">{he ? (brief.items.length === 1 ? "מבוסס על כותרת אחת בלבד" : `מבוסס על ${brief.items.length} כותרות בלבד`) : `based on ${brief.items.length} headline${brief.items.length === 1 ? "" : "s"} only`}</span>
      </p>
      <div className="mt-2 rounded-md border border-border/60 bg-muted/30 p-2.5" data-testid="company-headline-brief">
        <p className="font-semibold">{he ? "מה מופיע בכותרות" : "What the headlines cover"}</p>
        <p className="mt-1">{he ? (brief.items.length === 1 ? `כותרת אחת מ־${sourceCount}.` : `${brief.items.length} כותרות ללא כפילויות מ־${sourceCount}.`) : `${brief.items.length} distinct headline${brief.items.length === 1 ? "" : "s"} from ${sourceCount}.`}</p>
        {brief.themes.length ? <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
          {brief.themes.map((theme) => <li key={theme.event}>{theme.label}: <bdi>{theme.count}</bdi></li>)}
        </ul> : <p className="mt-1 text-muted-foreground">{he ? "אין מספיק מידע בכותרות כדי לזהות נושאים בביטחון." : "The headlines do not give enough information to identify themes confidently."}</p>}
        {brief.themes.length > 0 && brief.unclassified > 0 && <p className="mt-1 text-muted-foreground">{he ? (brief.unclassified === 1 ? "כותרת אחת נוספת לא סווגה." : `${brief.unclassified} כותרות נוספות לא סווגו.`) : `Unclassified headlines: ${brief.unclassified}.`}</p>}
        <p className="mt-1 text-muted-foreground">{he ? "הסיווג מבוסס על הכותרות; כמה כותרות עשויות לתאר אותו אירוע." : "Topics come from headline labels. Several headlines may describe the same event."}</p>
      </div>
      <ul className="mt-2 space-y-2">
        {brief.items.map((item) => (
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
