import { useEffect, useState } from 'react';
import { useLanguage } from '@/context/languageContext';
import type { AssetResearch } from '@/lib/research/assetResearchEngine';
import { profileEvidence, splitProfilePresentation, type FilingFact, type ProfileEvidence } from '@/lib/research/annualFilingEvidence';
import { indicatorLabel } from '@/lib/research/researchLabels';

const indicatorHelp: Record<keyof AssetResearch['indicators'], [string,string]> = {
  volatilityPct: ['How much daily returns varied across the loaded price history.', 'כמה השתנו התשואות היומיות לאורך כל ההיסטוריה שנטענה.'],
  rsi14: ['Compares gains and losses over 14 sessions on a 0–100 scale.', 'משווה עליות וירידות ב־14 ימי מסחר בסולם של 0 עד 100.'],
  sma20: ['The average of the last 20 closes.', 'ממוצע 20 מחירי הסגירה האחרונים.'],
  sma50: ['The average of the last 50 closes.', 'ממוצע 50 מחירי הסגירה האחרונים.'],
  ema20: ['A 20-session average that gives recent closes more weight.', 'ממוצע של 20 ימי מסחר שנותן יותר משקל לסגירות האחרונות.'],
  macd: ['The difference between a short and a long exponential average.', 'ההפרש בין ממוצע מעריכי קצר לממוצע מעריכי ארוך.'],
};
const financialHelp = {
  revenue: ['Reported revenue or sales','הכנסות או מכירות מדווחות','This filing item can be narrower than total revenue.', 'סעיף זה בדוח עשוי להיות מצומצם מסך ההכנסות.'],
  netIncome: ['Net income attributable to parent','רווח נקי המיוחס לחברה האם','Profit or loss after expenses and taxes attributable to the parent company.', 'רווח או הפסד אחרי הוצאות ומסים המיוחס לחברה האם.'],
  epsDiluted: ['Diluted earnings per share','רווח מדולל למניה','Earnings per share allowing for potential new shares.', 'רווח למניה שמביא בחשבון מניות שעשויות להתווסף.'],
  equity: ['Shareholders’ equity','הון בעלי המניות','The book value attributed to shareholders.', 'השווי החשבונאי המיוחס לבעלי המניות.'],
  liabilities: ['Total liabilities','סך התחייבויות','What the company owes, including obligations besides debt.', 'מה שהחברה חייבת, כולל התחייבויות שאינן חוב פיננסי.'],
  longTermDebt: ['Long-term debt','חוב לטווח ארוך','Long-term borrowing reported by the company.', 'הלוואות וחובות לטווח ארוך כפי שדווחו.'],
} as const;
const number = (n: number) => n.toLocaleString('en-US',{maximumFractionDigits:2});

export function StockIndicators({ research }: { research: AssetResearch }) {
  const { language, t } = useLanguage(); const he = language === 'he';
  const entries = Object.entries(research.indicators) as [keyof typeof research.indicators, AssetResearch['indicators'][keyof typeof research.indicators]][];
  return <section className="stock-section rounded-2xl border border-border bg-card p-4 sm:p-5" aria-labelledby="stock-indicators-title">
    <h3 id="stock-indicators-title" className="text-base font-bold">{t('research_indicators')}</h3>
    <p className="mt-1 text-xs text-muted-foreground">{he ? 'מחושבים ממחירי הסגירה, לא תחזית.' : 'Calculated from closing prices, not forecasts.'}</p>
    <dl className="mt-3 divide-y divide-border/70" data-testid="stock-indicators">
      {entries.map(([key, item])=>{
        const value = research.provenance.isMock || research.history.length < 2 || item.status !== 'available' ? null : typeof item.value === 'object' ? item.value?.macd ?? null : item.value;
        return <div key={key} className="grid grid-cols-[1fr_auto] items-start gap-x-3 gap-y-1 py-2.5"><div><dt className="text-xs font-bold">{indicatorLabel(key, language)}</dt><dd className="mt-1 text-xs leading-5 text-muted-foreground">{indicatorHelp[key][he ? 1 : 0]}</dd></div><dd className="text-sm font-bold tabular-nums"><bdi>{value === null || !Number.isFinite(value) ? (he ? 'לא זמין' : 'Unavailable') : `${number(value)}${key === 'volatilityPct' ? '%' : ''}`}</bdi></dd></div>;
      })}
    </dl>
  </section>;
}

const empty: ProfileEvidence = { rows: [], netMargin: null };

