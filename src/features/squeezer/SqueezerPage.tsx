import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { useLanguage } from '@/context/languageContext';
import { copyFor, type SqueezerCopy } from './copy';
import './squeezer.css';
import coilArt from './coil.svg';
import { marketDay, pct, money, format, words, transition } from './engine';

type Pitch = ReturnType<typeof transition>;
type Featured = ReturnType<typeof marketDay>;
const edge = (p:number) => String(p).padStart(2,'0');
const motion = (name:string) => typeof window !== 'undefined' && window.matchMedia(name).matches;

function Icon({name,size=20}:{name:string,size?:number}) {
 const paths:Record<string,string> = {
  up:'M3 18l7-7 4 3 7-9m-6 0h6v6', bolt:'m13 2-9 12h7l-1 8 10-12h-7z', repeat:'M4 4v6h6M4 10a8 8 0 1 1 0 5', close:'m6 6 12 12M18 6 6 18', target:'M12 2v4m0 12v4M2 12h4m12 0h4m-2-0a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z', trophy:'M8 3h8v6a4 4 0 0 1-8 0zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v5m-4 3h8m-6-3h4', chevron:'M15 4l-8 8 8 8', help:'M9 8a3 3 0 0 1 6 0c0 2-3 2.5-3 5m0 3v.2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', lock:'M6 11h12v9H6zm2 0V8a4 4 0 0 1 8 0v3', layers:'m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5'
 };
 return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true"><path d={paths[name]} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function Chart({rows,phase,eventKind,copy,ceiling}:{rows:Pitch[],phase:number,eventKind:string,copy:SqueezerCopy,ceiling:number}) {
 const el = useRef<HTMLCanvasElement>(null);
 const latest = useRef({rows,phase,eventKind,copy,ceiling});
 latest.current={rows,phase,eventKind,copy,ceiling};
 const draw=()=>{
  const canvas=el.current;
  if(!canvas)return;
  const ctx=canvas.getContext('2d'),r=canvas.getBoundingClientRect();
  if(!ctx||!r.width||!r.height)return;
  const {rows:data,phase:t,eventKind:kind,copy:labels,ceiling:max}=latest.current;
  const w=r.width,h=r.height,dpr=Math.min(globalThis.devicePixelRatio||1,3);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const left=w<400?30:34,right=w-14,top=12,bottom=h-23;
  const x=(i:number)=>left+(right-left)*i/3, y=(v:number)=>bottom-v/max*(bottom-top);
  const compact=w<400;
  const mono='ui-monospace, SFMono-Regular, Consolas, monospace';
  ctx.font=`10px ${mono}`;ctx.textBaseline='middle';ctx.textAlign='right';
  for(const n of (compact?[1,.5,0]:[1,.8,.6,.4,.2,0]).map(f=>Math.round(f*max))){
   const yy=y(n);ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(right,yy);ctx.strokeStyle=n===0?'#53618d':'#26334e';ctx.stroke();
   ctx.fillStyle='#a9b6d9';ctx.fillText(String(n),left-8,yy);
  }
  for(let i=0;i<4;i++){
   const xx=x(i);ctx.strokeStyle='#28334d';ctx.beginPath();ctx.moveTo(xx,top);ctx.lineTo(xx,bottom);ctx.stroke();
   ctx.fillStyle='#a9b6d9';ctx.font=i?`10px ${mono}`:'10px Arial, sans-serif';ctx.textAlign=i===3?'right':'center';ctx.fillText(i?edge(i):labels.opening,xx,bottom+14);
  }
  const points:{x:number,y:number,price:number}[]=[{x:left,y:bottom,price:0}];
  data.forEach((a,i)=>{
   const f=i===data.length-1?t:1,before=points[i].price, price=before+(a.price-before)*f;
   points.push({x:x(i+f),y:y(price),price});
  });
  const last=points[points.length-1],latestGain=data[data.length-1]?.gain??0;
  const tone=latestGain<0?'#ff82b4':latestGain>0?'#a7ffce':'#a6cfff';
  if(data.length){
   const g=ctx.createLinearGradient(0,top,0,bottom);
   g.addColorStop(0,'#6368ff68');g.addColorStop(.52,'#4cd6ff49');g.addColorStop(1,'#477be012');
   ctx.beginPath();points.forEach((a,i)=>i?ctx.lineTo(a.x,a.y):ctx.moveTo(a.x,a.y));ctx.lineTo(last.x,bottom);ctx.lineTo(left,bottom);ctx.closePath();ctx.fillStyle=g;ctx.fill();
   ctx.lineJoin='round';ctx.lineCap='round';
   points.slice(1).forEach((a,i)=>{
    const before=points[i],gain=data[i].gain;
    const stroke=ctx.createLinearGradient(before.x,before.y,a.x===before.x?a.x+1:a.x,a.y);
    const [start,finish]=gain<0?['#fdacdc','#ff6198']:gain>0?['#56bdff','#9bffcc']:['#889cff','#abbffc'];
    stroke.addColorStop(0,start);stroke.addColorStop(1,finish);
    ctx.beginPath();ctx.moveTo(before.x,before.y);ctx.lineTo(a.x,a.y);ctx.strokeStyle=stroke;ctx.lineWidth=2.8;ctx.shadowColor=finish;ctx.shadowBlur=10;ctx.stroke();ctx.shadowBlur=0;
   });
   ctx.lineWidth=1;ctx.setLineDash([3,4]);ctx.strokeStyle=latestGain<0?'#ff7cb476':'#7cddff62';ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(last.x,bottom);ctx.stroke();ctx.setLineDash([]);
   points.slice(0,-1).forEach(a=>{ctx.beginPath();ctx.arc(a.x,a.y,2.7,0,Math.PI*2);ctx.fillStyle='#8fddff';ctx.fill();});
   if(kind==='down'&&t>=1){
    const peak=points.reduce((a,b)=>a.price>=b.price?a:b);
    ctx.beginPath();ctx.arc(peak.x,peak.y,6,0,Math.PI*2);ctx.lineWidth=1.6;ctx.strokeStyle='#baffc5';ctx.stroke();
   }
  }
  const halo=ctx.createRadialGradient(last.x,last.y,2,last.x,last.y,26);
  halo.addColorStop(0,`${tone}bf`);halo.addColorStop(.33,`${tone}51`);halo.addColorStop(1,`${tone}00`);
  ctx.beginPath();ctx.arc(last.x,last.y,26,0,Math.PI*2);ctx.fillStyle=halo;ctx.fill();
  if(data.length&&t>0&&t<1){
   const radius=8+16*t;
   ctx.beginPath();ctx.arc(last.x,last.y,radius,0,Math.PI*2);ctx.lineWidth=1.4;
   ctx.strokeStyle=tone;ctx.globalAlpha=.45*(1-t);ctx.stroke();ctx.globalAlpha=1;
  }
  ctx.beginPath();ctx.arc(last.x,last.y,4.3,0,Math.PI*2);ctx.fillStyle=tone;ctx.fill();
  canvas.dataset.ready='yes';
 };
 useLayoutEffect(draw,[rows,phase,eventKind,copy,ceiling]);
 useEffect(()=>{
  if(!el.current||typeof ResizeObserver==='undefined')return;
  const ro=new ResizeObserver(draw);ro.observe(el.current);return()=>ro.disconnect();
 },[]);
 const label=copy.chartDescription(rows.map(r=>format.format(r.price)));
 return <><canvas className="sq-canvas" role="img" aria-label={label} ref={el}/><svg className="sq-chart-fallback" aria-hidden="true" viewBox="0 0 380 110" preserveAspectRatio="none"><path d="M30 13H363M30 48H363M30 85H363M30 13V85M141 13V85M252 13V85M363 13V85" fill="none" stroke="#344367" strokeWidth="1"/><circle cx="30" cy="85" r="10" fill="#77bfff44"/><circle cx="30" cy="85" r="4" fill="#a6cfff"/><g fill="#a9b6d9" fontFamily="monospace" fontSize="9"><text x="2" y="16">{ceiling}</text><text x="2" y="51">{Math.round(ceiling/2)}</text><text x="14" y="87">0</text><text x="134" y="100">01</text><text x="245" y="100">02</text><text x="352" y="100">03</text></g></svg></>;
}
function Feedback({row,company,copy}:{row:Pitch;company:string;copy:SqueezerCopy}){
 const found=row.signals.map(copy.signal).join(', ');
 const total=row.factors.reduce((a,b)=>a+b,0);
 let why=row.revision?copy.revision:row.repeat?copy.repeat:!row.relevant?copy.offCompany:row.soup?copy.keywords:found?copy.detected(found):copy.noDetails;
 if(row.score!==total)why+=` ${copy.adjusted(total)}`;
 if(!row.gain)why+=row.score<35?` ${copy.floor}`:row.score===35?` ${copy.neutral}`:'';
 const tip=!row.relevant?copy.relate(company):row.repeat&&!row.revision?copy.newAngle:row.factors.every(v=>v===20)?copy.maximum:copy.factors[row.factors.indexOf(Math.min(...row.factors))][1];
 return <div className="sq-feedback" id="sq-feedback">
  <div className="sq-feedback-head"><h3>{copy.why}</h3><bdi dir="ltr" aria-label={copy.score(row.score)}>{row.score}<span> / 100</span></bdi></div>
  <div className="sq-rubric">{copy.factors.map(([title],i)=><div className="sq-factor" key={title}><span>{title}</span><bdi dir="ltr">{row.factors[i]}<em>/20</em></bdi><div aria-hidden="true"><i style={{width:`${row.factors[i]*5}%`}}/></div></div>)}</div>
  <p>{why}</p><p className="sq-suggestion">{tip}</p>
 </div>;
}
export default function SqueezerPage(){
 const {language,dir}=useLanguage();
 const copy=copyFor(language);
 const [featured,setFeatured]=useState<Featured>(()=>marketDay());
 const [history,setHistory]=useState<Pitch[]>([]);
 const [phase,setPhase]=useState(1);
 const [idea,setIdea]=useState('');
 const [error,setError]=useState(false);
 const [busy,setBusy]=useState(false);
 const [status,setStatus]=useState<{turn:number;price:number;gain:number}|'reset'|null>(null);
 const [rulesOpen,setRulesOpen]=useState(false);
 const hold=useRef(false),timer=useRef(0),rules=useRef<HTMLDialogElement>(null),editor=useRef<HTMLTextAreaElement>(null),desk=useRef<HTMLElement>(null),result=useRef<HTMLHeadingElement>(null),top=useRef<HTMLElement>(null);
 const company=copy.company(featured.ticker,featured.name);
 const last=history[history.length-1],count=history.length,attempt=busy?count:Math.min(count+1,3),closed=count===3&&!busy;
 const before=history[count-2]?.price||0;
 const price=last?Math.round(before+last.gain*phase):0;
 const peak=history.reduce((a,row,i)=>Math.max(a,(i===count-1&&busy)?price:row.price),0), peakPct=pct(peak,featured.ceiling),pricePct=pct(price,featured.ceiling);
 const record=!!last&&last.gain>0&&last.price>Math.max(0,...history.slice(0,-1).map(p=>p.price));
 const eventKind=!last?'idle':last.gain<0?'down':record?'peak':last.gain>0?'up':'flat';
 const previous=history[busy?count-2:count-1];
 const verdict=copy.verdict(peak,featured.ceiling);
 useEffect(()=>()=>cancelAnimationFrame(timer.current),[]);
 useEffect(()=>{if(closed){result.current?.focus({preventScroll:true});if(motion('(max-width: 760px)'))desk.current?.scrollIntoView({block:'start',behavior:'auto'});}},[closed]);
 function launch(){
  if(hold.current||closed||count>=3)return;
  const entered=idea.trim();
  if(!words(entered).some((w:string)=>/\p{L}/u.test(w))){setError(true);editor.current?.focus();return;}
  const r=transition(entered,history,featured.mood,featured.patterns);
  const next=[...history,r];
  const end=()=>{setPhase(1);setBusy(false);hold.current=false;setIdea('');setStatus({turn:next.length,price:r.price,gain:r.gain});};
  hold.current=true;setError(false);setBusy(true);setHistory(next);setPhase(0);
  if(motion('(prefers-reduced-motion: reduce)')){end();return;}
  if(motion('(max-width: 760px)')){editor.current?.blur();top.current?.closest(".sq-app")?.querySelector(".sq-market")?.scrollIntoView({block:'start',behavior:'auto'});}
  let start:number|undefined;
  const duration=r.gain>0?980:r.gain<0?690:430;
  const frame=(time:number)=>{
   if(start===undefined)start=time;
   const p=Math.min(1,(time-start)/duration);
   setPhase(p===1?1:r.gain<0?p<.60?1.24*p:0.744+(p-.60)*.64:1-Math.pow(1-p,2.8));
   if(p<1)timer.current=requestAnimationFrame(frame);else end();
  };
  timer.current=requestAnimationFrame(frame);
 }
 function restart(){
  cancelAnimationFrame(timer.current);hold.current=false;setFeatured(marketDay());setPhase(1);setBusy(false);setHistory([]);setIdea('');setError(false);setStatus('reset');
  top.current?.scrollIntoView({block:'start',behavior:'auto'});
  top.current?.focus({preventScroll:true});
 }
 function showRules(){rules.current?.showModal();setRulesOpen(true);}
 return <Layout showMarketTicker={false}><div className="container max-w-7xl py-2 sq-workspace">
  <section className="sq-app" aria-labelledby="sq-title" lang={language} dir={dir} data-testid="squeezer-game" data-running={busy?'yes':'no'}>
   <div className="sq-shell">
    <header className="sq-header" ref={top} tabIndex={-1}>
     <Link className="sq-brand-link" to="/career-lab"><Icon name="chevron" size={17}/>{copy.back}</Link>
     <button className="sq-quiet" type="button" onClick={showRules} aria-expanded={rulesOpen}><Icon name="help" size={15}/>{copy.rules}</button>
    </header>
    <section className="sq-hero" aria-labelledby="sq-title">
     <div className="sq-art" aria-hidden="true"><img src={coilArt} alt=""/></div>
     <div className="sq-hero-copy">
      <div className="sq-kicker"><span></span>{copy.stockGame} <bdi dir="ltr">/ 01</bdi></div>
      <h1 id="sq-title">{copy.heroLead} <em>{copy.heroEnd}</em></h1>
      <p>{copy.intro}</p>
     </div>
     <span className="sq-hero-code" dir="ltr" lang="en" aria-hidden="true">SQUEEZER<span>■</span></span>
    </section>
    <div className="sq-grid">
     <section className={`sq-market sq-panel ${eventKind==='peak'?'sq-bull':''} ${eventKind==='down'?'sq-bear':''}`} aria-labelledby="sq-market-title" data-event-kind={eventKind} data-busy={busy?'yes':'no'}>
      <div key={`flash-${count}`} className={`sq-flash ${count?eventKind:''}`} aria-hidden="true"/>
      <div className="sq-market-head">
       <div className="sq-company"><div className="sq-company-icon"><Icon name="layers" size={20}/></div><div><div className="sq-small">{copy.daily}</div><div className="sq-ticker"><bdi dir="ltr" id="sq-market-title">{featured.ticker}</bdi><span>{company}</span></div></div></div>
       <span className={`sq-session ${closed?'sq-closed':''}`}><i></i>{closed?copy.closed:copy.open}</span>
      </div>
      <div className="sq-quote-line">
       <div><div className="sq-quote" id="sq-quote"><bdi dir="ltr"><small>$</small>{format.format(price)}</bdi></div><span className="sq-small">{copy.simulated}</span></div>
       <div className="sq-impact" aria-live="off">
        {count>0&&<div className={`sq-move ${last.gain<0?'sq-loss':''}`}><bdi dir="ltr">{money(price-before,true)}</bdi></div>}
        {record&&<span key={`record-${count}`} className="sq-record"><Icon name="up" size={13}/>{busy?copy.jumping:copy.record}</span>}
        {!record&&last?.gain<0&&<span className="sq-record sq-loss">{busy?copy.selling:copy.falling}</span>}
       </div>
      </div>
      <div className="sq-chart"><span className="sq-scanline" aria-hidden="true"/><Chart rows={history} phase={phase} eventKind={eventKind} copy={copy} ceiling={featured.ceiling}/></div>
      <div className="sq-squeeze">
       <div className="sq-meter-label"><span>{copy.meter}</span><bdi dir="ltr" id="sq-meter">{pricePct}%</bdi></div>
       <div className="sq-meter-line" aria-hidden="true"><span style={{width:`${pricePct}%`}}/></div>
      </div>
      <div className="sq-attempts" aria-label={copy.three}>{[0,1,2].map(i=>{
       const row=history[i],active=i===attempt-1&&!closed,settled=!!row&&!(busy&&i===count-1);
       return <div key={i} className={`sq-attempt ${active?'sq-now':''} ${settled?'sq-done':''} ${row?.gain<0?'sq-loss':''}`} aria-current={active?'step':undefined}><span className="sq-index" dir="ltr">{edge(i+1)}</span><div><span>{copy.attempt(i+1)}</span><strong>{settled?<bdi dir="ltr">{money(row.gain,true)}</bdi>:active?copy.now:copy.waiting}</strong></div></div>;
      })}</div>
     </section>
     <section className="sq-desk sq-panel" ref={desk} aria-label={copy.desk}>
      <div className="sq-desk-head"><div className="sq-desk-tag"><Icon name={closed?'trophy':'bolt'} size={17}/>{closed?copy.summary:copy.desk}</div><bdi className="sq-step" dir="ltr" aria-label={closed?copy.done:copy.step(attempt)}>{edge(attempt)} <span>/ 03</span></bdi></div>
      {closed?<div className="sq-summary">
       <h2 ref={result} id="sq-result" tabIndex={-1}>{verdict}<span>.</span></h2>
       <div className="sq-final"><div><span>{copy.peakPrice}</span><bdi dir="ltr" id="sq-peak">{money(peak)}</bdi></div><div><span>{copy.peakMeter}</span><bdi dir="ltr" id="sq-peak-meter">{peakPct}%</bdi></div></div>
       <ol className="sq-ledger" aria-label={copy.ledger}>{history.map((a,i)=><li key={i}><span>{copy.attempt(i+1)} <i>·</i> <bdi dir="ltr">{a.score}/100</bdi></span><bdi dir="ltr" className={a.gain<0?'sq-loss':''}>{money(a.gain,true)}</bdi></li>)}</ol>
       <button type="button" className="sq-primary" id="sq-replay" onClick={restart}><Icon name="repeat" size={20}/>{copy.replay}</button>
      </div>:<div className="sq-editor-area">
       <h2><label htmlFor="sq-pitch">{copy.pitchTitle}</label></h2>
       <p className="sq-lead" id="sq-input-description">{copy.pitchHelp(company)}</p>
       <div className="sq-editor"><textarea ref={editor} id="sq-pitch" maxLength={500} dir="auto" value={idea} readOnly={busy} placeholder={copy.placeholder} aria-invalid={error||undefined} aria-describedby="sq-input-description" onChange={e=>{setIdea(e.currentTarget.value);setError(false);}} onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();launch();}}}/><div><span>{copy.inputLang}</span><bdi dir="ltr">{idea.length} / 500</bdi></div></div>
       {error&&<p className="sq-error" role="alert">{copy.invalid}</p>}
       <button type="button" className="sq-primary" id="sq-launch" onClick={launch} aria-disabled={busy||undefined}><Icon name="bolt" size={20}/>{busy?copy.reacting:copy.submit}<Icon name="chevron" size={15}/></button>
       {!previous&&<p className="sq-note">{copy.reminder}</p>}
      </div>}
      {previous&&<Feedback row={previous} company={company} copy={copy}/>}
     </section>
    </div>
    <footer className="sq-footer"><p><Icon name="lock" size={15}/>{copy.disclaimer}</p><span dir="ltr" lang="en">SQZ / MARKET SIM</span></footer>
   </div>
   <div className="sq-sr" role="status">{status==='reset'?copy.resetMessage:status?copy.announce(status.turn,status.price,status.gain):''}</div>
   <dialog ref={rules} className="sq-dialog" aria-labelledby="sq-rules-title" onClose={()=>setRulesOpen(false)}>
    <div className="sq-dialog-head"><h2 id="sq-rules-title">{copy.rules}</h2><button type="button" className="sq-quiet" aria-label={copy.close} onClick={()=>rules.current?.close()}><Icon name="close" size={20}/></button></div>
    <p>{copy.rulesIntro}</p>
    <ul>{copy.factors.map(([label,,rule])=><li key={label}><strong>{label}:</strong> {rule}</li>)}</ul>
    <p>{copy.rulesScore}</p><p>{copy.rulesMove}</p>
    <p><strong>{copy.meter}:</strong> {copy.rulesMeterStart}<bdi dir="ltr">{money(featured.ceiling)}</bdi>{copy.rulesMeterEnd}</p>
   </dialog>
  </section>
 </div></Layout>;
}
