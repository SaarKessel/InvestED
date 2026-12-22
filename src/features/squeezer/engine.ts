// Deterministic, browser-local educational scoring. No network or storage.
type SourceCheck = [label: string, points: number, ...patterns: string[]];
type SignalSample = { key: string; set: Set<string> };
type PreviousPitch = SignalSample & { rawScore: number; price: number };
const spec: Array<{label: string; max: number; checks: SourceCheck[]}>=[
 {label:'יזמות', max:34, checks:[
  ['קהל יעד',10,'קהל יעד|לקוחות|משתמשים|עסקים|מסעדות|חנויות|חקלאים|תלמידים|מורים|רופאים|מטופלים|בתי חולים|בתי ספר|מרפאות|רשויות|עיריות|נהגים|הורים|משפחות|חברות|מפעלים|בנקים|עצמאים|סטודנטים|קשישים|משקיעים|סוחרים|קמעונאים|יזמים|קונים|מוכרים|עובדים|מנהלים|נוסעים|בעלי דירות|אמהות|אימהות|נשים|ילדים|תיירים|target audience|customers?|users?|restaurants?|retailers?|small businesses|schools?|hospitals?|clinics?|farmers?|patients?|students?|parents?|tenants?|manufacturers?|companies|smbs?|buyers?|sellers?|drivers?|doctors?|workers?|investors?|merchants?'],
  ['בעיה מוגדרת',8,'בעיה|בעיות|סובלים|מתקשים|נאבקים|מבזבזים|נזרקים|נזרקות|בזבוז|מחסור|עיכובים|זמן המתנה|תורים|תקלות|נטישה|אובדן|הוצאות מיותרות|עלות גבוהה|עלויות גבוהות|זיהום|דליפה|דולפים|ידנית|עבודה ידנית|קשה ל\\p{L}+|problem|pain point|struggle\\w*|waste\\w*|delays?|long waits?|shortage|high costs?|manual|leaks?|lose|losses|lack of|downtime|inefficien\\w*'],
  ['מודל הכנסות',8,'מנוי|מינויים|מינוי|מנויים|מנוי חודשי|מנוי שנתי|עמלה|תשלום|משלמים|ישלמו|רישוי|רישיון|תמחור|הכנסות|דמי שימוש|מודל עסקי|מודל הכנסות|subscription|licen[cs]ing|licen[cs]e fees?|commission|per seat|usage.based|monthly fee|revenue|pricing|charge|pay per|pay us|pay a'],
  ['צמיחה או ביקוש',8,'שוק יעד|גודל שוק|שוק של|צמיחה|סקייל|סקיילביליות|להתרחב|התרחבות|לפרוס|ברחבי|פיילוט|ניסוי שטח|הזמנות מראש|הוכחת ביקוש|שותפויות|שוק עולמי|גלובלית|pilot|scal(e|es|ing|able)|market size|addressable market|growth|preorders?|rollout|roll out|expand\\w*|partnerships?|validation']
 ]},
 {label:'טכנולוגיה',max:33,checks:[
  ['שיטה טכנולוגית',9,'בינה מלאכותית|למידת מכונה|מודל שפה|ראייה ממוחשבת|רשת עצבית|זיהוי תמונה|עיבוד תמונה|עיבוד שפה|חיישן|חיישנים|אלגוריתם|אלגוריתמים|רובוט|רובוטים|רובוטיקה|לוויין|לוויינים|זיהוי קולי|זיהוי דיבור|מציאות רבודה|מציאות מדומה|הדפסה תלת ממדית|חיזוי|אוטומציה|זיהוי אנומליות|AI|machine learning|computer vision|neural networks?|predictive model|forecast\\w*|sensors?|robot\\w*|algorithm\\w*|llm|nlp|augmented reality|on.device model|speech recognition|satellite'],
  ['אופן פעולה',8,'מנתח|מנתחת|מנתחים|מזהה|מזהים|מאבחן|מאבחנת|מתריע|מתריעה|מחבר|מחשב|מחשבת|מסנן|מסננת|סורק|סורקת|חוזה|מנבא|מנבאת|מאמן|מאמנת|מצליב|מצליבה|מאתר|מאתרת|מסווג|מסווגת|ממפה|מודד|מודדת|ממליץ|ממליצה|מקצה|אוסף|אוספת|משווה|detect\\w*|analy[sz]\\w*|classif\\w*|scan\\w*|predict\\w*|train\\w*|rank\\w*|match\\w*|notif\\w*|alert\\w*|optimis\\w*|optimiz\\w*|correlat\\w*|measur\\w*|route[sd]?|recommend\\w*|collect\\w*','נתונים|דאטה|דפוסים|תמונה|תמונות|מלאי|וידאו|רעש|אותות|קול|ביקוש|סיכון|קריאות|חיישנים|מאפיינים|ליקויים|חום|טמפרטורה|צריכה|חריגות|תקלות|תנועה|טעויות|דליפות|רעידות|רטט|לחות|ריכוז|אנרגיה|כיוון|לחץ|הזמנות|מרחק|מיקום|חניות|מסלול|מסלולים|תורים|זמינות|התראות|בדיקות|פסולת|data|images?|video|inventory|demand|humidi\\w*|pressure|temperature|signals?|readings?|sensors?|defects?|risks?|traffic|orders?|faults?|messages?|locations?|routes?|nois[eey]+|waste|usage|patterns?|vibration|leaks?|anomal\\w*'],
  ['נתונים או תשתית',8,'מקור נתונים|מקורות נתונים|נתוני מכירה|נתוני חיישנים|נתוני מלאי|נתוני תצפית|נתוני אמת|נתוני תנועה|חיבור ל|ממשק|אינטגרציה|זמן אמת|ענן|מקוונת|מקומית|ללא אינטרנט|מצלמות|יומני פעילות|מערכת סליקה|מסד נתונים|מאגר|תמלולים|קופה|קופות|תצלומי לוויין|api|database|dataset|transaction logs?|cloud|offline|on.device|data feeds?|real time|cameras?|pos systems?|point of sale|satellite imagery|integration'],
  ['מדד או בקרה',8,'דיוק|שיעור שגיאות|בקרה|כיול|אימות|הצפנה|אנונימי|אנונימיים|אנונימית|ניטור|זמן תגובה|זמן עיבוד|הרשאות|פרטיות|בדיקות עומס|בדיקה אוטומטית|confidence score|accuracy|precision|latency|error rate|encryption|human review|anonymiz\\w*|anonymous|privacy|threshold|calibrat\\w*|verif\\w*|monitoring|permissions']
 ]},
 {label:'ייחודיות',max:33,checks:[
  ['בידול מול חלופה',9,'בניגוד ל\\p{L}*|לעומת|במקום|להבדיל|חלופה|הפתרון הקיים|הפתרונות הקיימים|מתחרים|שונה מ\\p{L}+|אין צורך ב\\p{L}*|unlike|instead of|rather than|compared (with|to)|alternatives?|competitors?|without relying on'],
  ['יתרון שקשה להעתיק',9,'פטנט|פטנטים|חסם כניסה|אפקט רשת|מאגר ייחודי|מאגר קנייני|נתונים קנייניים|דאטה קנייני|שותפות בלעדית|הסכם בלעדי|קשה להעתיק|קשה לשכפל|patent\\w*|exclusive (access|data|partnership|deal)|proprietary (data|dataset|database|hardware|model)|network effects?|hard to (copy|replicate)|switching costs?'],
  ['שילוב בין תחומים',7,'חיבור בין|משלב|משלבת|משלבים|משלבות|מחבר בין|מחברת בין|שילוב בין|combines?|blends?|hybrid of|integrat\\w* .* with','עם|לבין|ו(?:חקלאות|ביטוח|חיישנים|תחבורה|רובוטיקה|קמעונאות|בריאות|שוק|בינה|אנרגיה|נתוני|תצלומי|לוויינים)|with|and|plus'],
  ['תועלת מדידה',8,'(?:\\d+(?:[.,]\\d+)?|\\p{L}+) ?%|\\d+(?:[.,]\\d+)? (?:אחוזים|שניות|דקות|שעות|ימים|ש״ח|שקל|שקלים|ליטרים|קילו|hours?|minutes?|seconds?|days?|percent|liters?|kg|kwh|dollars?)','לחסוך|חוסך|חיסכון|חסכון|לחסוך|להפחית|מפחית|מפחיתה|הפחתה|פחות|להוריד|לקצר|מקצר|לצמצם|להגדיל|מגדיל|משפר|מעלה|שיפור|מונע|חסכון|reduc\\w*|sav\\w*|prevent\\w*|lower\\w*|increas\\w*|cut\\w*|improv\\w*|lower|fewer|less|faster']
 ]}
];
const companies: [string, string, string][]=[
 ['AAPL','אפל','אייפון|איפון|אייפד|איפד|אפל|מקבוק|אפל ווטש|ויזן פרו|אוזניות|שעון חכם|סמארטפון|משקפיים|טלפון|apple|iphone|ipad|macbook|vision pro|smartphone|airpods|headset'],
 ['NVDA','אנבידיה','אנבידיה|אנווידיה|אינבידיה|מעבד(?:ים)?|שבב(?:ים)?|כרטיסי מסך|כרטיס מסך|גרפיקה|זיכרון|מחשוב|שרת(?:ים)?|nvidia|graphics|gpu[s]?|chip[s]?|processor[s]?|data cent(?:er|re)[s]?'],
 ['TSLA','טסלה','טסלה|רכב(?:ים)?|משאית|מכונית|טעינה|סולל(?:ה|ות)|אוטונומי(?:ת|ים)?|הגה|tesla|charg\\w*|batter(?:y|ies)|electric vehicle[s]?|car[s]?|self driving|autonomous vehicle[s]?'],
 ['MSFT','מיקרוסופט','מיקרוסופט|חלונות|אופיס|ווינדוס|אקסבוקס|וורד|אקסל|ענן|אזור|מחשב|משחקים|מסמכים|microsoft|azure|windows|office|xbox|cloud|office 365|excel|documents?'],
 ['AMZN','אמזון','אמזון|משלוח(?:ים)?|מחסנ(?:ים)?|מחסן|קמעונאות|חנות|חנויות|מסחר|קניות|קינדל|קורא ספרים|ענן|amazon|aws|shipping|deliver\\w*|warehouse[s]?|logistics|ecommerce|kindle|cloud|retail'],
 ['GOOGL','אלפאבית / גוגל','אלפאבית|גוגל|אנדרואיד|חיפוש|מפות|יוטיוב|וידאו|פיקסל|פרסום|תוצאות חיפוש|alphabet|google|android|youtube|waymo|search|maps|video|pixel|ads']
];
const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\u0591-\u05BD\u05BF-\u05C7]/g,'').replace(/[`׳’‘]/g,"'").replace(/[-־–—_]/g,' ').replace(/\s+/g,' ').trim();
const words=(s:string)=>s.match(/[\p{L}\p{N}]+/gu)||[];
const parsePatterns=(source:string)=>source.split(/\|(?![^()]*\))/g).map(p=>new RegExp('(?:^|[^\\p{L}\\p{N}])'+(/^[א-ת]/.test(p)?'(?:ו?[בלמכש]?[ה]?|ו?מ?ה?)':'')+'(?:'+p+')(?![\\p{L}\\p{N}])','u'));
const matches=(list:RegExp[],t:string)=>list.some(rx=>rx.test(t));
const hints={
 product:parsePatterns('מכשיר(?:ים)?|מוצר(?:ים)?|שבב(?:ים)?|טלפון|אפליקציה|משקפיים|שעון|עדשה|חייש(?:ן|נים)|מסך|מערכת|מנוע|רכב|מודל|רובוט|מטען|סולל(?:ה|ות)|תוכנה|device[s]?|chip[s]?|app|glasses|watch|lens|display|platform|system|engine|vehicle|model|robot[s]?|battery|software'),
 mighty:parsePatterns('הולוגר\\p{L}*|קוונט\\p{L}*|ביוני\\p{L}*|היתוך גרעיני|ביו מחשוב|נויר\\p{L}*|ממשק מוח|מוח מחשב|מציאות מעורבת|חומרים מתכנתים|מחשוב אופטי|שבב אופטי|רובוטיקה רכה|תודעה|כוח מחשבה|תקשורת מוחית|hologra\\w*|quantum|bionic|neural interface|brain computer|mind controlled|thought controlled|nuclear fusion|mixed reality|photonic|soft robotics|programmable materials|optical computing'),
 brain:parsePatterns('מוח|למוח|מהמוח|מוחי|מחשבות|brain|thought[s]?|neural'),
 chip:parsePatterns('שבב(?:ים)?|ממשק|נוירו\\p{L}*|אלקטרודות|chip[s]?|implant[s]?|interface|electrode[s]?'),
 future:parsePatterns('אוטונומי\\p{L}*|תלת ממד\\p{L}*|מציאות רבודה|תאום דיגיטלי|אנרגיה מתחדשת|הולוגרמה|מכונית מעופפת|בחלל|לוויין|הקרנה באוויר|רובוטים שיתופיים|ללא נהג|מחשוב קצה|בינה מלאכותית יוצרת|בזמן אמת|autonomous|3d|augmented reality|digital twin|flying car|satellite|generative ai|edge computing|driverless'),
 change:parsePatterns('ראשונ(?:ה|ים|ות)?|בלי|ללא|במקום|בניגוד|שונה|שילוב|מחבר|משלב\\p{L}*|הופך|ממיר|יוצר|מקרין|מייצר|first|without|unlike|rather than|instead|combines?|converts?|projects?|turns?|pairs?'),
 link:parsePatterns('באמצעות|בעזרת|כדי|על ידי|מבוסס|מאפשר|נועד|שעובד|מקרין|מזהה|מתרגם|מנתח|מחבר|מציג|מעריך|using|powered by|so that|makes it possible|lets|enables?|through|detects?|projects?|translates?|analy[sz]es?'),
 generic:parsePatterns('חדש(?:ה|ים|ות)?|משופר\\p{L}*|מהיר(?:ה|ים|ות)?|זול(?:ה|ים|ות)?|גדול(?:ה|ים|ות)?|מגניב|טוב יותר|new|improved|faster|cheaper|bigger|cooler|better'),
 benefit:parsePatterns('חוסך|לחסוך|חיסכון|מקל|מנגיש|נגישות|חיסול|לפתור|פותר|מקטין|מקצר|מפחית|להפחית|יותר בטוח|מסייע|עוזר|save\\w*|reduc\\w*|solv\\w*|helps?|accessib\\w*|safer|enables?|makes .* easier')
};
const rubrics=spec.map(r=>({...r,checks:r.checks.map(([label,points,...tests])=>({label,points,tests:tests.map(parsePatterns)}))}));
const definitions=[['יצירתיות','נסה להציע שינוי שהחברה עוד לא מזוהה איתו, ולא רק גרסה חדשה של מוצר קיים.'],['בהירות','נסה להסביר במשפט אחד מה המוצר עושה ואיך הוא עובד.'],['עתידנות','נסה לתאר יכולת חדשה, לא רק שדרוג רגיל.'],['טכנולוגיה','נסה לציין טכנולוגיה או רכיב ולהסביר מה הוא עושה.'],['יזמות','נסה לציין מי ישתמש במוצר, איזו בעיה הוא פותר או מי ישלם.']];
function marketDay(now=new Date()){
 const triggerDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
const part=(t:Intl.DateTimeFormatPartTypes)=>Number(triggerDate.find(p=>p.type===t)?.value);
const day=Math.round((Date.UTC(part('year'),part('month')-1,part('day'))-Date.UTC(2026,11,22))/86400000);
const featured=companies[((day%companies.length)+companies.length)%companies.length];

const dailyMood=(98+(((day+2)%5)+5)%5)/100;
 return {ticker:featured[0],name:featured[1],patterns:parsePatterns(featured[2]),mood:dailyMood};
}
const benchmark=350;
const format=new Intl.NumberFormat('en-US');
const pct=(value:number)=>Math.min(100,Math.round(value/benchmark*100));
const limiter=[1,1/3,.22];
const money=(n:number,showPlus=false)=>`${n<0?'−':n>0&&showPlus?'+':''}$${format.format(Math.abs(n))}`;
const similarity=(a:SignalSample,b:SignalSample)=>{
 if(a.key===b.key)return 1;
 const smaller=a.set.size<b.set.size?a.set:b.set,bigger=a.set.size<b.set.size?b.set:a.set;
 if(!smaller.size)return 0;
 let common=0;for(const t of smaller) if(bigger.has(t))common++;
 return common/(a.set.size+b.set.size-common);
};
function evaluate(raw:string,companyPatterns=marketDay().patterns){
 const t=normalize(raw), w=words(t), set=new Set(w), key=w.join(' ');
 const hit=(h:keyof typeof hints)=>matches(hints[h],t), relevant=matches(companyPatterns,t);
 const [biz,tech,edge]=rubrics.map(r=>r.checks.map(c=>c.tests.every(g=>matches(g,t))?c.points:0));
 const product=hit('product')||relevant, mighty=hit('mighty')||(hit('brain')&&hit('chip')), future=hit('future'), diff=hit('change'), explained=hit('link')||(tech[1]>0), benefit=hit('benefit')||(edge[3]>0), distinct=!!edge[0]||!!edge[1]||!!edge[2];
 const shortAndSpecific=product&&set.size>=3&&set.size<=14&&(mighty||future||explained);
 const soup=w.length>=8&&(set.size/w.length<.50||!/[.!?;,:\u05f4]/u.test(raw)&&w.length>=30&&!explained);
 const generic=!mighty&&!future&&!distinct&&!tech.some(Boolean)&&hit('generic');
 let factors=[
  mighty&&product?20:Math.min(20,(future&&product?10:0)+(distinct?9:0)+(diff?5:0)+(explained&&product?5:0)),
  shortAndSpecific?15+(explained?5:0):Math.min(20,(product?5:0)+(explained?9:0)+(benefit?4:0)+(set.size>=6&&set.size<=45?2:0)),
  mighty?20:Math.min(20,(future?15:0)+(tech[0]?4:0)+(diff&&product?2:0)),
  mighty&&product?20:Math.min(20,(future?8:0)+(tech[0]?8:0)+(tech[1]?5:0)+(tech[2]?4:0)+(tech[3]?3:0)+(product&&explained?3:0)),
  Math.min(20,(relevant&&product?5:0)+(biz[0]?4:0)+(biz[1]?4:0)+(biz[2]?4:0)+(biz[3]?3:0)+(benefit?3:0))
 ];
 if(soup)factors=factors.map(x=>Math.floor(x*.48));
 if(generic)factors[0]=Math.min(factors[0],2);
 const rawScore=factors.reduce((a,b)=>a+b,0);
 const score=relevant?rawScore:Math.min(34,rawScore);
 const signals:string[]=[];
 if(mighty&&product)signals.push('מוצר עם טכנולוגיה עתידנית');else if(future)signals.push('יכולת עתידנית');
 if(distinct)signals.push('בידול מול פתרון קיים');
 if(explained)signals.push('הסבר על אופן הפעולה');else if(shortAndSpecific)signals.push('תיאור קצר וממוקד');
 if(tech[0]&&!mighty)signals.push('שיטה טכנולוגית');
 if(biz[0])signals.push('קהל יעד');if(biz[2])signals.push('מודל הכנסות');if(benefit)signals.push('תועלת ברורה');
 return {key,set,factors,score,signals,relevant,generic,soup};
}
function transition(raw:string,history:PreviousPitch[],mood:number,companyPatterns=marketDay().patterns){
 const item=evaluate(raw,companyPatterns);
 const near=history.filter(h=>similarity(h,item)>=.76);
 const prior=near.reduce((v,h)=>Math.max(v,h.rawScore),-1);
 const repeat=near.length>0;
 const score=repeat?Math.max(0,Math.min(item.relevant?100:34,15+2*(item.score-prior))):item.score;
 const before=history[history.length-1]?.price||0;
 const move=Math.round((score-35)*(10/3)*limiter[history.length]*mood);
 const price=Math.max(0,Math.min(benchmark,before+move));
 return {...item,rawScore:item.score,score,repeat,gain:price-before,price};
}

export { marketDay, benchmark, pct, money, definitions, format, words, transition };