export function StockFundamentals({ symbol, eligible }: { symbol: string; eligible: boolean }) {
  const { language } = useLanguage(); const he = language === 'he';
  const [profile, setProfile] = useState<ProfileEvidence | null>(null);
  useEffect(() => {
    if (!eligible) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    let active = true;
    void fetch(`/api/persona-facts?symbol=${encodeURIComponent(symbol)}`, { signal: controller.signal }).then(async response => {
      if (!response.ok) return empty;
      const responseData = await response.json() as { facts?: { cik?: string }; annualEvidence?: FilingFact[] };
      return profileEvidence(responseData.annualEvidence, responseData.facts?.cik);
    }).then(result => { if (active) setProfile(result); }).catch(() => { if (active) setProfile(empty); }).finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [symbol, eligible]);
  const label = (en: string, hebrew: string) => he ? hebrew : en;
  const margin = profile?.netMargin;
  const { highlights, more, uncheckedRevenue } = splitProfilePresentation(profile ?? empty);
  const badge = "text-xs font-bold text-primary";
  const pane = "min-w-0 rounded-xl border border-border/70 bg-muted/25 p-3 sm:p-4";
  const factCard = ({ key, end, value, tag, filed, url, accession }: FilingFact, unclassified = false) => {
      const help = key === 'revenue' && margin?.revenue.accession === accession && margin.revenue.tag === tag
        ? margin.basis === 'totalRevenue'
          ? ["Total revenue", "סך ההכנסות", "Total revenue as labeled in the consolidated income statement.", "סך ההכנסות כפי שמופיע בדוח רווח והפסד המאוחד."]
          : ["Net sales", "מכירות נטו", "Net sales as labeled in the consolidated income statement.", "מכירות נטו כפי שמופיעות בדוח רווח והפסד המאוחד."]
        : unclassified && tag === "RevenueFromContractWithCustomerExcludingAssessedTax"
          ? ["Revenue from customer contracts (filing tag)", "הכנסות מחוזים עם לקוחות (תג בדוח)", "This is a tagged filing line. It has not been verified as total company revenue.", "זהו סעיף מתויג בדוח. הוא לא אומת כסך הכנסות החברה."]
          : unclassified ? ["Revenue-tagged filing line", "סעיף הכנסות מתויג בדוח", "This line may have a different basis from total company revenue.", "הגדרת הסעיף עשויה להיות שונה מסך הכנסות החברה."]
          : financialHelp[key];
      const abs = Math.abs(value);
      const unit = abs >= 1e12 ? { divisor: 1e12, label: 'טריליון' } : abs >= 1e9 ? { divisor: 1e9, label: 'מיליארד' } : abs >= 1e6 ? { divisor: 1e6, label: 'מיליון' } : null;
      const currency = he ? key === 'epsDiluted' || !unit ? `${number(value)} דולר` : `${number(value / unit.divisor)} ${unit.label} דולר` : Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: key === 'epsDiluted' ? 'standard' : 'compact', maximumFractionDigits: 2 }).format(value);
      return <div key={key} className="rounded-lg border border-border/60 bg-card p-3" data-testid={`stock-fiscal-${key}`}>
        <dt className="text-xs font-bold">{help[he ? 1 : 0]}</dt><dd className="mt-1 text-base font-extrabold tabular-nums"><bdi>{currency}</bdi></dd>
        <dd className="mt-1 text-xs leading-5 text-muted-foreground">{help[he ? 3 : 2]}</dd>
        <dd className="mt-1 text-xs text-muted-foreground">{label("Period end", "סוף תקופה")}: <time dateTime={end}><bdi dir="ltr">{end}</bdi></time></dd>
        <dd className="mt-1 text-xs"><a href={url} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2"><bdi dir="ltr">10-K</bdi> · {label("Filed", "הוגש")} <time dateTime={filed}><bdi dir="ltr">{filed}</bdi></time></a></dd>
        <dd className="mt-1 text-xs text-muted-foreground"><details><summary className="cursor-pointer leading-6">{label("Filing tag", "תג בדוח")}</summary><bdi dir="ltr" className="break-all">{tag}</bdi></details></dd>
      </div>;
  };
  return <section className="stock-section rounded-2xl border border-border bg-card p-4 sm:p-5" aria-labelledby="stock-fundamentals-title" data-testid="stock-fundamentals">
    <h3 id="stock-fundamentals-title" className="text-base font-bold">{label("Company research profile", "פרופיל מחקר לחברה")}</h3>
    <p className="mt-1 text-sm text-muted-foreground">{label("Recent annual SEC filing figures where verified. This is not a company rating.", "נתונים מאומתים מדוחות שנתיים אחרונים ל־SEC. זה אינו דירוג החברה.")}</p>
    <div className="mt-4 space-y-3">
      <div className={pane} data-evidence-kind="reported">
        <h4 className={badge}>{label("Reported facts", "עובדות מדווחות")}</h4>
        {eligible && profile === null ? <p className="mt-2 text-sm text-muted-foreground" role="status">{label("Loading reported figures…", "טוען נתונים מהדוחות…")}</p>
          : !profile?.rows.length ? <p className="mt-2 text-sm text-muted-foreground">{label("No annual filing figure was verified for this asset. No estimates are shown.", "לא הצלחנו לאמת נתון מדוח שנתי לנכס הזה. לא מוצגים אומדנים.")}</p>
            : <>
              {highlights.length > 0 && <dl className="mt-3 grid gap-3 min-[480px]:grid-cols-2" data-profile-highlights>{highlights.map(row => factCard(row))}</dl>}
              {more.length > 0 && <details className="mt-2" data-testid="stock-profile-more"><summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-primary">{label("More reported figures", "נתונים מדווחים נוספים")}</summary>
                <dl className="mt-1 grid gap-3 min-[480px]:grid-cols-2 xl:grid-cols-3">{more.map(row => factCard(row))}</dl>
              </details>}
              {uncheckedRevenue && <details className="mt-2 rounded-lg border border-border/60 p-2" data-profile-unchecked-revenue>
                <summary className="min-h-10 cursor-pointer py-2 text-sm font-semibold text-primary">{label("Filing revenue detail (scope not verified)", "פרטי הכנסות מהדוח (ההגדרה לא אומתה)")}</summary>
                <p className="mb-2 text-xs leading-5 text-muted-foreground">{label("Not used to calculate a margin or compare companies in this profile.", "לא משמש כאן לחישוב שולי רווח או להשוואה בין חברות.")}</p>
                <dl>{factCard(uncheckedRevenue, true)}</dl>
              </details>}
            </>}
        <p className="mt-2 text-xs text-muted-foreground">{label("Each figure has its own period. Older income is omitted when a newer annual period is found. Other figures more than 400 days older are omitted.", "לכל נתון תקופה משלו. רווח מתקופה קודמת לא מוצג כשנמצאה תקופה שנתית חדשה יותר. שאר הנתונים לא מוצגים אם הם ישנים ביותר מ־400 יום.")}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={pane} data-evidence-kind="calculated">
          <h4 className={badge}>{label("Calculated figure", "נתון מחושב")}</h4>
          <p className="mt-2 text-sm font-bold">{label("Net margin", "שולי רווח נקי")} {margin && <bdi dir="ltr" className="tabular-nums">{margin.pct.toFixed(1)}%</bdi>}</p>
          {margin && <p className="mt-1 text-xs leading-5 text-muted-foreground">{margin.basis === 'netSales' ? label("Net income attributable to parent ÷ net sales × 100, in the same annual filing.", "רווח נקי המיוחס לחברה האם ÷ מכירות נטו × 100, באותו דוח שנתי.") : label("Net income attributable to parent ÷ total revenue × 100, in the same annual filing.", "רווח נקי המיוחס לחברה האם ÷ סך ההכנסות × 100, באותו דוח שנתי.")}</p>}
          {margin ? <div className="mt-1 text-xs text-muted-foreground">
            <p dir="ltr" className={he ? "text-right" : "text-left"}><span className="inline-block whitespace-nowrap">{number(margin.income.value)} ÷</span>{" "}<span className="inline-block whitespace-nowrap">{number(margin.revenue.value)} × 100</span></p>
            <p className="mt-1"><time dateTime={margin.income.end} className="whitespace-nowrap"><bdi dir="ltr">{margin.income.end}</bdi></time>{" · "}<a className="whitespace-nowrap text-primary underline" href={margin.source} target="_blank" rel="noreferrer">{label("Income statement", "דוח רווח והפסד")}</a></p>
          </div>
            : <p className="mt-1 text-xs text-muted-foreground">{profile === null && eligible ? label("Waiting for filing figures.", "בהמתנה לנתוני הדוח.") : label("Not available: both inputs could not be confirmed against the same income statement.", "לא זמין: לא ניתן היה לאמת את שני הנתונים מול אותו דוח רווח והפסד.")}</p>}
        </div>
        <div className={pane} data-evidence-kind="interpretation">
          <h4 className={badge}>{label("Interpretation and limits", "פרשנות ומגבלות")}</h4>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">{margin ? (margin.pct > 0 ? label("Net income attributable to the parent was positive for this period.", "הרווח הנקי המיוחס לחברה האם היה חיובי בתקופה הזו.") : margin.pct < 0 ? label("Net income attributable to the parent was negative for this period.", "הרווח הנקי המיוחס לחברה האם היה שלילי בתקופה הזו.") : label("The margin rounds to zero for this period.", "שולי הרווח מתעגלים לאפס בתקופה הזו.")) : label("There is not enough matched filing evidence here to interpret the margin.", "אין כאן די נתונים תואמים מהדוחות כדי לפרש את שולי הרווח.")}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{label("One period does not establish a trend, predict returns, or determine company quality.", "תקופה אחת אינה מלמדת על מגמה, מנבאת תשואה או קובעת את איכות החברה.")}</p>
        </div>
      </div>
    </div>
  </section>;
}
