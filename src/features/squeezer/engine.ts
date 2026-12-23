// Deterministic educational scoring. Pitches and history stay in this browser tab.
type LanguagePatterns = [english: string, hebrew: string];
const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\u0591-\u05BD\u05BF-\u05C7]/g,'').replace(/[`׳’‘]/g,"'").replace(/[-־–—_]/g,' ').replace(/\s+/g,' ').trim();
const words=(s:string)=>s.match(/[\p{L}\p{N}]+/gu)||[];
const boundary='[\\p{L}\\p{N}]';
const pattern=([en,he]:LanguagePatterns)=>new RegExp(`(?<!${boundary})(?:${en||'(?!)'}|[ולבמכש]?[ולבמכש]?ה?(?:${he||'(?!)'}))(?!${boundary})`,'gu');
type Span={id:string;start:number;end:number};
const dictionary=(rows:Record<string, LanguagePatterns>)=>Object.entries(rows).map(([id,input])=>({id,rx:pattern(input)}));
type Dictionary=ReturnType<typeof dictionary>;
const hits=(dict:Dictionary,text:string):Span[]=>dict.flatMap(({id,rx})=>Array.from(text.matchAll(rx),m=>({id,start:m.index,end:m.index+m[0].length}))).sort((a,b)=>a.start-b.start);
const has=(rx:RegExp,text:string)=>Array.from(text.matchAll(rx)).length>0;
const near=(a:Span,b:Span)=>Math.max(0,a.start-b.end,b.start-a.end)<=54;

const companies: [string,string,LanguagePatterns,LanguagePatterns][]=[
 ['AAPL','אפל',['aapl|apple|iphones?|ipads?|macbooks?|airpods|vision pro|apple watch','אפל|א[י]?יפון|א[י]?יפד|מקבוק|איירפודס|ויז[’׳]?[יי]?ן פרו|אפל ווטש'],['smartphones?|ios|smartwatch(?:es)?|handsets?','סמארטפונ(?:ים)?|טלפונ(?:ים)? חכמ(?:ים)?|שעונ(?:ים)? חכמ(?:ים)?']],
 ['NVDA','אנבידיה',['nvda|nvidia|cuda|geforce','אנבידיה|אנווידיה|אינבידיה|קודה|גיפורס'],['gpus?|graphics cards?|graphics processors?|graphics accelerators?','מעבד(?:ים)? גרפי(?:ים)?|כרטיס(?:י)? מסך|מאיץ גרפי']],
 ['TSLA','טסלה',['tsla|tesla|powerwall|superchargers?','טסלה|פאוורוול|סופרצ[׳\']?ארג[׳\']?ר'],['electric vehicles?|ev charging|electric car batteries|battery packs?|vehicle charging','רכב(?:ים)? חשמלי(?:ים)?|טעינת רכב|סולל(?:ת|ות) רכב|מארז סוללות']],
 ['MSFT','מיקרוסופט',['msft|microsoft|azure|windows|excel|xbox|office 365|teams','מיקרוסופט|אזור|ווינדוס|חלונות|אקסל|אקסבוקס|אופיס 365'],['spreadsheets?|word processors?|document editors?|cloud computing','גיליונות אלקטרוניים|גיליון אלקטרוני|מעבד(?:י)? תמלילים|עורכ(?:י)? מסמכים|מחשוב ענן']],
 ['AMZN','אמזון',['amzn|amazon|aws|kindle|prime delivery','אמזון|קינדל|משלוחי פריים'],['warehouses?|warehouse robots?|inventory fulfillment|order fulfillment|logistics|ecommerce','מחסנ(?:ים)?|מחסן|רובוט(?:ים)? במחסן|ליקוט הזמנות|לוגיסטיקה|מסחר מקוון']],
 ['GOOGL','אלפאבית / גוגל',['googl?|alphabet|google(?: maps)?|android|youtube|waymo|pixel','אלפאבית|גוגל|אנדרואיד|יוטיוב|ווימו|פיקסל'],['search engines?|navigation apps?|digital maps?|online video','מנוע(?:י)? חיפוש|אפליקצי(?:ית|ות) ניווט|מפות דיגיטליות|וידאו מקוון']],
];
const indexedCompanies=companies.map(([ticker,name,brand,sector])=>({ticker,name,patterns:dictionary({brand,sector})}));

const actors=dictionary({product:['apps?|applications?|services?|tools?|devices?|platforms?|systems?|models?|robots?|batter(?:y|ies)|modules?|add ins?|features?|extensions?|headsets?|networks?|displays?|chargers?|glasses|chips?','אפליקצי(?:ה|ית|ות)|יישומ(?:ון|ונים)|שירות(?:ים)?|כלי(?:ים)?|מכשיר(?:ים)?|פלטפורמ(?:ה|ת|ות)|מערכ(?:ת|ות)|מודל(?:ים)?|רובוט(?:ים)?|סולל(?:ה|ת|ות)|מודול(?:ים)?|תוס(?:ף|פים)|תכונ(?:ה|ת|ות)|משקפיים|רש(?:ת|תות)|מסכ(?:ים)?|מסך|מטע(?:ן|נים)|שבב(?:ים)?']});
const actions=dictionary({
 detect:['detect\\w*|identif\\w*|spot(?:s|ting)?|recogniz\\w*|recognis\\w*|finds?','מזה(?:ה|ות|ים)|לזהות|מאבחנ(?:ת|ים)?|מאתר(?:ת|ים)?|מגל(?:ה|ים|ות)|מזהיר(?:ה|ים)?'],
 scan:['scan\\w*|reads?|record\\w*|sampl\\w*|collect\\w*|capture\\w*','סורק(?:ת|ים|ות)?|דוגמ(?:ת|ים|ות)?|קורא(?:ת|ים|ות)?|אוספ(?:ת|ים|ות)?|מקליט(?:ה|ים|ות)?|מצלמ(?:ת|ים|ות)?'],
 analyze:['analy[sz]\\w*|compares?|match(?:es|ing)?|classif\\w*|group(?:s|ing)?|filter\\w*','מנתח(?:ת|ים|ות)?|משו(?:וה|וים|ות)|מסווג(?:ת|ים|ות)?|ממיינ(?:ת|ים|ות)?|מסננ(?:ת|ים|ות)?'],
 translate:['translat\\w*|transcrib\\w*|caption\\w*','מתרגמ(?:ת|ים|ות)?|לתרגם|מתמלל(?:ת|ים|ות)?|לתמלל'],
 warn:['alerts?|warns?|notif\\w*|flags?','מתריע(?:ה|ים|ות)?|מזהיר(?:ה|ים|ות)?|מודיע(?:ה|ים|ות)?|מסמנ(?:ת|ים|ות)?'],
 project:['projects?|displays?|renders?|overlay\\w*|visuali[sz]\\w*','מקרינ(?:ה|ים|ות)?|מציג(?:ה|ים|ות)?|ממחיש(?:ה|ים|ות)?'],
 route:['routes?|rerout\\w*|navigat\\w*|redirect\\w*|guides?','מנתב(?:ת|ים|ות)?|מנווט(?:ת|ים|ות)?|מכוונ(?:ת|ים|ות)?'],
 power:['deliver\\w*|suppl\\w*|stores?|switch(?:es|ing)?|charges?|powers?|shares?','מספק(?:ת|ים|ות)?|אוגר(?:ת|ים|ות)?|מעביר(?:ה|ים|ות)?|טוענ(?:ת|ים|ות)?|מזינ(?:ה|ים|ות)?'],
 predict:['predict\\w*|forecast\\w*|estimat\\w*|models?','חוז(?:ה|ים|ות)|מנבא(?:ת|ים|ות)?|מערי(?:ך|כה|כים|כות)'],
});
const objects=dictionary({
 leak:['(?:water )?leaks?|leaking pipes?','דליפ(?:ה|ות)|נזיל(?:ה|ות)|צינור דולף'],
 rail:['broken rails?|rail defects?|tracks?|cracks?','ליקויים במסיל(?:ה|ות)|מסיל(?:ה|ות)|סדק(?:ים)?'],
 power:['backup power|outages?|electricity|grid|battery levels?','חשמל לגיבוי|הפסק(?:ת|ות) חשמל|חשמל|מצב טעינה|רשת החשמל'],
 invoice:['(?:duplicate )?invoices?|receipts?|transactions?','חשבוני(?:ת|ות)|קבל(?:ה|ות)|עסק(?:ה|אות)'],
 inventory:['inventory(?: tags?)?|barcodes?|qr codes?|stock labels?|packages?','תגי(?:ת|ות) מלאי|מלאי|ברקוד(?:ים)?|קוד(?:י)? qr|חביל(?:ה|ות)'],
 order:['(?:refrigerated |cold )?orders?|perishable goods|parcels?','הזמנ(?:ה|ות)(?: מקורר(?:ת|ות))?|מוצרים מתכלים|משלוח(?:ים)?'],
 road:['(?:flooded )?roads?|road closures?|traffic|journeys?|lanes?|detours?','כביש(?:ים)?(?: מוצ(?:ף|פים))?|עומסי תנועה|תנועה|דרך|נתיב(?:ים)?|עיקופ(?:ים)?|עיקוף'],
 speech:['speech|voices?|calls?|dialogue|spoken words|conversations?','דיבור|קו(?:ל|לות)|שיח(?:ה|ות)|מילים מדוברות|שפה מדוברת'],
 imagery:['(?:camera )?images?|videos?|camera frames?|thermal imagery|photos?','תמונ(?:ה|ות)|וידאו|צילו(?:ם|מים)|פריימים|צילום תרמי'],
 spatial:['(?:3d |holographic )?maps?|holograms?|3d displays?|diagrams?|virtual objects?','מפו(?:ת|ת)|הולוגרמ(?:ה|ות)|מסכ(?:ים)? תלת ממד|תרשי(?:ם|מים)|אובייקטים וירטואליים'],
 sensor:['sensor readings?|temperatures?|humidity|accelerometers?|pressure readings?','קריא(?:ת|ות) חיישנ(?:ים)?|טמפרטור(?:ה|ות)|לחות|מד(?:י)? תאוצה|קריאות לחץ'],
 health:['heart rates?|heartbeats?|pulse|glucose readings?|blood pressure|respiratory rates?','דופק|פעימ(?:ת|ות) לב|קצב לב|רמות סוכר|לחץ דם|קצב נשימה'],
});
const inputs=dictionary({
 camera:['cameras?|camera feeds?|images?|photos?|thermal imagery','מצלמ(?:ה|ות)|תמונ(?:ה|ות)|צילו(?:ם|מים)|צילום תרמי'],
 sensor:['sensors?|smart meters?|thermometers?|microphones?|depth scanners?','חיישנ(?:ים)?|חיישן|מונ(?:ה|ים) חכמ(?:ים)?|מד חום|מיקרופונ(?:ים)?|סורק(?:י)? עומק'],
 log:['logs?|register feeds?|receipts?|transactions?|invoices?|barcodes?|inventory tags?|qr codes?','יומנ(?:ים)?|יומן|קבל(?:ה|ות)|עסק(?:ה|אות)|חשבוני(?:ת|ות)|ברקוד(?:ים)?|תגי(?:ת|ות) מלאי|קוד(?:י)? qr'],
 speech:['speech|voices?|calls?|recordings?|conversations?','דיבור|קו(?:ל|לות)|שיח(?:ה|ות)|הקלט(?:ה|ות)'],
});
const audiences=dictionary({
 tenant:['tenants?|renters?|homeowners?|residents?','דייר(?:ים|ות)?|שוכר(?:ים|ות)?|בעלי דירות|תושב(?:ים|ות)?'],
 crew:['train crews?|rail workers?|inspectors?|maintenance crews?','צוות(?:י)? הרכבת|עובדי רכבת|פקח(?:ים|יות)?|צוות(?:י)? תחזוקה'],
 clinic:['clinics?|hospitals?|doctors?|patients?|nurses?','מרפא(?:ה|ות)|בתי חולים|רופא(?:ים|ות)?|מטופל(?:ים|ות)?|אחיות'],
 accountant:['accountants?|bookkeepers?|finance teams?','רוא(?:ה|י) חשבון|מנהל(?:י|ות) חשבונות|צוות(?:י)? כספים'],
 worker:['workers?|staff|operators?|warehouse teams?|couriers?','עובד(?:ים|ות)?|צוות(?:ים)?|מפעיל(?:ים|ות)?|שליח(?:ים|ות)?'],
 driver:['drivers?|commuters?|bus operators?','נהג(?:ים|ות)?|נוסע(?:ים|ות)?|מפעילי אוטובוס'],
 tourist:['tourists?|travelers?|travellers?|passengers?','תייר(?:ים|ות)?|מטייל(?:ים|ות)?|נוסע(?:ים|ות)?'],
 learner:['students?|teachers?|learners?|pupils?|children?|parents?','תלמיד(?:ים|ות)?|מורה|מורים|סטודנט(?:ים|ות)?|ילד(?:ים|ות)?|הור(?:ה|ים)'],
 accessibility:['deaf users?|blind users?|low vision users?|hearing impaired users?','לקוי(?:י)? שמיעה|חירש(?:ים|ות)?|עיוור(?:ים|ות)?|לקוי(?:י)? ראייה'],
});
const outcomes=dictionary({
 prevention:['prevent\\w*|avoid\\w*|before|protect\\w*|without downtime','מונע(?:ת|ים|ות)?|למנוע|לפני|מגינ(?:ה|ים|ות)?|כדי שלא|ללא השבתה'],
 saving:['sav\\w*|reduc\\w*|cuts?|shorten\\w*|lower\\w*|fewer|less','חו(?:סך|סכת|סכים|סכות)|לחסוך|חיסכון|מקצר(?:ת|ים|ות)?|לקצר|מפחית(?:ה|ים|ות)?|להפחית|מצמצמ(?:ת|ים|ות)?|פחות'],
 access:['help\\w*|enabl\\w*|makes? accessible|so that|so they can','עוזר(?:ת|ים|ות)?|מסייע(?:ת|ים|ות)?|מאפשר(?:ת|ים|ות)?|מנגיש(?:ה|ים|ות)?|כדי שיוכל(?:ו)?'],
});
const safeguards=dictionary({
 offline:['offline|on device|without internet|locally','ללא אינטרנט|בלי אינטרנט|על המכשיר|מקומית'],
 privacy:['encrypted|anonymi[sz]\\w*|without uploading recordings|human review|manual review','מוצפנ(?:ת|ים|ות)?|אנונימי(?:ת|ים|ות)?|ללא העלאת הקלטות|בדיקה אנושית|בדיקה ידנית'],
 realtime:['in real time|live feed','בזמן אמת|שידור חי'],
});
const frontier=dictionary({future:['hologra\\w*|quantum|bionic|neural interface|brain computer|mixed reality|augmented reality|photonic|programmable materials|autonomous|edge computing|digital twin|self driving','הולוגר\\p{L}*|קוונט\\p{L}*|ביוני\\p{L}*|ממשק מוח(?:י)?|ממשק עצבי|מציאות מעורבת|מציאות רבודה|שבב אופטי|אוטונומי\\p{L}*|מחשוב קצה|תאום דיגיטלי|ללא נהג']});
const contrast=pattern(['instead of|unlike|rather than|compared (?:with|to)','במקום|בניגוד ל|לעומת|בשונה מ']);
const comparison=dictionary({baseline:['manual (?:inspections?|checks?|sorting|translation)|spreadsheets?|paper forms?|external servers?|a projector|phone screens?','בדיק(?:ה|ות) ידני(?:ת|ות)|מיון ידני|תרגום ידני|גיליונות|טופסי נייר|שרת(?:ים)? חיצוני(?:ים)?|מקרן|מסך טלפון']});
const commerce=pattern(['(?:customers?|clinics?|teams?|buyers?) (?:pay|subscribe|license)|(?:pays?|charge\\w*) (?:per|for)|monthly fee','מרפאות משלמות|לקוחות משלמים|צוותים משלמים|ישלמו|תשלום לפי|גובה תשלום|דמי מנוי']);
const metric=/\d+(?:[.,]\d+)?\s*(?:%|percent|minutes?|seconds?|hours?|days?|kwh|liters?|dollars?|דקות|שניות|שעות|ימים|אחוז(?:ים)?|קוטש|ליטר(?:ים)?|שקל(?:ים)?)(?![\p{L}\p{N}])/gu;
const reject=/^(?:no (?!more |need )|not |without (?:an? |the )?(?:apps?|iphones?|system)\b|(?:we |i )?(?:won't|will not|cannot|should not|don't)\b|לא (?!רק |עוד )|אין (?!צורך ))/u;
const localNegative=/(?:^|[^\p{L}\p{N}])(?:(?:not|never|doesn't|does not|cannot|won't|will not)\s+(?:actually\s+)?|(?:לא|אינו|אינה)\s+(?:באמת\s+)?)/u;
const follow=/^(?:it |the (?:app|system|device|tool|service) |this |(?:המערכת|האפליקציה|המכשיר|הכלי|השירות|הוא|היא) )/u;
const definitions=[['יצירתיות','נסה לתאר שימוש שונה או להשוות לפתרון מוכר.'],['בהירות','קשר במשפט אחד את המוצר למה שהוא עושה.'],['עתידנות','תאר איזו יכולת חדשה מתאפשרת ולמה היא שימושית.'],['טכנולוגיה','ציין איזה קלט נכנס ומה המערכת עושה איתו.'],['יזמות','ציין מי משתמש במוצר ואיזו בעיה הוא פותר.']];

function marketDay(now=new Date()){
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const part=(t:Intl.DateTimeFormatPartTypes)=>Number(date.find(p=>p.type===t)?.value);
 const day=Math.round((Date.UTC(part('year'),part('month')-1,part('day'))-Date.UTC(2026,11,22))/86400000);
 const count=indexedCompanies.length;
 const featured=indexedCompanies[((day%count)+count)%count];
 const mood=(98+(((day+2)%5)+5)%5)/100;
 return {...featured,mood,ceiling:marketCeiling(mood)};
}
const turns=3;
// Preserve the old aggregate movement budget, split exactly equally between turns.
const priceMove=(score:number,mood:number)=>Math.round((score-35)*(10/3)*(1+1/3+.22)/turns*mood);
const marketCeiling=(mood:number)=>turns*priceMove(100,mood);
const pct=(value:number,ceiling:number)=>Math.min(100,Math.floor(Math.max(0,value)/ceiling*100));
const format=new Intl.NumberFormat('en-US');
const money=(n:number,showPlus=false)=>`${n<0?'−':n>0&&showPlus?'+':''}$${format.format(Math.abs(n))}`;

type Sample={key:string;set:Set<string>;core:Set<string>;evidence:Set<string>};
type PreviousPitch=Sample & {rawScore:number;price:number};
const intersection=(a:Set<string>,b:Set<string>)=>[...a].filter(x=>b.has(x)).length;
const sameIdea=(a:Sample,b:Sample)=>{
 if(a.key===b.key)return true;
 const shared=intersection(a.set,b.set), core=intersection(a.core,b.core);
 return shared/Math.max(1,a.set.size+b.set.size-shared)>=.76 || (core>0&&core/Math.max(a.core.size,b.core.size)>=.6);
};

function evaluate(raw:string,companyPatterns:Dictionary){
 const text=normalize(raw);
 const w=words(text),set=new Set(w),key=w.join(' ');
 const sentences=raw.split(/(?<!\d)[.!?;]+|[.!?;]+(?!\d)|\n/u).map(normalize).filter(s=>s&&!reject.test(s));
 const cores=new Set<string>(), evidence=new Set<string>();
 const flags={brand:false,product:false,mechanism:false,source:false,safeguard:false,problem:false,audience:false,effect:false,number:false,novel:false,difference:false,business:false};
 for(const sentence of sentences){
  const anchors=hits(companyPatterns,sentence);
  const productHits=hits(actors,sentence);
  const targets=hits(objects,sentence);
  const actionHits=hits(actions,sentence).filter(a=>!localNegative.test(sentence.slice(Math.max(0,a.start-25),a.start)));
  const recipients=hits(audiences,sentence);
  const perks=hits(outcomes,sentence);
  const criteria=hits(safeguards,sentence);
  const technology=hits(frontier,sentence);
  const pairs=actionHits.flatMap(a=>targets.filter(t=>t.start>=a.end&&near(a,t)).slice(0,1).map(t=>({a,t})));
  const substantive=pairs.filter(p=>p.a.id!=='warn');
  // Prefer what the product acts on to an intermediate input (e.g. leaks over camera images).
  const primary=substantive.find(p=>p.t.id!=='imagery')??substantive[0];
  const focused=primary&&anchors.some(a=>near(a,primary.a)||productHits.some(p=>near(a,p)&&near(p,primary.a)));
  if(anchors.length)flags.brand=true;
  if(anchors.length&&productHits.some(p=>anchors.some(a=>near(a,p))))flags.product=true;
  const connected=!!focused || (flags.mechanism&&follow.test(sentence));
  // A follow-up can add evidence to the pitch, but cannot create company relevance on its own.
  if(focused&&primary){
   flags.product=true;
   flags.mechanism=true;
   // Detection, inspection and observation of the same target share a fingerprint.
   const family=['detect','analyze','scan','predict'].includes(primary.a.id)?'inspect':primary.a.id;
   cores.add(`${family}:${primary.t.id}`);
   flags.problem||=primary.t.id!=='imagery'&&primary.t.id!=='spatial' || perks.length>0;
   const source=hits(inputs,sentence).filter(input=>near(input,primary.a)||near(input,primary.t));
   flags.source||=source.length>0;
   source.forEach(input=>evidence.add(`input:${input.id}`));
   flags.novel||=technology.some(t=>near(t,primary.a)||near(t,primary.t));
  }
  if(!connected)continue;
  if(criteria.length){flags.safeguard=true;criteria.forEach(c=>evidence.add(`constraint:${c.id}`));}
  if(recipients.length){flags.audience=true;recipients.forEach(a=>evidence.add(`audience:${a.id}`));}
  if(perks.length&&(!localNegative.test(sentence)||focused)){
   flags.effect=true;
   perks.forEach(e=>evidence.add(`outcome:${e.id}`));
   if(has(metric,sentence)){flags.number=true;evidence.add('outcome:measurable');}
  }
  if(has(contrast,sentence)&&hits(comparison,sentence).length){flags.difference=true;evidence.add('contrast:baseline');}
  if(has(commerce,sentence)){flags.business=true;evidence.add('business:payment');}
 }
 const soup=w.length>=8&&set.size/w.length<.52 || /(?:[^\p{L}\p{N}]|^)(?:[\p{L}\p{N}]+[,/|]\s*){5}/u.test(raw);
 const cap=flags.mechanism&&!soup?20:6;
 const scoreOf=(...parts:number[])=>Math.min(cap,parts.reduce((a,b)=>a+b,0));
 const b=(yes:boolean,n:number)=>yes?n:0;
 const factors=[
  scoreOf(b(flags.product,3),b(flags.mechanism,7),b(flags.novel,5),b(flags.difference,5)),
  scoreOf(b(flags.product,4),b(flags.mechanism,12),b(flags.audience||flags.effect,4)),
  scoreOf(b(flags.mechanism,5),b(flags.novel,8),b(flags.novel&&flags.effect,4),b(flags.novel&&flags.difference,3)),
  scoreOf(b(flags.mechanism,10),b(flags.source,6),b(flags.safeguard,4)),
  scoreOf(b(flags.problem,4),b(flags.audience,6),b(flags.effect,5),b(flags.number,3),b(flags.business,2)),
 ];
 const signals:string[]=[];
 if(flags.novel)signals.push('יכולת עתידנית');
 if(flags.difference)signals.push('בידול מול פתרון קיים');
 if(flags.mechanism)signals.push('הסבר על אופן הפעולה');
 if(flags.source)signals.push('מקור קלט');
 if(flags.audience)signals.push('קהל יעד');
 if(flags.business)signals.push('מודל הכנסות');
 if(flags.effect)signals.push('תועלת ברורה');
 if(flags.number)signals.push('תוצאה מדידה');
 const rawScore=factors.reduce((sum,x)=>sum+x,0);
 return {key,set,core:cores,evidence,factors,rawScore,signals,soup,relevant:flags.brand,specific:flags.mechanism};
}
function transition(raw:string,history:PreviousPitch[],mood:number,companyPatterns=marketDay().patterns){
 const item=evaluate(raw,companyPatterns);
 const previous=history.filter(h=>sameIdea(h,item));
 const repeat=previous.length>0;
 const prior=Math.max(0,...previous.map(h=>h.rawScore));
 const known=new Set(previous.flatMap(h=>[...h.evidence]));
 const fresh=[...item.evidence].filter(v=>!known.has(v));
 const revision=repeat&&item.specific&&item.rawScore>prior&&fresh.length>0;
 const score=!repeat?item.rawScore:revision?Math.min(item.rawScore,35+Math.min(20,item.rawScore-prior+2*fresh.length)):Math.min(34,item.rawScore);
 const before=history.at(-1)?.price??0;
 const price=Math.max(0,Math.min(marketCeiling(mood),before+priceMove(score,mood)));
 return {...item,score,repeat,revision,gain:price-before,price};
}

export { marketDay, marketCeiling, pct, priceMove, money, definitions, format, words, transition };
