import {pouvoir} from './pouvoirs115-110a8328e557.js';

// Le club est une vue du championnat. Aucun calcul de score dans cette couche.
const powerText=[null,
 ['Relancer','Relance un dé. Le résultat, entre 4 et 6, est définitif.'],
 ['Retourner','Retourne un dé sur sa face opposée. Un 1 devient un 6.'],
 ['Ajouter 4','Ajoute 4 à un dé inférieur à 6. Sa face reste limitée à 6.'],
 ['Dupliquer','Copie un dé dans ta case vide. La copie vaut 4 au maximum.'],
 ['Garder','Ta case vide du tour suivant reçoit une copie du dé, limitée à 4.'],
 ['Bouclier','Bloque une attaque ou un vol. Tu gagnes 3 crans si une perte est évitée.'],
 ['Botte en plus','Joue une autre Botte de cette étape sans jeton si sa condition est remplie.']
];
const rankText={legendary:'Légendaire',epic:'Épique',gold:'Or',silver:'Argent',common:'Commune'};
const rar={legendary:'#ffb955',epic:'#d5baff',gold:'#ffd36d',silver:'#d0edfa',common:'#83e5bb'};
const months=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const dateLabel=s=>+s.slice(8)+' '+months[+s.slice(5,7)-1];
const {PI,sin,cos,min,max,exp,abs,floor}=Math,turn=PI*2;
const unit=v=>max(0,min(1,v)),out=t=>1-(1-unit(t))**3,soft=x=>unit(x)**2*(3-2*unit(x));
const pop=t=>1+(unit(t)-1)**2*(3.28*unit(t)-1),frac=x=>x-floor(x),rnd=n=>frac(14599.354*sin(n*76.082+2.35));
const ink='#041f25',cream='#fff4ce',gold='#ffd46b',sea='#70f6c4',muted='#c3ddd7',burn='#ff9774';
const tabs=['Buddies','Rivalités','Missions'];
export function ouvrirClub({bilan:b,buddies=[],portraits={},names={},onClose,onSelect,scene='./table-joueur-estran-v1.webp',demo=false,manual=false,scale=0}={}){
 if(!b||!b.day||!Array.isArray(b.missions))throw Error('Bilan indisponible');
 const last=document.activeElement,root=document.createElement('div'),sh=root.attachShadow({mode:'open'});
 root.id='kq-club115';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Club du championnat');
 sh.innerHTML=`<style>
 :host{all:initial;position:fixed;inset:0;display:block;z-index:2147483645;background:radial-gradient(ellipse at center,#164438,#031419);overscroll-behavior:contain;color:#fff4cd}
 .outer{position:absolute;inset:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0);display:grid;place-items:start center;overscroll-behavior:contain;overflow:auto;scrollbar-width:none}
 .stage{position:relative;max-width:100%;margin:auto;box-shadow:0 10px 60px #0007;touch-action:pan-y;flex-shrink:0;-webkit-user-select:none;user-select:none;isolation:isolate}
 canvas,.hit{position:absolute;inset:0;width:100%;height:100%;display:block}
 button{position:absolute;padding:0;appearance:none;border:0;background:transparent;color:transparent;cursor:pointer;border-radius:12px;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
 button:focus-visible{outline:3px solid #fff;outline-offset:-3px}
 button:active{background:#ffde8a1f}
 .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
 @media (orientation:landscape) and (max-height:580px){.stage{margin:0 auto}}
 </style><div class="outer"><div class="stage"><canvas aria-hidden="true"></canvas><div class="hit"></div><div class="sr" role="status" aria-live="polite"></div></div></div>`;
 document.body.appendChild(root);
 const el=s=>sh.querySelector(s),outer=el('.outer'),stage=el('.stage'),hit=el('.hit'),sr=el('.sr'),canvas=el('canvas'),c=canvas.getContext('2d',{alpha:false});
 if(!c){root.remove();throw Error('Canvas indisponible')}
 const motion=matchMedia('(prefers-reduced-motion: reduce)'),quiet=()=>motion.matches&&!manual;
 const ac=new AbortController(),on=(n,e,f)=>n.addEventListener(e,f,{signal:ac.signal});
 let running=0,dead=false,loaded=false,time=0,stamp=0,tab=0,bi=max(0,buddies.findIndex(z=>z.selected)),ri=0,hi=0,modal='',selected=buddies.find(z=>z.selected)?.id;
 let entered=0,moveAt=-10,offset=0,fxAt=-10,popupAt=-10,badgeAt=-10,navDir=0,fxId=-1;
 const cache=new Map(),assets=new Map(),targets=new Map();
 const image=(src)=>new Promise(resolve=>{
    if(!src){resolve(null);return}
    const im=new Image();let done=false;const settle=z=>{if(done)return;done=true;clearTimeout(timer);im.onload=im.onerror=null;resolve(z)};
    const timer=setTimeout(()=>settle(null),4500);im.onload=()=>settle(im);im.onerror=()=>settle(null);im.src=src;
 });
 function fetchArt(id){if(cache.has(id))return cache.get(id);const p=image(id==='bg'?scene:portraits[id]).then(z=>{assets.set(id,z);if(loaded&&!dead)paint(time)});cache.set(id,p);return p}
 const get=i=>buddies.length?buddies[(bi+i+buddies.length*3)%buddies.length]:null;
 const rival=()=>b.rivals[ri],hist=()=>rival()?.history[hi];
 const name=id=>String(names[id]||buddies.find(z=>z.id===id)?.name||'Buddie '+id).replace(/ - Toutes Variétés$/,'');
 function prefetch(){
   const ids=[...[-2,-1,0,1,2].map(n=>get(n)?.id),hist()?.myBuddie,hist()?.buddie];
   return Promise.all([...new Set(ids.filter(Boolean))].map(fetchArt))
 }
 const key='kanab.club115.insigne.'+(demo?'exemple':b.me?.id??'visiteur');
 let badge=-1;
 if(!manual&&b.me)try{const val=JSON.parse(localStorage.getItem(key));badge=b.missions.findIndex(v=>v.done&&v.id===val?.id&&(v.period==='week'?b.weekStart:b.day)===val.period)}catch{}
 function equip(i){
  if(!b.missions[i]?.done)return;
  badge=badge===i?-1:i;badgeAt=time;
  if(!manual&&b.me)try{const v=b.missions[badge];if(v)localStorage.setItem(key,JSON.stringify({id:v.id,period:v.period==='week'?b.weekStart:b.day}));else localStorage.removeItem(key)}catch{}
 }
 function size(){
   const w=outer.clientWidth||402,h=outer.clientHeight||874;
   const width=manual?402:Math.floor(min(w,max(360,h*402/874),550)),height=width*874/402;
   stage.style.width=width+'px';stage.style.height=height+'px';
   const pp=scale||min(2.5,devicePixelRatio||1);
   canvas.width=Math.round(width*pp);canvas.height=Math.round(canvas.width*874/402);
   c.setTransform(canvas.width/402,0,0,canvas.height/874,0,0);c.lineJoin='round';c.lineCap='round';
   if(loaded&&!dead)paint(time)
 }
 const pack=(x=0,y=0,a=0,w=1,h=w)=>{c.save();c.translate(x,y);c.rotate(a);c.scale(w,h)},back=()=>c.restore();
 const alpha=v=>c.globalAlpha*=unit(v);
 function fill(f,s,l=1){if(f){c.fillStyle=f;c.fill()}if(s){c.strokeStyle=s;c.lineWidth=l;c.stroke()}}
 function grad(x,y,X,Y,...co){const g=c.createLinearGradient(x,y,X,Y);co.forEach((v,i)=>g.addColorStop(i/(co.length-1),v));return g}
 function box(x,y,w,h,r,f,s,l){c.beginPath();c.roundRect(x,y,w,h,r);fill(f,s,l)}
 function oval(x,y,r,h,f,s,l){c.beginPath();c.ellipse(x,y,r,h,0,0,turn);fill(f,s,l)}
 function dot(x,y,r,f,s,l){oval(x,y,r,r,f,s,l)}
 function poly(arr,f,s,l=1,cl=true){c.beginPath();for(let i=0;i<arr.length;i+=2)c[i?'lineTo':'moveTo'](arr[i],arr[i+1]);if(cl)c.closePath();fill(f,s,l)}
 function line(x,y,X,Y,col,w=1){poly([x,y,X,Y],null,col,w,false)}
 function glow(x,y,w,h,col,a=1){pack(x,y,0,w,h);alpha(a);const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');dot(0,0,1,g);back()}
 function label(v,x,y,z=18,col=cream,w=800,face='Baloo',align='center',limit=380,outline=0){
  c.font=w+' '+z+'px '+face+',system-ui,sans-serif';c.textAlign=align;c.textBaseline='middle';
  const s=String(v),a=y+(face==='Baloo'?1.5:0);
  if(outline){c.strokeStyle=ink;c.lineWidth=outline;c.strokeText(s,x,a,limit)}
  c.fillStyle=col;c.fillText(s,x,a,limit)
 }
 function micro(s,x,y,size=12,color=gold,align='center',maxw=366){label(s,x,y,size,color,700,'S',align,maxw)}
 function wrap(v,x,y,z,width,color=cream,maxLines=2,align='center'){
   let a=[],s='';c.font='600 '+z+'px S,system-ui';
   for(const word of v.split(' ')){if(s&&c.measureText(s+' '+word).width>width&&a.length<maxLines-1){a.push(s);s=word}else s+=(s?' ':'')+word}a.push(s);
   a.forEach((t,i)=>label(t,x,y+(i-(a.length-1)/2)*(z+4),z,color,600,'S',align,width))
 }
 function spark(x,y,r,col,a=0,k=4){pack(x,y,a);let p=[];for(let i=0;i<k*2;i++){let b=i*PI/k-PI/2,R=i%2?r*(k===4?.26:.51):r;p.push(R*cos(b),R*sin(b))}poly(p,col);back()}
 function medalRing(x,y,r,col=gold){
  dot(x,y,r+2,'#062124','#042028',2);dot(x,y,r,grad(x,y-r,x,y+r,'#fffada',col,'#ab6122','#ffe8a0'));dot(x,y,r*.87,'#69501c','#85592c',.75);dot(x,y,r*.78,'#103d3c',cream,1)
 }
 function shield(x,y,r,col,linecol=ink){
  pack(x,y,0,r/20);c.beginPath();c.moveTo(0,-20);c.quadraticCurveTo(8,-14,18,-14);c.bezierCurveTo(18,4,15,12,0,21);c.bezierCurveTo(-15,12,-18,4,-18,-14);c.quadraticCurveTo(-9,-14,0,-20);fill(col,linecol,2.4);back()
 }
 function emblem(k,x,y,r,col=cream,tone=ink){
  pack(x,y,0,r/18);
  if(k===0){
    for(let i=0;i<3;i++){pack((i-1)*7,3,(i-1)*.34);box(-8,-15,16,24,2.8,col,tone,1.9);if(i===2)spark(0,-4,6,tone);back()}
  }else if(k===1){shield(0,0,17,col,tone);poly([-7,-1,-2,5,8,-6],null,tone,3.8,false)}
  else if(k===2){
    box(-14,-13,28,27,5,col,tone,2);line(-13,-5,13,-5,tone,2);for(let i of [-7,7])line(i,-16,i,-10,col,3);spark(0,4,8,tone,0,5)
  }else if(k===3){
    for(let i of [-1,1]){pack(0,0,i*.8);poly([-2,6,-3,-12,0,-18,3,-12,2,6],col,tone,1.5);box(-7,4,14,4,1,col,tone,1.2);line(0,9,0,14,col,3);dot(0,15,2.5,col);back()}
  }else if(k===4){
    dot(0,-3,14,col,tone,1.6);dot(0,-3,10,tone);spark(0,-3,9,col,0,5);
    for(let i of [-1,1])poly([3*i,11,11*i,7,14*i,19,7*i,16,2*i,20],col)
  }else if(k===5){
    poly([-15,9,-18,-11,-7,-5,0,-16,7,-5,18,-11,15,9],col,tone,1.5);box(-15,10,30,4,2,col,tone,1);spark(0,0,5,tone)
  }else{
    for(let i of [-1,0,1]){pack(0,9,i*.7);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-10,-13,0,i?-21:-26);c.quadraticCurveTo(9,-12,0,0);fill(col,tone,1);back()}
    line(0,8,0,15,col,2.8)
  }back()
 }
 function rays(x,y,r,t,co,num=24,a=.14){
  pack(x,y,t);alpha(a);
  for(let i=0;i<num;i++){c.rotate(turn/num);let h=r*(.76+.24*rnd(i));poly([0,0,h,-h*.055,h,h*.044],co)}
  back()
 }
 function shine(x,y,w,h,p){
  if(p<=0||p>=1)return;pack(x,y);alpha(.44*sin(PI*p));const a=-w*.5+p*w*2.35;poly([a-37,0,a+16,0,a-96,h,a-149,h],grad(a-33,0,a+12,21,'#ffffff00','#fffde8','#ffffff00'));back()
 }
 function btn(x,y,w,h,txt,main=true,small=18){
   const f=main?grad(0,y,0,y+h,'#ffe889','#ffc13f','#f3a939'):grad(0,y,0,y+h,'#176154','#0b3939');
   box(x,y+5,w,h,14,'#052027','#04191d',2);box(x,y+3,w,h,14,main?'#a45720':'#062625');
   box(x,y,w,h,14,f,main?'#fff5b0':'#70d6b3',1.45);box(x+4,y+3,w-8,h-7,11,null,main?'#f5aa39':'#80dbc954',.9);
   label(txt,x+w/2,y+h/2,small,main?ink:cream,800,'Baloo','center',w-14)
 }
 function arrow(x,y,d){
   dot(x,y+3,22,'#021e23');dot(x,y,22,'#0c3535',gold,1.7);dot(x,y,18,null,'#aad4ad50',1);
   poly([x-3*d,y-7,x+4*d,y,x-3*d,y+7],null,cream,3.6,false)
 }
 function panel(x,y,w,h,r=22){
   box(x,y+5,w,h,r,'#02121490');
   box(x,y,w,h,r,grad(0,y,0,y+h,'#114c46','#0a3636','#062528'),'#e5bf76',1.35);
   box(x+4,y+4,w-8,h-8,r-4,null,'#ffecb531',1)
 }
 function heading(title){
   label(title,201,101,32,cream,800,'Baloo','center',296,4);
   for(let i of [-1,1]){line(201+i*114,101,201+i*161,101,'#eec16a88',1);spark(201+i*115,101,5,gold)}
 }
 function backdrop(t){
   box(0,0,402,874,0,'#082b2e');
   const im=assets.get('bg');
   if(im){pack();alpha(.92);const h=705,w=h*im.naturalWidth/im.naturalHeight;c.drawImage(im,(402-w)*.5,0,w,h);back()}
   box(0,0,402,874,0,grad(0,0,0,707,'#031717e8','#06282366','#05211f22','#061f23d9','#07292b'));
   glow(195,262,296,210,tab===0?'#29a677':'#319d99',.24);
   for(let i=1;i<30;i++){const f=frac(rnd(i)+.046*t),x=402*rnd(i*77)+6*sin(i+t),y=440-f*408;pack();alpha(.64*sin(f*PI));dot(x,y,1+rnd(i*717),i%4?gold:cream);back()}
 }
 function header(t){
   medalRing(37,38,19);emblem(badge<0?6:badge,37,38,14,sea);
   micro('KANAB QUEST',67,26,12,sea,'left');label('Mon club',66,48,23,cream,800,'Baloo','left');
   micro(demo?(tab===2?'DÉMO · REMEDY':'DÉMO PRIVÉE'):'CHAMPIONNAT',323,26,11,gold,'right');micro(dateLabel(b.day).toUpperCase(),323,47,13,cream,'right');
   dot(364,37,19,'#052224c0','#ffedb565',1);for(let u of [-1,1])line(358,37-u*6,370,37+u*6,cream,2.6);
   line(18,70,384,70,'#ffe89950');spark(201,70,4,gold);
 }
 function nav(t){
   const q=soft((t-entered)/.28);
   box(0,774,402,104,0,grad(0,774,0,859,'#103939','#041b20'));
   line(0,774,402,774,'#c7a367',1.4);line(0,777,402,777,'#011e21',2);
   const cx=67+(tab-navDir*(1-q))*134;
   glow(cx,822,84,66,'#21b882',.3);box(cx-36,773,72,3,1.4,gold);
   for(let i=0;i<3;i++){
    const x=67+134*i,p=i===tab;
    if(i>0)line(x-67,794,x-67,847,'#c4f5d119');
    emblem([0,3,4][i],x,805-(p?sin(q*PI)*4:0),p?19:16,p?gold:muted);
    label(tabs[i],x,841,17,p?gold:muted,p?800:600);
   }
 }

 function card(id,x,y,w,rot,t,text,accent,foil=0,tag=''){
   const pic=assets.get(id),h=1.25*w;
   pack(x,y,rot);const X=-w/2,Y=-h/2;
   box(X-3,Y+6,w+6,h+1,19,'#0000006b');
   box(X-3,Y-3,w+6,h+6,19,'#062226',ink,2.1);
   box(X,Y,w,h,16,grad(X,Y,X+w,Y+h,'#fff5b4',accent,'#9b682f','#ffefa3',accent),'#fff5c3',1);
   pack();box(X+5,Y+5,w-10,h-10,12,'#173936');c.clip();
   if(pic)c.drawImage(pic,X+5,Y+5,w-10,h-10);else emblem(6,0,-12,32,accent);
   box(X,Y,w,h,0,grad(0,h*.22,0,h*.49,'#11231b00','#041515b9','#051513'));
   if(foil>0)shine(X,Y,w,h,foil);back();
   box(X+5,Y+5,w-10,h-10,12,null,'#3b2716',1.8);
   box(X+7,Y+7,w-14,h-14,10,null,'#ffecb79a',.9);
   if(tag){
     const W=tag.length>=8?104:tag.length>=5?82:59;
     box(X+11,Y+11,W,23,9,'#061b22e8',accent,1);spark(X+24,Y+22.5,6.6,accent);
     micro(tag.toUpperCase(),X+18+W*.53,Y+23,11,accent,'center',W-30)
   }
   label(text,0,h/2-(w>160?25:22),w>160?23:19,cream,800,'Baloo','center',w-19,3);
   for(let i of [-1,1]){spark(i*(w/2-8),h/2-8,5,accent);spark(i*(w/2-8),Y+9,4,accent)}back()
 }
 // Les signes se forment autour de la carte, puis convergent vers le dé.
 function signature(id,j,t){
  if(t<0||t>1.92)return;
  const co=[gold,'#80e9ff','#ffdb51','#ffc775','#65f9cd','#e5dcff','#7cf2c2','#ffe8a0'][j];
  const q=soft(t/.24)*(1-soft((t-1.08)/.65));
  for(let i=0;i<16;i++){
   const k=i%2?1:-1,begin=rnd(id+i)*.44;
   const p=unit((t-begin)/1.21);
   if(p<=0||p>=1)continue;
   const n=rnd(id*22+i+.83);
   let X=201+k*((110+32*n)*(1-p)+63*p+43*sin(p*PI));
   let Y=171+186*n+(580-(171+186*n))*p*p;
   const r=(3.7+6*n)*sin(p*PI)**.75;
   pack(X,Y,(n-.5)*1.3+sin(t*3+i)*.32);alpha(.94*q);
   if(i%4<2){
    if(j===2||j===7){
     poly([r*.1,-r*1.35,-r*.78,r*.11,0,0,-r*.26,r*1.22,r*.81,-r*.2,r*.18,-r*.05,r*.57,-r*1.35],co,ink,1)
    }else if(j===1||j===3){line(0,-r,0,r,co,3);line(-r,0,r,0,co,3)}
    else if(j===6)shield(0,0,r,co);
    else if(j===4)emblem(6,0,0,r,co);
    else {dot(0,0,r,null,co,1.4);poly([0,-r*.7,0,0,r*.5,r*.3],null,co,1.3,false)}
   }else spark(0,0,r,cream,t*2);
   back()
  }
 }
 function buddiesView(t,a){
   heading(demo?'Les Buddies':'Mes Buddies');
   if(!get(0)){panel(18,162,366,270);emblem(6,201,245,48,sea);label('Aucun Buddie disponible',201,324,22);wrap('Retrouve ta collection dans le jeu.',201,366,15,320);return}
   const v=get(0),j=v.skill,[title,desc]=powerText[j],color=rar[v.rarity]||gold;
   const dt=quiet()?6:t-moveAt,p=soft(dt/.44),rel=offset*(1-p)-offset*.06*sin(unit((dt-.32)/.27)*PI),u=pop((a-.035)/.52);
   const tau=fxId===v.id?(quiet()?3.4:t-fxAt):-1;
   const pulse=sin(unit((tau-(j===6?1.12:1.55))/.38)*PI);
   rays(201,267,255,t*.053,color,26,.1);glow(201,272,205,202,color,.34+.14*pulse);
   oval(201,397,103,10,'#04212088');
   const arr=[];
   for(let i=-2;i<=2;i++){if(i&&buddies.length===1)continue;const d=i+rel;if(abs(d)>1.77)continue;arr.push({d,o:get(i)})}
   for(let {d,o} of arr.sort((a,b)=>abs(b.d)-abs(a.d))){
    const n=unit(abs(d)),active=1-n;
    pack();alpha((1-.49*n)*u*unit((1.77-abs(d))/.65));
    const h=(quiet()?0:sin(t*2.15)*2.5)*active;
    const w=198-58*n+3.3*pulse*active;
    card(o.id,201+d*176,268+h+19*n+(1-u)*30,w,.165*d-.028*sin(t*1.6)*active,t,name(o.id),rar[o.rarity]||gold,active>.9?unit((dt<2?dt-.35:a-.54)/.86):0,n<.6?(o.rest?'Repos':rankText[o.rarity]||''):'');
    back()
   }
   for(let i=0;i<5;i++){
    const q=.5+.5*sin(i*7.9+3.1*t);spark(201+(i%2?1:-1)*(96+6*sin(i+2*t)),177+i*44,1+6*q,cream,t*.5)
   }
   signature(v.id,j,tau);
   if(buddies.length>1){arrow(39,271,-1);arrow(363,271,1)}
   micro((bi+1)+' / '+buddies.length,201,418,13,cream);
   for(let s of [-1,1]){line(201+s*42,418,201+s*100,418,'#ffe48160');spark(201+s*41,418,3.8,gold)}
   panel(16,441,370,312,21);
   const opt=!!onSelect&& !v.rest;
   pack(0,7*(1-p));alpha(.37+.63*p);
   label(title,201,470,27,gold,800,'Baloo','center',300);
   wrap(desc,201,515,15,330,cream,2);
   back();
   pack(24,527);pouvoir(c,j,tau<0?0:tau,{seed:v.id});back();
   const press=sin(PI*unit(tau/.23));
   pack(opt?112:201,710+3*press,0,1-.038*press);c.translate(opt?-112:-201,-710);
   if(opt){
    btn(31,682,163,50,'Tester',false,19);
    btn(204,682,167,50,selected===v.id?'Sélectionné':'Choisir',true,19)
   }else btn(36,682,330,50,v.rest?'Tester au repos':'Tester le pouvoir');
   back();
 }
 function bursts(t,x,y,count=48){
  if(t<=0||t>2.6)return;
  for(let i=0;i<count;i++){
    const a=turn*rnd(901+i),p=max(0,t-rnd(9+i)*.18),v=(95+rnd(2+i)*380)*(1-exp(-p*2.3));
    const X=x+cos(a)*v*.79,Y=y+sin(a)*v*.84-58*p+123*p*p;
    pack(X,Y,p*(5+rnd(12+i)*6)+a);alpha(unit(p*12)*(1-soft((p-1.07)/1.13)));
    const co=[gold,sea,cream,'#f99370','#9fc6ff'][i%5];
    if(i%3===0)spark(0,0,3+rnd(i)*4,co);else box(-2,-4,4+2*sin(p*6+i),9,1,co);
    back()
  }
 }
 function strip(v,y,left,right,t){
   const mx=max(1,left,right),p=out(t/.68),w=93;
   const colors=[left>=right?sea:muted,right>=left?burn:muted];
   for(let j=0;j<2;j++){
    const d=j?1:-1,val=j?right:left;
    label(String(Math.round(p*val)),201+154*d,y,22,colors[j]);
    box(j?241:68,y+10,w,6,3,'#011e21');
    const size=max(.1,w*p*val/mx);box(j?241:161-size,y+10,size,6,3,colors[j]);
   }
   micro(v,201,y-1,14,cream)
 }
 function rivalView(t,a){
  const r=rival(),v=hist();
  heading('Mes rivalités');
  if(!v){panel(18,169,366,435);emblem(3,201,261,53,gold);label('Le premier duel',201,357,26);wrap(b.today?'Ton parcours est terminé. On attend un autre joueur pour comparer vos scores.':'Termine les six étapes. Ta rivalité débutera dès qu’un autre joueur aura fini la même journée.',201,441,17,309,cream,5);micro('CHAMPIONNAT · JOUEURS RÉELS',201,558,12,sea);return}
  const dt=quiet()?5:min(t-moveAt,a),q=out(dt/.51),jolt=sin(max(0,dt-.44)*40)*exp(-9*max(0,dt-.46))*3.6;
  const same=v.myBuddie===v.buddie;const left=same?'Toi':name(v.myBuddie),right=same?'Adversaire':name(v.buddie);
  micro((r.games===1?'PREMIER DUEL':r.games+' DUELS')+'  ·  '+dateLabel(v.day).toUpperCase(),201,140,12.5,gold);
  glow(100,270,180,158,'#3bffb5',.34);glow(302,270,180,158,'#ff6035',.32);
  rays(201,265,233,-t*.04,'#ffbe60',21,.12);
  for(let j of [0,1]){
    const s=j?1:-1,tx=201+s*(91+(1-q)*186+jolt);
    card(j?v.buddie:v.myBuddie,tx,259+sin(t*1.9+j)*2,147,s*(.064+.2*(1-q)),t,j?right:left,j?burn:sea,0);
  }
  pack(201,261,-.14,pop((dt-.37)/.35));glow(0,0,69,69,'#ffcd49',.58);
  poly([-2,-64,-16,-7,7,-10,-6,57,23,-23,0,-19,15,-64],gold,'#552f15',2);
  dot(0,0,29,'#142527',gold,2.5);dot(0,0,25,null,'#ffe68455');label('VS',0,1,25,gold,900);back();
  bursts(dt-.5,201,256,22);
  if(b.rivals.length>1){arrow(31,259,-1);arrow(371,259,1)}
  const alias=String(r.name).slice(0,19);
  micro(demo?'DU CÔTÉ DE REMEDY':'FACE À '+alias.toUpperCase(),201,382,12,muted);
  panel(17,403,368,90,20);
  [r.w,r.d,r.l].forEach((value,i)=>{
   const x=79+i*122;
   if(i)line(x-61,421,x-61,475,'#fffbdd35');
   label(value,x,433,32,[sea,cream,burn][i]);
   micro([value>1?'Victoires':'Victoire',value>1?'Nuls':'Nul',value>1?'Défaites':'Défaite'][i],x,468,14,cream)
  });
  const result=v.winner===1?'Victoire':v.winner===-1?'Défaite':'Match nul';
  label(result,201,538,29,v.winner>0?sea:v.winner<0?burn:cream);
  if(r.history.length>1){arrow(44,555,-1);arrow(358,555,1)}
  label(v.points[0]+' – '+v.points[1],201,587,38,cream);
  micro(left,85,589,15,sea,'center',110);micro(right,317,589,15,burn,'center',110);
  wrap(v.tie?'Deux critères chacun. Le jury départage les joueurs.':v.winner?'Le joueur qui remporte le plus de critères gagne le duel.':'Même bilan pour les deux joueurs.',201,644,15,319,muted);
  btn(33,689,336,52,v.tie?'Voir le départage':'Comparer les scores');
 }
 function verdict(t,a){
  const v=hist(),dt=quiet()?5:a,k=out(dt/.35);pack();alpha(k);
  box(0,0,402,874,0,'#000f16d9');pack(0,42*(1-k));
  panel(15,102,372,662,25);
  micro('JURY  ·  '+dateLabel(v.day).toUpperCase(),201,136,13,gold);
  label(v.tie?'Le départage':'Les quatre critères',201,174,28);
  const same=v.myBuddie===v.buddie;const x1=same?'Toi':name(v.myBuddie),x2=same?'Adversaire':name(v.buddie);
  label(x1,93,226,19,sea,800,'Baloo','center',120);label(v.points.join(' – '),201,226,27);label(x2,309,226,19,burn,800,'Baloo','center',120);
  ['Terpènes','Cannabinoïdes','Visuel','Rendement'].forEach((v1,i)=>strip(v1,274+i*53,v.totals[0][i],v.totals[1][i],dt-.15-i*.13));
  line(42,473,360,473,'#ffdfb841');
  const foot=v.tie?(v.tieIndex===0?'La plus faible note de chaque joueur départage le duel.':'Le jury compare la note n° '+(v.tieIndex+1)+' en partant de la plus faible.'):'Le jury compare les quatre critères. Une égalité sur un critère vaut zéro point.';
  wrap(foot,201,516,15,318,cream,3);
  const val=v.tie||v.points;
  pack(201,592,0,max(.001,pop((dt-1.05)/.55)));
  for(let i of [-1,1]){const color=i<0?sea:burn;box(i*89-45,-29,90,58,14,'#082527',color,1.7);label(val[i<0?0:1],i*89,0,33,color)}
  label(val[0]===val[1]?'=':val[0]>val[1]?'>':'<',0,0,31,gold);back();
  pack();alpha(soft((dt-1.45)/.45));
  label(v.winner?(same?(v.winner===1?'Tu gagnes !':'Défaite'):(v.winner===1?x1:x2)+' gagne !'):'Match nul',201,656,24,gold,800,'Baloo','center',331);back();
  btn(39,693,324,48,'Retour aux rivalités',false);back();back()
 }

 function medal(i,x,y,r,t,done,flash=0){
  pack(x,y,0,r/50);
  const accent=done?[gold,sea,'#9ccfff'][i]:'#95b8b2',band=done?['#b74924','#14806a','#305e94'][i]:'#486462';
  for(let f of [-1,1]){
   pack(0,0,-.28*f);
   poly([3*f,18,28*f,18,30*f,70,17*f,61,3*f,69],band,'#092528',2);
   line(f*23,36,f*24,61,accent,2);back()
  }
  dot(0,4,50,'#031d21aa');medalRing(0,0,50,accent);
  for(let k=0;k<16;k++){
   const h=k*turn/16;dot(cos(h)*46,sin(h)*46,1.3,'#76531d80')
  }
  dot(0,0,38,grad(0,-35,0,38,band,'#0b2f36'),accent,2);
  rays(0,0,36,t*.16,accent,13,.13);
  emblem(i,0,-3,27,accent);
  if(done){spark(-34,-35,8+sin(t*3)*2,cream,t*.3);spark(32,35,6,cream)}
  if(flash>0){pack();dot(0,0,49,null);c.clip();shine(-50,-50,100,100,flash);back()}
  back()
 }
 function missionView(t,a){
  heading('Mes missions');
  const count=b.missions.filter(m=>m.done).length;
  micro(count+' / 3  ÉCUSSONS OBTENUS',201,143,13,sea);
  const sections=[['DU JOUR',180],['DE LA SEMAINE',538]];
  for(let [txt,y] of sections){
   micro(txt,24,y,13,gold,'left');
   const last=y>200?161:97;
   line(last,y,374,y,'#e1c38f77');spark(374,y,4,gold);
  }
  for(let i=0;i<3;i++){
    const m=b.missions[i],y=[202,360,560][i],dt=a-i*.12,show=out(dt/.46),p=out((dt-.22)/.8);
    pack((1-show)*55,0);alpha(show);
    panel(17,y,368,143,18);
    const active=badge===i;
    if(active)box(18,y+1,366,141,17,null,sea,2.4);
    glow(71,y+68,66,72,m.done?'#ffcd52':'#bee2cd',m.done?.24:.09);
    medal(i,72,y+61,34,t,m.done,unit((dt-.77)/1.1));
    label(m.title,126,y+29,20,cream,800,'Baloo','left',211);
    poly([356,y+23,361,y+29,356,y+35],null,gold,2.5,false);
    wrap(m.description,126,y+65,13.7,241,muted,2,'left');
    const color=m.done?sea:gold;
    box(126,y+91,184,8,4,'#031e24');
    if(m.current&&p>0){box(126,y+91,184*p*m.current/m.goal,8,4,grad(126,0,298,0,'#1ea988',color));dot(126+184*p*m.current/m.goal,y+95,3.8,cream)}
    micro(m.current+' / '+m.goal,362,y+96,13,cream,'right');
    micro(active?'Équipé':m.status==='closed'?'Manqué':m.done?'Obtenu':'En cours',72,y+121,12.4,active?sea:m.status==='closed'?burn:cream);
    micro('Écusson '+m.badge,126,y+121,13,gold,'left');
    if(m.done){dot(351,y+121,10,color);poly([346,y+121,350,y+125,356,y+117],null,ink,2.7,false)}
    back()
  }
  if(badge>=0){
    const p=pop((t-badgeAt)/.39);
    pack(201,738,0,quiet()?1:max(.01,p));emblem(badge,-104,0,14,gold);
    label(b.missions[badge].badge+' équipé',9,0,19,sea);back()
  }else micro(b.today?'Écussons décoratifs du club':'Validation à la fin des six étapes',201,737,14,muted)
 }
 function reason(m,i){
   if(!m.done)return m.description;
   if(i===2)return 'Tu as terminé '+b.weekDays+' journées de championnat cette semaine.';
   if(i===1)return m.proof||m.description;
   return 'Tu as joué tes trois jetons de Botte au cours de la même partie.'
 }
 function prize(t,dt,i){
   const m=b.missions[i],q=out(dt/.28),p=pop((dt-.08)/.61),done=m.done;
   pack();alpha(q);box(0,0,402,874,0,'#010f18dc');pack(0,52*(1-q));
   panel(18,115,366,619,24);
   pack();box(23,120,356,609,20,null);c.clip();
   glow(201,324,235,222,done?'#ffbd3c':'#33b8ae',.33);
   rays(201,320,245,t*.1,done?gold:muted,32,.14);back();
   micro(m.period==='day'?'MISSION DU JOUR':'MISSION DE LA SEMAINE',201,157,13,sea);
   label(m.title,201,194,27,cream);
   pack(201,314,0,max(.01,p));medal(i,0,sin(t*2.7)*3,77,t,done,unit((dt-.71)/1.14));back();
   if(done)bursts(dt-.32,201,322,67);
   label(m.badge,201,475,36,gold,900);
   micro(done?'ÉCUSSON OBTENU':m.status==='closed'?'OBJECTIF MANQUÉ':'EN COURS',201,512,13,done?sea:cream);
   wrap(reason(m,i),201,557,15,316,cream,3);
   micro(m.current+' / '+m.goal+'   ·   '+(m.period==='day'?dateLabel(b.day):'Semaine du '+dateLabel(b.weekStart)),201,601,14,muted);
   btn(40,634,322,50,done?(badge===i?'Retirer l’écusson':'Équiper l’écusson'):'Retour aux missions');
   if(done)micro('Retour aux missions',201,710,14,cream);
   back();back()
 }
 function paint(at){
  if(dead)return;const t=quiet()?0:at,a=quiet()?10:at-entered;
  backdrop(t);
  const q=out(a/.33);
  pack(navDir*54*(1-q),0);alpha(q);
  if(tab===0)buddiesView(t,a);else if(tab===1)rivalView(t,a);else missionView(t,a);back();
  header(t);nav(t);
  if(!quiet()&&badge>=0&&t-badgeAt<.79){
    const p=soft((t-badgeAt)/.79),q=sin(p*PI);
    const x=72+89*q-35*p,y=[263,421,621][badge]*(1-p)+38*p;
    glow(x,y,56,56,sea,q*.49);pack();alpha(1-soft((p-.78)/.22));
    medal(badge,x,y,32-17*p+10*q,t,true,p);back()
  }
  if(modal==='jury')verdict(t,quiet()?6:at-popupAt);
  else if(modal)prize(t,quiet()?6:at-popupAt,+modal.slice(-1));
 }
 function announce(){
  const item=get(0),v=hist();
  sr.textContent=modal==='jury'?('Résultat '+v.points.join(' à ')+(v.tie?' Départage '+v.tie.join(' à '):'')):modal?b.missions[+modal.slice(-1)].description:
   tab===0?item?name(item.id)+'. '+powerText[item.skill].join('. ')+(item.rest?' Au repos.':''):'Aucun Buddie':
   tab===1?v?('Face à '+rival().name+'. '+rival().w+' victoire(s), '+rival().d+' nul(s), '+rival().l+' défaite(s).'):'En attente d’un duel.':
   b.missions.map(m=>m.title+' '+m.current+' sur '+m.goal).join('. ')+(badge<0?'':'. '+b.missions[badge].badge+' équipé')
 }
 function controls(focus){
  const keep=sh.activeElement?.dataset.club;
  hit.replaceChildren();targets.clear();
  function add(id,x,y,w,h,desc,active){
    const z=document.createElement('button');z.type='button';z.dataset.club=id;z.setAttribute('aria-label',desc);
    if(active!==undefined)z.setAttribute('aria-pressed',active?'true':'false');
    Object.assign(z.style,{left:x/402*100+'%',top:y/874*100+'%',width:w/402*100+'%',height:h/874*100+'%'});
    hit.append(z);targets.set(id,z)
  }
  if(modal){
    if(modal==='jury')add('back',39,690,324,57,'Retour aux rivalités');
    else{
     const i=+modal.slice(-1),m=b.missions[i];
     add(m.done?'equip':'back',40,630,322,59,m.done?(badge===i?'Retirer':'Équiper')+' '+m.badge:'Retour aux missions');
     if(m.done)add('back',65,690,272,45,'Retour aux missions')
    }
  }else{
    add('close',336,9,56,56,'Fermer le club');
    if(tab===0&&get(0)){
     const v=get(0);
     if(buddies.length>1){add('prev',3,166,86,220,'Buddie précédent');add('next',313,166,86,220,'Buddie suivant')}
     if(onSelect&&!v.rest){add('test',27,678,171,58,'Tester le pouvoir');add('pick',201,678,172,58,'Choisir '+name(v.id))}
     else add('test',32,678,338,58,'Tester le pouvoir de '+name(v.id));
    }
    if(tab===1&&hist()){
     if(b.rivals.length>1){add('oppPrev',1,183,68,162,'Rival précédent');add('oppNext',333,183,68,162,'Rival suivant')}
     if(rival().history.length>1){add('older',8,510,73,68,'Duel plus ancien');add('newer',321,510,73,68,'Duel plus récent')}
     add('jury',28,686,346,59,hist().tie?'Voir le départage':'Comparer les scores')
    }
    if(tab===2)b.missions.forEach((v,i)=>add('goal'+i,17,[202,360,560][i],368,143,v.title+'. '+v.description+' '+v.current+' sur '+v.goal+'. '+v.badge));
    tabs.forEach((v,i)=>add('tab'+i,134*i,775,134,96,v,i===tab))
  }
  announce();
  const next=targets.get(focus)||targets.get(keep)||targets.values().next().value;
  if(!manual&&next)next.focus({preventScroll:true})
 }
 function action(k){
  if(dead||!targets.has(k))return false;
  let focus=null,resetScroll=false;
  if(k==='close'){destroy();onClose?.();return true}
  if(k.startsWith('tab')){
    const next=+k.slice(-1);navDir=Math.sign(next-tab);tab=next;entered=time;moveAt=-10;offset=0;fxId=-1;resetScroll=true
  }else if(k==='next'||k==='prev'){
    offset=k==='next'?1:-1;bi=(bi+offset+buddies.length)%buddies.length;moveAt=time;fxId=-1;
  }else if(k==='test'){fxId=get(0).id;fxAt=time;if(quiet())fxAt-=5}
  else if(k==='pick'){
    const v=get(0);
    if(v&&!v.rest&&onSelect&&onSelect(v.id)!==false){selected=v.id;destroy();onClose?.();return true}
  }else if(k==='oppPrev'||k==='oppNext'){
    ri=(ri+(k==='oppNext'?1:-1)+b.rivals.length)%b.rivals.length;hi=0;moveAt=time;
  }else if(k==='older'||k==='newer'){
    const len=rival().history.length;hi=(hi+(k==='older'?1:-1)+len)%len;moveAt=time;
  }else if(k==='jury'||k.startsWith('goal')){
    modal=k;popupAt=time;resetScroll=true;
  }else if(k==='back'||k==='equip'){
    if(k==='equip')equip(+modal.slice(-1));focus=modal;modal='';resetScroll=true
  }
  if(resetScroll)outer.scrollTop=0;
  prefetch();controls(focus);paint(time);
  return true
 }
 let gesture=null,suppress=0;
 on(stage,'pointerdown',e=>{gesture={x:e.clientX,y:e.clientY,id:e.pointerId}});
 on(stage,'pointercancel',()=>gesture=null);
 on(stage,'pointerup',e=>{
   if(!gesture||gesture.id!==e.pointerId||modal)return;
   const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;gesture=null;
   if(abs(dx)>40&&abs(dx)>abs(dy)*1.4){
     const key=tab===0?(dx<0?'next':'prev'):tab===1?(dx<0?'oppNext':'oppPrev'):null;
     if(key&&action(key))suppress=performance.now()+240
   }
 });
 on(hit,'click',e=>{if(performance.now()<suppress)return;const k=e.target.dataset.club;if(k)action(k)});
 on(root,'keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();action(modal?'back':'close')}
   if(e.key==='Tab'){const list=[...targets.values()],idx=list.indexOf(sh.activeElement);e.preventDefault();list[(idx+(e.shiftKey?-1:1)+list.length)%list.length]?.focus()}
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){const next=e.key==='ArrowRight';if(action(tab===0?next?'next':'prev':next?'oppNext':'oppPrev'))e.preventDefault()}
 });
 function tick(now){
   if(dead||document.hidden||manual)return;
   time+=stamp?max(0,min(.1,(now-stamp)/1000)):0;stamp=now;paint(time);
   if(!quiet())running=requestAnimationFrame(tick)
 }
 function go(){cancelAnimationFrame(running);stamp=0;if(!dead&&loaded&&!manual&&!document.hidden)running=requestAnimationFrame(tick)}
 const obs=typeof ResizeObserver==='function'?new ResizeObserver(size):null;
 if(!manual)obs?.observe(outer);on(window,'resize',size);on(motion,'change',go);on(document,'visibilitychange',go);
 function destroy(){
   if(dead)return;dead=true;ac.abort();obs?.disconnect();cancelAnimationFrame(running);root.remove();canvas.width=canvas.height=1;if(last?.isConnected)last.focus({preventScroll:true})
 }
 size();
 const ready=Promise.all([fetchArt('bg'),prefetch(),...['800 22px Baloo','700 13px S'].map(f=>document.fonts?.load(f).catch(()=>null))]).then(()=>{
    if(dead)return;loaded=true;entered=-.36;controls('close');paint(0);go()
 });
 return {ready,destroy,...(manual?{canvas,draw(t){time=t;paint(t)},action(k,t){time=t;return action(k)},load:ids=>Promise.all(ids.map(fetchArt)),assets}: {})}
}

