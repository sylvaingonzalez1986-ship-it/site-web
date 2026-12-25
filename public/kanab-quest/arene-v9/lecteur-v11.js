const stamp11=t=>Math.floor(t/60000)+':'+String(Math.floor(t/1000)%60).padStart(2,'0');
const load11=url=>new Promise(resolve=>{
 if(!url)return resolve(null);
 const img=new Image();let done=false;
 const finish=x=>{if(done)return;done=true;clearTimeout(timer);img.onload=img.onerror=null;resolve(x)};
 const timer=setTimeout(()=>finish(null),5500);
 img.decoding='async';img.onload=()=>finish(img);img.onerror=()=>finish(null);img.src=url;
});
function player11(a,i){
 const s=Array.from(String(a.name||'').replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'').trim());
 return s.length?s.slice(0,12).join('')+(s.length>12?'…':''):'Joueur '+(i+1)
}
export function mountDuel({match:m,art,portraits,scene,KQ,onClose,date='',manual=false}){
 const D=director11(KQ),{duration,clips}=D.timeline(m);
 const names=[m.a,m.b].map(player11);
 if(names[0]===names[1]){names[0]+=' · A';names[1]+=' · B'}
 const env={m,names,date,images:{cards:{},players:[]},clock:0};
 const root=document.createElement('div'),lastFocus=document.activeElement;
 root.id='kq-pvp11';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
 root.setAttribute('aria-label','Duel du championnat');
 const shadow=root.attachShadow({mode:'open'});
 shadow.innerHTML=`<style>
 :host{all:initial;position:fixed;inset:0;display:block;isolation:isolate;z-index:2147483645;background:#052326;color:#fff4d1;font:700 15px S,system-ui,sans-serif;overscroll-behavior:contain}
 *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
 canvas{width:100%;height:100%;display:block;touch-action:manipulation}
 button{background:#031e21d4;color:#fff4ce;font:inherit;border:1px solid #fff0b94f;border-radius:22px;min-width:44px;min-height:44px;padding:0 12px;cursor:pointer;touch-action:manipulation}
 button:active{transform:translateY(2px)}button:focus-visible{outline:3px solid #51ffc9}
 button[data-v11=close]{position:absolute;top:max(6px,env(safe-area-inset-top));right:max(6px,env(safe-area-inset-right));font:25px/1 system-ui;padding:0}
 .rail{position:absolute;bottom:0;left:0;right:0;display:flex;gap:7px;align-items:center;justify-content:center;padding:7px 8px max(5px,env(safe-area-inset-bottom));background:linear-gradient(transparent,#041719c9)}
 .rail span{font-size:12px;white-space:nowrap;max-width:35vw}
 .rail button{font-size:14px;min-width:70px}
 .rail button:last-child{background:#ffd36b;color:#042326}
 .track{position:absolute;bottom:0;left:0;width:100%;height:3px;background:#ffc95c;transform-origin:left center}
 .silent{opacity:0;pointer-events:none}
 .silent:focus-within{opacity:1;pointer-events:auto}
 .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(100%)}
 .wait{position:absolute;top:50%;left:0;width:100%;text-align:center}
 [hidden]{display:none}
 @media(max-width:365px){.rail .elapsed{display:none}}
 @media(prefers-reduced-motion:no-preference){.rail{transition:opacity .15s ease}}
 </style><canvas aria-hidden="true"></canvas><div class="wait" role="status">Préparation du duel…</div>
 <div class="sr" aria-live="polite"></div><button data-v11="close" type="button" aria-label="Fermer le duel">×</button>
 <div class="rail" hidden><button type="button" data-v11="pause">Pause</button><span class="elapsed"></span><button type="button" data-v11="next">Suite</button></div><div class="track"></div>`;
 document.body.appendChild(root);
 const el=q=>shadow.querySelector(q),canvas=el('canvas'),ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx){root.remove();throw Error('Canvas indisponible')}
 const close=el('[data-v11=close]'),pause=el('[data-v11=pause]'),next=el('[data-v11=next]'),rail=el('.rail'),live=el('.sr'),track=el('.track');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const abort=new AbortController(),listen=(el,k,fn)=>el.addEventListener(k,fn,{signal:abort.signal});
 let running=false,gone=false,loaded=false,cursor=0,raf=0,idx=-1,width=0,height=0,ratio=1,now=0,hide=0;
 function resize(){
  width=canvas.clientWidth||402;height=canvas.clientHeight||874;
  ratio=manual?3:Math.min(devicePixelRatio||1,2.5,Math.sqrt(2350000/(width*height)));
  canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
  ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
  if(loaded&&!gone)draw(cursor);
 }
 function speak(s){
  const n=s.at+1;
  if(s.kind==='intro')return names.join(' contre ');
  if(s.kind==='end')return m.winner===0?'Match nul':(names[m.winner===1?0:1]==='Toi'?'Tu remportes le duel.':names[m.winner===1?0:1]+' remporte le duel.');
  if(s.kind==='scores')return KQ.stages[s.at][0]+'. '+[m.log[s.at].a,m.log[s.at].b].map((p,j)=>names[j]+' · '+p.total.map((v,i)=>KQ.axes[i]+' '+v).join(', ')).join('. ');
  if(s.kind==='botte')return (s.side==='both'?names.join(' et '):names[s.side])+' · '+KQ.C[s.id][0];
  return s.kind==='jury'?'Le jury':n+' sur 6. '+KQ.stages[s.at][0];
 }
 function draw(ms){
  if(gone||!loaded)return;
  cursor=Math.min(duration,Math.max(0,ms));
  const k=clips.findIndex(s=>cursor<s.start+s.length),a=k<0?clips.length-1:k;
  const s=clips[a],hold=cursor>=duration||reduced.matches&&!manual;
  env.clock=cursor;
  D.paint(ctx,width,height,env,s,hold?s.length*.90:cursor-s.start,hold);
  if(idx!==a){
   live.textContent=speak(s);idx=a;
   next.textContent=a===clips.length-1?'Fermer':'Suite';
  }
  track.style.transform='scaleX('+cursor/duration+')';
  el('.elapsed').textContent=stamp11(cursor)+' / '+stamp11(duration);
 }
 function controls(){
  clearTimeout(hide);rail.classList.remove('silent');
  pause.textContent=running?'Pause':'Continuer';pause.hidden=idx===clips.length-1&&!running||reduced.matches;
  if(running)hide=setTimeout(()=>rail.classList.add('silent'),1350)
 }
 function tick(ts){
   if(!running||gone)return;
   const delta=now?ts-now:0;now=ts;draw(cursor+Math.max(0,Math.min(135,delta)));
   if(cursor>=duration){setRunning(false);return}
   raf=requestAnimationFrame(tick)
 }
 function setRunning(value){
   cancelAnimationFrame(raf);now=0;
   running=!!(value&&loaded&&!manual&&!reduced.matches&&cursor<duration&&!gone&&!document.hidden);
   if(running)raf=requestAnimationFrame(tick);
   controls()
 }
 function destroy(){
  if(gone)return;
  gone=true;running=false;cancelAnimationFrame(raf);clearTimeout(hide);abort.abort();observer?.disconnect();
  root.remove();canvas.width=canvas.height=1;
  if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true})
 }
 function exit(){if(gone)return;destroy();onClose?.()}
 function advance(){
   if(!loaded)return;
   if(idx>=clips.length-1)return exit();
   const to=clips[idx+1];draw(to.start+(running?0:to.length*.86));now=0;controls()
 }
 function toggle(){if(!loaded)return;if(reduced.matches)return advance();setRunning(!running)}
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
 if(!manual)observer?.observe(root);
 listen(close,'click',exit);listen(pause,'click',toggle);listen(next,'click',advance);
 listen(canvas,'click',()=>{if(!running||reduced.matches||!rail.classList.contains('silent'))toggle();else controls()});
 listen(document,'visibilitychange',()=>{if(document.hidden)setRunning(false)});
 listen(reduced,'change',()=>{setRunning(false);draw(cursor)});
 listen(window,'resize',resize);
 listen(root,'keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();exit()}
   if(e.key==='ArrowRight'){e.preventDefault();advance()}
   if(e.key==='Tab'){
    const buttons=[close,...[pause,next].filter(b=>!b.hidden&&!rail.hidden)],i=buttons.indexOf(shadow.activeElement);
    e.preventDefault();buttons[(i+buttons.length+(e.shiftKey?-1:1))%buttons.length].focus({preventScroll:true});controls()
   }
 });
 resize();close.focus({preventScroll:true});
 const ids=new Set(m.log.flatMap(e=>[e.a,e.b].flatMap(a=>[a.id,a.extra].filter(Boolean))));
 const ready=Promise.all([
  ...[m.a,m.b].map(async(p,j)=>env.images.players[j]=await load11(portraits[p.buddie])),
  ...Array.from(ids,async id=>env.images.cards[id]=await load11(art[id])),
  load11(scene).then(pic=>env.images.table=pic),load11(FARM11).then(pic=>env.images.farm=pic),
  ...['800 28px Baloo','700 18px S'].map(f=>document.fonts?.load(f).catch(()=>null))
 ]).then(()=>{
   if(gone)return;
   el('.wait').hidden=true;rail.hidden=false;loaded=true;draw(0);setRunning(true)
 });
 return {destroy,ready,...(manual?{draw,duration,clips,canvas,images:env.images}:{})};
}
