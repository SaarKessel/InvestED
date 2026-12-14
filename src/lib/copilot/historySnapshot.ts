import type { HistoricalClose } from "./historicalClose";
import type { CompanyNewsResult, QuoteResult } from './companyDesk';
import type { DividendResult } from './dividendDesk';
import { headlineBrief } from './headlineBrief';
import { fmt, type MathDeskResult } from './mathDesk';
import { safeSlice } from './safeSlice';
import type { CalcDeskResult } from './calcDesk';
import type { FxResult } from './fxDesk';
import { formatWbValue, wbLabel, type WbResult } from './worldBankDesk';
import { formatCurrencyCapped } from '../format';

interface HistoryAnswer {
  role: 'user' | 'copilot'; text: string; math?: MathDeskResult;
  calc?: CalcDeskResult | null; fx?: FxResult | null; wb?: WbResult | null;
  historicalclose?: HistoricalClose | null; quote?: QuoteResult | null; dividends?: DividendResult | null; companynews?: CompanyNewsResult | null;
}
const MAX = 7_600; // Headroom below the existing 8,000-character DB constraint.
const isolate = (value: string) => `\u2066${value}\u2069`;
const value = (amount: number, currency: string) => isolate(`${currency} ${fmt(amount)}`);
// Remove controls from provider display fields before they enter the saved record.
// eslint-disable-next-line no-control-regex
const plain = (input: string, max: number) => safeSlice(input.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim(), max);
const safeSourceUrl = (s: string) => {
  try { const u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password && u.href.length <= 550 ? u.href : ''; }
  catch { return ''; }
};

