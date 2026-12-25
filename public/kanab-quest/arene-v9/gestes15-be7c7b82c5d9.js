/* V15 · gestes de la table. Le moteur reste seul responsable du lancer et du score. */
(()=>{
 'use strict';
 if(window.KQTouch15)return;
 const media=matchMedia('(prefers-reduced-motion: reduce)');
 const shortened=()=>!!window.arene15Fast?.();
 const reduce=()=>document.documentElement.dataset.kqTableMotion==='reduced'||
   (document.documentElement.dataset.kqTableMotion!=='full'&&media.matches);
 const emit=(type,index=0)=>window.dispatchEvent(new CustomEvent('arene15:carreau',{detail:{type,index}}));
 const $=(node,sel)=>node?.querySelector(sel);
 const table=()=>document.querySelector('.play7');
 const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
 const {PI,sin,cos,min,max,abs}=Math;
 const mix=(a,b,u)=>a+(b-a)*u;
 const css=document.createElement('style');
 css.textContent=`
 @media (max-width:639px) and (max-height:748px){
  .table.play7>header.stage{min-height:51px;padding-block:2px}
  .table.play7>header.stage img{width:37px;height:37px}
  .table.play7 .hands.solo10 .self .cardBody .print{max-width:60px}
  .table.play7 .hands.solo10 .self button.showCard{grid-template-columns:24% 1fr;row-gap:3px}
  .table.play7 .hands.solo10 .self .summary7{gap:4px;padding-top:1px}
  .table.play7 .hands.solo10 .self .law{padding-top:2px}
  .table.play7 .hands.solo10 .self .sideLabel{padding-block:3px}
  .table.play7 .hands.solo10 .hand7.self{gap:2px;padding-bottom:3px}
  .table.play7 .hands.solo10{gap:1px}
  .table.play7 .playGrid{row-gap:3px}
 }
 @media (orientation:landscape) and (max-height:430px){
  .table.play7 .hands.solo10 .self .cardBody .print{max-width:57px}
  .table.play7 .hands.solo10 .self .sideLabel{padding-block:2px}
  .table.play7 .hands.solo10 .hand7.self{gap:3px;padding-bottom:3px}
  .table.play7 .hands.solo10{gap:2px}
 }
 .play7 .lane .dpos .cube.kq-air15{opacity:0!important}
 .play7 .lane .dpos .cube.kq-finger15{translate:0 -4px;scale:1.09;filter:drop-shadow(1px 5px 3px #41260376)}
 .play7 .hand7.self .showCard{position:relative}
 .play7 .hand7.self .print{transition:translate .16s ease-out,rotate .16s ease-out,filter .16s ease-out}
 .play7 .hand7.self .showCard:active .print,.play7 .hand7.self.kq-press15 .print{translate:1px -5px;rotate:-3deg;filter:drop-shadow(1px 5px 4px #39211077)}
 .kq-roll15{position:fixed;inset:0;pointer-events:none;z-index:1518;overflow:hidden}
 .kq-roll15 canvas{position:absolute;inset:0;width:100%;height:100%}
 .play7 .dieSide .hint.kq-hint15{color:#fff7d9;background:#082a27;border-radius:10px;box-shadow:inset 0 0 0 1px #eabc62;padding:3px 4px;line-height:1.12;font-size:clamp(11px,3.2vw,14px)}
 .play7 .dieSide .hint.kq-warning15{color:#ffd9c6;box-shadow:inset 0 0 0 1px #ffae83}
 .play7 .dieSide .hint.kq-ready15{color:#b4ffdc;box-shadow:inset 0 0 0 1px #65efb5}
 .play7 .lane.kq-row15{border-radius:8px;box-shadow:inset 0 0 0 1px #21846caa;background:#d6f1d7!important}
 .play7 .lane.kq-row15.kq-minus15{background:#ffdfbb!important;box-shadow:inset 0 0 0 1px #c96849aa}
 .play7 .lane.kq-row15.kq-even15{background:#fff0ce!important;box-shadow:inset 0 0 0 1px #bb985c99}
 .play7 .lane .after9.kq-score15{position:relative}
 .play7 .lane .after9.kq-score15::after{
  position:absolute;display:flex;align-items:center;justify-content:center;right:-1px;top:50%;transform:translateY(-50%);
  box-sizing:border-box;min-width:100%;width:max-content;padding:4px 5px 4px 6px;
  max-width:110px;border-radius:6px;content:attr(data-note15);background:#07584a;color:#fff4d8;
  white-space:pre;text-align:right;font:700 clamp(12px,3vw,15px)/1.18 S,sans-serif;
  letter-spacing:-.03em;pointer-events:none;box-shadow:0 1px 0 #031e20
 }
 .play7 .lane .after9.kq-score15{color:transparent!important;text-shadow:none!important}
 .play7 .lane .after9.kq-score15 small{visibility:hidden}
 .play7 .lane.kq-minus15 .after9.kq-score15::after{background:#873a24}
 .play7 .lane.kq-even15 .after9.kq-score15::after{background:#735527}
 .play7 .lane.kq-mark15 .dpos .cube{rotate:6deg;outline:2px solid #f3ba32}
 .play7 .showCard:has(.kq-choice15) :is(.print,.summary7,.law){visibility:hidden!important}
 .play7 .kq-choice15{position:absolute;inset:26px 4px 3px;box-sizing:border-box;border-radius:8px;display:grid;grid-template-rows:repeat(4,1fr);background:#0b3736;color:#ffefc9;z-index:8;pointer-events:none;container-type:size;padding:3px 6px 5px}
 .play7 .kq-choice15>span{display:grid!important;grid-template-columns:1.32fr .95fr .95fr .9fr;gap:3px;align-items:center;font:700 clamp(11px,min(3.92cqw,20cqh),16px)/1.02 B,sans-serif;text-align:right;background:none}
 .play7 .kq-choice15>span+span{border-top:1px solid #efffd827}
 .play7 .kq-choice15>span:first-child{color:#ffd277}
 .play7 .kq-choice15>span>span{color:inherit;white-space:nowrap;letter-spacing:0;font:inherit;line-height:inherit;text-transform:none;text-shadow:none}
 .play7 .kq-choice15>span>span:first-child{text-align:left}
 .play7 .kq-choice15 .kq-neg15{color:#ffb48e}
 .play7 .kq-choice15 .kq-pos15{color:#89fac4}
 .play7 .kq-choice15>span>span:last-child{padding-right:3px}
 .play7 .kq-choice15 .kq-name15{text-align:center}
 #kq118 .kq-panel.kq-small15{padding:7px;display:grid;grid-template-columns:minmax(0,1fr);gap:0;max-height:120px}
 #kq118 .kq-panel.kq-small15 .kq-trim{display:none}
 #kq118 .kq-panel.kq-small15 .kq-lines{gap:4px;grid-template-columns:1fr 1fr;align-items:center;justify-items:center}
 #kq118 .kq-panel.kq-small15 .kq-note{font-size:11px;grid-column:span 2;text-align:center}
 #kq118 .kq-panel.kq-small15 .kq-note strong{display:inline-block;margin:0 4px 0 0;font-size:14px}
 #kq118 .kq-panel.kq-small15 .kq-cost{display:none}
 #kq118 .kq-panel.kq-small15 .kq-current{font-size:18px}
 #kq118 .kq-panel.kq-small15 em{font-size:11px}
 html[data-kq-table-motion=reduced] .play7 .print,html[data-kq-table-motion=reduced] .play7 .cube.kq-finger15,
 html[data-kq-table-motion=reduced] .play7 .lane .dpos .cube{transition:none!important;translate:none!important;scale:none!important}
 html[data-kq-table-motion=reduced] #kq118 .kq-lines{animation:none!important}
 @media(prefers-reduced-motion:reduce){
  html:not([data-kq-table-motion=full]) .play7 .print,html:not([data-kq-table-motion=full]) .play7 .cube.kq-finger15{transition:none!important;translate:none!important;scale:none!important}
 }
 `;
 document.head.appendChild(css);
 function anim(el,keyframes,duration,delay=0,easing='cubic-bezier(.15,.72,.24,1)'){
  if(!el?.animate||reduce())return;
  const scale=shortened()?.48:1;
  return el.animate(keyframes,{duration:duration*scale,delay:delay*scale,easing,fill:'backwards'})
 }
 let flight=null,hintReset=null,raised=null,tilt=null,introSeen=false,markVersion15=0;
 function stopFlight(){
  if(!flight)return;
  const f=flight;flight=null;
  cancelAnimationFrame(f.raf);
  f.layer.remove();
  for(const node of f.nodes)node.classList.remove('kq-air15')
 }
 function release(){
  raised?.classList.remove('kq-finger15');raised=null;
  tilt?.classList.remove('kq-press15');tilt=null
 }
 function stop(){
  stopFlight();release();
  if(hintReset)hintReset()
 }
 function hint(text,tone='',ms=1440){
  if(hintReset)hintReset();
  const el=$(table(),'.dieSide .hint');
  if(!el||!text)return;
  const prior=[...el.childNodes];
  el.textContent=text;el.classList.add('kq-hint15');
  if(tone)el.classList.add('kq-'+tone+'15');
  const id=setTimeout(()=>reset(),ms);
  function reset(){
   clearTimeout(id);if(hintReset===reset)hintReset=null;
   if(!el.isConnected)return;
   el.classList.remove('kq-hint15','kq-ready15','kq-warning15');
   if(el.textContent===text)el.replaceChildren(...prior)
  }
  hintReset=reset
 }
 function glow(node,color='#ffd469',d=455,delay=0){
  if(!node||reduce())return;
  const before=getComputedStyle(node).boxShadow;
  anim(node,[{boxShadow:before},{offset:.22,boxShadow:'0 0 19px '+color+'84, inset 0 0 0 2px '+color+'de, inset 0 0 12px '+color+'60'},{boxShadow:before}],d,delay)
 }
 function tint(){
  const v=document.documentElement.style.getPropertyValue('--kq15-dice-color').trim();
  window.KQTouch15.tint=/^#[0-9a-f]{6}$/i.test(v)?[1,3,5].map(i=>parseInt(v.slice(i,i+2),16)):null
 }
 function compact(_,panel,rows,h){
   if(!panel||!rows?.length)return false;
   const a=rows[0].getBoundingClientRect(),b=rows.at(-1).getBoundingClientRect();
   const top=a.top-6,below=innerHeight-b.bottom-6,fromTop=top>=below;
   const w=min(innerWidth-10,max(266,a.width+8));
   const y=max(65,min(104,fromTop?top:below)-6);
   panel.hidden=false;panel.classList.add('kq-small15');
   Object.assign(panel.style,{left:clamp(h.left,5,innerWidth-w-5)+'px',width:w+'px',height:y+'px',top:clamp(fromTop?top-y-28:b.bottom+3,4,innerHeight-y-4)+'px'});
   return true
 }
 function preflight(nodes,s,m,indices){
   if(!s||!m||indices.length===0||nodes.length!==4||!nodes.every(n=>n?.isConnected))return;
   const r=nodes.map(n=>n.getBoundingClientRect());
   return indices.map(i=>({i,n:s.faces[i],x:r[i].left+r[i].width/2,y:r[i].top+r[i].height/2,w:r[i].width}))
 }
 // Une trajectoire par dé. Les rebonds réutilisent la vitesse verticale
 // résiduelle, la rotation ralentit au contact et se cale sur la face du moteur.
 function flight15(api,kind,old,final,from,to){
   stopFlight();
   if(api.off())return;
   const board=table();if(!board)return;
   const nodes=[...board.querySelectorAll('.lane .dpos .cube')];
   const roll=kind==='deal',indices=roll?[0,1,2,3].filter(i=>final.faces[i]):[from,to];
   const points=preflight(nodes,final,board,indices);
   if(!points||!points.length)return;
   const layout=board.getBoundingClientRect();
   const layer=document.createElement('div'),cvs=document.createElement('canvas');
   layer.className='kq-roll15';layer.setAttribute('aria-hidden','true');
   layer.dataset.phase=kind;layer.append(cvs);
   const ratio=min(1.5,window.devicePixelRatio||1,Math.sqrt(930000/(innerWidth*innerHeight)));
   const W=innerWidth,H=innerHeight;
   cvs.width=Math.ceil(W*ratio);cvs.height=Math.ceil(H*ratio);
   const c=cvs.getContext('2d');if(!c)return;
   c.scale(ratio,ratio);
   const f={layer,nodes:nodes.filter((n,i)=>indices.includes(i)),raf:null,sx:scrollX,sy:scrollY};
   const spot=(x,y,w,h,tone)=>{
    c.save();c.translate(x,y);c.scale(w,h);
    const grad=c.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,tone);grad.addColorStop(1,tone.slice(0,7)+'00');c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore()
   };
   const fast=shortened();
   const duration=roll?720:352,lag=roll?64:0;
   const base=performance.now();let priorFrame=base,slowFrames=0,light15=false;
   const scatter=clamp(layout.width*.125,32,55);
   const jobs=points.map((q,j)=>{
    const start=roll?{x:q.x+(j-1)*scatter,y:q.y-66-j*3}:points[1-j];
    const a=roll?(.35+.02*j):.68;
    return {start,q,j,a,landed:false}
   });
   function step(now){
    if(f!==flight)return;
    if(document.hidden||api.off()||!board.isConnected||innerWidth!==W||innerHeight!==H){stopFlight();return}
    slowFrames=now-priorFrame>25?min(5,slowFrames+1):max(0,slowFrames-1);priorFrame=now;
    if(slowFrames>=2)light15=true;
    const elapsed=(now-base)*(fast?2.36:1);
    c.clearRect(0,0,W,H);
    let more=false;
    for(const job of jobs){
      const {start,q,j,a}=job;
      const t=clamp((elapsed-lag*j)/duration);
      if(!t){more=true;continue}
      const u=clamp(t/a),left=1-u,direction=j===0?-1:1;
      const impact=clamp((t-a)/(1-a));
      const b=roll?.39:.35;
      // Surface de contact et hauteurs des rebonds. Le déplacement horizontal
      // se poursuit à vitesse réduite pendant les deux petits sauts.
      const hop=(d,len,h)=>d>=0&&d<len?4*h*(d/len)*(1-d/len):0;
      const bounce=hop(impact,b,roll?14:7)+hop(impact-b,b*.55,roll?4:2)+hop(impact-b*1.55,b*.31,roll?1.2:.6);
      const h=roll?mix(46,0,u*u)+bounce:sin(u*PI)*11+bounce;
      const dx=roll?(start.x-q.x)*(left*.78+.22*(1-impact)**2):sin(PI*u)*(abs(from-to)>1?46:32)*direction;
      const bx=roll?q.x+dx:mix(start.x,q.x,u)+dx;
      const by=roll?q.y-16*left:mix(start.y,q.y,u);
      const x=bx,y=by-h;
      const yaw=(roll?2*PI*left+.85*(1-impact)**2:sin(PI*u)*.43)*direction;
      const rx=roll?-2*PI*left-.66*(1-impact)**2:-.26*sin(PI*u);
      const rz=(roll?(left*.74+.05*(1-impact)):sin(u*PI)*.34)*direction+.1*sin(impact*19)*(1-impact)**3;
      const size=q.w*.91*(1+.18*h/50);
      if(u>=1&&!job.landed){
       job.landed=true;
       if(roll)emit('impact',q.i);
      }
      const heat=impact>0?sin(PI*clamp(impact*2.15)):0;
      if(heat>0&&!fast&&!light15){
       c.globalAlpha=heat;
       spot(q.x,q.y,q.w*1.95,q.w*.75,'#ffb335a8');
       c.beginPath();c.ellipse(q.x,q.y+size*.22,size*(.43+.58*impact),size*(.35+.44*impact),0,0,PI*2);
       c.strokeStyle='#fffcde';c.lineWidth=1.5;c.stroke();
      }
      c.globalAlpha=roll?clamp(t*10):1;
      const z=clamp(h/50);
      spot(bx+1+z*4,by+q.w*.36,q.w*(.59+.25*z),q.w*(.19+.23*z),z>.5?'#5c38165e':'#4227089b');
      if(!roll&&!q.n){
       c.save();c.translate(x,y);c.rotate(rz);c.beginPath();c.roundRect(-q.w/2,-q.w/2,q.w,q.w,7);c.fillStyle='#ffefc6';c.fill();c.setLineDash([4,3]);c.strokeStyle='#3e6555';c.lineWidth=1.8;c.stroke();c.font='800 '+(q.w*.62)+'px B,sans-serif';c.fillStyle='#375348';c.textAlign='center';c.textBaseline='middle';c.fillText('+',0,0);c.restore()
      }else {
       // Lors d'une transformation, montrer la face d'origine en vol puis la
       // face réellement calculée à l'arrivée, jamais un nouveau lancer.
       const n=!roll&&t<.42&&old?.faces?.[start.i]?old.faces[start.i]:q.n;
       api.face(c,n,x,y,size,rx,yaw,rz)
      }
      c.globalAlpha=1;
      if(t<1)more=true;
    }
    if(more)f.raf=requestAnimationFrame(safe);else stopFlight()
   }
   function safe(now){
    try{step(now)}catch(error){stopFlight();console.warn('Affichage du dé',error)}
   }
   flight=f;document.body.append(layer);
   for(const node of f.nodes)node.classList.add('kq-air15');
   f.raf=requestAnimationFrame(safe)
 }
 function deal(api){
   const state=api?.state(),board=table();if(!state||!board)return false;
   tint();emit('deal');
   const stage=$(board,'.stage'),art=$(board,'.self .print'),mat=$(board,'.mat');
   anim(stage,[{opacity:.42,translate:'0 -8px'},{opacity:1,translate:'0 0'}],310);
   anim(art,[{opacity:.4,translate:'-12px -12px',rotate:'-11deg'},{opacity:1,translate:'2px 2px',rotate:'2deg',offset:.65},{opacity:1,translate:'0 0',rotate:'0deg'}],530);
   glow(mat,'#ffe398',820);
   if(state.at===0&&!introSeen){
    introSeen=true;
    hint('Glisse un dé pour voir son effet', '',4500)
   }
   flight15(api,'deal',null,state);
   if(state.saved)hint('Dé gardé · '+state.saved, 'ready',2000);
   return true
 }
 function before(api,from,to){
   const state=api?.state(),final=api?.project(from,to);
   if(!state||!final)return null;
   return {from,to,state,final}
 }
 function caption(row,delta,note){
   const val=$(row,'.after9');if(!val)return;
   row.classList.add('kq-row15');if(delta<0)row.classList.add('kq-minus15');
   if(!delta)row.classList.add('kq-even15');
   val.dataset.note15=note;val.classList.add('kq-score15')
 }
 function clearMarks(){
   markVersion15++;
   const board=table();if(!board)return;
   board.querySelectorAll('.kq-choice15').forEach(el=>el.remove());
   for(const node of board.querySelectorAll('.lane')){
    node.classList.remove('kq-row15','kq-minus15','kq-even15','kq-mark15');
    const score=$(node,'.after9');if(score){score.classList.remove('kq-score15');delete score.dataset.note15}
    if(node.dataset.tx15){node.removeAttribute('aria-description');delete node.dataset.tx15}
   }
 }
 function shortDelta(api,k,x){
   return !x?'—':api.diff(k,x)
 }
 function pick(api,index){
   const s=api?.state(),board=table();if(!s||!board)return false;
   tint();clearMarks();emit('pick',index);
   const rows=[...board.querySelectorAll('button.lane')];
   if(rows.length!==4)return false;
   const source=rows[index];
   source.classList.add('kq-mark15');
   anim($(source,'.cube'),[{translate:'0 0',scale:'1'},{translate:'0 -7px',scale:'1.22',offset:.48},{translate:'0 0',scale:'1'}],355);
   const card=$(board,'.self .showCard'),area=card?.getBoundingClientRect();
   const panel=document.createElement('span');panel.className='kq-choice15';
   panel.setAttribute('aria-hidden','true');
   function line(words,colors=[]){
    const row=document.createElement('span');
    words.forEach((value,i)=>{
     const col=document.createElement('span');col.textContent=value;
     if(colors[i])col.className=colors[i]>0?'kq-pos15':'kq-neg15';
     row.appendChild(col)
    });panel.appendChild(row)
   }
   const name='Départ';
   line(['Échanger avec','Arrivée',name,'Botte']);
   rows.forEach((row,i)=>{
    if(i===index)return;
    const p=api.project(index,i);
    if(!p)return;
    const card=p.cardRemoved?'Retirée':p.on?'Active':p.ready?'Prête':'—';
    const value=api.unit(i,p.total[i]);
    line([api.axes[i],shortDelta(api,i,p.delta[i]),shortDelta(api,index,p.delta[index]),card],[0,p.delta[i],p.delta[index],p.cardRemoved?-1:p.ready?1:0]);
    caption(row,p.delta[i],'→ '+value);
    row.setAttribute('aria-description','Après échange, '+value+'. '+api.axes[index]+' '+api.unit(index,p.total[index])+'. '+api.describe(s,p,i)[1]+'.');row.dataset.tx15='yes';
   });
   if(area?.width>=278&&area.height>=108&&panel.children.length===4){
    card.append(panel);
    anim(panel,[{opacity:0,translate:'0 3px'},{opacity:1,translate:'0 0'}],170)
   }
   const text=(s.faces[index]?'Dé '+s.faces[index]:'Case vide')+' · Touche la ligne où le placer';
   hint(text,'ready',5400);
   return true
 }
 function outcome(api,from,to,state,final){
   const board=table();if(!board)return;
   const rows=[...board.querySelectorAll('button.lane')];
   const version=++markVersion15;
   const [tone,label,note]=api.describe(state,final,to);
   const phrase=final.powerRemoved||final.cardRemoved||tone==='green'||label.startsWith('Vol')?label:label==='Botte indisponible'?'Botte inactive':'Échange effectué';
   const message=api.axes[to]+' '+api.unit(to,final.total[to])+' · '+phrase;
   hint(message,tone==='warn'?'warning':tone==='green'?'ready':'',shortened()?1050:1750);
   const art=$(board,'.self .print');
   if(state.on!==final.on||state.ready!==final.ready){
    anim(art,[{translate:'0 0',rotate:'0deg',scale:'1'},{translate:'3px -4px',rotate:'-5deg',scale:'1.04',offset:.44},{translate:'0 0',rotate:'0deg',scale:'1'}],520);
    glow($(board,'.hand7.self'),tone==='warn'?'#ff8141':'#69edbe',650)
   }
   rows.forEach((row,i)=>{
     if(i!==from&&i!==to&&!final.delta[i])return;
     const delta=final.delta[i],prefix=api.unit(i,final.total[i]);
     caption(row,delta,delta?prefix+'\n'+api.diff(i,delta):prefix);
     glow(row,delta<0?'#ffb466':delta>0?'#49bd85':'#ffeeb9',410,118);
     anim($(row,'.after9'),[{scale:'1'},{scale:'1.05',offset:.42},{scale:'1'}],290,130)
   });
   setTimeout(()=>{if(version===markVersion15&&board.isConnected&&!document.body.classList.contains('kq-grab118'))clearMarks()},shortened()?900:1620)
 }
 function swap(api,pair){
   if(!pair)return false;
   const {from,to,state,final}=pair;
   tint();emit('swap',to);
   flight15(api,'swap',state,final,from,to);
   outcome(api,from,to,state,final);
   return true
 }
 function drop(api,from,to,s,p){
   emit('drop',to);outcome(api,from,to,s,p)
 }
 function drag(api,index){
   tint();clearMarks();emit('drag',index)
 }
 function press(e){
   if(e.button!==0||!e.isPrimary)return;
   stopFlight();release();
   if(reduce())return;
   const q=e.target.closest?.('.play7:not(.selecting) .dpos');
   if(q){raised=$(q,'.cube');raised?.classList.add('kq-finger15')}
   const t=e.target.closest?.('.play7 .hand7.self');
   if(t){tilt=t;tilt.classList.add('kq-press15')}
   const u=e.target.closest?.('.play7 .self button[data-act="use"]');
   if(u)glow(u,'#ffec93',390)
 }
 document.addEventListener('pointerdown',press,true);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,release,true);
 window.addEventListener('scroll',()=>{if(flight&&(abs(flight.sx-scrollX)>1||abs(flight.sy-scrollY)>1))stopFlight()},{passive:true});
 for(const type of ['resize','orientationchange','blur','pagehide'])window.addEventListener(type,stopFlight,{passive:true});
 document.addEventListener('visibilitychange',stop);
 media.addEventListener?.('change',stop);
 // La scène de validation garde ses actions accessibles dès sa première image.
 const root=document.querySelector('#app')||document.body;
 new MutationObserver(list=>{
  for(const record of list)for(const child of record.addedNodes){
   if(!child.matches?.('.table.revealed'))continue;
   anim($(child,'.right'),[{opacity:.44,translate:'0 9px'},{opacity:1,translate:'0 0'}],310);
   anim($(child,'.left'),[{opacity:.4,translate:'0 8px'},{opacity:1,translate:'0 0'}],400,55);
   glow($(child,'.paper'),'#ffe092',520,145);
  }
 }).observe(root,{childList:true});
 window.KQTouch15={deal,before,pick,swap,drop,drag,stop,compact,tint:null};
})();
