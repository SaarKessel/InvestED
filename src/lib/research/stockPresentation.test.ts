import { expect, it } from 'vitest';
import { latestFiscalFigures, summarizeCloses, validCloses } from './stockPresentation';
import type { CandleDatum } from '@/types';
const c = (date:string,close:number):CandleDatum => ({date,close,price:close,open:close,high:close,low:close});
const now = new Date('2026-12-14T12:00:00Z');
it('uses first and last valid closes, not the high, low or quote', ()=> {
  const p=validCloses([c('2026-12-11',90),c('2026-12-10',130),c('2026-12-09',100)],now);
  expect(summarizeCloses(p)).toMatchObject({percent:-10,direction:'down',high:130,low:90});
  expect(summarizeCloses(p.slice(0,2))).toMatchObject({percent:30,direction:'up'});
  expect(summarizeCloses([c('2026-12-09',100),c('2026-12-10',100)])?.direction).toBe('flat');
});
it('skips future, conflicting, invalid and zero closes instead of creating a chart from them',()=> {
  const p=validCloses([c('2026-12-11',90),c('2026-12-11',91),c('2026-12-15',100),c('2026-02-30',500),c('2026-12-14',0),c('2026-12-09',99)],now);
  expect(p.map(x=>x.close)).toEqual([99]); expect(summarizeCloses(p)).toBeNull();
});
it('preserves independent filing dates and real zero, rejects fake or conflicting newest numbers',()=> {
  const f=(end:string,val:number)=>({end,val,fy:+end.slice(0,4)});
  expect(latestFiscalFigures({revenue:[f('2025-09-30',920), f('2026-09-26',1000), f('2099-09-26',1)], netIncome:[f('2026-09-26',1),f('2026-09-26',2)], longTermDebt:[f('2025-10-30',0)]},now)).toEqual([{key:'revenue',end:'2026-09-26',value:1000},{key:'longTermDebt',end:'2025-10-30',value:0}]);
});