/** A flat, dated record, not a live card. Preserve facts without changes to the history schema. */
export function historySnapshot(message: HistoryAnswer) {
  const {role, text, math, quote, historicalclose, dividends: d, companynews: news, calc, fx, wb} = message;
  if (role !== 'copilot') return { role, text };
  if (math?.ok && typeof math.value === 'number') return { role, text: `${text}\n${isolate(`${math.expression} = ${fmt(math.value)}`)}` };
  if (!historicalclose && !quote && !d && !news && !calc && !fx && !wb) return { role, text };
  const he = /[א-ת]/.test(text);
  const t = (en: string, hebrew: string) => he ? hebrew : en;
  const chunks: string[] = [safeSlice(text, 900), t('Saved snapshot, not refreshed.', 'תמונת מצב שמורה, ללא רענון.')];
  if (calc) {
    const lang = he ? 'he' : 'en';
    const money = (amount: number) => isolate(formatCurrencyCapped(amount, calc.currency, lang));
    chunks.push(`${t('Starting amount', 'סכום התחלתי')}: ${money(calc.principal)} · ${t('Monthly deposit', 'הפקדה חודשית')}: ${money(calc.monthly)} · ${t('Years', 'שנים')}: ${isolate(fmt(calc.years))}`);
    chunks.push(`${t('Projected ending balance', 'יתרה סופית משוערת')}: ${money(calc.finalBalance)}`);
    chunks.push(`${t('Total contributed', 'סך ההפקדות')}: ${money(calc.contributed)} · ${t('Growth', 'צמיחה')}: ${money(calc.growth)} · ${t('After inflation', 'אחרי אינפלציה')}: ${money(calc.real)}`);
    chunks.push(`${t('Assumed annual return, not a forecast', 'תשואה שנתית שהונחה בחישוב, לא תחזית')}: ${isolate(`${fmt(calc.returnPct)}%`)}.`);
    if (calc.target !== null) chunks.push(`${t('Target', 'יעד')}: ${money(calc.target)} · ${calc.reachesTarget ? t('met in this projection', 'הושג בתרחיש הזה') : t('not met in this projection', 'לא הושג בתרחיש הזה')}.`);
    if (calc.warning) chunks.push(calc.warning[lang]);
  }
  if (fx) {
    if (fx.requestedDate) chunks.push(`${t('Requested date', 'תאריך מבוקש')}: ${isolate(fx.requestedDate)}.`);
    chunks.push(isolate(`${fmt(fx.amount)} ${fx.from} = ${fmt(Number(fx.result.toFixed(4)))} ${fx.to}`));
    chunks.push(isolate(`1 ${fx.from} = ${fmt(fx.rate)} ${fx.to}`));
    chunks.push(`${t('ECB reference rate via Frankfurter, not a live quote', 'שער ייחוס של הבנק המרכזי האירופי דרך Frankfurter, לא שער בזמן אמת')}: ${isolate(fx.date)}.`);
  }
  if (wb) {
    const lang = he ? 'he' : 'en';
    const show = (v: number | null) => v === null ? t('No data', 'אין נתון') : formatWbValue(wb.indicator, v);
    const left = wb.countryName[lang], right = wb.compareWith?.countryName[lang];
    chunks.push(`${left}${right ? ` / ${right}` : ''} · ${wbLabel(wb.indicator)[lang]}`);
    if (wb.comparison && right) for (const p of wb.comparison) chunks.push(`${isolate(p.year)}: ${left} ${isolate(show(p.left))} · ${right} ${isolate(show(p.right))}`);
    else for (const p of wb.window ?? wb.points.slice(-6)) chunks.push(isolate(`${plain(p.year, 16)}: ${show(p.value)}`));
    chunks.push(`${t('Source: World Bank, CC BY 4.0. Annual data, not a current estimate.', 'מקור: הבנק העולמי, CC BY 4.0. נתונים שנתיים, לא אומדן עדכני.')}${wb.lastUpdated ? ` ${t('Dataset updated', 'המאגר עודכן')}: ${isolate(plain(wb.lastUpdated, 32))}.` : ''}`);
  }
  if (historicalclose) chunks.push(`${isolate(historicalclose.symbol)} · ${t('Daily close', 'מחיר סגירה יומי')} ${isolate(historicalclose.date)}: ${value(historicalclose.close,historicalclose.currency)} · Yahoo Finance.`);
  if (quote) {
    const change = quote.changePercent === null ? '' : ` · ${isolate(`${fmt(quote.changePercent)}%`)}`;
    chunks.push(`${isolate(plain(quote.symbol, 24))} · ${plain(quote.name, 160)}: ${value(quote.price, quote.currency)}${change}`);
    const provider = quote.dataSource === 'yahoo_finance' ? 'Yahoo Finance' : 'Alpha Vantage';
    chunks.push(`${t('Provider time', 'זמן הנתון מהספק')}: ${isolate(quote.timestamp)} · ${provider}. ${t('Not a real-time trading quote.', 'לא שער מסחר בזמן אמת.')}`);
  }
  if (d) {
    chunks.push(`${isolate(plain(d.symbol, 24))} · ${plain(d.name, 160)} · ${t('Yahoo Finance, as of', 'Yahoo Finance, נכון ל-')} ${isolate(d.asOf)}`);
    if (!d.payments.length) chunks.push(t('No paid dividends found in the source data.', 'לא נמצאו דיבידנדים ששולמו בנתוני המקור.'));
    else {
      chunks.push(`${t('Paid in the last 12 months per share', 'שולם למניה ב-12 החודשים האחרונים')}: ${value(d.trailing12mPerShare, d.currency)} (${isolate(String(d.trailing12mCount))} ${t('payments', 'תשלומים')}).`);
      if (d.shares !== null && d.trailing12mCount > 0) chunks.push(`${t('Paid on', 'שולם על')} ${isolate(String(d.shares))} ${t('shares', 'מניות')}: ${value(d.trailing12mPerShare * d.shares, d.currency)}.`);
      if (d.trailingYieldPct !== null) chunks.push(`${t('Trailing yield', 'תשואת דיבידנד נגררת')}: ${isolate(`${fmt(d.trailingYieldPct)}%`)}${d.price !== null && d.priceAsOf ? ` (${value(d.price, d.currency)} · ${isolate(d.priceAsOf)})` : ''}.`);
      if (d.recent.length) chunks.push(`${t('Recent ex-dividend dates and amounts per share', 'תאריכי אקס-דיבידנד אחרונים וסכומים למניה')}:\n${d.recent.slice(0, 8).map(p => `${isolate(p.date)}: ${value(p.amount, d.currency)}`).join('\n')}`);
      if (d.estimate) {
        const e = d.estimate;
        chunks.push(`${t('Annual estimate per share, not a declared payout', 'הערכה שנתית למניה, לא סכום שהוכרז')}: ${value(e.annualPerShare, d.currency)}.`);
        if (d.shares !== null) chunks.push(`${t('Estimated annual amount on', 'סכום שנתי משוער על')} ${isolate(String(d.shares))} ${t('shares', 'מניות')}: ${value(e.annualPerShare * d.shares, d.currency)}.`);
        if (e.nextDateApprox) chunks.push(`${t('Approximate next ex-dividend date', 'תאריך אקס-דיבידנד משוער')}: ${isolate(e.nextDateApprox)}.`);
      } else chunks.push(d.stopped ? t('No estimate: recent payment history may no longer apply.', 'אין הערכה: ייתכן שהחלוקה הופסקה.') : t('Not enough history to estimate.', 'אין מספיק היסטוריה להערכה.'));
    }
  }
  if (news) {
    const brief = headlineBrief(news.items, he ? 'he' : 'en');
    chunks.push(`${isolate(plain(news.symbol, 24))} · ${t('Fetched', 'נשלף')} ${isolate(news.fetchedAt)} · ${t('Headlines only; article bodies were not read.', 'כותרות בלבד; הכתבות המלאות לא נקראו.')}`);
    const count = isolate(String(brief.items.length)), publishers = isolate(String(brief.sources));
    chunks.push(he
      ? `${brief.items.length === 1 ? 'כותרת אחת' : `${count} כותרות שונות`} ${brief.sources === 1 ? 'ממקור אחד' : `מ־${publishers} מקורות`}.`
      : `${count} distinct headline${brief.items.length === 1 ? '' : 's'} from ${publishers} publisher${brief.sources === 1 ? '' : 's'}.`);
    if (brief.themes.length) chunks.push(brief.themes.map(theme => `${theme.label}: ${isolate(String(theme.count))}`).join(' · '));
    for (const item of brief.items) {
      const url = safeSourceUrl(item.url);
      const line = `${plain(item.title, 260)}\n${plain(item.source, 120)} · ${isolate(item.publishedAt)}${url ? `\n${url}` : ''}`;
      if (chunks.join('\n').length + line.length + 140 > MAX) { chunks.push(t('Some headlines did not fit in saved history.', 'חלק מהכותרות לא נכנסו להיסטוריה השמורה.')); break; }
      chunks.push(line);
    }
  }
  return { role, text: safeSlice(chunks.join('\n'), MAX) };
}
