/* Timbres de contact de la table. Pas d'enregistrement ni de requête audio. */
(function(){
'use strict';
let muted=false,fast=false,ctx,bus,armed=false,last=-1,serial=0,epoch=0,resuming=null,warmed=false;
const active=new Set(),cache=new Map(),audioCache=new Map();
try{muted=localStorage.getItem('kq.son15')==='off';fast=localStorage.getItem('kq.rapide15')==='oui'}catch{}
function save(k,v){try{localStorage.setItem(k,v)}catch{}}
window.arene15Fast=()=>fast;
function buffer(name,variant,rate){
 const key=name+variant+':'+rate;
 if(cache.has(key))return cache.get(key);
 const wood=name==='wood'||name==='lock',paper=name==='paper'||name==='lift',cast=name==='cast';
 const count=Math.floor(rate*(paper?.205:cast?.21:wood?.22:.104)),data=new Float32Array(count);
 let seed=54733+variant*3651,smooth=0,lo=0;
 const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1};
 const speed=.955+.044*variant;
 for(let i=0;i<count;i++){
   const t=i/rate,x=t*speed,u=i/count;
   const white=noise(); smooth+=(white-smooth)*.52;lo+=(smooth-lo)*.085;
   const grit=smooth-lo;
   let y=0;
   if(paper){
     const rustle=Math.pow(Math.sin(Math.PI*u),1.2)*(.6+.26*Math.cos(240*x)+.13*Math.sin(531*x));
     y=grit*(rustle*.40+.16*Math.exp(-t*93))+.07*Math.sin(2000*x+440*x*x)*Math.exp(-t*68);
     if(name==='paper'&&x>.084){const v=x-.084;y+=Math.exp(-v*59)*(.17*Math.sin(1470*v)+.19*white)}
   }else if(cast){
     for(const a of [0,.054,.096,.151])if(x>=a){const v=x-a;y+=(.45*grit+.18*Math.sin(v*6800))*Math.exp(-v*101)}
   }else{
     const resonances=wood?[[154,.24,24],[304,.22,31],[526,.13,65],[979,.09,89]]:[[380,.11,49],[872,.23,84],[2140,.155,108],[3460,.095,154]];
     for(const [f,a,b] of resonances)y+=a*Math.sin(6.28318530718*x*f)*Math.exp(-t*b);
     y+=white*(wood?.19:.37)*Math.exp(-t*(wood?125:268));
     if(!wood&&t>.021)y+=.14*grit*Math.exp(-(t-.021)*130);
   }
   data[i]=y*Math.min(1,i/16,(count-i)/300);
 }
 cache.set(key,data);return data
}
function halt(){for(const src of active)try{src.stop()}catch{}active.clear()}
function asleep(){epoch++;armed=false;resuming=null;halt();try{ctx?.suspend().catch(()=>{})}catch{}}
function pcm(kind,v){
 const rate=ctx.sampleRate,key=kind+v+':'+rate;if(audioCache.has(key))return audioCache.get(key);
 const data=buffer(kind,v,rate),a=ctx.createBuffer(1,data.length,rate);a.getChannelData(0).set(data);audioCache.set(key,a);return a
}
function warm(){
 if(warmed||!ctx)return;warmed=true;
 const jobs=['wood','tick','cast','paper','lift','lock'].flatMap(k=>[0,1,2].map(v=>[k,v]));
 const next=()=>{if(!ctx||ctx.state==='closed'||document.hidden||muted){warmed=false;return}
  const job=jobs.shift();if(!job)return;try{pcm(...job)}catch{}
  schedule()};
 const schedule=()=>typeof requestIdleCallback==='function'?requestIdleCallback(next,{timeout:1500}):setTimeout(next,180);
 schedule()
}
function awaken(){
 if(muted||document.hidden)return;
 try{
  if(!ctx){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
    ctx=new Audio({latencyHint:'interactive'});bus=ctx.createGain();bus.gain.value=.78;bus.connect(ctx.destination)}
  if(ctx.state!=='running'&&!resuming){const attempt=ctx.resume();resuming=attempt;attempt?.then(()=>{if(resuming===attempt)resuming=null}).catch(()=>{if(resuming===attempt)resuming=null})}
  armed=true;warm()
 }catch{}
}
function play(kind,level=1,delay=0){
 if(!armed||muted||document.hidden||!ctx||ctx.state==='closed'||active.size>=12)return;
 if(ctx.state!=='running'){
  const generation=epoch,deadline=performance.now()+140;
  resuming?.then(()=>{if(generation===epoch&&performance.now()<deadline&&ctx.state==='running')play(kind,level,delay)}).catch(()=>{});return
 }
 try{
  const v=serial++%3,a=pcm(kind,v);
  const node=ctx.createBufferSource(),gain=ctx.createGain();
  gain.gain.value=level;node.buffer=a;node.connect(gain);gain.connect(bus);
  active.add(node);node.onended=()=>{active.delete(node);node.disconnect();gain.disconnect()};
  node.start(ctx.currentTime+delay);
  window.dispatchEvent(new CustomEvent('kq15-son',{detail:{kind,level,delay,v}}))
 }catch{}
}
const icon=()=>'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3z"/>'+(muted?'<path d="m16 9 6 6m0-6-6 6"/>':'<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>')+'</svg>';
function update(){
 document.querySelectorAll('[data-son15]').forEach(b=>{b.innerHTML=icon();b.setAttribute('aria-label',muted?'Activer le son':'Couper le son');b.title=muted?'Activer le son':'Couper le son';b.setAttribute('aria-pressed',String(!muted))});
 document.querySelectorAll('[data-rapid15]').forEach(b=>{b.textContent='Effets de table · '+(fast?'Courts':'Détaillés');b.setAttribute('aria-pressed',String(fast))})
}
function toggle(){muted=!muted;save('kq.son15',muted?'off':'on');update();if(muted){asleep()}else{awaken();play('wood',.66)}}
window.TableSon15={buffer,muted:()=>muted,toggle,button:()=>'<button class="kq-son15" type="button" data-son15 aria-label="'+(muted?'Activer le son':'Couper le son')+'" aria-pressed="'+(!muted)+'">'+icon()+'</button>',
 speed:()=>'<button type="button" class="wide green" data-rapid15 aria-pressed="'+fast+'">Effets de table · '+(fast?'Courts':'Détaillés')+'</button>'};
document.addEventListener('pointerdown',e=>{if(e.isTrusted&&!e.target.closest?.('[data-son15]'))awaken()},{capture:true,passive:true});
document.addEventListener('keydown',e=>{if(e.isTrusted&&['Enter',' '].includes(e.key))awaken()},true);
document.addEventListener('click',e=>{
 const b=e.target.closest?.('button');if(!b)return;
 if(b.hasAttribute('data-son15')){toggle();return}
 if(b.hasAttribute('data-rapid15')){fast=!fast;save('kq.rapide15',fast?'oui':'non');update();play('wood',.68);return}
 const a=b.dataset.act||'';
 if(a==='lock'||a==='next'||a==='prepConfirm9'){play('lock',.72);play('paper',.34,.04)}
 if(b.dataset.prepChoice||a==='revert')play('paper',.67);
},true);
window.addEventListener('arene15:carreau',e=>{
 const t=e.detail.type;
 if(t==='deal')play('cast',.72);
 if(t==='impact'){const a=performance.now();if(last>=0&&a-last<19)return;last=a;play('tick',.85);play('tick',.30,.076)}
 if(t==='pick'||t==='drag')play('wood',.52);
 if(t==='swap'||t==='drop'){play('tick',.8,t==='drop'?.16:.11);play('tick',.65,t==='drop'?.20:.155)}
});
window.addEventListener('kq-signature15',e=>{
 const {kind,status}=e.detail;
 if(kind==='card'){play(status==='on'?'paper':'lift',.99);if(status==='on')play('wood',.64,.105)}
 else {play('wood',.63);if(status==='on')play('tick',.51,.115)}
});
window.addEventListener('pagehide',asleep);
document.addEventListener('visibilitychange',()=>{if(document.hidden)asleep()});
const style=document.createElement('style');style.textContent='.stage.row .kq-son15{min-height:44px!important;height:44px!important;width:44px!important;flex:0 0 44px!important;display:grid;place-items:center;padding:0!important;align-self:center;border:none!important;border-image:none!important;background:#143934!important;box-shadow:inset 0 0 0 1px #fee6a566;border-radius:12px;color:#ffe9ac!important}.stage.row .kq-son15[aria-pressed=false]{color:#e0e7ce!important;background:#153332!important}.stage.row h1{overflow-wrap:normal}.stage.row{gap:6px!important}.stage.row .kq-son15:active{transform:translateY(2px)}@media(max-width:365px){.stage.row:has(.kq-son15) img{display:none!important}.stage.row:has(.kq-son15) h1{font-size:20px!important}}';
style.textContent+=`@media(max-width:399px){
 header.stage.row:has(.kq-son15)>div{min-width:min-content!important}
 header.stage.row:has(.kq-son15) h1{overflow-wrap:normal!important;letter-spacing:-.02em}
 header.stage.row:has(.kq-son15)>img{min-width:0;flex-shrink:1!important;aspect-ratio:1;height:auto!important;object-fit:cover}
 header.stage.row:has(.kq-son15) .eyebrow{letter-spacing:.04em}
 header.stage.row:has(.kq-son15) button.paperbtn{padding-inline:6px!important}
}
@media(max-width:365px){header.stage.row:has(.kq-son15){flex-wrap:wrap}}`;document.head.append(style);
})();
(function(){
const s=document.createElement('style');s.textContent='@media(max-width:680px){.home>.kq15start{position:sticky!important;bottom:0;z-index:5;background:linear-gradient(180deg,transparent 0%,#082d2b 30%);padding:10px 0 max(6px,env(safe-area-inset-bottom))!important}.home .kq15start button{min-height:48px!important}.home>.base{padding-bottom:max(14px,env(safe-area-inset-bottom))}}.revealed .base:empty{display:none!important}';document.head.appendChild(s)
})();
