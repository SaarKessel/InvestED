// Offline release-gate prototype. Neither a provider registration nor a product route.
const filings = Object.freeze({
  AAPL:{cik:320193, names:/^(?:אפל|Apple|AAPL)$/iu, start:"2025-09-28",end:"2026-09-26",filed:"2026-11-03",accession:"0000320193-26-000026",value:478_834_000_000,statement:"https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/R3.htm"},
  WMT:{cik:104169, names:/^(?:וולמארט|Walmart|WMT)$/iu, start:"2025-02-01",end:"2026-01-31",filed:"2026-03-13",accession:"0000104169-26-000055",value:706_413_000_000,statement:"https://www.sec.gov/Archives/edgar/data/104169/000010416926000055/R3.htm"},
});
type Ticker=keyof typeof filings;
type Datum={start?:string,end?:string,fy?:number,fp?:string,form?:string,filed?:string,accn?:string,val?:unknown};
type Facts={cik:unknown,facts?:{"us-gaap"?:Record<string,{units?:{USD?:Datum[]}}>}};
const tag="RevenueFromContractWithCustomerExcludingAssessedTax";
const cue=/(?:\bnet sales\b|(?<![א-ת])(?:מחזור המכירות|(?:ה)?מכירות נטו)(?![א-ת]))/iu;
const enMetric="(?:annual )?net sales";
const enComparison="(?:gross sales|total revenues?|net profit|net income|profit)";
const enDefinitions=[
  `what (?:are|is) ${enMetric}`,
  `(?:please )?(?:can|could) you explain (?:what ${enMetric} (?:are|is)|what ${enMetric} (?:actually )?means?)`,
  `what does ${enMetric} (?:actually )?mean(?: in plain english)?`,
  `what is the difference between ${enMetric} and ${enComparison}`,
  `how (?:do|does) ${enMetric} differ from ${enComparison}`,
  `(?:please )?(?:(?:can you )?explain|define) (?:the (?:term|concept) )?${enMetric}(?: to a student| in simple terms)?(?:,? (?:using|with) a (?:simple|fictional|hypothetical) example| and give a simple example| without using (?:real-company data|company figures))?`,
  `how (?:do|does) (?:you|one) calculate ${enMetric}`,
];
const heMetric="(?:מחזור המכירות|(?:ה)?מכירות נטו)";
const heComparison="(?:מכירות ברוטו|רווח נקי|סך ההכנסות)";
const heDefinitions=[
  `מה (?:זה|הן|פירוש|משמעות) ${heMetric}`,
  `(?:אפשר|תוכל(?:י)?) להסביר מה (?:זה|הן|פירוש) ${heMetric}`,
  `מה ההבדל בין ${heMetric} (?:ל|לבין )${heComparison}`,
  `(?:הסבירו|הסבירי) (?:את המונח )?${heMetric}(?: (?:בעזרת |ב)דוגמה (?:דמיונית|כללית))?`,
  `איך מחשבים ${heMetric}(?: של חברה לדוגמה)?`,
];
const glossary = new RegExp(`^(?:${[...enDefinitions,...heDefinitions].join("|")})\\s*[?.!]?$`, "iu");
function educational(s:string){return glossary.test(s);}
const hebrew = new RegExp(`^(?:(?:ו?מה(?: היה| היו|ו)?|כמה(?: היה| היו)?) )?${heMetric} של (.+?) (?:ב|ל)שנת הכספים (20\\d{2})\\s*[?.!]?$`, "u");
const english = [
  /^what (?:were|was) (.+?)[’']s net sales in (?:fiscal year |FY\s*)(20\d{2})\s*[?.!]?$/iu,
  /^how much did (.+?) report in net sales for (?:fiscal year |FY\s*)(20\d{2})\s*[?.!]?$/iu,
  /^(.+?) (?:fiscal year |FY\s*)(20\d{2}) net sales\s*[?.!]?$/iu,
];
const withheld={kind:"withhold",reason:"sales-basis-unverified"} as const;
function normalize(input: string) {
  return input.trim().replace(/[\t \u00a0\u202f]+/gu," ").replace(/\bnet[ ‐‑‒–—-]+sales\b/giu,"net sales");
}
export function mentionsExactSales(input: string) { return cue.test(normalize(input)); }
export async function sourceGate(input:string,getFixture:(ticker:Ticker)=>Promise<unknown>){
  const text=normalize(input);
  if(!cue.test(text))return {kind:"pass"} as const;
  if(educational(text))return {kind:"concept",topic:/(?:\bgross sales\b|מכירות ברוטו)/iu.test(text)?"gross":/(?:\b(?:net income|net profit|profit)\b|רווח נקי)/iu.test(text)?"profit":/(?:\btotal revenues?\b|סך ההכנסות)/iu.test(text)?"total":"definition"} as const;
  const m=text.match(hebrew)??english.map(pattern=>text.match(pattern)).find(Boolean);
  if(!m||m[2]!=="2026")return withheld;
  const matches=(Object.keys(filings) as Ticker[]).filter(k=>filings[k].names.test(m[1]));
  if(matches.length!==1)return withheld;
  const ticker=matches[0], pin=filings[ticker];
  let facts:Facts;try{facts=await getFixture(ticker) as Facts;}catch{return withheld;}
  if(!facts || typeof facts!=="object" || facts.cik!==pin.cik)return withheld;
  const series=facts.facts?.["us-gaap"]?.[tag]?.units?.USD;
  if(!Array.isArray(series))return withheld;
  const rows=series.filter(row=>row?.accn===pin.accession&&row.start===pin.start&&row.end===pin.end);
  if(rows.length!==1)return withheld;
  const row=rows[0];
  if(row.form!=="10-K"||row.fp!=="FY"||row.fy!==2026||row.filed!==pin.filed||row.val!==pin.value)return withheld;
  return {kind:"exact",ticker,basis:"net-sales",unit:"USD",value:pin.value,period:{fy:2026,start:pin.start,end:pin.end},filed:pin.filed,accession:pin.accession,statement:pin.statement} as const;
}
