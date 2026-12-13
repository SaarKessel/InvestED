import { expect, it } from 'vitest';
import { historySnapshot } from './historySnapshot';
import type { NewsItem } from '../newsClient';
import type { QuoteResult } from './companyDesk';
import { summarizeDividends } from './dividendDesk';

const stamp='2026-12-13T18:00:00Z';
const quote: QuoteResult = { symbol:'AAPL',name:'Apple',price:250.25,currency:'USD',changePercent:1.25,timestamp:stamp,freshness:'recent',dataSource:'yahoo_finance' };
function headline(title:string, url:string):NewsItem {
  return { id:title,title,url,source:'Fixture Publisher',publishedAt:stamp,symbols:['AAPL'],eventType:'unknown',classificationSource:'deterministic_headline_rules',implicationsSource:'none',eventLabel:{he:'כללי',en:'General'},keyFacts:{he:[],en:[]},implications:{he:[],en:[]} };
}
it('keeps the quote, source and original timestamp without asserting currentness', () => {
  const {text} = historySnapshot({role:'copilot',text:'Here is the quote:',quote});
  for(const s of ['AAPL','USD 250.25',stamp,'Yahoo Finance','not refreshed','Not a real-time trading quote'])expect(text).toContain(s);
});
it('keeps paid totals separate from the estimate in Hebrew', () => {
  const dividends=summarizeDividends({symbol:'AAPL',shares:100,focus:'expected'},{name:'Apple',currency:'USD',price:250,priceAsOf:'2026-12-12',dividends:['11-15','08-15','05-15','02-15'].map(x=>({date:`2026-${x}`,amount:0.25}))},new Date(stamp));
  const saved=historySnapshot({role:'copilot',text:'הנה הדיבידנדים:',dividends}).text;
  expect(saved).toContain('שולם על');expect(saved).toContain('סכום שנתי משוער');expect(saved).toContain('לא סכום שהוכרז');expect(saved).toContain('USD 100');
});
it('saves only visible headline facts, verified HTTPS links and original retrieval time', () => {
  const {text} = historySnapshot({role:'copilot',text:'Latest headlines',companynews:{symbol:'AAPL',fetchedAt:stamp,items:[headline('Headline A','https://example.invalid/a'),headline('Headline B','javascript:void(0)'),headline('Headline C','https://user:password@example.invalid/c')]}});
  expect(text).toContain('article bodies were not read');expect(text).toContain(stamp);expect(text).toContain('https://example.invalid/a');expect(text).not.toMatch(/javascript:|user:password/);
});
it('bounds long digests below the storage limit without partial source links', () => {
  const items=Array.from({length:12},(_,i)=>headline(`${i} ${'Some long title '.repeat(18)}`,`https://example.invalid/${'x'.repeat(480)}${i}`));
  const {text}=historySnapshot({role:'copilot',text:'Latest headlines',companynews:{symbol:'AAPL',fetchedAt:stamp,items}});
  expect(text.length).toBeLessThanOrEqual(7600);expect(text).toContain('Some headlines did not fit');
  expect(text.split('\n').filter(x=>x.startsWith('https')).every(x=>/x\d+$/.test(x))).toBe(true);
});
it('does not turn unanswered requests or older ordinary text into a snapshot', () => {
  expect(historySnapshot({role:'copilot',text:'Not available',quote:null})).toEqual({role:'copilot',text:'Not available'});
  expect(historySnapshot({role:'user',text:'AAPL?',quote})).toEqual({role:'user',text:'AAPL?'});
});
