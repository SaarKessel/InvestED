import { describe, expect, it, vi } from 'vitest';
import { loadFx, parseFxRequest } from './fxDesk';
import { loadWb, parseWbRequest } from './worldBankDesk';
import { planQuestion } from './planner';
import { historySnapshot } from './historySnapshot';
const now = new Date('2026-12-14T10:00:00Z');
const de = { country: 'DEU', countryName: { en: 'Germany', he: 'גרמניה' } };
const jp = { country: 'JPN', countryName: { en: 'Japan', he: 'יפן' } };
const row = (countryiso3code: string, date: string, value: number | null, id = 'FP.CPI.TOTL.ZG') => ({ countryiso3code, date, value, indicator: { id } });
const mock = (value: unknown) => vi.fn(async () => Response.json(value));

describe('new historical currencies and economic data', () => {
  it.each(['Convert 100 USD to EUR on 2024-03-03', 'כמה זה 100 דולר באירו בתאריך 2024-03-03?', 'כמה זה 100 דולר באירו ב-2024-03-03?'])('reads exact historical FX date: %s', q => {
    expect(parseFxRequest(q, now)).toEqual({ amount: 100, from: 'USD', to: 'EUR', requestedDate: '2024-03-03' });
    expect(planQuestion(q).route).toBe('fx');
  });
  it.each(['Convert 100 USD to EUR on 2024-02-30', 'Convert 100 USD to EUR on 03/04/2024', 'Convert 100 USD to EUR on 2024-03-03 or 2024-03-04', 'Convert 100 USD to EUR on 2099-02-01','Convert 100 USD to EUR in 2024'])('does not infer a date from %s', q => expect(parseFxRequest(q, now)).toBeNull());
  const request = { amount: 100, from: 'USD', to: 'EUR', requestedDate: '2024-03-03' };
  it('queries the day, retains a nearby previous working day, and records both dates in saved answers', async () => {
    const fetcher = mock({base:'USD', date:'2024-03-01', rates:{EUR:0.92481}});
    const fx = await loadFx(request, fetcher, now);
    expect(fetcher.mock.calls[0]).toEqual([expect.stringContaining('/v1/2024-03-03?'), expect.anything()]);
    expect(fx).toMatchObject({requestedDate:'2024-03-03', date:'2024-03-01'});
    expect(fx?.result).toBeCloseTo(92.481, 8);
    const snapshot = historySnapshot({role:'copilot',text:'Here is the conversion:',fx});
    expect(snapshot.text).toContain('2024-03-01'); expect(snapshot.text).toContain('2024-03-03');
  });
  it.each(['2024-03-04','2024-02-20'])('rejects a future or too-distant provider substitution %s', async date => {
    const f = mock({base:'USD', date, rates:{EUR:1}});
    expect(await loadFx(request, f, now)).toBeNull(); expect(f).toHaveBeenCalledTimes(1);
  });
  it.each(['Compare inflation in Germany and Japan', 'השוואת אינפלציה בגרמניה לעומת יפן'])('routes comparison %s', q => {
    expect(parseWbRequest(q, now)).toMatchObject({...de, compareWith:jp, indicator:'inflation'});
    expect(planQuestion(q).route).toBe('wb');
  });
  it.each([['Inflation in Germany in 2018', 2018, 2018], ['אינפלציה בגרמניה בשנת 2018',2018,2018], ['Compare inflation in Germany and Japan from 2018 to 2020',2018,2020], ['השוואת אינפלציה בגרמניה לעומת יפן בין 2018 ל-2020',2018,2020], ['Israel inflation 2020-2025',2020,2025]] as const)('routes the exact window %s', (q,start,end) => expect(parseWbRequest(q,now)?.years).toEqual({start,end}));
  it.each(['Compare inflation and unemployment in Germany', 'Compare inflation in Germany and France', 'Compare inflation in Germany and Japan and France', 'Inflation in Germany last month', 'Inflation in Germany 2025 to 2020', 'Inflation in Germany from 2000 to 2020', 'GDP per capita in Japan', 'Inflation in Germany in 2024 or 2020 or 2021'])('does not fake unsupported scope: %s', q => expect(parseWbRequest(q,now)).toBeNull());
  it('aligns a requested window, never fills or compares missing rows, and saves the entire window', async () => {
    const req = {...de, compareWith:jp, indicator:'inflation' as const, years:{start:2018,end:2020}};
    const f = mock([{},[row('DEU','2018',2),row('JPN','2018',3),row('DEU','2019',4),row('JPN','2020',5),row('JPN','2021',6),row('USA','2020',77),row('DEU','2020',88,'SL.UEM.TOTL.ZS')]]);
    const wb = await loadWb(req,f,now);
    expect(f.mock.calls[0]).toEqual([expect.stringMatching(/country=DEU%3BJPN.*start=2018&end=2020/),expect.anything()]);
    expect(wb?.comparison).toEqual([{year:'2018',left:2,right:3},{year:'2019',left:4,right:null},{year:'2020',left:null,right:5}]);
    const snapshot=historySnapshot({role:'copilot',text:'Country comparison',wb});
    expect(snapshot.text).toContain('Japan'); expect(snapshot.text).toContain('2020'); expect(snapshot.text).not.toContain('77');
  });
  it('will not replace an empty requested window with the latest available year', async()=> {
    const f=mock([{},[row('DEU','2025',3)]]);
    const wb=await loadWb({...de,indicator:'inflation',years:{start:2018,end:2018}},f,now);
    expect(wb).toBeNull(); expect(f).toHaveBeenCalledTimes(1);
  });
});
