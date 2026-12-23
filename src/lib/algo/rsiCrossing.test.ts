import { describe, expect, it } from 'vitest';
import { buildPaperDraft, invalidRsiCrossing, verifiedDraft } from './strategyDraft';
import { runSignals, ruleFlags, type RuleStrategy } from './rules';
import { simulatePaperRules } from './botSimulation';
import { getArchiveHistory } from './botWikiHistory';
const asBars=(closes:number[])=>closes.map((close,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close,open:close,ohlcAvailable:false}));
const rules=(period:number,lower:number,upper:number):RuleStrategy=>({entry:[{kind:'rsi_cross_below',period,level:lower}],exit:[{kind:'rsi_cross_above',period,level:upper}]});
function oracle(closes:number[],p:number,l:number,h:number){
 const r=closes.map(():number|null=>null);let gain=0,loss=0;
 for(let i=1;i<closes.length;i++){const up=Math.max(0,closes[i]-closes[i-1]),down=Math.max(0,closes[i-1]-closes[i]);if(i<=p){gain+=up/p;loss+=down/p;}else{gain=(gain*(p-1)+up)/p;loss=(loss*(p-1)+down)/p;}if(i>=p)r[i]=loss===0?100:100-100/(1+gain/loss);}
 return r.map((v,i)=>{const previous=r[i-1];return {entry:v!==null&&previous!=null&&previous>=l&&v<l,exit:v!==null&&previous!=null&&previous<=h&&v>h};});
}
function fillOracle(closes:number[],f:ReturnType<typeof oracle>){let cash=10_000,shares=0;return closes.map((close,i)=>{let opened=0,closed=0;if(i&&shares>0&&f[i-1].exit){cash+=shares*close*(1-.0015)*(1-.001);shares=0;closed++;}else if(i&&!shares&&f[i-1].entry){const gross=cash*.25,price=close*(1+.0015);shares=gross/(price*(1+.001));cash-=gross;opened++;}return {cash,positionValue:shares*close,opened,closed};});}
const en='Stock: Citigroup; strategy: custom RSI; period: 8; size: 25%; ';
const he='מניה: סיטיגרופ; אסטרטגיה: RSI מותאם; תקופה: 8; גודל עסקה: 25%; ';
describe('typed RSI crossings: frozen local semantics',()=>{
 it.each([en+'Entry crosses below: 40.25; exit crosses above: 62.5',he+'כניסה בחצייה מתחת: 40.25; יציאה בחצייה מעל: 62.5'])('accepts the same exact crossing criterion in HE/EN',p=>{expect(verifiedDraft(buildPaperDraft(p))).toEqual({symbol:'C',risk:'medium',strategy:'custom_rsi',split:'even',custom:{period:8,entry:40.25,exit:62.5,mode:'cross'}});});
 it.each(['Entry crosses below: 40.25; exit above: 62.5','Entry below: 40.25; exit crosses above: 62.5','Entry crosses above: 40.25; exit crosses above: 62.5','Entry crosses below: 62.5; exit crosses above: 40.25','Entry crosses below: 40,25; exit crosses above: 62.5','Entry crosses below: 40.25; entry below: 40.25; exit crosses above: 62.5','Entry crosses below: 40.25','Entry crosses below: 0; exit crosses above: 62.5'])('refuses mixed/incomplete/unsafe rules: %s',p=>expect(verifiedDraft(buildPaperDraft(en+p))).toBeNull());
 it('keeps the threshold-only draft unchanged',()=>{const d=buildPaperDraft(en+'Entry below: 40.25; exit above: 62.5');expect(invalidRsiCrossing(d)).toBe(false);expect(verifiedDraft(d)).toEqual({symbol:'C',risk:'medium',strategy:'custom_rsi',split:'even',custom:{period:8,entry:40.25,exit:62.5}});});
 it('equality on the previous close counts; staying below does not; first defined value never crosses',()=>{const h=asBars([10,12,10,9,8,10,12,11]);const close=h.map(x=>x.close);const flags=ruleFlags(rules(2,50,60).entry[0],h);expect(flags.slice(0,6)).toEqual([null,null,null,true,false,false]);expect(runSignals(h,rules(2,50,60)).bars.map(({entry,exit})=>({entry,exit}))).toEqual(oracle(close,2,50,60));});
 it('cannot fill a signal from the last recorded close',()=>{const history=asBars([10,11,12,11,5]);const rule=rules(2,40,60);expect(runSignals(history,rule).bars.at(-1)?.entry).toBe(true);const r=simulatePaperRules({kind:'imported-history',candles:history,risk:'medium'},rule);expect(r.fillBasis).toBe('next_close');expect(r.replay.every(x=>x.opened===0&&x.closed===0)).toBe(true);});
 it.each(['synthetic','C','MSFT'] as const)('agrees bar-by-bar with independent Wilder/cash oracle for %s',symbol=>{
  const data=symbol==='synthetic'?asBars([100,105,110,106,98,96,95,94,97,99,106,108,107,104,97,95,96,100,105,110]):getArchiveHistory(symbol)!.candles;
  const closes=data.map(x=>x.close),p=symbol==='synthetic'?3:8,rule=rules(p,40.25,62.5),f=oracle(closes,p,40.25,62.5);
  expect(runSignals(data,rule).bars.map(({entry,exit})=>({entry,exit}))).toEqual(f);
  const res=simulatePaperRules({kind:'imported-history',candles:data,risk:'medium'},rule), ref=fillOracle(closes,f);
  expect(res.fillBasis).toBe('next_close');expect(res.replay).toHaveLength(ref.length);
  for(const [i,e] of res.replay.entries()){expect(e.cash).toBeCloseTo(ref[i].cash,6);expect(e.positionValue).toBeCloseTo(ref[i].positionValue,6);expect([e.opened,e.closed]).toEqual([ref[i].opened,ref[i].closed]);}
  if(symbol==='synthetic')expect(ref.some(x=>x.opened===1)).toBe(true);
 });
});
