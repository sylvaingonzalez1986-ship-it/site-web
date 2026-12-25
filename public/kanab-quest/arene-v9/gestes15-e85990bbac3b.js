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
 const decor16=new Set();
 function anim(el,keyframes,duration,delay=0,easing='cubic-bezier(.15,.72,.24,1)'){
  if(!el?.animate||reduce())return;
  const scale=shortened()?.48:1;
  try{const a=el.animate(keyframes,{duration:duration*scale,delay:delay*scale,easing,fill:'backwards'});decor16.add(a);a.finished.then(()=>decor16.delete(a),()=>decor16.delete(a));return a}catch{};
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
  for(const a of decor16)a.cancel();decor16.clear();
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
  anim(node,[{boxShadow:before},{offset:.22,boxShadow:'0 0 7px '+color+'42, inset 0 0 0 2px '+color+'de'},{boxShadow:before}],d,delay)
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
 /* KQ-MOTION16 */
 function flightPose16({roll,t,a,start,q,j=0,span=1}){
 const clip=x=>Math.max(0,Math.min(1,x)),mix=(x,y,k)=>x+(y-x)*k;
 const smooth=x=>x*x*(3-2*x),P=Math.PI;
 const hermite=(v0,v1,d0,d1,s)=>{const s2=s*s,s3=s2*s;return (2*s3-3*s2+1)*v0+(s3-2*s2+s)*d0+(-2*s3+3*s2)*v1+(s3-s2)*d1};
 const hop=(s,from,len,h)=>{const v=(s-from)/len;return v>=0&&v<1?4*h*v*(1-v):0};
 const time=clip(t),contact=Math.max(.24,Math.min(.83,a)),u=clip(time/contact),impact=clip((time-contact)/(1-contact)),direction=j===0?-1:1;
 const rollH=Math.max(34,Math.min(54,q.w*1.1)),swapH=Math.max(8,Math.min(17,q.w*.36));
 let bx,by,h,yaw,rx,rz;
 if(roll){
  const offset=start.x-q.x;
  // La première collision ne gomme pas l'élan: courte glissade sur le bois,
  // avec pente horizontale raccordée de part et d'autre du contact.
  const ground=time<contact?hermite(1,.13,-.7,-.12,u):hermite(.13,0,-.12*(1-contact)/contact,0,impact);
  bx=q.x+offset*ground;by=q.y-14*(1-u)**2;
  h=time<contact?rollH*(1-u*u):hop(impact,0,.4,q.w*.25)+hop(impact,.4,.18,q.w*.068)+hop(impact,.58,.075,q.w*.017);
  // Le plan de la face est fourni par le moteur; le cube ralentit vers sa
  // présentation finale. Seule sa rotation de représentation est calculée.
  const tail=Math.max(0,1-impact/.78)**2;
  yaw=(time<contact?mix(2*P+.72,.72,u):.72*tail)*direction;
  rx=time<contact?mix(-2*P-.48,-.48,u):-.48*tail;
  rz=(time<contact?mix(.69,.09,u):.09*tail+.08*Math.sin(impact*19)*tail)*direction;
 }else{
  const p=smooth(u),arc= Math.sin(P*u);
  const side=Math.min(10,q.w*.24+(span>1?1:0));
  bx=mix(start.x,q.x,p)+direction*side*arc;by=mix(start.y,q.y,p);
  const k=u<.37?smooth(u/.37):1-((u-.37)/.63)**2;
  h=time<contact?swapH*Math.max(0,k):hop(impact,0,.48,q.w*.13)+hop(impact,.48,.21,q.w*.036)+hop(impact,.69,.08,q.w*.009);
  yaw=Math.sin(P*u)*.43*direction;rx=-.26*arc;rz=arc*.29*direction+.08*Math.sin(impact*17)*Math.max(0,1-impact/.8)**2;
 }
 if(time>=1){bx=q.x;by=q.y;h=0;yaw=rx=rz=0}
 const z=clip(h/rollH),size=q.w*.91*(1+.14*z);
 return {x:bx,y:by-h,bx,by,h,yaw,rx,rz,size,z,u,impact,contact:time>=contact,
   shadowX:bx+1+z*4,shadowY:by+q.w*.34,shadowW:q.w*(.47+.31*z),shadowH:q.w*(.15+.19*z),shadowAlpha:.86-.43*z,
   heat:impact<.38?Math.sin(P*impact/.38):0};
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
   const dieColumn16=nodes[indices[0]]?.closest('.dpos')?.getBoundingClientRect();
   const launchRoom16=dieColumn16?Math.max(3,(dieColumn16.width-max(...points.map(p=>p.w)))/2-2):8;
   /* KQ-FLIGHT152 */
   const W=innerWidth,H=innerHeight,scatter=clamp(layout.width*.125,32,55);
   const maxw=max(...points.map(p=>p.w)),padX=ceil152(maxw*2.5+scatter*2+12),padY=ceil152(maxw*2.5+83);
   function ceil152(x){return Math.ceil(x)}
   const left152=max(0,Math.floor(min(...points.map(p=>p.x))-padX));
   const top152=max(0,Math.floor(min(...points.map(p=>p.y))-padY));
   const right152=min(W,ceil152(max(...points.map(p=>p.x))+padX));
   const bottom152=min(H,ceil152(max(...points.map(p=>p.y))+padY));
   // Si toute la zone est hors écran, laisser les vraies faces visibles.
   const width152=max(0,right152-left152),height152=max(0,bottom152-top152);
   if(!width152||!height152)return;
   const layer=document.createElement('div'),cvs=document.createElement('canvas');
   layer.className='kq-roll15';layer.setAttribute('aria-hidden','true');
   layer.dataset.phase=kind;layer.append(cvs);
   const ratio=min(1.5,window.devicePixelRatio||1,Math.sqrt(930000/(width152*height152)));
   cvs.width=Math.ceil(width152*ratio);cvs.height=Math.ceil(height152*ratio);
   Object.assign(cvs.style,{inset:'auto',left:left152+'px',top:top152+'px',width:width152+'px',height:height152+'px'});
   const c=cvs.getContext('2d');if(!c)return;
   c.scale(ratio,ratio);c.translate(-left152,-top152);
   const f={layer,nodes:nodes.filter((n,i)=>indices.includes(i)),raf:null,sx:scrollX,sy:scrollY,w:W,geometry:points.map(p=>({i:p.i,x:p.x,y:p.y}))};
   const spots152=new Map();
   const spot=(x,y,w,h,tone)=>{
    let v=spots152.get(tone);
    if(!v){
      v=document.createElement('canvas');v.width=v.height=48;
      const k=v.getContext('2d');
      if(!k)return;
      const grad=k.createRadialGradient(24,24,0,24,24,24);
      grad.addColorStop(0,tone);grad.addColorStop(1,tone.slice(0,7)+'00');
      k.fillStyle=grad;k.fillRect(0,0,48,48);spots152.set(tone,v)
    }
    c.drawImage(v,x-w,y-h,w*2,h*2)
   };
   const fast=shortened();
   const duration=roll?720:352,lag=roll?64:0;
   const base=performance.now();let priorFrame=base,slowFrames=0,light15=false;
   const jobs=points.map((q,j)=>{
    const spread16=clamp((j-1)*scatter,-launchRoom16,launchRoom16);
    const start=roll?{x:q.x+spread16,y:q.y-66-j*3}:points[1-j];
    const a=roll?(.35+.02*j):.68;
     return {start,q,j,a,landed:false,texture152:null,lastPose152:null}
   });
   let raster152=0;
   function rollFace152(job,n,x,y,size,rx,yaw,rz,now,t,u){
    // L'échange de deux dés conserve le rendu volumique original complet.
    if(!roll){api.face(c,n,x,y,size,rx,yaw,rz);return}
    const previous=job.lastPose152,newContact=u>=1&&(!previous||previous.u<1);
    const finalPose=(t===1&&(!previous||previous.t<1))||(t>=.985&&(!previous||previous.t<.985));
    const needed=!previous||previous.n!==n||newContact||finalPose;
    const minStep=u>=1?(light15?76:54):(light15?54:33);
    if(needed||(t<1&&raster152<(light15?1:2)&&now-previous.now>=minStep)){
      let texture=job.texture152;
      if(!texture){
       texture=document.createElement('canvas');texture.width=texture.height=192;
       job.texture152=texture
      }
      const k=texture.getContext('2d');
      if(!k){api.face(c,n,x,y,size,rx,yaw,rz);return}
      k.clearRect(0,0,192,192);
      api.face(k,n,96,96,108,rx,yaw,0);
      job.lastPose152={now,n,t,u};raster152++
    }
    if(!job.texture152){api.face(c,n,x,y,size,rx,yaw,rz);return}
    const extent=size*192/108;
    c.save();c.translate(x,y);c.rotate(rz);
    c.drawImage(job.texture152,-extent/2,-extent/2,extent,extent);c.restore()
   }
   function step(now){
    const trace152=!!window.KQTransition152Trace,frameStart152=trace152?performance.now():0;
    raster152=0;
    if(f!==flight)return;
    if(document.hidden||api.off()||!board.isConnected||Math.abs(innerWidth-W)>3){stopFlight();return}
    slowFrames=now-priorFrame>25?min(5,slowFrames+1):max(0,slowFrames-1);priorFrame=now;
    if(slowFrames>=2)light15=true;
    const elapsed=(now-base)*(fast?2.36:1);
    c.clearRect(left152,top152,width152,height152);
    let more=false;
    for(const job of jobs){
      const {start,q,j,a}=job;
      const t=clamp((elapsed-lag*j)/duration);
      if(!t){more=true;continue}
      const pose16=flightPose16({roll,t,a,start,q,j,span:abs(from-to)||1});
      const {x,y,bx,by,h,yaw,rx,rz,size,z,u,impact,heat}=pose16;
      if(u>=1&&!job.landed){
       job.landed=true;
       if(roll)emit('impact',q.i);
      }
      // Liseré de contact compact, sans voile sur les chiffres.
      if(heat>0&&!fast&&!light15){
       c.globalAlpha=heat*.62;
       spot(bx,by+q.w*.32,q.w*.77,q.w*.27,'#ffb335a8');
       c.beginPath();c.ellipse(bx,by+size*.34,size*(.43+.22*impact),size*(.16+.10*impact),0,0,PI*2);
       c.strokeStyle='#fffcde';c.lineWidth=1.25;c.stroke();
      }
      c.globalAlpha=roll?clamp(t*10):1;
      c.globalAlpha=(roll?clamp(t*10):1)*pose16.shadowAlpha;
      spot(pose16.shadowX,pose16.shadowY,pose16.shadowW,pose16.shadowH,'#4227089b');
      if(h<5){c.globalAlpha=.72*(1-h/5);spot(bx,by+q.w*.38,q.w*.42,q.w*.095,'#291806b8')}
      c.globalAlpha=roll?clamp(t*10):1;
      if(!roll&&!q.n){
       c.save();c.translate(x,y);c.rotate(rz);c.beginPath();c.roundRect(-q.w/2,-q.w/2,q.w,q.w,7);c.fillStyle='#ffefc6';c.fill();c.setLineDash([4,3]);c.strokeStyle='#3e6555';c.lineWidth=1.8;c.stroke();c.font='800 '+(q.w*.62)+'px B,sans-serif';c.fillStyle='#375348';c.textAlign='center';c.textBaseline='middle';c.fillText('+',0,0);c.restore()
      }else {
       // Lors d'une transformation, montrer la face d'origine en vol puis la
       // face réellement calculée à l'arrivée, jamais un nouveau lancer.
       const n=!roll&&t<.42&&old?.faces?.[start.i]?old.faces[start.i]:q.n;
       rollFace152(job,n,x,y,size,rx,yaw,rz,now,t,u)
      }
      c.globalAlpha=1;
      if(t<1)more=true;
    }
    if(trace152)window.dispatchEvent(new CustomEvent('kq152:transition',{detail:{kind:'lancer-image',ms:performance.now()-frameStart152,raster:raster152,light:light15,width:width152,height:height152}}));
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
   const stage=$(board,'.stage'),art=$(board,'.self .print');
   // Mise en place courte et légère. Les contacts des dés éclairent toujours
   // leur ligne ; un grand halo du tapis n'est plus peint en même temps.
   anim(stage,[{opacity:.72,translate:'0 -4px'},{opacity:1,translate:'0 0'}],185);
   anim(art,[{opacity:.72,translate:'-5px -5px',rotate:'-5deg'},{opacity:1,translate:'1px 1px',rotate:'1deg',offset:.65},{opacity:1,translate:'0 0',rotate:'0deg'}],295);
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
   if(e.button!==0)return;
   stopFlight();release();
   if(!e.isPrimary)return;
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
 // La barre Safari peut modifier la hauteur sans déplacer les dés. Dans ce
 // cas on conserve la trajectoire; si les centres ont bougé, on révèle la
 // valeur réelle plutôt que rebondir vers une mauvaise case.
 function resize16(){
   const f=flight;if(!f)return;
   const nodes=[...table()?.querySelectorAll('.lane .dpos .cube')||[]];
   const moved=Math.abs(f.w-innerWidth)>3||f.geometry.some(p=>{const r=nodes[p.i]?.getBoundingClientRect();return !r||Math.hypot(r.left+r.width/2-p.x,r.top+r.height/2-p.y)>4});
   if(moved)stop();
 }
 window.addEventListener('resize',resize16,{passive:true});
 for(const type of ['orientationchange','blur','pagehide'])window.addEventListener(type,stop,{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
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

(function(){function add(){if(document.getElementById('kq-readable-152'))return;const s=document.createElement('style');s.id='kq-readable-152';s.textContent=`
@media (max-width:480px){
 .play7 .mat>.row,.play7 .mat>.lane{grid-template-columns:minmax(0,1fr) minmax(44px,22%) minmax(0,34%);gap:3px;}
 .play7 .mat .lane>.info,.play7 .mat .lane>.dpos,.play7 .mat .lane>.after9,.play7 .mat .ruler>*{min-width:0;max-width:100%;}
 .play7 .mat .lane>.info b,.play7 .mat .lane>.info small,.play7 .mat .lane>.after9,.play7 .mat .lane>.after9 small{white-space:normal;overflow-wrap:anywhere;hyphens:auto;}
 .play7 .mat .lane>.info b,.play7 .mat .lane>.after9{line-height:1.13;}
 .play7 .mat .lane>.after9 small{line-height:1.15;}
 .play7 .mat .lane>.dpos{justify-self:center;}
 .play7 .mat .ruler>*{overflow-wrap:anywhere;}
}
`;document.head.appendChild(s)}if(document.head)add();else document.addEventListener('DOMContentLoaded',add,{once:true})})();
