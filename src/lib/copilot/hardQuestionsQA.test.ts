import { expect,it } from 'vitest';
import { runMathDesk } from './mathDesk';
import { parseWbRequest } from './worldBankDesk';
import { parseFxRequest } from './fxDesk';
import { planExplicitRequest } from './engineRelease';
import { planQuestion } from './planner';
const now=new Date('2026-12-15T00:00:00Z');
it.each(['Israel inflation forecast for 2025','What is the inflation target in Germany?','מה יעד האינפלציה בגרמניה?','What was Germany’s core inflation in 2024?','מה הייתה אינפלציית הליבה ביפן בשנת 2024?','Germany inflation 2100','Compare Germany and Japan inflation in 2024 and 2025'])('does not silently change economic measure or requested year: %s',q=>expect(parseWbRequest(q,now)).toBeNull());
it.each(['What is inflation in Germany in 2024?','מהי האינפלציה בגרמניה בשנת 2024?','Compare inflation in Germany and Japan from 2024 to 2025'])('protects supported annual cases: %s',q=>expect(parseWbRequest(q,now)).not.toBeNull());
it.each(['Convert 100 USD to EUR today on 2024-03-01','Convert 100 USD to EUR on 2024-02-30','How many EUR is 100 USD on 2024-03-01'])('does not confuse dates or which currency is the input: %s',q=>{const fx=parseFxRequest(q,now);if(q.startsWith('How'))expect(fx).toMatchObject({amount:100,from:'USD',to:'EUR',requestedDate:'2024-03-01'});else expect(fx).toBeNull();});
it.each(['sqrt(25, 16)','round(3.5, 2)','pmt(10000, 5, 2, 100)','cagr(100, 120, 2, 3)','max()','real(10, -100)'])('does not return a number for invalid function input: %s',q=>expect(runMathDesk(q)?.ok).toBe(false));
it.each([['sqrt(25)',5],['round(3.5)',4],['max(2,3,4)',4],['pmt(1200,0,1)',100],['חשב 2^-2',.25]] as const)('still calculates valid inputs: %s',(q,v)=>expect(runMathDesk(q)?.value).toBe(v));
it.each(['What was Apple stock price on 2024-03-01?', 'מה היה מחיר מניית אפל ב-2024-03-01?', 'Apple stock price last year', 'Apple stock price tomorrow'])('never passes latest data as a historical or future quote: %s',q=>expect(planQuestion(q).route).not.toBe('quote'));
it('still routes a present quote and dated FX as two different questions',()=>expect(planExplicitRequest('Apple stock price today; convert 100 USD to EUR on 2024-03-01')?.steps.map(s=>s.plan?.route)).toEqual(['quote','fx']));

it.each([
  ['How many shares would 50 dollars buy at Apple’s stock price yesterday?', true],
  ['What was MSFT trading at on 2025-04-17?', true],
  ['כמה עלתה מניית מיקרוסופט אתמול?', true],
  ['What are the latest headlines for Tesla in 2026?', false],
  ['What is the current stock price of Apple?', false],
] as const)('holdout: spot a distinct time-bound ask without blocking controls: %s', async (q, expected)=>{
  const { needsDatedCompanyPrice } = await import('./companyDesk');
  expect(needsDatedCompanyPrice(q,'AAPL')).toBe(expected);
});
it.each([
  ['What will the price be tomorrow?',true], ['ומה היה המחיר אתמול?',true], ['What is the price today?',false], ['What is the news tomorrow?',false],
] as const)('holdout: records scope in a follow-up: %s',async(q,v)=>{const {needsDatedCompanyPrice}=await import('./companyDesk');expect(needsDatedCompanyPrice(q,'AAPL')).toBe(v);});
it.each(['Calculate 24 / 3; what is the inflation target in Germany?', 'חשב 24 / 3; מה יעד האינפלציה בגרמניה?'])('holdout: safe calculation and scoped explanation in one reply: %s',q=>expect(planExplicitRequest(q)?.steps.map(s=>s.plan?.route ?? s.clarification)).toEqual(['math','wb-scope']));
it.each(['What did Apple cost yesterday?; calculate 2 + 2', 'מה היה מחיר מניית אפל אתמול?; חשב 2 + 2'])('holdout: mixed dated-price request keeps the valid calculation: %s',q=>expect(planExplicitRequest(q)?.steps.map(s=>s.plan?.route ?? s.clarification)).toEqual(['dated-price','math']));

// Attack cases for the filing-grounded earnings desk: routing, period traps, refusals.
it.each([
  'What was Apple revenue in fiscal 2026?',
  'מה היו ההכנסות של אפל בשנת הכספים 2026?',
  'What was NVIDIA operating margin in the latest reported quarter?',
  'מה התזרים התפעולי של אפל ברבעון השלישי של שנת הכספים 2026?',
])('routes reported-financials questions to the earnings desk: %s', q => expect(planQuestion(q).route).toBe('earnings'));
it.each([
  'What was Apple stock price on 2024-03-01?',
  'מה היה מחיר מניית אפל ב-2024-03-01?',
  'What are the latest headlines for Tesla in 2026?',
  'מה הדיבידנד של קוקה־קולה?',
])('never routes price, news or dividend questions to the earnings desk: %s', q => expect(planQuestion(q).route).not.toBe('earnings'));
it('never answers a future period or a forecast from filings', async () => {
  const { parseEarningsRequest, answerEarnings } = await import('./earningsDesk');
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const NFLX = JSON.parse(readFileSync(join(__dirname, '../benchmark/fixtures/NFLX.json'), 'utf8'));
  const a = answerEarnings(NFLX, parseEarningsRequest('What was Netflix revenue in Q4 2026?')!);
  expect(a.status).toBe('refused');
  expect(a.reason).toBe('not-yet-reported');
  expect((a as { value?: number }).value).toBeUndefined();
});
it('a margin question always carries its formula inputs, never a bare percent', async () => {
  const { parseEarningsRequest, answerEarnings } = await import('./earningsDesk');
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const MSFT = JSON.parse(readFileSync(join(__dirname, '../benchmark/fixtures/MSFT.json'), 'utf8'));
  const a = answerEarnings(MSFT, parseEarningsRequest('What was Microsoft operating margin in fiscal 2026?')!);
  expect(a.margin?.numerator.value).toBe(155237000000);
  expect(a.margin?.denominator.value).toBe(331839000000);
  expect(a.margin?.marginPct).toBeCloseTo(46.8, 1);
});
