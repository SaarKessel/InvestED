import type { CompanyNewsResult, QuoteResult } from './companyDesk';
import type { DividendResult } from './dividendDesk';
import { headlineBrief } from './headlineBrief';
import { fmt, type MathDeskResult } from './mathDesk';
import { safeSlice } from './safeSlice';

interface HistoryAnswer {
  role: 'user' | 'copilot'; text: string; math?: MathDeskResult;
  quote?: QuoteResult | null; dividends?: DividendResult | null; companynews?: CompanyNewsResult | null;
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
  const {role, text, math, quote, dividends: d, companynews: news} = message;
  if (role !== 'copilot') return { role, text };
  if (math?.ok && typeof math.value === 'number') return { role, text: `${text}\n${isolate(`${math.expression} = ${fmt(math.value)}`)}` };
  if (!quote && !d && !news) return { role, text };
  const he = /[א-ת]/.test(text);
  const t = (en: string, hebrew: string) => he ? hebrew : en;
  const chunks: string[] = [safeSlice(text, 900), t('Saved snapshot, not refreshed.', 'תמונת מצב שמורה, ללא רענון.')];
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
