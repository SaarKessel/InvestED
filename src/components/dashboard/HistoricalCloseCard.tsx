import { Link } from 'react-router-dom';
import { useLanguage } from '@/context/languageContext';
import type { HistoricalClose } from '@/lib/copilot/historicalClose';
export function HistoricalCloseCard({data}:{data:HistoricalClose}){
  const he=useLanguage().language==='he';
  return <section data-testid="historical-close-card" className="mt-3 rounded-xl border border-border bg-background/70 p-3 text-xs">
    <p className="font-bold">{he?'מחיר סגירה יומי':'Daily closing price'} · <bdi>{data.symbol}</bdi></p>
    <p className="mt-1 text-lg font-extrabold tabular-nums"><bdi>{data.close.toLocaleString('en-US',{maximumFractionDigits:4})} {data.currency}</bdi></p>
    <p className="mt-1 text-muted-foreground">{he?'תאריך הסגירה: ':'Close date: '}<time dateTime={data.date}><bdi>{data.date}</bdi></time> · Yahoo Finance</p>
    <Link to={`/research?symbol=${encodeURIComponent(data.symbol)}`} className="mt-2 inline-flex min-h-9 items-center font-semibold text-primary hover:underline">{he?'לגרף המלא':'View the full chart'}</Link>
  </section>;
}
