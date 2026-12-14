import { useEffect, useState } from 'react';
import { useLanguage } from '@/context/languageContext';
import type { AssetResearch } from '@/lib/research/assetResearchEngine';
import type { PersonaFacts } from '@/lib/research/personaLens';
import { latestFiscalFigures } from '@/lib/research/stockPresentation';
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
  revenue: ['Revenue','הכנסות','Sales and other revenue reported before expenses.', 'הכנסות שדווחו לפני ניכוי הוצאות.'],
  netIncome: ['Net income','רווח נקי','Profit or loss after expenses and taxes.', 'רווח או הפסד אחרי הוצאות ומסים.'],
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

type FiscalRow = ReturnType<typeof latestFiscalFigures>[number];
export function StockFundamentals({ symbol, eligible }: { symbol: string; eligible: boolean }) {
  const { language, t } = useLanguage(); const he = language === 'he';
  const [rows,setRows] = useState<FiscalRow[] | null>(null);
  useEffect(()=>{
    if (!eligible) return;
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(), 9000);
    let active = true;
    void fetch(`/api/persona-facts?symbol=${encodeURIComponent(symbol)}`, {signal:controller.signal}).then(async response=>{
      if (!response.ok) return [];
      const result = await response.json() as {facts?:Partial<PersonaFacts>};
      return result.facts ? latestFiscalFigures(result.facts) : [];
    }).then(result=>{ if(active)setRows(result); }).catch(()=>{ if(active)setRows([]); }).finally(()=>clearTimeout(timer));
    return ()=>{ active=false; clearTimeout(timer); controller.abort(); };
  },[symbol,eligible]);
  return <section className="stock-section rounded-2xl border border-border bg-card p-4 sm:p-5" aria-labelledby="stock-fundamentals-title" data-testid="stock-fundamentals">
    <h3 id="stock-fundamentals-title" className="text-base font-bold">{t('research_fundamentals')}</h3>
    <p className="mt-1 text-xs text-muted-foreground">{he ? 'דוחות שנתיים ל־SEC, בדולרים. לכל נתון תאריך סוף תקופה משלו.' : 'SEC annual filings, in USD. Each figure has its own fiscal period end.'}</p>
    {eligible && rows === null ? <p className="mt-3 text-sm text-muted-foreground" role="status">{he ? 'טוען נתונים מהדוחות…' : 'Loading reported figures…'}</p>
      : !rows?.length ? <p className="mt-3 text-sm text-muted-foreground">{he ? 'לא הצלחנו לאמת דוח שנתי מתאים לנכס הזה. לא מוצגים אומדנים.' : 'No annual filing was verified for this asset. No estimates are shown.'}</p>
        : <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{rows.map(({key,end,value})=>{
          const help = financialHelp[key];
          const whole = Math.abs(value);
          const unit = whole >= 1e12 ? {divisor:1e12, label:'טריליון'} : whole >= 1e9 ? {divisor:1e9,label:'מיליארד'} : whole >= 1e6 ? {divisor:1e6,label:'מיליון'} : null;
          const currency = he ? key === 'epsDiluted' || !unit ? `${number(value)} דולר` : `${number(value/unit.divisor)} ${unit.label} דולר` : Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:key==='epsDiluted' ? 'standard' : 'compact',maximumFractionDigits:2}).format(value);
          return <div key={key} className="rounded-xl border border-border/70 bg-muted/25 p-3" data-testid={`stock-fiscal-${key}`}><dt className="text-xs font-bold">{help[he?1:0]}</dt><dd className="mt-1 text-base font-extrabold tabular-nums"><bdi>{currency}</bdi></dd><dd className="mt-1 text-xs leading-5 text-muted-foreground">{help[he?3:2]}</dd><dd className="mt-1 text-xs text-muted-foreground"><time dateTime={end}><bdi>{end}</bdi></time></dd></div>;
        })}</dl>}
  </section>;
}
