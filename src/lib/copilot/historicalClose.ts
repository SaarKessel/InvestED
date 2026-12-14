import { isObservedIsoDay } from './observationDate';
import { matchCompany } from './dividendDesk';
import { isNegatedAsk } from './negatedAsk';
import type { Provenance } from '../intelligence/envelope';

export interface CloseRequest { symbol:string; date:string }
export interface HistoricalClose extends CloseRequest { close:number; currency:string }
const EXACT = /\b\d{4}-\d{2}-\d{2}\b/g;
const BLOCK = /\b(?:today|tomorrow|future|forecast|open(?:ing)?|high|low|adjusted|intraday|hours?|at noon|volume|shares|yield|after-hours|pre-market)\b|תחזית|פתיחה|תוך.?יומי|מתואם|מניות\s+במחיר|מחר|היום/i;
const SIMPLE = /^(?:(?:what was|give me|show me|tell me|the)\s+)*(?:(?:the|stock|share|closing|close|price|of|for|on|as|at|in|was|trading)\s+)*@(?:(?:\s+|['’]s\s*)(?:stock|share|closing|close|price|on|at|as|of|in|for|was|trading))*\s*$/i;
const SIMPLE_HE = /^(?:(?:ומה|מה|היה|הייתה|מחיר|שער|סגירה|הסגירה|מניית|מניה|של|בתאריך|ביום|ב[-־]?)\s+)*@(?:\s+(?:בתאריך|ביום|ב[-־]?))?\s*$/;
export function parseHistoricalClose(text:string, context:string|null=null, now=new Date()):CloseRequest|null {
  const cleaned=text.trim().replace(/[.!?؟]+$/,'');
  if (cleaned.length>180 || isNegatedAsk(cleaned) || BLOCK.test(cleaned.replace(/(?<![א-ת])מניות\s+של\b/g,''))) return null;
  const hits=[...cleaned.matchAll(EXACT)];
  if(hits.length!==1 || hits[0].index+10!==cleaned.length) return null;
  const date=hits[0][0];
  if(!isObservedIsoDay(date,now)||date>=now.toISOString().slice(0,10))return null;
  const min=new Date(now); min.setUTCFullYear(min.getUTCFullYear()-5);
  if(date<min.toISOString().slice(0,10))return null;
  const prefix=cleaned.slice(0,hits[0].index).trim();
  const m=matchCompany(prefix);
  if(!/\b(?:price|close|closing)\b|מחיר|סגירה/i.test(prefix))return null;
  if(!m.symbol){
    if(!context||!m.canInherit||!/^(?:and\s+)?(?:(?:what was\s+)?(?:the\s+)?(?:price|close|closing price)\s+(?:on|for)|(?:ומה|מה היה|המחיר|מחיר הסגירה)\s*(?:בתאריך|ב[-־]))$/i.test(prefix))return null;
    return {symbol:context,date};
  }
  // Remove only the exact name/ticker span by finding the smallest contiguous portion that resolves to the same company.
  const words=[...prefix.matchAll(/[\p{L}\p{N}.$^=-]+/gu)];
  for(let length=1;length<=5;length++)for(let i=0;i+length<=words.length;i++){
    const start=words[i].index,end=words[i+length-1].index+words[i+length-1][0].length;
    if(matchCompany(prefix.slice(start,end)).symbol!==m.symbol)continue;
    const skeleton=`${prefix.slice(0,start)}@${prefix.slice(end)}`;
    if(SIMPLE.test(skeleton)||SIMPLE_HE.test(skeleton))return {symbol:m.symbol,date};
  }
  return null;
}
export async function loadHistoricalClose(req:CloseRequest, fetcher:typeof fetch=fetch, now=new Date()):Promise<HistoricalClose|null>{
  try{
    if(!/^[A-Z0-9.^=-]{1,14}$/.test(req.symbol)||!isObservedIsoDay(req.date,now)||req.date>=now.toISOString().slice(0,10))return null;
    const min=new Date(now);min.setUTCFullYear(min.getUTCFullYear()-5);
    if(req.date<min.toISOString().slice(0,10))return null;
    const days=(Date.parse(now.toISOString().slice(0,10))-Date.parse(req.date))/86_400_000;
    const range=days<=70?'3mo':days<=330?'1y':'5y';
    const r=await fetcher(`/api/market-quote?symbols=${encodeURIComponent(req.symbol)}&range=${range}&provider=yahoo_finance`,{signal:AbortSignal.timeout(11000)});
    if(!r.ok)return null;
    const j=await r.json() as {assets?:{symbol?:string;isMock?:boolean;dataSource?:string;currency?:unknown;history?:{date?:string;close?:unknown}[]}[]};
    const a=j.assets?.find(x=>x?.symbol===req.symbol);
    if(!a||a.isMock!==false||a.dataSource!=='yahoo_finance'||typeof a.currency!=='string'||!/^[A-Z]{3}$/.test(a.currency)||!Array.isArray(a.history))return null;
    const rows=a.history.filter(x=>x?.date===req.date);
    const close=rows[0]?.close;
    if(typeof close!=='number'||!Number.isFinite(close)||close<=0||rows.some(x=>x.close!==close))return null;
    return {...req,close,currency:a.currency};
  }catch{return null;}
}
export function historicalCloseProvenance(data:HistoricalClose):Provenance {
  return {state:'provider',asOf:data.date,source:{en:'Yahoo Finance daily history',he:'היסטוריה יומית של Yahoo Finance'},note:{en:'Historical daily close, not an intraday quote or adjusted total return.',he:'מחיר סגירה יומי היסטורי, לא שער תוך-יומי או תשואה כוללת מתואמת.'}};
}
