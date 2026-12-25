import {de as de116} from './des116-51c3ab945f2a.js';
import {tirage116,victoire116} from './arena116-7860e866ccd6.js';
/* Kanab Quest · V11 · Championnat. Généré par scripts/generer-champion-v11.mjs. */
/* Table vivante. Les faces et totaux ont déjà été validés par le moteur.
   Une seule couche décorative par geste, sans capture du pointeur ni du clavier. */
const KqTable11=(()=>{
  let layer=null, tracks=[], sx=0, sy=0;
  const ease='cubic-bezier(.16,.76,.25,1)',gold='#ffb920',jade='#00ad91';
  function stop(){
    for(const a of tracks)a.cancel();
    tracks=[];
    layer?.remove();layer=null;
    window.removeEventListener('scroll',moved,true);
    window.removeEventListener('resize',stop);
    window.removeEventListener('pagehide',stop);
  }
  function moved(e){
    if(e.target!==document||Math.abs(scrollX-sx)>1||Math.abs(scrollY-sy)>1)stop();
  }
  function div(parent,css){
    const el=document.createElement('div');
    el.style.cssText='position:absolute;box-sizing:border-box;pointer-events:none;'+css;
    parent.appendChild(el);
    return el;
  }
  function start(){
    stop();
    if(!Element.prototype.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return false;
    sx=scrollX;sy=scrollY;
    layer=div(document.body,'position:fixed;inset:0;overflow:hidden;isolation:isolate;z-index:1010;user-select:none;');
    layer.setAttribute('aria-hidden','true');
    window.addEventListener('scroll',moved,true);
    window.addEventListener('resize',stop);
    window.addEventListener('pagehide',stop);
    return true;
  }
  // La dernière animation terminée retire tous les doublons en même temps.
  function run(el,frames,duration,delay=0,easing='linear'){
    const a=el.animate(frames,{duration,delay,easing,fill:'both'});
    tracks.push(a);
    a.onfinish=()=>{if(tracks.includes(a)&&tracks.every(v=>v.playState==='finished'))stop()};
    return a;
  }
  const pos=(x,y,w,h=w)=>'left:'+(x-w/2)+'px;top:'+(y-h/2)+'px;width:'+w+'px;height:'+h+'px;';
  const box=el=>{const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height}};
  const tr=(x,y,s=1,r=0)=>'translate3d('+x+'px,'+y+'px,0) rotate('+r+'deg) scale('+s+')';
  const frame=(offset,transform,opacity=1)=>({offset,transform,opacity});
  function mask(el,duration){
    run(el,[{opacity:0},{opacity:0,offset:.87},{opacity:1}],duration);
  }
  function ripple(x,y,size,color,delay){
    const ring=div(layer,pos(x,y,size)+'border:2px solid '+color+';box-shadow:0 0 0 1px #fff4ad,0 0 9px '+color+'80,inset 0 0 8px '+color+'60;border-radius:50%;');
    run(ring,[frame(0,'scale(.26)',0),frame(.14,'scale(.57)',.95),frame(1,'scale(1.47)',0)],275,delay,'ease-out');
  }
  function glitter(x,y,r,delay,n=7,color=gold){
    for(let i=0;i<n;i++){
      const a=i*2.39996+.51+delay*.01, d=r*(.78+(i%4)*.11),u=Math.cos(a)*d,v=Math.sin(a)*d;
      const star=div(layer,pos(x,y,i%3===0?13:7)+'background:radial-gradient(closest-side,#fff 8%,#fff5b4 35%,'+color+' 70%);clip-path:polygon(50% 0,62% 35%,100% 50%,62% 62%,50% 100%,36% 62%,0 50%,36% 35%);');
      run(star,[frame(0,tr(u*.24,v*.24,0),0),frame(.28,tr(u*.76,v*.76,1.3,30)),frame(1,tr(u,v+8,0,110),0)],270+(i%3)*35,delay+(i%4)*14);
    }
  }
  // Le ruban suit une courbe quadratique, chacun de ses fragments voyage
  // sur le même tracé que la tête. Les coordonnées restent liées à la table.
  function trail(curve,duration,delay,color){
    for(let i=7;i>=0;i--){
      const dot=div(layer,pos(0,0,11-i)+'border-radius:50%;background:#fffdcb;box-shadow:0 0 1px 2px '+color+',0 0 9px 3px '+color+'b0;');
      const frames=[];
      for(let j=0;j<=16;j++){
        const t=j/16,[x,y]=curve(t);
        frames.push(frame(t,tr(x,y,1-.38*t),Math.min(1,t*7,(1-t)*9)*(1-i*.094)));
      }
      run(dot,frames,duration,delay+i*10);
    }
  }
  function bump(el,delay,color){
    if(!el)return;
    const cs=getComputedStyle(el);
    const plain={backgroundColor:cs.backgroundColor,color:cs.color,boxShadow:cs.boxShadow,transform:'scale(1)'};
    run(el,[plain,{offset:.33,backgroundColor:color,color:'#082a25',boxShadow:'0 0 0 4px '+color+',0 0 12px '+color,transform:'scale(1.19)'},plain],280,delay);
  }
  const pips=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
  // Six faces en perspective. L'opposée fait toujours sept avec la face visible.
  function cube(node,n,size){
    const body=div(node,'inset:0;transform-style:preserve-3d;');
    const [side,top]=[null,[3,2],[3,6],[6,2],[1,2],[3,1],[4,2]][n];
    const faces=[n,7-n,side,7-side,top,7-top];
    const angles=['rotateY(0deg)','rotateY(180deg)','rotateY(90deg)','rotateY(-90deg)','rotateX(90deg)','rotateX(-90deg)'];
    const tones=['#fffdfa','#ffdda3','#efb657','#f7d99a','#fff7cc','#cc822f'];
    faces.forEach((value,i)=>{
      const spots=pips[value].map(k=>'radial-gradient(circle at '+(25+k%3*25)+'% '+(25+Math.floor(k/3)*25)+'%,#052521 0 8%,#275247 9% 11%,#fff5bc 12%,transparent 14%)');
      const face=div(body,'inset:0;border:1.75px solid #163933;border-radius:18%;transform:'+angles[i]+' translateZ('+size*.494+'px);backface-visibility:hidden;background:'+spots.join(',')+',linear-gradient(145deg,'+tones[i]+',#ffe4ad);box-shadow:inset 1px 1.5px 1px #fff9,inset -2px -2px 2px #be701f66;');
      face.style.webkitBackfaceVisibility='hidden';
    });
    // Les joues internes ferment les coins arrondis pendant les rotations.
    for(const a of angles)div(body,'inset:3%;border-radius:10%;background:#775328;transform:'+a+' translateZ('+size*.445+'px);backface-visibility:hidden;');
    return body;
  }
  function tumble116(node,n,size,sign,delay,clock){
    if(!(size>0))return false;
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
    if(!c)return false;
    canvas.style.cssText='position:absolute;width:200%;height:200%;left:-50%;top:-50%;pointer-events:none';
    const px=Math.ceil(size*2*Math.min(2,devicePixelRatio||1));
    canvas.width=canvas.height=px;
    c.scale(px/(2*size),px/(2*size));
    node.appendChild(canvas);
    function frame(){
      if(!canvas.isConnected||clock.playState==='idle')return;
      const t=Math.max(0,Math.min(1,((clock.currentTime||0)-delay)/615));
      const settle=Math.max(0,1-t/.61);
      const bounce=Math.max(0,1-(t-.53)/.44);
      const pulse=t<.53?0:Math.sin((t-.53)*28)*bounce*bounce;
      c.clearRect(0,0,size*2,size*2);
      de116(c,n,size,size,size,-5.6*settle+.64*pulse,sign*(4.4*settle-.46*pulse),.1*pulse);
      if(t<1&&clock.playState!=='finished')requestAnimationFrame(frame);
    }
    try{frame();return true}catch{canvas.remove();return false}
  }
  function roll(die,index){
    const {x,y,w}=box(die),n=Number(die.className.match(/\bn([1-6])\b/)?.[1]||die.querySelectorAll('i').length),delay=42*index;
    if(!n){
      run(die,[frame(0,'scale(.66)',0),frame(.78,'scale(1.1)'),frame(1,'scale(1)')],320,145);
      return;
    }
    const sign=index%2?1:-1;
    const shadow=div(layer,pos(x,y+w*.42,w,w*.32)+'border-radius:50%;background:radial-gradient(ellipse,#30190194,transparent 71%);');
    const dieBox=div(layer,pos(x,y,w)+'perspective:360px;');

    const fall=[];
    for(let j=0;j<=12;j++){
      const t=j/12;
      fall.push(frame(t*.56,tr(sign*72*(1-t)*(1-t),-64*(1-t*t)-11*Math.sin(t*Math.PI),1.33-.33*t,-sign*18*(1-t)),Math.min(1,t*5)));
    }
    fall.push(frame(.61,'scale(1.11,.84) translateY(3px)'),frame(.72,tr(-sign*4,-13,1.06,5)),frame(.84,tr(0,0)),frame(.91,tr(1,-3,1,-2)),frame(1,tr(0,0),0));
    run(dieBox,fall,615,delay);
    const model=tumble116(dieBox,n,w,sign,delay,tracks.at(-1))?null:cube(dieBox,n,w);
    const spin=(u,v)=>'rotateX('+u+'deg) rotateY('+(v*sign)+'deg)';
    if(model)run(model,[frame(0,spin(-300,226)),frame(.56,spin(26,-17)),frame(.64,spin(4,4)),frame(.73,spin(-24,17)),frame(.84,spin(5,-3)),frame(.92,spin(-4,1)),frame(1,spin(0,0))].map(({offset,transform})=>({offset,transform})),615,delay);
    run(shadow,[frame(0,tr(sign*72,0,.2),0),frame(.56,tr(0,0,1.4)),frame(.72,tr(0,0,.72),.4),frame(.84,tr(0,0,1.1)),frame(1,tr(0,0,1),0)],615,delay);
    mask(die,615+delay);
    ripple(x,y,w*1.1,gold,delay+337);
    glitter(x,y,w*.95,delay+335,4);
  }
  function swap(first,second){
    if(!first||!second||first===second||!start())return;
    const a=box(first),b=box(second),v=Math.sign(a.y-b.y)||1;
    const arc=Math.min(56,a.w*1.06+Math.abs(a.y-b.y)*.055);
    [first,second].forEach((el,i)=>{
      const p=i?b:a,q=i?a:b,dir=(i?-1:1)*v;
      const point=t=>[q.x+(p.x-q.x)*t+dir*arc*Math.sin(t*Math.PI),q.y+(p.y-q.y)*t];
      const frames=[];
      for(let j=0;j<=14;j++){
        const t=j/14,z=Math.sin(t*Math.PI),[x,y]=point(t);
        frames.push(frame(.78*t,tr(x-p.x,y-p.y,1+.21*z,dir*z*25)));
      }
      frames.push(frame(.865,'scale(1.09,.92)'),frame(.938,'scale(.96,1.04)'),frame(1,'scale(1)'));
      if(!el.classList.contains('empty'))trail(point,238,0,i?jade:gold);
      run(el,frames,306);
      ripple(p.x,p.y,p.w*1.05,i?jade:gold,229);
      bump(el.nextElementSibling,243,i?'#87e4c3':'#ffd477');
      glitter(p.x,p.y,p.w*.9,216,4,i?jade:gold);
    });
  }
  function pick(page,index){
    const die=page.querySelectorAll('.lane .die')[index];
    if(!die||!start())return;
    const {x,y,w}=box(die);
    ripple(x,y,w*1.23,gold,4);
    run(die,[frame(0,'scale(1)'),frame(.24,'scale(1.13,.91)'),frame(.57,tr(0,-6,1.16,-7)),frame(.84,tr(0,-1,1.02,3)),frame(1,'scale(1)')],285);
  }
  function shine(node,delay,duration){
    const clip=div(node,'inset:0;overflow:hidden;border-radius:7px;');
    const gloss=div(clip,'inset:-30% -55%;background:linear-gradient(110deg,transparent 32%,#8dfff535 37%,#fff7a85e 42%,#fffdf5ce 46%,#d1fff6aa 48%,transparent 51%,transparent 54%,#fff9 56%,#ffe4a544 58%,transparent 65%);mix-blend-mode:screen;');
    run(gloss,[frame(0,'translateX(-73%)',0),frame(.1,'translateX(-55%)'),frame(.9,'translateX(55%)'),frame(1,'translateX(73%)',0)],duration,delay);
  }
  function cardObject(art,x,y){
    const w=art.offsetWidth,h=art.offsetHeight;
    const node=div(layer,pos(x,y,w,h)+'border-radius:8px;outline:1.6px solid #1f382c;box-shadow:0 4px 3px #24160680;');
    const pic=art.cloneNode(false);
    pic.style.cssText='width:100%;height:100%;display:block;object-fit:cover;border-radius:7px;';
    node.appendChild(pic);
    return node;
  }
  function arrive(page){
    const art=page.querySelector('.cardline .art');
    if(!art)return;
    const {x,y}=box(art);
    const card=cardObject(art,x,y);
    const move=(dx,dy,a,r,k)=>'perspective(520px) translate3d('+dx+'px,'+dy+'px,0) rotateY('+a+'deg) rotateZ('+r+'deg) scale('+k+')';
    mask(art,530);
    run(card,[frame(0,move(94,57,86,20,.78),0),frame(.22,move(54,-5,60,8,.97)),frame(.54,move(-3,-8,-14,-9,1.12)),frame(.76,move(1,0,3,-2,.99)),frame(.88,move(0,-1,0,-5,1.01)),frame(1,move(0,0,0,-4,1),0)],530);
    shine(card,125,325);
    glitter(x,y,art.offsetWidth*.93,290,5);
  }
  function deal(page){
    if(!start())return;
    arrive(page);
    page.querySelectorAll('.lane .die').forEach(roll);
  }
function activer117(card,clock,info){
 if(!info?.KQ?.C[info.id]||!clock)return;
 const {id,buddy,portrait,KQ}=info;
 const draw=director11(KQ).medaillon117;
 const items=[];
 function add(host,css,px,isBuddy){
  const node=document.createElement('canvas'),c=node.getContext('2d');
  if(!c)return;
  node.dataset.effet117=isBuddy?'buddy':'botte';
  node.setAttribute('aria-hidden','true');
  node.style.cssText='position:absolute;pointer-events:none;z-index:3;'+css;
  node.width=node.height=Math.min(360,Math.ceil(px*Math.min(2.5,devicePixelRatio||1)));
  c.translate(node.width/2,node.height/2);
  c.scale(node.width/272,node.height/272);
  host.appendChild(node);
  items.push({node,c,isBuddy});
 }
 const w=card.offsetWidth;
 if(w>12)add(card,'width:118%;height:auto;left:-9%;top:48%;margin-top:-59%;',w*2,false);
 if(portrait&&buddy>0){
  const p=box(portrait),d=Math.min(p.w,p.h);
  if(d>=22&&p.x>d*.5&&p.x<innerWidth-d*.5&&p.y>d*.5&&p.y<innerHeight-d*.5)
   add(layer,pos(p.x,p.y,d*1.35),d*1.6,true);
 }
 function tick(){
  if(!card.isConnected||clock.playState==='idle'||!items.length)return;
  const u=Math.min(1,Math.max(0,(clock.currentTime||0)/702));
  for(const {node,c,isBuddy} of items){
   if(!node.isConnected)continue;
   try{draw(c,id,buddy,u,isBuddy)}catch{node.remove()}
  }
  if(u<1&&clock.playState!=='finished')requestAnimationFrame(tick);
 }
 tick();
}
  function activate(page,on,info){
    const art=page.querySelector('.cardline .art');
    if(!art||!start())return;
    const {x,y}=box(art),w=art.offsetWidth,h=art.offsetHeight;
    const card=cardObject(art,x,y);
    if(!on){
      mask(art,305);
      run(card,[frame(0,tr(0,0,1,-4)),frame(.26,tr(4,-9,1.14,2)),frame(.68,tr(-2,3,.94,-7)),frame(1,tr(0,0,1,-4),0)],305);
      return;
    }
    const dx=Math.min(w*.74,innerWidth-x-w),dy=-Math.min(36,h*.33),X=x+dx,Y=y+dy;
    const glow=div(layer,pos(X,Y,h*2.65)+'background:radial-gradient(circle,#fffbd4 0%,#ffb415a6 23%,#ffd46544 44%,transparent 67%);border-radius:50%;');
    const rays=div(glow,'inset:0;background:repeating-conic-gradient(from 25deg,#fba90866 0deg 5deg,transparent 6deg 18deg);mask-image:radial-gradient(#000 12%,transparent 68%);');
    run(glow,[frame(0,'scale(.25)',0),frame(.31,'scale(1.06)'),frame(.62,'scale(1.16)'),frame(1,'scale(.4)',0)],700);
    run(rays,[{transform:'rotate(-24deg)'},{transform:'rotate(38deg)'}],700);
    ripple(X,Y,w*1.66,gold,130);
    mask(art,702);
    card.style.zIndex='2';
    const turn=(k,angle,size,twist)=>'perspective(470px) translate3d('+dx*k+'px,'+dy*k+'px,0) rotateY('+angle+'deg) rotate('+twist+'deg) scale('+size+')';
    run(card,[frame(0,turn(0,0,1,-4)),frame(.1,turn(-.1,-13,.92,-9)),frame(.35,turn(1,16,1.78,6)),frame(.47,turn(.98,3,1.61,1)),frame(.63,turn(1,-9,1.64,-3)),frame(.825,turn(.12,7,1.04,-6)),frame(.89,turn(0,1,.97,-4)),frame(1,turn(0,0,1,-4),0)],702);
    run(card,[{boxShadow:'0 3px 4px #46250555'},{offset:.4,boxShadow:'0 0 0 2px #ffdf71,0 0 0 3px #9b4c04,0 13px 15px #5322008a,0 0 30px #ffc32e'},{boxShadow:'0 2px 3px #46250555'}],660);
    const timer117=tracks.at(-2);
    shine(card,117,356);
    try{activer117(card,timer117,info)}catch{}
    glitter(X,Y,.99*h,177,14);
    const lanes=[...page.querySelectorAll('.lane:not(.labels)')];
    const targets=lanes.filter(l=>l.querySelector('em'));
    if(!targets.length&&page.querySelector('.cardline h2')?.textContent==='Gros molosse')targets.push(lanes[3]);
    targets.filter(Boolean).forEach((lane,i)=>{
      const value=lane.children[2],p=box(value);
      const bend=(X+p.x)/2+(Y<p.y?-40:30),peak=Math.min(Y,p.y)-43;
      const curve=t=>[(1-t)**2*X+2*t*(1-t)*bend+t*t*p.x,(1-t)**2*Y+2*t*(1-t)*peak+t*t*p.y];
      const delay=248+i*32,color=lane.querySelector('em')?.textContent.trim().startsWith('-')?'#ed9340':jade;
      trail(curve,269,delay,color);
      ripple(p.x,p.y,44,color,delay+225);
      bump(value,delay+245,color===jade?'#90edc2':'#ffb880');
      glitter(p.x,p.y,34,delay+240,5,color);
    });
  }
  function flair(page,mode,index){
    deal(page);
    if(!layer)return;
    const rows=[...page.querySelectorAll('.lane:not(.labels)')];
    if(!rows.length)return;
    if(mode==='patte'){
      const hint=page.querySelector('.lane+small')?.textContent||'';
      const row=rows[index]||rows.find(l=>hint.includes(l.querySelector('.axis').firstChild.textContent.trim()));
      if(!row)return;
      const cell=row.children[2],{x,y}=box(cell);
      const stamp=div(layer,pos(x,y,53)+'border-radius:50%;background:linear-gradient(135deg,#fff1a7,#ffb530);box-shadow:0 3px 0 #773300,0 0 0 2px #643900,0 0 0 4px #ffdf75,0 5px 10px #733c0055;');
      for(const [u,v,w,h,d] of [[26,33,23,16,0],[12,24,7,10,-20],[21,16,8,11,-7],[31,16,8,11,7],[40,24,7,10,20]])
        div(stamp,pos(u,v,w,h)+'border-radius:60% 60% 44% 44%;background:#583317;transform:rotate('+d+'deg);');
      run(stamp,[frame(0,tr(6,-60,1.65,-26),0),frame(.37,tr(0,0,.91,-14)),frame(.54,tr(0,-4,1.03,-13)),frame(.73,tr(0,0,.98,-14)),frame(1,tr(0,0,.18,0),0)],495,330);
      ripple(x,y,65,gold,502);
      bump(cell,752,'#ffde72');glitter(x,y,43,536,9);
      return;
    }
    const cells=rows.map(l=>l.children[3]),first=box(cells[0]),last=box(cells.at(-1)),size=Math.min(first.w,48);
    const lens=div(layer,pos(first.x,first.y,size)+'border-radius:50%;background:linear-gradient(130deg,#fffd 8%,#96fffc77 29%,transparent 31% 42%,#fff7 43% 46%,#00ffeb25 53% 85%,#fffc);box-shadow:inset 0 0 0 2px #0e4843,inset 0 0 0 4px #fbc054,inset 0 0 0 5px #0e4843,0 2px 4px #0e484366,0 0 10px #ffcf52;');
    div(lens,'width:9px;height:53%;top:81%;left:77%;transform-origin:top;transform:rotate(-30deg);background:linear-gradient(90deg,#174a39,#41af90,#123126);border:1.5px solid #142721;border-radius:2px 2px 8px 8px;box-shadow:inset 0 4px #fdbd3a,0 2px 2px #613a1b66;');
    const travel=last.y-first.y;
    const path=[frame(0,tr(-16,-23,.35,-12),0)];
    cells.forEach((el,i)=>{
      const p=box(el),t=125+i*137;
      path.push(frame(t/761,tr(p.x-first.x,p.y-first.y,1,-4+i*3)),frame((t+55)/761,tr(p.x-first.x,p.y-first.y,1.1,-3+i*3)));
      run(el,[frame(0,'rotateX(90deg)',0),frame(.59,'rotateX(-15deg) scale(1.09)'),frame(1,'rotateX(0deg) scale(1)')],185,150+t);
      glitter(p.x,p.y,30,159+t,4,jade);
    });
    path.push(frame(1,tr(7,travel+13,.35,22),0));
    run(lens,path,761,151);
  }
  function home(page){
    const cards=[...page.querySelectorAll('.fan .art')];
    if(cards.length!==3||!start())return;
    const center=box(cards[1]),s=cards[1].offsetHeight;
    const halo=div(layer,pos(center.x,center.y,s*2.65,s*1.5)+'background:radial-gradient(ellipse,#ffdf8477,transparent 70%);');
    run(halo,[frame(0,'scale(.3)',0),frame(.45,'scale(1.1)'),frame(1,'scale(1.3)',0)],968);
    for(const i of [0,2,1]){
      const el=cards[i],r=box(el),card=cardObject(el,r.x,r.y),dir=i-1,theta=[-17,3,18][i],d=[60,128,100][i],x=center.x-r.x,y=center.y-r.y;
      const rot=(dx,dy,k,tilt,twist)=>'perspective(440px) translate3d('+dx+'px,'+dy+'px,0) rotateY('+tilt+'deg) rotateZ('+twist+'deg) scale('+k+')';
      mask(el,d+704);
      run(card,[frame(0,rot(x,y+s*.5,.6,80,-21),0),frame(.24,rot(x,y+7,.93,-19,-5)),frame(.48,rot(-dir*7,-8,1.08,4,theta*1.25)),frame(.65,rot(dir*1.5,1,.99,-3,theta*.94)),frame(.79,rot(0,0,1,0,theta)),frame(.91,rot(0,0,1,0,theta)),frame(1,rot(0,0,1,0,theta),0)],704,d);
      shine(card,d+240,347);
    }
    const w=cards[1].offsetWidth;
    for(const side of [-1,1])glitter(center.x+side*w*1.14,center.y-7,s*.49,361+side*35,7);
    page.querySelectorAll('.choices .choice').forEach((el,i)=>{
      run(el,[frame(0,tr(0,13,.97),0),frame(.85,tr(0,-1)),frame(1,tr(0,0))],282,56+i*65,ease);
    });
  }
  function power(page,skill,target){
    const from=page.querySelector('.power .portrait');
    const rows=[...page.querySelectorAll('.lane:not(.labels)')];
    const dest=rows[target]?.querySelector('.die')||page.querySelector('.cardline img');
    if(!from||!dest||!start())return;
    if(skill===1){roll(dest,0);return}
    const a=box(from),b=box(dest);
    const point=t=>[a.x+(b.x-a.x)*t+48*Math.sin(Math.PI*t),a.y+(b.y-a.y)*t-54*Math.sin(Math.PI*t)];
    const med=div(layer,pos(0,0,66)+'background:linear-gradient(155deg,#fff1ad,#e99016 85%);border-radius:50%;border:2px solid #082c2a;box-shadow:0 4px 2px #24160499,0 0 24px #fff3a1,inset 0 2px #fff2bd;');
    if(skill===6){
      med.innerHTML='<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M32 6Q46 15 56 13Q55 45 32 57Q8 47 8 13Q21 12 32 6" fill="#087763" stroke="#092e2c" stroke-width="3"/><path d="M32 9V53Q12 43 10 16Q21 16 32 9" fill="#30bb94"/><path d="M19 30L29 41 46 21" stroke="#fffacc" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }else{
      const img=from.cloneNode();img.style.cssText='position:absolute;inset:5px;width:52px;height:52px;border-radius:50%;object-fit:cover;';med.append(img);
    }
    const fs=[];
    for(let i=0;i<=18;i++){
      const t=i/18,[x,y]=point(t);
      fs.push(frame(.61*t,tr(x,y,.59+.7*Math.sin(Math.PI*t)+.47*t,-24*Math.sin(Math.PI*t))));
    }
    fs.push(frame(.72,tr(b.x,b.y,.86)),frame(.84,tr(b.x,b.y,1.05)),frame(1,tr(b.x,b.y,.22),0));
    trail(point,410,0,jade);run(med,fs,692);ripple(b.x,b.y,66,gold,460);glitter(b.x,b.y,58,458,10);
    if(rows[target])bump(rows[target].children[2],575,'#a8ffd3');
  }
  return {stop,swap,deal,activate,flair,home,pick,power};
})();

export const tableFX=KqTable11;
const FARM11='data:image/webp;base64,UklGRoTTBwBXRUJQVlA4IHjTBwDQxBGdASoABgAEPjEUiEMiISEgqtSsaEAGCWJfI4lOfu7D0+q/+fFajv9RzeHZ/zOb/kz/0+mNzA5ZP//59P8mpGiNnF64oDswdQJCYIrffMf9F/RPIG8S/kf+h/pvuP/yP/AcSggBxh8/7/pegF9idQP/K/ZjzrfZX7We4y8NN8+x/0fy96y+U/d38T/WftV/kf2/+WPlPum91/h/9F/q/7//9v95+E/9f/z/cx4I/X/9L/xf6380ff09z/j/+d/jv9P/8P9D////191/+L/4v9d/uf2s+kn9M/xn/M/yn+k/+H+p//////QP9PP8z/a/8p/5/8R////3+Dv+t/7/+B/sP+x82P7h/y//V/t/9j/9PkX/PP7z/3f8X/p//z/wvq7/5v/r/3X+8///y0/zv+7/+P+t/5P/4+gL+wf5P/v/579/f+B87//4/5vwZ/5r/of/j/hfAX/Sv83/7/9T+//zI/9v/8f8P/if///o/a5/af9//9f9p/tf///2vsa/pn+N/9H+Z/2H/+/6v0Af/D///9f4uv4B/5////5vcA/53///83pP+pftn5vPpX2//K/zP/MvrH9V/fv87/1P8d8s/5n/1f6/wNe5/2X/q/2P+89g/57+QP4/+O/0//k/yn73/dz+e/63+V/1v7c+jfxz/0/8b/qP/p/pvkF/Jv6D/pP7n/m/+x/i/3Y+y77D/0/6b/i9/5v3+l/9H+i/2vuC+0/1//kf4f/S/+b/T/vp9eX3n/n/2vqb+9f67/0/7L8v/sB/pv99/6P+Z/en/Vf///7/aX/v+//0YfuH/j/dP4A/69/oP/L/qP9z+3P0y/53/3/43/I/cv2rftH+9/+P+8/3n7i///8Dv2B/63+U/1f/0/1P///+P4Afv7/5/iv++////9fxWfvH////Uf4nJMemv1b4soTnFCqZX0jfPgOyzwFBJaWM9VPPm+mdQHWyfFrad1puulSTU48V47ZxvTbZflj3OEKaj7hGlbU8F67rJ7wXKB6Rjkhi8PMGeCeOW+fv+mAJMeya0ZE4fuiKjJRrFuUHZ1U7NXT8HHxg+f7W57FxPxLnF4SjKG5tfILsNkaTRqUqmJt4DHuX5sdUwnSr5vYa1kKPgx40jxKBmzE9Yqioe3XDkO0GJ8qeCXzZgJjxw9nNqd0uyVKODhwNOZ6i27nSMYwjpRsJ3DgFgt9Wxty/8fQdaMoMHKC481hnVC8ly3MEiXZ7PBNHihiOvqF/hCyjEZh9Bof3s0/eyWtI/dYKGrPie7aSR/9Z/8yeG04msXp+fKbTXt0VDfutu8MPchEj3VkNX2jVeJ92UurK9fE0d+hkAbr82JxYT/cZc3vOe9mMAYme4F72CWvK2gvF2/uevXpq+c0sdpIx1qRX9HehYARL2jLfxRDENkDrkAjAXXRekPb3xV/g0nFBzkbYA+COodAjP4WCAKrgg880X5r5no9vywijARFqR+r5R0yQq4r123a4yvYJsZFT7NCBEi/d2WVUEbwMh0D75oLWCpI0vt7rnTcgp6ja+N1ZzZfmJ8Q2q+hiQM2QAIopAJkbZ2CcJpJv6HEbVl+SHWpyhMsts188ojc5yOIbikJ2aSymXaTG+jqBuX2LTxUrzdMNjJbdAuhK9/rIc0/0QMQ3ZzODhsbfqfbrdkm3t+4muuPRO25z4M3UbO5jhdA5X5LUUEXNbmQ9ilOUFV0SVpPsiPxzYIGHJB4QCOzgIg+ctEULX7464h3f/la9Z5AdgS9lGkDtk9RtTS6e9Mie8TCAtr++bzzQU7M3tSpsfkf88wFRre7FK3xEfGFzf/gUR/CeWHh/cimXemUj+nfIn4GG7f7ytGq/vg5ThkDjRjb6C6+7N+SHgLd9MG1XrpIHbkks1CCEN+PkjZuiYZw1XnexxIYQvaZSFElBsBq1WtpVerH7JVx20e8a7fwlzjK1h3EfyGe8Yyk7/1TtyjBkH7SZ2dOnZwAiG/yYG9o5iXjDFPFMK7U94VVYBC7dpuuX468Oyk2br+OWqUGBmDIXwmCwsGJl2Ib5wJtv+oIXUtOEuxno5i0tlAgnV5mZLOdw4Y/5MPUhVUnDWNEpP8lbINAK8yl/TzPTgRmM5b0+iLY5AccAHD5fjR+nBnZvyW1xSercy35Sv5dPpPKtR8BJASrGeUKKF+1Fc6A5omX7TfUVrT2SNhP/BHFS3/gh+dpk1L884TKwaaoRAH2egJR6T+K6Vw0kuJW4yq7/qFsCSPkv92/G+8hlPrBEQmOYdlz+O6pp2E79d49rhLQzvYWRJfYEW3AbJX7bOlHYwrQzx4lJCDKHZ3R8GZdSgA2r5/VuIe8f8eETHL9H6kvuyEJvIlxO+FPfN/sjzVLH9Dq6h97QEHUa5ac+/rVLym2Om9MZ+u5cCFVQrDRXX4ID/VoR2ue6B4zCFbBjE2Kk9jqf9+3Sjjfk5dYh7k0hILPKxxYjX5pnJdrDVKHP9yZ59xBmCS0EOf+rQZvY1l5KMS3kaetxbdzuCwYDCGVS8hDdFct7hLHEVQv5p9xlhbcQ6dcN/D2YC9Qi5RbzPv7cImS5FioK6BOsQSGP5F4N/+vj4urZuMHHnv88fOiV4iJZwOkmQMc1wQcDFsUIroBuFrlTrT2tTjRKaeXENDq1VXrytK2bX5qPBr96c1HH3fkCU//NCg0HpobksncKJh9bEAN8X9T7yClW/8KSW17EPYG1Tq9aCKoqePyYXplrqNHPaP1/VDPB4gb+xTtu2l+vvTKlYTgjCppgPp1yN/VyoFK7buPt8A9auj9WHCv9XWpYMJ/mCKrbG7bSF2xoHHnYBKsNnAbXd6xZFK9msotDgcj5tcWD/1p6ZTlFdXo+am/ZIkzTsoMFyasFjXxG8Ce4chCk15OzHyFB+hy+N/4eSZ68KCdRWmjLsnmOF2kGc2KE7uwAQ8xqCLNEDOZ2tIMpW4SY0dez0DxZnOf1kHKvCbBEu3QmjxRbpJjM9c4QsZZanXUD7/lmfnFFt09bmn/d3ipeqrA7a+RAOYCtEB9U5h2d77Mt4Z8FwscdJCPcKxLiSV3jWK6eEZz7Gh5PNKTv+vN93ouaes4bTu86VGXvPVHViJWbpFo7Vr7RdAXxzRv2VNYF425ZfHOyRT1BJabMwqpbcqn7Iqx4UKLCzbvWptkCHF7sUByGJ9JrSAYo2vQl5VexMKN7HffkJem3cvUT8KBOoDJzlAn72tI06nXRnvJt2l7EanBAhwXg0L8HcLY+1OaKd2uLhM3BOK0eZ6b/oSuCxlU/7iQNtQJab9gH82zJgbP+KP2MR6RUQ3Te3YHUHYXwvqSD3CqGp7F18X5nThhGMTfvDiRIBAYJibIgNqwoGjka/7rcKjJkJ6ezYCfjAuPh7cTsEx0CM3MqevhkQp+tcaCuM2r24LGZ/jLqzQO8VldTTB3flLQeivK/W5y5y0wHI9jo0hul9E4RPqP/641//k9MoYR1GVTin7oagRsPAyEKFWV7vrF+pxNcyoKGoYYOlvBXrih/kWzKaGXflrKCG/SgfjImBm1YYfCbxCKOTLs0NAmJTGkMUAFxpKpfFAyHRg+qoh+lpJS/s+n2+eAeWByfIi5NOB3+ZWbeuNl7yIOQhFXGRJUGLMo4eMuCC8kL3h+3T41XuBLInWSrK6bDjpEVc05GT1knfFEaM1tvJzdf0aaHHGxbvh6LRUxTHKIsIiho3sFMHT2+fRtNEVn9u3ApWZhIkJpCR1xtUP0J1HvjjybmP/+4kJLCSlgF9Di7ifKhgMveze6gmVd0XqSNFhuk47WYf+UqFkgOjdFijIxWQFAaKHw5u6J/MnL7iTkaQSq+mOpW6qVWorH/mso8rCU8f97pdcuZCLNsT49zC4HzIzC9Da7zfmQgXehbUsR8zPziKxFmMtdy0wyYf81Kh3ssVI6D4oqkWn5oPG5+ggePI41+zyTmEezXR5ycp8afL9kibRJb/7r14I4blqsfyAJJl2y6dh5dDRZE+F6KLXv0esRXmg9iCGgzoYD8uRO7D+AsQ8FrCntO2yupbGUxHHRa+3Hzq7DNXmqVgvtKpa6/F08nzjTKOu4OiRJxIk+umA1xeoV6GC0RjlVaPKz12oa2BoisniVj/UEu7srjzCcTtFiJUD6d/q/LOqadK7iDH0t9rI89aw/8R/9yxDkjp39AbD7qomH+2jK//Xua/2lz2VB//OBtyYHxktn6eAWL4UvvIMW6XPXPRBFap6v/M/dW40j7Cz1cJX9pYJ+Sbz0pJAYuc6go1bSlJSPDPSJ55QUzG5DuY+cgTrYB0TYwWbXi6ynoOri2bmeP7vEWEKJJVd+98bknTC7cjaXX1pAA/be8tDY3z94/+cuZL6WwzXrp50PklkSfLSzjqjNFAL8eFyblP0sLHWV9bbSSPQzsJg6vmrGsqzip3U9sBHtZxJ0JVgvxt+VVob9yiG3jsdiY10lHhk5xVq2LrGVgIhnvlhNieuLN3OZfeOHM3uzJbb96FnRg3vixiPRfv5mVRKGk4G37GdQeIPSImdYrJFW0q/JFpGTtB8E76LrcW5U4XNglI0aIEXLRaq1ISy5qBkN8bb89qom5t7sLRWppFaiGMi71QVuXipE/v5pNrQIbS1LvTwJEZ6FyMnhg/sKmVFpmhwbVco6ipKipv9iGFVNjbO0ujBR59dhwuj1ILMBGXCHmEtqjWtwYl1WbZ0WQMeERenDDqT+6um/WstutDZ0HGaSnyG1kdf5YRI6+F6TQpPXLgZi/HgMc2BdmSI+4A4sytfFn+g9WziEO9RKXe3vOE6bb91OzAA5vlD0Gpb5NvmGoxad1LG1cBkXwOatF1n/dhMF4n1xEuUqgcu29U4wRivX561AwYRTcL8p0b7ZERNT80HyKPypvYDgkxpx8rTBqB9g0ZXDR90d0enOL6t2M/+sLn+mf/JGW+yBP/+vV//jz1chQoGhzoLwv7+aN3qiaY3cSWc0NrvaZBRRpbpcsECfO60gBHbm5+94r25CVwJYmeC/xUp1k86CacQWtWoj8BXfyNGs2YTyMhMdr/ZDWxxu2f4qwK9c5eut9llal6KJKeJlwVTAqwpnOPzFBQzp5HGtqUapw3HQlA32EBg7LTczCkaSIFJFtrmVpMrKHMjWeo5ibAGErxiz9jRYJAm9QgVUVzh9rNq+JirmPSAlE0oBFJmmn1lFtvHoXGtgMtwLjOnm2H7i4XEG/1q6CKFdfiR1zjP0I6Me+8g+3Bpjv0i2bCcFN55s4SMt0Bhzn/RfV8lq7sHrTznW1opkPh5b79KlOOxEiEvuvoC/fJXjKiXCrdPkT1Aufymg7cvPc0NWuQV9APsM/+uSSp1Osq/YspRPOQLng+hnZsGGhtjio9S3NnQE5x8c9IUKLEDBodhj8SMgPJdufI9yxOCYKpONBvpYsT3oQRNk5nNyW4ZjtoI3gzTOp6wsqH8k2HkKbvkl/44AJxrozya8e3HwtZzRR1C+dCv6qdwb4xS+nRwRnNPhLftJRSVHjEQxRveuywtVT66H0SwdyhfZpIR8bhviFVh/PD6QubRjj4lMX+iT/wFz4VnH9cyo1+NJYMNjHGgIYOMlUcFP1VWjUJHJK9/mL/a82V0JQyONQYJ9nHUwIZ0IA8OhvrSbn///dHf//+o8B1/xFrv/XWf//5T5dB+cEZzGbOTdJspBzPr9xVwD6muSwIX5BHDT46LWdP4ZftJFwOvaHkOSGdJqYZRikHuQXFrGEGv2FLmMhYB2YZUDELpyxU5PG8pTYetuYzMt0ebBR7RUWH+MbGXqTzp0Jx1Pt4epYTaooJFOnqzB635LXRhk/4mg12B0+wJAx3N8TvkrYvq8XcyVQ8ql0L4jJ8Rc6fMbJMUEL66/P6Z24dEaD+mBWBhqb4ldfUOOEkVG1sGP/7xvZas1BuD+cR1DhvZXgqR6aqOQYzJ4o+owtI7uL8nkNhrbdfGyf8G8FbW/TLWdI8EBwoqxveuid8Xzo06o1uE8Ahbk/P4+PhwzVhi9UM3N3vruHicJTjTeZ1HczpZDzg2Ek85VaGCGOhjntuH3BU76l7KYVLEVtJDfNdHj9ME0nc/dVlJHOg5/bdDwd7L//arSfn135DsWUNcBsNY+9FRtNHRlwXSmen3NKCBvHn/hFhUN28JbD4hrpNkhfPyqrxqlx59bx67UdwvHrXnc/TptDnDsPx6yYbWJY5mdfGVhc7MTbf8AWPZkBu/QqQN4c+lPIPecUJVeQYDuk8HnV2xqAheIc7GBD03ShL1wZ3KIIgs5Rl4N99CSgJ9M6rCphc1vo2fiX9pka9AkaGs8PE3MltGhRt6d9EMOis7FOreqQfcZOOS+TGmQPnuz98F1e+GK9O0vLuIXY///6i///5gP4ekT//J0H+8X0t6Y/7jC4nFKAf7j8//t+3MNitxLrwPMFQlemP0tEc/yzLOs9GK3oteI7liny8kP4cOr4UHRvG5uL4DfzNyjhFp5HKD1l32tHHcjT58zQseh6g9ratycxs2XVb/5/atHemjJT256fcNiAv+iBl88VF1B8iiM89w9omBv1KvMVFuLRmaUI/iFwfdST3385H8nqlv5TfwcjkIYBxyXF6CdA1HP6E5bR64CQZP8C2HiUUxwDldr2+JdZUtV5FOexSM5OvHwEu6j+QG1/v0IQc59GJi2EwyPVtqiomKCedgiGIR2Lyl/6GHnmg2wUacOL+tcy5clR7yJh6tdxGNzEtQSQYgwJQ7RSWyaIp85kMYm3p8TBtCuFAyv7N2HSOculTBDrfjc9WQbIPXMBijSvXrgwdphLh+A/AB1v4fAI0QXe25hiaVNKe4+F/53Q9dnfnZawUSUAAgrrJdYQvvC+LE5/wc8wuNij8H38HL+mkK4gQMBhyUuxmfK+XWAZX4F/k0LLbpuTihRzDmj9gl+wqnNw+9nxeAJ7QHMsGJclJx6StXGqQmzzHPwVAsyQk97h/iTG+9jphaIk1qeSmHRBBJ4acws0bLn67p8rk92GL7xt6Vt6LEdHrp7VaJf5ZVqssoWFDsQjwHfkoPYH3///2P3h//i2xdwcgkvZ/wdP/R52octa3pYDbMs//x9gRX/unonKei7+ckpAzEhZPNG0v/NkXlZs2Jl7KuAdy5GK/moz3l6QQeIZhYYbEJKhJ4KwBQo1pQ3QTzzLqpAKPpau+0KGak6wvDTDrAdakGKhZXloAi+ji5NSA6OPgmJ25Ul2dUzoHH/KxNJZg8u8U5cwRrq7mhLUkYVXHxL4rCJjFeWN+yv1FB2S72ZDfF3bfn6hb/HWm4vldIZwpCFyzvMQJYYBKL2+AQ10eBRk9KaOQo5TajoN76Z3GtxD+X/tUrfUZmny9XdDT4+bHheB49G1ArM8c+Psq+ck7wN3n/jcXdl0NJZoI+243TduZiTP542vTWsfMiDvOHEahFX6+3Af3wtGajLnrTn97ucf73VzF/qkn7Eku/JL+/iZqo9zmL8qnh0UZ9a6N+pv6UGTchqSn0Tje8slr/NCd0FiE2c2YtafnInZmrSCIJP/DRuzPUoabhzWA3uzVi3zCjULz1n9yaQoZvwKN6CwBTMOAg+8OLA9ZCEhHeY791quVKoAnnW4Vuk1n+1bI/10xioUtQ9Cn5TwrEQ7A9p2+1H3Q6zz3yU5fxOFmOwJHpTdpauKUEuXK7BZCWqm00rdjNKPQ5x0WUOQg+pPHqluy//xYkX//7PCLZez4yR/9SfslxZkQeIQFfLnMTAMsPtcDCfSdcd49PDa9ANbEUVRVfqGXbnvpn9U0F5qQx3kUYpZg4v3Gk4B33CgJAgEUMTTnNoa20k0lzab24PG2kL+e9iSitzDY8a+DCngqqOfGDlmSddZXEGcZ0Y0X9epZjFGhbK6hTCW+/HXfHaML8NOieHkfz4MDW6PSYvZWlmj9jw3mWXTu/vSAY0x3OGazHoHae2cXzsvswXZYO3zrIV6aAYY6lsfrYHntOZsxSH0aRaxAbNQG0rLHNtI6z0x4E+R/Wr+HqeSEA0K6r3BBkmYw46/Vogi1ntEY1NCkeI/bP6Yb/I2UGtjo5WW/h0VDMjIZJVXtRnZYKz6o7jumS9f7CFGubsBkEvzS4+wUtuD8sb1lIuj7G9b3kpShcckW++GNdTRikDpQMgNNj6UPA3NUS6UttU4Lc9MeEKZkDLTDR1Y4hcJCqxzWuPUaEOe2r17yUEZoXPGKH0SbyjmhJttS5WL9Gt6ALa//gecon/qSoQfzhky8E07snogspzuoBWGT8EHNLmrRzLUYbfUyxhT8jYXZdfs+2JgglgfJPJ/djlhdZp2kYCIXGLVLVnBAnnaxVA+GAjCeJeMB0kjpizIWmwwT99GHKq8p896JbRkNtXnklHbYehCW4wkLjFVbvOGxhZJ4u9QQjl/+KC2Tv/8ev/ofZL/5cbb+hMQlWZHsh6+/rj7xf/99v33OCctoTPkfI9ziktp88KbS0IzkAn8gxmQd7VK5E77j6x/tXWwQmvRCfZ8Xxu+HRDsZ/SQoqgF2L0nvTTfzyiRp6FWB49lpA/QOglf7twQG1bkW7d08uBCzpHh+bBj/eIpAQfX0IMaRBCP80qtcKKP0F1IvXKmtPqBu9pWFY1oY3mrVfv7y4Arl5uqawNtIU8vwK/3ECuR8Sb94OcwTRKUIFfqFJgZ5TOK0cqJ0Lhh7Xdem86walqoDwzBeNqJKU8oM/8xuVfaC8LK0KeMfPybSYXAMjiYZa7oJe1PhQ79lyOyLQMqg1yfRO+LkX43nLnqTUuZwqsbEqRjc7lH5hL0X75WvIroMftZ0k5mgXTktD5YDrDcd+nTR5eSGMVxX9WLuo/P/wayhzPqTh2P7r5vArz2BI4cwhql60mTOMb7TJAqi6uP8apB8lfKZwhYqP55qS4DAzGwS1sn25b2N8lgipv32PCqkC+k3g3+tyNUbBFcYVJNDQYlCjhiAdELueeX/mMIN1tHt5uNKc06s/DkhIkQGV/LM0pG4IBz+yFUSm+V2wTaUSWnhE/crstHcN6dl7/Qhvy4bWL0MNgQ+eoM6MWvepOlWPznHF67/dgGXugBn1yGq9QwjailX///6Tn//y35NF///6a/v/5leWhXIrnw7ptg312HuwH2C0o/5ChrbOgvLzRTD0T9S1c2kq7Wb7mic7oGkVGZ0chPHwCgjoHajatldcAcSp02WKkNFdHXVIyVxEdM7Woe9nO+/aNYUgw8GGSmxcz5FBLe/OEz1j/izF/S6BqgpfBrzAyIctX+Ptd6wglfyxvar+eNlWFvU2a3mAMk9guvwOY/K8gVKMP9JQAC6I3x/3WfT034b+RFSYwEv7mNG9OYwmpDPlXknPzBBIeeWHsMMkQqEUWuX/VsCpZS2vVf08hAfmn1CYuXjw7r+t4fkgTSPeC8juML8DHd+72CokdCVs82h1112+BDehspiGBptm+FYjFOMMi/PUkV8Pv4DymCcXDZFBZw3BGDOT91BnL9t+GckRZeNeV7DKHKlh+nbsgo+zrf5+THLBfMrCWr+2Mv0gii50S5AzElbf5aQ4Lrx9t+bzWa9+Ri7NIpyF/vinOsysSkchr14BiKjZ8CPPw2d0iDJ13kBuJFOv4E1XYeAL7VWqb5E3FOOZQLxmOcEKAnsCxHVM7LBf2/tjxAGkEiz9GvlJua/wsGfAGJzZMXNezB0uAJV+i9mPLAsHlwg7k7IBDweswvvix5m21vwUstw3JnX4iwj74pqkeuZ26Iy8SZ+lOHx5dRWtWb+KSnXRoR67Ja5L///iq///e/svZNK//i1cuvwikh3/UGrw54fv/9oyuZf1SIn83d1ekp+tpu/zPa+n9bNFrCOQQPJzrgYfuxgHKqXxlur8HJkvHSL9TagbIYeZa3PMVbrDwXyqdtzlN9NRqFXL5jqkWP/yi99nzTRpM0hj7xuFYQ9HE/9pZGmOSKMaIgVk0HGc4rjqdOke1EQo76KI22J2foV7nFOgsIDWTJRdUX9sOwaD+bVZCHikMoj9fdMz4sLu7uZ7+epKBtvQUW6ouMt+P7vRNRG46VId4/no9ySSXdA9FZRZ97BrT/IfPG0O6ob72Cy8k90BI6Hk8Ldg8OnDk/DtA4nfcEmt4QPKeQn2yQYt5StFBa+1Fsf3j5qY+FauwmaqehYsBuIXuRLDhIcRVJgyFrSaSYzJXLdT6q1ebhSauSAVIcjlMazdM4GYDaGVsXugVe5T0L+zv98HYaVh9h/6PTEQ0TYXv/k99nts25FxS0bijv/uGsYCsiEF8G/6NtTVEv63v5DeIln+1avPPDYoAQQLCiFw5YVWAqO2HsBkjBneK1l2/RHgv8xUupHxUCtJqS+SBDGq2FzZoVTPqR718L6TTdPkIzXw50Fp1mzVtt8tZX/Y0507pJx2DfSZZaiFKep6uptEPyhViRpxgzMjH2WrBUh9foC29cYc4p0DRDGSSEhlgObEzSHPA9qokU5dJsDNlstP8KKqvu/9Rx5qrXv/+lM7C//nKSFoYThT+kI3E/4L7p5sB+RClbpVRzdM8/pKOEmnzcb+PjMHj4PaUmDCxyBoonxD9PwPqbYNrysEy3gs15TgpnXHuntVKIP4f//qLQF//2bBf/Lz/hk56bU9NcLr9Z9UULLd1pFiNAv6rlz9MA481lhEMBZYmKsXXlrPSYxmXn24JwRDCt6o/9M35aiiyN3RG3ynG1kTS6WdOSbBocL6O3MXYDonqGqdV7+L7c0vOKqafdye0yiJeDr5MRAH2SiicTU23vlAhg0u4SQUof7ZEELt3+Yc/iJLNukq9TDxPOjwdVbEme0DM3rAwRhC+mtxjEbLCIf76rqtTYKdLFWkZrKHtbDR0pAD2xGoec7s/cVFQO56lksdl0h57VVQs2JcQ99AArT3DY1sRyi6n+bgvGKH3yM38ZGy11IEFu2ur9XVvF5IrpCOQ1crtLaQJ49wu96jTW2Sx3w/vvRfpPm/woyyeeFZE/s02MClL6wv1+QsoH0i6a08jcBjqJYaupnyxzZ0AwtYBGjMfTXFgwzbB5bBjNsEdSgKgO+6YGhfnYBVpRI1mnerSvRhYX773HEbnPyOBSEwm7TZFymebWpD6lkt5AdyplydORrEj9aAZP5LYJ5OFKcibluMmOgnjiq8ip4cg+vCzDD9+e6Hoos+BM0YsA5nR1uHm5F64ktsHT4x0f9keOiSZN6emdrn/1t2xH//eXEbEZTZYiij6rP9Yp9mNhqyNXC8a+qMwRMO8PW4uYHeqWtcxIza/1XQYImV8+rmDCd5k/8a5cTot+ZKaNG2hzeTQZ7S4fxENWPY4q1ymx4ml0f4W1QDRvrM1UVm4kNBfIWtSP6QOBYoUACmzH+3XExRRfuUAYxrT7Iv05COea2SZ4wvfAOONw3O0pLrPmWpSfpO0y+31a6yDL/sHkQCtsPXwcErKJqDgnl7pNes5uZStEkBkOjYNY3NFk4vTXtKkLxrsBkzf4JDSNzxd1j0MZkzvBzFaYeVFKwuf0Q7B3O78TrmfrEeTh4v1gQlUaseJw4qbJmIiDinKJAUYgNnhzC+aAxJpNTHdD4rfpC2FPcHPk4sI3v9G0p0dq398JXgxuG9UeMpUpnxfOc1ss8DthzI+c/RoqLs7vjsTC/RjqWb//bMvnyOb7W3waz8fmF4eSwOZV+CXfdkRsT4s4JLluLSBfOF57my8ROcx0NIRfoFTYP3bYvLw1R1T+Xq042/XEAHyHB9bs/MrSYFcyUWHr0wGLNxVJyupG/YmfzLtcXLEgKfdWsyIVX1P/WzGasrU6R5y9bBGPu7q90nIkRNvYPQYEe+DxPjg6hWSqb+Lnh+3hULrJQMiKKNNDS9x7BHE7j3G6WFI9mjXihv6qGeDEaODksXpyb0ibXLqUpXJRKwmaIYfkcSlX1UOdJKf//9G2Zcxmf/705kb5zlUd19584Hf/8e0X/NLhpakM/V7eU7GNiZopWwMnn5G0kWjxG9NNfIZpKOMPcC3/Njt9h1s8Kv2xkTD4fB1D1GOldjmoZivrAJHQ4pmSNchhb/mUcrzP///9WYmz/z3//Bca30t/HTikie/n4vZT/psVNWkllieaSEFm3STZfoQ+kJVqGvCcMqmxvCP6UgS/zAo/2gMJlorUAJtmOLJeddrD48DjxjIE5J4L692caDOPSqJqbO2fixgGBiWAYj8ENJpSuectBG/GmuWr2iCHxApZV/LaBQJgo7MrRs6pCOn4La/bCuqSOVZgFHonWqldrGjMldj2LX1x9jz/nm9h/DKSrEy5/uFWxgaO4ptdKiTxflksOzxYZlNXXywJCNXDA3brWJZMw57IUu8uy4KKiE6Cy7MqmOS5kCrTAIzJ8AB4RwRE2gIjv/dSwhFKDY0SegoqdVVfnqyZ1r5CE195HPd+lmiECOiCOCoS2fwxNZcpLHF4c/KkNTg/+tZ6u0fOn7HW9Uja6U9c4zUxf8aVMh8lcT0OxMzSgGwq5+4FRRarjEXGhKFeAu9UQeLBuBIEGb7Oac5suHMh/tN0YD/s99BnsnfspaCq9Q912mRmL5V5gnXLxcxo0bvJmULKjTWc99OuW+P0TO7/ZgZ3wTQfArCBk+7T7KSP8mexurgabvg3G/RT0H/7rN75WABxQlj+YD2fAp+9Rf/lDr+P7Uz2kLLfgUH3APnXtQuq2cH23WaEd1cdOOky6dgvZSa4Ro5AHd0+cFvHK7z/9RsX/8M2/aeT1TH5ZB/V1JK7/+57e6P8NeEeM0oL6Hhel2q/k2lDvDSkRTOckFPr/DgsH9dX4KCF7smkT06LZUUeR3XdR8tfLKrcrK4CRCDIWv6ED52INtb88iY1nW5QaTWAZ2mAg0edvnIFv0dULjySjlT0a/E6zzDRDAlOQoK4ZKeCbW5vZH2Ou7ftOj1mIVtGZByoCXAvTu+MBG1qqvIfsyhKl2jaSkV4M1A8PYTpabCeUAsZqU61ipbjUQDIY3I+dN7CYvTQwF+CtRRaqs9BELKUBk2W5vywKYTE9pG2nwPvRqAJVcZhFxVQBVNpjHjHTPArNkOFMTyh++StfBXG3zpC2I0HIEpEIRcfBdZQRlWr82peEpH/J83rwiecA5UzK17oM5QtOjQYnAIGJKnW+irmRQby9SUTJ+vR4QjKz7rlVAPU6205lKOsW+T+UOMuryLyML2VOG2gsh/z54nRPSbMBV918/kH+AelBSv2ZOamglwYCtcHpZSaxy06D9Mc/u1zY10PzyLaX/mJDUn58rXtel1LKmg8YH5Tp3vGjug7RYCCrbpMSEbU7nHcImObBTWV1SckoYecpNPKe+kWqilU5W2AolM8CgeePnXieDsN6h1tkkP2JKJ+Fuf7hXX9Hevj1FwTB/1E3L3U//rgr//9bi584mIsS5HnGJIfq25fu/gK/Ult1eJ3B54s5nQIbsnb1BV6aJk17n9vGgGeyoDZw7jYgjcqYh3V/nNErlkmKlBt89dAjM3Foo1j22P1YhTXCeeS+ddxSn6LvhCA9nbXao4YMzkJU3n+QP4EHM3U7VZ7+abwRZetiVqfb05dB66g6uOF3caYnoxxAYe/57Qfg6tHxWbGmS1ktReOtBNyH+iMOtG6Qm5Xga3FlTuK3LKy0vd2XOD9/m2hv3pjXbs16LcUxLAftKJUs+PjegLQ0XojShbqrOoMWNPwPJUK2G1BSgc7r4N2gP+1+eBtfJR7kkXBHdOo4ONNmzJlmvySO/k+J8GaA1K1RHJ45v0FtUPqfQpLZvTdlRsF/0OBHa1/ygk6a11XYHhouPMR8BpAHJ+YXqAEXKFBhpxoCC2A8iVFGjKTAy6LQt3U9k1LMkt3c3ReOQcUV4aGuZjCwyu90gMXiqesaK5qdZc7ObcF+vmXTFGjUsWbftYDfPL8rI5UujW1E/yOkvCNlknZJL/+R9h/9OeyJuxZidmPid51OERPnF+6RqAoWLcQV6X7GTlvX6ANJT6Y+QT/w760QATh9iU7kaG74DmeGhtTROnABvUvFj1Ywf/8xrn3SD+gfdISP2VL/2w+79X7qS/tRNSbZzRNe9ArytHAygvLg0cPSaz4Ay9sp2JfUqj41KjR9BHFXAU99p+NWHBsqf4o5+IMZU7rMUoKrPdZZdQKnrtlEupCCBAI/UCUkYqoespPAhH+rZ8i9i4vuRLDnhLQv6HYdZc9MnqhVDL8Fut0sHne41GOonwwy4zdq2mtuKR2E2qn0Z5iMcwHE+iAJj/E+Fm+oj5T9YVmw5dQ2Pynn7IJQzlKqXbeBAuZ5KVvg+UW6losoL062MV5zgJNKDdkz2RV42NaUJN9PEvbhWLrtQUA+y4G7A+c8XVfc/+x6TjJKyr5fCHVsRZ//ixzhHF28LBlED7SxTxm4IVcBk1pqog34QOVPXPIx4DVIrdq/7vlCRy8AGWcgZ4zx/An3X4eTBW202z9htc1kUzUK9/HvlXcMZWq73UabZv+vw9uLeHIDZ60vAbNwj/ADF4rpiKjBdNw30Va8wNv8LxlnBnZs36Uv/JI9funpNXet46X//bPkqkqWdYJZN76sS+nEgr/Q7/IM1EeX+3Wek9sFSLEnR6y8iJWwxe87eXhbzo3U9ZA2Z9QnBK6pg3aONN3gaC8EX8o9nUmIaQMbvCvmnIioZVLfqRz7pKFGDCEV2o8N6xVPown3BLih2sapPcJv/vi+w0hKPHIH4cElETDz97fD3wVr/6COdpOM4b2ultFsyhfyvq1hnUP+cTbt6k/9Wm4w4T5/wonen+FR9LQocl7Ncd6qitpOGDNWkSg5bcL+b2q4+CGltmdB6CGSnVt6/8ZV23o3kTmeGXSZl2fWdmpRThhlO+MlG3AkaowwuAAjollHweVuRU4h+dmvRr1nMJKdDNaFR1QAkD3R7b14slgNCEGNrfUu4eMve/cbtit7Cg3asKZLO5TgIt28MQ+mCFSu0bx6U+Ii57K6/ZbyJhEc8wcpAM6YNw0mnSF8/gzlGLfQ332OAtgv6jwRJpB19q7U25RSd/NTq46z9RP6h0vYLPfSf5gzGpZOLM3+/MuO9p1LPkVc2S8Ej6UqVqEACWnaFoqcmsQE2Zw6CltWmRzG2E44nLWn0fD8t4jC3zQ/Yy8+AvjP81Nr1fwTxBjR6wwSfnA2NlbnaPB4geH2wAI4tYAZIDd/JLK3thD/g+MJlTWcnLMFuFI02Bu7nJ1dQzZjeZ91/QSsY58jKli/fRf736eSh++q4doNq7i1GsiirahAtYf658Djagmlnx0Ohv1QVaCDQtRD4m9tDZcP+osdC2KfcE5mVjH0+/b0yGuwzUPemEWqe6TN1ewTHjf/cOBelhL73pb6qhU7ZQNUQ0eLEKXdg7CJZP7xLZ1HN1XXlEyZo/CRtcecWCV+qFTFMedfjzzFgouP9TnzZf15czD6SkRhu//qGWOAM09gM+R8P1ty1pozNJ3Bvucf4qRXL07J2CKhZ9FAGp2eaahudKND4BvlE1Ju/56CMp18GI8sCQBbPPdm85YfIJGqHQlDMO6qIED70VTsn50Zp8BD6+z81Nuoo0KJnhuxxSjfLtJ8VvdawuUPAwRXPceCxaqyC0QwxlUlEFp0CE3HDK+k0lPbsGDqzl2njx3ZIvMSFlP8gi08eQmq3mHbzbAYPzTEv+RfkQ3dn3xCgaPdsHbG/xRZZFqE/PGopPBLTeZaZYhihz/83yb9WAdozPXGLYyKAUX1/1L//OifXoWp6j3tyzTIF+hqz5pwl4DWcN6N33unKnCekOsJYEgPtWHjDBWdNp1lP3b1jF2vUOHQIQ/Wzq/TdGKp+9AMewL8FOGuTrlvs1COnl5Jm65G1Tzk0rwWPasgwP0HmE8LeOju2ekIWtiLdKAi9huQbddFl+xaNtnR17KAA9BUyIgsgLtXg+vmDTosAD2nOf3g4HhfxHoi1ENMgTQ6e3CkqRNhURDpqwM/4urftNx17//Ay++1kG9z1jxs/3XSK8ofdPvgn9Vr9+giHEecZ6FCNnTgZsumIMiMpCD8lsg3ZBZaiP/w3KaGmST6dMUmqFCfQP0y2YsfLN+6yTsPtfdQyBODk+X18Ys5rCyk81nPo4bUqlUQlWjyuefcSsnHEKvkixowDlVvBT7r8s7uwDnfJ8qdktstXNx4x167rbguqvOZYtCcWIo9+ApBtQ0XS8ye99ffdORKqEQSeh4jcL98iupivHe333QPKbFZtTBcHjLeHlv7Ls2s0gJ6n4PSmU/G+RpP/tUf1kUa6kA0lIYdLWBVgSP8xkXq5et55tz6m86niK2vexRtJ/nn9Hw3/3YUMwpgWb2I3uB4uqtT+8m6AuNxS0MiYY8i7hSsLeM42Dqqi989mUbA/9ChBYgzYUex8V8J8u0cbBh+jpFf150fI4FZAmfeukcGI7goarr5JbV5NoaSUtq+s+LzSnssPf9Kxw3Jra7J0BHCgp31zZsXsOBHsHragMMDB2hSwk5pQ1tK4iUDq9kiy0HF5Yvff78KMbEjlkq9+qKs4c+oMHeyz3nUMRKzcw17gpTnRVWZgxDOF9yQnevqwzcBLdqB1VAHfGmO5r5m7J2QwcF3EpYQBAIIvc/Tz9GOb4Bd1nH8RnFWkVRxt7XGTtYjV7oZwsYpqYw7ligGPbh+tcTM+hxnGpldNEnzr23WPKgAhuX9IMNXZ/6Ia4HvVGLjxACZdA0KAMOXX1+/YgqZkWKnIv6cuvWmxvt9HfvmzCudmgBqSGouwMOr6FMvV0tbMgn6WoGEHUj7HvMTKAb3PMBH6YXaHWdnnh9DP3S8ay720rB1OlqTqpd3ZY0QxflRVI+yg1s2Mfcr2pFGCWBt/2O9IkiiJ9GNSG68B2A1E+4prKC7qkhqEPXAqfZ1C3Dcsm61nFRRVG4a/3c9/+QpgrqJFC4Ret9d2fbKL6ZCp18dglQJxzinLsXIgkASe2Q/AAM3aXl5b35z6RnIm0U96tdBu+rK/JFHoDtJb8HnGwxhBK91MJ9rr3AdRErB/xzdsFul6V7br3BwU1/DHyjm/YN2xitMHRf0ewVKXs3Y9ga9p5aBMgbNsve5D++HykETl1Ett03n79xv0Gpf6smVDbxxHAvD8nRRSczyp87CxGegq1bPCJMT5cQBukAmBCjFr5/au350qhjvDGzVLZcj89iy/4DsChuIXWnsyfa2HK6w7pIOfVwe3QjDS7ceQNvnmAVvhjZ1PVY3gOvNgKzDQoGOnDbD8K0XkqWdjPBtMH2FuR+n5q0qxyQ5OWjfyF6cAAqitRWm5IDSdhjjkxZH2KLw/f8To2RRtyzfXRPBlwF3HSuUqHuEeQS9P5xSRVNLnSn+q4RKTes8119oTPJC78UWkOBP7KgZKmXrPD5urQg6AGjnSGb0kX4ZDYoCeqYmmpllU7QBrzUglBKG4UQzB2op60x8e7Xtm1qrRCGdTmsR/NxX4PYyCC/Z+OdwXcLZqAjLHnGCwCbtdIHKLhueJE/MvvRJ40Dt5qTLb4JG5uDX6HdjvZUYOGRe2gtKIESHQ/CZmbtmRhWFEhx0QW/6QgHmit/+gLxrQ+bOiFLevSboGMu2bVxVjDNssbHj1tLGFGaKEIJBJCLFEBzog/ps1uGWrBVSx1PBEO1mzUddvCt8Qslj+I095/mi3pJHgUcGt/4FhDLEaLUxDdvjAMS5O8UrmQvdNXCti5/WlR0szRZ5BHgaXujoIf17PmLzaAFckR9tRZa668F4yBT6Hdyf7LZfXi3k5jjYTWpb78N/7vP38J6WybVfH39htnngmAw2IKAMnaVOnE5f79iI6d7KvDM96ci1Z0OzvOrY0NsHG1l4zWn//sMr//GH3YaGVi7E5x64WmDJHR7Ut9s+FfwIki7XUJKQfXqOlsdQwPKlAb9sA7kRqx+NstM06t6QWlyRQSwgz77fO35abBuRMIcOFucYuqGwKLAt4ccNP25ZXvR8SP2JCX/mB98sTKwYCMWIRXPWvvwWmkTvO35wzqNe3lZCylis/oQoEzUSNWA43NneU2lWo3FVfd2ndp5T3bRoKZ+fg2/f9+IKNG2SY4/WAL+q+7X/bw4smx7mS7/jLKQcbCuLHOcP23FG0vpS4735loT7J9gWRF9+eRbT6/1TF/cdYJwfDEmdDbAHHoahU3yVXet7eCQz+h31ndGQwg0Xl7BDli9hi3nS5sFuQnYUlJDXUq6Hc+2P4Xj2zz5itgN5Zv6rZjyTL9nacgWLgZDTdSh0VvpU10kfn3qLK/IM5De2Cayq2y/BVmJnkfBOf/uZca3rytEkQXQ4EWhyzvY6YPqTz3pO5sR8uj463ZQuyku0/pJI6VFqnuom3LUf5qd6SWwZXTbkAXovHGh74aUj6tD0P9Qie9qEVmt5x7wDA7dC6oFh9Y19kg9DF82YgtlSzRBIFCb3yH+ESR5dTUNGTIUE99VDsPlru9G9iIJLyRnt5PV7A53A3Z9oz2Cs2OR8z9DziVSJu9WonYk7MKlYRqGlLrFV2K/kcZ9VKWGZZaeBJe+l20nIK3gXlpdv5ouwVDhs1DmqsPkV/rIZigdCiltIe4mkfxs1/ak5DNP5JYPv0WnmaN9KKkUG3sclV4VwXKnBl9Vizd6OR0w/NTYZJ1RM6svmNogR9WBaazlWPmysXiqqHK7frPJwuBVMaPyxjdchjDQb8sf/UeJ8NDhYxqI3DGjZEwXScsSBdPz7FraD0LILd4B2jDv+slsjpS3SJJicDGK0uv8EMGAqra3di7P6bAsvGiPQZqgbtt0Hvmg0YeG0vsI1aaws1oofQn52uItkDv2Cy4SBKp8NA5I1nQaRkXen5ierdM8PPu8r79fRo8PyqlMXl6qfvr2PH2V6osZqPRx8rE9tPGVxlSLen6bchQ93rlqQd3Fo7iRvAL9V7SxCGd+lT1tZcT7Eqxx2bh68EdqcI7rgFAZdNzVnk+XvF72bB+G7TpmWUfw8ZhBe6n/qokmtaSt5Ki4dBKFMZ8gaXH8R/ie15lGODxD/Yu/CUHa6ycsQ0oDnSeBzKqWx8/XRlCirq088qIdjCQN2ZwfaMEDWYiqgi+7Sm8VN2dA8UwiXvI6Vc76lczrM5AkBab96+1Vp+YcjZuhfVXx5rLdgun5GiN5glYuAbvIZehaPeKxbrQUN/umFWxD4qPUmFjkVAUA2SBbID7Yw/d2lAAlbfemy5ftIlB6QBD4xgVehUf7XSiAPOYx/i2z/X/I6aiMi3q8s2I8OQwCStW274Q7IERks+CpcFQkWUnFZgQEIbe+eqm5E7PB0dgkTF9xK1FKfD8ZhBICuGMkS3oMYFWFChNc18PG3ucZl9YP/qkg6OXnSjVRaW6mTxKXnimYeQDQMinPzpinxd0nliEsi3wt3pq64YZ6Hr9oLAYb7RhOpAu1otbcQ1OyxMdY8xLA2z3ZnEsckYdjSZS87AiH55SZyZUOpRVLi3b+RQYW6sq8XNnGuUF4/tcy/bENM/RGLg5IaGXf7PnOAK1CVENcHBrNcUHGSrRbOtkMO+9xPxkvtXlGvTXiQJG08JDBK056exb/pWwIYsGjJPl9qHbGsz9UHTptWN39eDs4QwdqzvkD4F2qAE/DOGjJnt/y/zLH+CMafF2PE7Yr9FZBurkABgTeP+f4BA6I4YUZiUDRpBGrZpzK46VpNQngSQYFiQWXn2L2LzDExmZzDHDqZItUAZ00WNvDPFdAg+UKIUgQKERNKyLDVtgujCIaEDm8Gp5rRz6R8qzuSqNHI0OfFS1zU8Yu6ZRjaWSXVDJ4rpl/kh1NgThVhFB3V/zN1EpAHb1zdc03MRGafPyJaaHtS3hNtt2L0xoKnRUc5y00rpUX6yoR08smovcHx9mTvh1EQntJDFOFMPW/3Up1Ba5jUjaKXWxJmp7XWiuFL5Zza/xJ3xEjCULQHDx62TWk1rcURFc84c/3MfFzEq1vskiJUJ57a0GhjAjDdz7TBczhKwOuhH0gD6e5XB0jJPFf0ML+F9Y3idT27uCxsRK0Y1tD5WalB2878NrIJCHLLPb2qz9bTNLinQohhJ0NOl7I8bBGrKwXOvHd4EcCRsh3kPm0muJOjyJUhiOboX2qJpmtVS3O1LceSaK2/XAXBxKZ8120BzVVtry1sNz9cZQdsA27ztAWJhbaJWUxtDxKVYnjBj9DhOOd3EL5Khxfn1QJup7Md+pYe/MbiF8ctR88bfjtwe4qe+abld8r/GC9uI4tyO4Ht7lBV4Hra/91/UDwp3wT6+EAjLLT3ubY6Xas9D5IFBvjy30Y3ARNXh3B7EBj0cEpSMZaTaYf84XmOvG+GC/d7H94OYNBQqkVD6j7fWprSbAKG14CUbs7vX6EYwO50nbj7+9kcfMYIK1yb29e+rRRQBSPfEo0CljR55/O4dlcz8HpCZXPGD++zxXm9h+rhNwNFmSUzaDhqiwM3WwjdYMfK4m4QiWLooE05Z9mJXcZAGIwlhxyAP2Y3sY+SThUlZFHhcfrh6hJ+bagk6CoTzQOYm6nysB4UFW3phR/tinzOepVmp8oevsi4Zwxavd8hOlGRqUcdvzan/krduLyiG5U/d8TOxIXYzbq/WmGVq8OQRU0/PCQwgpk3dYV0kFUlOazIthCSEDRX9TBTH8dWkg10TDCka45mPyc/KDyAAMhwn10AMVqJ5ATNFS45Gx9Kf+VUTGEOlkFmhFvOLmFadz96+mlrvgo+WgoK+CEswNobuW5TI9gsv9/sIt+CJnby6TNMLWK1/T6sPxd8f4AGJY6cey0ioIzlOjodMzoNiaKd6TwsuJ+gWAwlkDthNPAoln+J3KJAyaXGerwCxzUdB2t1Tu3+uLBajeziZBuwdfTxvRMLyZZObRQOB07W2W7q6sL2J4hwL+JpZMnKYFBdPyVSKRxgfqbEiBqtknfxS6NiXn4o361hL29SyYkaNKQC0aFVGUJVWX7nBqhvpHv5JD9f0Mrwhqm3xKKD9g3AwTOT7b/UMJnyGe5hVgycN4ZxhUMMXL31qGosrk5PTV5OgKjJTSiwQFW2hojOk72KRfeA8PT77V/gglI8k6xE8BkGp76NdPng7b/QjMGxjO3I8yjccVulsrbj3jEZIcQ34Fyt7Of/lREhwuNx2qelLLOYtuxvSqwQ2ixRzxp+wWIEQVRv7H9cWn3rqBBBH3LGWQHaGExnXA2xh7GwTUWu4m1sbucnj2f0Bw1XRb46FV/UgL7bt3E4yd4bS8xmgukcLNBI0RaW3uC+Q2wnz4m3zz7A+T51Q5IUw2cI/agDEplYDuDk33zetB14YMZic/sorj7utSzt9nTmDCMRrQBoUddyF0qObFtPpPt0tz7GHqQs7tdBiQSJrAPXXYZ1pNF5VeOT0TPaJ54l30U4Y5XzCTfQ+1vQ7wnm7CVpFP2YbE8DaLFRcAEksIjC2z0O2AOhkz7kIVpzODaHnMP7NCs+ZfzIl/9mDWoxb9Qc15lF+qsxfG/i9WdLuj6GnGtua/xDYkXSRYUuWiYkrezT/WwZr6qXhg3flN7VuinYqqvYkMAFUfRaSXVwspcTVlxISCxYkiWrycIr1N6u1yqzR63KLpZy7YINKwlB1E6i8W0DYKbglIqLV+buC+JRv3lMml3m2yMpOyXFw9prTn/LsVcPV4Z8UDTh9cexfbRSXpPDunABoZt8vaVeEIXhXvWmurx0wHUG+hklgvPc+7+VY2xEhOxIKun6zoPuwKsDhJ3Zhwz9wotyaEdL7T3ryydv7G7sn4fj2Cp4HFK+vtLqY8aOx/8h66gwv0tmlADemRznTpYyfz6uLfohysECZ0owicjos0WnlFQEpCX6DL+XWSvBIdexJFxeT5t/NJxk37s1R8vf3lW4fH157pY9sKG0JE9Hv8ThQVKn4DpCgZ6jMjR4ampwrwTXXRQIU8P0zjRhzgUDQWkUmro8MdS6VZDGXvTMU0WdxigCJa11NVrGenj8tnhOcTq2Lsr9gcBIm4ciiXeqHK1VH8bIFMBeLZfDwPd8ZUza2otkxtL2h6MiVeiGXn880GD51Q9dFopz5CVxJWTp/HiqCLl4p9tpEc1vAmgOYJRpX54+RPFEmC9rSUgb1SpnUrKbHOSxbioAeiddBUBKHmu1mQO5Rlc8chjgAfMNTcB+iSZr2H+KmsgSUbx/EAoMZ2u62XxgxMF1mMN+r2dO5+SpJ74g4awivzvaDGvaO+nXmCxQ/LWG7AiaVgoitCDtwtBz+0T5lTBscgTwt00Q3BzQzBLxeEp1z04L43CbWGu40jag7WQFMOwIodJ9H0WCDUutbq/OsqX7y3f9RaQjNSjI2fjIeUpdjGOXiTXMRIEoFb2daJbyXnFjXYKoymL9yctCprBCdR7RsQb6hiKQvDo4t2iQjDS75dgs0gEcTIl4QDvhpC4gmqLvVmkVW70Ggxfxh66A/cbIln5mAibdmk84jDe/YtoYUVuHukO4g43O4HkWot1fu/1ZXDTCbPalpdvmXbF10DIEQXsUE7XJRJ3TuU+yhjce2Nwei2VFQrZelxIB6sAEe78EPd1Rd5YOr1YQ8cdBg9zXP3kx0aK7rkux5XS8dvVlStAVg3FRVA+8SBEbr9BNIxIASIDNIf9WpZPHicNj77KKnyVMjR1FhmebUKnA+R/335MpT8O5Lsz4tyI/tz9Zn7MrUG67Y4zSdLXkTj/zT6L8VCf/0g4nL5RMz2eWqt24na9M86MF8PC828zb65V6/knRm4OAL6FG6LfDvbSGnw+sSUoJAdi8+3Sn8Lm/riiH8vkpDLKMJCYf5Qph1Ar7MUYqn7QCezpyaKwr5OhXc1oVaJjsFNQ0A4GU85n0fhHNq38e+7jRprPHFdbT7GkDbzuBXEzjkfzFfsTvKszEIITZiyac/VjaUPnXKzD4p7h2mzb4Li2nc/17vuEz4xRvVyK5FYlLv4PVikdKWr6btoYVcapI3t8s6GnS5WvjSC9TLepKMYvFuKLr7Bp7YEbtWRcQQfJdY+eczfVexjYsD7Ae3TPHjen9plLdN4Z9+OnDD/tFZHv4XB6LqMdaAdRcDpk6wpB43OhQLLKCZkAv61f3Oc5XyYZTE13eJZk3wkFzvp13+vNc30Ncv903OWs180C6iF8IER+Y1D42FzZJiejTpudb1dOQPJJzvkQmMOw5itIDRoX5IdHICfA/bkc+GmS00/8hQmwYAHZ3k70hUlkGpCc+aoCwZ52C0N1MFsULo5euoF4nljTO/Lrppi+J19A6EzQWsU8TW/z+eOqNWkIzorsJ63qvOtX6mhPukqQ3LMlLEx3UufjHC2y8KlGdWw+rnpTPor+0iGrYYCrAByDRxMW61Rz7P0bbL7IakNkIXjAeC6W/9wmUsW3syi9kXLumSLISt6yGkuN7Y+aerwxpZRqV/ExAZQqF4dO5RT75lWsBKWkjt2iJSNyvaWF8KTi2B6oQBDj+0Un+VZYC+otxtgSDj5fr/lWJGgCijIWDGfP2HFIlMJ1O6f8exRQov0+9zzZ+IMqb6SHAarFI0wfieqg+yeQ2p8dEYo71vz/fR9S06QPX5LNuZERSH0AEK4iDLUOaEFwBYaexB8alS3nH8AHGM6Lt7mFPDKRo01GqKdrcCVR9yhQrCpY1135/TSUlixlxuVh4UEwQf45ov3n/lDcA0nlnadTfyjgUjhjR+O9Z3R93V7oeb4xQatlPZn9/XHwbTf8p/xjmgtjIyZZ/7NzA93vBqKAxAXb+5gPYwl7FErEenDET0n225EGo6xCTMrtVuiVWp41ajCqxK3TeOY6/vF1a54MrMDps2f//dApv0U/qvBZbBR/veWiOQl4pcBPn0w5QKbpGw495dmzN2Nz2LgHxNmqekBaxed5pBqkc0jMemmZG4OMPNGR3CMuiEbC4rq8Rgfqcc/sdP/rUgu0JpsTfI3ulBW/f2vMkSKcj6M9ef4vx99h+u3mx2SY5GSc9gTH7lRmuj9OsVORmNE/pd3XyJxSDEixXSxJLNUmNhwe4xSL6bM7EPwvFedao+4AdYUVQF+o8zN21MQdbR96SNAFxTjYNQ90fG6gTNos3BN+LQcA7fnoBWD6uIoDuB5PrilvXQf68QL87mGI6d5O2wGOcM3Athwz9Be+iNSbDfqOEFoCbh+/vVO6DWo5CrPcLVQtNzaSiKeJuaWAe5Nx/m/I+N0MEDgPlFlq/Sav5pNxAiC45IBEj/5I2aX1BOYrvbhglTP879LGQWWAfJuS47a0ioFozVZd9pLTldte7TmHsufdDopvuyYuHkuY6QgHRlF8MH1H7PIx1gJWTWAkm0sd7gY1ip7VqaDNN2zJAh/ruBxHScSjnv3OLP3afwcs1zya6WqOiHoKyG4/B+vDvcBU/WIO77fv1lzq+dpupqAbOE9uS/jJ7ipzBGiJhWrcfJj9rlzMcE3ySqvQ4e7NXqWDy/VnvVzXnYJOs0/gMdoyF77bHbkM5xneoG2W4D2fu62iTLZ9PO6HY06iX9eBtLSl1UFMassiTNWUWlyFcbeUhOGNksxUkUkrixDfmW03+SxfpfQsRyhEaBCqLaG834pLrV8Jot97Jh7b17A+T0jCqD1o4jc2uD2FKYWCPx4K3TmlKXt1H2VNTgTV0XBsY77yEMPoye1SGE/4XOSn3UESbipfcKFlpTEK3DL593AR6Tw+oxhTHy6bHwhTxBzxh2U6FN6HvopxZMQUiCKsx99HVJTQ7PSp/lwgCM0hy0hGgJ8Nh2v7bpHhPxJLIVKMM1dJHhJjVtgIpLhwUUGnzUMiQ1lFm8syBzDlsOIvan4PWFNuE1zW/oRJoUvNOWZU8pd9gqabYllaOtTy0i0GsESx+qN4qg/pHMhMzQVzxAcprEEdO5zWuxfYbm+c4OASU7fdUaZqAQG2czRiL2Bubk7TgyVFURcJEAdSv6mZCzabRIKyZERSDVKp1OPTKK9Ffe7/XwnF3mx6BYrDULSHU24KYR+95e/hemlPs5kGVDqTNOAC2hU/ufYyBLOG3qH1L1wH50F1r9bFgl5NLkoCrcpyTTDDvosNorF56FVikucz0O9jxTIg8DPX8quSoib+AQVFTrNWDYTLiOV5kYVLXqjadXowFStJDJKQEStfM7qOsZLMfGaNbAubbkXOEyj3s3WEPy0i+KZzYIEO9TqG3i/YQ4UJQxZ1GlusCSv9/Nya5eYEaFfrr+39y89bcgKENmpP6wPkNKzsH8zjFQe+oEffpWF6Wk4Njj5goizPwYm7iQ5DR54152DLIlkb9bIrkXwf7qBP3vkZA+Qm8ay+cFiB0KcMaJ7WTVRt3fUNJ/zQeCIWo406nh3EMloAL4B17mZ7RXmHaPGjArzPrAG14KMaeUYsFcNqyGuhsMV95U2tkiEXhW3oyBBv3o4YTAyiDgaoW5rd9bx9LksD/6nKvyvuq86okzkcJWlAAS/8IzwWqqvTlpWEXtlZ3lenaCOsqbMOau7rmLIinfsu0TC2LhS3e/c6gKgcDpXKWWSr98AqHQcrT5f4B2qwde+W0ftipwLPiqqr++nMBQPyvYoxHBByxFsBmEHOIk1q9AIrBZrXEW+2601BekCL/5lGU1ktfFF8oZkGIfWcBWmEK39ZI1XXOBPy6YD+7nd0bCa0UquX3Mnmo4Ks/9lbrZ7LewM9szqUZIzEI5HCIZfoBM3HTPtXu3oiHu6vwXGQbAWNkU1CWrDkuyaoTg53E3mrxikxv/9R93C3gB70wdj2Z9vcMonJ9aMtlf0SCAY8R0zezNe/9gyzZc1HX8b/fUlH30AAgSYG1xTCjYKvUoxHljmWJA3tMBbnJTV4VmC6AHmrhaPtAf4R6yYx2rFjwXqLDmD5Ww12rIAN1kg117sLpXdcyIu7pZu3DhnGeWalODGN2GLJN3Q69u86Yq+vzypTHwVsoa8kJ/pyygy66Vp6b91SBUK3ePzk0/l3H+RoNC1p0HqpJhH5M6I897UxUiGA50yq0D4HNX7T4lKJoMl3dQPMAmvzwzDmduNeGMm80nvCc6LsPj0wRNlT7FIDToM+H6/9YZoqJP40Tw/2Puc/9a14RpqL4mrLpuLolk8Ngl0S/64LG6Pd3GRVsgCkA+uGEb+/u69PCmMfcb9uhTpXUzRXg+M3qLaoy+llAOdJ83yJbMHdYSWIee7QPWHFxGtbwsRftoE2R1+8DW+y2lvu+cT3mkwansnHSbdVaCRkiGMaVbii8EZ2OFl/U4CMcr9fgq1DtuUOQbP9LXKvHboJnZ2Dg6eQoa9zYkVDRf7//dGi2fCLX+K/XstbT936cjBLiQz0LugV0Gb+vj8XKTie/bgM0c/e8S1fJ4PRSJvTKBH/ekDbm6lCpiMO0cyqjClTrDW5Dxj4E5B6l6+k/tKSpjNOn5dKHI7IOixdERa8IwyaIndgDGP/Ote/KQcFFbTPLr2H2yiO7wlnd1nsXVazm3XFa4bZjeOIg1I3cQc+VFIbj+EPMgg0sNRYr0grklKUbqMRqJRgGg5VmA4iE4VCnu4U5mY/PFN18x2yNonQ2Ra0f9rvzQ+oUtp6Eippa/II8I0xJXoL926q2w9MUn8xEXbvLTOZ9bxayzYxI0JZ0r3F0X6GpLu95tDcnc9JGo9Ztij2MLmk4gVZKZLw8X5GLTInke6EqSPOtKlOPtHzmMpWCgrJY3A4x8TgQjXinU16QeDc277ptz4wZyybawyzhFi6Y8Oh3/2GV4U9sw1hmaBVESmaInMtFod3U5EeoF0RQqZwWGf1+J1QA9H3zUkKWJ7VulDzesClRk0mmP8F7mg92mXE+bmc0NMss6Gs82rz9IobRoymARZ2+9PAbZOYe+CCDyShEHnSjAnKd7u86g3/ww8/aEdlWD4+uo+ZxS3gCrZ2TEoQt0sOaECfT16osM/vGLaWBg9uYhvEEFlE6h6zYO4NdkgovmBEJNp0efPaf6Ie3ygTiUXtpwWDq2C1SKoSrer6tidnReiU8EKbLZtNPrTqqyM1Xk7RAD9KHD2W9pW7D3KIL054ihbpVzedofmWaechPo/MJ0mtCVAnAPWDm8jypraWCR6xgmbnxu4F6zWvfHs/NYoKy4KesHDeezvnnyYCe29dNWCKWGkGnZHjFwp4nhE8yRM59kCb96mWTUPEYBaLN8SXhyF+GZyAgumC0A+CwqHUt9U3f3Z4WlD8Yas6dxMPIojMMPbzzv/ftrvxvVo0TR0nxsFDnjINg+QMVqbH1+34otQpKNDtUe7R+gacsqUOgUh/buNEcqleLBN4MnGENfIpb0s7FyoK4wiClKQ+P8B1TJ8ukgaPNgzJ4f08oBaz/z12x1IBiw2HV0GOBP++GkZSXjnsZr+BSrE2Xn2vEGbnsZjp7Ecnp+lkoJ0jUuuJwt27ZzdNROo7a8cYa+aKT9bn6fTFORLYP0IODiSeq/l8YnW1hjVrAm1BkaWKvukFMjfTwnBS+9u91n4lOyq4+cZm3cNyqDeCm0jt5HKpRgNPUHWhe4Qf9SbbwmuwdyL30kjG5LMEysWlPcj5gWmlb2A03fP5R5gXyLL8cTDmK0KPGFa7D8McBdfhgTX8reKefcmuS9d8Gfoz5wmdRk518vCtNVk7AGrpU3oj1rg5Wtu1G7+felIdjjAHARYDPBnSPR0Fr5iG900ckngE7fdR1uJ9JSW7zS5gJYXTxPW3cKgVkV9tktOumXMrrIL0BVogo8hJrES3Qu3geoCb22ViQP4llg8UG27LbPH1zoj0JkUntoTLxovnLeQomERJ9MTd6ecQnP/wigR7B0XtaTpT8Jpv8xu8zClPX1X4tDrfmifjXMC5e7rJ7REgJ2XYQ0e7ipEQTj+x46CQYKi5oOVsBYNA3sLoAI/MH3NaGUIq4br2VzB4KXdUOfclPhWrNzk6qjRq4grhp5FaGr91QpYTK6YN1BDGmaT3mc3nHwfR8H9gYUiBeZ93esGBwS5/v1WJmb99vBmqikHhtDGCD4mMno3A1voC2r2mEkZcfpAxna4eQ+HK+yspEFsPBIRZ1SJ/dOw1vWTBhd4pjTHa9f9gRkUaUn944XgKG79bEFZv9yDHjCYNkV5bbpT2wEgBIPtV9PHRiQ6fzk+nvLqUTAkXq42lhcAteOCLydfos6Eaw7IhAbhlmbuCF1+2qeL+BQhbqa8+rNoKO97VD747rPCaAvOTcZjWO1t20d5IqJUlWKjb8LB88ZLBQnFrMMobebvgHtnGOit47vr/4h8PRHzX1zUiKJbMmW9ujjbvo9NTnPtVYFBnF5OuMluVclnKR8wmA7Xwa0ZXHPDqpashaSSAkZpEjWl85F75/adeCK32kpIz1fQWF44MKP/Iz7UBtXZKlq/TrGZnbCZ70eWKpcyTIcA0jKyV2rfuq35zDF1AmVPl70h0yMSUpJvkpH+aunAY7SoJ3s0M05E6onq1fMRA/KrZ89ECeCETZnWKQ9szBU7RSOpFC9Ew8GrOPzBVRf58YJisb5N5zK5fO7ytWrs1ih9TN/dFysmp4R++zaEuSmBZc3sSncC5yKEIYW2xRteqdmeAv4Qc/AKcfY/VU5W/8fzB7CxwEZuLzZUc0uwGGJ81HS82NqKeG0Smo6ZvjExErAF83NElyvdLaxiOnRTHgQmqXyzuKKj44BINKyzKlouWqgYTkfLGF343rEtDhsQzzgX61JOKr8X2mMrkLUUeNG/HmamlQqLHUqQbeLpvva2z55Y76jWuvSPanOvSSjDT1LUV9eSvl/X6WzoiAwa4VQ1XJtu6wwN9joJ+D/Lx9iB8loYPP7u+4fPxw6/Z27y2zPwQfqy8gGeqklkN4AtudZQsBovBD7DnkCo0d84IytQeirmIzfjfLmS5CJ7Pa/1/9jjvoVVR35s7rlUwyG/PwRfv02NPUODrgChu+JA/QQLfOkmLlhTY4gvPjkboxADuFuixMiukybrGc67SIxuLt1vVBDe0gKh38dDIEalTwHhH3jo1NMWLad9aqUp2Wi9XfNojqHSSgjNjtnJJBwBo/BmRtenFX5Z9NnTiUeUJbLRuOVcyHoJcUYZkthd+DaLtfKg8P1WgtwgP9B/VZkZsv6PmKr/IbSavIxOwSnQ1Ix3eB+IrSkpPK77jFIrhoSxpXM3YXuilSuh0hWJy0F4TezlHW3B2j04iaitJ9fCDiZnWZmsQ7R2CsXqfoZkLikAheI5eIN+pOYjaCpriyGzjk9EfLdUXsoOTqRHUvDlGZY5tNCZctw0cD1mFoeSsB+hc9J1bxPlsiunI+oqHpzGv6aQDk3esURcfDLBSleU6sV3dhk0IdaE44fxyAHNGFJzz48bK5aelGH1R/fWqkf2h8olZAjsTvq64sp9KrwKSVo8TBAF87HM2CGFUQzYoMTJyKPukF9yLxiUakU8gfeKFFHzug5+8d9mGugfwdqrSfiJ04/xgJ7QjiRgZpA7lEjJfMLMj0AJgJzA0+WNQy8kptITLv3Kw05m80WqVvif9z+Oh5029Vi+UwY9r4LbB4pKBK2zlo4Y9SU7N5AwVHdXntlhH8IamizNr8UORuBQAsE0JCmDUgnqpa4aBc8LvSZYaF3i/YAohKZKqpsW1BZVhihsU9mFpaZx7/529MYnsXtLEY0xZMT2nZTTYt0EgV7qu1eFhGYcuzotD0xhiu6HRTsYwpO88wcOFXjaqM9sL/R2aTE5oUvVpXdEhMBwdlr2Q8Xy47FfMYsXrcyYoyBSBMfbB4EWq8tmgFYwK49JhLXeTEG5stQM8KksM9C/7qGrZpJWMBmTnSTANpkYVla+x8YO7p9FigDHA+QI6/XgblqdWMwY0Mkn18M7+YhyPfPUV88cFpvZNFCGvfOUM6+xVZEDt/VcnTNd8ncqX1rbJleDywVrrdj8VEHouXBE6FVn5ENUp1ekLBm4dJkXLEO85V9J3M6BLpGZwiJMEARf0qWs29qJ7ZWBJmwYt4nEHdA7hlv57sU/3OomwoR0d+GybbvkL/W/S1kb7SoSERtmEX19F/DO2W4IS/oMMRhLR5+Fsqo6QtrDnaDKFfWH3GEDtCs+boJUiYuGuQFpqtCQy/GBKKDr5pni23WFeM5bjNqer6Yy2JRgj6YSUsgBC6wTkcLBvigc1E1zDvak5OKSI2apY2rS9kPPZv13MJj+X/SPoN+nYZBqNtIjE8/zWD9HNm+r/48esbCVcDliTMcvuGtQWathnCDwYkujmC9s3UHNV7nM6jEIP8MBATHvmLng4FsEwXqeu/L4eyoRcOg2EmTYzMd82zgy1ip1o8pCQp6IVhvFSnsXz6jlvTvnW0RjI79bvGzFJNIy4/w/DgXe+QjlXKnS9Ji7Lt8jRf+4zHbOW1ktw/2LC9Yf8fvepUCh6bS5VT1q93Ql0mUAuHMeDkzPPIIuNfufEgmvx1sPk66+kX3azTTu4zCvPf3aqk/R05Td/HcDycdcYpm6b5s0podeFhOTmzDud8eSNut0D/MV+FkwdjZy3QhjXRXsbUffWnRvvHGq8Zvg/ShEiyy68X3GQThyp1iqaJvR8r0NGdUJLHXGPljm9FP95fAJ6fs62pC7yg/63Mx6mWlVxGZfYoagZp8lFYT6L9c1n3czapuqaTey8NCT4AI6YGTkD3lGvHr2LRuBWM8AP0O4m1nRO449OBKZVaUCRlaB2htO/YkWT/SVlOOOD0vpSCE/rTnY0IsRx80tI+7Nv0lK4rVd2s0mMu4+ZmJEx+luGq55/mYTJEEkU38fdVmGDMALZhgXsW8wKclb67c2aK2fTG89hYCW6erCkgbkIo9a06x2nTN1AILTk/P6ZI/Kcngt34Rg/QKuQ3JaUg909XJB6z3whWh8LHniJXxADYUJRWsbkS6om1Uf3Ha6kvNNAGb9lS1vUH1os5Hymj7uqgyp6OAeNQYcMEpXpS4EXywULdf5TmjaQBLkiqwxPY1FQtleezEwcR8lCq7GwrfLmy9iYYVP/JwoL6Sn7QzMAZZ8mPt2S5OdKLMzFp39T1tbneBVCof1LYFRhl659DLnBxA6+AopjCXh1bopnhG56HzjqGqo9+0APpxO9R+QvDQ3px4yFWPTAxK60tf6neB42CRTpeHoL5CNmqd7xBay+kWCD5IA68ZevU7sfYNueQCN77XOInG8YJ6Y8+EnxXQDDQYHIUPrTIfpL9Uvp2fQirDcy/sUieBP2zenoV5DSuYrsO24B6n2ErNMsEp8Ho7tncFJbJILZ5zmK9tLzpoWGXwKoDIg1urVHlmXORx+ZGqwfSzVc8yxDhZoIuoI0MjSE/Xwx+pOqrFGJXVMCYpPRKDp9k0DHIU+sPbLXzhCXfgelrrUNKEKg53Q20UYK0wf6IsV0cSFFSZScLS8NAcwynwpAQK04LnuXlVSQMceH8v9Oy9g4FwOYXOutdy9Y7FFQ9jWSRT5Le9YU20uPcNBPC43/TGFDIhO+/4fQumnC+UEm/d9sW2sk1vfD7HuWjee7PrULrbEa3e9suaZyfnlaeLEfAvnMbz3lkHU+iuhQMhZXJksphpgcUaiLZY7XqmUILQX2M9v9qL2RxlJ8LIrf1J+t1PRunvnbf+8fB3xWmMrfB1DpbWSvdqsowaNDFPTP/R/+K8HesDZabSNZWA9qs09WzMzzXlJGl3lTbeFxBTBSLtkNuJYDYAB1pCY/koU3JHMH838luOYxc11U8WybOf7pYksg1aYNc/7Po2u2dyX5j4hj0h4DU2ok00JbqItb8+/unc8dM/jv5Vqb8UHNkgobvYxh624tFS/ifYd8emI9qx50x73Tt5pHCH2sIJvHu2AX5m1Y97cccS/5EUkcMchr306GDiBZsXTS2QG9O3l0Jp9PELjA8Krxdw5VOJm7LnX1f04u2+FoUV/BEOfl0bDgBqw26nKQI1KTTG+Vr9OTOqf0D31u0CLz9soukhQ7uF3xcNnN5n/r0x7VQDel2NgWNXlHr6aY/B6QtELlFAq12NSe7JUkO+0CFdHzzaV6Asv5Ue26/G1oEzGETg2jIAOkTkzc9GSZr3VRtHuuhVcKDhDesY5MCaaI1mP9okyC+nItNnyc8wjQVTlzUzTMAz9kmkmJefbTMHCUi8dXyLD2QQSrZmK0CZW4c1QRArwFVsiuKBgFVWX1poSEjz2XAF4VpbxC/m+rLQjl8M0MB0aUXHMi3YN2MDHU5vzZhhLRZFNj7bSjuagZ6MI/gh8KFQp48l4XaG/TJDYD7/kZZbtMeyKembqiwj5rrQRjXQMqH+exT7Qn+W10QP6C/BU1diJeahkd8XO7pUtno1KS+zUF+Esjbm+lL0ZQfFZh8dl5Lrn24V8/2OdXYOs4hqPxjemg7SYy9kerEnz+YemE4rC7YNP1y6bKmoniMBnbl8MfMkH4aZECNJAoFyYfr29c2JUeeNx0mS1c6/kJglShLN+0qET7Wcr8k99tkZ2/RTxIHdeGM1Pe8XiXmltKfueOL47u4tPll2S/9ltnKmz/cK39acVM9vAfP3Ew+SbGES6+zjgOyH4SqXpszd5g5i/MpEn91iX6SBxNskrzDihwSSsVc616UOq3RYx0Uj1S/dNAwVTpGJgDVLVuneDhLdKD87zEOwDlSDb0pHFp43XPvu8BphYq5+J70OjN5WIXKH8NEQVbTn+zVzSLkUmL15M8ExM+7zeCIRj0VztcB4TcC1LSBtWfMuOrPUFIWAd6hDuGf3mnHGUJ7t38bkeh0Q6q363US1zr0elu1oO4Ky3r3wd+MGi4nxXEYaVIgH5qGSx5rHY3GX/NpsbIne/+XvtGPvoJzbpXJPl0EUwSjeqIJng04ry2LxUwD2OD8lpIr/iDfueA30+VnAviIcPTaf4N1t5Dhsyzuvn/zoyEq+U31e2JHfeYesqLfC1a/xauOuSsSl5nMeb9VCY5RV/9iooiXfcjYaldXVrzFCEqEvvT/lfrBMpCJm/t55PgyTlwrPDGW8MBwRDXtYdQSOUAmW8GEUTqZWOGHCULabqZiVBMDsMqRoW39XvW0z6QtXq3M7J3zJQnUWMGqU4GFOFZpNhhscDmextuxY/J6Xg7KiQt3loHKGQHM7IS/bMj7/EHqqJ1+D8m3U3ESgpj0xeXkzLCYPWhi9/aqhKLiNsCOumTQtXOdi2bC7iHm94OEbwBSwakO/cjtW7sMfbBOJ8oliDSAT12z0z5PRTedCiZOOE0rmkPFQfCNsAQPoYcTWBDh76lObHiLL/6biWBJeCbzver7IStQPcPwiIAznRTMkC3Q23M+fa4h8V2dzE+ns3m6Dut6A3Ive18xV9/KHJ2FL9QLR85E0zK3Qeb+QPhCztBSKdlrs+Q9JFtQd+dVSyt+eQ5Qn2qcuPzb323AFPUb4yAFmgZUoBj5jpvv8JUax29gC0nAIp7I/3fjwCBhsKzul/v3e3KWDwgEAAbePHLjMX36QrQSp6ia9vWsdUMjZ09zPolTdZndf9nbP99czWSgsjZcjBOLDeDJpdSZpt6l8PFppfb6Yiw2GDuZ2bQbFfSVPuCFxXEt+jDRnPu1ofrOzA6/ADC4v8iq+mcpMNECHMi7xtu3md/GDJoZFc+3n2yxPoA2VCiP/csnDGb0XVoU+1gdSE2XuAqg/2YZylg55Z5ADk1YpATYqSMRmG4Qed0Sorqjity3wl77mLDlft/vo5OgeiGNqUcDDt7l6jXplswRflwn0hWa9mXbQTC7iZAWj0YPgG5YfQzX/Yyzad16RKx03ZJG4MEikM/CNQaH/k0EKtVaQoZ9EKCSuwZc0cnyzfVjPwj50uQQ8MLLK/289UQJkyqxflwPkjEmLmq/Kn4i/LhQjSax7KjWwtiER4e5iCPgRP8MCXBMbhwtJYWOySILULvb7V4o9AJ2EzJ+j7H34IIhmU4fOa0EG7tbi/lHZY7kB1116cKxFMWDHtNZbC/BrGF4G144zmCHCUgqXBoQVXwQqyc4hivshDVU5LM0XgFnvCUbfvmXApPuIXD7attusvM2gZKr+7JGsAgDLjjruLqQ5PePqopGuOS66NkN/20FokwUOqy1s31KzYGnFZ+OgfAjrLxTm0hK3vKlBJwZBwpExZ8dRHEWi0zbRttsKY4toCF3A1wPqxTIVJxtaXHu+Wl2tq2fBcn4n1V3GRVoPWSjPWKYuxBcRXPNeORPvC+fkwC2e/XlFNIThurjJymkpIOu0+Er29t9jqLx7YBMCG5UsCo6ysj/Nu77qQTJ+jB3kmBa+nVfM/OQ+bH5/sHX0Hpmqna6zUpHFliLtKG7scKPvwpHI+hMFo9iQ2pQ53WpDtsayX4A5GqavCZ13jfU0LFNRgOgTRNh1M9BE/NLjpAbLeq1unKP7cscOjBcyfw0GfFwvCWmR3zioBeQhC23zq1MJ7ItaZcG+mEGN5dwd6y/rScN9ohd1yiNZnilNoTwYmSW7ijGAFCMpyZT4EOLk5ZmdX4gO7X6qDGT/S7YMPH/Re2vchMPia67yq5bJ8zdLyhJ6JG2CHPOV4oe4yhM2qrAsirVPrpSMJfzgXe1aq8PY2FdKlujv7it7x7J6nWBZZX14x0rWB2C3tOYnQoEa7Vd/f+HZusZzF0Sv9dhkvKnFueVeDhrXRKkcMosU1mxuBI/0ZTVMssVfGn29gJm6tE0Z7LlCp+rPDuYalkSAH2pYs+GY3kNsxeDxxwA72OlLOxH90dW6tJYQWbJt5MBHFbrp4rDwV4hPkp+StW38k2cnlslVMshuTjuEuKVbGxAJKYC2JYVupQJ4vj3OCGII3NFcH+TN62SDKHyOQUN7yslMBtqZPfVl9modmUbT+UU7i/eRruGvD25/XzeULvailSLEPdBlwbwReRL/pKPjCk5dlR2K7xaInYgiqXSCBM+DNhIownU4gfn7WjSaiWE/M4sE1epqkYeaM8mCOwnatE0fxRDevtu4522S1V20s6bD/KgifmvO8ET5Ibx7NkT/HU/5UbaOSMJvnfXFGfsbW5oeF6P2LX2QZmTDhVB6H07G5CXCEknTWWjEzv13TbXKgl7c6x92wh1s9t7WGkSz4yoBq6HDdxr66qFMMvRZpeKU+VyDvxSKSa6NhTgIqLr4hSoYkzpmQdHyqU0bf23ORAbHjw5ukoFAPMLzIUXCwmCf1PJZvvoTySDXh6cfiPPSa/8ddjE6v2Ex16cMaN2le5FtqEu5f1iVGhDXFHknHluVTU5p85CtXeNfpnNTkAn7Fsuu5P21E7hPPshYfH2JpZZTKvEWE09kTuUp16IhNh5NLG2pRShstRlwpU4EDmzVcP/tblSSpsgoq66HPeKuda/LfEfdsGze5tyxPOZ34IxkNffHuk4EthdaDbzE3k+i8gE7p0WsbYlcYOp49DjqroHHfhqCoL3CqcsaORZHu0/JADCrytmzLQBOeZMvQtNqnkFOeC1hSn9z638AOpabpXP7XAK+4yGfZKA4FipDve9C2HOv/bSbeyF1YYMZiO8zE3P4g451/5uajZ3A5S21kHlgqz+Cmggry3hheX+e6F3IhWx9b+R3+l3npTjKXKNatvfGZ7pLNA5C6XPyweqCwwB9xuuK7jCE2zXSS+fk4mDxwIOnhNs2wWfojdKhWxkTQr4gLLEGcS3+S2+WFeP5DisiGXnN+w3GdE2AwEE4e19CMgkIaoEcN1HH1hHL5ryKwTuLgXsj6XdwakGteRePFVkrsy73fL33bMrBTcLkDVLRxYkbTqfESrlp/Mt6V+wXlCpKpq0ae7SsmtLHp/sFwHylSxk3suwJbV2RV6OBkYJurH48dxhL504RY2DuQuI5GE1ou2yc0BlWaNffCFH3ooPc4dlvSW8ToNFsm0rMlFoeE/oa+v+02PQWrzwdO2Tlrgc9t/zEYnkgy/wN3iGjtIZAfXW0HaAVo3Lj88oWnmc4++beEbsaQLjqXIqbv5BbdPqTZq2F8Q6VR2qlEWnjMPQQXWB/iBTP0iL7rpp0urNXqTJ3kJJ+xTEocitNk8zWyd70hp2mfoRiPdAtvOboie8Afg36ZNhQDcV6dAtOj5n92UjO3Ciabchnqq1/jR9Yg5EDqeI7O48fqj+NiGBkjrBdDM1I7FM1mvjvkKoJ9lz2nfbt5TXs6BE3U8qzp3Ov6eL/zA8kc/z+LFO3YR5XIRrfhBhqeCSPUwIub5Nd7vs7Iszsl73SZUsi92hEm/CMcTZmUliB/oNhJ+dDOzqlpIcMO7hiaq8bF6WKOnq/RxFZI2uD3OnDzFjPjjnsfyNhw5nWXVRE9NdGVVdDmjuQ1xUsyxNZBqfsLvv+SoxwQrYZV3hFyPVfy5hn4TxDuDecILZpxUhAG4eqq/tXShMa4IxWy3pHYheOmy9WxsLwRziIjXoDqRQ1P8iVoiF9SMRkxY+0gvnxw06bPmQ6gvMBh6ZMRRX+UyBTEkwMXYBiAytUo7NwTA/qeqx64mraDM9mG+FCuNVWraIKYUdtfBmkraSZP887f7rbDfbEgbrITcZil4GiMud4mq3T43JFVnUjGy5dOieb8GfLD4DmrDs94W5WvP/u9GsDwcIxuSUFCYPqb6vnLy7cMnw848+rd4QnlYenhQgetCF1rFVdCQnZfITCJJYVnPMcoAZT0Fq/57SgUiiALnWlapzZvLnoa+M2jhqTYa1iHDAIMIFxG6ObcYHDptALVd7n8y4OSPt5xqg91eqaqmhOQTF5B+hrqZgeJdMoK0smXgkK12gPtEEEgV1D68UhcyYdB2mrujMmHCf5Uavi4n22FcJIyX6gMWkoXA0d0DF7UTZ3ulh4v1UlYXlTBpuzyXWy+NNBRDRNXDH7qBjYsW8UbI/EReIcXP7KF3ZVAUt0vL41zVjOFAtcyKD8HDxJk1AX3XD/jnMq/F47bOPFNyW8NUzgyewW+JpfUT7pWPJvdi1B0tJvG7puXz/r6oF0szFOMjI0Ba6NnrxoYyK4mVMDUnkx9qeShx1YCdvpfN057SJEabBV17+dzeWUwHew0PAqij/BRMqdb9b5AHVYFqzwU+WzpiqvcxSNtx7k7l+VfjUKDFfBu/gfnCYFvTK+YpBUQ/jk7Pdtc3/6rr1/m3EdFC1GXnOMXIGOWB0f2fVp92R9ErBi1bTPUPcSkU6H7RhmZPAgSyBDaPi9NYPzcv6d0LaWIiIMvuLjAmp+P+rc1bSpYhh7/7fapUiouI+QZgExa0Wwqp5j6xZgfN6qb/B4CvJODZH5A9Kjg8f9E7s+TyhCArJ2+Cb8IFJctmBeR5rjerFSqnXwziYVJLSZy70UlVSKwER63L2rqWN0uHgXrDolRsHcXaTPdPhHyDzAHpO0FIIfPEr7gVc4YRLfrHVriD9RCSz0bxg7NJLGVQDclppdeSA4K38GRD/aGZ9UBufPNJrapv03kcVsb/Zxb2oQxpspaJzBucDCzGRxVPJVBag7W7JiQKr+1stLsBJmdWvXi975BlVkq9/Npqxn27jRqADE4rv2Y0UFqT5k816XkjGWvMoT2FQvzDN0OMoq9JNUknVyg9i0LF70385haaA1oA7iWgx+qixSG5oRmLQlZ4VOGNvNrbP68oHFsWMH54Zyxhdzqy1ewj/7BnOpWxKIEJjuSGvg3Q+11P081JMBo1G3vb/aU3Tk2irlfo2z33SBUa694JNw/76c+E5IrhSEulG0NiuNnzwP8bPJyzuUlPVd7up7sLvD8Ou62f314E/iG7vpFb8gu/cP9ZWXO2FaKPhI3dJxJ5f7F12PGijivHgJgEJmsgA4HVdAea0K1NNxTOTayroI+TaTnPW4JHZ9K6VEN6ym+JxW3/HZ5sibOAAbZZfJQCxqcI2tzTmyrHghf51DblkY/Yk51EVKA/gpShG/ymX5WJMAPIvF2zogNwRmTMeV8ejXacjlxUsSCTZCXsgfDWmvHNHO240tOumUX9Mm8peUve68bmmcfU7UEkK++pDK7rs6P3LulBtITkbBeCXhrywcg+/8UcDHUXMTCYillVB1UaEdGsslAOzwiOv7lnTLnk0Ss74RIUTidQOJ8yRUryCt1bRXjIq5tMe2VhLtMZg3QCfa3RmHcmZdcAu+yIGJ8I169K3qPgJ09GdcVgOJ9kZojJwD22P3SLehzqjX+o0L4YeInky1JC2HLWcEMZ7XuOZsUZZYpV2dpB64LUBqE3d07ntcHjBiGT0WztXuc4Cs2JHthb6V+IYGgvzWwcAhDUsmB+Pi0PEbrJ/VbfJ0A7hEoSrkSSH4oED5TufL8/E9cSp4tMWOI0jJdj0EeOcCl6GDwsSmYSjZpFiQy5VBhtrD/Aob1T51A4nVtdSBEpGSi5Op0Xv+SplNAyop89HAum6vxkvYI2rJsQ/E+q0z21HcQvjiyA+PI+wKTDm72tFJL/wn/4JYGO3eyosyR8SKxQRW1L4yHMeKMuq0jdpO2OsfjRnqII6WaxreoxoykLAM4wZw0mtp+FVbkD87J3DWKN+Y+IwYO9CwyCd7Y/Cgh/tr0t7zGRDK8x/7T8YeAl+1+J0Ubmizd4O+lY6mSPzZf9XwvepCSfnwld606ptUxCX20F3NWCnFUxSfoGhe05RWP8E2+wFj8jy08DFbwdDHDOv8c7x/bDRjxdZi8y9f4SrL4B4GTcMvmqjQ5kbdvH2h/P07Mnzsy757ybzTFHTcimu/5k2N+QB2u3pbRyeM2ZVOoNgupmXT/dQMLEP3Lfb4N/5B3NnWsN2q6k0qkm5c0u3ztlWzq4B/kTJBYefALIY6qaC38sx8HQKZ/oagjVNzcPcNjbtsk/eOqaSIhTieD6PRLKm91f3IOTJ74T9sSZh9Ym/O7VTnKsXXtx56jR/krm2DsXaFiBDx3XJZjW24YM2pXG3sw1FsUclLMc3jj7ik+3PmVUT4Wys9z037nNq0vnpraZxlriUVyInI6C94yQVtTAM6MV92MBbSOhjd+8cYpTKlVS9txexWN8veZqjnAxsfKBfB/5mC9IADs+pDnpLf0oL7e4bQqClAhGcrtdQus2vhV4jUjpQaGWuSGa/MOzUxy/97pXnZnSNuY9/mM+mlyJ5pEgAvG4zT9qnr+9u5Xv7y4md95AaW0MkoefWCvd1C7XxEa17T/cYx/LOq27stP8j9DaVFls+cEo9sL3hzLQEoXJiJ4UwxaT1zRdsZksDkLWe/mWuHt8/nNZO/3YldIvE8oPzyx/ySv2cppw6sverdICpVa44IyKPew8RutY8aQGTn9DGhT0Wjl/rA9m/VT/2uQ+hPG+vkNA5JyYwUqrApQa1xfgkBo2QEZA651b6WR/+vox4hVXjk2l374tbPpsUZ+n+TZqtnssCIz9O+u3+yjmBveZ+Udl7rH3HPajGZYXj/Y2+XLq9hXi+53uDqwR+kyTLZhKBM1V1z4HRqTDrUZ/htqTHREc7AiOJHnHnYKIuAvQD3YUJEYZR8qzpu0J/SAoHql5WWwrAzI8JH5cTiGB4AVRWkqJ9GwccZ58Nng8Pi0hw3FYNwRdAKNJ10/OXWjb3YCjdjDdsigkwlYgvovTFVIMYgiZmPfPv560/ngi8czhSty/fCiiSsF68eEbpC8Sq98na/+rt7CJhBUm7fm3Ck80mRQ4Ws/XofrPISoCvk5Goh4SPGXFHNTBAF/ryzS4O+AqLwKCTglz4px/zkPBFKhGQqSqKBlyebrR5pbxIxjGg4BZGcoRQEmVLrL29QrQEk1IPPODTO6AovcHQZvsfmThn43sRlvAYc0sJD7BXLIoFxyIGYVeZ/XJhzw/au2dAq4eGxxHKpbvwnIKYqoZWzZR21nTOFczQ59D/UaS4BMJVklWXEf17oZWTitCRuGZskyCysGk204LNXJlQI87XOF3/l+I+nOc8pKn8fT/XTzWzBd6COeN1Z9/Uvjz6qLVS3yxfMQb14neBH9cEV9/kyk+3p8otJAjLf3jLvgV4b3dHPwNbHU8ojQStXvqXJVyr0xw0+8RCRMaJn46mpnn5Ri1vxuFkg0vjjoYop9sLbK6yhf127B/wFNaNqpfOHVIq/TWmvYE2yhTYdarwWApvtLyo1tP750joXyMPHA2+4kjoGo6z2wkoJMPpognh5wOnhpy0w4PFpmseND6Kf5uiIRV/Rsym77Yz3+qrF8YuOWbLSpqqRbcRVBw/CCAkwVPUYY/WMSzKEpFB2m63gDjn59baZIHw7jxSfL4rLi8Gpd2aqXt2vGKj7kFAucSidAw7jxJEgtt+VEIdwE5imn+LQ3BDCf84R/fZNFPl/XKpv+BdFPBxccXW2PKje24//bFFxmFgTOKSHbJBrniUOWltQfPmpf8o+zUFBvZPIoLZCdzVoWE01kQq7lCmQfvAgFwDIqgQryiVBpJh8mtMnHaxZYWpkUUZi+5F6L7GIBm24nVn6RL9X0eLiAUIXy7WYPbj3E5VpfU7A83HKqw75IvAz27AICaTtJL6i7XrarzmGT1FzoaSXjhRE5SqLTmEli4w5J91him9dtJ2JPTraLpoBDIuULa7BLMFCzCGIAB8JUMgJzLstYQgJ3rt0pAIMGcINclvmKoWZCB8z/1GZR5M4Ms0zKufJZPaWXHtwHfCxuxz087VIU+f4qov9vOAmpRqvrfQtRLW0X3fM6Fp6QTzG7ic9io5bAKzHkD1ndu9ABXHRxsf8uc96n/6LQSrK08DATLHmFWmkEPlxI8eLRjPbsQ7AL99jgkm1jcjrHRqyfY3ujISfWuXJWA1yOf2TaVsE3FgQOiaRP44okRvZ5xE6YUj1LNsZPeNnXwL1bAp3omiKEH4CHJxuzeBCiKoRVZSwDPP7GIfbgGXljIGPrM0YBzoTTx2/PozapDdHRWQxxv1dIA4H2QgLuXX8o2t7PQEfBgZ9Uqqe9pgVCJCZy30mkDEX+75u+PEKF0JfE8vMZTU+v6Uszj6PQZfirW4jCKITi2jY3gzFeqDe24XY1l8YQ53eXXZBPGF9pQELpqMIGrVma3fAT2RKlvLPYTPMIZXJWvlTGDJt7TdvO6mPzSJrCnZNcCSmprsjNF1RF8BqUIDTbnWrnRHiWx2+bYh/V1USvm5Z2wAzIg0hfuvB8aKBjcTVp0qjdbZGB93b1wj6vO8msXsfOxlVI3Qbp1ibPBLCjq5E4NormEteK9WJoX23/Vf7asMxSUysRuOQHYvpZDpjALTGciKJ9kiqadJP5E/3Gm1iEbLS0W9W8SE7c5QN8eJvpafU/D91ZuABjKY19H0X+yPDRqL327DsD8LbBOdZ4MiHoNwUmt3ZifnbbRSsLNGiZbjqsnQ1NTvFDwoa+KKRnU4xIJQ5PnI3rFgVSJ4NvwlRc61sRqT8sRsE46qZ8UfQFLTe9ZzWNxMFh2jxiLrzmfr62tlDZj7CouA/pxKmlZNuTXsQHZFhWp3JBZeYPctTgqcoMgMz/rj/qa0qoEuWInnlgqVamaDO62dZmuPWPLZXB8Tnc2u1ZhhF+ifzsnlO9wdYdPNfTJQorSS8J8oTnQJg83nQ+sS9bBi39Yowc0jjDxbw2IasnN9w2YutfsOlIY1eeVucXRkQpMMunQRum9/6N4YLqtORFM0FUdUua22QsWAGZsK4UVJ0ZqpoHZJo7n/PSvaosVF+DST7wpu5ne87I7B2f2I2pGjbF6OxcANKSVH1W2rLITyr1X/Ue2z1IP4ScsF91P2IUH+b2zCrY/eEegGOh74OlG7Abaa6PHLQ9p9TFjNPxEJo9jSWlq5xx1GH4B1BxOplL9fbWcsTuVYBEXodM5XmMIAli/98r9Bqryg7VV4XsaysL9jZ3dU9htY2dEZODK1kyjMM+LGQvyTgqzortFFjNFkobKTThN9FbiwU5z2Jmp1ZGWNIBV5pAOwvq88wfr0G0Vi80ryb1+aLe6wdjfM/0k1suGyaLE0vY1rW8RjbBzmLfYITq/bL0cKOzhfZ9jOHEbbwftAG+o75ao65rUQP1L71O3BQ9j/E8ZhchNAO8ne5LJn03E3jbxl3F/2wNnJoB0rqUbqIKi6d+5uNsGfG9rsARaSyWVRCWx6nkAga5QDDXbSfbv7ZQV/bNpJ/OVhVofhirqxK/pRseD/hhj+yOH//h261slaa0iBMf84Fst8q26KTV3ixTnmLhMG/VZBb4i9azBoRarL/QE0Rnbwg28lhmFDxjgcM6HjfLd9XwCITq/tSWum9QDIi8lKYJCazBX8VXr18X1gK81KwCUTORwBM/4IQD9eaNK898IJ5VmVg+bxIqrXUgzXVX868KHaOKrkDL0eOwFgjooTsqTd93SEqh5AACfn8CyvIqAoVmceoVDmbAhPKrVRUBoawhA0R6Fo9cxZc/MSAAUyZc9RZluLdErbBOSWK2ZqRkdaS/VRd9JRF+b/f/AmmiksvC2I5XEZxwsnUdKJdcLDKK+HZXOLLWAC0Oyd4pTpA9Ux8hPj4/Pk2umK/RYCXIbmXKvyb+JmFuCMwwPjjL1IyHjgI/FHIiIWCDdv3AL9Fie1gclPUc6bx3ELx9zV6SLNTQMyUJyA/HtYx7XqgmCTFGiamXoHfVXsnRe1yQnQbwyy3lfVe4+xX1TFyOKmV7pV26HpjK2MNl/vDUfX9+vFIE3rSQDz6JaV5+GDNvjz9sKkA6IA1YPulQ1BMVPf8aBwZEcfJNxOjzkR/E95ajxuElk4OqHezD3mhvnOlyIrXR7VQugHSe8nPdOw3r2KOjpi5tgTb33aA2EHH6sUGJgacToYUp+uZYv38lXFSOTyubF+9q2CuOcA9xpS/EbZkTig+0rrquovPuQtLv98UlbFv5nCy6U4eSKqUUQdv3RXVG4DA3PvWOS3NC3Vz4yyFuPSgfwhBYtI8ulbOyyCFPCoFwCkeG04rdyUoagSqsNfynZ2QJoWnVDQvaIdR0OMV4us86HYEtPMT6A1MZgqnpyuubmPnQ/vThtf+axYqVx9xXe4DLTRvrZ6o31NPDdJV2Ea+QqTP5SgPS+xNzJUtXy1QcCdy0m8lHYw1nyTJz/3Ye7azMAWYNlpBl1fNB4ipwEcQr5EoM9JtZgTCp9lAlfrjfLvfQLEQBnDU16OA50Oc4cd7ezr5QCb2jhzqcq11AivKnKSehxhu2VYwMPMRox10um7lltxoVxX9CgfcncsjTnjbjl2yp4UNO1CrdV96qYKJHW8h1ScD9i3PQT8+CbspEwLDuej5mfpLdv7tCGnDijh/yAr8hMmdh7yC2eXO3D9it8vXq92nZNQSrq/pgHjnToQsx9wM6OV3Uq5dd47pHp6mxPDoxXvnY7keEhLEfetshMk0XLRYeJtkz/gUPSUhu7Z0aNiY9hhCPHGVo74nVkTRC5y5RQslcKFXN0nHCVqe9OrM6J8eVWhKY6w74UylbjuXv31EhvZbRCByGLLTLTtm0xT5mjyaicMVUWQcWTm8Vft7JTn2r22bHth8NCqou7Ktz8znzvhPTlsb7upJcgYlwR4fAdi2rIxuswusfZjM/YeeP1Sq1Ru7fbzJiehMVt/jJIBKKF6Psg/J0QwrGVySnZccWKhCOzdd9VlEX5bSdIU/AH6YFStGAyfYHfBeQELsGkjKQnh4/iOmPbdNLVYU/aPX4pH5hZ2EEizZnhGU1qlxDv6hbAQ+mVztc+pZ0EmDRZj6nQ3g77obvZVXhxWnF81EJLjZSCZLASjCXJR2AYtWC0KWB0KRkMJo1KV7CqcHIDSkm/7JszxnQa62a6N4NzuDj/ofPqTPVFezuQHvX845a1YGcbkL5OAJXAoeo5wVRMJoQjXco4Q0T4W1xl6fZe8jASe75OJ9Tnpvga1Q+mMTqUARa4D9yGJXtWMyMEBtROois7atqQ0PSl4xE+HfpHSmR3tWozZqvH6ulvfv9aH+XnPZ+/X955A4FuZNI7MLejtMdfImoc+wD7sSSWkL90YB5c4X45WzYCvvze9ZE2Hsvtaoym5J6VRwrIBPXKQPY1f86+5Em/U9HypVIPceJP3COAzj3X6r/SBOVxNuXMNlPpw4ullp1hbOYD2P+joei9nTSaje/gVvs6S1ZZ2lf+hRXOltq9lSD7DPV893UNqbYVqP7N6lXz6xRJj8l2QKICk3raZ6f4QqMrKSS9q163rxoBbjeKWtDeobrcztjvsVC2QkV7d05v/lbaBCj6mkItDBJnuzgqIV4wWSq26b1uRQL1artAOKCMKsENGqYUyeA4/bRpiLP2RYXJB+mK/a9+9e2muKzzbX1FazvEj4/py5z227DiZj5/ghFP4tXjaf0GtFh+xqfs59Y/fJoOEumh/P8CVV82WF86zUt2IlEZWjU10gVN3QtGuliIvp3gOH/kYFcrvqxzKJqQGzEaErIHD27YkdtuJMEzEGqE5VSKIQ8kC7MCNl8z8E3tYmvY3EAKW+JzvXX0XXlHVVr5q7Y0eClU5IttBg9fr3/jdvGMPlF4RKTNgkGOSVsPO2BwusEjnuYyaeYCOQuhxGXI4HNOV0+a3qTGvDnTq6XLpcPtZHvUZ2uuWoM6XToPP5tbZkc1QlqverbcgRJvHLt4wrpTjgx9b+PNARE2nBj60iBSEHFq+vociRD8gzaVjVDxn/eVM1gnfObd5Mw0dfNcFLV5Q0/Mvry9iXrUlYCmcd6oUDEw2cik6pRaMFq7z3eYstJKUID9/0+kuYg7Eo637somAeQpkpqyb6ByJSoEYX9bZE9/hzRv8MKb8d8113n6J8TvRYGx8b78EN0vqAp1FxV/jkwQOgPmJVL/sGB8nmZuBkr5xm9iPlCIF/yPfg6sdjx02vecTzrRKTNmeC5m4Z9AhPzwzN+WO7TbZ5UmbONiFRWNMsUv40PGS+77XEMRM0jXu5xI+CMiZcd7a9DLIXhU7fa+jPwk3ptTPRRBoRmyaRo7TpAJvfkWOZMmNqbEXkx7phk6IUNJMagY/ph8oN5XXM6OmP+en949rr0Fv1YBTjrXgM8Y1wU5H/0SZx0LXn3PdA2B4a9UHrS9TVozP+ec6bCgWtVXJWz+VjRt9hbiRfz7vAU/CpO0F2Lo5C7bggdYXsv0WWyYMNoE2eKCEkoZrC5orvC97gIjfvpNETxHppL9AxTJ79Nsx+1rxnE35wVct0ra5LNhDj5i/Z7kbckaYNKKM6h7oqKkJRA8Seq2du+RDfsd4q9gwhkIO+5sBErO9p7kV6Sxy+2IMV8GRh3dbtMNkxMz004NlWZrfq19o9cDC5H+SWmGLVgzD3HTNMof5857BM1av7kjv2BMi8aUzfzF6Hi+Wm7uDU+5Lw50XZfuwZTBEeNULH56Gq5d/y3mnmopCSBjaSZbL2qDrAJB1/nFEEMiAXjN6aYA/86vT1mhe5LpAwN3bk8m4fCVaIT7cU27z0BiHTro84z4HyDbq5mf0eNIkUj6sW961S63cnV/7wgzJZoMq5v0HbTproMp5UzdRotg6Pgtpbc06d/VZVplr3bhHVRtADTuDOycgVUTwDHuaIafkjkZSr9b6yW9/XiBJO/rYym0hAuUQvtMDKpcdkuuczgK3Me9fa3vlP3koUVZ1NC9ZvAF+CQ1dY2CBjWrPsZ94qJbHXCOLpGm4RG2zhh5WWe85z+NeXh3WFAzsOX8rFi3YBD1kpVzU+flXngScbkfbr7KmITWOOKsU2BHSbRXf0gOXGGAE5CMggSY2wwxg1S/u+exdX5P1KzKIZeH8VmOKCa4EtbZUQ8vjaxylCqNYuzCh7AE0Y6joMqDBbl4XRp/yfHTapxGUd9X0gCq7EpXOpMnbFk81bovpgfYgFOWezbxr7eMvYjxENAybqosZY5m1cPxCWa1xxG0cRWcLV35pf2dKEwrbrx9ewB97/sYKQV+Sm+NxmPvmMcr664z2McBk/0lakRtmvEUbXq9noan8OU+0a9khXQ910OmE7i7p2nRYVWiQiuMM6L/eTPWnrzHCTQHLa9Fc223vmj4H9qMiJR9iIT3yWNhKHU5GRsJefRUEjUYpIbaAzo5Nl2msRJxtvgW6Jt8a+6To12ifl6kd77tn+35CnAK15ayx7RrHbL3PgBuRczIbgimcU3fv3W/iIcUUvi8SceW+qGDi3AYmoZmNrB2vibgCEjBf+6v9iRb9nrwHBatiC+rlBgKLaCYG//TMZQe6Xi2C2S3SjVJbj/zi+2OUfzfI8ebcy3KArt+0kOtBSIyKGC5CwwBrGy9rP3RISt2EqJ+42/lynGc+89zH6wviX2sMPhBPlfeLpcKF5fBZqv+Y1Pgd+CAo5iLwipc/rWupGMTN1sanfimXSUso1Mly64Q2Uu0jz1mrxqX2pmJ98A7h8tKaLXVihEbmdYUAJ/7rqP8vi0B5Nivs0GSQD1tePTHWJtCX0Ag1MeFyVuS4HCXOYOU0sMATLp5KJXUJY+LOtcBQ9jK+xiUi/0i+N+3/r79ZmR6itblCrFrmAgx53BVTf+L5o5chZUqAu6yCLF6fpchlTWso3ZJaDY+cwcpJMzn0yRnv878i+fJyu5zD6dvYOQFP9IOhvgguS5qzDC1mvk3sXhXk5hdYX/QQ9Y6Fz32BW0TycGdEfZhUrYiiZb6Q/4Bw+OpgAYM9LYY1948D+Dxv1xDmc/5mtOpbB3c8MDVVXupZ6yFR6UjVwWIiPIbGvF5ZrgS3XkxI6yla9g585nR7dFb27z6iRWDUAxD3NUE0n5+0u8nkNArFJCJ8PBC+6BFg+V7F2h/yLBP6rVyXav/che2R77etemN1mHns6vyuNNvmV24k9vCUdFrkVki7yr2V3T/TY59pnFW7/hS5biTv1TUkyev3qNunxTqVTh6L7fq++HfVzUQLVaNWMUeDR8nyVOZd+kz48us7TQVgljrwROynHT5xucNTqDmuqu/T4o3P/vyWsdTVy12YhLAL5nOgma0eEogs3n3M5d3YmOOs0pa8lsTRooNDmN15TqdfVdH9eg9T+liTg/vCNA8HioWlcnaK3nwJbtqbqxCLuQlbZTlWAgpM0KFQUb3doArfWNdnLO+nSCdQOMKgHUUzsYQzROAg6edgNIoZXgTCrPd0c1ilqCnDP287sxuToqSFU6lTTRtQib7nErLWaCZUrv13P0doP61xO1oBkOP18TSX1zCYTF48SoDzAZGuItY7lL0GkXb7qZIL/dKOkNZp3yA6wilL3h1qwhGRzh5vaR/cLPFgPoChk5/TNmeAu18BlH1HT5wnPgzB91qFErVhvPL9O1xEUkQDvnP/V/WXdkZkBn0WcMl6ufcrQfgxphubVjpToAQu8JBUaWGgxAAZo2v168WtuwVHcK2C8WZmEEHPdweqhg6QeMzoTsav0uvwEEhjrpOfQojeox8apyBLr+cgLlgw/sL5WNdM7SqBPJO+khT3l+f/RNi4lDXYgrec+zaVzAtIgZxFEzWt82AUaF5kVfAEMXUCvvlSSi6Mt1rN4QoqCCB6q/9o7YB8F38Z/eUrsN11tTZ1qWUShEdLU3if1M66flmMnOZ8Y6LR0NblR5ebmp3FC2LdP2Y69NIEjQ/ByiQbtqLKBqbLabRpYyPrzn6SnNdA0HL/Duw6cf5o/tx/v+bnPHU6lodvThLwXYkDX/k/alZsgvUHAGk4Td7eHlgV8yll3uulOuPz9PwRE5X86Os+ffgxrZMAvWSP54VUqZRQ3O/jLNNLjG315kKFsYDMDzp/ulZJ9S59ZMvKu6hkPmaMuD0s+LrtBaWQJyfZRLj4IjbHG05S9R8dySceqcuUttEwdycGd8gPrgZNq7bu/haNEaQiIPVXpRMeAUqj1sFo65+jSzcn5si9bd57VXqUHHOjXrQmIn0OrR45Xnp9T0BRr+X4NdldYO2V11G3QHKh3l61Ubs6FEeoS6IEcKf3Nsy1iOxF4MehvAOljbAUMsNFXRhslcnYXmvTqtwFzAyYLJTMGNoB62OypxAwlLsbyM773o4/rjHaoxjiAel55LhOiPfISRisBsDhDX5IWy69PrVb0MwTO4WcXXDmnrrHWeENO+Ja+lEi3LG9xygtolE6Q3GwFz4cnBp1qTpGDuJEqZ30DqrTZvUY39HgVDkLz8JxwbhvoZMKDqmuQuB4SdB9vY646xbGwzZLtuk/P5FZC009sQ35WUEhwiAu56iLuXgNZICl1OxpMPFF37Koyp9C36yVgcwftYSJm+XT/0+gtKI21up18Eg+xRyRfK0/J3VimJjD/BWFWJ9n+mUaa0g4Q0T7D6iTbJ1YhtjWxTjKiDb0+jQQ4lQv3Esk/GYKDhy57epKhiP0ciVqW6LI0nxO79DQakmoBFCx3QgWkI4cCyto+l2WTxpXR82+jXuB3wdDXY4hztZ1I2sJ5SNgzsyh7B85ioqZzU1vKV1s3/76rb0OxrAxnroUm2cAAEfrmWhWiwY+CjPoMQGu2tmo+e+kaWDdGdlY9DEEvS1NO1YfppIYgifXyPVkACsdSc5lj9m66fDPRFHWqsWvAJ/rc9v2dT9LiCYqGVU9BY8q+ohJD5uB6ZPc8tMrk7xJs3ZWuO121gozdhJS+Rdti2laWtMfvfUKSvmSKaLsCVB8DFV9M6quWYYWBQI0ElaeVyTcLp/LeVpPZ3HUy86U5aKvxzRHihRZFlkB/MZ38TL8bM69kk18MjnNGFd4FE2DMqkTM7tipxXuIo/byBqxfqNVnIdC53JcgD056GP90x1sR0PfIqGWQfDQiG6ru4X867KUTP67UU3McPkW8Gv+n1IjKA70Nod+YrKk5umW1utuf+72oV1xF/3QeoLul5qyf93KdHGotoRXMF5j5KE8idaNQK9qR1sG16hd0joT0mRMn3XA7ohxleJBQjyCemC8yVVp9R+E0yHmvcxiAAA/vFOASGw/BkAn1IVz9vfd140Z/Kt/+CZ/4JnyrPpTKBGWQYR+vjbNOklap9YhBDpYFwDpmN4MMMTjCZxkPN6qeMFj0Ko7f3u/9qQbrSDjMDElAJtFmdeEf/EaKbsglU8mF3gHYzNHvYBp5EfFGifbjTTbjb2O743q0Ezi0hQndrDaBDJ61SHkSnA+TEgGK4QnMIpdlHPIYshq61cXePpUMXornOrjC7KBjNq8wT5ZT1WkkFHlWaw51FdO+GDWtffUGqKMXkUkpn0JMZmUcyT1v1JgtmioVPkRUA+vsYhPFDonQhVuUMOcMRuccGg0xAQW6Y6hJ7aniaJEPSSpJmLq/3VHRSgdnXsoHx8MlJ263zq3oSDEJsGIkqaRCuYAJe3L5NMzgRyh1ap8aPiAGyoPyksiPMoimwLARGpQznXhYtCLcMWd+v/Sony94JN5RGo5RrAdUIVtCCiyQDKlAg+8RbdujKobwEyuOhlL9ac+PhiOCHdyil7ZVrkEzIrWJ9vU7+LLSmF8Q87BviTPLLq5qWE/HZakDy2OnAhqcUIz98W3lavU/cvkuD6vx1GLGCG10XjX0ug/F9JsrQ9QaWzMGgzdtZoeXq1kh07ptPpgCbrLxcBTwX+dd5jPNNWtYWajrrRkX8DUzU6lQfZ9dVFxcbYa2IC07h1fa576RQSgwUYQ822pPYB+asoADIoYVB2eFAsTUpLRnctok3oj2+n3B729JqtDln0ECna4NJIwmq7b6cy599sKINJi/JXsbbS5eziT/afhRIg/bsvCNViFs9l9qCNzZ280F1YXU4eDALmvSHw6S97R5kYkK+/HiQzylNMEy5I2vRt1aLinhZ2tfkxvG7NC67Nj/jNgKOSg8FUgHqFSyI8lFmai7wGAtWoklBU3oZJc9ZheLhDdnUqO+hZEKvmyWeEovFJSou7g4UyaYxpI5ft0jaxVzDp4Hg4etFJMHXZX4Ng+TmnwC2Ar1p9qW1uPX7dW1smLa9M4Y3vlZpFfNKMyfEqDtFHyffzsY7bApWswLunLkBIbG4Fn0kBq93WayLY5koOCAyR6oCJ8QZ6xnT6PeVnGl3BOQ3LaZleCeoQRK0VeW3wakJboBD6kY9B5iZhiwacHyQE68fU4b8lSzO+Md4FRQNUyc98P3p3Q09eylnA1jRYfp72O0sJaK3wHI8GbZtvDSTSEKF7tAjqQKhgIU24A2pYAdVENI84sjE7dcCjmfg9qhN5i7yFrTeArEzhAUJKRKMFe9Etr9kb2alYPggVO5/hMFJGrFiAru9PLwpMx24gb+OrfCu4OpPRg2saWTMOTrQGpVC5BkhfBX/7HXcpqGoSCv8J+bsIoDCAAhH4FOwwIPmBdfEFoANwuyQIvVdj3gHQ/Aru9uzHq3hSLYpJAJuKbaCCEoSr2hVLrT8ag+VjQqEu/B4pbZs+Qq5kyTV2GiZ570DqMslYN4E+AKKsy0KG8J2EDF3AWcwaDmCL92XZyeiAME6Eae+FLgCbfdI+WBH2GGaZWJcK+lwMGqN+In+UUikNAIOZ6uI+tApFuBqtUd4oE4TEOPCm5jyq7F1DiOWX4s88EBZ161hnQuuKsxFS5kGzUFeH93QDKkI8/FTZ+dBMfYHvMgp/wST817TYzUHkP9EDKZi3yPqD4SBtvzzL820Flr703l0xUOgIjhh0Zkdx5SrHi062w31OfUTJm3r24KYC0BPTzOSwjNUc/pujFnxGz0By1y2gncrCvGSrcKXK8COkwqmx2b6lpdf/qKQu4Is0riYKpDGtuTDMOeTRN/eybhl+K11jqAA9oG6r9cYAEpAYpTgqgBfhF4SwZ7HXA7Ee5wKXv1NbLvXeNB+svkz08aqQsHzx1rsAqFShkQuufAYmVmfBlrnwR3a8TFPJMLDsyRjnfa+Uf9q4I51t7lVXqnE7lrA3S4O8YAru8w9QohZy0MREnpviHspToAw4X82k+/d49QU5XkLfrFUgsGwmCItWaQE6YppCu9wlejD11K/JAnl5sR/Hu404MRWWTZ3wB4PkJMUSbUE+q9StJPYhTZKGlNUt0v3bQrigegZ01/ulNmKXrNFX5PDR+UdqAmhLC18flhZZSy+KIiVpKDz6+arompy/daaQo1b/V3bTSm8bZaa/xfUmeRx8tyd5+sqWmoPPR3ndde8RKtNiFXQTFzjkYnZ047SBSNutYFxN6GW62buasZG4lSzSND1Cf/XFEarMfy6R89hakyM/DlFuNCzv+mjQTabrht6alN72vPkE2LKkASzEJC2YRDmYKIPa5oFflucYQJqpcdXvnFbsCyRk/XdrrTZuH8nnKZ+slAIfjX05GcDpfgL5w0kxgHXvtADPZ+yLksfBjLiDmBUPmJ2cLl8jrlYrwg6MCiM1YgnOWha9ppDTT8qS5yFQip8w3V+c6Y9LPzno+UX01ofAfHCQ9cgpt4SQ06FxtRY6abk3tXxs+Ed/1DmGt0iIgpXl4sjolTK7seF8K4O48Esj+UoAJkpWoGNtsWwgQi3cnrX5iHibvcj72AYBNvsksaVxhqRDXMiPHscZ6wMrX92sdP2GGqQQfJ5XHHKWOqFVlTpEJJaDCrO7YwTB6SCWezm+PQd6bAzPYHs2ckvNCEggNndV7SsxDBV7gFnzw67tVW6cLhKkaAqd3V+3i4KK+2f+0EBtvSqJB5r8mEFCsr0rEliTuLpxqQb/qqL3Er/uGB0ePGV4kuGdEnAd/b6hMSTHWr1nRwxrzyaGMYSVynpkMQQLFwx6aIhwGa8DGyTZ5hEjFADvg/0rh3Waims78ky8u+hp+jLR5+wQePiaOTR9TSkf6/e465RXEjYIhEvh3MgC+lanU2qh/stbojq/Uq7L3hLp2DsnN7XAfZ+dh3NaSwEUjVq7qQUAMOcPVo2seUHZvRSuFM5UhvhgGXG8kACsVSuHYrQSK9sBfmtILsKiuPrvzEHZOQxCBF5cjfGayzYEV5UkijAOfUOX8RumO8VDIgo4hyNKw317uGKNe7YHUqynbR7nRE0Ux1Eka2tReJPpDyMu4mgumxzTQiJpfKgMj+CygPEhJMN4dXkxqkAXqmoHVMBLzPUoVgf2/zUOMzcOMAyy/8rhF4EHOMoUdnHyFteUItHv5hTyR8x/FM7oe/Mc8dT8KGHf9A06yjEFkjE/8gZ2MLZF8G/f75zwx+G+fTgS1dChCaeSsoT860RmZ+rly9PWVAwr23C/V2YFTOd1hPnL/ZRjewu6h/06qCXAeLjPYdF8ELDeVUhyXmnexxJpu3cBI10RnjRXdZtpgs7m4zMIg7AYzFezgaWULij3zbTGfWTchW1MydtUiL9DIyNICBIHEK2KH/Nv7x9Cm1/pAq5c4SgjKScUXqIMqOtcXZgojWpat7uFqeOoTMqLfIEr3fnS/w4+dKw/vIhI4FWALS3PdBh/OnwFe75Rvd8kJKHIKR/QUy4Swwj/xCMihCftXy5Itd91YmRLSYvmqRrTjyghZKvEjXLslL0k70bI+PToDIcngmdFhXl5eJBUQxKwknfaVQXczF5yG/y7vSwZZa6nytJh63nRR9j8jkpMcFAds6lk8eJin5I3lmpJoYinXguSRFs5l12QO4P1wKvUVTx6Y8goLOUVPdiYciSJHIPI4doSUiP8/yg2Y6ETzcI4JUhSChVDotIL2pAzVF5cOg7EtcB7eEQfFsI9jHj6gnYrx7dZsy6Gg4uaiVMqrcVlWgokKEoosiQEViteqoF3pOS24ASmK094+cCUQMEKVQbFRuiEPJlw3JpykDqiSwcxULzuNn/ZFZhTT1jlUG2F5DStR5ihErUtupJLpNHwiePfut31zD/d238aBurJAUrdW9kLY9UDh2vml8zBGFd5JEDaePXC0BnMUioRdZsgxqLw/E4ea8pIGuMz0xSxuHgcJNySJUFAsgf20HiE5A0NyZjqF0h4lsdDja+iGtb0NobwNQGXx43NLbC850jNhx8tniTs+49Aqdly67HkeQDYvDlsmLA8Ib8W/N7jEP6+XM7xhVOHCqwqPmgWtvgtpWBHhJDVvO3I84635Cmq9ZPeSws1YkAWlKVSLSzQRjJkkjggTUQQJX/OEEArQ6icnwWpY6qE0NYaDZ34CcHVX+nRfyNVDIVYecMpXCe/TL/0Y8ZIukmERkrNIPGfSZkHnjpKDbs8OerycrwSDM8tzV1h4/ETwGw03AMj/neSIX95x6HOnrqBMe9lgZcPi+wGJsjaOWNoDlqnZawKQ7jCbKwWn/Yj7oaShBiZrlBMOHc/ht2aYYFQYUHYL/KBzC+ieayONyBlmSNQwbmLEkK22ztWGKpwuxPFAcyt/7xBLoX1Q7KZnAyIMqSaI2JNONP3H3OkH5U1JqKbAN3vF42ftVSsBe+B5vzmcp8Rx8nsU5+sCYdvN6f9qZhLQIcIV0MYNIgHMkuQzQI5kpS0qU/F0EgCBw3LPJOPIbLPBYT0uts850XpYMGsrSgsbjo+6+HdMjt3XXAfrnFnQVQ2GAIcY5Vm+cvqwq49JoQ6bWVb05y1xi+vVTlQlsVOZ+9R5HA211d0WoWh3mAe/Ott44v/6hlw44Wb4dd3elOMhKBpbH6nm2dzO4he+U4O08yYDLepQPBpXvEqE6Mc5OQBWnEjE0ybPuuOOJspgAzHXnodgV/VhvNXM4DVNIESiYPEcIig0uqlBQcbD7IFE69BHvcwtvYzFQl5TcHvqb49s2ncqZw+AAs/7Aj6Y4cbdMQlp6QdCtiRw8g5AnKLKIdhgEDGEwowf+qrVP22MdcDOSjrdl8iOP1WJjHkY+Tfmos9Vo+BScJyfiuHO8WfYnn/xzdt6jIgCW4PM/pT+B88wAOP4XdJq46do4TqMlcSVLFEjg1OnDJercmeBZYYY/9crDigQeKFYkCe5v+lazIWbvtsrHaoGAaX3lxlKL5FTB3IByo3TGaOffd0cunzBeKznKIT/LXfslJxfRz4D4sbBdDo+2TjFGM38AdRyeU+LfRM49Yd9y+km5YaHGkXuDhwFgKcwDFi/Kok8J3e1UQEHBrrwKLSIsdF718/52sAFkY7YH9U8XkCeWZcyopeoxPa+xjvwYO1sKFg/JeYc2lHpQ6I11ZUIyVo9P6ZNiFz2tVzW++SPAmJ+trvUrJM5rGYUvV9De9tPxd3zjuMTH/LMCSgye3SBi3MDpoPiQq+2qkZ4c3/yK7qlYp1RfeDNiMPObk7nmX6J2i2VCCIiPwIoARMzSpD1LNgwQnWrzKBEzlLv+xU1KcFzp86JrbQOGN/cr0zti6V/LH8cEzV1ziikIYHJHjt1uSoMS36WqAJHu+1ODj5kCd5ZZpxRkiT6ZFA1woHvX8mbKufnYB8EkcsIFo8yXW68XeSXkcJm6HjdYxLQVE5RaGG6Kl8Dpo0Mdj6oEULg9ahyjCsnUMUYUPBLdKo91AgILddCDSwsy4e7z8Ftwr8ATli0jSLRAJbDmH5nggL8QN8Ru9GhfoLrK9QVbZ1IgpgjKLoTq0BmwveW0LXq844iNb4EMdPWj3bv2CH2Yx1g+81ClIuCr8ngFZlWWrF/rZuVOW33oY0bHiJJNr4HfZhg1Hwis8tGIIhCj+b6GEnIJqAFVDahfCEjwjK44KUIHAyznUBBvxft7YinT1df+gFm7FQGpjkzqiIJWYbnN8KjGCJTaQ0QAJPA1iiitK184XnhQHbyxjNW+0gGqxVFzhze3Y/tJv+qu0UKRkbGgqvFwiFbAO+gOyYZ+EBPVl3O/0AlCKV0Dt46r8hHvRb757kbATL093/BBMOiQR0/S8s3uhaOQkJX8PmejthzbVcrPR0eG3lLd4+SejVntcO2wrVs/LcdZc7PcHFz6EjqNbDr1zBrJ2DmNMwezkRQR4lSWn+ziq1XFau8yV6FHhZSjMkL2tkitn/YGKTKobDFd74zzTOBDQSvKfQOnNkXJgYQgbbg4A4LVrIAqYGpXUWJqE52heRqLBVrjPzsE5RWbyx//jl7WN94kuPfwL608F9RMptN8blJ/YoHiYO9xo7TXtp+cPpO44xqADe12HL1+k/IvsAwLSW/jmEAYPqoCPZCZnNNv/KCfPzNAL1uCA526G3oH+mtk2g1Cb/r7U6Z/dGb2TM1AC0FxABhz1KmSuMGFDRszOPycAs8YBOwWMmQZYKPw3bxEGt6pn1ENPkxVyjxisB3dYUHnhdenPAoCMRkp2lp9dR0B6IdtPU+9AwxUXOc6a8fn3W4GL9heTEC+Xt/BaHxSPng9NJx8frdOuEcnlazCuRI/ytf6FDKYhPtOmDRh/0VLxqnQSp8hfKEdcPAPuVQeBy2TOC5RIFdcOlZ/gsszBOL4jNOm9iL5CKRCsq6VSJH6K3GFMNgwPho2Eo4VvxXHNl5TTIgyi16jgBjSZM3CJwpHbldB3U0JF27DU1oXCLrgdTKbUdb5QA3cGx1SRViAoKuIZwCQ9pLFYFxdTGaWGM/pPKau1/N2qtE2Dq5O4SJu3X8MVroh86dmrTZQi/wAXC4JcsAyUXzHSnBeCqE/5ouA9Or/8BPrO70peg9fl4FgfSM8UpjCRADdqVtVRF+HdYWIBaIsJiuqEQcv/VIdw/jlCeq9glYKm9Pse0IxWGSoN9ZdjPyS85TdBRBxs3tC97M4Rq579g8+cJQWFvB5O4ntPBvOgARuPHnmfBQ/vAoS1AEnEM1azPzAtCzwMp83SYSIbwJQeMwvGA4d5uBsAVygiVeuQ7GJWqRwmoBT+ZV1Uj+wmfBivTwv/So+AYWPOXeqPXCLF+0E18La5mbAK+HrDrI4SjuIJZSL5Er9h2ASx0ak4hwPoGwheaGGZcUSMTaXD0wKoD2L00gQA8QSLgbFRdJFPFFYAdrAfHMmFIHd5RZEyLRmEX5X1jLVTQG/1I+sUmDCQQJd/iHMhsE+Pob7VN8I++AyPX1wYeQLPHWYT7GEWBnIAJRXMmiAqkz/woI6AixoJvy3At2QENgTQAV6IFkCKTsTqprQ8KFMkrO8OTGA9opEnvk4vcDZQBmxAnT16gCKATPPvCyUbiFqZxyNEFJUhHAmphSwyX1o5t8AAW2oQBYi9GULXHs5Nx0oPaDIZ2SepqZUTZT1RlsEQFLG1y7CFHLWiA2AEfHl/HOhGQIGLptxjG0jWw37fhZS8ArTPAScxoWGTjn06qAFgCAupQKwZuAfqaLC0gusGjoGgF4EoelAeEMXRrcKDSMEGUI2IAAFijuBwKYsQbNrqOxhlTxgl/JieOF1OI6xgHmN+aFast0y8XRW7M/mPBR5OCP5BmkNucwaGIpw3wcKbUpvlxXx+QXusYMT/fQZou6OZ93CioJDDE4FPe7LquEQlxBp1njbIAD2lKL8hObw1gIBFuE0lY+Cgs63144tsGeCGegSUz1VbQB2p80ivEJJCcIdE4AVR0CS+6AdJqfl0ZcJADM8GFIDMGREWADMJFYALpMAvAlQUtXSGarIBtB3qXpuqXYTIWVt3aPOazV70AO6AopbN5QBiwANYxAlBJPVwDWAjqrsoVwKasCNgDkQaieS1TEoYAFUZzosogcz/OKrgo3eUz6mWIzS/BxG3d7aAKQFo7qAEekAXgejfYTUmQAESjuTBeiIW5evlcGMgCsnPzwPbYBgw8CiBfoceelY2DGghdTqFHmgAGmKX1icCDvWBG3MuWlFywE/YoiUGIKtvYdeYXASlw1E1cKBDhKsRBTUWMl9zJQKw90O39e570Rh/weNwpa/uqY5RAHhxpRA4Cfq9GPbrWwHqd/gBMbMeTEX37M5TcBbEkQedjwo6nuPEv2z8X/78QgYPDSzKcQGRFaDlnf3aE3ftn5bmHO7VmGhxbRGu0hMRM33PejTiJn7/ySH4TGwEndgfe2GlhHBadB7BKAioXdYWwAJ+YtvSqoBP+4c94kYZ5xkEKNSOpJOA8pn+/fxg9/b5EUA27lE4JKJ5aBvT7qfI1mhfoLa7wVwyYe5rX8c5ip9bDTHYMS7wSrNtjs7lCz2Evtb322zyvU/h2Irsf47r/0V3TA2ENjm537/Mueokluw4DqPhKJIDx9b+mjq4BNOwfkAOzyD1RTSUbA+3n0NoT1aJl4OcA9QXLDYih8FncAFSyB6AhWck5GqKjol/xsj3r1WFnJFsti2USsS9qbhXneuOqF8ysM8OQrbV2E84ZaKS38+D5KUF6JFtGrIG/mwwEduqOvHvILjEt+xAwEcHRs6nDqjgZ4xw1K2wSaIN5HcwssoFC/onmapUvuZkKlWBEyBAiEgG42CgD6qmHTA9Dz/0IF8SMgYUg1UxfYQcUq9JWojMeCvZjsqT2B1yzVEl3FwC4YCMiHNbThMMdDgUzt1HoauMX2csl07oanBl765hYjSWdChd+SHT96K4ujrm+p6S1z4vzY9xT2yzr3/0mFuiKxAfcT30WQoH6uCZTda5K4FOELb/kQLwdn7LVEMacxGP2qE7bb+uPYWCthtqQGrj9tNjXmjAZwWvPjnsao84uth7Wc/QDrnJIgEaAG6Jhrt6c+t2AL2q7cYngE2D2E/+A9G/pUtWJk+mbM2akSFF6t8XO6KBtxzBPiNotENGOjhUEBeoGVLwvryKWNdZXt0xQ6H9+eiU0ZihxU2hsN0+cMt7RNYmSFf5GX9XTpjSM7yLlOzZxF7hY0UwPeEB/wtGMQAAZqZ3eFwMdN1/p9keEFrYZ8ANAgKDBigN8AAe0WwWMVhXaBXEMgDgBTY8CD4DFHnUuOSVM8m+Ep/JngRAs4LM/bB9C4OpIQjaGoIIBqs2AMiY7bLo68xCcSsAkJgp1P4LdQpCCYrAPMAACMyn3/ZVkZWrMA1uIbQTBpAWSbCZw8zAB3SV6XnUBCHR+U5/IAS59p246WKDgA64AAJtUL24yA0AZFNfFnAETpVX459QAjfbwrL7nKMbI0rP/JN3QSw/a6OoEnaY4t19PX+igozkT0yuHyPj7legZfH+PH+1A088C/nSKTxw8uPMReA2Hp4LWgqdUHUTutDmLwu+6VAOpsLWij4NbPiFJI4u7QY+/bLXiNKhzohCpZLMZrSzp/IH3hpuDKBYiSZSPHF/jttBxmbxflbd4T5S1dpx9QNHI7Cf37PU9rSKclxabeeqZ3Ikuz+asUNYDskpsYQF7snKO70V8vw21HYQF+KyVeQM78zAYr1KojyW05U8kfxhDDhN19uQc0u9zM2RxzvsgOkIM38+OUtlNzCfEDEt25tcgL51WL4mUT3bvN2lPnPOz8INhOeg7vguPny/VzjoT75hp4bZ4EyHkvHVhcnD/v4k/PKnEIQWcBPQ2v9yaX3R56MRiYr/KjZ1Jxf1cRvysszt9CAkpUUSXdAMCyUemoHem2YTmXhzknXFAgoKgsYsxMw9znWOH/qMkL1i2T5VYu8lTDHXVzMtvU5a1kxsCSC1nYJFC7/mBpeYWuolxR41gmZwSHv86avR2s0jvZxYhqJ2tzPs7V8e90mnYGsMe3/HxdyictuyF1m2xp9JS0tAM3mSFY/Q7HaCv8R8S67pFArahoGaZB8++5bmLAeyGBQaWsYB6dfewngXplrMHCxCMU9KzE/IvfeRYIscN2tPYynrjKXYceiTgiDrQem/3SRoWxA50ZxxqWzmcwQXYrh0D2l4ES/2fnFn+qYlcXG/uBhcrMqPnRIdZD1nH07nH3drytbjvkde+Zt1jP8APk8su1mmPNkr+qvuWVR/xKoCqDrf2RysXo67q7UwQgfO2u47T2dEowYfPoP+/aSlwWsfgcdusuabDmO7Fxt8rj1+NZOi7uxhkDIu1iLQhebzpZsbOfdQ5r09N5jHnGsJ1BviE1ax+2GUx/fNKvf0lAqLDS+y2HYl2KmNSxeUG5wSKI13kjv0eYKPwvPNe0wKAQ3XhyesmN2I8zG8ydHYesqlYrgy+sdV94v16XZfp7f2Ey8Irpigb4BSxMf2l/pCNmPsWXmVQ4EqGk04SaaCiZhwUqpNR4NijT+WGyX4Zhrm9G/Z2811Q9fLBT3IKcAtkW7hBHf8o0DBh/jfwGwut1aXPjFAFyjTYyr3nL87Su1b7lYj9nyC8IOOVUCpgTzVNj3Cn2jWXNH6QF8D9ayU0MLvocXno7DVBY7jNlE9hERXOk3REb7RKluE/nbqlGPtVEnpRPAEl3aq9367zYCwlwGhq7FYKvU+tjvv+Cdbs7UCvr8A3kSmTonQ9gZfDSWM23UwiiI271O6ZrlYS2HWwkg6DcTcwa9Zyv5Lv9qRDbVmBfNm0MbHfzmejDuvZVVVMoMUmzzX59tFBRXvJTBqd+872or2byYikpmZ08Gko5StkZSoSiEFDNGQA9umJ1nxOE+ks0bpB1qo7gtlnS8FEKyrSMnec45dYeFZAtDP7EiMe20dNm/YJ9EJjdHD5P9HMO1pK2nLZCdSreUhj0VAK3OJYZ4QrffkZnUj0I1Shzr+gP3H61u7IuruIKZ6hfg5AetitVRas9f7DVSX2T5xpSV1NNE594fEExdW82+ukLWM6J0sA6vm9TcZBNdi4SLWtz+FFNGELMBBtI7GDWxilZkMRnZ97et7QEaxy/zJjr4TqgNWH0tQsxSFUvoVMRKQ1aBFIroO2y9k7mx8rNX21nasoRH/SOEYANL+cCms9IKsCIZgeLtRIDTNv0MSc1VonqTPAcYJevW8Yw03wQ6mayt3PfQC5BQuVCsxsVBLOmR+A62vFC7T3Tv3Efi09G6IqbsjwdPmGZne+HR/s4eQB/tXRE317jlYxCUPd0En6UJnsedNrhpILR5sn17vj1hyRnq7XUro4iZYWb+qpKrlzbSkQDu716W/5wIESnGL0kjUNBICKBa5JbDpKT281CQ00TOsk9Zd9feFyGrwOeC3LS0w47Sdj+0IFZpUNX0/38PHuBVF21YTKyyEvS3FqXYwqpSfcPIHiFQNYU5ihC/clYhTWW1hXXQE5AlXaeX470DD+XqM7QMNVFJt5smvkXVM9C0vw0L3vYbL00nsPSKOAj3YIo7TzABb7DPaNAh7xFfeY7OEApFsJNmp8MAQbVrY50tVY80vGsLR9iA9+1FRtWNEUtqU8URcm9BVI/zqZT8E/In4HkhrlkKPHcEJ+eAWcLoRkZprbxLQiIpvK10UkAeq0c419hgPKOrrIfn1uWCO1BnoOyKuCI5grdGCem/4UcBtsec2XWVqgbv8uNf0MAs8gEyhzNaVRUYFS/ygwumD9fbeyRTiztRzWXDVDSrD/TRfOewghRVngC5Uer9xg2SMbZGlc9Aa5r4eOa1mDBFGauodeTJIwwPgNEc0q8q6k4NIwM1yNaaR5pysh/29KJ9lJTWWgkwHSohafFa+ABV+tfIc2YgA5bEwde8mpeub4i34ms+Uu//nUz8CXqwPI7yvR/wAnQVaIN0dk0qk52oRyoA1aOjImWjDjD6BbV9Cih3dzoqCYgMcoFp17pYbiALPSLeQgC0HIHyhrb3qaSSINAFx0MCVyRRXkOG83N5SkpMbgI0pRoq9ZK6U1SpAqCGHy0OjJpITTbTrDl/OrEsNQMBuu3JZqdi0PFS0bDRqRkOLOKuZOzYwZyc626vdRzz0i+vr7AQQS1o50a0wHBxNaV8sIFQc9Rd20B0pxnyHcxLRzd6RpF/yIc/IKLJEpzf3ctnj0SzLzyaeZwv8x+9s6dDxwQ3gp+TQKkhecteMVyW8JRCJuwlwMDviIqkD5O2jp+O/Faqb/u/0zgvWIMAG4ab/MGnkoRvVeb/8dovrFl3kxood97GWzLtsv4KAo1MpX4pfJsFWh1qUau8+fZPD3Cc8Jjksrttv7UpB13ysBLaYOp6ZsWFDDrMaQEzhvUg7+0GOebO2PfjK+Wf2HL+CF8UHJAAlLTgSA+B4EeSyDJ/redT7dsQAVbxI/x1XW+/a/gEAh7xM2d1H4Zi+RbYBjwidtHjXoNL81dPdm0/0mGI3D6M/ZZz2XdxiadMamfjAD3gLv2fQ6MgHZaCF3zV5aPBiwjGCzPP04EFU6IJ6vo/rDtyhyi2S8OBOq51T0OMhWQsXkBzGXzoMinSUBx1kQIBUeRV1oy5Xo/jNdmbqKhaNTmqBP9lYn/wCkvQTFLfzmt3kY056gQ7fIaF2PQJOUzlel55wqHRSRR7OF/KsXNnuFTjNMGm+Tro4LThpnBZJXt6deNDGKOQQxIYz8QdGLSgniaF8EC+JAdh3MvqBT3MsksbQu0AABBRI/tnpeQP5fIhv8TA/ORtdTjghXt0LHMDSIyuaDhILWnNXAmPXQE9b8z4qGQH4AA+eITxbwNN/9K0ayW9N5J2TUrBnp4glIJKUGZ+6UFmwkEuoGX8CBwDQ/hVG6lQFEH2DALnHZNjwETrRu72BVKlbyhmhyYsW4sxIuCSq+4bav1EYwgN5g3QJzwTE3LVQd4NPMiaLUEaslAu/6GFXXHUt8zfHA95nWESQNJKFHmimHTfyEKe7aUL1+oL/SqqKbgmpkNUaYwnxpxzAxurO90QyNzNqhO4xzzHXUEbhP2EVD1tiU6WFpPOaQTaDoQ1L8F3ap/DYqsfyve7zBLB8AHtfGk/KTJKFPOeZT/ajERDPrDRo73q+bKzPcM7m1QTmU5FBzA9qidR/nHtF+tWULXKXTKb7SHTHTGTxBvwKOX0L+zCnPicsrVABh/zpRSi9ige9H8ukQkjQxtsxQOY4Lje6ZUdK07xTx9V2Zb1oxI6cKzBGP/BHyjgvM7pvCx1ivL0l6NThqAFlyc+Sry3wh6UYCFEOw2tZx3Wyd5EI38VDaG6EnaPEoreIllm/JdS3NIoJb7cdKeBdB5Dh7U5AupQcEpPv258TE89AKtttK5wI1zVChxhQPlzebEI+aqOyvxgog/qTyH0/7zz1yMkc5/pa5uLF2iyGpQHkAMQxpSFPI0ErAMMjneKk8X4P/fTtbx+ZyV6Yr5dKnms9Bv9ALlUTPXUFj6snTF9+G4cLgqose+4vXZUHxrsSjclgCjUAtHjLtgjR7/O7nEzCe/o7YO5le9ow8UZUB3BrVEUBgFIz02AlGIeKum9KHWAETACdL00ZjTYI7FWKDwucl5EKZbgENAMp7wfSTTQDlQLZoj1E4AV5/Y28r4RfDJFTy9kvvdTEBUNAFiT1P9RPYFdSXquFcQoDfBAlYkIUKV8nm4R2O3c+issUO5xFm10PcQQO4tkTUszQBUXgDQGBTgFoEa2dGNLzn1Np+YLpCHkXtwT/A7sEDkcEoqz0CcusTcNEABqC7dkhTMfyAVqWOCvOGceHjxyYneSuCkkbESH/wFCAQlhlAF4lAEKXcFh7yTtocg3NTn79wAI+cxL+IAHYASRN/UhQBHLft1kk2oiSWTmgpof+a43TWUxnQimddrwi6g369UeBMmqn0M+xgGGu4PrDfxpE2YmgBSFWIhCxc9WDinD3+gp++Yf4UIx8AgJFv25IhXH5rfbSBSr58jaB3N0H3r1mUYtoZYwER0AFzZ7rcEBaWgISoou5qbvRQJoDsUQGFzUg9YneixL+Pg896KR+U99CBVMb5C5RPAA13AZLrRzr8gDXM5UxHKJqk/oAAExF/7kOcgWwZ3W7R/HwFrs+QM8x9wl7zYzty4pHEAufdc4rJyRX3oF2mtp7wo3R4wZoMRi6oL8F78mKGDSb48JGDEwXbTcQAL9WN8l9X05zGjUr1o1kGD4EG79IOmHDdcgzn/eASAgBfh334oSvqMwqAAyTnf/PzSfvrACGtRsfGlYkEJCeRPjELJP+yFSI6BGf9BhgbgoRaEKzG0e3PjqhSqMTUmgaxyFwmy32QHUDbLChs2l16CkDKot6R2sABSWBG7IiRv9GFhgBY9DbAD4DHAg4S02Jl0waWYIXEAA02JoB4lB1QNNgPPge4sUGFbEBIJR3TaBGqxvMRh79G40NOAwAp4wjsB2aI4AG5ABvCfbQbQTGcg5/q4CMIPXYQJ0vHGOKD16dT5UBMA8SgcQ3839e1n05dhWAeag+RSgCKQ43orTaJnIPEBi5BanLiARGJCyeBvnDMBd7kjWPP4oALo8BC3miI6js9PUuqkAcpiggEA4SJWKzCZSMbwiCFEN5D1o1uTwgoCSaW0YN8jAcTQmEEW6JL9pwZpj0ot2E8uobvDmCNbDKvCqJevAetnzPgdhbDkMQkbcqJbZyMKnwD5bNNGQbl7chYeZK2Omprm8tvuFF6sp1ScHYkw6+JzLnVsRikumqDqr1SRinNT53YyFmIkEzJEl0s10RoA2bKF1PX/XLl61+MR5kkjyV5S/SqHU11za063HWe1IKRMskPPCTo2OZT/qR9x6VKzRv1UcZOtRhiCoLgcV5wZgd/qZtgFCZgFp2oEfDaCgaAo9LvU+6MhBl4PBdxBgPvx34Q0hwF9dIo4UtNow6wkHk247a7M6/ahnJKU7Fo3AlO9pRw0ODJKSrchQELtC2cfB6i+F5TCNezZGyLzyzO22kcIoB1TT+W85KugxIZ00F7/AsBLPTn+AlB1DOQvu9CJCwxgAiXpCSNE3AjrcELxztsj//F+BdDUk8xgEdeQIXhgDoUoeEXyuMF0F1Bz2cq2N0lbphxZS1GHl4mQpPgdoT9TyqpdYucKTchsFFH47/VfK4CHZotbRn2VtDjob+1PFPl9qj7Q6h4bCR36xWCF2XiQ0HhGZqqh9rsucH3kwcXikbB4EuPaRgWIRdIvLRUJ4ELBhTCMdVcyvKihLrKhktYMKZh5oM9i0tpCA5YjTidtsk5USUrnT7q3wBe8uyXGAsGSs7H5IgAb/WeI7pvpMcbxoiIwcJ/ZdG+M9scnHmQET8BiuwKSZJcreH1cj/90d8TNgbkC0wVEna32SyZQikTGMUq3nE4RiPe3gkMYioOPlb6JwAgVHBgTygPMAVg1MMARgGECKW8CW+LfAAAHafE/Ix1jjsAyXRSEHTXyQuEHRpEBHvZ5yCWPAmndvthcIFQiWpwKXsSsgBsnHRrFmGCxiM8/Mr7TvE3Hzl5OaDFrdC9mv5n0GnZKcmGrASRe8AG8rTnG2AAA4D7RwgIoPeEvGUSCKawrC4weYYAigawNkEiZS47gCFBWcuQdX6S60ioQLtKVpznzAu4UjgqA3ttZ8CQtSYUaBFRLCMUyAMTdOmBZ1APmD/cpsDuoBZ2Q0SYCGjFYdcCkHZQmDE8dzW858dgE8FLvKY9vhdVyxcvicIPakpH8tUUKmNnhmkG0t9YtE23Nq0rSFwwqI1H9PmdEuDImqvJq+C9kPuwXkIFzXTO/8QOBl91r6r6DoioacYrNEqeCn95PrqjWsT6bgF4oACH3c8xCAceqISx+XOV0cjvTLNi7hVfzumOsNe4Uf3dyK+li4zIJB71s4yp1cZVrwLiUOVln0nnzoAvsSW51X93ahEHnr30SW7Yek3xknyE9o7ZRAmtD18uh27wHo1tpKoVzZYVpvBUOVD/zRh41rMTURGqVzsh382js396am/JPMNoMzglGI1oQsdeQaf5aKX72TYD/kyyc05HN9YXgWjuQ7jKdCWoSgQgIGJxWFu8UJHhK3lwvViDx3eAo8lEPHN6RevY91HI5eWMB95HWXaQ4PAiJjiUVIwLy73E27yY3/CcGE9cq92NjxZuMPP/8MkLhLBQeaGka8FJUDoBFfQkKT4HDfaWqksYAyuxO8SsnEd4qzxIJJk/INp2Rz9HvaAHA2vBCEIt0OrmtMY7zAR17cpuyR9bdqcdtPc6dw3cieer++Y33EgDxeqFFCRd2c0Xu6tpj4fJz1qaOcQClbEfgNSg/qup55al4I+EscsBz04W1yqi+DIo0t7JuEZxCPtXiZnTDCC7aaH8KvHyryMGFADB1BXwoJg91XnGjkAryg+Kdaf23BNS0qxcjojNRefV0BDKPSvUPXoiwWL6Sm9ddxPCbSEb6fAexyMwN/sPrf0kv7eTIm3/rx17Szr0Mq2/v71yLW1Izp30XOVaCAur0HCZxYw1HP6n3z4PrXndthivEjfKKcUSROmeOXXbPyD74UMJjB5uOcf+8wBb4hVC0OhQWtHQiKUCNtJWkiHC/az1oCtIgv8LL2geYdPyRchJj/acKNt6wewWdllJUVj+gD25thJ3b1bnZm7VXm6pnBYMEmCT047GMJPpDmUhYOFxQjUIDlHvm9As0KR0wFhAH2a7/TG7Ze76EnfNk/TL6XBHgV2w/9nrvAf19kBqHIMlmDMW8wNKC8bAE3NFUky+AFCrzHSLhe/QIjgSvPSEdkS+92BndHMxMXYP3fubQkdBPiPLVmQ6wYtvnIwEXLICc62GH0fOVhxsuIMcTtRwPVYubHpWem2+dstOoFvhTUPNcdKrUy9NMtcfXPte5UF2xT++IM3QYopf3BQEV6XamnvhL2wfqe6TahlR7IxcmYuMjHkmZfO2ja1MnDBetK1BBAHiM43OahE4tKSpE/Uw9Z+t17DiiyDrjGe2s4MS/lEI1lOtkbmk7duhTDnVyJ2tb9ELNG9QEiQ5OeHeFTi/3Pq8XZfZCKal9OwqCcAsm0R/a+4bFQwGQ3XL+GezKU3qMwzUjUP9SsBoaPI+lUZAmleqiHUqJf5PcYVgoUjsCMipZKAJV2HT69fh+9L/TGCpWSptZ3So5QYAWr+Kgidr9wiiZYWh0VZHi29b/kpuzevtZsPoAN1fGTTUPezxLzVp47eTH4BWgXZbHwP4Zts32GOIlDz3/0KbGT2mzQRby5C8ddxcjra4XpGRM9+xMxvvMAPYWjIwNT0numJLIRyRFYbVgiOb0hNRLTr20pAYKWkPq78WrQBmi3BnJKm7zM+HR1QK/7ZojDXOTEQ+Vgqai1Wz+ipObdan8u3c/0Lsc6AQCKIfHcWsLxM2EOGT/91GuCeoPa7xgvDeElDImOONtFUACD5Dg2Vo2I0hmPKRZXQG4Y7Af23VI7ZAhC8FTGPu+nuElI8dLvSkdvN7VzUEzZCDD7X0yiX7J/L6/QczS/wXp2Umms97xMF8OxAixT1SqphomTAmWXVQrfMX+P4nkm45ECqyy6rAMT9yW/pTLAucEWUgkPm0xnj8LfLuvYVwqe/fcJnfjfW87gHAJMmVHylAmJqGIeX2AMyFpA54sQXeeFAkgaYbC1FnS4OOjSmfHmyhitTrM6cdh3gshgaCD64AROFaBmluntYAFNigImM5HLoiXv4XkQNuPJPTd8cpwHkkuar5x9+4WzIy2XoYU2uBw3Y3kcKALqM2feJhoW9mZt8JDoBdcD2QRiV5vQOc0kwsYqejTJRDQQBt4kjrnB/byWc60tU7UM7iPIoG3pbj5hHnXXpqMN7YmdVDdO/G4NcKkX83GvVxovBbCe2u5f8iV6mhSIqt2Xs5jZpaNqNOA/v7ygBa4D4rEqxhLiUr9NS9EwWyz5YPwRdIkzoq0M4MZ39ipfK82psXKJOkackBEwEAi4mHqSbOiDEj8OUFt1zH7FVdLMISyHTPoWLMwnpqrxPhmzoRUNx5ZWsqLHjFjJZ2cLeprFyExr7wZFNm5BTDae60QGoXwoE0OhNAss5NI0TlR74+ejgBFbHOYUEAgPdjJR6vIMPiS9ITXJ5aPuc5Ti6iNTpadqmYUGLdq+kVwHR+hW6RI8pYR3+SAQ0C4tSqaCvxT47l4hIRedj/WzNTQkofIB0QXQy1nxMvwAqqxskB70CHQtgTe5QqB+nhYGa3SjXT24PEpFh61HaeziHBcRD4upBk8cHm5XNd+AL5hyjHpK38RkMRmtX8aScBevM+/Msm7TAjBiEXE8b218XeQ3WavbL+vDmF0j9P4aXSo7Kw8msP+CBn/jOyvNpEQbKfy7oXekogr5Tgjt5GazqSUz7zXVMduhw9yWLUlQ7Iu2kfaYv6nV4Rr+dRp4OzHVdSEPQQnicF9Pl9VU5o2VMfBDTT8TfFH3vC05Uo8oBctcgtTwWT8ZI5+qcJjAjZWP0G4UY3qu+nvGq5dW6pb2dTti/Sr73pov8Xu+JEPhMyzhTuPfRlNDBiNUZnA6g/J/TjhCYltS3y6Y25L9xgiwruSquP31RiWwzMtjpDZonX7cmD/5lIQuCWfl1rMTWNBMvUa1SwHHLpO2A5y2FUuNA3RABHnifmf3PBYz1YzMFPbYErnvUb2VwKBkCCvjoEpDtocxPDvZlME/PabDgGj5GmRYVUfMkF3i2hSM5Q3ogCyRIAbwtcBk+LkWXYsYwgi8iscpFiSx5R6EuEa+ZkOoYEaM1pSHrxz74eQ9Zxtm0mdSOZHajAV/yeSoGzJgNgmnD5KYfWNBuJnjIYfr/kE2k1EjTUIH9qRtsiK6C04nzyjxP1gXrQ6YcoFo9Mfu5n09dovf9pKLU6jh9fnLnOsAA9AVKkcAB06vo+dCKr5o08EtmnrLfD5rXaOS/wp8DfkMGn9rHUzsrQaWt1by75zHAQo/JWMjR2pTXP4sWV9NxKOsb4YUQJBQG/l1h6Nl4+/WW3jqhiq5069lJRgcMdAEn6mV6Ix65ABtvo5E6nrYvxDydYzN9Aarz8mj5EX05Zss/4eMNJ0FgAF1BxtAiHEN78b44NiGS9cSiz7TS5HQAk/kk3F0RiwCISeIukpIKTLj3AEYGGeHs9VBPa7LQBJ/i4hjNq/c8GVewgTK2MLY+7ubuWGdVaikrWWuDwmRZMltM70QnDA0cjpJhbDSrJVNDzo9B9JkI+JePmlUIcRtZddVr7suDXl5dLI+b1UFesQPCZMHRV0p0UGr4jSHxoV3qMhfpHy2y6BkjEeiNsoK34/KOcLDqVIKKHtp/DpTnZfph6vFCGXHA1LPJvxCoywCYE4APctnda4u1vXL7eGIVGAZVWwUARe+vtFOQnZYGKSMLcWqisTkxRiyTNU2OPahMnAKztRzip7zBai6ZGRqsG1zPcL1F4hWZ7ItRJpa+HwxJZ7eIuwvThInaU6Yp9K9kTwMUkikQqEkMZgD8Awor+7RHd49KcOBhV+hMgTaAlS+s1nTSYtJwzM498bhf4+9Aj3IDoKKje3jgEyBwrmZRd6ymk/LgUiGwqA2Uv2PIOmDGW4SfPJcUWULn1zXLVYKjqCA1fA4Ue+1RP/8MtC5tLCSLAPVylxeflQqO/E25SZ201Trup4/rc+uTuXUBUHAbuF9vN/DMFRYp+oWsXVs5yMd0uIsAbn3TWqyLG87Iu7KNQPycH8pvpefScLQBWjIJn23FlHYEpdw8lXb+kAGhiRXSX6CJc/QlgNevCuewaKA6b2WB4DfqKxgOOlvP2TliAS/WAZzKNPbBXrRo6dwIXhhYG0mvbGJqDZAIUSRYAb+HEAYqLvJvQCcUTqoj0/SzzBM3KeQHQo8I6XgC7ANoxFSrF1eE+orQg34AdgMsxXdGw27BpUx5Q02dbTBnDUniznwUJkb7OAsQuz0ytAA3sHqRS+b+tKcxr8lkVOUGvDMYZyqbVAb6uKwskADfCOD+oC26r0Z5AMR6LRN+LA93bVB6vQUAbRox7M+ZSGYGSRSRloiFf4NnGu2gXrbQpLcXReGL4Oy0JoY9onYcf6TZiqyoeqYCiCT3oiK68O5w+aO94hH2A/7JVUHRZ0jjAwJrTMhCRlqTIaBBdlzKERSSRGU5rkEAl4Az46UFlVMV2Ik31DSmmYwILsXl3O/DeXYGSJTiivh2NBUsjsAXzAAsIDzHDMmZI4Hwj/ABfgw6RydgBh29usb0UKpSh5IBUIOQCjsAAPwAIIhDJuu5VCDcNoEFEsAU96F/7YCW/fGmZ0Jz4AdzwgCCrlTuWXlvmDsmkKA5go94jK/gCXkNUm3DUsQAmYEE49gEKXFQMpuF9Om2moTLB2TWrBwsyCh39YzybElQa39UO4i5BmaQBZi/m4iCcDgRnLpyryTY86Dsv4PoJ/pbmpsbX5CLtq6IZPPynHe/8P8TXrMLphZWOTjAK+Z+YOhIgBERP8Bz5zt9AFcSgoM1cxYTAEKaOq4iC59f+fdRzFplzkuysh8jmVCizKLAtDAfcdbbjAh3UikF/JtAuvpIScAI2tMdVh9osAxVEAto98wHxVlnxS7ycB9IcC6GAhdgArjQhNu7ud1uMCqFktQDGaky/0ovR8rAI+eVod2cYQRnxumkCgmJEbOWdbqlpgUGjW8xu3j3c0BEz2p/PoGtFrACXCzE76DACxOAIAELXcCqQQBcAgUtoZ9+AEgYDMeBFbNQfEgUWQfAZnoZ16Avd4OKvCUWztIAFkB+SBCkhBhMshToRkCOAyPKT6HvYBH0A0Bv6O++eswGtvlnXgMChrBZq3AAGVZzDAOy74+YruPhfgC4DFQDcBugbABENZBdvHgr7oO4aKurbsu8P2CsF4AdB3aAAUrAB9A0oBKkPc9cDop/LPOSRAOIXJPFLUU6JKbiMAVW1R4y+Tnyx7IQ9K6bDpzrOpM+0ZDz3HYpC7Uamcfjc0i8PisRlCmUyKmaU3r7Zd8fEtsLO/HaAhJTsKBGiP963oIIAw7uASH0lNuJxrZwSIKDxy6kiTeb06R6ZpPFsNuA+Y7AO3HPETAmBC6g4DdrAlKddWTr7THB0ij4/vnDTZKAmygFZNHd2yKJxOb4WV29RoED1FuPJDqcLf5k7meEK10NzJAv33D4I6o3l7g5UAdbLAT38aZoXgOraLF/PIwRv6RO02o3+TwuDjuX+DyKiAMSN8IQk9wKfEqjE3iPik4qg/HzK40rAgNdsbwVS+83cNcGPw/S2ClRHO3jdDX4nq75GDEme12KPCALEBj/cafS7lTMo7W3RP4yCH2pdfgDt0eb1bCAxhCaVoNPV43xDCWB5OTjLjefDSj5MoxZe9bH7eMNApzdNXv3wPFv1weVdf7Si6W4TTTsfWI2vUORmgwIgyIlcA8y92vhbzkQUzU6gxTFTUbpxxHDNips3HYwzgnwkmz/0L7epxkywmSPK/uTKO94AJc4+Z5sJqSMoqFy1rYErpnPcCm3+VaViLQIWtwBRoNbSc4KjqY4oNPmBXoCdq/obLRmMb6c9unPW5s+E9w1DvZJ4KInIn/hdLF2CZiPnHaXPt+HLTEq2lHJs6MwMH9aaI3CP5/KwlgHnXmEbh6qtrwH0x1OWy3mJSbai5oNp+3xpVS2LaQXRY5sKHh7FQcj0sgQIAxQBMHhIHZFrMrT18gQcwWkI4oQi/4G2hdCHDFQbfGCGPhXx/W2aZwSRuELBb9RwOigh4GFa6rrMlDGhQZFAXo7WHbesheUvAKacEi6SfRr/lkJGgv+MCbqIYNYCNAckAN02EJT7Kcibl0vBDEkkrmkv6JSxbIZO2AiPRrAgAHhs+YFNhkAhcALBgIUgK3LaBI0SmB4QDhRgABnABXwqYsIm0MBW2XZ95npwrPwNRTOVDGPJiVZwRNwKqpu+YHQHW94KLakg7pdfgGhCzP+ZXpu10KDQP/hvBmOB1oFAU4romklwS8PX9gJiflK2NQgcLkmhXLdCCLf3vBiHzGUiar1xfu6q6W/SCRDVgGnWgfRzBHjmWwVyP4tRRLgBJB2MAGDAIcEySIHEkGLHUyV4nq405H26PMQkibRMHLI6oBEBi/Zczr5rBZYwYgECbkyl4tYmtld1py5FU7R1oQh7Re45s9GnqvPGsI/osXRxL1n+Unx74Ry7OSvdb7s/TcXAulGhCVsY5Vcwtf3GoRc5lxO8WSz7DqIVaxuNBYN5nksc/JKCOpqxBxl3ML6m5vJMOYr8itb92F9lcNr+hSUtuSW/LQ7R+Urz4aX8TPw1LfaAdrq72RxEslMbNrb3kLj/5oH0076GAfxeknBzqlH49jASDsHX2WGA0J1ES1H/kOicvTiiUk1y2vo9cVogP0KQW+SC1LDpcEEyJD2Kt0/HKlh8Pddt175Z5yu97aR+c0NAZU5o8RskFZKxE6VCTXpbccyQm3805ltvyU/LRJLTgZHX/NVZIxqgpRYrbshf3B4rhFO/SserJfalf8l7vSdQoWEze/wdLOOgkOSk5FtntcX1X2JfZ7n3wQutOMpuYtq3hXIS4CuILwGB60yaHvfLMR7HSc21kbupizGxHe9RUQV8qGcubCuxLzzTOL2zfVGG+LfTTtHHN1auRw/vkimG2f60RDawdttXEqhemir1Zv17C+tNhdd2ErOITqElgk9sfHcdd8Ys2mJARQCyMa0stalZF+w+3bVy58yY9RE6GrRL5QQ+xv9aPVCV0ChoZyysrLK8XLkCXi9Z/Wi0cZwE2XwuvTLyvclvPzBCvZKTKi2foDB6vAmPIVH0drkRVwj8thPOd+g+g1sBfkJD4ZIsVK/WkAmU7z32BkUJBZQHVh0tgBO3xwplbS6w/eD8N8eVLw9lYv/Fh/PKV0fvyQibKyDY6k3zprtTqJwDThT0W7cFhUYlO1uaRF8QGmm9qOMnzfpz5CKZL20vuDiCLOmIGvyH+u4+eZhcR6oIrSZXXD0lpeQ/Gx3H4tBPchQOwEzwsZLIYu5n0VvPougKMqTxleAseQ8yyz1OcE3Ad/zoe7goN6qTBusjAJr4ChnNYW8O5aLBEBK31R7j7bGdSw1yOdZ9kJL+xW/KiqhaB2RUmSsrKgKOYR8mYNNCRcViy8vvK6LJjBtnRS/Ucxj6O9rMvkejrsRlO7CbDFTel6Jt+4Sqegs02xsOpUGsOkhIbYGtUAuojev5AdvfPeO9FCOtoo+aW8CrMV3HAqqKO8PUeTzjsMYfXX52PQ09UFyatkPWcjEIdlDe5J0GelX3ra/jiLF5G/IrX38Jq+4DhvfrWJ8UCBeyZElrRKxkBVeUX5Qm2L47hJk2Wp7jNM00LXtlpI6WeXWJ8nosyISifJ8T39EtmKGLaMRsDCpLsJmobwQa4Sp3beaYZcq2FA4t4XFH5uKMPuey73bTalBtHif4igSenKSJhaTPq+6jSK8+cFAeDNXmrxBncw7ynROFiFneMon/snuY4SVkNKDNd6q87syixPZUah1WzucY0a3cIZqd20YTvxwDKhPPa6YOaSJ6ti5B719tpcq81H3GFrhYiHgRRCc8S6Z3a7ERtmnXgaDCuaVP9acX90iFgxNgbjIq3snmqcNkRaSN8sK07dHhmjkBQusb5iq9XaqjXrCCyv1OytlbgxwR+xRh+6KImgDUJVyD9h8b+I2sCf+iVdruTT3UyMuSTmbHxZGn0bMcZcAlGcs4dZAeZcKSAawLVhKEXNZaZ6hpn4hqabtbftkqQPeiyKLVJTBAlK+q+cqhH73JSSqU4Sr2r3tfzNYZ8EZfzB54MeLJ9yIIxw4TsHI1o35QopIl6HGZegNdmjvRsVXLBmgi/INv45P337s8QDJJHlCuxfj8VYnbZV8ciBRSIhzKlfNrsmIa4bmO01yqpl/SuGXO1LAuYDXCfwLCmjVSYL8/u1nj9ug4fxPpMVrkJALaQUpycErmth4UFL4SWq4oyy1OjNe5n2Xf/4sFxEJlwx2TmuEfoCX7f4LNxByU5xT19UjVI8c1Kl4miG3PLIDlNFNqJB8wDuPXFLIO3rGNgsYDfpDoqXo9o984L3YPKXvilZWRkoOYMEzfJF5+5z8C9lV11z4BQo7N4A2XJd/NSCYI8iDdMoBR/8MHnFkywdl4QMfPe1tPMansEWxncQ3trwxE+rhqu59ogYzcFLyZW7dK67aq4g1oE0Vo2J9gRz69vbE13UT9qUQA7dYNtt14OjUa8FixNevLX8r2YXYBAdoWH4Vw3CJqQ2de0KC/HKmseHrk7bIXe8NUxWTtB4VRcATT3nBJz3Wf4S7SH4Ou6oGt2lI8OvqJNW5r++mDAHw6RmK9XRu12qzyiItIOJs12aDRCcvmkyD6eaQ75uEjurQKTaRhcgpOSUiFglYbfMIOWqCy/xz46RDRG2RxrQJF7IzjEt9YO3f05htjZJa0WJX0IUc9DMzPsXgPVRm0y9fxkiwrRJaCpCh4ZH4+jO2RYQNvSReTXWFroxmDgixkHnL/Yd2tOgRTck3hKUFrBuCS3dcujMLuSzzR7/MbPpu4ky/UZF4fxaVl/BAphd5E5bXP2TSMTbVLsTi0JfvYJmoAt8kmvms98Y535CsASN+nCohVkbHw2D2T/0GeRJ0Fan0isAqr0VFASUegw4gKemyTcgEnDJCzh9qSC1oMpDCF/CI5qJPDEXUzUCOAN7Bsw+ssMlxWbplvnbp1gn002Mr8GYg15GTN9J5aRuT492dJM0j3RyJKpe57mD7CYOE73UcGZugk8mMl8NzP+sxzkqf1mggF7B6Ip7FWv5nuWSgAWXIBTF2IVfhDsfiHyMA/HoBo/hnwraW7BiDStNC5jFGCMnZZh7cloU9yQxtLLhHZixqvHdN2RP3gmIJ8Gsv4vGJtUGOqHUXFCuFh9LzHBJSmiQNIAWROBziRltXvhDPOwYZ3czcb/Aj0X/ffTV2anjBRpcEqSk5lY5abawfi/Y3FSjht7GrUVCtMubyICn78+Nrm1JHSNojPbdkNpQqz6VMpI9n2CNO0dDbrACTiMczQvBTxSVnf5KW0V32h0p6+hDvvvJqFpqPZcQLaKtE10ylatXAMLnphRxkGtimlYID5oVjiUSSVgPpdx7yJ/bmBfTRH/RkJcsDSxNs7dH26iwcyzItSp7ttr8+r6EjjyyJopdySdWNVEEC2Ph2bT4s85xoVpJi4UkBs271maMREIcIWdzlS68U/iR0ZtdZVM5p5NtiCKX1SugIxMAQIr0KUIJkAQAv3i/w1SI9X4Fl3VIiqEvDniAHJuNL93fkVmADm7HDmoDf0+HAXpXbygdrQAzdweQFOnLQNyQAMyFtWhIf465rbehQGf9T0B0QRwM0EMuwBzE3E0XqW0p55jzUIo7uA8g+FFpa8DbQAG2wv78j5OVO28G2adeTO61T3R3R3yp8FnZTFdutQrD9IWA4ABAZIcpBCiAuv/pEwDoE/noCKrMkG1eH0xgegj2J6Uzn1q3/5a1XPWx07nqqWsSzN9DdS01qMRgpzVQGeUBzlUHwmcxJK3Us6ovDTqxlqqT/EO7wolATjGRSwBmaAVuB7XMxO1QJWlTCcx24ObytSOYmPxnQo/fa1BLBsxO9FnxtOhJhKAYOKGH/D6SX+3Y0uyjnAG41A9qfN5E6dcXIUN4EvSXo8L6L+h3vVxbSWj3bHouWXBPLFYSkpbB/akasPmRWOOUcXhNVrdCZBegHstyCNWg9828PfAu0eTId4ItNNk3TEODgQApo58jnm4976CAmtHd0S2bt+SNQzF5TBR1jmi59TyCRIE2hdtqI9FEqdaRKJIDBiSkzUJ5HAmQYV8odQY6o2YmsH/ResyCicvEw6AVJ7cslWybQU2QNhLP9deAC0hK/BSEGAS7iZBA8ut7OQJfYD/Vd8TWGfSH25K0bKsIAu4Rn09p1cO17EeXd9SZwRE7mkXicSsJcyBvLKyv04mrdZUKho7+zNTXkj6rSy0xALtfuc7B9FSNvoWE6URa3mArKQYoSrbhHMrHQAWf2ugKW4OnBHP3YDygkwRsSO1oFeAUHEDiBD3Yy/Q+e6hW6bDkHEWmzq+HFsW7249M3j24Ag1KjvaO7WPC7uH0oX/8bnVGiMJrexuYNZ0xYVFzIkygXr8H2ILvBRVZRugMCmUp1lmIkYpcgR09A12wqz2Er+Mklv3RkQOgH7cScDhPTp6EtLRiHmKEFvWqyEBI+cM/Kh0h5RxiGPCECoCMhnmRBO/44dxC8SWdI8nZ3unrdY07XuzUxo0AS83uF0wDMd+gT8EAP8SkmBdDVx3N1IzE75pCMvdfx+pLwsTT9O5ZO5BsNm/VVATqEtyfj27qEvr0KVBnk2U6zqVhZJup2qfMNia4Uy6+qWa4oMR1jmVfw+exs64BhsPsMq8IU8SuRqIAIa0z+FYR/ZRkYPWeQIbY6BFgZg8Ozk3go++A2x4rnUIdGZCWtbCeBjtG2S76zpw+ZFEstF30oZnU4IHF4awh6uwFqRbdHthJXWkbxLAipALOs2P0wj4Td6gFKZfgUoYAgqjo9ALivq8jo8CVmaAsDTMAacSpxW2quN2cW1cO5kuj7AoWArUTZ3GXZwi5CzZ3tOSmOtN0rOSML8lUH8KgHaZE+VkQRUW9zDB0UInk0P43Kyagy1SccVJMEKE86aIdnlsTQq+zlpTeK9zukWUAMxYDrhbMx6DLe0PZlHbU0M4qSFgNZpyCbrOjgI7AEPaLLhABsP79R16eNq5AAWxa/lbiQCj/VE68VvMiYIwGTbmOUALe/ELgCLg1GshFSW9E4g6JTpwRKh6FC4AZtevCwfe+wgpcfNMCtgZ292ie1MpF0oot8HhCI9BJxHT6kN3lHFmtLdF2SJ9UHAiz3Kwcw0OwgaAHKGXpWPI4V4wYgZsNb+gvyIoh8FpHjFzX5/uifyl4LVo2VZU+uuq07YSHV8CpjTtPeqpDf4JcC5AavWwXIfiiwgPOvN7EqUZa+eh9BSSBCYETh2+5pW82UAbuggNS0DKYRt42Q0VGdETaA8GUhxbu0K9UACdkQnoLvDUHwtxKBDMPCeQdZT/DC7Ktim9HuCITiyxNOAz7IhivJTBjxmQMsW+DR6gb3qlx7ASZ6ma/g+8RpL54tZV9t3HgYLBxAFiJvkqAn9QUJSMIeymqoS0ZKA1VUtpBxTi4KZZCWMjhc23u1JejmeRJyMLzqN6gjcdgRaWnSfalk9QNwLStjFnlszWpXqDTRUCcqYix+IKSIpdFcrtQmQqEC0F0WiaMNs+KP38ld2yqKcKasiqICxMgQ80C8VTcpTFc0DEgBd+IU9UGFQGOtiKEtggEUh+uRHQI3letjEojpxYVJ9zriRYWZARVBAAHDYmQFsYW/ahfkKKCZKm09SJJP9JGiClI4AVhujTQR/r1d0whBiU+xRYmIV0Z0yQwWuTt+Ey2Ag1uqUArCfB18PSUjHDgUsr8AUy4CEgALkC9S8zMTkQqaV0QJdpGavDaVwd7UgCozyHAnPACnys3iGJZG0Cs1ZhKu30MBC/I8lMXkAXvDrU+13AJt90wFer0GQ+AxR0q8SRCzOG2JkNjM19ijoCCJAD4XRKBbun7Mmz/4yJNxIIy9B+7UgvR5aocc4ji8UmLJeROFQHWyvBWjggKmWmCAaNuGLWnnkkb/Hsa6FUA5SPTbbLuc+2OT2wepoa4tV0AaGvSfTiOGYCE2SMOLgBNCti+QpjAEBPUXr8l2wbZJbZJU0p56t3M2FeVRoQ73ZLm61nQn9ktvVSPCIUBdN+Bq+5Ep/+DJ/yI9x4pYZwEzqUGPQjWxuImAZ0APVQBVlU7sTrh5Mn+/C+EBFiJIMgkYqB3kSzWaS8C3m7vlmc0fAj7bHIRQ9QecLEIovIGbhMNVvkOJEwU3vkINGBZPy6V2n9txnJIo1wH/7cwqOGspZ1PoYWJLS6PrAjv3EOErxoIGlmkFCJDABAFus5E88wHTRpdIXn+vmmac3FkUDnpKPHGDO31yQoFFQ3CA/5FKh8MBCw5msjLILVYwrSOKCilUkKA9/WGJn2jnwH+FPV4txcR3caToXkslvT2RK+9BV0nKgo6LWrl3NZMLKmcU4AbsfrnSj2NWhAGEO9QEKYMCt22gmiU20EvABTgN9W4Y3TOyAwgtR6wHsWAKueEf7EgBtWL3zuzWTPdth6w/mEHksixc1dYUICLmd3VdwCd0hhNNGwF3CoGu3dOq67fLH/Mw+nCJ2vuwrDpJvZeOO+CqO9Wqa5JoT6bTIhK3QQkrmDqw2fq6Juwx9ggEMvcWA7dUBUoGyrkDkCFSH6KYZc1a1bgRBJGfhdu7dAdYnEfLiPUxGjJFgKhaZGDo7VKAH4HXV9ws6+zcUZ/dzC0oUttRvqFpYL9tQ6qiDhNJgsHBuWcc6CIiHUwh/7qOm2kwu5GqOAxzAMBHsBHWZRpC+kfnNeH/YYYgyrN9fUP8OLYNdDCBxS1YoOo1k7oMR0P1jSyNfAFJ+wAFpUJyggAgzUEN2kCXX1kaI1Fk4L14HyhQJ5EchYlADvfUDFTF2wwELhjycdNZ/MIAg9j8AQbDhVhC7QN1eodBNiAEygJQlKUbgEA4IQ8wdlypM1QmSjEgA62QMABP0CwJhekxlkyqnA2ceYA1TNDfQNAWAyDxVptFl0Pa2l5y5icI47I13ZO2rjvduyA5+JIldFTO1/mn/HAn03YK2y7RsOYAv1IKj6o3XeYgqd5jzUBHMfaJKAM4ZZnFxpVBPJxXl1bp3GI6h9blzMTzsYwa8ZWQPphWszBS11eC27WkyZh9j/CbCS851vbUcLcIwEsOwjQQYk2BDWh6iVLRTIgSu9u7T0SeJieX7lt3jWRVCn3I5D8rpMuX9orplV2kvRQOHho064iiws/IsLaW1u9cTFAcH1Ttj0sssaiHZ5DEarubT+9EiLd1FwcEiY5diqkxZOYA1ougyf0LicpLW4V6Bobjr4dNO+xEtpbOC2AFj4wmHXbakNvs5FUk4V3Uk1a7eQF1hQGHqixJX3msONZlWCmZCGj5YChwjgGeAHEtmAGkrCZa9c1QANMxixBAwuvab1sAPeWMUDry5Yye70mAZ8ggt3RZqFFgrp+Aeg176KQHK3BEIrzx2AAzE8AciDq7XI6Vh/wU9+AEk6JWH0iZxQHNmNB9zTsrGt4YLA9tIOu46PR4MOwxi35x7/OWcrxD8JYy19qHzsoRirmQx30NVfgpixdALRTVWLaoDF+9rTiySJwKi6lZa42Pm7R8yrY/KkYNw+LNUvi2o2JEqqCDC9iSEG0gOc2oKooywsDkPgDB2l9L87cOevGP0pn8at79NhA8yn6aYTPxryorNj23PZKN3yWjLQQImF9deY4Xzgys7w9kge49DfzrzkDAZV2vK6VaFBpN+V19mChhnKQDV701IWOkfEAGZo1c3pWMpnOjMPbu8hDa1LkRk4+CIklWa5KRdlcQAsF/1f7rjN6lFOTO7gkiig10ZUx3iaxNAs6yyW+f7aRqaPHeoiWJu8XeclxLuElPP8Wb3+cqhIyrDJltuqrNhCc1dYa3nXGXNW9cw4ir/rgiS31I8q58NIjgSr0ZpSPr3UKMf1fkIpULxRtxaVLZ8vq8M7S31/EVZKWiY4Bek2B+qvtb2EgdV260t5nPO31z0DQ1oWW+YASBUTwX/Bs/Td3h2C/X5pLaxW/+cc+iPSmsAVixu2xDDKjuSXAFivoRSri8MxRb7DRuiuQFTTi8VpLema1h29q1gRJbeV902xyVXFW8ZFyqTEa9PcoNyYweSlvgCBs7pon/zIZbbV5hF26sTNUo/71cotM+Yeo5tq3EVrQaUxDl9D3L8d0pqq5SbrcsxV/vhtepZlkrhww35Qh8HBRBUAUZvFtb6/sZlcV6cMCCb5f1HuGgfeYeIqifaAyotGdVC0y8M61Qoa+MMUHHKOnJtbWjcUlieqw31eGdZXEFhMhurGsLebG2XWdSHgklhP50RnWsG8cBO4ArkybMchfzuxt5ON3e2fX1szo5Oy1ubkWvKnoD591eHto2YEeoCFMJVU25EZCz8HtcNS6G35vJYxw9wOs8jrDrT2TW3+3eaPPSdSUfie9Bf0Nz8dx7VOWfDuVi7BlY/NG7VuJr8MWG/1Muw3ArNyPYnG6XT4pRgy+qok/ux97S8NskFy/o9oye+t967L1eFfau2YXniMvCjzwQOVDpWOLLHYQ7xAHfXAc+nhtcw68GCarobaIVCM/0pwXdV68YRoXtbHwp3ZwdKl5FN1/MrUOOBK+w52B3J/vOjAn5ti3lCHW3jJ0ko/2NXUCqPVMPSpYrEGs5L7XEOkvIpMKN8HDq6cPdJUBcBdW8ozUr4+PNkZaZgdlRjmtrdZ8LzH1Z2UO16+biwKe8PVZTfZlCbhvvZz19rX0xXNE+c8cfzpXn/kSzhglMHMi6IhaIBIIyJ/2rA7j3ecjDLXODZlEOLPkyEsxybYbaX0WLAbYWE4v0uP045Tjlw6sX9dayC1nt0d05tlHs2crv5xqrsY1+wk67Rn0LljzTH9DV1GEjE0KMEHyqimOmoPczDIMRxM9CBCnZhi+qL/aVcmLz8JsrJ6jNb6r/Fxav+PN8HoZyPCShmObSgR/BWcUvRPeNTaf/r2y4v3tpisSNIuUKJaDv7+mWCmE27/5wTHIUO5OxZHjpg5vb2aFmNZU+9W1aLhYFPFv6X08Ar0itA89QHMsZgONauIvt+aqLypg0mFX/1z2MvK+M7cerCXFb0ayxVIm5sSt7i0kQrQOJM5B4F121WWNqBU6M11dOcT3/A1nNd7ujZfNpGv02yPP5nDrCMWbcTeD7c8et6H4VB50hsVnBa7MUnQ1iBFe4IVG9A6GptifKoJq1hgf3pFbPclS64tSBLfIIWk11NVw+UFOPfupXsBhl9HxdZyTmO0e3b2UL0VgqHD4SK9JtqaWJmxvmOzfCogXiZT6SWBwY8eVb/7+zi/FIdfmj9I/QWjdy8hAwWtI6ppll/avxVga48YpZNg1ncIIunXZO4XE6sb7sH6yfas72HL0MzfDGoRITwtYCsKm/RlwhrHAOt7IdbUvPWqT929ZQpJOD7quMUaaBeA3+i4hN/JXa1HDRTllqtHS9iz3sPt5VrwAsTlaIdsGNmceDmd1y/TAOWEJs50oasVd8SQg1NqK+gsEYQgPFs4E4k6ENHN8fdhk3nnoTg5gKiX48KYa26lIbbzUzXHrppzQkyGe5gT0fItHNEfNsXueJyg1y3Bur/NiGG/YAv8Oczjm7NHT+7BtdkQhHyyPnjL9caKfaah/zUZ5tAZ7uqwK3ZaDfF9wPaCULpcQSGE9eDML96IiNbyfQaRtXNfW6JCW0vko2z9slMRtnGc0qUNFauXFnTErwqE3fvFExVIPPuOihkZzn+KL8toJQ2qOrYucUdz41miLCfDGH6yRT1OZDMKpCMnsvxhrvRNrIGvV/MgaPK+Ni8pRp9frG3cp48b0pOe+dwFttPmNeedvjgaAwGezy8vXGYEV1bquYKxbuvdg/zz3zXvHxph9j2I/FB+B/vKqvvpb1WGz/WoGJswfW2LUIkWRi5sIxolPbNRJeAUEfD4pwzJOQE8NLWFuGi6nJPtygHlOoHpul7GynDsasYGsuuA1+aF4CMb7wJby4HgX0lMXblaQtjKCOXSncoPuph7hwgisJu+I2BXvpGXeyOLmZQ8mC17SwcNMtZSZktUwICvxrpgjdTFsEpjlQaKyTmQQaHotTljdQZT0nOxlIjEkkFyHEIvOtDe8TFtsdoLxRlhFoaKqA2sODSRI0+7r5jN0tqs0Rq2IJSMUkZDPXS4vPSZRD92YwyhQdB2kustekECY8ijVl2yioyLAqOQ5gF+IAKuBTXC43xNj7uffJy7QbmfLUmAlc8ajzLzdczQqK3GJqVgFiumHgFp8nfDYSAbbHkzIjiebfH2g1TEUn3HzZYN0YvkTepM5mGxEyvK+kSV3ti6kpUob6ISoIM+g3ZecVmIikhvK6Fiq2UPphCf2NW4y9qD3ouK7lzB/i3J4CU7TRWoRJDoqTTVleRYVZ4hmYzcKfzx/eXdxNE8DVw5HonkxuvLWgmj3VDXtmudNVlnm1R1DMD8G+WbhVdhP3BRYYDbuv8lC+w+oetdPNQMSF61UL+nMhRsV394qLGPh1ui95/5NLLfrPGu/yW3+qG7J8XCEBUbRMOckSc9/HxCawkmHZm/EjX3W9qnffO7H2b1TEjqy4v4APanJagV8Ut2Oaq1GTxvvR0DOI1zaSJQCE3VZxeCJ5md9K+1wdgNze/X9EVHyMS7/3uRjheh5rGOszrkZAXLtxjZJFd5GEkZeyjh3nbZbo/N6zJjL34FsEx8F3fqDcJ+JPGtOhK0LFw1Bj9mn68rK4a4w1YSwTVHyozCTrPnTAVEg70Kv5u8LBwrAjgVx0ci2KxYXCoATwW1x8M172N+UWO5CAUUCy+DpA/nJBl8jYYJr3JJQ88JSlX5TgAWhvByfao4CV0lzKdv9X7y20jxeCNj2Qvw2iEENkGq/Zg/VrvnY09ksqlaTf9Y6/bxoRPNZt5YsulkqumMolfzn7E5v+Ime3FylvB6kKy0uVoRwuXrKmrM0dlVAXJxGmAYizRsFF/8gZj68qFBAFRgTsw9VL6jotdzvYVfTFTLakrALeRSoCGLir3tXPLC7zrpEZqpUmggFs2Xt+jmZRr5O0oBbkrrLB+9g0uXOp3raJpsZohU4nbXN6bzswFjZmsAWPQOCyEdwRzA6i+/wYA810rxacmpNATEss49Yl8Dyp1DDHgDRUAcGuJLOHhqY+VNic5lIKyMc0BTQHOZqxkI/mJ0CZrq0AdpnsBnsDQ4qgbtma/e+AAVLFhsbxMUPAyGTlLJpuMzoeepmpwBqSbfEmUN+DZS7Fvewj1ScNDHBYSZDSQJt0OXQKRNjvbFRe9phrTXMPF0xX1o1gDiswbs7wV1ieuDl1BFMI7IKSObEANz+bLs9U/HzY/FjsrR4EyMVLdkQQmbySW9iFoJMGAkgoCeVn2MGf8fwbRCBGIwEQaQCAH58Vaymu2/73mRHJk+WOX72zO6b/R8wLGMkttzthAgzHmngZWzAKJU7hFKIleT9iLsJOFErqhsEQBZHzEea54mhz3OkxUYDeAhncdMtAf1YOgUi4p37vBYVlBGAJn9oTosXDCzhDn6mFpbAC+e9QEcTfr8N8L5fz6edWoTkVvmbi+sYj07BbcsQoRJFkSCaWy0WbDeDCrb10m3O8cs6+n74tLJAHzNXayZy5azVRyCG/cQBioACPmhp9232ozvtoPWGBcFVnlHsiwLINwvdYpdRYA8XnAPNrECJsc4xMbGh1g51AHwGKAU1NGkV1IF2I0RTuA3HR/29e8MgHsxgAQOrQjq45G4isClDThT+wbKFdURL2ndlGIJWL8qEUBhqrmvt2WbmTiOoy63bs4EcPPC4xWzwlnjtPgkRZwq+YWzjGLgAseJIPG7ifkvsHzo5MhP6ktiu19n2EfHp2j8MV2Q/53eei0E/Xo+dbwBSyM+c2xZ5hKcZA3jFxcdCopGnDqn4cOzRt+GzvsxFyqQFARTdHgA+COiW1DoRumIL13NkkeNKhobvdp+UyN89LJgKZqhsIi9jzQBbE3xZrxpzQYtXpHbdOov2LduKy6J0tw2t963KFI3Z6kih9y0yTapBUQExIH1cCgNTd1S3TenL7vr6aeNGqtE3uEoTmgzkd2X2b1SAur7IAkqJ6oowOM0I4ytOsxzaRmrOGv9dLZWZ6YtRhVg5a2ZklF/Lw6URpasYUP5A6zpnC/8kHt5ABrDTdn4QSwCIoRGCb1NOHZlJvAllF0hs1KDprS6mxsDVP4PU518jDRSoTtuEOFmWY+Wq003as7BgNw8WyjKofJ34mMXGKAph+tjT5J4cH0hppU4y5OHuCzs0RLWFkpC4aDxUfa04AwBIqndxFv/vtV8OzTOieP/WXsAKn9oKoGD+rH++djeQFjvP2aSoXsh+z9GoEmar6NIEFMxe1vyAR5qA6ClAEvag2CLCLmTKAq/p+QBhvXSwn0rog550gCHl9KD5DjIAiAxZwKgGeYH7g14aG4aP/wflPbBSpQXD1Nv5dQj0iWYhZZRA91CUH4gqYxyPckYg3dA1A7paMixjbhkkQnSsNJm3VHQVYkHAjimyVMYQHl1YNrGJZa0elYoYM+Nke8AgCtW8j9qdBpwJqLawUHikrTIhgn7olE72QDNgNSeDkw3lSU+ERAC8CuaUlJxx7dhWy4j9+dAsG+kVy1WP0LgH7RBnuu+nM4ZZScklfNrL6m39NBw8EP1wuoTnqZI7qPqbk1haBGnoAbP7nEumXRbTStEWdcxo/ClHUAuDrUBThkG3AAaIk49JQ9Vsd1LJPj3gEWOPL8ooZT3gofzyV1W0LxU3JYwcIo30FgBDB94GWl5oDQZ7hJdiYqEJu8AYcgpZewrS4iqosTUFj5DQY2s/yOI9sAsW2JZKiwEISfqmAAEMfkAPE6hOiUwS3nBu/snthswBcQBybjRM1KGp5B4ynINd8SHSHYBNQaya+QYx9DFI8jyUAnvnUzGttOulh/DJWc1YpQsPpjkoAPlTQB2fFGgKRytO1KqcBGZ9yhPB6ZSnVjBFNuLSID3XTMeWyvqaQoAAqjPCX8qrLYusAGB1qWXgpwEY7PitUowhcUEjWqFSZjgB7KSlRLsiR2gBotM2UDT0asgssVcQcvAXEbrFJq5pslhViBVpqhEUOwoRgJxGwr6awrmjJ27wZTDgc7PwCZ2nQPV11phLA5INwd2Y769d0S6hgI0+U3ou7wldEDXFIBbOmE5xZI5s0FDAstCEqAoSaRjkew33gBg2nY4Sg+D+paMg8gD8tndlBfUzPolBCn1t3TUbFaEfcEOLji342gA/tqE0C4eTmAfuPS+QFGxnADWJIHvUGf7WBbsc/fRhJhd9RKqHXlOsAy3jEfhqI3ROEU2uoAWcKLtxAIzHup1gHaStqX1cHqEjc/hMhwCaSJi2FgZ1PwYBXvb27oVQzHrldgkG8bMwhnmLdgMTQhUEOuiYubHtUdMV3CkQMuz1f94lb1pxjh/SKpgMU6/psJJeMNTjBSXC/lVg7e9VKXWaX3+DVZrLzzjoS3gPEHS2+FYITWu8Ir81m0AI0NKYlD3ZFEwEP6xWVeijUYF+IR8SIFTPBAHNLhwL+sLON08UnKaPLfHSwEIb6JNu2FcW5qTiDbKjop0OT2yCAMcyLmASedlIlvZLEAY6IJD/BzXokJGihT1HiAWAm2CHZCN71DVrB74KhIXUG+yFjgSFrgkQ7UvGz9YMnhlRSoKwlEMLYLf+cZ1yBHWUHgTR0G0xBfamM/uDJL0ELl1yiDx5RwQr9yxEi3ofj2ROjrOXgP57dBCHuTQWGTjddSqEt6VWgRRYfG5H6CZoN80471+7uTvzDmwoshX/o9Mhcy3fpVQ7TPvkulOe0ZQggSjB1cA6raIkm65NHixBEcVocAO/77lDFkULRWtCcxMWBcwgafaRRf4grUAMis7WGx0CoSBPfFN6zR7TpaUODpsMumhQjsGMR16SAMcCAjh2vBrqXS0StyTrRTVjCEOEk+7Q+wn/sxoMkvdlCtFbAfwBic79rrftgsUaCaIOpxmH0K3AszrcV8Eluf5Cqy1FwMx4QlqgChkeyIpm3MCzmotQKl/ZDG8z656C1atByKuDonyKNEj+wj2q4CwJNxEtzt3OuOPV/X41iYGwbSakyxPSjiwB/nGoABvhGYDu8XooH+PIEikRF82jYJZ0zh+vEb7wUST3ke3EfguySg3pRiOAJr9vXy1oZFECSd0HapfQZ9tKE/N0rwAUpy3hrIHoGP6ag7REfforBYq+doWR46SSUP+kDqjUOLa7Y8e6A+HXNYRlJjomwNpZ4Z8PnXcaMfFTw1blw5AUMZnDy+q2kiEYDlcAFraAajgM2ztOYsKED2fSWwDJUhsQCt2T2qLYAtQttUWjn2+OJlobyXAB7xumwDVMwU4gzNlQNYAj9PoCs5+kAA75jdEMlmQ8QEFMAiLI6FdX8l2HoUP9vUoNbP1XiaCQlcAAx7AXUHCgEBmJLaUb6vjxj3JFAusFr+RkeUMawWVlhmM73Q4/DxXwD+BtWM4clAzbi8ebjbn5skavONKpAanH0hRks9505QWKOx7OHYEbhoj6CctygnC+5Iau0VyGovkBw3YlTYWPYqGmVhxaMgf3pUymb46tkvQXDLxeIQyoVOFbd5EXFkuH6jdzcaXdnxzJNCzAjaFsg7mj3kUgpH3Uw547uRPAofkmLDFlzAUqa6gdmc7Ux9rq3wai9gy+613ydB/YMBgcoXMLN1cNVXvTV8AmHBrRY4FMzshnA0+/VcYBhdRwkC6JqPY+0rBcsx4SqQdPGdXa59NvThWQXeeRk7jtha8pjOrXSf+47tF34/0F1Y9kp7OyG5T94hcr0GiOCUlnHpbelLTtQ6HEOPir1o0pk+FaiN2BBgAEulOXKT7/3cxTjDFG8zZcPtMzLr3C+DWaZsAOh/AUGr4f6h9Mrr1b2cavcP5Tp2tAFQwAnRgUysCEdBGABNfisHu3rDmBQCYHFsiziAMkxFPjU6igWFPzydkYWcIDtaWRKXtPiY32wbHS+YKbBAjbHBh+PyaovNjb870sTmBuvjSfXIT3ZlfXR3xHepJGhrQAAcBzj+LBMkCEqAF5xGQFxedzaK5xXHOcHoMsW2a9IXSQRWETAs6M4DlrkoC43pxFGA0yX9yl4l/vIPgzGH4QlmnCQAzuHTHxTfJbvWHwVrGiw8GUTuumUKVFiqweoV4bjTXk9A78zNHIP0KccvS3msmyS5Iav7OdynwdSe+wVyfSaCL7Kx8V5MJfAdxUYAZ/1AXJD8hVjQaiOzsvuZrcqkPXhq/yC3xHyQfjNckUQEytA879o+tUzoBOCSMklepX54svbl7Ik8t6gf8UeLjYNpapNhwrmOHIok+2VAJQN0yMnvGoMxOpJoVYMFZbcmxJa1otsQAhAxgtc3H68qJkEnKsNG+Ggcd2tCygZTjmeD6R9q7pP6hTrg/SwXmid1Jt+cxNUk9WKNSo0Q5lUhW6qgG1uSC5Xh9od2a8wSyd4y7V1rvzUErJRHEJmjP9lF34YjbTNY5eCBm8m0Zda68UCQek5f/d+t20DUz7+GgLinimy9sniKt2xLQRN2gImxZBhOpxaP6Ntv9d2hxc9RXlBfQXw20y5LT7sJUVnWUyroqtACZt8klAg9yJ1mlcviIov31Ox/WBcLNjIm36fwS6CYcRdEuKSz/3rQ/KCyIHmLOQrgKiNcGB1ebh6sBdF98dICyBFw8dIr39IjIOHCF4GELS5a58eiQ5ySItqRDpN/AtJ/Jg53DhaUJaiWF8vRXNolY9MQQ5tDF7BFj0s05tiCdPcePByCd7b9ReNujAUHnYegvoAEi5J0vggWWXljncQDFMsL8TYb8BPIyWrkKmiK69eyQIWRcRPO2cDPzN2y2oKoHlnQVeFITp2Jd/3jpYg70Vugi7UZMfNEbK1OAW/RhXIQleNsO4+/3hWSGPYmlc650n9rKstc1NvkSrifvD0QgkEoSkECC9PtrnCUPxMdQEwRfpc5LQeEjPlz+uTm5/Q21vY3nYRKv2dgmVBSD/uVF1BuMIQeXazGs4uYXPWOTjZFSMSnsycWXTtCtR4Qt0qa75VsTobkoxu0Y/KV/RootlYIQxI5DjeHMf7vZSMvcOcrZRftzd6AfhAH54ORmTyflsmfylIypxCIK6dsa004HPA9j07cpc6v43MzhfmUSCmhJ9b2ELBmmtjvwuvN2bAN1l2soqa5oIEVsmZS3GUsBprmWstkrXT2VzRgI02rjAj89GGUkNJGIXfjz0m3xBNhEGdq7xoSmx3bip9whRvjHZJI+nIjTKT3Qc7wzG4/BkdBSr1cqz1aRpEQRgmxY2KedO0fPXgwPmx2Y3REFe9CF4NgnhXuOzXbK9adNyeQBKsfMExQdYUDUTHrM0kWqXbybBxxhA/+kPlFmbT+BR3SRjqO2uXIc7R+YAwH9ERr/gxlKD3sTCRHAhBNEmsPm8nP1L7hjV+/R7a+j4DqxQLkOGj8Hu5kiNC1rREiM2zLPMPiPW/N572SjuTA/Xnivsr+pGJvkafpn9Pho1G77y7AaXQfUsCOveMhvTgFksl+GjbkdgD+mhqYVL6DlVjlHI5lRUr2WuN+hxS3a6rykGFcdwE/vkkixzmRUNsaNARVqAhQJObD0NzcMEGwDDXyQn6NRNPoN6knBIcTPFhGm5MWLNR7O25vqZ6k/MCBlJepIWonf+8MMYNl48CB5cWeb8hjanWjsytbL9G3KHIz7BAPkhqo2EYUkeKnDB1v6zEpNmh43vnhLjAeTjs0lCY3XxW1JJO4qyB+35QGKP819rI+vvBnws9hTFWTwxyf3kplw99H/0jkooGcf9/cVivZRVoXt9cWkQV6eTXatKp3AH7JEQtF3fonJWwAzCLhibdX45QwWKyOl2RmDXxm7mM/ogdMXRa3/pg5sNq5+s7jb5zkXiBsdr6ycHgO5Guwy9GWTEAyyzxkqkk6jv1mj6eADxC+4HGv+PjFp+xdwgn2saXVoegkPgvv4rF3UEZP75ofgk2lOCL/5RrKjrr6Qx+ClvDl5Yajs660mkRPM8VxEtcpsK91pBPakuFBB6KFylnySrQu5CqHozZfQXlSe9+nrzCGdYc0Qy+66totaI5nSuQmU07PFNCFZENpzNHWyvoIIi62WqOUZUvJw/3g6Y9OzBc1A6pdtx3Hn8zSFRu6s1GiWmk/uO6vYwiRP3UVFVX5QhQ14LW8euM0KPJG7ZklUVd0yL8H6JHMTH8q92VhpG/fUuIh2L1a/dc/s5mDlRYNq4SoHjiij5UNvxGkaXEv+++Bak3sQHIkWropMMMoa+Y/0T0s8eomG/skGcYRETinvEOednAPU8dhdhwveR57dP9N/JigjL2IwGx5PNNpSk8AOwvUY0FTaKn+ZRpPJSoe380oT+SO+NOPFNy+S3IEYnIvsYTtMpv87OHhMb6s1fyBmwZtsX/Bqj+3qQZdEiRL5E6I86KXQFIEzjgtb+S+orcDs9npw4XdKxmJphx0mnuZ9ATmcUIrA7UJTPgFyTCl4dASjYmYY0umsFbiokcZb2OvI3ijCeUU0K/Bji36XVI+732gR0fsmb8vwZsnBUL59Q3k2SoLSYS+sRBu1NaU6Kns5qGpZUA3V8V9/HeD07m3s1sMTvSd15nwJvxWrPLh6kua2H0WuKg08uNWwOL6jh1bRQ69gSEGwf+7J4W+PVjHbQBuRWXebsJ8agNC0wd+wqzfeXpGA9czPd7rghcAbMSGngJv2oAwRL2eLgGhtuSoUtvpUKTwZVolJR7+NzB8cFniQeZNmorgN3+HoR7M4orzkyS1W3TAQC4P3Gy9ODYNvwdr2Wgo4MCRPcIHUw3BgvAnc4AR+7bc9Lk6BuBgp/9whKDiWbe3WmJlpXf7rODo2jWFyW12D/u+BgJIFpUeEl8ER+rHjZ4fc0f81aLZd/n+ligkWQNomfHKdkM5kpoai8VdJT/x7PtkfXn1K72KpXnswp1ZhG7CIzQSqj2KBkusod+46n12sMSme/gxHASK3SVzO/2lse2OLJVUnk291Rk1Bi+Ckg7O3DhlxRo50lo4H3NYI7IxqnarzKEINuKUfKGk5MgbnW/UcLQrvxjRttwNeJtT2vTP4OzbYhK0e8NEtDF9eIGCfBySyjzbIsvhhn2NlA6RKXyCGZC6e4ReUcYQPVwcaitV16CkclDkMRwvshFOBz2rG3POzmFPE2EKrS3b6CUI4AGHmh32t8BUKQ+7HODTIYHBOmM83PqKPGAWEAE5UFaqwfoNjxb8hJz/dkMhqSgSxUX/OOHyNEMUNkHsCI48e3QTGwaiHCQg1HR3IwN0t+aYVA8HA2AO9ItV/v8SQBCYbrDzvLBMYsAAcillOTY+2efpbLfamRmWGlbSgAORZw7CCUrWA5FPpqte0c1eDBBhmfRW0NL1i8gDTndk+nJA6R958nLj4U1iBCZFMxyruw+VxWYr5hobkCbLbCVgBI0tN0Z997sWcMjsVgqj7BWW40gGSeSJQGQ+Tg4hMWhnz3OlV4KotpbvYWNdu572aGSJXAdXL2MCgclgDCEE9oSoMEvBZdp+KY8rh3XDcUbU9CBxj/hEte6swD1L/SBsVpKqPl1+q1LrBjfl/GxqhMX2NjhqWCFKtr11JAPlGOlWOoXPEdC2f0djxWithNoonhlYKTkR6Jea5SHDC8zukqqivnfFpwiBBZ9s72AbGwp7cighZQR+D98enzzWDymD0byNH7gwixYvXXT+3KglQbngkCUW40YzaAABV+ojrAQ9SwCjlFGVBNvOQGBRQHE7UFypGQTQ5KMFWOfCH0oEAOwd/IHs/sARdQhLPQlZIvhzvo0/l3dDgWOSaW2GOMpEzemiflpqdd7Ksx/CPTfTiDvMQwRCICOxo1BBvgm0HSax/PnFw920iB2htnqczolyWYTTeRQjxKXMwHb80iHHp/8l7R6vIzuSsZstEbTlkTYguTxjSFNR3ITdSasTk9MB4GT2asvp5xpa63xSeckpHt1Ev1bm8oDVa+vAq9bzZ0wEBHB8+r/JAih2mPYCs+Fe1ggnNDWDXXOj+5MG5oEHcBdkxdW7RoD+YVy0/v1F2IB2aojn1P+EqrdD7BcdNXtRMYZx44qYq+zHY3EPO3aaQ0jgNYFOemJ6fcyBMHwYWxkz2Utq4WiAoI2mVS+BJdY+yqhXnUMCv5l3rC0Rx7hHbpZ40QGr/vUVUMoozqOTN5ZJK0Aa6gIyC8D7d/u/8z4dpdASLCMGEJo+tiaTebw2Pc4KIMe7p9wsE1992AxtVTLU6laN1iKsVATzzpNP0dRBD4qCEYEUpqxU+n7LeoJylnnAQHoLFpv68TOT65tpC1EdUgKC1HDnlFbB1y57uidZ7R5eRO7+wfiLguOgFxkJgPMyPLvElGVhXFDEPNLpiykwm7+Cqw+bcVue1gVMJTNxvg16AgpZ4ddIAqeec09L+c4YpT5gSPIy4fF3WRoah0NddPOjgTcttV0hpAtU8dqxn9Lk4DGjfn0w3v/QDM/iW/4EAnCq4IYNYMeETnDggNZmJA16OBM7rvpu/bDfaw0vTxwLerqjxSiEqjyBhQHlgzDUNCBVND4DPiMJtDAnjgwdi2ARjoXkc6wjWesAL7eEoIXgJRE750gBagy7HvCVYBjcGsJvCz3xAGeanoq5yjkNVsw0lQzIw2fx+4tiF2bE7dL72uTOZAdNXcQaXOM5cBD2Vr24CmsCMuVM8UQAwpySwI3wAX6+MR1KrcSjQBS6FN5hUQYnCUIkdNA+WI3B88XADw3cC/AgrYzyvTMZ4pKBGlpJgvSACHEAhdyGS/bva3hO0HVsofQqywAGZOXueY9k0DjL1ufGeJtN5h8AP2gwAJngsiR0qUApm0L1Cmvyl02JpyHpHGKnKKqQRa9fGDCJkPrd6YyKoNexVgjUwQCAMd29qLKuuobQAXC4bYTffqQPmB1A2TjfTYGUaqfzMh7tNWQFJmoNsuSKsimlpcT6KGCAQACT4MIdjAno0plH66JACDWGFQwAHM0BhhV/zQFn6+yGQFoORjgD+dUX5f7KOg47HRYIH34Vl0Aac7Wub5RKR7SFikkBo2kKGfhGoCKQG5sqwDl0jJoOTRMWI59GdNKVdwMr+X2j4FA9o6qna2I347vEgdagATe6kaAsWrhepfiiG+YxAJuFBDkdPgSkPu0iMizkOk76uV+sEMVSHYhbnQCjBUimDTRU34fQA1LBDDgc7JnMcseLgVEQI5G4Cp2wjJ7ABiceogYS2pIL+tEBFZHBb+T0fCYAJm18BKw5ztwMQ7DyXb8Mq1RUQE2SIPaRP4rMTBTMV2sXwT4ndf7ATbmIfy/YeqgmqWtAcePLP0O7L4Ys6ABIgj0lF1AEQnJmKQAKYNA3bsoXVeWAhepnR8+UcwT10pBeApiKU5owIgtdKH9GAI4C4B6qKA6qxQIeLW4LjAoD1y5pnggKgBKzeAHzR0vxYkAy6uUjkSCooprAjfAA8710GnDjOw9+gWuaRhnQXMnSWJmOY5hX4cRnkADGptITqgTPC0pTisXG+OMpITZOJd6Bn0JJ1k3t922Cel65UBNVVCPRsRbTPAiUaaKvBkQ6/QrAINB8QsjbBxZ8Pyu8+0rzw6oO5yBtPG8Z2Y8qyoD30ITkwGQpFSSPOPRqhQySeFa6pp1irMAlvAhrO/KhZVsg2aeiw3VIyrsewEpjAYWG+SCJkRi6obl+QJkQ70VgoEzGEESB4ywBbkMCS17QZrcQg3kGVxcPEW/j/gBFGfdiayHDU4Y/r4AUB+4LhKjhDV8McGXEwDcWo5vGqBLm4uFXD8AhMjZ65+Dp6gC34Iy86F+dmxDnkIVZ2yokQATQIpAqX4RQwNc6/5QC8fDXWdbmW2sOT5pjPSQCoQJhKJz+5e+YS9BwQZZHGFAeqtWswESkJkHh6lSeTfhksM3KhQGegC7I9HF8qVUrnn74IegDYc7cQdsYAjjLIiK/fUzBaVQJR3Edtn8lifjxEnllcVx3uYo1/8mLw5qgUn/q69yIX1V9vI8M6QAD149aYBLA/ROgkndq3fcYCPyIXyx0mClDbTm5quBzMp14fxnlTDH+aMQDfXZy3vW97MugI6ePuQDOmoFUMNdDsWSvO6soBc1WVQ54d9sCGhhh0kCBEc3TEKz4e60Hqzt5VzJ0XVHTcaBGJBsCABxT2A2oKR8g0YXZgR9ivLe7zLnTOOHgwV4q0eD7hM9m4CHtGZgtqlFsYX2oMMC8NSJVx1B4H6qhU+vxhPzX7r+szREaYGfD7zvJjRmhs4bIEudFxK+HgvJYDFmvTgKR5qZWJpQLhDQ+HKSxjDoXeoaBEXM99YLqHWcEmxuXbr9vd3Qldz/rOQo4HlHwAr1vtJu2YOy2j6JBilh6DDpH7D07sV88FR5UZHnLlf/xGPUo1jEizkO0psddVagB1vgUzGZIN9C7ktJebegVlgh23OgMzbrNoQp4vzkidr7Yqrlx7TqDgMfVv5bqDxZvFgO+eHQKQt8K6v+srHLEKIAADZ6BPD4jLYletAeEj4exXG4WInFUuC7IhGsJ1GPbfURTIsyPZAiQOzAKAdUt5qLo6X4mUDPSGA1l9xVEqzgVRrguvEE/B2oMoFSgDCpQHqsoAAv9wlfKICQtCAOwPUA3gFxFfqY4sXRkswAYZOgAW8ZSSZAMQK4KYGuzvuqMa9hhJ9TlKS2d6XdcAChqLDYC/tDeKcdaGrruANwNA3UKT/56aBB/rQRld75v5aXdeoZ/qayqvSyCP9MnA6uIR3P3C4K/rrx0rlhHe3/QHC4ked107nW7lW9RgwVvLLDK4RvU1XBCAg2V1HcEwgJeM1NgUAutgSGgdQlQTA67tHEI4rDKxKTXx5ZkN4MvTwwivvObE+Lgv8/2c6V7fxSYCYOXbN3rHsrgpeQV7dJ3pWUmqD3EMGB46WcpnTw/HRKFxxSoyqfNXB+HRL6EJeCSLATpA163MILpXoUzaItKW1TXzOf2WwFq5FB/HGdv1/uEWI34gsQ3As6gVCel2FdrCfnInT+/AmdU1Y4uyWxQLikICs6SLR2soPj3slQ6ic2nxRDgSNjSLiY07N2hek3yYoJwuJJt+li1EDpGQXgvgKloHpurdKN0d3n02rMS9A3gMVS7FYiY2XpY+AsR93Cwya/KFpgVlO4B36PHedmfzQO9jEzg0gT1T7/cy6WKhBlVFvixNYfDSmINvCV2EPMwT3eiqFQc4ATCl3H8otIIFVKBuBYhrMk5OpHKtqv6y8dAVVNofB0Rbjul10K2LJIyPnJWM4FmL55yb8uZ7xCCIoIL9F8DVr7JLfba+cuZLMqd9A2A6o091SXw8P0GcW6nkOzOnsj8e//SXzH6FtsoZnNq1656PILxWE6wOWF1diB16sXBaUXOI7uoHffWRRzuNsw33aeOvfzb1YTSQ2dux0rcvXtehzwHFf8zEOu6tE3aZIKc7Pvnx/yETksAf7adaLzRDHQMIMAq6TdopitH2w3yJHT6eOQ8I7RlsXR4leIgOKdy3ADD+9Eu+bSrdiLd1PgOzIwhSsF2puorEOrFMxp4syl898o3NZT+ZBtTkW+2n6++qALsHpZsPlhrq271J9QbB+wBQ0RgBpB9wa1yc2DhbM02vqfqPcRzsf65P/lyiqKeA2Y8cx9jvbuBfUaPV7AxIH2J9ZG+cjrWSRuS+E4AdzQaxrwn0pvj+iLmy7Ay6xZJaQ2K/s93PloM00jYfycif129ooC5wE8t7ekhAzQvun+EhmZu58C2sUt5LbTqVgh+Gay7VU59cQXb9s4TpP9LVPrcZUdqbwqvms6y0fHDRqw8TqVlA1W8fJfm/KeNdb2efC8gEDAXFZ2GcB7gILYzylUW+argjKblIjOha3A2eM8lP6FsdkJagQpHTMmq7zr835OnnSAqIo2lALZwfzqfPK7Rpz46hNk+icOhEeQ9tOGTWY2GOKnr5peK0BwAteVVcTIqssaw889IGzmbghwDP3ARKamq9YNMh+Tjk/AAxZeyi8+WjpttpUdRZxGd1wZyA1bwDu+ycPTFf+p+EAJdyeoNLOUjeCEI0eQhvasQElRC0uDY2Y43hBJmVP+XIcoeAUR8XBCJPnqA4VJNVc0NrjBc5xILoHlZUhGnYSN/VvfcX4O/KcaKEdVIZ6TsrA6pY1Bj1EulQEFA8vd5NJMCC78vLLHHWCCNnjZPnywWr2OPGHQHCOt6Xf9FykDfCLItBWxpeQHVMGg/iVAI+RvpMPcFOYACSCeuGxvzrP9NFQ7ri1y5IrK9X4tz8cwmk8bpEwLPWnRWuVtbrINHwtmLm7mZQfadFZxugQnbZ+l6O+3DSnnftNYiKOPnj97KNhD04NPcbSyI6N+iB5i0hGDRmWUBYqyQfFmm9VYIj22zJ7ADrANLWD6RAiknweJSwgg/pv2VL3JgnQpxpmt2/dJ9Rx+JQPMW8IN9uMfGExFEjIXC9iDVklHSazMhbTha68MrQYwI2ZXqwXHdBqa/m9P6k6A2bNest3NHBrOyaMAd44kUmImmg97mplL3Qrfcsc8nMx0g7JKkPubuBgdRYlUwb13QxTeseX1FQOpdeRJwGPGYPwWyCO7hCldT65GL4hOvZaWDncjg8c9l8bR6I7TJJYlacXGZTlXnaxhQrVQwts+59EBay0qIHCMZNt3/qGX9lH4fMQuUag37DuTkdQ4AGQwDAu38cmN+5yWb+rwKHJHYu5mOcPp3vocS7w55CgGTLBW95z78F2Bbe10WvvyAYue36qysV0+1TqYZGf3VFIBNYgpVTYhFStY/ZqRi9zTFC+F/alrmxs8Z0hmAwu7wgiaUc2T+THglpocKRoyVYlczZxkf5gOa/E0WKLIyUYAT0tIUW+FG/OWt2l7vIqp7MenWaWj5/UbR0sjVnNE1l/Oc3lD6ft6DtucfRQWEQcTjNouZNj45PiNJOZ8e62GEQkjCF8UsGG19aTnY1ewjj7qfZSnL5fbbDfU30J9A2hkVHFcQZfbpqcwLB+Zqhr9ohJeVb5d5b2dIR9HnvhhPEVTzZUgq7YUnRaxacIQv3ImhohIpIHFtXkF+28zsVjy+3Z7PCAFIiaXBLuBUd7LuuDibeARDa1L193SXBP/iZGPIIvsUcBnYsQQhohx1jzXNZJf2KmUILunAk83OCMlBfPnTGvBplLynii+1iKJ5WsbMR69gzgI1G15eb47HyzGjHpvBP57jNsxFmJVZNncJz0zBjHZpKs2p+Y6Gc8BUtmqOhzn8AU0kejd0+2juEwGaMbZh1WO/Nm5fxqw6NjpbJk1i9C1mP/9V4P7QOp7bb7nfX/dcSc4xicxItBORbq0zzwsN1u0gJVG6ncDK+TXgjWqMPtCrvmW0LcpSPD2cJ/Oe0hDyBkA9GRr4OTN5VvlNf9mP81p9b85a+lkALj9URDMuLFXgkltQxIRTQYF1A5tViwOyl+yr2teSFlvohxOppOD4Ie/b2Vg79UVkQja8I1K4eNaA76vULfMGyPQFzEt/GKiY1oAbejJ/mt+qlJqjqsuto61RObir931s/BW77f1ZMFIs9Ovf+hAouCBac3TRRdjLVaop4JlGrzLESikWEnGSmpsWE347FBr2hJs+T2AO8iCqg171OaD/ca0yaikbOA+mKpkUClDxOqJoL22UWxlkhEGJwJREJLqJwZCspf4cikZDlLfjTFYEOvYzC0mBYIK58ZLmfnl1YljqonkuGw7KzSG1rInVfepx2QzhAEAKnCMpZ6cYmz6lbb2Gsz1qXRIvK3xuaXYlhpggwLxpOvnbvYpAgnGjHZbje6SVFtz9bEIgO8BparoJ9+I5r9qVl+uJy3bz47mXjD/jioDEqkp9kH7snqpvMwmniqp/2pYMqzKs7aHNMhn3HtnWS5ghWKuM+oAz2uog/nOlVZlF0oo+VoMlX1xVYgC455nzAXBh7hX7afsw5ElASBGfu+1srAWhFx4zFiuv+mygHyDnan/1GFlDbgzgqQb5+2jhLm5E1zc9D8TJUYyb+sMdmGO0bTkkAGv8CwSMlLIKlCX8HboVHfDs8yEVQdaGI6fGSdk8jTlTcPd0B9/XzcGh3j/nBelVJHiQaxYsXQ3nqKr9RchJiHYlsczmS/kbqE8seBbW0XLvxG6TU+FGgfZWxttJCEsKM3SMQByMgzIHD/gQa0pUzKj8bRpUXomvy1Egf+rBghAFYdS5ylJwlTjZ3hG3w4/Dv7zlkpKhdWeHvKzUm8AoacArzoCRXAy7hy7oWTX6B8XNWsHHxGtWhWYb/sDdiHJcZ+99dqL0+UVwY0Px8CRkZ3cml7Bl3/AWqxDW0d/hQRo80IsD20h2TG+DanwQW5kxU4ITetQZUi2cj6mXW92aYdnGtgLo6fsM5+QXIaIQ/nGWbgxu3EL4S1XoRMqFr7ejIAc1G7JhAtuuug8i4UALLDV3PJitZE/C+qu/BcqA/FOi3ctTeqi3iD6L8aay254o/Gsz7m56hLmmw4/97Wi0CMTSHOEhTZSr5ompDGpXiFqbSM0D5ARgKSJveZOkUXjrx4j/8Sq6SBCT/7j6TBv0RM3dsgdx6rSFnRUs4Tozg8ADMvC0yuEjfKqLfBy2DIwYqSebLLV5ASljcPEOzm+xeGaDjLHLyu7eVjmyVejnMMHVDKYO2VmjfP/ZMoQqCK8SbmtwWUm20LeECq7naX4Cze+otfkDt6jAbLOOq1IDUiAMl8SGTyRZQ56g22owBnBcoZBcl8BvWLfpdyyKA5JC7VfZNTlGTWAfCAI6g/NvnwI5UFajEvyTQIRD58j0PWZRpG785RG2sgZ+TgaHcLx2LiNEWyq8Gmi/lzbhAF6UMqMBmp9QPemOq+scRFHMGRT+GgZ5kti5hukpK17FrGVrHFCbTE+sK7moCEbxUBhIDfM3SIcVoH5eKbG3Kkwrh1y8121mGdbyUKAwra/dljnMMsZI97BNOlowo3KZqyuaUE3AgE458/CD9pVt1cB39PxHu6rgQOJHMxJDJJiyhuijMsKLn7EPU/aUWCNM1o8chU8beKfFrLw88vyybSIQzXdvcsdruVfvmHCWe/7EptgIlV0fgzUFLx92CEpqaxppOG0P5occBYTVqEdjgUtcUCT9ohEJPCYlWOwIkPwb3EUgw680wdDnCIlOhIOA43pHAJn6fYvDuhmS2M4ZqPhsoahSwMehnNG3DFr8FkA0gQpkCjyfW0Oh3YqmUJhiznj1GjYAQYpEKaBh9iRRknbwhKGWBZPR4lSkj2AgyaoNF64iAuiulpe/xDeHcT88/Bk5VOQs3ngK1ivBPnGDZYDxgBVi8dQMvktAAfWQS6JcDDFVhqXOAgVVSCARZAeFfhmWPOyUGTDPBIpD+mlJMia2OOkRvs8HkLorrpjTGaL8QAkH5Ike2VMVEdkQm+gVYC26iJS7Z4ehMgI+YIYR2nr/7kY52enH6VDQSCG7lApfvwmuF7M1geSrvwLZ6fikEB8jgySnQgExNRdW6ULdDzv1TyYOgYH/PfY5GF+0RQqt4v9WZ/nE2vh/x5a0Mer+Rxstu9Pln7dkGHIa0AhQVwXVqvXt4S3EFFV82mOSTXOO7VjodWau2FFxgqmVFPltQ38iMK9/oZ5Q7OfcpEOnZyqDkz0MwLhN69xVxCYDYC9bo2YZi1/mvtdOGBh9qJA0f+Zhk5RmnEqVLUQQdq18QUZUQoVHcW+Fbfu5GfltVqxJu/Bj+Qm7PpYOsa96BO++JFVL3dhgcPpYyp0C2Hs1mqoN9XlK++O6Hm6bxFDCgD0U5irH1YFygFYggVUZjbdkKZvDVw5az8iDa1KsdOCdJq6mh7SM9JaQhleKEp8+5axjLmIMgENMaTIV46eQke50oktQWbmgUa3oayoiZjK3wIUyZqLf7pwLe5Iwn9Cr0oPgkJJbM2tNKTRKgYaj76w9xLT7w524kGkFq4nWungOY9tb7wqpCEH7cFe8XTvoYFdlpvxatSQ5mrSB+iFEnjZNP7uvh2Jcu2ch4FhD+w+kgWorHn2k5niMrfUgIOjDVGjseAOea7WDv7qFX+jtj9Z2BN3MMDZKBGFtVD//IEESzXMe7sdeLJ7A4YAeZllNf8GDvXVcuzSE79vSzI2/fSgEAk1pWtcwKubEREFSoCbN9rALZ0AJ2URjSkgZycUCN8AAUD1gp27lGpy0RMDfNDDa7vgjRl+iZQw18M7Nla+WDoGOrakB4BhIAvPAGgVQAg42BB5u13hsAPgxZB0UgDYW6jq6bd+lYaUvDVvfJTOpviYjYsBNnQZEgeBA4EgPdJbupQVAP6OHLYl/nuL1qB9Y6MUYkXs7nKHCc6sWW2HqdbgOySmtuHWEdvisTYMBi8glwJDI/nOa9FeJZoDL3zBa4USpb1d+SazVDk9O3V9hE0z2BF8C8lH8uhZmBZI16Ag4ChTgDc/qajgA53jUzugYFV7vFAeY4GQwAwBUARgQpKI8BHjUipSh6FFoqIwTBqWXDqOKN2CODiJh7isH+nHABL0JQJQCmnBUKt4oiz1oyqMA92i/Y3xJL0v5nlbGvmvkPimJImJWc+fY5BUNqYlue8De9SYJPN0jC9jd5fi3yhQhJt1WO16Y9EoHSkLUSYdwvKCrXWNAahhMUUQ2T+CCEtyOM9Kmso4qXa6DJoAIofJJYR54JFAe3FtxIjiABwFqoRT8TbuTCTl3KdO4V07B++GfVWhzgQYDn6tp1UFHWXYEfVP0aAhT9euXyOMye8uw64pPPzO6iyplAfW0AcCSPuMgzJQATESbYQnCWHMGCklloO3K3YadQeOIKTdVYOfX8tgSbGzxjOvUqYBuhA4OJIOsdOLlcZ8C6auMPnDRotWn4WVKLpLJQQd5GjNOlCBeAbLh6g0+tJNWqBKRBpt+XfrQHE8Cu7mDPsPWequQwSm4GDNP4b4ksxpm7yOHfcn1wO9SEwJkfcfBC1owtmAc2ssZZDozwm2hLP5NvQYbcclTKjbqBMQyMOwy6de2WwpxebI/rmQ7CXqFs1gS9OFJA7xL7rJ+Za4j0pC8/L3QhpkfhneAiJ2HS88j3LeGYWn4GnvsdvwlNtGc36JXkZa/HCIW09DAbYHed56P8U+2QkBZcmWNSOMCrzn029gBBFTVNFCaSqIYkR5eSYOGwje7R0Z86rYAm61DkgSE1WlBc++p4g6j+Mf4wTWbji3jDePr77RwcWy6I+sYWGdbY8G8E0yvgoDhJKCQkQLUVAfM5vfPAYWwtjJAnIvnY4Im/ap7fzhRbaBacQHphD8uABX2N8PdonS1QHC7JMSBCRuqwqiiiECmfcTSuBIpf5ZgCISQSNACUvBIAutmowmO3TqkAYMSStrgczBiYGQAagX3lkaVgWyMMyAioBgpaDBSU5HejhBuL6gIyLwA66O4OPZIwZbsGHx0hWl64gY8X6ZCE9c/yGLR6mjyryR2dSCxIA37Cj1sAuIzG1w8llWTglYLbSCYn/jyq5YPZIsJRAGCw9lFRbvn1MQRQ7ijaOk9Wt0IbvtZfylliDXnB4QJnhPl2tQYAa/slnARi33+Nuw+sjYzAEMAGzOnfwz4t582Yeq/VHk5n4JvSbTQGhD4Nbf+sXVY+VCFj82xvr/IqqtIHCEKP8LM8nULqYAQb52g0GdELxHxGX8wsg9CFDu0ou9GfcsM7Mg+WYtxUCp8RC/RtxXA/lLSEtVloU14Re19ZfST7mXq1ZlshliBjqgMhnjpTy+u/Ms4ix6ePngv/GuisjjjbJ0pQmdoeAtteQzPTR8eOmfyT8blXse1OVcmceOZfMiCiEZBa1pat2iyEdI0iTvYJzHfWMG8icL0uYyPOVzAOjijfJHZH6EU6PVQYASvJbRx586AhxYmGNaVpTSJmBj4obJst55Y+7uj1J+UZdtXL3xulmxWDG9juXtT+YBgGHOPwo4SvOHUZ/julO1rpVIw/0A+79SAJ45SYt4YWRbBV4p2ik2tnRaQz2FaNx4PBhvvTW8HKF76KxEh0Y09BT2nVY1f6ByUhPtB65ZeG+OsU6omZvWQu6o6yOxeUb7AgJwCpGGAMfSPb9xcpWbn/CdKQuf4+cjOfS7dPyJdpTKy5rGN9rU1OgNXWSh2xx/rcq9kn66JeoEbZwiXwAcEb4kV22yjyURvM0Fg8n6I3O23lZIv+CeCqdrYh9/3loCogHItTTwc6BO4A705Ywrv0HCrZOOJl3rtERQ+RI5rISRkBh/W/8Y7H81/d4E1BHS0n8uWF+HPl21GD8k01RtWiSlLEr1Xj8B8I+R1c0H49lhAsjggG71xP2Qs0nnC+ONh7ByHJIPIM2q+kHdHTCEYLEQ60K0AHFa/VuvkN811hd50kABZhGxmu6Ypy0Q2Lrq4ubb6JRTovAlc8/h/JA7UxR95kbU0FHUIVI+CDaNhohg69IwUtqRaPABZ4OWJmsiUIIIhDeN27tmGYNOvgMdDpAQD3Na7l+9AItqGjLlAcdALLqpL+UARGgAN1F3EAY3f6n8gCQH2qcMCnQtqke0PPvUV5hjtjYADD6/GAF9ttDoGidgG4Nwux4ZFOARKBD53XonaljB8mhz0CmXIS9qQStJCBcUJglNQY3d+J0KtAKBYjiTgdNXyh9y1oKTmPW9AuGtCQHYZljMphBJzU3wpz6rS25+6VhkVGe2RKaDxUkIMfBPl8qNcyC8fb4JtXRWz0W8EQLPenK6lnexAYrvWqg7sMWfe+R9CxvjJPJUsV4sDG/oy76l89miEYWNF5Ru6lLtL2407whnZlwhJCyrm9aEnBVuEL+icJs5QtKxalUnITVu2e8gPOAAoOxMZP5Z79QBp+exJtsSvQZTGtolKE71DXVFFrQyd9gaoSozgisGom3UU9jJr2yuM6vn3ShIyBPaLWXNqSjBClapKRFLoEjsCpe7UTX7i+TRKuPuukV6ysS1IjkIa//U4RtALU3wg8CG7MCz6zQum9tVhyDVtmajS0DD26PkQFIByeDQBKDdYOb+gM2TxAAYtTIjAcgSJwCRIGn0kGUALNXy9MdqcQRIASVp4nIYBUsY4qEEOrCO7ZlxaZ0SXZkldOwYj/ABiKlUUZjDGVwH2gx8NtXgBOLUKBhAgooLpVTbbRI0Fkt+xhlp11FpmCwoAD34aS101emGiUwQxh09A1xM58yQveBqBaZHQqQPiMVn9Hj2Ow7DKFQkitq0A1dUnBE1yjW0CAAqoZYS7oHqKyjm/D2ad6XaqUzky/vZdUPNMmbxYAHu00+YJcU0aNsYdyze2x+9sGc4JPwyIoJOuRers7DUuD9Hn8j0eN3vv9nEAE73ZBz3dqEPP5laK/M7YQn1hCM9Hi05Ctgj0I5WAdhJ8+KcJgnyM8i/G+izja5fGx5eIhXjNbHSrSpJYWIQYWruC+tx/EuTKz8FabAiLCtsjSFvzrc44pOk3wg+dOnIrzq0PVzxsjGJZT0qqc4wLqazOduapxQmUpQZ4jH/fmBgd8w1Mg0jK+lP3KSFN0l0yVSfCtA3SN6RzuDvDCTlnBI7uweNmM4YpvuaYkM5/TlF2woVsnciQCF2zNrL1XfqZjDjqabCAte0MAoESBcRV++puw36YTNbcwp2c6wVAkFWP9ofO/uTSueiJSu1BfFNVre8L2WUG3qJUBugLfZ7P1Vo8g4Aep7cwWUgmBNHkDYzxADclZUXbgHLLd7y5lj8KBgfISsodNjisUgys97OVwh4uF+AbzgD3cMC3/lnD8s5e+3vWd6rgdXM2N6N3JTC6BCTbz/WGRvWtwwPI3Q4LkI9tryhah6tS8Y0LpChP8KXbXfj4/onrZ2JWSs7ZXByT98+QFi+D0Wh7iOC0xEePWPbnCkHRFkl5npcE0jyKdJWy5AoAgUO44pHbhjwOK6BVjVpAypsPKpMIFc43aypZMdYwUS3nrDOQl4jsycYFmDk8wT6iH+kzeZslPu6FXg9Y4rgC/+1wQAvJA9L9fvEgMKMxIksDVhcN6WSOUEuyMtKINk+7OMdBh0VKElYSSF0Pm2iTzeA4bRQY6LxyVixx9+3sia8gdweyrmcxz4bXKkTlNHbI2gu4WJLKh2s1MgRFXe7uIAk944bSLsqlKnM3VdxQkEG1fbAbEpjqZjImrKzumd8L0oYbygg/RwcT2D+o4sYKMcpzLiUJ78mmAUuO2l6nHnY1Z6dTiOke83o+/Jrbs/SEbLpo18xXkgTe8lsOytpzM0XvoVMW7SZm97+Zh2Lm7COgvUBbxZTG4MD9neVKDzhDXrlHZmvhQgIxOdcCPH50QsFucrhB4t2yiWvnubmu7JhjEQlm6HfqDLKSQBW1vCl9z2quLJ7+4WH/rPJz6xqmAvCI7TTA26LqUzwBVDZGge0MBDegSTgOqekFDnkTtrx2GBjmQAb/hZ8NIkl66G5TsF2DBsOe3ICbx+HZtLso3fmUulgqdzTK9uFnp/QSKxr4X1dl71StG0KiitD12TjfKAzQKSWql9akxfWOsbKYwyScnyw8wCE8Z2JLGI7JQA3EpU42x3KRvwUlhM8jp/qBJlpI3AAnR20X85lSfazWNlqFCE7q9SoMImf+WEx04XCSNLmnr4KTPicmFdSh5af/quDJl7cIZ583m5rSbTe0rZCwMHRdh1bFzheSc+n9mZSj9h8KW50DKrg1WxxhuO22l5ucWTfiV4a7/J/aDCy1ktrLMe2E6zHAApde4LXOH9ZR50DUc8a2pnlrwuN4L5Ylb5LT+MfhFpha+jNNULyF8SzEbUweKcg6ol7+3qoucqfV+W+k+PTWufdJ9qBQ6yvEI5VoxtIY0TH+nR54yCR8TwzK70426l33zXeVddom3EewEmwtzQjBuM5ZsVHniEc7WU3qJT626nhQWOKlHdRVYUvYbMJ3za+3yGRsJByJva3z/Z81/Idk7gpdmfTqV5sYffMqocqbCNrhcvHg1cmi3qqfpMHr+1JbUoe/0WpWGNnCMLA8kZeZ8pLWxWFlQ2TjtxO/BurYM4eOKn1Z1upbB6/gCnNyCSD8hC4ldOHRdre+0gAij75TkCzwCx8T9d8whmZ7JoIQmD7I2CZVp3GPftvHYt9GXCMONj3S/OdBZVMcI9r3E/7Ii3nL51WJrFumJjrILfsPuOuHvljVqJzeZv8Fam/8u5xxA1fBxUcZ4KrdX365NgOXmuqpz1ffZMjNpcl0be8HGdbCz34zH9YCNLTPKPlrnHF8JCND0fmXXHO267r5oQLvKct39NjGgCmOjrRfQnb4KXwJj/Pq10NkejW1eWT2BWTE93F4SazAutgqxGBQNfu0dW6xAJB8Eq3mx/UEq1tQL9mxbFKXI9BzDKwg3P4alOtSlLc6cpnF7GaohlBfAa5xer9xwvVRldd3Nhp8/iZ3KLvHHpfgu97OUSWLpkjN2CsZWiDaG5dzdVieg1DzEn+QcllHWAlYrds+eMrQdRB1ZOnuF7KousshQzVqywbOdPcdvgqtM4Ackdx7XBbl142OsAdY2j9L8TRq33r7FDCGETqFllA1WAd0nd6KvouD27UQ3fssPHS6KAKOtwrXQhlBePGyfz1JGjoXaynxMHA7OEptHKqCQRafnTLcQIfBn6V1eBtcqebbiUORVzVaaQ8uCom0un3kurl+WE0fzkpCpc8XPva5stgtyfGEoXmtgg+KB3g/iDQdeNGcSAqQkuslHMl9qVxQFt/a9nbg6DMhQBNeHDc73/geKNRq4y0K7+hdDe/arBqppHDbPvWMTPVInexR72Qtzcb+RYS6CV/ZjUSK2wiJTkzrnKjNrVLA37ieSrrJ05Ij3fHuUotxL3xIWyegkYwBuQOY41WURUtY4aDDyOdpScAmtkOkcK31LqWd6Crq9kVK5KHEce2cMSY5fCFpTCL7jsexNUm4oV9d9UdZVIY7mUwePhRfFZAFEYltqvJ5+5Y2ymSUhQzBsDdcAibRQ1DbB9lqa3AodMj4SxTqCiLIZwWj2R/hPJ2o0vet0IFowxHBmbPvNMPlmATU/f58mKtvzXha4O+k9/FPn51EQ+sTC0S/Ck/FgjIp+7eTkBGfTOZnLRJ0FH8aHOuU4DK6v51s4EBZ13OXAFc8y9l5ZQBxSP9iybMUBriH1rdMOPKcjGxmYOLcbCI9fvGMQY5Y/eXLOMMlgOHxgXw3DjdXTxuuVWvOSOqiUGU2AzXwQUgJ41ZgysbVNgaWFv3IkkcS4QLFZtNAd2DmAzeXbyh9m8cXALQyQBHvdVJE5CIIwEVW97UDKUhyNpi3veYiwSpBNfZJHyS6O6anRv0F2Dqeuja6Y5Rk8WOV/qJUYD9nDs2mbk3WQU7XpAz2uXNvlAUW8nwdbf/pD85CPF5HkrgGex/lrpzYA0lICSUD2GFAcytkKDhEQ6em4S9Vkz9kncuwOQGSRfXo4gZASdhJ97AFBAHVTe2xFcwQCO45OmP5azmfzIykJPDchaR5tfssJVvkEXJDbPpmvj4F2jRyplZ79YFY8cVmgy+I3zgJdQfav2ktMEtyao3TNQThSUFYu33wW0xOANzyEFGifSpJ5XwTTqTtdPC+FLvE/JvMJZQGrpEJvGHusa9nW5osgMBCVAeoabtlljlipJcOMNHir4BvLbnSk2h7B7t1mnxkMGLCpNNI7mkfl79oculOGqSgDwoH0IqI94MD6e4bKXkUBmFr0SMTGo/FNEl4gCjCrI50WplP0Q80H6FLE2AcNQHV93UB0JIBsdzPAY9jtAQIWOYCeRZ8NFiowH6v8E15iARgvzqlR92/1ABMsm2w7mxdqWiUugVP7fYjV0uKQQQVkkkkq1PY3m6OGwQj3IiiGn897uJokCInYfLilbJkCTdtVvyN7N5p/NXdy5G9WlLbX0iRU/vPfjj4aSXcOJEgEwWn0DpJJ2osTgU5aA4SIoKe2wBJZQhjBj0SIwl502QbzEUcZEKkjR4DrpwBu1fuvhMmoh0ixZCxw3xb0f9P5GCnxRkJ4MdRwAOSf9grCwcaMHuonmEcb9HcJXUr4Q50uWR+DTPSJZiDg5Mnt6f//A+wh+PqRhUH+UG4d2wWZHTvJ+pfD7C/X+I/ENijfyr0N8v9c+AE0YW1fNMVR5pGb3x2Fn85WaoTtApGkLfgmPktc1OptpQDuPdYWQmnRFeL4UTubsZQwHZe0AAoKAI6EGRcLEEowoIBbGAtSCHsWFXe7rGtfvqaLUP7h40vawBgJTMzCwFOHd34C6Q1y+Kl1Y5XNCqpRSVPu4XNiUJ7ouIuQTwzABxzOSgFicCnGFy04wZJSybed3HqORuwqsc7ZjWvOQq3nlvR7FAUH2NDbWHsQA3TYQnsQ7k3AcsGpv/cqMTT9UeYlJ4gkJSXD6t6ec4HJFmUAlan263EDgvGyOq0YdaZ2X+/SQ6PNhAv1vcUlkh7Rly8GoWTSyqnwIxgcEKL0lMaYzNttnMIK4EFgGSLBKRRxbLUg4pKBAm4ZFwFZov3CU4BU/np0vRhQGALpcJ93EJSqSZvDcA3Pd+LkrgC3qOBTlpdtpmAAoHAYqpNJjK3ls7BNyAQ+1Db28RG3drkK37xSVYB7G4VK5I6PMnP043FkAhrtoM1gA6jOMqLw9eGqmAP5iDjoDpwIeuXNjulnY8hvla9W0jANBQzfrLlpxXGcfw66oYsN2hhK++yzHJL3nRG4VbYKlzFr/3JNX40B4DUzoSGiVKxlKUhHbpF+gcWgMzIscYPNlJeLQEj1x1ePt+1EDSY7YawG8SwoznOKZh41oIYDWz3eSh+0+yWY1pQVx+bebqselx3yGv5hUi7VIDzZ91DF33kD0beMfMMkIoxq0zCMdogMtGta1cpe3k0usO/XeVE1ZX3SLkIt05xeMgVrAEH5Mliq+Agpu09wYCmVuWkthMYI5vXrkAAiIt/A1+NX0x+VRVPIkPIb1DmwKqAMc6gFPKF9/0QPVBR5c2dm7jdKA/db7lcITxr4fFy0k2lwIWAhor0CFiBq99YOx9gLo6dpIj9QBQLBOl+lAG+oniXI5mFpNuAPHZduFfpaIgC+DrVUAyHKoKdtbpL/XPVr2Mov9gPWWlXjV5nPJhlk0k4/ZlA7UvTwR3qOBToThkhNi05Ni96hP8V6Mt0FLX94EK+wbRqxcDwuCOeRfEyJqBVmVgpk9mkHRh1q55/g+3o8AcBYGuTv5JhfB6dF/azSbANFNRvAu7HdIP10/22VlbA611+aDa2JDteMAmNClXlgBJnA6onoCGsA4DOGyDp3sKY7F4AznOPRWFMYAmED6mMoIEdDPxEWAOOMBKs36rrDLtI+8rCrSRnAcIUtYZPuTrfsvQDPleKHS0OWbivKwn1wnF6jyn4X/8Gc9zl5qkAPWXzcYHC5tgQ60NRUqxdFUECwyxfrmU6t6Lu+NqPo88wRUt05XZwQ4E0RFFtCB6SiPMIoX1zhuiylHIn9Idec29MHhSXiFlV9JIXM2UuECzTTsZPikhaOwQOztVpFrBZjUAzoKGI0BCVg3G9BXp4A+Er7rbpJRWVmaYYaZv6cDGD677/qSV7HRgwq4kyHMja3kAqBB2rIBlX/tb1ErkogY4Ixjh0wYu9tOK4ssI0GsjuHtVs1boKbY3wWX7Qa3FHqfXHFwSzS0IX5EI0QjekFtB6h28S5i8H6ISHArQ1eJ5gpfxg/qkoKYEfYX9MMAG6fh7iFcLNXk5ZC7P7nILVFXsEVNErVLL+2ONMsI18/kPk1DPcCxqTaxiUJLxuBBlIjH2/trDAuv0w5NWhR5QIKvBVIHH6RuZNrhSwUfmXdN3S4088b+sc8SsntwHay5AMs+C0rwpExpiQLlZXyNSSuxVocKkMjtdpephdwgQv0o5jmGFLn8ay9TCa4ww6ccSDN1a68+qBXE8o8MKS5rc4XEvyDJi4IFRdbCvlBBUW9GT9mHaWHbJeDpx4IIZOtedsXXYZc/lI02LJOdMlR93zcoUVdLvB0wHUkf1iB01D4GMp2dzsJKA+T9o3QZoQPhaPDHKnygajQGxkQu9XJZFNbraVSEV1h94KAHJhKbo5GuBxXZREkQT0MRujpO1vM2/gACwNpu/6dhlAZ6ALwBiRY5+pph6EPwowhdY9RoVEvId96aAsAPpFqriQ9ETPiHgEGsMB45EBsnyDfocBvsvzJdRvxgBX+7D3gMt2VK1CH6x4Dpxrx4jiCpccB3HIAPcCtHABSIAQfABbHKFw5qNEuCO3NJwMINOjLwDE/5GIAkzHLWECEOTomx8dRoBIcJpARZ1q0HaFnJywmpdbFORsc6mZMF6REiZxsBAyFRNXiItD5IF1opx21vFGbU6eRZRCvjsXemk+jf/KrjE6XCAB2msEEd/qfznc/qJINSKaU7rK4ltdAxDbGvZp31OswIvDAz6vRhJNRKfMCTebJnsd6g3wFjRci724FjyB3TYIgN8kUYAYXlIQHz8DJn+6islNfzcB+6b0hEq5g5YKdhmgCXlLOl11V5wtwNKu9T8F2ppTxpWLFNV4/p/Huhow3R21p1uPFR0NOhbYlpE4dNnKxxq7+tLxZw4xUycizvr/OHW7WcgNU9EVY3ahxbY0DsYB+Kdum2aLrsgE6tWLF9RqtgjXq7S1iYOpXhk9Ulj7jO5UIgl7t2v9cF+KDmktbaDi6KDuwNhXRpZoPdfxm3VAIxmQzYZg2NyzvGIfoTFeWhagfFGDPWgeF/6cjSl/9M9bNSfRt/wlSemdDZnLdttHKMhSVED2tB94B3APRioeaQVI2/67t4n9qrEEIWvFhw9Fnt89wV0JB+IsU285kZ1ikXzbgJRshL/HUPmkBAF0MswM66izIrCPWMPQkJYnC4sy6R6XQ1dTE3eqOU/aHEdLeehNk28SE1QEW29i20i608dXAACaT7KcG4aUtnaNi2eODLdqEyxzpdtH/g2qH4Q5SPc9SjdmAcXzee2va8BwJoKGAjDX4mgClr+NVnAlK4a5SSIJC37zxMSjLAJc45hIh0EBsrdnDYurZQuPOL414L0yTTxPZjoUvfnjKY8yUTak/PtwBnq7tN0TA076jXgtxYfemj2kN4drQITn7kD1AEBAYUOBOrIAFqq2x0DryOKhgALe2icFNQ8Ey/jwdo9VHoQOEAAPQEBIXBGywyUWCdwB5pHm+kblTu3EQysC2OHaumh2BEfLxoKa6hEBNsbj0GlQk7bhIHe6HpFX3sI+AAg2UcZAapixSCKloLQDZYhQxCn+BWl6JPaSWID+Uida4dszsdPsHBJr/5NeGkY6LgC+AHBMS+cD3VECpk30ZWnh2Cug8s5G32Y2keQNlSTtb1kxUOMcbV0CGrVAl6LmNTMK65VOwhFDD1UHY4aLEAXTwwD93bFNjro25bgWXEoBlkDcCxHdxdBSMLM/5DoBTQ0y1OygA9Wftk+egASniAGeAWWktRn9IAbnc8sAGMQoQAGCkLgQaw94TuaTuKmGnIfQv7qiR/15EjaDUb4GPPmW144kVqJ+qp/MBriFPhY2GCOnDekL7ykbTUVoX4Ltg7ocfCO+ecHyPRm8wbgDiADLEVQpxZ563cuvEywTQUda2dDNKUSXQw4USmdzXtDg+aac9TsWZ37DQ/Z3vr39x3pjxmzYD4LcX1bPvl017B/keS8N6WVlTRrjalGifsOGCaRDeHbkWsRNXnTQP9fhzem+9/Z0Mvz2XGRE4qOEtN/77iE/tyKD+qqVMJNGwG79Ph0hZxlpK3rBztZTwa/HJSUvKJ+RNbhVALVT08PW23TEHmEjpX8hSv3IkhU77IHRMFrD26AlVvG0b6JmWUuj6zXPQ4hOivVoNFav48ZQV9FHjObP4AhryojC+LFqB2xNv9E+1DXfCjVSMIr8EoHddzqdu6n601Jspzwy70DSfM5MmxgPkbAUbvogIEdD0Ky/ghimEVi3FTo08zNKqHOrS2h/cNvUjFbbAfvKyPwC/MyNcytTpYXu44Xkcjor87t3tXjJVFZyN9qi99dwnduuXK/Ake4x0Z/ucyrfWlFwUWhJS1THjey+1etoJNo5zY+HBYTaMsIEsFM7t9dmMEijPHGWyCZ+435wWxQRIi/Aszop0nr61PlCZpdt3LuPopB9DnI8sbIkrzYrqMLlJ7kwznUL8abkYT+wCiw0jLfsJAc5++5pApKxJrXv8rpPyg7be0ZMCl/EvJwEPz1ofUHm706R+wewYurX+yhAPjwjJBksFIFfY1wDTzvC95sDUYqQEub9jNA0qLJuzS/xTlmGnjsQjGCCpys23tKQiHgFayR8ujcCq8Qs9NmSJKgm9Puq5dW5jjomedhXrC/li1ku2i0Bb6D0T3i3IWkqN1FrXKXdWG2QHOru2JAoRnyyIUMp4+vHkz2IKGKx2nwZlMyOt8Rl8sxLFF8zoXeIpQUj9txs7svJnmRXRf73aiXa7qfU55eeJP6aVH2gApSysnNdL3TpNbV4SGYJV4yEHEQlbkR0A9uEt1F3wkROGTNNetJQ7WDUCGkOzVucEz57LGDts0GfrEJt5UvngrGF61WgB60Y3n28EXfUR2cNKYmcKWL6vLw1D417kLdc1bF8NERuRA7LwuqRneWHJqHzg2oeQV8sq6Dfwpues1sjBmkHClFLXnaUajb9ZPyt2YdIjYaO6J+2clcbn06BRSG+3cl0WoCrddRTwV9FgyUAMww1oA08f77B1ta8DUeNgemr3DwYdYU4+y0LcXVR2S85tGGUerZEgMcC0e7awg57NlTM9Jnm2CVYYhd4xxPnc5G2P95iXN8yOzcH8u/5TrM6ojPft1XXpVrbQr4Bbl8/FQhRVzkoOvdFTRa40RdTPbS9BMrvPlHb+0t4ct4RBB8o+pilPT3iC3+85MrjeMB65DUQTOnsuUFEhiJ6StCrMspfS2aisZyWlyPcW5DrSvMcTqOIEXGdMa9eXS6zeJX9t9I2khvmz+tXYLcpjMlbs0NWDeNagJc+BAxNev8MR3OGWW1/Pn6vb6J419MEDIuev2QNDJ1AISlU0++tzm/42k1aaN0nSEUMovB5wOO/DLad0AKqNGfcpKT3JkJz9kc4lIyD2STgjjcXeDId1WrnneiDuByZXm2XOsG/DI67Hk0VszVX4bYsgWvGGGl07nzNZJg2ZNLLbgUek1q00kV7zSM025Vd5uCU+iI8UbepChkpT6JP597sCi9ka7CJBq1XENDaAzcIMs0YSQFkWBL3uvP/cRg4I8jthBho1ci+sj2AHDDBbwhvIxtedbqaY1ainNE9DRJKJyM77OHLeLyWARRopAlecQqjXhubA+on4PfTbyRyGSSWlwShRaLXPM1q7s8bRXJSZRQawZ/+pGji14SuKcYCcT4hvB8c9g34aY5oaYUNZ/ijKLHfGRU/UH0LtQaZdWxDZPKujIbKNSz5KjHGnbc6g/jwskyFBF996/jGU00mJwcl50ke1lXXG2aGkU12RuJxKeSe4s4SKBd7ArsvvpXs12e1AdCZEWqS4IVpk9/UvKrNx9Db4PMulSozVR4K0PGlJTheQjYRfQoGMfTUnn/Gu3j3AhWzCd3Cs3o1HFjmgGU1SwMg9Gok32VIdvVEkU83HCyfUg52UdsJonwtx2RKbFNwwDNQ36Hb95GX88L6Ik6J/+Tx9k4ssdOdnfZTrLYYHGVOFxbM9646bQGsF6aSs22E0e1vxIGix7P7+JsYtMNJqoI2xxatqMknZsAVrHeSQKOvgIXe2+tOK5wUKres+dLKSx1fcLV/u6Z7SX3bX2YLq2yft0+mwUBSJTZLgvwOjV4G0sNQuD1cgHZ8L5tZs6X/5ny54mEwpjhxSuLEWl/SbSRkm6fdJwsr4RSTxcipiGG6A2xRq5dU3bN0G582I3bK3OEqZBTY3VW5Kp7L7MWMiuW4LOBYdjz+77RGb8yyFkKWtx0i0H8QIpSR3UOyOPEOZPJvNconTdDNMzyqgRXqkhtCu91IRx2mV4zcp6BZtA+kVRt/UIcssF2uCmHg+y4aFVvrjLvFesMCbjFvIcRCuXXXBRkxT13hcEEYbWRLyTZancyL5lrddM4+hNP9EeuFrjdcxYfMbwBXa5bwlinKrcy/szOiSj+Mv0mj0lw+It4JELU2mLpZxeAqm6CwDaNQaHy1UP2IA7xdtUc2CwnZc61re6wvPnf3Q2OGC6mesTfj8VtFnl38CAS6yaOXB15crFejP/oC88b35PP1dqaHFBsJILJaLufitvzsUxiXCfJGegn9xYVGjUCAqn9GjjxQ1xiCGHBdood57oayV7Od/0TsYYm2KRt5f5ucgMPn0M6nUplR2kTD3ssgo0ZFGq8m6oHznWNQk1UYPX/wTljqJpdx7lBk04GKptX3kJ8l2BBlwMHFmBvBlrpyxLUUNRBaP/1kNxCmZHA722kCbdTvHVdC1h7+0O6cioU7uBWOY3N0xpqO6JUczOl1udqVvRX+OYxYVClel7jctuvnuCn/mB0QxqDqmP3SDF3BsnuhNxpjMLjfiLBxVfX2371cRZZVwRKlGUAAqt5PEnpgXPJb/FKFax/m0XqJ8ogV7ajJ27fuNm+MTCqCrzTFgL5/coI0jGB7AD1aYlRB2E7nvzcE/+pWzs94Lmh6HsQXiGq5A6SHnhyl+sJI28oNnDOhJxUgabxKM2/HSNw0cBdj0QApI06KnuE7+PUAqch8HveH3Ru5byQ6V7GUUrMhOZVZSE2uZCCc9hPax4CBEprEkPBt5SHqYM4BBD3sMyAlV461kUeXGHj7jJauNIXX9EI5wpQVrs3xMQtQfMS47Jo4kbgT6PECUnoz8Rw5J/NoyOErAOklXfCKY8+AbtZrGOi7D+cyFDoW6EVow+64K8yaSaW2DV4VaQkHe5944ML12QNbrMg9Pt0K3n/MsqDR3dloKUPAVaZwPbngHQSgH//41MRX36BMYGWp0TCjgCo1eERTHgWF16kYB9bODn0Z3GDrLR1jvYeACcrwUPYD3wEOnrkP0JCBeHCiGa62C34KDQ+1efVex1kAkmhAM6KnQoAQgZgkPXHXjvtNI9MMQcbtzHGY0FISBjCYOO5ZQvtvGEIk5jdPJoXUEIwZcOYvrjiFnk+qxzr8AI4nJ4uYruc5U6WrPfiDSOmBocQ8v0FcVe7eJQs+4OtJFL8cjWFi64BymD1WelpCFyjXR7N97pJGcoIQDCt8X1qrXo34J43NiPBY5UO6Qfejx1SImXOiCAdcDBvy7Sz4dlrGeWVQAxHgABZwmIkD5THwnHxZ+45IwRpWNkFCM2yF6IYzAQYN1/7MwXZuRw3NYrAnmOlFLvnos9HaRAJwQPreeb4FPD7AXvLg6w2iAoH0spyzEI9ABwsURTSbxBUyrxU5LOGhyCTX7KX36CLH7pYcozSNTUrSZr3m2ARqcB+JmZx+BRaqGFvvaQ6XEaYG67owAgL6R79lHnrM1VsyLMPjJDdAcW2Q9oWlPdd+sWdwNXcHhOfFrDZJ3yFJhgISoDzBc5HHUhZFoJEddJWSNp71/zWXu+RL8TCfnOdw6fRKzYPraOtD6XWzRpn4zVQBosAh+o9A/rs2JYX75e/g0o+Ms68lTIyeaCxsHkq6YXzeejYqB4QXbebORI3AuDdFyV/kEToKLvzspiaEk3CCtdxcmDRyzd6H3UvNed+DXkPXT6DZQ7VeX5/n7Qh1omeK3BB9smrOakx/67VtT9nFD0IDsOv0cx351MMSl2GHNZqbwJcsBROc97XYFhFmVOM73u8ANAIqhlubQuwyibErGMIPpHYaY2FwKM0nsBDRzWKy/S4ZHN0ZwWWYlhLLcVRLsEFHJR+ym1f6Fzs0NnOF/G4wWlGMVgqal8jgrpQAF8Bjly97BfvCHhOtlXrA6OOgksACX+IDrEeRP+Y5ag8fCxTXIik9rI1UGwFm+bRdaUi3yPl8hzW+HWWolymXlBBs6P0euBsQqd9fJQE0S0mE6H4Fu7IXIQ6TyV1L1NPZZQOfje0VwGM0kYUXShuES7rIr2G1GN0vdRUJprpASwJiS/nQu2MHmyLAII5nXWDClP4Qod6FaSJosZzH/rnO+dHkEqfSwC7KjXWV1LJ0i2OVYOwH+hDUkFZ6QuXTniG6wTxHyslE3tzqsaSOV43m/XN8ogCmmeyOVWoeTmIkhZgCt3ZvRwG7zJwz8hnJExYiOH8f0c4Du2j9ciDULdUmiECYI52YknyVpowzIL9Qul1cSLmZ4k6ziDIkU3049lRX9zYdEIQHchC0B3/mdnDtuG2cEHOCqGt45GeoWz1a/HLiBXzOAMX2UHJXmxGS3E8gdnDViCLwxQEThgFd1KTyGH3BFe4ANAdoxwICPD4pQhGR+9yr4S9ECvA4xGAXALSZOFDCUaKJxIf1AaZLkCumVSTSCLVBxUUxNif6PZycoARW/ENzIp6kG4GM8XLCEqPxI0UcYABYlvwYu+LL9bp8fy3RYe3fq1j01m0E0qaW/ON5Dua6MXxEg9Hc6JqyppXjhbpsWlr5tofguX4rkDt8JmIi7KBJbeY1BNsbeDQH+v+AEvKIgD5morUvdBCiWc8vAR1YBYEdMYIwCcQnWxm1oAEasPZngOThSyxwQHR8+W/XCaPriB89vDwR5YMJJTJLeK3wPW6l/syNDq4glhMJkpTyq6jelHOCdi8fweAQSP97W+NeUoQwCS6CHiBr0Wv1QED5unSZkVUCnX+UC4kA0buuQ/0eRPbU/8sVkq/6ei86TdCzMI2P02T/cFnNgkYv9pJE9V61egq7ZK/0ApF+xz8HZUQI+yTbiHMrOiES2uNDSbhcN02ltVVgWZiGnhmDhHUZQnG1f5weM9TFcPp0M8VV8AqlAMi7APpQHPCaArSN8GG8wfZthEgxP9ZUk7QDwWAkxICzQMnZggx0Gyv4eif8JLMdhyCV5xDzimSmWuX6lY1yNAZ+NguhIBAW+TjVyFv+6ZrQEdSnFsWZfRS0MArIPxe9VTNKhqIp5wk3w+IbwlXMz/PurRCUdr5I3wBP38yH0HhICEBbW1Qkh+blqpAcJNnWRDD6O4iKxQhI9r8cKc0rpmol520M2ArJiAmg7j2QSqLdknY+FTtLgCbRr8IoAROCmLc1c16HSDB9qnhIxjl8zm0nQpklMPj9mF4R08GTrAZSEjw/pAWeu8ZhlbMrwZH6NCcEG249iL5w0GpnnQ920Y57kCf3hocZ9Lc6IF69jG2ynP5GBJjeBhx4E7+Lk46DC1R9DPCk3gNv62CnRXlU/sYoc91QVkOf2RD4HyLBeYxP2HoFfWDgU9jNqTb67cT2DusqZHFTw8E4Uu4kXBS89VIWWuEA9T8b4E60QDS7Xj12NhgtBZVhaLMAlvz29dIYe1ZfIIKNfwbW9pFFWYBnoOKEPYZUBByvfxkqDNqDkXDCxzRM2tqBAZN2V0bpUqCGaFZyPn8A0yBF3BDC9IMBKs8wA8Nlm3m5ATNpwjoQIwPePYkNfHpdM/GQ4ZQWLqjinUXBTiG8MmUbKO/Pc9fqBHjEmlVV3iAnz6+RHZGDQj7AbZhKdcpgOp1sgpIv7TvR4xfodBwAiA74UlJfd7A8Pvth8SEQYxK4ZSaR1rAAtWwg4qvJg4FtKTHfkUwSc2OEvJW5bcWXg49H43JG1wFXLTDingITzuBu6w7EIMvik7wa5Exa9FMIRD92zBnyuAAEBwJ9ZX2KhUpoSNEJjoUtPEWNB1JqYLBGNRdOPFfEaDj3fHUrs2LwBVtR6O2a5DLBOCwBlc0K80fMpI9eCnw864fDOPukC12myiUSB9QSNVCUCSH+FSmmdc2yO6ZiaHVMqksQV1kUDaRqA4XsRuIvFrjJEQRCA32PPOVXAOtj/bDggLfmUx4MLwroOubuw6XHBzHzne994QjAFRgQ10MkB6jdY+MWT+8+AahiVmX4qI+clnpkXsKdQxoVAN+uOFySB2NSLSw+TTX3pGKgAP3gEZ5VnYIChRO1XJqm0Ab8YMMKsRgynrCOFjBr2A7TnkQAYYsBBIAxwIOCH6LmZZHlOg8vRrHRhScx/AJAMnHC7l4gppvrEgsd2qvihlGwTenFxA9r7BHkU5XO8MABGttzfEugVzGf6Nmno6q9kSFBPw9zzhWAyxfBCR/h+CDNtXZyIPz0vJQS/yIVU0rIxBaGyLqDoXOSQ43/JcyEWyN6g97tQvZkQpWwb54/pE6PQnsrptadDsAUysqMbL9kRDfoEy3dglEjBfza/Ftqy9IUNrlEcGb+cp2FmU54YaIfFUAahXQqm1KBVjbSJAbcwtUtwrgg8WAJs9rGsxshDC/4lhULphHec9eAb0nShEj0V9w4J1phe8Y4QIajDbIErWRCLT68Q4HDsEQF7jqZM4kVxWtHnVLD7nhrKZ7UehgUqlbxL5NID0sGKfkckzsZVH1QYPUOodR1odl4yGSa3lIsOEz8m68f2KFMqgmiXCfkp1rVNL0ru6y+vZyp6l8hGY0+yuk2ooan+2b0Tkl2PMgMGHU/TUN8W7BDKc1rg9j7Jl4qtMGk860vlDd76vAgXWtx5sYo6kZ88myv24MYsQ2og4e6h1wwW1373p3j8HHs7jpjmbnB+DkP0AcvvPX+smzDx+d9u7UDkbtfZeGM8c/TwVRd8CgAPftgLR/11As3uYMerIV0+bVK7kKyN3GdTr0BOd9x+wfjcxK0ZleOCFHG6fgBLoHg7B++ZT0216jhX4qclEnb/86YHFDJYOeAOyAHLWUmdwHMFee18A1j6Fp8iGN9kDpy6poCG1xc8y/1zb/o7T0zxyMYV14v/x8yJtoRFTow3CLVQR9TbvPiE0L0cXajAxY9hLd1uSbXVIGwYZQ/53AXkLJ5CFQeqVoBfnz7g0bZ3nxxcnpWksQzlGcYTmJiQesX4BKGADTpnSyOfBZ4lRYAvxsAVJ9by0ZWr++SNEfXL4cJdldhQRHPelLextw96amzEC3R1YWHhJAF2ABsJhkm62WNMzl9qbifhgNHm8ELXkllYQclJI4wQz3zP4G3C/8qN18tk5SfokKx0BF0pP5q/DnBpzkLdqjZ2d8Qii9hyCXAtg3l8yDNsjRxTXza0vapKMlEAHt69M31pJiHkB+POdHDEU/2weHGJBW63ulGF9fgLACr8MMBjAtcLv5t5L9at1DWDUmViG34VgHwODCBw6VcUdooY+8qdZ51RNQLMf2fBW1qugZWmtKyav+lojvnEl98u9P/Qr38FgoEwnwh4xu65SRwaqNfo+z2kIsnUBnAGDpF4z6RyY8LrRz7agas4S8JGocQ93FHenmvq38cyhi94FHJRmco0uQcAGk9OgL5LSuA5CmGZiKds0keTWq4WcPrph/dZr/Ga1JcP+3d6X27x5Ef+TPF2gSneMFNhPE1HGkw06tX6C8CUQqEd1xRwHe7MxiazMotCQzWgCbSe7D1oxUXy9wQX/3uV+UTh9ACGl2sCPagDymQAAB6rplXVFVy4O8VGafnygIjlDzOhfCAWM+G+6u6R9+3R3dg9EfiqMjTyYJoLlxuwwpyJnjo2BsciYsSlnJvAxAqIUwFvnmABEkEAtKIAIlFL+BrNF1bHXZJ18xgJcBwFgAzm+VbYBy65woCBSn+WIwe+XAM/tlnZlW8MfK5kiutKyweapQsL+m83d0+l3BkZBOhyPcziHjr5sCSE0uNBCKJCM87yL3w8a/XtnWZEyV3Y5i2y4Z/gkTIu/XMNTnliVN6OfTn2/XNhvEK5tc+Xn8CrODdbwoguJnmLcsWBYWWVpUz812uo11DaT+hxhyq+HGsi7EAAgFvBfK53kTEAZ2b3/V5P4pfk1AhniAUyU1zL4Vp7h9cq6mJS+gCFSEUp1XOOafeSd+c3LPesnobriaru7kU+nvQ1+liiaFMVs8Fu0G5DpYgFUssgDdtdYEvyRZZkeNvY+GsO8Sw0oGXdDHvxqy6vhEVh0fjBYPMWYsvENUo9chWyK8dsXpk9hJma7S9jLpSTSslIEFN09bL3PzMxYaTk1KP/B/DLkYjAw6Ofc2Zk9m8mGBWhY0dptmLoAdZ+OkpdUVGlA4QbOJ2hLNSrEnAfmobYAEcFJ4zZBBgp/Z59CiUYNZKNtYcEjGYo/yKLSigNRXsUPbGswMEjZgnMmM43Xp0sWYLxa7cfkDVDtOD+A2GLmOaZMH0QZbwqe7ahrjIeC42dADMwRw1iGWqku/xpNBsIjSgUbztjGzsNl1JCLYncGRy3y6LWj9HgoPdSjXnVw7eUWPRZrDZ019r8y/7s9UPWBSL3OacIPF7d3XOTdll9WvH1fflSfBa9nsuU0PuW/GMQlX6vqmG/M4+B+7c5hKZXCb5Kk/qEo7joHGNGnOw8CRdgJQCTo0msnmKmdWuDzxjqwLJFgOXDjLmeG9wNfVP/BxtD49mxBCxBJrlOGNHds/gUFaDXzN884Ti3eEYEZjZx29OOXWB7jlvIFXuh6MdVaGEj1v4/SopUVyvhMbLItOvQxl0ePvZL6QIp4o0j+Ufds8xcYEQUgfEz0x24HxVrn6xgnazR0TEyL8rYs3RkeVcJB5axPqGDMBN6mGabuYlNKb7JoMQXW4T49Fi8gYnDFhVSd0zyrmnwWsg7mQLSNK2aWRnpJ2Yf1kAbyziTYB0KKyzMVw4NwmlmJlfWLo7XUz5lQudwZ+K4tV1Cs16zunTJaOEkx2lFEsJEb5lRM5NBlMK1TDl4p3qhSRLDTcX5syQDJ8Cs4HhuIebnBrqgNyzBo9zm6OXUuWP0A0Mv2/h61ETlJp6U74lOG6I/Ho3yJNaKcx7KAp0VD29Zd9ZjADdSHFSsjpIRAEFHgKVnbvFcCBWb4PCLXq0jBJnbgNcUPp7kn1IIVTKWJd0I0pZZEvp1vCbwvdCwdHiw+abcV3VH8Ga9Q0CPlrtBTSjEqZHagbCdox+2QHIqDLBjP9KWNlhamjtwRGub/M67o02G1fiz/9RiS3Ua3m8RkuTIbtGbF+izH5S9wTdMhds2VqXqaEEe934CvvvZBuQ47fCnyQBc4lwutI87DGlB5rN5sXkoHEU5MWrDZnrfxPiz60fcZ6i+vwtYh87Ty4j7qTZjgsBl82LKukPsroVSq2kIJzMHwmLJFK7OvgD3OoGcqzH5/ayGYT+ibAX5bGv0ICY+7J5ieP3wrO2WVWesQeMJj9TK0QJBfwUNu3PcjZ9AVbi5MLgQESeb4ga2KXneRC+Wd5qP6LAM7qkPz7dA7Z9I/V5mDRYzAK0/PorZ3DCh4xSvKQdc0122J+4ou4t3EWS+/mHMM708grzQU78L0aE3j98aa4iS0wiY8hGe8lYQqB5mtcG4X8ye6fxdTq5YhN+eYXvZqu2cts0aQKC+s/PJuE4pGTKwuHXfaepAc6dl5VS7PBBkcNgEtCr5KJmR6ggHmi5JvqWisFN5IX1iGuIUG///wSYtzntnu/j1jCJAduLK/hbCqupXkJYLVzmqqts5hPb31pIJTKpqVNKWbG87RXVza89wd6kqqCzQkNqM62f6CcczkEDNtzGOriqtqdReuTfs6a8vtCAxo/7AztbHOYFTm2UOvDWMdOxkL6FQDEqHj1DiV9mcIv/HeA/JGprRpps2TnaUfbGh/daqlLrzy50mRe/TJQbHRL/l1XfklI8JnXB2GqDkmDCprL/oD71dpHsvprSi8g1SEY2HxHvi+YTVBwNdZVNIlakYw5hrlCts3lYJk7AFokCZwIzeMmQFbMMSUz9fTguNmkWK/CuTkqGY4VH+KEdp31XNtOLINy0oM9JWyTeAQA7astIoyY65uzUBQ1PK+sr/ambTBo+2m27zaLmavK8Y2roqKbyOmdaZLzc9EHW9/TFsIjuy82bPTP2mNjpNVVBeoRtUuawKy2fphUAVGZjdvrAlR6v9EsDfDDXTJgw7neh/yMsZK7zyGh9beyRTZWCpYmzYEIjOtHt+I9W7srlKddm6QR8PJ95V3aYHUPEwgPEAVAq3ISRP7TU4yrPIUPCZteK6LnFf4PTvVKJq4f7em9AzMiaK1XdAnYlt9VRBWc0Qdo7xnlhcwBlm/Xf9MveK2mmB+LR/FtvvFAVbcV2y1DsUgtdp3gU41vVJw6ndz+Mb7CEoIDWnmx5ialaIjOwQGEktZYh4+XHNSZC1WMS8RcGafaI3oxbMKQIOpI2r4EUbI2qv7TBiPAyZMm/cKpcHmfuoYnZ6KRAHpP84X/LF0tIehR+bAoUqJ6zGcUTG/RdveZ08dgD2nra8RC2g9FJDk9YLgyGGVmFgJxNHG6B/XY31aNB7CHDqMpHaJmPmXE6eg/wWHBbuYQxKVoLS055E/CRqz6zfn34f8v5D+cyozpVGDCVLBC7mnDbyC/kgbx+7W/iZqzXTUhXFJLUdbVhElUYuiECHQjC/pENeujb5psvLlR+avRlGofuanq7I/BySkgAqHw/bG5+S4Bnh/eMt8oIH7FKgzLTQIaRuz6ppmlADCuPd6cxtR6QeKyCBZHfz/CU6IYQsxCuTeQKOyO59hac7XcpzeFOUsdTNjfBZeQUQP4+MHQajKWqLZX4amw6xNQghmm60t9nvDI6wTN67u6XN2dWLhzq1yAXZQDNSHOEjzjdhjfMTHqYwBYxctyviV0A43QbV1BKhVgfACdKK2YDUzDgXG67bu+xko7K7tw4W0c6vW5ppoPPNeZ5dcypTwUau6LHeu8P0EkV+EvpXETqOrGNff1Bov85RmYCygZDTxAL6zPOg5roBEOxOiQ/Scuv4H5gB7lhcgCp8wD9kMHqCbVr9UOWMKosfZbcJ5HQoRVIE0ALomA4kriNNdZ39A4YLggZuVd4KRMOA1xxTDg0qrl75ecA+2lIAfRNCsUf3kWxn6Nm6ja/qIoZh2onOGWIE+mgCKAyMFKkqsLWhcnKMCehvMAQIp05UtQBpWchk2ljY4SAQGCfZS3fGoU4drsx9rYc1uYwgh9Z4QJ9V7MpbsNVOmBSe/lhkm7q/IoalSTxYdrej1TjxSSNkYUCWV58M8FrGl0TFoyiPgp6EQKUgikcK2ydAUOnEWyhgz4b6iowN+ASTuabVIfaCKyeVGmrwOgEPDmjiUMEcfDhqL8D1yZDWJBCbWgLfGyN8AGEYcVFVXXRAWjWzvYiER2jC+zQz1piP3AHSTh+gBTOpFCyQzlRkHhYEARKJEakXA62Qw1DSARoCOrRZdiAqJzkPlWZX39dgEHRN8noiBUK9ivAUAAIcZKeBxkWrhBBIwTSDpoEnP3e/1AKa5YBAaDPDifqcEiIFb3tCT9DZuiUQBtBOC7bJt6tXZiK6vIAtyS3FUrhrvrFWvAYwYXHVY4O5EU5/l4KotUvHjxrmEnm2+derD819/ABSngSqN7vKtp/CNk4b61aPuhV4AwTb3qTgVA48AOQzrjqzvivTe38JrG0d/XB4EJCUZJwftlw3s8Ov4f/DogBxOpmlS64c1mCYimxaLS4iIw94yzvXcniRpJI8y291w3j4BbZOKl1Zw4cJg8bCTQ1wh5GIdLp4OaYPjyy/ikhrM4BLndU/04dUHs+957QVHPOK2QLilGnvfT79PRSnRMAT5YICB4UOLkKBqGMoBJVoY/nUBKqAZYEEw0T+DUHkEljCXOb04v17wMHzJv0ZWV2UPtR4K9Xqj9Gzz4c4qXmEuyBj0hZvz02wym1thhgYuqOIZ1AKScABTRCgfCbhZZiTTXSxTIEcRwVLiUOBOIywPCuATI+x72JgP9Upv3JMtjQGF+F0fWMBtRJkHOs2Xu7IF1AImgPTX5wg4uEQw+1G/vmpdMi2J7dv+PQijD4Je1LHgpoAhUhwftNnOpDyrG2Oh7YEMrW+YBIuU5xGJTmhhcM/eHN2itxAH1k88M45K++orr4ufeifJPW9szZoEjzjrdnz7Hw6SEx2wyWscsaGfIKqS0vCCITP2iyIPK7RmoJZXytHfQbZUA28sFs7WMJs1BsZsJTrPcuQzErO/Rr5gKdnJG27U6Of9QdvXIYpD2GHFPi8ZCyCiZCqZDMKb8ZDSHtI5GD15aAPQedPMgQh1sVTMHldWRGLEwDTqBpMXHqWtBOaYFvmkcAAiZGFyBrhjggcD09yTPhd88wtlxjCp9xsENo7KaAHWrq8oDnH8AgmsKOIPhKGAABwd/AT8OsDAUASiwNRUrW05TWsp18qm/f1WZhdMUONkliUtNAP2ThkhsKeIW3/whU/TQeInEAdqDIQ1bM3KUTkwuwxs3F92GWw80TBM5tDkrAaFRfP8vm2MCE1JrFuxBkxOcv8gAetUgigBQ9Hctkb7TVuk4hfTZ5HMF/H7qnrjaDFEBP4lzlKVtzkS7dQLzKV9qNLmiwCu3rQveS73+a/acNhklNPprBLP+a8DMQUq9JfuzY4U0/YlDEkyVcxTlcZSt3klauXNf/94ekYZ9QKOaS04pdvT6LByrhPy6Q5qptg1VvJgdQ5mbZlV++em5xbQu4IRuoCjYLOZzFjwi0D62FzXEqmFt2vGGLh85+FpKyblqV9LOV+Ag6NbymyO2wBExp0uyf/sTfBW3b8EY3PGIWm+s6B8YkzHoWtlVT2FBjnaIdyqQHGU7bCUOtmdevEETQ3ACRtKPaO8xDjtCki0AWORcnIhLotPtEIcA9Bk1/MATMzZyyDeQ/5pJTZ4mrkxMqzgR2GoDYUgfe7a1RhNsJBjkaacRaQ5T+tLbF0Ikr+lJVWGrB0wxeEPngFUluhDTvBhzLoYwRYJkzbPWDx3TClJgM2SlRzi4GObrLdKYCN2KLucB2V6aakxgNjUwMcN+jPkJhvxjBnJzwISti2AYJvhtOzHV65iY4UXtUNGTD6JJqU5P0BcR1v9VhyaJa18bxkxaWkVRc0JL1A/KVE0SKeWq2kcyEOGvQGtC2gP8TX6ah9HGxl0sKk8VWaf0gL/IxkAE58fK5xZZl92uxMNp5UWQZTOzmqE9mVg4zjFZdspdc8OtckJ4Jw1ajbnLinJUX+KJA7gtNr0KAxa4PPfblMhjSSBNaGAkSYVNwoamPCjeLnMGOcByWDiNPQMMrM/faXpHnnAEgCcGk6cjgLSJ6bpBSmfpYfEfzjH+VfDqUp2MkgAe1lBw3Cf5E9BLodLM12gdvmE+oBkCQQo/XBQ9rRg4AsQViNLe2Ml2gThtmYHHHa0RS1v814rTkWIKE8QA/0O8QCDhWrFD+DQgGTPO98oZrCxbeGBFvOW9CUU6dliPuSl6yBE2uisCxcrA83Jim/j2QowvZhDS5RBu/MFf7JbG6m/90yXJBAaWQ8E9gqyUrq6v3N850zVZNkr4xU43dWkduMq1ji5WBuhCuS3ouDoHZhRxzb2EfODZ5QL5IdSs3+i0KhKw/l39M5mgPbvK65La+8JtCFnVhMp7tkB270l36xlD0WHqTavyGeiYt0orGVUrbJhXAkjShcT+LF40gTmWxsOmO9GC+Kn2Ki8QN+KDmL4VJzAi5yNfhluw18ry4BodhsFLA8pdGMK9vftjHI6ed9rAnQ7/+/Ehq3UDRxAWDW5ka+zhl5g6oHG0lGyYaOm56ZlwoEgLJF/Wp0hjgn85QameU3tRRQZZcnBeX+B3LWEgB3pPBgWCyCBKVR4spOqL3amkHhLCCQBkKQAfO3EfsLqHuKb/qwrIr7GSisDUP0TFNtfAmcjWDrIQN+CoHRAA4UYBgiwBm1/OFVR5yRCnMp8WcAWWMA8+JrQyccKtgOgExHDphiovUVdaOBe4vJQ1N0Qc4no7F1wPD6xs5Lk2N70Kvc7fGnQ2YVLOdcqXdDCiJH745tLWs1YkvApqBsNoHGj4FojJFtYoKcFQYvh8hDqida1YHt2SI9IMkipN14JGyfBpu6EjzmZiuiFctPOTMkKW1cngzNuvz0xoGLLZBdjcuAMlFypnTI75CCb4R/IFximy5zf8ye8EKk43MiqihPpsA61Vl01AUQXnSwpfyjVgHs9eJblwh2Fp+0p0UGJOCz/NkepqrRJUNh9Peh9HAMG+O7taOBM4YML/Wp2ZdJytd6grSNVUvVnaMAagWGXH2e0o0pDVIipNGC7Qcrc2cCOEc+kLrwapaU+yKu74GR68bjnLHpbwl0zM2eSQvboVlm2/fgCAuUR4cjz7MmdYDP2iTiNE0Q2tJdIG3BlMulIZKgkpMxJxLuGkAoqhbT5hT6h1IyW8XqlY7zeVexOwz4vm1psQdckWfQMlxGMW8oNO1j+2REQkTtF99k5we79gOS39IdzTWCrOlDqTw4ysR49LoLsSUQFPzaU0VkFaUL3cBoZ90CYONEORIvteYZxit5wioapysbW9IdSWCKJowQ3XsLlDIvEnrfjAb+2SS72XlvCSKnWxTwUL+QPDcz7KAKMZ4nnuchYIvRTG/636yNSG4AYwI+aI2EQtv8zzmADQHTuB/AEC4kDvuxNNIv6LRhmDM1q1aphfGl3cO65bWSHlOqaoxZYF7bvDsvDr6fOSYkO6ub1bvA0Mx9sN/pe2bRcv76j6ooipIsUx3/4cMHFK2AZG+kXxf4mB0FfWKBYp2jOs+rSQHMKSpEh4yP+OYxL2h2DUCTRlimYqRQIjarOter4xSWq7qlunw3Frf2v0DfyrhQB9YgEgXFkynbWEo2hGEBKA3QSklETS6iQAIGEAuUCQSpt06UfpPNmipRqcHGrfCKVCgOAtCEqAJaRIheGKBDgTqjo4CQYKI4UfomYdIhhszkeeQfHtgxhR5648YwVNjbc93TTlDnJVkNYhgPHYzmG+GOVtk34LfylFsdolvE6fV/0yxXoJNWAoFgwELnSXAQUwYfoCaja4PVFVEFf5N1LvL4YnK8AkKuVAT3aow3+QK3AASdflABjAdAKaXQI9JG0FC5hMXuhtDWMLLJJfkPFPdyaBYSvUAcR4A2IMAWDCKTkV0O8EHBkWG0JvyZAmQxqu58y38Pho5SeB83vG0bzJVNEF3qzdKYMiJ3oicwoyQB+1hhAhpC8MLyAL9AAkuq9AeZ3FR6K6xd+/V8QnDI57G3EyGilS4yaYwtymalYNplD4nCUFyafmuWhq6QXMIsln2lfi9d745e9VvK0VUyqVKpgTFt+TjA8GWxINiJnaObwp+kUJZEvRSVa2kk6FOMvwf7GqOuzV5N991Oj6PCBszurO0AUWbaBu2saF1gl4KVmJ69wlGOFp8Il4wBCpwwEtZxLa1AdXkok3uM2NLNv3osznXOWN8/zmfBswjRmjg4IQxC+/YXWKw1q5ZM/i9G6RTY8OKdtJxyx45ZKX+LHP5L5zozx/Z1mTP7zS/Eg3MtiyX1KH8LAu1O4YNFS9x9fcc6sqPTY36DidfLZWJVYuFcJRSvL167QsZRz/n/1sw26DCsRNkgtJEygufZX6c8KWhuH9L1TB5PI8XPw6nn9kLq7peCiBgcVNZIN4yZ9zjymeKSCPsYgzNh3dmoCujIFJCVL2ge1PxE5B4UiFOnV59LI2rP7MzOkpNM8b5yIso0wMaMOndbAadRUzyb56CRPm8WiedV2LTP7l8MdJK2BlTgEwCWjFJRr4vJi/xCNOBXN69UNatX2nWJCJ48mBSu07h2ZOe34Bh8ZGgi6ZDx3VTRVB1La6Puy/RBJ9DEN751DoKo4HNL1w4C9d039KBvD5nWKO8JHTdS5omQimLuOslKn4FlAk2UcRBBbZHUuAr3whb0sLeRKixagfqIXg4Lu2xeBYQYVkbv4p/6wP7vHTBew8BVByAurH+g2TU+dY8I9UUXbWeeMcksz9raNJwR3dZpeBZHOSARjGij3Ihh9OQl2+F1nWIm0motFRVWIDrUzTbKYMVrbIS2WL4242zey3ZOdo5IxSXXqhlA9QJq9JuH5rBRm0yd/o5b4WMe8VmXT93KOG3bqj9kmfYJXIo3gz6adjzVWlqggJtE2VbABUtqfi8Mwuabe/cSi3Ob5MGQZeAVkb8G/h99PfbUUFSxtn1yvGvwvZtfBxpIP/efZb5lgamVVKH8pz7VULepr/9FZFMB8ehUiGbMoZz5IplnMd/T0gLHaqjl++7RjXW5+0/6OP/S0UwNN0guOtUz8ZV5X+PmUuVLAdTdfX+v3aj2S6HfsvYbvhFpa6NONT5OMCBtq4XGLVK1U+tfgd5bMUP/VQyT48v8s65dBfnMNYbqFiSdjka4Nv5yYQNEeMmC7PXhIscFceQELYtzedvXx+FQoIv6vn/PRVKc/EHyALjEn915YR6bY0oIvxr942N5hVh87mbq7TAaAk2hgOxNABQIYqn2xYmFywiFtyrD3tx6VWdxeFbFJQ7bcS7PeTUdKnlWukynGPz0vYZUCRUevVG+qCKV6374Bl0Eb7sg1kNpsctvO+6yb2t4PBrP0BNulMP/QE5jpK2iKhg1U6IJI17R+g0eYkW85pK0b+UmHGeBG6dXefAUPK5WNIZim3wh1fWQwN8+UNgyC6eC0vLuS2poJ/jGZG+2N7k71fye/+MehP0zA8waWHQX0rUCFlJIRVaWoNVFljUOnaINrbOfifpo5NeaMbd/XJA2f2JhPHcfHN9NYyUhkgHSp7mAqhap7WrP+nxO3mAUKnSJ7HzP9R3ISwu4a++AC0b4ZAjUJOoVgOX2MP19r6GlraTlVlOWw0g6jxndW+KaMGV9bDVbG5dG2VcW8+8NjWMxRnTgkkeDjU8HRrK+i37hB0Qt/pDzjsvIT800X8f2kmfyOWEZTTNyCvx9KfHxKu8YZcSP71iZ/9curgd7lo3Iswf/RLfKR0Hp5BefDyG7oepZ57SYy+/BoAbIik6cqtdtK4WYZL529rK59LTbjV/M/muiGwfBncqu5ZyELU4g2oNK95NFqHN0ORSATzorIMh4VmTa6vGFC65lL5KVVQudAxZfi/fbJFSpehSsfy4sbWt8NbSKQf+UqyoeXocZsbx5N9rXUhQN10xv1o9iq1gnH0D5GjdDuMq6e9QViE5Hvo8O0UVmQSWN454Ca6cxzNNta5+kznXIBHVG+aKMeGrZ8wkvgjMq5LLHMf5zJ9aTdAXYS/JkqClINGgjFRFhgDRTZ4cD0RFeaPNsT4rL2n0DQABo75tGRLcUxe1J9XGq44M/zsJig4iNwNNIGiM4rYWOnrYJy+i4cwll30OnSs+stjx1vlh70EdX7rgoiReHmg1SdWdVm98S7hSAn26/1WWhodgbGms6AyAi5+vTyjwQikFAb+77RL6QbkPYQL7s/Ha6v1SsUyPcRgJ571r7XELFEUAcjnnE8kVqCgZgUtCWedz6r2sS2gPBF+hf8X1Az/WXDCEeNCaSBEujpmB7HP1huyBd95MwRVSeZAz3tBchYC7XbaR764Kn+JkomJRix8cnGYUawMGrTLT/jFSCVGRWIxuRAElOG4uAtPomk+cKslwFemg464LbvvnjvmPWQYR1iFBLKDspSxm075q7Ggr8Qkm3PYAX749ayZv6CHbxE8Z19EX9jVqv1CAYcaMiEHM+nZ0E2o98D0lKQc8lgbOrp4j83++8w4T4s+DNp4HQIpG8Sabx6VQ0kixALIzuqxrU3qIREMtWyCSWtmMm/2/PSAwA2gmmroIISyyJhV8qBsBoPpO2qkFnnaFkOOewNsm9q5DN0Fse/1k/1AFHOer1mj5ZYdGwYnNdlWo5wJwhMuBLMulQWqx3D2bd6xPIdsoDixG5JM5XRRnQOv//2GNfmlwNCZBbNtAsrOGgBqmIbcBMwDP1aof/fQoOeqIvQtLpitDIh0kaXnvA36IFtYD81LxJrBtvqD9cb7vK3VCsouWmsN5ytCI2VOAOTl0co/BWckB7C+WMHuEPFbmV02Imgr9uXibYexDFaQy6P8NXGrycTmnqG2b+mLFcbVJemxTQwxLkU2aRFh5DlBke2TzQo7hptxEFL7FHx6WYROitWCBmo0G54dNziDnO97J6s4hbZF4I9CNEct6B9aCsZZcoCfvTAesoPi4GmYKANisLSkW8pzYys/4trR5LHzDDIg0rMp4un18wBtMGrPJ+4ccaPtIMXgxmw5Kqon+/igTYed5n+VFrI41zwqviAMC1xCYqrwq6ZQXoeOpMlxOTDVCm6qwwnDJHFVRp/MAr3oKioj6NlTgB0SaEsRWmBJPmq/yNQxFIVHyMZ0pWzgDGi9ZHYxK0YdbKzY8o5lL6q6S75CeUFuk03GHgP0J3jsq+RfPc/0pQxqFKrQpTBa9giFrIpLTzr3mrhdSBTC3sUCAWIxbLg8ERop5qgQ3RSw4IthLdpym5xzhe8Mr3VMIIeWHq3WsiQnrkDd3A8XIE3aSrH058BtiajBEiHpk4ZjKx5eBQy2Tv6ALd2maVsi7QCPQA7PnFHsiLB5PaQNYmsyHeNwktuFIrKzbaAEpUDJfF9GbNy/ZnTEreIOSlU1Uhh8UoaOISOjbwYKADTxCvtxY2WRuvKYP50rEFGYO2AHwUSTUEDz6R3dYLE5N4dpzhxRPQHrqfIM1TI5n5C5yeYLwd85monLvVO2uaqghAKzU8AkTZhzsyrtlZsAkuUTHDl25okDvITvumSTGDUhqyCp7ewaEY27lhhDUynC7Iwi0zZD5n5UXzWGSjYktwvdtli0+AwLLVSZIKPNc2sFj+gC3/KGKvS/ld4Czy91yuPwt2/1Yw2EKvkJpp7qUjU4Cd5mqPxkAHpMHSk4iYDogNKqUXdiFHu9DZ9SQtLwPdC/BLHw1qXc0T2zpgXFnPla0CEviTY8kpGkLY6+YtaVFAZzH4WYCg1qRAY7NnWZqBgoL6kTtn5tt7L2/3ZEK12yZ74ApA00SH2tdUB2k+/IIBwRNbuOyUNGhLgICm2nTdAicM4JqjRg8Mz90VJYLTwOOJgznGSceHtuz/QytIS5TfvRKXBw6R2pwVCUBqbGUpoUmD0egPIokBSDrq7Wmo54yRKo+ACMaewMSSW1ElmWHh9g80F8xz+T3oap8GHNxySF5uuFhmnjhsILOoEAW4yp0s7g30ss5cgHkQUWeTIWNz+JtrFi+cEeXcXZm5rhHv7NAgWObETzVfAopJeBhQTi62OHl35+WlVBEAWnm2SfFhmGWRq0ogQ0DtViHL1mKHTAcB0WkRbzXEXHGX6DRoSfpWLi16C/fBheQBf/QAlQwIbzdDoKkC9NIe4CMCCALE4FLvOnD7ZYrrQMA+6whFcVAig4mF0dGaHR1wmGNIer+FqXBmg84ALoFgEsJFgE1A8QWoQh6vHFsYPgzuovIrBoghlr5kusItpf0IB4piPewm/r/7aEO0hbz1+fkKelykvk3ArT4jh3PdYP/ETAduOAeb8RKF25pRKFNKqQJMmcXaDoS0u4lXeC6g5b+SRcJvYfkv5N2gjwYwhtJ3UxOpeAL9hRmB3Bx26G3eu1yStp8AeWztlT6wgc6i5sC4AT+wUT3eJQ1XRI5rMPV62apeBEFKhgXqeVSRmzkNtiMPH/1anoizT/XI8IzaYx8BYQ2sgPrw9WjBp6gBSjUpDY2mZHWxvmOR0/EVRsouJlNZyswoxzt9zbP1Yv8p7OxzbxkX+ZsEW75BDb4Ja29eHSU6Rl9p1C9pr2sh8D1WGNuD9awAOZJCeAjsYAzau4UgsncCYlLTmSrXoGc3zTMVAAQeITVbcfOC4EsoemPEFLjgvkecig1RdlLS0GA9dublOLWlO+p3ysd4R0rFO+Agx24CLemQZm8Gripm1bcFCQRBv4v0/TfyfZnXzgvSeVtglusGCVnHur+9FF2w3RALvFBTBFBS6ASy7YqBuI24xUS4L92bgkVtGB7/Gs2UrTgoILHNQ1RXFQHgDkOQ7/1murNQbw0i5NKeh4MuvQfqIAWDCxwwDxWfpSdg8E6lrmFnRXz15EswZkrLiU4f/2R8yXOdmsGTwIafEFaFqe2aa8f2lus4vEV06/vbXMaq/AFVwUHwlDd9FEZKGNmCISB13hO4JuAFxQ8tD3pQoUIydI8axPvgKrv9zpxuDMTGuphUB95nrkYuQIgBp+jc2mC5jmLNBQHJeBNBeTPT0jhW1iQL454DFGPCDEBY7jn3KYhr3LkNzb2YRuHvLWRhoAzWjdOoJel4xAxVQYDv5Amdd+KCm4EsbcMGi9rX0A4+n/ww+XpQOtFJD53P/RgBJ7UoVzZENEQGw2B1mhf7J6XlkMeAaxibPwkZ6TIQjQNFdqE7IDkJRoAKSD5FvfUvgEeo1Fh/dB66Kg52FRJPjzRtQoiyfiE67lqziu0idPmr9SbRgyjLyziIJ8nU+u6oJD9WkaI5sCFvnjArMap+igkExIles+lpWqUSmspb57pTU2MQmz2CvGQMIQeV4y6rTYw16DOEyPIeK+xCRnipRE6UCTsSXouKwD3SkhU8bBY1ZzR0s4yInEP8boY7kFDDqUxH3O7yXRz1qMqsDGGq1lDGlPzTed+tRCzPORzhtjZiTUnGpC9VVuW7jVP3aALMOIuZWJHL2CoA2G+9X8VB8c2SmUtPsNONSZiIG0E30AoN/YJV+QbZEGWdFqTevHyRgAHveUpf6Fokh4e9cOKUR5VYwas/Nl9zfKPk8VSMFQd+7ABu67wqIQDTR6Axxq1zwa3pXR0XxT8wWlDl7RedHpcFLHeDXSBfdj9wYJKES9cBaJq6L+cc1+oeH3BDmGQ3YmNxcEGb1Bz70wL5BFZTWnDfAusCF4CW76RJKAI/gwG/GDEqkR0xYABrdn8egGuYFACIHsNVzWOH+BlCiIqBPNAR45m02grKhOIyGuepCDpNOQmJh9t2AtDTQY2iC8DPiHc5CkTUEpgR0nIQhTMIgFglwgfzJMpQ/AQZQqn3NZiah/xaFQ6GT+DIwhM6T//oVvXlnGKY/oLi1xNga8bnBIqqKG3knUTLcROUb3XPDWyIq4F6t34ARcn8TYlPEsI4C1QbnEaxmtseP5TiR9+pXf8hkuC8xsdLOdWTKaOIpTzRcbBdQITnRyLkfapPsxg83XuJp586kaqaFQ47SYp/fI/m9r+5++lpMXzYMQXtE0H7DXJS97S+QWSA3nkQ//CgBy4oRx6HvAARn+uNbwOjFgMH4ZnXrWCFifJ3o+C3us1vw8nHHtT4X/Ha/MSjAo9DGcqk2534fhdWG0zHytOONQxY8FTKxb4PqhSzThFwlVUgSnBtD8eVEDgx4xeqc7oRxvkXYQgfWFFtkKKRp7pykDMejKGOE7QAWuklBpIAN669hPRQzPJbvgJ9fxygBX+NBAFoTab/8R68tACmT0kMXFKGAhnoABv+bwCSpbPV8xxpbQXkdQIIsELdBD6yJSS7JEIc5SNSeb3I1+RSd399lw4ywWaHJ0+PmbxCUDZzipwXJycBnLL/nIELmnVI/2nngrpHaSdx45UzQlmL2JlrddNet5XI/O9WgRjOSP+bA4237aXg6pn4q07syBUJWoz2dXBj3N44+p7jX9AB87dgZF/EBrmx/jPOl/ZoiIXO4PA0fbMxh0K0xEaiYgYhH+1oRzK/9g5T2dZQESt71PWYEnVppR5urm42KznmvHlcfQjAcOGf+P+nNb6zE7PwFefO2QP7EUbo5R4iwQGgOBKEcl2iRxMHWfXZ0rfhkS50CeQ3c/s9AE3oRcjxLKdjKbdgZSZoHudnHDEjxiOh7BEwtMXwm86BtwdPSL1yvEYaZeEftRz5tbRpBZM4Nh1aUrwxkX7ngVcvQl8TbbdINyqEdbcCPGZDj76gtiuv8QCEoi2sc4WZutPxJfJ1xky54BwxlIPqK4LCE7oC7h6Ic2w5lkZQ3X7df2FblXkLgiPBcm0xWWJGKuiFN6i+THRzQvVMgUYASyk+utdzlTQjS66EL7o8u4yBoXQXtzThZaWAhQ0C4guhSHqdy+c28geZZJIjGuwLqcEyAxBeh448phGdDO9EuZWEh4uQwAwELnLRgFVoG45M0UtxfwQcl2Uae6K5crUc+RSnlPrGTdwS6CFIgoh5mMs2mE9IoEhQAb625ZBCILAvcuUQ0JRZ5LosyEEYDfXMlmLHDyF98askXnNO+RTiLTjAJsl0zipXdGyZ4zk+VDpnErm9VmdZw5F+UigEFQAUQoPXKUvci4AZ1LEnP2yeOGpZG2XbANUwUH3KP74itnGIVfKbkrliJ68IyEnr6HCK16JcRwlUGYgIs34m2+HJ349OILD1LK4zxrrOhtu+sHCR1/l95W2XIRFkdJOhpVL+Ixn5F1dt1mQl7HsrxcQ0u7CUYnLKSAhkBrqQhdHhnQXjkMdGaTDVvy8a7cmPyIHs5115IM7UP9APRXZ+OH23Jb4oGsNyl9Bdj/ATNQCZUPjgDzcSLi1W7zs55JqD0vTxV5OwjJSxD4uCsNB+kuUooQK82fkVgEbqfrWfwX6hsWp3wGW0NLaxAgBUI54QHpWeTW5sdBHsvg+PPDV4+Sao0p+huHeIJp0t0Rc09nlW2c8bcMX6NISK6boAvmue7eiLAFmAktSLKU/L23V0wBxtfQEoXUkRQCAKEEji+vEgRB4AJ1gl3J8z+OV+ElT2S3Z0C/0sft+7QN+gLuL2CGStfjr8bXWbrRoY61CHsA+nnxx5alIG44FLcYZmwXMxmUz8wxZhH25vNvHO7dp2sROGFyft8ETx/pG4IiPsDF3BhZPVse+ICCv0AYr6LgIfT2MvOEwPmFoguPvvrW9Q/MxC3G+2DYH1+WYYw7j75Vvrha2n8QGhocZZvwH8hBFd4lMCB9gsGj97T018mMdyK+X37NAFOSr4Vv8uDAAQQslu4ROs7kwgcKMSEuCBEBvroMfcmsirbad1UlMSG9NVqRDvQ5Z7x51sqUW3ky6pqADihgK5vVrCVZPAcxdM2HTL6za8Ti3Xixxgs5PofkXk/jaFKLEeBm5/F5vkRg/oUSCB+GkKYMFYFqU4ZyyHkFp+wND9tz4T4/3lzI+iYCMiK8O1PW+8IPifgPe3/sR/WGbURj+pv2xIhCo8txN++y3mEf/B7pwo+FJw6nKRA+InQBWzJFz7Squajc69GcxB3ksR14Fdwaoo7U5agUmMeIOYfZXDsbbtN9GJSwMwe5rrhVsASIgnh1DdkMEH/IgKfzxTDNCPnslkY0V3NrYydesbJ0VrKmaVmg8PnMnZiaCPQ1X8TOC6s9YA5WcPC1735U7K342qVheLemSxSPc45H/w1p4IU4fUHa7Ii2YsH6X5zASsaGZhafAkwwUla7EpQgE3rzDujoex2iuF/y5A5X/IXunzosfOJpwwS+i5yYbVQaUmVr3pKL1V7//0NycZv0mxYdderymP2FzLPraBVZ52frazlyyUhEixkVvj7zidUFlq38qFjO+xuFkksNb/hPRO1Y24J+w6BTs4YTaHG02pWTCo9bCZ1TBKpAeFlw0xaHgHpHsPz/AdU3sv+/GWfnEKX+ZnSadv1e+ll4zEr8DJr5diJK5zO6X//r6jCpoHv+/nQDurErKygVlGicZk2g7tR7dvNvDhUCnYhYdIBJOd8JfoVWkkXige/HcRNr10wws8yXtMkNEhofygex9FnLo71bb5ecBhaj7DkzYrg+8eqU1Z5h5yt8M7nMyBB/PyTUd98rwYwmjtXIQ0Wg6YiB9RMHuWQnBpPJoUJPWyDiXpshaKEwQrKMYZOTRdS5bbmI4jIrFK1EH9T4jiZuVf5I4x/DKH/LL5bXPBj+1tcacak5FIvquxQW3WKngRJ0uhefK7JZBwbodbTdbY6MayQbXpHzRqqLExpWbLwiL9rFOVePisH7671aWGShzLCKXIrMzLuDURPmTaQvplxrALVN6Zw4c0JN1iV0UnjiPS+wTs7ltq15zsOK6VhHRpc8juzZq3MTwiVFGDsLcRu06fIykJU4300hscCVzXQVH33EFBLOH16FeZRd8qCn9AIIQ3zXGlosb9s6Lf4iKHXCGRAoNWPXf4S927x74ZneS8PK04sWcwdxydNqAZV8Um0okBZTLu9Xr19UvQbHvzkh6i6rrDh426SQ8qDHIhGUa8w7d4jF9QKxT/HWMZyNzPNfVti983HSe7aE1Vimf1MQOQRakQRvCdN18bNXOO6JXO8+WFeLfN6UpiuNyBtoBIzMFj4Tuqf8sBhhYiVEIg3QCkDAJfIFR2W++SjrVsmzTlvjXkOvLgaTYrnIA01FU9XoYRE+7z8SlP/oHKB26hVVfa7YwAQej02DL17CGIIpFHQBs5bwdFhynTEgpwhUoTtGEEnmpECbhTmwq8exteAzNqkTj1shHIkj3ZS1OlvPw2xzG2YJ3IK88Vk/rFdpoapYK5xcmGTi/50N/XtV1g34xjoG4wHkWovkv7+/mLyYD4RbBAkStF5BJAOKYv6El5/Plti6lfXMFYMq/xfuTsdVvK8O5P0YpWUK9TPKvRlVQqemL7wsVB3LsAe9wLHDMJT1yQ/JgL1trbkXf3PrwD3Pi/xMXU16npLcKZTl6HLE1sUX9AbPwQmPMXrNudEKL6hCuPM6GZUjVeQw9GDJOWAaZJwkNlurKxeP27w4detOOA4gRxrMQZyV6I2hTEKW7ixPiGbSxIpVbesMw+m/+hKJRZ3qMbYqqtrQKRvXKlY6rDknFax3iB7JSSUDiJ3pIT8pPPN9VZ6e6s0LBDhG5swX8cxPSHZMk9aB+klGK0JeQnvwqctiTrM7LNTS3ugDw3yn8EnywkwY79Sul0922OJOn1Ut/0OjyHhjFtzSu55tqCprutOW2UW7fT4uaGO5NBNLKqJG1LoFSrmCGXCAkOGD2a+Zu5pbnXYyl+y9OQSLNEJCZqXPJZ5hithRYaVw45KjV5ZMMHrsE2/tl8/opNVJHwKzMWCg+XedMP/N+S/sIPE9FT0uxA2UwGNx4RiAfu5J4BIIntpmNKLKGoGUzPlOk3yyNzxLtgNG0SskYxstifMctRWsAjQau8BbiazUpP6ssuUkWMQmfHCd3CG8b90/cO9OCdL/3+jp+sCst/jWWxRe/rfEDZ9l7J7zRFMCYsEodmjywM25AZZxQ6IhdKau6+7TkAD0waaohwpHAE4B4WM/gQwshLMNV4hnu4DA7vB6GsLMmEi4q2SyMoEaBl3DQgR5WXGJ4/n3GQbpRVPfA/SG4FxG1gA8ZjJMYn4cOe3L5iQoEZm3BbPiWF2/ctwQf2xxIrQBD26USDw6tU3uUTIVRClX5niJoomQAzgH/kBcTy5QyEX7Z9xxaz9cKBN2L5oAR5jEoh8oIOYwdSYzxogqNjhAB40HmIOpWLQ1ExhQe6uOt4w/jR0L+UXf0zOpWVrsL+L1IOXNWtTHqADj2bP9HryT2PbL27SK8Ikn1M2LZosXYhAfFaBGgllnUAECih9JbTGDWCbe0wKh+q44lyF93tm7aunv9cNVHUSk8h/NYbmZkjBdg0Q622QzF8CSc/KKQXbQ9nh4aXMU1nLyXYzdjuTH+XQ0RIhCP0dh15G//rhks/9Up+d+XkEus0FhJQBH/U1UcFAF26wq+UQ4pcPkAoFsGkQaCf3mrtcymd/ImCl/Z0EBL5+ZsNAyh8GMWxz4pWdYheQR1CpAnuF+fkqxXoBUlmER43ELPssZUqMDBkZ0/cPJfAOoFAV861fTrE+XPFo47WNHW6jVAF6z8AckBjAah88qBATBk8uSAJn64rSEiVWlL+kp99o7QreMSTI2fUcEdafUYAkqqCp0ahBA1hN9i/HD8M7yDPjLZt+TJoqjOAsUKKeYKhHqj/ICyeZluhDaxGRwM7bLMk+S3/AKNMoiDrtx1bKcLCFPC48MYPsFpqCfWKCpxzl6+RBALsZhaZ7nhMOxqItc21XYXVEmEFK9PJZlD/gy9C+UjHSBDG8SHxCa61uZygTGND2uxtM5gSpCxkZ1/StCITI8+Sy5HWLEs79eUus0OwGWeXCwH87LPVU4cDO3n/nJV0DsUHZ6tcvKu1dotD4rtKLeuiHjCVAoGlACxdpOdnVBgEkJ5TsT5+Ry9lpG/iB+dC+1fdjsAO14drolgIsSjEd6PXVw1avHGGqBndjVnb3ip2zsO9yTKYLdPiYQ2ko+XFni8gJ42y8ZnGko47MPRKth0guCtlFg9MJq+q0nFcPShXzqETY8FnboQ8sR/lBnnYaYSMwrSNVn+MaNSykCMytWG9QT1uIjEfAe88Ih/7y+8rmnNea3ZOkeZqXpz6dqOsapL72PWOpW/j97jKAh9ENSON/dgL08stSwlGvgL79Mb8XmgLfkYAJwPiOIBYm3FMRg9QzV5QA+JRy0E+gS/e3FYAqAHJqkBSkDgNNPyhBkHoAyupD7MaW1GHCCowY+6VLOPcycHRW6yl1+JEI9PyKdDjB8/Ntpiz7fXZSmOOhz5EwuQP+9KTQIXGXQCVpQHpA/CHRfvUDyy4f9aFnDfKNx+xDD2MdEyz/5hyIcyeXtcTccMl7gDwswI/zP8K5jlyEXZEJWC2XexjA/uwjRjfSe8V2TZ+iXEWXHT0vHmZF2Z/OSMp7BVqqYxeuBMKDmuiXhQ4EmEtalMbJH4awZ+VChx1YL4pSyHV0TBQYaWMGoSCBARRQ0loFgAs2Oh90uCQkQth0nJKHdZ48i94D1XX0bEUMo+O/6X7GfRapbScMVgeV9CeyERwkKdGPjUgJbwEpxJ427vXQO3MoVs/olAbAdylUpwC4gBleUMrqLLXSMQVKRG+Au0W2rmAA3cTbvrKAD7IRFhVUDgoJKThYgRbIu0OqfIh0cBhTEaBxNLWhmOMK2WiWsCl2OCcWwgHqIsy1MfUMI3ABb3v7dFM9AYCd7kWmJnxfaFC9igvaNTK3e8GyqeUAZ/+ZZl0Ne4NBlv/aa4WV4fv7gEGRE0TBswSRBP7gGSaKmjCZQQxPQUwjpoWJFyJBk6cEd4jBleDWw+vTygcHxH0YNpGDuR6HoSdCrATS0gAysFom2JCcCZmzaEvJK4JkgkkSJOXofSH+dcMoUheIF1ByGAMm0uTGYETfZp7KLDpnSuyiLsOQ+LEFAHF0lXwWb84cGXNQhlpT6GqlFgbbFj6ad1NPI+NDiSwpzzc76maimvKbiV8MeYAQQneIVZFZUAYGvZv5Ijjen3j/U9Wa/Grwl1W1Eiy4hlCn9Cx90tWMuIQweUw43tDUND9KU2S88W4i5BnGJYyOEohcW27L4I8K95IfBdOnmz/w3o4Xlr0lCGx29JigZ3U/Xe/BpqA9FagAbyQiDJ2tQrEb4C+3gHjaIE4PNfBjCSDgMx970GAfZf/QQ77NuPHS++HY01f5EAIAjfRR3W2ohLwQa256MkKNGtOpCczcNwdpqHBDJkQYMQQRh4QA7tjCbmX+2FIw1SXbkAVA7jNEa7tKVTBYQADZXAD/IEHxpklhLD+F4aqwEwpbAXyCgk5EAGIyBB3FUhZxEoNc0WL2LSHoMsCOxqQCRqhBWeBbA0/4ukS81HukdLpyJqNRLWYuACOVgGDh0VWYNo8g31fjQXcn1ASXp4AHoKspx0YAG0Xr5B3mtcin71yepVnYECE9iJXxbk7IS7qnhdPUZ8nGYzgJ/M662mD6LatjIsAJhBwTqqyt38yBIKjm0S+JPwFjjXKiytg7lEjBjF1uYdRowhHi6xg+yT0z1+7OQ2ZWUieK6P0UZpzfu9uIT8BbB2G5C6xT45s01OBkr4vmocq0GdIeYjVRW7IkmIDBfc2tqDu9dPSKNcAmvPegt8jBA3OyiFhplXjPWM4kUX4zxkAVP0Z79QuX/6C1EdrQIMsmJ0TEZkUAK4uoAnNKeMtNp0jAAt8PGDD5QL8QynScg8pc1vtPqQQ3Nfgtf3QVIlRqkJxIHrBRd9sP8Nrvv+Be6EyHRS0ITXoPcvRBYZDmisMtkXzA1gAMtaAAROHAG7ORbwOfcbecVbYTLyb1hZEsBjqyKCwkqcroNuwwAQUt101SgwFWGvW1hQnpRJRUYfeTXKmwN/3KozTEJdBnPPNQIYVDjPLabPjYeCbMgYwrgYLLI3t/p4ACD1C5CXkd5xArUbYIKhr86ypsE2BXcABqAR7BaL0r1wPSs+LUtMhFdKs1gSRxxjU80AVKDGvP5Ovq9awJmp0F/xjfAJvQc3KlO+APSZHgSqctZs9qSKe4t7OFXZZSaKTyJvrc5/7V4TJwKZnERHbcJ3VTr1ihPR3iU2C10ShLNpDgwBi0EnZqGWmgEpAY7vmwIcyDZxehxV3OExeADHQOkLHEgIC4458Hm88XMeTZOjwRZdQb+sy7JfsdMDNRbzP9otW5jnVs5JhEepaDvLzLXGnwYxHeKqP9dhpviTJGEzWbd5D4pVfN/ssTOC3xYwh4p9OpgSXADkJ79WSJkW1fIZNg+8YAS0JnlrQYIZP0iYtqlF2w6pto2+KU99lyXL5qcbddRo8CaQkaH46sq25ADdHMPPiSnfSHY9eOxp/X9joMpuZBvMVn5unPq5VqUVLaHfmdeL+t7y4Du0CFprVLVXkQjKHiAATE8MDoKUAEt4oDbguKD1WXacaFYDQGngohatikpI7rXkSQAUnL9xGzPK8g76khqSUQS5ilmuP42xMyURDWCxOFuNUY1tJXm2V5lgLZPcuAoBdSWT94NOP0uybeAAceMmfczAFFedOR4cL7EL8aIPtBhHyAJrZ26VUT3KmP+eAAxqchPiGOqyz2uiALE4A0Uj/CcpWnAlwMO1A6HKf1XdGf8/olwxGVKKSvteoCCgl8ACw10gGkvprGDC43RSBQt0NRgnDy1OTqgHyTbTbzY/GaniikYMvCO97yQOQTf0gAQYelhG94+DztKAEuWvpgsGyKP0heAuZJFHDTnpNf8vHiDMIRU9PQBnFZAfbE2ra5PhjV2cPkdBFxaqvJNw3egFUl+IkzPidT5GTSFhweNTZI0N0ABgESSHRPcIsU6zk3KcWxx7S7p6ycjzhwf3jJQmbXT1VccBOjXyeOQgfgX7xnxcnBBztZwxP0Rm8nYwfJCX3mmMt5WHJJKFbcnA5b/0c+1XDrfLoH8MKkObJGpVCK7mRfnfSpZ5uPpawq9ymqKX+kn81BJidWuzidWseQMczKqZNAPYOozTXIGFPJqCBnefmURekp4E0U4TA1My4007H8masUlblnEP2Wq2xLBxtNN+9FoE0EuBLKiPCmicZr9vD41HrKndk6nSuaIrcXcdUDHKmocEZIMb+w2sToTuqma5mtDCYCFb20cwL6IEd66wSl29nW5dimrS7ceX/jCYdU9KjtmspXXpjdulHHvSvpUDQNt76AhkEGzglj+Fixx2gZPJJJngZlanLJCspeE93A/Hyc5pCO9NYWCG4O89YgPVu9r8YBfDA5qRcTbILTMAFFuOv0cCnFpksIYvkHnzCWfL0JoAAL6MKA4Eaq2TqEgAuOhsrb/wfkwQx0TFpk1j5CnEle/CMU7zQe+SgtTZDJ4RVrKx2S+gnYwCkh0IRMDj23kI/cie12JwG8HgmkZu6Q/ztUzxOLphFDKQ4AS3DOLK0TagqXB6jPeL5QAPmLoBrRboHJcpWAqq/d/T98DkBvqABAh91mQ9nJyKFHikDgFcwEJ4MA8cCNY36KP28XcOhRClittIImmkwIBox29Y0legmr4sOqq4JwyNt756Q/FevXSmCCmhHzo1avJkw5xgssYMlEWXrd2RBOaL9nxXtZpUxkxIFh4j/EUs3nWkur3uLeAPMdhAj6BShHlaERSKFlmAqYQic43VguFgfu0LMILx/8Y1LlxHwKhekRGoVgH54ateO+65iI1OvVFXi5rrdqwAWPu7GdvJ8GShC4QAn221Z75zC+tLcUJolARJ4bV9iwS1BadAC/ylqckmdFY0hLp76t0Ve6HbU385CNxF+i37hLTKBN7ZRrQHCvfjGwXY3CqMzEli8/3aCZRpQJiiNAZ2AEJxcnRAq7Z05GBr/u1EWQUcXeiWOAsFo6RQaO8woNCNzYLBi2KF23lM5neXB2SDqRlNeEVjc/cfz9hZqjCLgPy+ffNZrAsWwTDYiWUkkicTcpSumlbi74wSRHXTl40/N8eWlliW4wWfkcpU3WlqkPSWFNlSQowfDaBB5wNVAulBOI5QG+X8KkqdbLPYwUOrDIiq96qv8rCdIN7ig0CYBXDwIgLU71ntguLetGsZttc/y/ARUyvMmHPS4FZ7pI2diKqyeR4amu/3kwWntdP93nS8Ae7hAFoMjXVBeNbIUk4JE3c1ZRmsYPEBb4vs9BYdW3dOzXOdLivx6p5easq1pwfBrlRszSibHGdQcjwHMDpcdK/mi0qWSjYUBDvuh5AnjFWSaN2UZuSrOyBJ2kEZYEosfHQlfialXF92rrqm4Ernho5DEb6LEnIYN6TPSS62h3fRZvU2m+x9CbD3u9+iitlJ4X5Uf15ZVyekg709pM+K6wBZGBnwoh9wNbdoK9Y5ByGgRV+Kdpxrl+AcvsUSCJ2uRT9mf3LZDtuLZlHKPCbvGx+TkVg4d99oqhysLfVIhOewK/HH9Qi20aDBsXlvVMdDddNhUtl0RVqgwBMAVWOavynQ7RJW4yZmEkUNZmwbVACChFkkDlMQ3R+ejf/zK0DOahOCFfCBt+WQavsqchzAKLlSSrkD1MFtmVt+wMj2U14evykq4forO4pX47mSA69+/a//fjBCb2zV6HJY5unfe+6YfeZxiW2odbT8sTHJLEwlOK62tCc6/pDkYGpDkMugUNqJ7lfFJZ4OuvNoK7NNF9ZtPAG36GD57t43WxzRIWU5hET/jkJac907I1Wz3eKLwuMXyoxIBuEatpLAgEzDQxOH7l4xOu2/3HkVUOeqRBlgeCifNV9NX/ZrT4fcljpT7bEHeKpgyfo4EBpX64Wk48tRktLc+9mrRXbv18UKYMcJFt6nJ4dkXHoMblR60pujVMCxmmy35GgDwrQN8AabYyBOpKsjSivJtH82pO/HefbNLh8PloKBWouD6uw/3B6P2ivXomd2bKNi4faZPYBC7tPYZx1VofwQk2dodFBNkeMsdZPc47p2GbniJBP8YeW8wuOBlXy3fA2z5jghBudr6Aejaa4hlqTmI4f0lbdizbKp2cCtUBQDAut5HE+d4BWqNvnuTYtcZpoDtYs6QQmIhR6b/LPVuYAobi4K4mjJ9Yp0MGlMRf1auYiaOwErcpdP6cgmm+LGPjD5lkiHJA7NtFAU8xxty3v1sw+NYOxEry821vj44455PR71BPxUvEWhSetoiZY/Ghdy4RtLOnMxjJcJ/kZV+4zjr1gincPzoRf2wcV1Jdw7LRL6D3vNJ/5IVf4vlCL97ivNjj/wgQNHPxBSmQW2frZx3gwOjuk1oXWFBEMi/fsnx7p6SFuE8q98UfbYY1b9FfVEtz8qVUCdru+lRCPTyfxp7QjV5+kZaLtlPIET5crK+0GBt8iMlDhgTgXuYmVGcxT0v364+8OsVYsiaXLnKiI/kIkEjSs7t82NgPeLZ8oIKH3071+BiQSTMM+LtDL6CxTy/xRx14P9EzqoXrw/lsXBi0pyUACwfyrTsQlG7js/lcUOc1HrpRXLyOej2zb8XblMTfBwXNemwGAtY+i7YTqcnwHcvYnjrXiPt4xjbf3QCEubWKUhLvZs4jKl5lSdbqZYUjG6UfMUP0v2xDUb8UjsoBv1lLJFBBCWRFnH3JwxzNuLVrpWwwRWXIFiTNay25UA0t5wNIj3lNl6Def/iNEUNsUYtfI+lPAUS9zngTjaX50R8bXPZ79HowhPc5rlD6LD3CsF3Gg2T8isHHMqVrUvTVZjK8N7NqrJTkUF19MdS1ruCQt257zmE+f95cqKtIDO7z9ND7Z+pOm+o4oaY4+w1HdWtXVVuMhzKKI8qL2ew85zENM6+rIr2z9t3ZVXF95yFRDQWFi1+Zo2Zdqleiuj2vIigtk9VvnNG27B5B2/mrvE0aE/T4rjk4irdMjMMRVefDX9yuLUGiA4KAvswzmJZ526ZpDWZylP37JwYQF0YaOax65/NRZXWqXuLkAtVYAWRjdGkY47nWJAQDK/VKUM7JvwWyViyVJHi0R39116AOMWo723wfbl8j26lzlmBUlnJFLhHGbfipIVMN/ACjNBYC2QsCBQDHzr+sFM4qJZ95WBvv60qaiVKx9ICNaTNNauYjJES2XJyLgAviv4y3LjiE0FU1UO5KJ5Dp+KuypHrikxlCqOe7ih6zBK0YqnUwjeAVw1HhtslByiC40rWzDHTr6OyKcVD5vNRRR54MNaLX7z10KabIuHHodvD0S6JvfturLJBvLYyiuJRgepBrf+nbJrgm+6cxoZZM9EczW3Hox+qJT8+wYyM8IURFulaUJ3tYjZ2xnJOUmX8D8xiJxW87WcDEguAao3yfGFwilWgdxgLKjxYuPhAMEYsNMYq8QJeImwZBQsFEtewuF6eAVdyQ0HLxoQcNckaWxBLWTmhHUjTtzKkinh6gIRZMLq1oyflmg8gL0weSsnUFCMKE9I/O1yred0ywpG37UEcqQLkXC4pJKFHsA+NmjbuiGpxS1uwu3t34aoZ335PN+X8usFlwAYP5//4W23GoJRosF1lP7KQcaQWyHlNkCupzxyJAaIoZp+vu4STApqSC1wT/QbJ1gO0Egy5QAtk+oiEqVDQ8/IQ2m8Kjt6+gcJgVb4I2hJEEpzRfV7Q9xIJTaCOj+IPgAaE0Mu83I1EIuT6D+h5dhnR9B0AB/ajMn60FKmKRDJmL1iqOuMEIy2wDXiSb4Yxh5st31b0voae74TSZvvdNMFX0OI8aZPfuoCcB7ovwbZ/Sto87UkDeCjCwreO66NDSQBZhFERhjvKGYykqs6ZvCOYuEkid2HKvTawgVmKEvR9bj/0snQVpvsp+vJB9b4O8XKnIsyfQrG+E3MOeFQcPuYWHP9OuLT2w9OLAplC9k1FTKBAjoWzBqYA+A0LTpY3Je5HHcn34kOnmydde9DDuPNYoryy6ofxfqD4QGJKxJitQiFWyxUJpwSGfnpDx6Mo0gMPOsRGCu/Cxsq3OqGBp+4LHKNiQ4iYl72yUkVQ5RmrKl+O36Bi57jB80JCeZ5OuqbawUB6Uy9VvGQI8F+cmdY0t54XBhGHhmnbZcL72ua5hnWt4tl9yA8P3sbBNHcqe1VcWv9jT8mQCoiamW9++VlS1gs0XLXOnw5oANAr4sDnXlz+yd73oiPZ/A4xAtCn6QGcuaKwY36GvDuYLqIKxnud6TCH4Qh1MSomk9M4xjnplB65031G7rjwtpMST0ZjVjmWxb5qnkpXjDZA7dAAw6kBcvDH0gz1St6MKjXJzVadk4qJXqQmJsd9uBcBo3Cq1U4/SPwV60uUoawO0rNmZEJ8VkvU+nfDY6kABNl6zv6K6Ca8VDWjoKH+oRCPU8HCbImQO++39Kp+vKXPCpvjoNX26rLquDLOrh1aJBARd2ZbGz2izhIt8ZxNYHTV1HyFAX15s93abBkYt3np6G8FdNu/oQ6JHdl4ODiRWC6cUQjMQaRJ+K36U2wQCCdvHDIksA8o00my7No8EF8izQ1FOJhq8LN40QVUJWiw2a3RK4smHfDAFr24XEB6ym2W+lXw7NN5M4v0PxPkDyMikUyOcLfDBNXV8veY8jdOi0nh4AB0wvriGQtI8sJ4YW2AmjKsHtXoZ6GXmNvxnoOWvrpXKqYb6MB2IZcAGUanxDZ7kLSOsh1IjI/eE1RuN6AZ4RxUB0+8ikiCSlhlAaUYe17DOYiarSsYdJEzhD4G8Z5t7oCJZygyEBFXohl3YAtsYA3Sv0HvueGvUyJwESP0oCsICkAGhwekp7iQX1Qdx6g0ppUaddHR1ymmQ3BUPQq/lgBh3FOTK8l88jMz0+qsp4M8yDXxNL6h0bJGBDbGuWX1MF8B7BuBDA1NaFsZB6oU5XreUPgJ+OzAOZIwyHpC0HcdgDcnBskhB6BVG6gi5d0l79SlDNEPGEIxX1MB2lOhGWAhfoEofIFqLCBS64STxy65SO6z2v6rMdSFHRBXN/GVg0ZRGOsLiZTigd/iJ0NRn3YNFCGMhMRahvFFBbSaXq4Utkccm10EsWGl+AExpw03q8tNyvoDrVXNaO28a0UbsoCCaiFo8AGiITfZ+EFQMvBARaTCwqThEj0j1RJsC8smULEe48T/C/mSkQEfu9fDSjABuNaX6kskwpxDqH3zouj2BpRIVYB2HZHPMyPSQIk0LKcLQEbBRdEXnayGljlQccLjrpSxJM6T3yqCdmxZT8Oo3I63MRJqLMmRm6iQ+vVl+W+ODgrheq+eyCkb1neYlzqHak/aok5dBwWjXKz6ycHx1OjxXdGfDmk3NgqAtvXqdN6Cf1aQ4usealDKZ3j8RLlhHrnQXE4rmplerrEn/BooDSQ1XEXiisCcbuW50q7g206JO4gmp3gPVomIncrAILI/OazyRAjUCJTa2rxykylbXdD4ShHfo1sA1TWipcR5gAFEhKoNsfUY6jNnuiWeiShOyG4mj3QjHCICoNKz+ITRbHsX+PyAMWKnb8XAB2KUIZx8Y1SMtDdYxPAMucgkZrt0svUAjqTTVIx/nFEUGh2AAD7HO7/OJ32gqjYzpQT+sxS9S6iS1uSurX3z819XmcKpAB80AQBCGJLNgKVHfwQAijNWnMCzAkR3nETWCike+iwPtAKc8YPBnd5Vs9CcB9UyxlhxK4DTPE6gmjmsA0Vg8KDhYDFGX0SRF7Y6+zgxA7EHgZBMEx0U0hvBFqOnnUKXsd3YmwjM72AFzbkFn2IZIma+dFbhLQcBnrXJAFikADAO6bhAAApkDhNE1zOo0nFVEVGVGcUo6zsbo1CL7Yqf9F+EzW1J+AWFIXERsgMKoIG1UInEW3RFKwU6lbOLZJxSiSgQJANZ+ATJEHoP9ZiJwsQK0a1rGbVhQWUXAGNyU3Riqla/mLqCTGF/RhPyH/bZw6XqLWnTdABWB9KA9cuGmNS8gOjJBQvJPIYyMmeY8uPoUujmgrT748AZJtjJu6h8Wys0pELbWm6/Jcqu19fqU2GgKUKd/YH5h/fnreDxRLot4TGasi5+V6FfTtU8X0yCsmZ9jIcFbi4aR96bP+ZXLhn/U02+B1K6XD6WOWYTkYjAL5gBJjAxBtzgKMg8svwp0bqcYQiYiBhklYAmhtlaMlbSbmhqGAHpAACP8EUibbBDgAcvCUC8ADg78o5rafe5+7wAMpWAgbxPXrMTlCQznnsB7+VNru7vbBkH/VpQQg8+1mYK+gCaHQ94Sm/ORwaqp96qDwPx3GIhvbAAFzxmAFmRq1G9oqAYCB6y7+haLLsQHYdjOIu1H4dYmkDpbXKgXJDxN3uIQbsC75BKuXxJ+csn8bwIKg9wukY1BuccR9X9bjLmUe10GzNxBqbQvibosoZuVwgwXwu4va66yrn97/EYB50INAjYWFMxrvKyZN7XnBcLmj6LqtZAFNP1aqSWJ6LbDkFQi82u7Fc09xBP+kwE3xgWhmp1CpspqEh81Fi8AXwOi5yVlXWFvRFD65PyA/FPBCilsrDRSISDe4MXF4PW3/8jPPJe/lZIen3epFnG2NY2CZYhkR2ZihF7DtCkaaWU/+LpN1aVvYuf1CiuRtlWC+8hRwuxH0iKfKuHoLfvgPxEHRCU3IDP8wty9em2KW42+vDJiiBhQfLEkGfv2JVoQ93bYwYxEAqocl7ACs3jmApbopAqsCE3ENCpNRb8P/xaawCKBuRJrvWtcl3MAbZJDnbzwzVUv20sAaeRwPgHmhP9oh3AUXmeh+ZeakBFbYWMxbvLXBaX24nZoryIU0fY9SXZC6FuO1MkZtKjOgS8Mb3fbx9ZXVlAqRXe21qocvtX1rxMNSjjGIRrCS/1zzx+US1HTxXO1TCaHurE/mU+Fz6XcyoVHWmHCKfInqwWC5hfP8W30JJC8T4VF/Gs7sBWf0YM+QnmP5akMdti+5FelcxhGJGUqoKhbSGxn1kEpuRjbmjep7H3vwSbM+hwiCyC/ris3LMsicpxpDUUD7ULUPtaIktnV52Ebto8cPh4Apr6vFp4oAboSapFeo0B3gmgAUlbsgb2cG7cmtI6kMbRohH1wXqFMKYLxAA7DZGTCQM1wJZOCliGV/CTe1oZ2wDDVmFLvxyAs/2CYLv+bdCKj334c3wJp6rMFIO/PQaDif6BjapW8liQngq61CL046elBcgOBYG0UbsKz4KAlm0Y2QaAN8icSo24ADxBucCafXPTTzWHjPoXvopKcsqMD5LARb87PaoZz65hXCl5ZF2uR9I8tbxgo6gRZ6nWYVK7dGivqKGsfbIvdiu8tdpOlVk0UGY5aGmL7LseywIAxS9ECpb+xEgBaPEwL1BWezi9yo19OCiffBXYSES4Mfvkmvx0mGD3IZSe9ug8YJ1CSGbLDNJh4u2YWsSGK43yhaNX/oak7QIubHzsiazFVLCEC6EnBkoqmHzG9OLbyHvGgQlOiSBZz2tUlCfHDF0YoXUVG4nLMdTiTWHMfOOqBtRxkz+hNgBCcRlQqhBJBzzx4Ms6ZXQpKyyHbwETFZZmxkAmASwRy0SSgOHdkvqoyzPCdwBk+zoxRRU4EpOT61ljH+33xEiOcvRNE1NzlTyQnTZT8ZM3Dz2QHTHdOnDH3hKP6dx+w/qxfhPEpHRYdX87xpeLi2gBYJmr/kqGTf7Y2/PJGgRNYMO/7wQoGKVPNhhB4FUTMi1LArgIXfkT4IDaXAM8e8AXYCDJ3ZyboqgxQ655j0Rhg+AgIzl/EN6MUmBNAilAEKYAJ9AthciBqH51kZHmHtau8SJT6TgogPMIwDCZkFntF30SvrfzjLJ5AH/MBT7OgA/W5XsgVXzzu1cA00YafSBS/39v4EMn7yTkSckAkJd53TSKdeqp9cl/n3DbifnB7nhqr3Y1l0WHi1c8Kgo4KbHdmoIFzdzu50Ofm+H+giO7/JmjQA0YOM4pT7Xky2rY4qBnbeZuT0syqQUA3JkgxwRS0DFcUbC88nlMIG6yz/E5CYS64qJvEVETofSYN+QGhb7EicDEVpqSjC/FLsn8g78AjkROlHD59UcAYddf0iYbnt4LVCxIBcJCkcAA4CdwkCFlgnMRJAq5KhJw9HRfmwrH8ey1s3orpJieJl8M8Dvd0ymrJIOIwN9QAR9WqiIYEGAIQwTnvYtZA5gCJQAjGko0mzK0ip1sel/nUv4CjkfD4PHRDZGLBUol7o8FGyMHuFnonHQWtCLUBwmVHyZvm7RRA91Bd1cVqV/Iz1GUmW0P5L7Q2ll0J0RTLIgHlRK6F8fJGKR4F3FDXArC1p6SmTbtGlWfQWXnlIeTl7yYEPUgSNUFPVcp3WpjkiB65nh6wjLqqudSnOBpteWVEYjtm0fxPlJw5WtUemFaRqb05Rf7gWsjRhvefGB08VT/2jpu1qjAhykhdP3EUgcEXIzNL4DPL3G17tLy8YmuetQdUT4N+tJr9BGrMhAOkgbduLKFUKAh050gE/TmAgeVsCpSID+JKgaxeAomgRZAN1ok1UFPQaN2acwJDorJ20aXCpeYIS/IS0oAI4AEuKUT3zp/u6T2/QhtWE6Dx8PbsvaPHA+6GYSQpSwlpRP9WyUA+AzOJ4jHKA9LMA3KmQ6po0FfkepjtAhdIex2Qakm+4MzKHFAPoDFwRh7EWYWNxRBVRJR4rb/+9O9A4pe2MkfGDloSD/9JrnjJHne6lRQrQ6RlGzqdvlpibJSqWs6y/tDYTAu/Kjmbvv8woJJEq7NNOc8k0jEmCW2FY87STbpyE4mtqL5RGZglbwKYmLJcovHvMrwkylBZ0uVCafcCTwEx/pwjewtK8ViInOA8CLEFKssyi/AwtReuV1rcxGLPJHtzeGUBA3DlMZ/5NWr/mayEx75fXICpjK7/kbUxYB8PSg2nGovqaMNZQaXHGARasKz0QeC9NgwQ65ur3TZbfXPhR4GcssYB9EoAAoRY6sfv+OpwCreA5qNp4i54IlXB62m5iKGE3rvXspAvHmgILgDvV96ckMhgJdbi+FfkB9xLnvlfrlDUWEjjiq8PjQvyZf4l8L+56AOQzft13S/nAuXS0P+fArc4mf5rIYpOL4gZG75Dz5Avnq+wYYMJAMXzlubMyU6HFcNPKaqqHaYHn91gCJhgIni5OC/tjM3XmNtF+gIE4VsGFw7cJa2UWhkfSEqXlH/dwW5hI202y+F+j3MxxQzKzDXXeAECzmwvEtVmrElb8wcXW/JTQAFbV+FNydiAqoq7JU81nh30OIQP9SfUueVxif48DrbPNPyDoRyHmS4MYzygxVmnOx/dYMUkAHetD1BaYuMqfbr3m7PUyBwK5gkUy+nY9dX8ijQK8oiqHQuGk4Uk7D+gRhuVdMC7bIiUlqBrMn9NjMjzVkXvCXZy7FnTSete+6hSDZ8Wkix1eq1L0hZIOqq0imLitFfSqaHFeEEb+UKutei3XFwAzbostk31oETkKYhwhbcYO8SdKlt9ZvbxQBDKKrX/yFOUYbHx13T2jcxV1DihtSoLATe1SyG/5Yphqv/PLe/cqq1xsYza3HZ44y2nFTWZPo8A6Zv/Hricex09adG7OE1GswnCwdeHsW/iTZgIbf7a9hZsPSWfEsV10H6AHSAhdFbFOdQ2rynwxIKMOpTWmI2ZX10ltMUlm/GNaL5dKwkq+0591lQ2sAbFjk72WAEn/UlnVcm4CDIu/bwt9Zfdr70o2nuAbr24arXQAyldHds4fb97BGyxK2y0sBphmLcBuPZhXBrCjkzYrS8jfvqUnICPoDhu3Vlt0z9GOoEU5OthZdEknokvOAFZDUjdEFhTIneDXhTbLmkV8y4HEdug7bLSdB+XsUohd+Zybp/lXLI7kYHtUYGnhpv5v7pbb/2c0TYkMQ4mmDl5Hku5iFy4CFWY+o8BLkMDbNedoSGhSky5QbzOw+x2eONwvOOrtf4L6Z9Xf/rLTAs9yzxVVNHV0R1sH8FH6UWtf7dDbxCX4XpAH9x5RJLkeS7n6UB2iVFNomTVusO2d2eRouA9836JpV/Ftm2iDC55teHfnMfrs8x3C9Gh/ROqnS2LeC1Wbt5NT1TmaO0M2V/y11cSHucG2C1RdIIJL22IYyHLgoCZEFxRof1SjhuiN91i9cxdZqCoZIIQIguxgjC7/9EfhS5FTJeorjLgNiHeoscaCu/VXvGWtTmoXYqJ7sWyppsN3DfUwNN8gRYgblyByLgKMgKGv78hF3egus87FJ3xB4CDARGU3Fxv78hpdO0jnvHV+J20l2cSwnuL7WtJD9RjATWVZIYx4knGdMievJmu28piWBz7ELI9PHpo7sffx7RARaPGvx6e7+zEN5/sGnphGTPiEcDsJhaINIzEgih/aVV9cBGygQnX36ueGuL98viDJThQEZAVoZO/V8s2HiSYHC5Am/wujZGdR3k0MInfm1Z5ZBu+t3W7HDhMQ3Zlkyb66CRamcy4WQGxARTQ6o6GTAKZpEWV8bIzJg758E4f82w4M7fn/WdCqX4M6Lw8e9VX2qvZXABIo+/rK3iES/XP1CdVTeEU2MVQ+H8i2aZM/i8f/GzRjoaOmYZsqBjYG9exhA3YQjlfjSKcDzsXjCjLUEBn0ZXIBXb3lCrr5QLftEFt2Wi+gvulGoMH+vr7IiSLVAgsm9lrQzoN1in1yvys/r5GjV85Z9Qr4b2q90O9Em5Ft6fCv/cKyT7C76iMEq2rKuYMfLEb1TaEmfIsfnjRmRzY4dGKTa9/YZ9olisConZXRr19zjZUjmr+o3YQu9+A7jS1oKtJnKpubi2WQRuJ0NNFQ8qTF4045CCdrKXK3imP8dM7Xg+do0naS+CFWN3e5xfXBkTko7y3VbtqOJISvLIlSJ47DhAh0y7Iq0NAgIvAXZxVCUXo7ARK6je9x4KhJkH3cg2zbareWc/K99d2Mcfvt2ljNoY+kpdVnp5YvT9N7FQNYIhS1vC+7qgGvG00Imf1GoUQq5LOgXYLzsk7hxpogYEapvIAOPbrDVV1T+KsZV6qYZOH1YSOf/98awsvl1nGAfGeoxzblbExTjswxc8EEsQng2afDMvC8NDNKfBcCKFnaCJqyqWpWvQH5qtYDSuzwoQvTy8H2BrAl0zS/tEpyqSETmCkEJZrff6lFZqZW73anPcaZIAi0rUz08rYJfFN/tkTdJoF0rC9WRvJBcUF1BWDZMtJI2x7gvNH664G68DElPak680cfQCcgXSPCMJTL1iw0qTBz8J/eo+aI/NgefIAvyoDOiCtTBaVhiPKm2r22qGvcVMpERBsAgS89ovBAQvd7ojgv200/R1MDod3eFIGYZR0Bkw2C+bmBXKgso3LjkLuUAcBU70pctL+eiBhZKPUHnRrQrVTMQiMmPvFpzsoYT+iXc0vDbIe0CzUcbbqmX9w8hbxjyisiXaUhDlRr7vxLkGSykptK2IKT0AqMbP4CSVOogQMXdjeC1rfVfI+7m3kqFW6LLqRWgemqNbAV9ccVY3d8fxgJrTDE/TbpHWTe2wizvuexYCHjI+A72/f4K7E6OFOIdiuksl+DIwE3bmFOQ74zsPi40OKkvSl3t5KHLSXO7sX/+sxg+yL99VdFTzQVDgGWFZF9+9Po4OlIDPt1dejfxc3dzlfxywNdXkXIW1ohPogaPpMPRKPUhOhQFcAdQ4HtVC0SWWNN4NzKD56NZO9jwMC5rJ+zlcBb4PY11v3OES3Z+fSBy8pqXAbrq3X8s+zDdTEAcyQQ4kK4d0r1yUUhhw9L7DbnsUxWh96BkPScrfO9IiPeH9vAOq8vO+56UA3YBhUXGCMfB6IcicBJbOrHBjhJlx1t7mBaSZNwnbWdEtN2GwQdN0nezDKWWDNww/E5Oaz6B6HC4rYcIFYqQO55BFUG5tv9hQsGSUG6mlC1fr9piQAP/8v5ZnENatNHekIxBu96DJJ8xkNcll1WVLUasXPx9nfyVzXa8JKdNam/3MLzfWhqDHQeJluWBLSldJefKjHUcvYR9nt/g/JaEWrSZG6IwnRbUiJWqLSzjuHcoAw30KGap11WQCs5ggSkrUdqg+6KFqVMC8EU3C68sN3Xvxn6tfAEJGPQ8rUeEI1TumjB9SrZNinDhrXzpMo5M9RO9LF5hExSAnD9UgYFkf16Kn0xnEGz4RajR8W/y8o14Dw2+xzk1KWW8/rwx2hT3+QN6xNgZpWcTjcd5NcolSLtpDPlkWYokQsmJTBuGyo9ZHmtx+4SQV46Mw1i7Jcpzxomn8BikeVB2nwAyLVfzIaOUtJ/fXYGngRY3hsB7Wdp/TTY6cVK9kzC9AILsIgfrK48RTBiAT72Aw6XH/GUvuXsQj47LHoydG+RBsTCnpxMYCwI8YgrkAxdFlkjyQJLCuCMbEmJHcMcYsI/kxAo8qZutfFI2oETt8A+yCAVreoJEGj294s1CeMsSykOdbSC3E6+pRkfl4YIpALlbpmeueGew4vJAIC6Yml6OhtBi9Re3GDLxD5vJt/BaGdOfFiRKsKlWVpvvZh8lkAiXmjDCGWTDFq2y2Q8CzxLRo8Dz8WtYq9ytzmuvSoa7EQOilXG1PvhgotNSHMy9hLIdn07WHSxA61YEz6jxEr1yzcZmkiW/PuTcuTdIG01qNxxNmmBYwsMrqPDrrAaHa4iHwvDvAjXYpWfWvJnYzgfBUOB0hPBvDHnwQBYmVR9pthVO8SWjyxk9effjp0m/JwuvUGReBY78HpueJhVHg5rPQPuBSnIUATN8CM1SZ4xJKun8W2k47sFAfwcMcFkoO/hDkJ90Wa/U/UCLkUhhLFdfagbVc31ly7pblBMxEd2GDPQ09It2fw24cIKU2FtGEAajbJAJClb6EiFu7GNkeLZidBeaUSoQvdlTwDSPQHsyaBYfoKqGbAnZZnbiq0qepXvkmuKwUzd5Ts2qb64wt479xPZNtwysnM64kizUfw/2e49346uqdCWZIsGBfPAmy6eyPuBf9XmRDxm6FpruHFjrguBvQeB9Sp/6Ou6AyzI04DY4Dr/jAGrlll6bjpSfva9BBFOboyMO/OVC0TaXUMk4V61fE1Ft2+2v4lkiM9qZHfkKshf6+OS6GaRK2oUaIhCmraAUYWucG7Z9GxiCAERGDe1ge/hB03K2zSo3E+J9JmuWS2t97+RmkdgCEsSIPOAFfR1SRuPHS30aL81WmJp87+X87ayeIzHByltQ5IE4f+MBHOlQaPYpup5xW3aLRGPzO8hgoAgqhBFJhW8qXCh825A43DTnfk+mehABA4G743EYTaW84x+TwhP+oOaaI7lmIwlQrOcid8QUoUWuldkIRbUDnOC0syzAGqdYwmnM4H7JWw/qm/OdfDA9B/GAJnhuMwjND56iZMD/Ff2upcRjE98gy4DThNH/vryzQom/U+ezubnYdhkGxKmEPr6jXuqQ5If9l9pYQz9meI2JJ+3czunimLMEIou3+Tix18DKR9kVI2syciBF2PeAUncCaurcCGsV/Ro6gCxOBWFwc0PYz6x6o1U1aWu9PuM/gybJYMoDnKAI1tZWERY0YdZOb5zWTVLogZdhgqM4OMcZkgtemaU4BZI58QKOEywsDRTumDwBB4gBh4RwYWBz3b91bd0WrInDW/WgyI3H4qlDABYitiwCqIhQUAfs/ogv0C8ajYWauLw0BCWpCCbConMuAQE3mKCKha79gpJAnDnRQHNXMJjk0i8mnlqbEc42fUxgnFMGKwpmpdEuB51dECFWM8i26RvwAdWedOMhoe79knqJ5Vj7/EyVDjAEi/lDxhyatfWN/1XtIXZuMb9aA7m8/FtcOBr5W6wS44FzC/eiMD9DnwDXNAjEcqvIU0her51bkhTwgE9OfaidIiBgHVQMFBFHQrQMH8JxQWXSDiAPPCJiUMde9Q5wgQzw7/PP2NWzm2ZIsGLWCahoP5PPhKO6GFzMasVQ9vVxnC+3+V+9PzZhOp+1QHkETx7Krcsuk5PN/I9kwA9cBYWJRAAkPCitLFNAP3VfxbeFkMCA51TwmgQfUoBHeCohNoVR/EuGs/dfmztCTGlaYnpZDAHX9T5vvMoNyj2PadOaXlPk1CMilS4Wi388bKesMlikQnNNSMOfK/kQYjpVQ+0WcvGB2BQQepiXmhrB16v4GAPj8kmtKAHD8nsAk9MSWxJVuizlMvPO/FzAoGQrqBjoo9Hz43YAJ4C+x5E9y0UUJ0cXp7yY+8gA1AI868lcFDp5AaAh7YS9sQDG47rPDLuGVtrSUgW7hI3n65ZYlgpKkXca76Q/00QnUpHoQKYAFLnvOHfjAiQOsYRvoBLImgaMPeEoxoX0xTnMqCxHgCORlNkXtq8h2EZUWwJKtHkoCLt8ddWvFoYVm/0ciM97RtwEW9KkQTZ1iQQXZDZN+bj9sGZV98ksicXLJ32jZR4R7EtOef3lWE9CrBOOkXKKzOhuQuBEXmcd47ty3fT7aaYVViwv4QI8EPwh/ILKjhcPRcgOqgAPbXprwTYhBBwtSOGXoTvW21BfmhEOFOzPYEEjI4A0QzY1VHXtYhpCEkIBUPCdx2Ea/PlSaFbpnGykZOP543Alv350In2vVxwLxxrw44HgPgMcsxDbUT/OOWRhVJiBtpUPJZdsCGHfIuG2/xAfZjAAX9wA0yUaZ92AprQPdjwCFhckz7jjPxhsBNqcf9A2JE2C5mOh7uMeSYv3nEBJo8cN0YicwlAq6l9u6dwTtnOBQ9wma0JQbl8VB7gDoK28pIKzwM6/iVrK2fex8qaI7t+oaxicYvg4dwJunYkWHGAcdexikbgX1LHOzdi2BnhWkaHzBfq7e12sfWtCFB/JUboBnIUmTbye1aQFMBjI4yRYABkgpJSR70fd0+gRnInAyjAPRT4xeDhbUIPOCPVjFtzixIU5mBeiklYK2p3gFEgT/+8SIWsBroJ1lYW7+NNdOkS89bglIGGQSiqmKACZmyf6Zb8kAC7BFY11PIQfbst0I/BQcm4lsQaP3xPNAAZhOP32lLCbZIRwBovhBaVYA/3FO8Ir1SOH91vGJE3itlMsDSfIUUD7MFAqZUP2s/zZ4vgJQtv4kImkB6D6xEwEuF2IqHsuPHtp/orq9uf/eOtItPYXZixWNri5CzlJg4ysMHQQs93l02TPnCcom8xAROx1CWokXTU/KP/jUf19GNJLqn82D5NZzFqDlQ/GMIMUQ4JmpDpPEDWoiRJReIGvb25qXZzX8ScXT3AZrz8BPqy7EKw2P2I9kzEU4BaYhpOWNR9+u8k1Rd8pN7YWc5E4noA9Clhn2inJ4z68gnknZz49uIqfH9w64r7gZL2svpPiMsqqBobsOCsZkAMRbhtl84Cl/BpIk1OgmIYgrJVVwFSLG+Tsv4k6aRWV4hXGeYjhYWffx0Uqhq880+KQOQ7WgCnJ6qedA2VHrVMUgFYfE46a6XbyA6JAhH22m2Sf04P6PaV871TPCyyervU5Kvx8IhPCUgpws88QgIjruzyEsVFErFoRQbVXPhnrQtREwBRDPYW8EKYBk1/IhY7b9c2f8AuMJgaSGDWWQ4ZTDLuvw91Q3drO98bPxg7EVy02cNSaNpjoDkyS2RNbyAzUckdmM4FRZRJBuBYzHwUb0paUdTuE2ZBO4qmAUkxT6g0DpSu8gK6mxUmetbYEEEeZevJ/KXPwGpMYteX27x1/b8ltK5LlwvdVAdCMFwr/vJCdI4e/BLgrn4+cFyCelJ7Q/mXgGFXORCVreNb+SJSJhAIMuHExVIT1lQldkONGD1PEQ8UIYAVeDEbEUwtZke87ocGyj/IvCU8t8VrK3IHzMePu7h1gCUjv/oHXr/UAL+PyOoGGUeYdNmrotgyGrxVLxFRFNLEUm/vWeSoOgAgEAYohDrQxLN4+06VwQ+2wIPEJkBqwQsl+GvEHPwR1Osx76AgCKCXqdAGVRgPJoWBB4k6gWqjv5SijsoLgC06us5QANl7ZGPmF5lKdKgj2U0EAgM6hBQFAZ88lNCU1LNOTueB2RAONWs7GFtr/OIvlAdrgJ2kxygL7uF6yI2pgMBDHKwBkSkdT9KPojoXljahOTnmLhYIPJSrk1Cswc5fXKslZd3vKaVmIELPZP4WAc+gIOTUmG6tKlWcJzly3lwBiJ6U1WkTVNh+1Ur/CNA4z4YHgbNb4/RxFPpf6TF8WdWByuaexk/AnoS8NzfE7w4meJhB1Cz8sll21KzboUUAADPF9YZB4Q+aWSQ0JHhVWXs+HaahxSfxtCxCRqkDxPEOw5BGNcbg3mpjSIpZZ4jbR7hoEqGJ0QZTjXkOFYhAJW/9hOHClqNZwijGrFX2g1/YGTVhUgglyGpTYlhChPTsdrD6tp0KB0x5y+/NCTjKUZuYaWBABRkIyLMYg2QM/9NXq5LPOziROodOhdZPDHD66P3fN20MlYEJXWl72l2PiBDxA1v05P6VYR5CpIACbdqmB7wlBbMACJOBsISuUIb56DOzsoMYjV/BDeEPQ2QRs00x8FZnW70pAPQ+h8+RJ8PgmTVQ5njso1xcC2m2bA6eub4GjdgXXralB8WG2R/yctGEYjLOEycnq3bEl9En5L3+dMvuP+8Pir/tuyBv+nGZnEUO3yX+DOH3EPVbQQ2k7ydcMBo2sqBu40toxEWS4AfICF8pONa6At9vfvkZrlJ9uKN2w91rIMAiZ2LYPmhqOeIfzxLO/JxyGUi55J7y7wv74uUt/ti0waxVMzw1L6mF5djMUg0ncdBn2gA044D9HDxskQd4ILY5u/nWyO0i68GmTMe8UJYXpoOwWEPa1WjOaOr+EAKMAXAJsXZYUHcnO5fy45YR4baMfOrJmipGZM2TxmaDd8ZPOfnmfIGPMmUGboY8p5SbzSkfetzMSqnkGM8WL8kPTEEogXFOpaEKiIPQmAi63Lgirf2UqZNfIYn5/D6fOtavej1sfmO1g8sxpOu5K9SE33KVJ0wD3OdgKtXAEMql4U/39tdgAoSwhRYC55HuXpdLC3DqxQLClrg8H5kCqCilDfPwJxOH97tFi8AlmP/b/5buEkJL9q4DNb85C6q2/gZ0Y9c1D7PTV7QFUeb+rq3nWLdG+q7zLznpzJnlx2F4Y94nQBd9SU/y+T1MXBH4Dgo9OuDdkED8hKv6Bw2ErNGqOitDaJx9WsKTR5EsHfZB8Rg0v7aCLKgxgjqBhxy7yXejIVFXeSpHuxghkaEJj98n/F1v1FiMaL9MkK/2HI/8aQBe8fEPGnPK0IQAYIaUVYyKlgWsbKltiQmqDTa81aSBWJrDe93ldGlsWmTsHxr71VDMQH1CYKd+1k4T67RHvZzI+14yb9hhz4OciGPPKox/9Wzv8LGtbQkNhJfG4ZDJ9Q2l7akFkS+iSt968zxc6f+qBMNwyrjNzagAP7pii2v8PEcfBXOcx05EqHfXdXZjBsSynAqh3N0J9MYwW6kXUZKEeqZXDZvX+xZn9SvOUbKr+amM2U9Q2gWtRICQ6Ge9hKYf/5jhbQ69QClPF7E9azfIhSJhSvYbj19yRVOEqXpnbosrzAq6Q3PRaeyP2VrKrxBA6EWM0cMji/1BhmR3FmbgH7H41UCMWpc+iauqfpuhJeZH79Ci1VGb/ZAhyld2RrzT/DJ0bap+KWmnBig8MyzkGiF45s+G+YHJHfTnN4K/lvDr+EIE1bDixV8AaXiP/COy0TAjVvMTEr/WMQnNuqkB65dI64Sp9tcyj9SkBuJLaSVeqT0QgODNTP11eoTJL7kd6jgImY5A+bqCrX/FVx6GQ0YB1R56WUOF8sRbi9TEC31VQmC6qO/t6w+eRiYKVMVA87ITMUeGK0ecGzgwI3GsEAwv5kBk8//nP66PUGbO/oRrvdTamnRH3ptZxcNNMIoEPpAHX0r+0XYbEm6sSA2ynvDo3qd+f/Dra2XlEL8aj3O+TXNQ+o2ee26+zI7Wm5AiSNl1mRHK3p6y1l3J6ekhEEetgwyLP8oRsZ5/tRxBiLEKBXNMx1jW7EtWm/5D+XsW02StTMGpqk4PNmT8L8Ryli7W9SJ5vwcG43+96hT2lXRH1BJ18IQfPhi505texUefWvZX0x2QdYtM3CR48rJKpI6ZSb/SvHlH7OM/VnoGChCPP/GIhhjTCsqUGqHfCv29Uxi4T3/wZ3J7oLbyDlB7Yec9j8XpZyw/YRCGQngGrooJVMxW6gBxkoweWW9u4a6CSAA9apadUYcuesCpSGpj1swUcIqns4EhVcSOTVO2NTpv/rK0Tb085oIQBMHQ+mHMV+M6lAXEQpc9wMIPrpaw+oSA3pmgjHKom6keSD0uA0Cgn6aox4Jgl1X2VM9gS+c9QGBK4zpI68h9N9kUVHFplMw6AKhqSJNXzb/VCfaWiEMHqRMYut+vFBh1tTtED7Hbi6bWOe4EeBkp3VeXeXMjDXLj8vqw6g2U1Dal7VPqM2AeW+4HyQug8JLykQCelOYBJKnKd4FO8BvSzFNLXr1gDfPtBd8aOiy/a851rxCD7xwxqFDkvzPF24YkB5W01UW9cqaLnQyZ1EeNcTGbRIjCTVloyYE2cRwj9zw73BvEuG+sFzAjdaHb6sE+GHsW+srhbrOTw9QeBH+YRkZ9Hi7i2xlznzEtxPvBlHP/hGiqZ5VC+Ypjvgzl961dqaTC0aEr7nkQLLshxEmliXwmiJAf0uTDQ8K4MG13MildtwAhHuJI3Ma0yPC1j4CVw1rCyLo2EMBUpc7Ghgc2TpKmgmEDAtQwDOGXpW/hVpT3Im23AT4LoDPcsaqp4jrFefqPKPtHfdvdwzm/s/DCdlf6n2xKgzFdxJvw8K4C0aBJPOVI5+tlkJQazWR01S5Yo6SAOcpfNFQB8On9aOkwse9umIJIvU2sg0WyKsFu4INOiDPVNmMqgLXpGBOchEdtfBOLoGbiXf2gtwmf1kr41eczNfG1AaevyI/YKcAtC/55U2D6H+RCULTz+CjpknlndornkGtYSaWwqeliPxaabX4jsm5cyDRHIDqlQ/bbhCwvI/v9MQiUnireOiCh0BfTG23FAXJ/OSrRhr4yMH98rbQyYZcBscAzKXzPdHShLUSdY620fn1HesMycHMuha6c/8m5UuIm/6PMndsjiO6tcfXR20LEtL9hZ5s2YJm1kY/+ZzCXsMuZyKKI4crOi7aUuHQ/Oe1w1fuPg7fiSree+4BrJAWB4CoI3LdeG1NrnNHnqwvhxZcpT0ggV9+4qH6bsmZE9JKX0gbRpKoagT+jMtYikkAlFCzeHIyoTgAQlHHmLfTQSqeZ+9fdEue/MULZDT+H+WhEZcgS9oS+uHw/BhCX/8QALXPiWo/4GkrZP4ADHO3zl17F/4fCFw4MJ712ZYC6vGsEy3pFer7ftbQ0ozqRcQZ5rejvYrrm49V7UXHnQM5avTsDVItR+HNwi8CDtHkWBNRWoi/s4ovuAUOcdP1sMc3FQ6Y/MuUT6S3gKEfyIoH4kdsb72SX1NAMsHwTrpEcDSueQBDLvBrUpgSwOg/MGiHHNf6ermfn4MPud50ygsCfnVWNGNaIFQV14dws9FE3/NQ3nE4C0OpiwYUuStOaKhWLFCTVpmlyf9f/CKNDgHMrmQclhx1BFPisJuMcj6dGCpuNYJ4x9o28ru4a0O6W1Y1ibcXo4HnX4UJatTjFbn0Eckc8EyBTDXlIDs7sqJIN+2zaAeBP9Pdl56dCqqkMsxjgvgIG1RzOMjZZbntSUp5/ip/qBk76SWuBuXZypkVzpwJu8mGZ37cs6TQ00baylEJAAeiZYhTLHhGdXxjfMbXuxlxMdQ4om1NT/PrVDP7+V8X6VKxp7AjTfsd0W3wqRtkHoG8y+NMGUFNcgPuXDvCKi0ifbWLp2lAZ58MtUBU7Fec11N7eGvOVMlFhLiTbATIZCfVoSPjXlxJetmAC6iF1Abs6+yEMrvO3lRuOGYeeSquV7BWsRfmn+PPaQRmrKxoxuSlovFtkyCnBMEScGeK3YBNBlDcYKVs2h2GTq53JjMZEy8Z8m/GeidfiGi4/9ANUK0vCeh+OBUpsJY5b8QKiyqB7jmPcYXdG2YvzqHENa0fAq+DvxVbxZAMj3U6vpXpPX2AyVT98bo/tUHP6A7mOJM1mGkAOm66L4GEr3Leme8H/rXgAAAQwGMpmfP2vVpMeTKDB5VchnHQy64VVYZZ9mxW4lbHo90a/5wxfjsd3FZvJhz1WRMfUqn0uzzsxEieffFqJykBwMPBXipDPRCc/xPbXXXWPLZ6bKc8T8peZc4LFa0ya51vryhBPcnbP4eKq8Zjcl2lhh/CY71Tz9LXA5tjjQ4r33AQfMZDPRE11Npwov52lJ4FzwJ7AetALB8LPWP6OTsULe9iNpEcZyyAvcM+UWi74dHWRTUnseRwJwO2xmMaBcK/62weJUfGE/iQ6stI3VVTk5qgKlNpRCYin67KP6HtGOwEyUSpTu1MPGKKDWFYenopCh9INn1B86klK0/x64m5+ZQn7ucxi1LMIsdE27Z6D7dUJ+Rca/CxEb+UUv0EDsOaNjveXF2OD6nBU694pPhWKaGYrR+/hwMltT92QUnvzX3IWdndipM4T/VfI9pwixsSYfUhO5uu/WzTa3plDEMKLkZhx4iKEi0b8fQEWvZ21IhONqa5odiYSY9TN4qRygbUuLJwr12OTsBgLrfDAEqjAE1+JWw2g/44w1dQVvWMMLenCFoMsX5phYMnZ8AApusJYzGFMQDNH8Im3N3GKxrgP/TYFsIVj7Fy+kqcXCoakDai2xwSDwynRDF6LhaAeoAgyAZKbicSmAl2rAjnkobJ0N2WgzPG1HUWg0TXTWh+Ca62ysyuplbctA4dwK+3uuTSnwYa/dBWZsQrRjisOdQaESG3V8/Wl9nTMZRyQMHMJkQSacBs1eYwUbaUBdbQBnQPioX41TRAd286ZMhrrNu39Dau2ZVgtRRzuAMgan36/4mGk5ZQi2WRDBmwKgQFwrH8M4EMALHFUldHdcgPksg5lX2YH6+99orPHXig+tgvFvch1UQY3a8SNtF4EGHpSWUqXrKRHXDAAZVVVCiv7ZwAAQnANegF8h3mOHx8r4Cmv3JvQyXa1z6f4CEZr2iybDWIVpgcxRXGGbDRUskgmKws4DWVxsetNdez/vxLnoZR1fC9KEJEkSmDXZ6j9UG0pHqGAh9cSIxY8SWVMcsGElfJpVLZyifoi1GFrBoT4rQYBHZNSz0Eb/z5YYWNo9qb5k1378aWFyLI53cmL6oKIYZ9U3v70Tco1OzQOGQn7/OdwkqUnSB4xgAT4Yv3iV5iVCW2m2jSpVkDtZimFp7/ODVK1AdGPAtAgCqEOhK5AXT30GCo9vv+RBk22USkLkRlnChcEMcfB07wB3XV9DYJs/Vm8I1Etuqf4YXVi/zUdqCx43tdr9sLlSJgImZcmBY49hOJMuO/LHwvmpF1vmyEFmHmBo7BCTY9YhdE1wAueAyDfI/cPz2+DDDHB9xQGTTthEs4Um+LKIbTqbE9OlrEZ1x5A0kcubz0WRmEoulMmM+RDeR+rkIRH+TQNTRWFHnOANxgdXOvfYT0ZkCB5a37BScQoMy8Mer2F972XnfMkclvtbgnTSrwvAD0TZlWXX/dSJ9qCZeH2OEe5tRYewialNVARvcdZtH5d6wSKmYtuYBizFfOPhWC63fG+DmQMaPHByE/bJtYDyd7oWXHhItlap59PHE2EMmZedwWzrlxa8hmYTwvuFXssiL7t378Qqc4aO6iaUV29J/k1sI8kxRs0vKsFZj/xsfSa6Sh+2XEiiB8mQhCFwMgEUmEBg2lLXTHt6hzuwugtoAMDHXof8Zkl3PPfT2ya/xmwjEpiw1fs6bCL6iATWNS88B7LFkIBbTS+IbTRznP424hsoVXUO9jLBgD1AFKgMYPGFuyTZDpUoKtBBY+iMYAeCRfsihAX5pEOnWkpJoLJ9Xz+1zhE0IVF4ieMDWMFmf8ppzKCOWWsBcIIUo0iKhpuZmbD+WdJsnp9urPQr3dpsJdMb1krTJt113ZoycdrRxw6AxbwRh18r3Ihcin1XB5jKVadjX+0AzzRemeBxgwANJnqAnnx+bkCK3vp8l/sgCy/yXuPalotfIh/BjqUBMgLlIIICMvSLdraUzDH1KCNQVJ5TuBlpPNgxyf4YTLph2CV1BEpz074EDlZ/cufcjcTsEjEUCswDtMfEI7tfIUMNQlUOiqkYP0tX+N0W9L+dODEycjOqlRHxQff1Z5Mlxs9nBAGZndAhDthJ5joxxTJ3BolhlrwJEBBSggWzWKMiuauJA7pUbKBSPT+O4Y0RABcSzmvSjlMkhEDIZ1oW8qoTgoLiQoEMra2V9gC6+NG5NqfLjo7uYQokXD9RgwYMaeFbA2OKcD/t7Kna06ap+7IL3gOr2IwZ4I8h8wZXWIdms1gwjjZ2MBR5b3iBM9ngKtIlRbqT0NDTFWzdLKyyS1ut3eoFSb1tMF4agjWBu6Bq6LlfKRGKmbBolF+p4iVgHTQkz4/Kg+rS1W6+8leUTyUgd0/cgTyAG/H9ZJSgFD2joyhupJ/FYxQGhBUIfZsEsCnJA+gqjEEOGro3JBgayDz6YAKMYaHx8ejjRpC4PeEtGcd85UOMM6e7iprEPAA4oUoxw+K25pjD8P28+PC5lZHpct/4PN4YXnoRb3Qmv19Dn9aCAHLVgdxzvzGSR9kKKA9PdcY10E4dKzWKGt0Yq6kat6cCMWTKAF0wAsWmaC0S0/1oDhQ3qUvMW/W77+BxmSXovmQKCvfOMVsmA6qM9CIyMA+lASDQAl35WluqwBxTy3Ss9aFq7cEcwI0bGlXGKeSEkGbl/Ual3qaykAaNdoY5j4fYmI/IAkFNP8gTKK3AQN1nmPeEi0pgYlNdzIYdwhzeON/tUAC6kIWvBrX7S8bwRahuR+ZSEDijeqAA/2w9qK4ivVhTIgwiLCPmIKiKbJUD4DGHdYluh8XH9ADf/v4B8Bi24AAnNLT19g9FD+xeicHCAQFm4GqcdN8CxIFbTeA9wLVffE6ED4ClVu3Y4Ko6V53sLxXLM1fCGX2w4deGo7pPVRYDeGBdzONKe3Bz4+e72MtoPicbL64ty7wCFknDW+DZwexdlYleuIIkC74t/q4CiuHcA6pTiFppypAd4m2fBMExZa+tXaOlngtFsT1HJn/Ziv3o537Lfgk2QV0v7rIsAG4QPzI+myT1NDgO7kvbZ/U1fDVzpHB3E0I5GkLCjLOz1MgiaPSHqAoAmxwFkKdoyGPDEM6iyhJfeTloXPTCACCtS2Y2bDadkWAAdq7D6a6mhwXTpW/UHPAGPB3p3thT1C0LJQ7J1H2sMXjpUlfbEWWDTaDnsis5yBh2m6WxJFbBoC5vA1G4/SJnOntoBB3RFdY0lvK0Lsj8Osl+AAl7RL0L9XpAhHxuRM233CK/SMngudoEMMQGr5KFq6lLFIj3JFTTgGr+LVOzy0tfYQo1T3K4U3hP3DNVkSjegB4kB16laoy9i6oexpZXyC5YQnyUHUEGxi9Y94IRx2hedKlkVx59pMAJ2NlaCAvYVs/MdY4lT8bvOryIRmgdsI1mxT6fQAJd/nGPIUXWNhjAYRs0lPdNPV++T4lavJ+f7lTytAeU8a/UgilAaTSwXskREZMd60l6VPve+1JnE9NHC4bBtkiGOGU0DHqIujd0YcBhklrOLwZf13mZmMnpFJzYiJBXp629/iMuM/PPZPvwPrMCLxQLXoJNdafgkgN3LGPUxSqWn78AgL9ADhZjZG8IUKKnh+UvIFA1nLcTHkoBLOlqRYinS1hB6vMdFoV5r2Z/YXtiEIDC0HqthsB7e5W5oX23hHDvFQRgD9QrK9vaFlPCgAmGJQcJD7MEEppvDYEXX7ZcO1lOpisajvoDzIAKipwjghm8PCyIOWzGhEWegC7ov+/5CF2NbrdW2mgBmUn11TEvZECUaBB5sDUxtSvM4OtEwV4uzQ5eiMJZbsQnR1SFJhefjuMqHgPB9i5kOkg7KrV9stLazOXKnjDxoqwpxoJVxsqnCRB5b/pSQwfCk7vVIfp01LHxR7hrIC4UFYewvEOb3ODo9ZosX4MzWhcFi2RCbQ457LWLvHDg8l2vr368hjWo9A6XenidyDKY1F6GG5js6zGQai8cLLnU847e9KGHExTAQT/QiUyS58DTynrzBx6h9rt/2DKO2LBkGb3M8e4ZKIYBTPdPkiy9KjGnoxNdyG9gbQcynWJIvWgFDV8BZp1NbvTExpI2oK8/L71v/tWXDj1UmsBEOuLG17qPqu5M7KK6L5amuZZqwVyNWOz6q/M2P8T5/NksevZEverUjJc5VHWdLmSiA9GfJwC8czSHtd/DR3fd8WxA1JT2/Gpato9batVqHtznwGyhpDrpC3MOQJfpwBNRYHAQdDUrKvpePX96TMedT0hNmysgOz4AlDDvM4dZ6auQ10mtrwzB2C5v+W+2QZ6SrMybXSBwQVzmB3jaAtsq2cF9OMecQrZ48cD8yqB0jFM4MAwYCJNO7rGidC49SNTRhsCydhc1OLnBAATiY2Nc4Az5kkm54/7EP6s9AErd4Ra5fJLl55wGBXAH8JBDCgGj6gDBz9KdFd8WQHMyAoxhRbAm/wEGfBCmzSAQIejoC2GvK7VAeZokOvaeCOIYXHcC1U6z6gNEGJESqtl3GOpiUgA9On0TJtSw+xkEWDQoFicRaMv019ExbyoxBgngiQO/xZg2BFm24BC9kKmuzLUVqJUZzZRpiL+Vwil7VwhlhFAS4cD4BARvteeWBUsh178QNhI7fukNZ9zxM2N3ho6K2tBwxWkCDrVqWv9C3nPMTqt15TI3/gzAC/UT9hViKjyQMnTbLKIkj2nARfGDDHUMMYR2QAr/5cBB7u4wYoK5dmtf2Ua/B2Qwi1NFZgHS7xxx6Aqcw9E+yt2guy85rNfsV/3QT8NHyY4wQOyJ+MkvY620NceDzwrFLTevQj5FJD2mDDWewaGQDkANxb1GQctN4t/mgozIgw8sljFVbDVvwEsILH6Ff+b7PS8RFULvCyYfzV6hanmZbbLYOe2kJFx98b4P7euiZaL/Iz9Cjp7svWbd/esJM6jqh9WKaMXfI0f/UYXG/ZFEwQn1v06tggtlz2VNDxqVAkjw5LR86xtcb/WDSjZV1VJhv5oEy8fyESMYWFhQ75pUiWnul0UXkp85byza8AfeDJuFFTE2U9cepRFxJQ+wH+s4yTTDMvAF9sXIC4GrpUWgnhRH4phDAMki0NrjRQ0zVLWxkT7pgGXNM0wW1X2K6zetkiQelZQ/ZtcKIrSDAKLuVIbKraIiFxFNbe8/xcgaBwIbTR2Wg2DFxrIFu8B5xBkPhfQjGPqwd1afjAM0lSB1CJfF98YAKZFuwRUvzEO4ivh6myrRM6MMRk0AcjJxB0XwIdUrg/etkGJwm4p5aALgjRgQs74thMXr5Ais1YCsXnDi0SKmbLn38gnvoyGsX/xMGDyFUIGZEWaYX/HJ67fgW73n4rWTJjLkT9DsLw3cZO/XQdWqFr8rvIWsG4zjGrAL2nXAWd+C05+zoYT0m0hJny2Ol4wodrYhP1sworKtxzJYFbSMr2a3ya3997CUY4YKdHxsv/AiXCPKMzrwfDz0O1SbLpe5UIFlLcDRMc5ahVayWQ5zQIjsIRKlNQ+rSL/3rU6pRI0QfQ/+VVUnihlGMfwlCOFz6+cwveKjE65OicE13gJmZ1FxWZuTIyxghmTlkDmttD+KrO5Vc1iggF2WRdkXkaBBGiAQxiEmYHp9mnYvjjckBxNA3s8JFBvwYKed2y7TqX3m1a7Qwmqq9D/UTnGUVCmNow9ayV1IXN8jTBWDFkB9cYPeoTpxTUQvgIKVGbsaE1ekHorPWu3Pvso2b6SxtzQW1LLy3QY/hiPMccI1XRqrt6N0tSumAnT49Do8Cm8p7M0mfDjbtM04A6mCaPyW4hEBK233n0hj5xzWAm5KBEuY8QycjNdXkwPE7hB+BdN5JJmqi4m0lgqtMnoeASCzbURJIsTQ15VJSdaxsGDSibe+Imd+w+fmMoSVOWBL5ZJXr97JkhEmtiHhxf0heWBSrungv+HlQjw5G9obvY1XmWW3A3+iD5X8GUNdsNrnwbZ5Abb9yMNEucvsF86tqaXsMi8UuZqpusPRGivXsfFhXyfKKE1MeRiuPYiuQB1D95D7VrxCG4mhzNkmPWWs2KmwZKEJ2On8WmzLbZFnltVtLbiNXteQKDGKuXbErRoGlQ6gk3MfpW3CFv2uRelAE7vmXZavTk+hE7EeJVqVUJ3VmbcBEW7AsrC4GU4S1It9LkdbQpK5EM4WJ7CALxR6wh51ePFbi3h3k55UKvBugAohCZJUOlNaTUMmTvw/60635EsAy8APZEZpPvb0hT0GbIXC0AerkIA3AiPsi+3UwpLFUZCfvNE1NZfbhZoY8dLxr8lRxiOxf2mAwZtWAlchs2GNqNKW/7/InJ7oIMCldzQmK5a1WwNi3m7wO5A93BUqSFunzi8KW3MS9pQnMqiTvmaJbyqXEHQFtSlJ0ICiVSid5mqcMw5hyAtd5A0HRNUgyn+JX13/ccoet/00CO/pMTtHLjqyVmDZNiaZWXOpRj+qQYjxk5abnzv2xpThpYDdC1PYNIu2skeCAOfiBggEAD3C389lsa7BLFk6Dxsp6fU1d6iMKaViErOqAN5ARi/ViTgBxSYGjaplIu6To2QfV4xj+11EmuyYAqulM6hymPKk8gFVsxEpr9fcETadrP8A6MzEMZN0VGyVWpFwqjgcSj/EoFJuR5lPnHV7FiY8vRy3OQYkmpkZhQqu6vgKQsscSD69CMwwl+v0T9iSWHyKjAgJ9rHYbHB8mvw9fTDH5OBq8rd1WC9kDstHCARAEysACLvAXrqgbYC4tv7BDw42xbZtjyHUollVThQBxBiIFBRn1SfAcAX7y+wf9+ZbNQAUU9GnOS5R8Hka0iGhXvSFxqDkY/W4r5iEVAonA77agkFOXCOB8fwhJn3qewwIQv+LYfrEFyjKdCEQSCMGBD9wrlABT6lBhGlURJYfNIdolfDjTr6XJ7VPFIxPRmKbw/79HX6gfEmGmv5eyBSW8QfUXD/K6uJEWK2r2uaLG19nks8gl/gZheQe0nYRKBRDlcYHskKNipBg0k00RvQ0MfNVG9waVRuCm3W6DxUERB7IMt3AEf37vneyfeKwcTe7+j6FQR5J/mpUCr3NoPmGiHG3yfGOdN/mODXiGPQJPyqAxFZZYDgvx3FiddCmBVlweSLWwPxdi54+EV7cobjoLvXFXNU3vIHwYqBMi/+Kz+Bzjqh3p4UY0D/nQgnQo8eczaE8T8DPyjTjL/ngjilnl/hvxx88qle7swMxl3Qln/Iw63wucomIH97Kgfi64IG8ADHZNWKRigPelRupcd6aGgtCCbGBYDN0r01gu6qwQeLfWMwG4bBiVD8q8laUx56+jNZQbXKICG9b1PoXWiz46vBqvkNlidXYrvUHn010tS051bySzw3txD/aCRA1N5L1LER+QEUf8gN6QpU7vfMAKDEmlg1gMQV4fW5GHTs6wnla2OaVHgnCXrdQQ2zdTpBkYb4IHNULyBF3+QGtZ10OkXhGqymJY3D3ZEu2x/lDOYOrOmV9aHmrAV5z4xTOa1Vjn4D80fG6HApnD592LHrQBkUMr5hmF/aH7TUjnzhnRjZgmH7hANjXEt3q33mKdtcj9gn+RC4+80kzohcILmL/DfSax/8HrW3Q2H84s3rxbf9MWRmCSsgxxNXnPSz8vWNqmLHLhPUn1jMnvjY/vdqIrHE6AXVNm/Q7WJSAQtb5V12On2X6fyF71yUz36x3aPzjYqvZn1dLCfBQWohwm8pXXHGYVsErN6uvsiYQIxDKAYdxOfdiW7TTVz+aPXdYy3/83YsZUFgYZhKRlMMBKMeHqp39rxQkhleOB5WvaqWJtw2PErP8O4fvqJ/GajntK95FLbh6czowHMg/B5yNsBci1kIv85O76oKSAr+jPT1ZEmUy3rRcgqPfa2v1LUrJuMn7D2y7eD8CEJmABADCOoOLMym7I/++kGWGb6rDBF/Um2vAtlorGFpe/f/yKKVtH9UOESjjtlc8dhPrJkEoDqo3cV68Be1Qe43EDqoX0hD1Jb1y6Vr2RTyfUtco+axQDT8wyL8srIrgfK8Qgw8Tj7AxK9IE52cA113GS9Vyn/bYTXXZjGGHdskWJuVA8oSOeAZFFtolz+X9eHV4X67CyarSm+i1eB452yQJBHEXbdqHHP3SMK0po8df11ELqkst9fYDha5tq1RPOerEC9hJ9ywsXaC7qsjIQ8IzifjVkk0F0qmno1Ap8aBfR7iMdoCJQquiZFWnS8y8FQUQmJnu9ANZdDW5TdLkj8yEB4eHoS5Z5CjmX6r2APb0cRTtljHL2B41ZsLpK5C4l8WlAnd9QIq+LgcJYMvTs/EjraKSDAOmNQBZ112tBIJvkPsLv30LdQ8hQVjPene3d5Yq1CNWN/BplK/idtXudylNA3hPMKNh7BDbeIr5Bx3gWMNBrIJRFi4ArSYmgNsgADJSqMs3RXy6sMqu4crZ+lb4y9InBb1uhzTTZUFZP8SPXru1w9jwUHA9pvgAtfCo9rK2pNhDZgjh2tJLTvQY1AxlWZNWdjdnlZmcrJyHN9+bpKM1+AmJsKhPyogPyCoSFBOWKg+d1PMpBJybeWhw57LKPubD442QDHspzcqdn5eGBB2NAfGRiWX3wQ8eggXfnk1x1+hYAw1hhAjjqIhSkRIy4v9nRgQBZANbRwovcjYCLH5EwJNlxgrFh3laDqEay4Voe337zl+Gt8RpotyfaAyH4cQbW5xGExEWzOaNe20Yn9SS9SGIf/WrFWpWLO3CV0RGWoZwc2t35Atj27JrZrn8ITcUTnc8BgCMAMAxo09KQvNZC7GXFExAfYc+lqqstapN7aD2uKY6/IfZQo5stBE/ETfZQAHhPIOwjkRnEDTq/AOw6DjupBzhV/31AAhhLEjv2i/aKde9yDMcgiaTiprTADZmwGKL0ez13HaOx5UuyW5vw/hrZhyBP7gLosMegB8e+hpuv4yXkgTVtV7Az5a90oi/Fmr+QJau2X5Ng6NTckdPGwJ1jfhADL5BTT2kKielWd/FwJrXk3KsjnpvJpeORssosyIaN1tUqyc28hgJzvcvhsktdLyj/KaHTdr4hIaWDBr1Hi3I9qHJlyQ1pZNNIFOAG0UrPNDfS/uaA8BQdx3hyQKjTsRNjO8Eat5wa8VoAW0aphLQkFO2wsvGwF5/58+9mLUBwPhFXndQdUf5+2C6BjtyNNwxnRfHyUzuHagjcbpXgA6qEWsdKE1WRQF7aT2FqvKhLtVpaydAfdIwWWWx2eswMMJyGvEMNm9JNwUgJZqcXNWk28pEcTZfkBFrMDy0G7NGvC4g6tB43MaqkVXepyNBGPUp0ZQQ93eb3O0IjCYk69vm5ie3i5im9t1VnxLtAUv+j7NcGPmA1kX+C4wIIAOJjdUoppGFFy3o/ai25PtKDkl9aVCcLY2CGRk2kLfrK7MclXR4Xtoj/ymOycqz3FXU+2vbAiCidegmaAHd0RbgH0pDagAbL70LdvbChgfRMWOo78oTqgwt2E44z8DHSOZ0Fafbjzp/0FFniOoXDK51ASsZaM4EmLE9HBJVZCN+BnmFOuuhcWB4CJ8W4iHPQgfmDae83DHtONDhrYToXKWaNl7ACxSrTveHrlw9viko/WY1vrmoW8dpkLNBAFi+a151aWDVow9p+7oacuLc87vTPQifyMSkObkAXTyktMUpsomWDigOXOyNR3C+QjX6ZV2TAswyfPdgAfL3hWjUV/JIyUE4aDEv94yDTzEhg2p4AcwvtfiSGu86qDHqFQUosQsMCNLCIAEMI8aIyY/DoBG8wBocRO+oah2PO5FpsBTibl8slDSxsf6nWADUHcPz+jgpZc55GCM4pm1n7zkPSBA+siLAsDL5yXPLwWaKULkapXt/qZB1RRiFby7Q8RRkuhD+yBtMX5w6cCubPy0kwWmElQ1nC/kWiEF5kZnvsuqQ9jAaxysNaSRFylmJpEKUzZBZgVHoqppdwgC4XK5BN/u5t6meeo3MfcoeULEBMPWlAQtwhlJ1RC0tCkkNt4A324cn9kcl4WdjsSuBtpjVlWgU3SnnUXPbUR338slLh+nqGGDyVqb/+JFjGrXe7a+i+8ohqMyzc1raxN7tIuADmcFUmQIPpdygOuTz4zd1McoaPhNG758doZgH3/ZO9PW4Hu59Kb9cwRgfAq9ADysKqJPP7BhlpJh93+KDirADoyLg67Udp54fTJRsIuEosIsp8JjzNc7KqgUS26EuPcmLTSR9xgw+QAE2tYAtOKLADGwNcWuODYvfqGJhDFi87c2f+Mys+iBWz0wIMYZB0HsCAkFDchr6gRAcuBrlpsg9vxaQlge3o43RhIL+5ZnlluAFwm1A2+YdoBonQDT5vhQQz+pppgtt5UxFnPGDnIHZLZ3oenpExLyFyg1xP6GPWZW5M4Wimv11AAW1+DWb9uFhpOWtvrYGRX/hbAyzCa+YIFnUcBfxiiyMiYDD/0GADMeaCvCUwa9fRF/KZF/HvLiHXWY4cE9qVnAvKcOLMNeKMt3Zgc4z906msF6DaoEUPhNlKGpDAvhhfxkFbYYwnJyaLTe9QZ6UyjcG3bN92Ep7yJF7n9ChrNv1hGlbaMvfKL69bAaebORXSwE3bApazX6SpwyBuV/OJtnfdqEJjTlAvNSrWo0bl1oih+eUxS6eQgFLETgJWOfzm8Qxdn7uc8nwaQHU5em2zOMMDmJuYu5N+qjC1e3e6ABSqAn5XJdJRafM3hI0d0ufN1qsxPFPCUfmwrUqp51lSNC8s6udfQY4Hm0dO87DYft638ftbD7WnPDUpTxswabSPfTP6MhKbWryjAQ94QKVm9pjBI29wDrgBSkFuiL0R326thSrEvsLhE8IqrPceDK1Hx1UAya07KAD1H91uBtDwFjjQVhMx49tU74kIXrDTAmN+KNCDq1RAOBD2+uuemEpQZ+F3DA2RYlAuywlI+9cuViG///TBEQxXPuvhKh37iWbsCW9mILkaAcaMbI6FlNUDVMLQKNf8G1D/sc5MChV3Q1j2abeNDMKw91YgpJsqWRFZOaP4I5hhrJQKIHvLJSZQikS1FJ6kfwWxqDtmBjgGhm6gCHE6YCYDTWzZNcfH04G78/BYsXYHBPnaUDqQmkJohJnkpGOb1YwPiR5OISABWf4+3Ox80PIqtmLloAiABzlUKO4NWMGIT5ChI+RLY2S38CQayAB7IsLGG9SgAlJ9Rt1YeN3hJw02nRG8ruDwO0nLY6uu7lxE5Vaed+pIH0M/n2ZPGrTWWXfSBm4nBOBTdJbqSM2Tong3TSU6pjboRLCctPCkUIDXOVzABnrQtkaIH94SU5wzGSeL97trbLuQY5q6YLYhofM931MpE6IEedJWNVmERvzEwNc9Vutu00GGrjCEioRAgpgEoLseupMsDtPJWwER2DEBaKRl3ABAL4CbQvx1FjSxsk++SYtkPJaVOYJqNlbwegOr3twxEbdZPGUXL64BNyS4RQUy3AH9dpAF5shnQZ9auGwKGIYDypSLEfisX7wzKAsaN8bmGYXG2jJAC0t7HrbX6JQ4C/jovwqDv6Y4uB1x+EqOWxGKR6A/gtYuB8FEdxOino79U80P1kP64thRV4vUA3VmFYxgFq4H8UTsjaiI73sENAAxt+TpgmBkSS/WglMoRRUmXLeQ1FDGsJ9XaZgNSQD/BTwwQrs4uZE0m8oIfbt6baec10X8kioEiRDQMsO7+TSGS3wOEC6dtS1Uy5Fh8BLtlQMbShUfQ7+jZ1OCUIbzpOrtoKfLKE5QtZle4CnrLDRo8wlRLCdrat0lzx8VTNJ/xgPkwvF0rAqodYUv+PlGboMDO+weiaELf9seDHzjv75o5Tp7idHJeUafadvAmvsw+MSvxyKJfRXxzsscbgh2UXSSnzDMKeEGvOzIPsIwC7NN3g+wcyx9gbBe3mowuprlqVAOtyxCIibvPBqGck+t2Lh6gYWAokX6hoLJAqLzmuQnISm/vSihxd7p92wamcS29Synpaw9CCrnIRQuBsnK5UCXXvNRM+tsjBRIvpByVk5gxS7r4UiuSCgPZpeqypO5jh1fBXSKp0/qwOEL0L/DIrkpRQ8Egmy6eORQU9lLHC4OZI0HgONk5kLNyIlIn11tObYKne+3th1RVZyT9h2C4z1as9YsBDnJ4w81J9yNLqNddvRCtI5rR9AWjZWhP4CCr9C6PXlh8O1FHsqFgLJuLBSr+q90XWF76/T3u4c4QfHEjI1H6z8CwJJxMgLXErpOgOSDCa0C/TgAexEJoo9yaUQR7Lu0zICUTAcQExWSOUAMv2QrNlXmbsLsTYjyOArixHclCFYAkfE5D2BHf3rBq/kB6JXXxQnvOHuNIZmBUuDHDyRhNhjDGaMYCA1JSiPSjNMZ1JnonizITajRFmGeHr1ZxpK81NmdrX1HVqSujlToW/+a091zper7AJhQAteQijUY/SS5m0hqgB0+gchocgBtgYCcGfjth5X4hBGIuOpTPzLRwUghG5SPZklSBDMgSFhuc431oFEpFAp/5Cc50jY9phLsoAw8ItKXY3dWFfOnbMZXJkafr7QyPu4NCHFxdxccnl2jE83sXIEmEN/0Az/QqBPRCmcbqdC1OAD/IEPeMQkw6EkDg3cdRdPdTaYy5qJanApoYy+7BH1ny7dwfnt1cK1tooAg4SLNXTVkO4aWjICwEEOOoNwLH9AsV+WhruagDC/tOkwEMAeVWLZQG5Qut4lxMaNwnj1cYkjD41Hx3pgnT18V/yre4dJ+xr0RAcG0XeM+8PutiZ3n2xdb9bITbjjTBUSiFTGoOoSRCT/MohbfM2hiNfm1tcRXLdYILfmtnalI1MPVLby8oD/zPRrl9PLu5aOhXFw9eaVB/8baQnKNdKi/pVTtIWgDYapoQq0+bQjE5TyHQ7JdSF0zYF9SA/8XUWYtK9UUxHd/4P4gYQeUDIaNJux7M28PhuYmnnxhX26155V9AUDYxviGz+1vwmYyC5uCsq4Vo/cbrMqMMegdaFZGBzb9ek6K6htLSS9zQHKfO3jlV/5PjMrJssasSaAB3GQ8eNy3+AsjRDl8fQnGgCk1RDbIJwR7/MyL7885HuRYUf9VKu14jGMgigjMujqGAGD9AN8iR243dHk+sHI4cqZ0wtS8EQRdjHp6dwinL00mAhYTmnjBKqETAX8/c6naTZ8by+J+USMWPjJAGfOL/rioJxDdLEWSP9A0LKL2ekbx7p9C8dYaHU9dqb+aZQ9lqly8pkM0xWJOwvyYJYifuLQYVHj2kLzrBNq9VBIFPHk0Fg3CoU86pB/cHiVqbElol1LkB51/rt7R6YqB52S0cULqvi/xR1dJUCfADOCVFqNU34trTHby5v/VBoh1TCorZkhvqUL41kNS+ktLH4iRqLd8qsqVQKYwMnB1wtHnOLITRgCADrXr6x0dM/m4u25t80ZLTPqhrTfW17ud7OPKRyVV7YZgMFh9oMTUPrc5+Z9jWEacRyj0KfypgpJUC4UQLU6YRTsRWabLZWJzjEpJnj5V37rUNR/KIVF+mA12gZJtgktqFm/O/WTO4Dg8q1fESyJ4ZCXF2GHKll6jOwslBhQxzn50Wrsvo80puj2e5onR8T/s5W9iXoMO9D2TlTKQWKqjh4wlgbScJivQ6bcuIXAL8q9FL4LdcdYFTJJBV0jbkabB9nFdeHAd63vqNzSSX5pboKjyn+XRBMw3yF/Lx52t0MUGAAEAgyOiby2PqzZwwPv/JVgsOklYdZoj2Gzn8xit22DDsKRJ5XTKZsraSFueeQkGEqhgue8n1xbHe3vVDn2tUNoz65Ft0Pk8634+REtwmnB+ulpgl59JDuofosv4dVdEDHL3NG94fQ5LU7ZawcB6IR/JHvaID+Odf0/rLkTUvVlTND04/aS+/wq9xdB5ldPRav2OUxFE705wNEIXa6ieQ4DE12GvxOMpTVG39lB+WGHcwyQVg61LskR3vDSIlg6HCF1P+kDOy+erbYMquTXnuNSPZcoYck5o7GEJHMplKaZAnB3ywm5qfSAHMa95DA8ScgrBTYazrmjXAYL7DXtdYVdmZc8tAKCugJOjvnga4ndNtN08Shuz4Q4yrawB8iO27vaBUwbFswQwZNh6YANC606gpqtX8ZvH2dNLwkaw06MHzPPnjpIJN67aM/mwG4+vXLxI1T0R615EkhA7zE9/VGLIVtcg+Igk97NaPaJ2QdU/SBfLNL34VxkP8sz6FCi41yDO7kTQZGwOZL85dtyUkB3fLtekJcITwQe4XomrVuPqd2IyIYIfiJhg1MQr8tocOxcLf1froBYJoSG7hkOyCytZH7oEuB6ujR3A8AFkdkxN6Pl4FlIKYPh0LeKoEEZLekW1GXZJbaMqVUJKRD6nR5WyBVh4wLzeIq2xndy+lWJNeGBKg32Thlyw4ElUUohEaKtVynzwYDjcaKpMkjKc2mIZ0BJymwndcAvDehczcSHecvNESD5bOlFfhw+/gdoqEgIw6AB5Y5Ep7hc/wouorGlUgSOCfzFqrT1paTRlG3sHualwTGvWuLGUWQ2lHIH3bSYVxyY0m1VsB7Lt55umAHfMtn0S9cu58x/ew4UswF4bhA3pZcGM21D7K0tfLy+cwWjbBUki/cCEVr7T0dMQaP/La+HdQTHhEKxk2x+p8egiJwDJl42EZcbaFhXq0gY0baDRPQlKml9PAL64t2153b9kYszTdvMJ8uRJ8GAQTfk8A56HDOVfR24FxClXX0llyE9ri5+07h4KCfbsIMUrhc4UF5sYxekBQn2UtIgkOY1AYbXfNbs6cZpB+b0pZC7JTA919oJTazd4DxYbGxt01tAnezgw48ymqNaT6JthY2AuHrqh5BhlBpTxMm8Njhgy9RQwjsgatVUKu0w+NnkBlrIdmO6PeIvYXUtc2Rb1HO3moNpNbIquKN45u5nTBxxIWF8P05zQ+HgnW88Xi1TJE0O7zYe/j20Xz2sOifpskQBXhhOW4yV75ELJdNmeiJP4uLEYfuckuMv/W+aBGk7GeiiPEWTsJkDJozBMVzRn+mFzShvKTUK8K5mRpVGhqv0F3TC5JLMUUdOtMruqEi5JyV6iDsI45p1sKhHs7exHRSbe6nv+uw27dhIUTiNhSOMNUU/KqJEWMbgx+1Bs7SZ3QanQme0UpVbps/uavmvPorMtqdO+KL8ydSLOh6CXApoVsCTX0PnY7hfW3814lwME42Cz97e3IrKEmsI4fACI22iEPJjStbNhlPCR6wajbEBfbOzbFyrLau3PwV5P9Yis15EcHzaLNU2pS3+A4XxqXw+aS1ct6jtKnsFCxsMcYpDOpiZy9GtewuGLOQcJ6jb1aZwf1D4AT5zm1HZkuhmZ51VYEsMrNndu1OIPEHo4QYxeMeUxwcuYblbDAUF++DgyBZtqpp7jOyrStVlP0WJv3+f6sWqN9VyeXRKYBukX53Svh9awoG1Ht9sq5d9lKQWbH9Mi9Bo8YQXwDR07kvP12tcZbwx69XpODjuO72Fj+Jo1MepcfSAp1qPBGKtb9v+8xWnmkjBbaYio5tBB5F/55ORaVHrN49xGtLFB3es2u0WV+cZCL1B/T+jfz+kL4rC71TpQMdqdYVA+ksxaqZhTh/BOUr5tOvGSzq2jIKTVZLL55OsPIRH4vzu2ObCWfI+nuUGw1l9khrrV5i0i8TnOQwPD8elf39F5Qb02dy4XQvWxgHmFylADIcr3uMfCZ7WMlss2jlyAed4ZOO0liP54Kg4M0ysMoHON7sOtUtFHOQi56q/4Q4BP1ge/G2k4h2vBAtMLO12ZW6MKyGQh/j1coW1gNXhhCT2dVVMe5yFkKF2u7l+64ZEAJfQbkD1obvqKGfyJBy5YWDoYZ+kvqbREgbnfsAcIa6cEXLWeeO5yyknYJHGLVDnvH7tRBD6XLgabd7UhPbL161FSj35GwNaxKxUVvUrtH/SotDH47U7/V7lRqp3BXxsFgsK3V95bGmQTanOxCi4kX3DPirozzDtWod791LzPBOS/QXT9v9QjkrwaceOEMLMLHC2gTG7PG/RyYJbIhXnWFGdB8hgbRh62xjn5alnXl6QXMZPs1jmL0bc0bwco+9JbuGEwWmPp7LZlFs1uz/mOdVSCOvgVKw/TmBQh7k3bbUDZfvVWWubm3oCgW4+KHVBCuv5t2rSfdmIvSJKqp7bTC/1k5GfR/8Wt22DHOOJwlMENPtxNIV3l3OZgSGDSluArRkFAsuoPBFZEsMVoHjq3J1OdATIfTUdEbcISo98+1HbcrgdysmxtrzSMak2+PfH3d8XJXAqj2PnoqCa2nOZoIGTFKnaitTzMuoRuEG8icMfAd7hwBcMIJtQuD4DDKXMQCN39yf4zPD4Ae8SmMx8CcWZLv4CCBwA8YkQopLJs7+JlwEKAsGlS2n6W3WoAWI5gJxeyeZ2VxqoATSbgFuIFpRCWALxI00PuFJ0KR3jp33Tepj3JpRtLZJakWeOco8rPIwcaCClf78uDiAuIwHnwJq3zxLYKqtY7MP3C/obqSK/3I/nFnX6S137ZispMGnRej9Sr6GGzFBcGybLnN8qYQ4vhmlVKb79wkcon7pmt6+QHg8f2DSVw6b+BPzpITifPwV+jyAaHo6xdHn3/WgC6b4Kc3WWVaCyc7laJJwAuIxNOA9oUuNUuGH6KNe+th3H0ShqSMbvwgjWANnw5jw2tnyKawqv36RHYLuKAbzR4ipanoAJB8kJMXFwMimgw0+PiszIZ82FMpz/ey3K5LNetEHlgGPLWJgeA/mP+lQ0j4mM9n1NjYypbuxdufzWIZdDPQKWH9I4XNOgIHQGSYfpwpPLbpQ9UwMERpkUUj+JpWLvS82ZFyOlpr/xZNdMpwIaYlPBnLEF1H1cc33jnUCC7SOwlSteS/7PTAzcG5z6lEBnzLoGxYM3A4q9DcgLQ5aRDZp3qJlvQWIG1pWZ0f4ld4MSjyY9irOa1L4X5/vcH6r4TBaIutG3rFmQima/sPgFfjKalIUJQBCRQSQiUY+kG3kUl0kYHiN/MQ+hyRYEQh1Znydn5M2TL7pAUZjVao9x4XpABXhgx6W+cW+ReITFwMutUHzKhpRbNqJdGoEoi5dHCHBxLfnI9Z5TR62B1XO6OjE/PjEfDya0277h6TcGlXW54n7eIIXkTgSfLNWqMiwgZB3fxtdCCBuPahDKlA1EgH8AeW3ZS0ru4WmERewp3lChVFEzGVXU1pkX9h9vBlprilB9nhngj0EQTsvAl5sJIAH7wBgITXqUQtGUkUHCgcCAydCZpnZXEhoCKLGMS99aDKtATKZQKNKnkXM7UFrrQB7HK3S1zhlc75gpLrCpfq4uQX+qEAFXMHeqgddSL0ACC57t6AarstJgXCFi4xoImrNzhWRMnBc/LaMxkK5sbNle6fBOVMRP10B7wM7Gn9hsOr20QgTVlS32ZxSgNT940tAIqGnTfV7okjdJFHX4BA2HsGOP+aO5JlDFtim025QOd423jUkzx0JSirpcACSkjH0hhPVJocJ+vIEhX5mJ8Y8VL7979rBoAaXGJD59kKnAoAAZABY5ABd2thGPnwDTo9QaDdSbTF1rKIkzTML5uEh9dy1hUHeVqD6fGKmkdVhSimbQyMSGNQUnMQjYwYQfAYuBuWlPVQtg7rajWNiI9pRGN/sv2619qgB3JQNaAR/9ybzq8fDNAK2LUspU4eEFoASlH7NYBRq+X5HOq67ZRMKrFoZ+BnSr3VWZxs/TDLO0goQ08wAOXaiA6C4GlhjC5NrXcY5KKio5yeqQ9gkm1FAfEUgwgETLIuVsJunI/ycFx/BRXyaVW80Hh1ir/EcgsKJCDxyMHuFzpn+0Akdky4lSnnu107YPGuZow6ysTspYzTANblBKffjtfO1RNjqyP8fn5b9YegUaNOA3ihINCLUddejiVspGw5PZHRh7WMBFQxrGOtPYvRsdrQAzAmdeiIhL0C07ANzyEefUBCb9wGiITngvA4ryIAS6+aphTxTPnIJeKHIDiaj7BROSajKmSDGRE8VknG10SVZCc6E4d6VtJrQD7ZP1LuCZVSw2tXMhokvVvnWUoNnyukXRA8sNR1njr71N06qwEpWcPZCWAcSRSIVkD2Qd65S7PkU9KOuuiM/MLQzhVXfD9aDYIEZYAGQU+tKAhIBhrKpQZvIRCoEUJjUtRaXoJxErbJtPhOjcqYMEbms+vW5C8MDVQuwAU3kQ3TYQVQTTsA+MkbIw87LKnjvnrXKjMZ+BYxCsSM282OiEi9FDnCqHj1kk/FMgCeCzR7jSI3gO+E84Ed9sDpjK33KEOVWhkECHfZu4hzp8EgHGb9tkSGV9ub18Oa0pRs+c/Jz6FsYJSovyr2JGlX0aCWLSTmB8UsCeeS2vU4VK/dYlosfIcyQl48R246BXnU4BIMuMJZlenxGTetEH7+k+9AaSX8z3ktAXwPh00c8KEjawoAYXcxuv+AJ8BwKnr4aSAB+KtVd01H9KNAq7joXunFOl+rDEj05idg0eRFncAERQYEMW8/Ii5RkhRiAHoQGuY9r+RCbxXrQtskRCCVehBVOQNXcg5Eu7URAQmQfh+Y4mi+3RVWQ0DmZCxUAOgi1wNlgKQAAK48ULTo5IqSr0aN4T2N0OUJkOny8miqL0p//9AiKNJTxMYfOPALwRsNbVGGmMXOZ17IZ6z0BAikBm6dkMHdZlxOL6RUC+LeBEjrBfYwiLyIHm7TG7qZx5RGem/M2ASjr6sLlYObpwJQB5GLXzrfDKkGJX5YPofoA4zMdyIHGK2k0z/wz4xuGPDI6x4K5I31MDxOUJIleWTG8qgNgkAXDTK+mnQMx+mcpJCj8cLZD22pbjKNc8EBBK2pUXkyDHvDIgcjKabV7TloDk3vfrXPtQQOzqyyowDUAgBOEXHXDfpf+z96lZfIvMQ1grJJVT78rwFoXB2AZGH8rUW2YUU9EgMlizPDmVei0y+A/B0n5kgGwZAILtXlDx9+mvow6aRjUlt/GEFzHr0XXb40EgNGtaUgjP3ycxyAGeiyK5JUxEuTGoMIaAQdPkm8mYBr7MSMH1e5PuQ4SJ0va0kn2EMBTMMal+NlKipJyKk163qI3LXeIvXnZ7GMsCfO/FEOngAoGMUZt3lCrfYS7wuSzyJwAloIZ1wnTZBtv0WT0YDjgVL1KCj/ygdRxvy9tdUq8+UiHDgHdxGwoU5J/DNWAGXehNbTSTKNfr+WE1z+iUbqsS4AOd1P7mEyeceO5wA2i42TpoCyIB8uUo2NSmjuJ+LawbJ9HEF7IpUhvT+BmqJj+Fi3nf7+MARTZbGj3PL0n7/Zk0mbEpz0F7IwWgAKtyPBtbSgF5CCXK/AKpA4pC4tejJHTF5fFVHFBQQqNUWXzwvMNX/cgHC38MyJeHPeP5hw72XWOqA4Yh69Qtadqeo6CO1hgPW0YqT/6MFOwYuISVRL6VNl57PeN4/FJcFDjb4j+OSRibG2yqXY2kkJSLzcYs0CxdZo6eMrnA1eVMQrn/dQAKb7OlTLKzv/5MulxgFbIsVn19qTB6jfv8THCpGhRlSkdd2e0zxnmJPaSw0Yt1qVzsi1AaVErP893rgsO1IHJTr8LwMA1VPqAJDkAGexODcMRqz95fboHguHiz6EGasZapJB9BodpwIrip3+4hHxeWcqhCfEZdvqwWS28A7RUbn6UoEWPnAiZwWWAPlqGYNPZD77Smw0nWn1SEsHH+QFOmjHgyVjoL7Ef9/92u0RDQaaKUYX3Ns1savfqBVBeBmeInPeNNEqP94PrUU+6im7tsy3kShjS9Bcfz60huOuSxM6zUFj/NfyLtBC3PaETG9VN/GjTwQnQUrW2xL/1iZRFCyDuHuR53iYwc0HbxMDBoKUIZeiwrRO1TiJp45KdA2LuIICueWZhDjGlbA4AWty0BzxCNcaw77ys/4M5nVlPpO7xosw3xwAEHFR7nnVjUZKt2CjuTm9Wasq7TS5D6V4Fy6myBmd9lVQPE93PMBNYM5LmSl3468xIofHgMOhm+GB0xQEyUuvzScmuy+4szjllDKcVvCxEuuXWK0CJYhxubPhdrhaWfhJhYVKB0Uv8QblzluiSyZooOTcHLXashqmHwXYRI9uo1/DaUhpFB6MhX6JF6uHJJmCLCoOBNvG3MPhkKNR2ozu8geqxyY5yB287eIQeOD+FCEy0DHKBZlyH/BuxZC0X/dCK1zyKC5OI6LzqDQq8nApBkbqlW5SAt02qys//NuCcrnhZ/6F0TJh9VaZCBbJ3+Ubw1ZT774XIfmpoIJS5z4210kilANGn42iSAfQyL6ann7yy/1lysLuAMAAAgCTsbsmieb6REb+qwWksJj9/xt7tHtcO0XZUnjY6Bs55PZAZuXdjFHgTpL2BVUcGGCFdAV8HNAhTmV+oKGUvp0WOmjcR+69shGRA1IP4GEJH0yzVDf3VcUXVPneq+z2vwRwm06dAj08rcj905CSK3vXpqxlY3FPUopVt9Dett1b47VWmLoB+Pk8LJUVbX2DyPb4VlfVZn/KVgT/8m/75aiLz5ruJ+gcXxwsfkIUZE9v1mf3Cht5XfI/sN2Dqy2W2Twfg1vHVVW4ecYyEqd3iazWFV03+grfN192eAOtPm7URrqsv4Pc5sp+gQTEZQizf99wM1q6+rTYy1zTbPC4fueP2md8lei026wfY0Y9ji/ez7ffSZ5MIhkvpkL+j5ZjuT13vr5j36twg5bY7wfaq8zcQc3X1rK3EaA1EwukwYx4K8rD8WJctgxIBLuPwj1ESkq3bSAj+v1Xny7+FwcU4sylF2h90gdcIVWC9qbMzx85kgMqtJW5gYYdwfy3EXyTVy4xPsviR81kKggQiGSc0Qg1z4kLXZz4cIIR6oDXKxIV3ys5Ei+6sfSpSGqM6Tq9G8/kozcouiebt/vDNAhO/TyADo7M1aC8T8oy4TjqyELtC8gOgxlYMPGZ1MRPJRtehSjaUuyT8veOIKGCurcF6D6clagz53CcupMEo3QfnMYatg4/0eWnnH1quKCyJLlrGJfNn2dO1L1p4SS6vYbUDu9al6Egh7WafAQfBBFj8eE0l+W7upCUP8/t/A7tzr94Q/qIBjl4QXwgtXgmiWtMvnJs4MNGoQ0IoG5tOqCa3eAlniAXbVWIfz3wbx+Ja7MKgFKuM1LeMVpUXkosojox4Hb1vtB8RkLqO6eNj5wacIcxfV8y1kPoMRrFMgtM71JNfoCrI0dKqMthy3jDpCvZ7Fjcmy0r0i9sQWDBLz6dD+ivUNyhQ7Ml5VJADRxPkZqx3yawZHBqoVx1ykoBHpySQ8C0G0S3E9DqK/fERraGgKxxvgn2DUSoXUyp4b09t4w6uvbc7MClP10WlFbA0pZG5JHCo60VZcwYbv+oJKGjegBDTQJ65BhV5n0Nz7mpE8h4IPQirZUna0GHosWCwar7AjrFUNXbfZoTGpzo12gliD4desSLMSuuStHyoIBPP7D+nd0GH1GlB5MOCUn7BOjwEoGBCLFYw8xhw0aN5z0A2JPE7mJYPfDmKh7oiwkg1Z4YQAtJUL3zlECheCyDpklrNuM1f2scndOJVqnKv3pMfGp3xWeCtPTb9cUwMuVCXk5ke+P9kvc/KigMpF7km47GYasvzZd2gCkQJVS5PqcTriDMdSPGfIBxF9Pe52wQ1Jkiz3jrc6YNWK9/KK9FB8RsM1WIkqKEN6udHInJcPCWwyRL5lrPhgDx3KGadNMJ8QKH+8empA8pG+iwWchE9hm7a/WOYSs/XBlxgxsizoKBz3L0Bo80HLpjwH6p/YoH3RdCY6eWRDHa41S8cIOaucQEoalSkuBRPXWLy4ESk7va4m+axlTTZ48dTMONsuYIx6w7720NiBrZzcw0wsz8e0hmCa8mULciSDGeGq4/NDb2Qu27QHcSgNYqn0LEMDUEnC0hCdDvCCmaCdQ0UTZ6PzusgaYXk9F26TyJGNMoIE14/3cStS34I7njN/ocS0GHYwh39Ah38B6cVzlwJmjeCTII80XMqt2bkxfgfVDdlHwik6mfOOL68J699YX0ss/3FZwa7Z38U+EQhLbVKpcFoGE2HwfL6MjGKkaOBzUB/mZY7yBhDoYF+4li+yFExHrSSBUXEZV2K1BQoEK52+lwvo0MWAvYjf0GK0A6hYp099/9nTptDZm8fQmjNk1P5mvABNKG9lQSh/p8/4fsp5ysaGxH8cCO7fa32QO+qUUNZI9RiteOQFYLxa0etLB41pexAlwXzTWoglmk7pNoLqYFr0M9VojqXNFG0Kb0KQKTvnJT9JJOpp0h34VI0SUnZcxgQ/9rZemO3ftP0Zq7s/0ceHwWhAP74F2Ewe34OuhDxnBeZcrzWTbGbqRsGQqn+j7r/5vl/kPVOo/jXMgRKW4q1npanboDyf66bYLk0lFkRetBwNQZBaIsl98opsqIDCa7J3QFDs7m11V7u1pv8RXy+0WBCKFoSEN/qNPhSdM5erqZc/1eh0alxJ/2lsUaQy8myeZDClXHNR7NaaEJ87urul9531RVabTfSon4HQVG3XYevrNl0B4bxURYXyk3Mn2p6dN07eLcOppfzkoXPKr/PhZdiOaEUj8DB6LD0rP9Bl13O5EKfn07aAWdKq/alsJ+zKDez+GuYxJ20yhsyb9jVv1Wbl29XWRKGeLeOquqjNDpMDZF7YWhuDce8ktbjWQegIfa1VizSn7U55+/VWWHo5HZIo9Lsi6LLezHdLQ7p4kuJOAhOHwmT9bAyJbCUvwu9SdMnABSDd8HX1iosexlEyQ2ew9iqNEO8CB4U1YVtzZqb8ZLdRLK4VU22a+gY98g2cq58v3QgyMdobfetReZokmdgU6ex1CqAFv9pzY1egBqWkWmTI0eB+L2Z5NDz9rjQI1cJ0b//51nxnl9NanNzMGykBi6Z30Rz0p2oti3DMpBUyBJ/zu051QNn1Pfj9fIStsz2Fimumg7ZVMxcpn6nuOt4Q41lGxk38T2//wxNXRgcDE/40wFihkcH04O/2J3Azajk+NjtyBjVmbstkShA93gzXpxv1X11BG5h8NWNCH4SlRsLTcYkl8kDBiWNHBbYnMO4NRii6sL+NTjtr7C4e/Va7yAzdl+loGjmZVALNHDgQoX4Q4oR0TZNdGZpuVCXP9fLDjYmYzkBdDqClCte7SSg0dEO31R4yZUn8gUl2bdK9iylFvsCljxWyqKXBmUAxowL448/VvANlrNjvrCFB1bbZc7EIefFpHwcd7xauhZp6bWdFytuUsrLcXRMSAAMZWaGHPVAoH9MJwrCTOMYUw7G1CCVIV0CEURcUttlfG+uWNpaMEToD5g61snNJdke10AKDWqZSgQrRPTfh6LuEAjTeTowwW29cK+udDQy38JpPsVCNw461rDbeOGJZIMjl+HXkyYMgowmiksWgUviN4CdEKoRAwkR7Cfafa4fBZSgGwDPrnzsOz3Vv3srP+11yMh0uFymQBovvox1twSQTp2ddhdwh05MGTlyazaWtcK8IUY3IjAuHwY707zFTsre0WbaDddFRl+XmWtk+VGUPxUJ4i77wNEQ0U//T+htpwzPk0ikmApuiLkgbiuggfVeuVCNMXxUnyV7jsWun3P0J+ZHao7n8smmLKmD39tIHhQYR02LtyIQXXzPOgdZaQ/0odU78TYiqZw6uoTORhgzhumHVqzOnsQTcaSUHIlxqDAt+qKb6rkN6JnVML/CGYfsvuaJy+he79fP1J2mf2VOdzSjigF1sLt6my/S13Teq7zAbT4rAPwXgcR1Gou7dN+1FgzBv2nJ23FAa5ABCeP+uClLHBREPSe1lQu7lDzy/xUtkHxVxDpSaSrogis1IxKe8EPTPhKIWMFqXkBb4H2vxCEPFrd0A2CI1DgSu6mWi8POUL6WEAOO3szcs/woCu1KBciOFCLyXcujIwJGq4iFfD69sESgEGYk1G3VYAKsYsVYnDucKur/sYAyv2WV2988cetp8g4KMU4Rv4AJfpJysUQPgI0CBVucwU7SSPLRzlmymACDAnW3RguOZgIZ+0DCZRaRRFFdkalh4ilAUCow3pdI7W0+7ywwHOFiUFTtIU7EtKoAu/oAsj2zWAcfXCx16gDrc5rcExlMQB9Kg0TKQpvsmz6VfhAOeuj0cjfwEqxjoEp6e7IGgL1yn7cUJAJTCYPs+3NNxzSUEAJvUKGJksAUjlTgFqdGyYK+NRH6WwV4IYDExWJkXUEUyEDwpP+iNU1FASy5aBkl1rpnqYGZ6rDslKDHg1lPRWqwheAmF+QAV1BTztDCrsy824n04UGbBhZuLmac+8wQejXkNsmqEJTKchnxwtpAR0NF7/eeaJf+AQLrG+eM/+GjlAsTgU4vbBchGK05jdP8/TbQcxUPAOhgYRWhH5DPEiOgeeGGH0OXp/O6Emtrwn4HcYAwMtNhdVXZ7qf9Jd3AwNr0Rla74I4+o1AgAHqkikpvghGoLCp7Txpa+VxBd0RpRh/yxhBhqyFPac4hVKzrV4w4If4gttQKFF6wuSLGTUzS28zWCyxgxaJWJz9d3QRj6KjgTsd1tVlGORvwzXAg2YhS3fv94ryKYtkX0LKzoHHnb/vMFCOYodGAU3kiF6nNX4JIsJs0o6uMG4FuzFIIV9YjrqNmz820BYIzdAyj6+kneim2WuFUGZU11RaeonOtqD4c0C9YRrA3AKhqEiK2UPVOboVLWHfdoX37ZZrY9W1vMPgT4dGRGVbui0LkQCDo/b2bIsH3ZGfABzPlP4L7t4VcVdSDvdlvm5qQV5XGdoVLXR0s9FyVCTm/JiJHQgC/bx1XWBHbFeWAFb/QUN6p9JcQGN6ocFkKbJowN5OGDLEZfprV5HCLjhm6aQJDEhHjo1YkmYBEGkTdHiOopycA3H4wbWFLE00R4hXeldm/i9VeQ6vYzCY1zL8mbQAP3EKfIMTWhzAd47qg4jR6r7jLAKZyF/wzr7+nL91jyiX6xu4mewHBW7AvB0t7udLhdeGpR+pjCEhBSD3U4KfuUjiQuGTn0kumVkAj5mQDPMSw22GKsEU09itXG3gFNWoHgZYSs321NLSBtiTOsIP7UgPOMBnoAjGXZKXj1Rf5mRNbZSNyC+OjVACOuI4rrsfsuJvItBnSLYXQWbhfRmtC2xgHmqTZcaCjgL3+DRsTMsNotSg9rhmAosqZBRAST1BgQyFSZEdwXV7hAeR26X0F9m0OXFCZxF2oiAPBgXolwQCA1enoK6HBwABL3grouVPmwIT8Xo7ThrQQ/UKpqF/ULRXlFJh5wGxPSbkwFjgB86s7PGKqDTbUCatmtA1mmEkpVMMQFo17vlwAQ71akdWOPEk95hcKLxRHv4CeAxiGAB034qUYi0q3lnji6ntuEe6vk5kvKiYIXoLNbHV7DJGpmfKWXxnJtKKxcYXnWrwmfBgyn4jZegDonbIBBvH4AAV0PC8ergZWPsUz2QJ42qbrCL1gw9Zaf/gFKZYNX/K4yWd6GPGUBkf78BXe/i8u5A23Y5n9jgqz2Bq1qjJNqhmZAsoUZijaMj/RxxkcO0u1lVzCJziU0Xoc3guHthQWbgEJsZPrmp77fr12z53ZFUhPt1jIoB7BjfH9bqZuKXrdYEWdcIJWuAB4IFkRAE12eo6YGuwa8bwP7pAjUUPwAT62kZzEyMxwYIwQUtA+jH4bpABG37UpxXAPeEoML1HmwgriGxxHLAG9AHyWyfveVfzvFOAWoBADZaEMOZTrpwKIZcFQfr7kY0VJQMjQ+7sacSgjaHBMWJgXbwNFPzNjTFWA2TiyDBYxisVXsXwapKhqlu+QKZZ1iQLcGGLGA2hUFMAMbygAeAiTIo2TEdP4zZ5hyUGkmR7z0d51B+ErIJU0rGNoWESAFefESbt6dfZF5GOTteAc228bGgrMAXIW7jKXjZHp8TxDcADhm4ywDPrJnHMc6KTQYuXBtCpbASn/qo7yt7ywFFyw3SOLFbUQThaWtjnJwZaH96LEwJboojtzMTxzIfM6qkOJFhPbZjU/VUBcwtkFDzoBYhao7F+wgFGzWABnAZ/xPy0BNvuLp7KwvglVc/OlG3J6cXhwvCvnkG1MV7IdMmfC+lYEfO9pl5XfmGaaFmT6RViKnZqtsbK7D03xVufPzxBJszQzIDld+tAHeIexaU8yFzBLcX4LQhJ45QVyChXZyc+yztvU5AqgUS3D2uhXPnv9AIAsuqL5MmYulCdGslX7QnszVPf795VZtGzZkixzmCbkclM/Tlwd1Aew4R6AavbMlUAOguB7TiyLOg++X0NrAlXyVzmSBTsQHtoWpwsrdMCgYAFi3sZQLL54CwQVLGMxiJTkhgFo6DlHMiElMA93Az0AihlncEpZDVxbOPc4mMwBbXT7Yztptynd3x+/e8bpMICF8nb+AAGjHNjoOthQEhDlzpFIILsIE7GEgCw2MxWcMmgp5+Xtv5jU6aWLGkrs4o1y/7IwI6/yBnf2LcQzWyJ4jp9nqEphOvuFbnzURas4L0N1AOYsNMS+UQ/FB+kjWxIpxVNiy0Ibfi7v9yCxWaFDyGNGJsVSUTORdG7UVT4cPImPc+sK8InoofnpVaiXtiu+KZiKUz8Q1bgqfIDoNE+PBPQnAdc/FNaKoGA6P4b1oktqKgIemQ66IMR2GvAilSYYm7BffMPzNqYISOPk5jpL0JKOmA7zGUFQRuhtJPROHEFX2PEBZQCx9aQA1E/OmALIeOnQGxiSnuZy9vixuV0F90fs/B8Pf8KogzSDDyB1wBvFf78rI6z2FTKM4rnn45wFXMvEXoJ9tk09dFsjomQLXkmlZ4o7h5EwN/kWkQKDGoXoKjNQ73Zm4cFf4OaiK1bhmoS2ZOBxTIfRnFSZuQjg2wLtPVHCWo2Ba17j9ZCB6e8f6pK2YmYRB5CDZCm/Bs4Ahb8HJFBp4acggItlIptNhRn2NjiEcdR5wQOUZmxIfTCJwungMcDuBhJddOzvjRAxptmRoTlZZtgSHXwEl2tf6KIQ+RYDhntv80qFjpjOtTkN0FpEzu7cPpbqEEB+7XRaDyACs4NLb9tqcVAF7htM2fqqUpQEwm2Q9DhEuRSAPWPlAEcMOSOMs9fmQmafLXzcAWemO7Arsvnj9KUx0VHHp6soHlmc9hGExyYIoX5fy+3xSJE2hFV5kCFlXIo4ycJO73Ep9w3MuF1/UEB6Penu44Jk0bTsINun+932gQUlB+7O+iUtcCEY0+5ZxSqR85Kzq973eoAjvNrAM0oXoBB8dtpKIRewhbVBhT8G/XwR79NL+I5C3apxFyZUuTf2Q4ZCMFrNONSEzU8LrRm5FQ6Wc6k/T2iAwYUpFhYwEJQ4wXAyIx0XgUHsPlD7aJzeV4cdqcdQq/+u2Q7H/GYI9mH4cWlZiIOf2YFeA7+rGIlUZjxIyF35jOAC4bqjFnvmtpHYRl4+qw/yBqLNKmi+sYAGuVOwZ2E4NUDOKy6ADbOyEN36BHNRXNrGmCFP+EcNGtYHkQsZspO9M+fIpsd8vMTdZB7ItM1w17t3mYa80ahKzE8KPfAPEASvzZuyEJlT2XgHoLCtjAnLUebKCKAQOCaZBg3AinJQAMd3ywzizIiLMTs9RDpuivxTrdPd3UTuc14cLbOEtweII8Cd4pzPmCBG7GAhJUnFxSMNm5cDRs25bKY4299vfG85Pa9U8qye7w9bO+XouL9oGSTd9m0v9YJ0ozOx02iXYaB5Jd7dQfIwVahL0UZBV2hFNfyW+L4ckQJZOEV4AsfbdtUxFCSnpYR5TBQ2hLV9W1rC5uc9aqf0ujJP3l+hUPoeLl1pJ3Wz1X31bAI1xW1/BbEv5+roFo3cue/LR9XkPTPmagYj+VMRg3VOoEGiISME8X4AViLWBpOPD0J6RHItEOv8xYzL9QqdWer12Dv9uTe/tTFu1zhYQ1gT+LYEPaxmGnUyVJTKcriyGatnT27ajWgPv4UWi0/iPoLI09DSNt0gTroRkGge8JataQTtgrZnJdcJTPHxfonX/CTBGGSYNctVikkqRz/1WlizgeZZzJyYc37nXzwPnfdxVoZhlYxHieBBSWvtYZVsXN3FNjM1tz40Pq/JQ2N8Zvo1isBnjfCt6XB/Aj4guJtQEBxrVBUD/m4JzqkOe90PPeHMVyLDLQaaH53LQPuAhtHxXpu+D9kEv5+Q28/G0fdL+4/wCoMxkhtq31fHvHQ+ZjPTWsvkOuD6JKE29W9gBX5skPwB3Zp95zAX6epwvmmYHn05y+agcPCgNIdg8ZxCseivz+iqdkHNJqxrf+mhx1Y4bphWaKyq/4svGUbDQ0XsMqdt3CY6Sf50TBRoixe4hxJU2grjFSi2u3Ik9bHacXvb7Qtnlq5CLx1cmYeXEkLgtY2/PeHsMIaVmyJhHpnFkRM+grvWah0CWGqvtGeIJK5j3AfnfeiZK1MYfOY5QETtPyo9GMX1fCxO1mJePJbR/kTlJDMD4Jev23KqLDaf0+kZKUX7B3J/BBNapzt/L1RKPQBo33TVNLwdq0i0nT5Y1iE6JthOeszo0xO3b7HH9lpyKptwWybLEuQOZfgN0C7ja3rSWZJQ7P4+EPoLJfGeoU6qtQge9Ab2g3TyHfvMBQDKD2PRkIAgnsCX1n0SZBHZ6btx6pVueEfHtO+Nvd2NxRqfkOvYAlhRVFYzWWd0XdttMGQHNPrOmrPiKpamuQ2YYewyK+HbHtCKIEaJ8in08DW4Q0Dkl0Mh1dd3aGWdUDr+IN9s+Z21PzVermiHf2/dtElLpulRUKoregQHyFEShj0TH/Mz6Dlx8OCudYAHbwhG3jkPJMIeSZMdPgSSU7EmDlQW+ERHmWCH6q4y0DIANgKAJRu7aePtS+8GaTDaBM7UYhLG8Aw4iW7haLSzBvhDWHKnXlbwqsgZdfrvbyKwHqwhcNNAMu2d9ccyaIc6N5RlOTHiEKWIJgBH3QtMX1qSUt23DGCIa2f/Sg3McOOkv6LCu3qHtzWbWW4fGKjW/hhZE5GKWFTiJN+BaJMPLb73wAsqXkVk8y1RTJcRK18BMHVsooe66H4oBePFhCDRlJzufPviFyPUxMm54fFP6bSHDq45xEbISq00FgrxdVhLGIGzcix4XppnXaUYAv/KbqwaGFecSWTYktSzLJf4zWtXUgH6j9afjkwkdz4A94YYf2H1yyyypftm5NKUqE5Yq0rTbp00wB9xKTg08dxyJ9MixAZMEUV1tCOUWYcenWJ4CM/cmQWmtVWWKiFh/Ov9qmQhsdOwTy0Rfbo8Iu4Mdk4IuHP3WCOeXzE0ePYKSzuRrEu0mYuvMvyVLMP1OIbrK1kViWudvtvcX++hnXtg/Slyag7WQ2/8I+l/OQxo3T21Ju5/g7S403XUq8hvKoW25m9tjv2rRBEI9qTxr7/6V0RJTX6fwBy3GUcl2Hle1Tc1gHyZTc0duYBrU3FeLcCBMpGinhRreTONXF/aHX6rrznRL/dznsJmQ9d1oMyopqBd/duDW4cF7ZutCFVFbOIjyJ/UgHEMsUEoUM8P9Ths7ocK2/W0UN0Q+Xw8k2jzeFUQkY7Hg0A6H4FuueCh2CZ8fSRCW9jlm6qh4dtxv+VZpK8xlBumI+c9q31Mhun4llkM0Fe3ogZc0tzbNuuo16GNxzKhghC3L7NJfm6GqG1dv0njPmaZFqWhNCBjaoaE4PdhjBBJKiLciTnoGHc9QT/NqcC+txk1RjWbqEgPKTNFsI60wEw/f0jdoaTzrsbnKLbppSN9+QfHYFoZokgjUjd3kKgBtRcgFaArHrFEu2VP0bDdnrJIAiyv9ponkGT+MpkjRmo/pjp7AAoUYzebG/hrtU/lAt160jgJVb09wnChFWN1LLaB1IRMOPN7wkA7tYdRoMHh2GMLxBxKsne5AFTgL18Gb/gbay5tpcXFoeveSY/QjPseRhN7yfj0s2NCXAwLVfirluqQBLz1DK2CUqw68+yjcm38KxmjuwfW3tIHlKRZ8xq58awuG3iBJsuI4bwZMmxK04ZSVbeBsqWxnFyhPC2F+5bjQLXlkVUFo1xgdA6akbkfZybmN4nXhTfw9tfWe61D9U75UteaVLFdcsPTJ3Iky45Vi1yqBJGnkRQ0QTFR8bgmJZgLoUiBzILbE6/k4NJMgl3oh+yHwJi36nH3j/yl4FLKUB+tT6ehG9uRFyfhT6sOf3DLD+4py5PQ/62eCiir0hxdMibDr9BtGVtjC7lIpeueP4ociZkfPlQA2/u5x1lCP+MZ3RySo0GuY5iTEuBMGekNJKbFjJbLS5xpDnSvIUfcrDcMCElx6PRS1sLIkKMoKsxEEVMAyf/yH/8MxP+d0vRaD+Nn9AeD0G18vsFUjfN3Yc//CcNfUnVwkOBSbEnheds4l0tyte7Fr2cSeNG8bVnR7IQe5zJR5cIloXx0RqsRAzTsGoqdIQmy7Tr3vqJlZjBo2H+9HCXmPTKDjcboIe8ezc8k5TteAToKH6VWYdM0mcL7Ihy57mTq9KnmaY/oH3IapgjjDQc9cFKl8vyqz4Lx9qH+dA8pPRMxhX7DiKZ/i7uGtwVZcdnWYQitJ3kTuyWPaYg2rCMmdkGUCdhmtas3mU04IPuSLIKVlbycqcRiZ5GOCQwXygTrQfOpdFxGiwk94cGpAhxgKfaedsAw7euid4sz+biWcabUkIY49plBcnPnUw+E/UJiDaArldzjtE9Pp+oQKOcPlB2Dou2JN+IeLzFjFRni2MVqttJEciYg6eTb9gApbEyP/6nLLW4ngkJW+eDzpEGBMRBfUMbvog+wrERKBKFAcZtjY++UyXJzCOKrfNNSH9UxBfF93yXOhYfnS0uNQv5JJPYZBGGc8sTl0q/iNQci7opMNqIphryMJUfQyOihpJfGcdRGp3wRRHG6z2sxi3EJGZ5iAAKeNzHvsVgZdeGsLlmDX7LlJeOtW5M6hsUG+jGjkHw11BGqoAifZ2W/AjyOew7qQjlZZZDxKEZtvXq0MVKl10L876B6iBzesfueJqNX7wOzQFo/Uu5MPcj1cRGp7l7g0cEak+NJJV+S5IQYfEk2ghe9IPmD4qouflMHPkntwriyMNl/vLqp0ZgvTzWn57oMnSjDRt/Euw0aF6CaE+obFAs1ecsa+i/2qdQ/Ax+smSiGNdCIgdARC73/8fVekmqVDoyWYxwuZnOIsSW/MiPaAACORwKwhJxlYVW2pEhW0cmi21bRRN5w26Lgt/3Xqu+2ccS6klAtCwNlrU2ccaS2BnBw48uJ9n0OJu88xXhpgo0E8tbeNLDHAWEzvWMCdW0ejm6eAU04kZdHGFA1x+NkZytSpWj9r0VMgBuXjC5ijNRLU9PHSu4dormqR6XSRiuYJ/gpQxfz81grPssTxUmwImJ5Nynku5nPT+dZkamDoq8ibt5s4oy0taWeyvXB0U+lIbWqcEi1AR4ghWDJCExdA1YGa6LFG6XoBCXqMKENAUuHyKQ6wX55j1Xdw2+AwRH9AgeoNBmCNDkgoSTdDtIHwM2QdJ+tch8yfJw2pCiU8GYVzBTvYDPC8k3NZ2Siqt8GrP1OsKPhZnJDdidG6FJTX/AwfZksc5qHtt0A3btFE+h2A7f2orwl3skUDnS91VtFEYooDQd0qltXzXsSpKCRnV0A46UXvV2i8rFd9iXubGiQzqqUVFG8vYAecAGFToNGypS+c9RADYK1vZ4/pY1QRIxk0uLroQBDTJ56j59yDM4zlzhPT5NJLqUduwrzqHbs1VStM7dr+KHhE6FSOgX+omrTYeICORhp8FK2/6EaegEGNJLGHkT6tr/fTRpQe0i4Mn28TwIKoTSOG2/CFDlnBnAVFqGdpZvskRIdaHU4xdaBnTMnDfUhVWC15+Zd70pFAKwzU9OPawuOUCwkCetgBq/fyqGPIVH7plxxABEI8C88NSxR9aBh75M0ANMMRi0tm5rfV6Fb765TzGR51njLobD39T4UMzGAjP2qcPIcCmWI9ATf1CASyh10Cc7KXA0YqJ3pghF9xLDwH9f1J3t1L/LDIebumdwTQfBj4nm2d/3l9HKIJ7rdrv2/mvK6vhlXJU/AdCidYA4BttUU/UOEy+pFPofXQybgae1Fa75HOlW46+faVuNJIowMlAI41HR418ZTE8n+zWVguzVvgQPgHwCDfyc9ka0MZ0jNXo57jqXvgJn0Mq9YaS/I/RAJjSGUvathYVV8JjoUjwuQLapqsR12CFXRsDlY31MeTkhJpPnc6iLYz4gSlYwANr81qXaJC+rMhBw6fbA8/ozuzgUKPT9OeDYLVmhvesPM2GZqX5CqfQOzfcdoLYjNdzd5gDCVOE9U70VGIkkB5pmE6wyRuBziDhsWGx3KqeoS/nro+djgXXSeGaMADMvdWEdCNXS/kEJGkkFhOsy0rTbH01c+MRC3yMqcZMc5CA3vX8dCrqSbfPPY5raaqhSJ1ao8Xi2753XuqqWVxoxBJfP0xETXSatGTVS99LziBNVOS/yil2zLFb5/hyDOJoNR6cIupYJV47RlYIR/svOIV1RC7vY2WvDkCJgDJDcXLxmdPu3x8lzWVK22un6MAAhvrcxEi4Kjp5jwSUmsb+DJ9cCvRuur4gYfoOcSfV0iFWVPTLfA6OioaB/yZtFCA/mjXvaewUnByAjH1xWRQG8Cqckee/YKNVD8u+YWl3TklKqMyADbpNVqtqAXCbvCUvyc/PyPwKyAAbk7U5FS1eVyN4XlNTJWhZh66zgVi8Ce7UQpKsLAS+199ahcdjACbnJIj5aJ6vI3vow8Zpvsr4Z0G29y3BZw9Dtpj4QIKILhomQjMRukfXH/W7Tx1XMdY3rPzWDbJKAt4QAlfKOzOFEhYFAcAPzDfuaQ4UGWO24eD3mbQw22OFT6JLtNsOoiy7c+/ef13vAsV+O/ogJOII5fNkrfHkTe4Xsxk4GHmSEZ1h6ij2W2Vtf7GvV1NNKzmD9Nj2vI5ZCGSTRJuY6zuyJwo5bYM/wu+WuEhxoCFQ9HMwjdsQDB+8nuFMyLdOzTcaLVBqu+Mw6C7HI24gglZyWyX2I5+JyvfL2E+kmdRGZzSjpIYU0S3QMMvl9/qfgFQBkbKMWPJwBtWER8eeO/yyhAcgkuRxcERsvbw8EM9aPFT7OmsBDWAR1ALToxL16mmBKiOkVoCMPI+xIA7PWMIQFyj56g48fO8OLIdkyADumFjIph1dQV8Y0fjgZigCO2YATJQHOclP6BZLqNs6vMzhHqPaccIZzwQ0w25Nv6B4bb4zIwWceukIewD+4B0BpvDr0yRHDaZ1Pv5tKuQCBKuWTVCk6XNjrqeA1sEAQpRw972gC7zWA2nWFPZyIL+RiWYQHDUEIcmdANZAwQY6M8+02ppyahAAATj7h5LgApLuxnGY90QO6bQR96ryDjBSBC9JoNL/YBkl1AgLzubl0VyyybHTjX+7jdEuV2ZkKv7FtecGZ3WBFKMAtRN86DzbpXdzlewjMud4qd+bLKU0OsO55s9T+BxKiFdLFvtv1a1U+xUTs2BIjrJWiaCgLgXgS4kSrCALaf5L48DXM0G10BpKe8zMXxBwelNESGBghEAYoJcQUuAwEGAF698U0NmLWz0GWQYCYc327kCg5n48vXjmJo9cvSCJABJIPEDR+kee1TY9BW9dLO4I2Hqngq6HHzJzTD2M/JcGNoUOeRGHSG1yi+BiQPOZpCVK9LlI+xh93QLgTEz6ygVmIm/hJxXeZ65GxJEwcgaqtr9pS6NfNQie3WkYoTeUvk0bVzV5zZh7OyXeUUwfnsrNQDrHZkdVcQoKNWOXOejizErGMuptohbnafTBOMFXnm5OxPEMNGdUEnQoSw24YBHeV4861uN/AEZG5l3X+j0V96uwJJ42VVG1Wndm5oe1ujDt+PyqO+cvy9rE8TOHFvGmKZ8v9VCmgZFpO5pEvdYvzrqW1x4BlAGUknuvm9cZhyBQPtNKKjSRGwuwmJtn3GLciLBAM6GiUN0bhg7iCaadixZDxFdiN9qgRc5OGzEb7UmlGZUpPKp1TZvXVlitDARw8x85bjudAwOhKjK1JnQOUMqCQWZav8MmqLh/TgnY63rpv1xJ2lbYQSjA5VZY/zdPx+zbbFPNdMCZp8swj+cHnvjInCUhmrQGtgio8rFk4cCoidGQClDZQFmiRgfzHgzQf3F97qNo8Q6vm5vueD1f9lOfr8WkFBY8EwhNemBnBos2mUFiuwhHnUwtdiQVjmQ6jGFDBYJipqAfAMy4fyVJXur8qor5mJeyY1DwvEXrzDL+6Vc1EzI5m9IbRvdIYEzEaR1XWc62IaChfuDhLLHIFv0WB/RQenoGaqmxAXLB7i+hw5MyMg2UUZMt1uQLl560cO7lT1ewlO2COlvo9krbsMqg6/M1k+jn1oDcIK55jfSv+iL33G4WFwzjdXXdtKg3DQkMI8LAPbZwFH+Dwki0bzOKvN1hyimgjFp9nMk0FYbl+r/PIvFCqJe5Ca+0o21UiFejFtrfHTptkkjBcaSiMkadsBGD1UUSCLArMsQb28irCXhAMXhVZ+HK40P60P6btVjJO9bl37hS936vOd0X/A4W42ZPOoiIodLPdijbWM5zl00fGyNUEw0z3YQbgLGBK+x5BIsp2+3WYFcZBH4L2djI2WOxBwxYDegNg17HXtT3gNto3Yzyx34WmWfPYTP8MEZJG/F+xXhi1ITVZj9Cm9T+2kqscW0sqdfLBoARDdMDwX8JphoSSWlU1H4mgIxF3rtIjd1Xd8q8ReDBcByrwScHPjNce5a6SlquQFGtYYaGWKcSeoarCzFl/fBPdMMD7evwGMO8EPQAPEEf4AC7xAYqRkwBw5hY3hVvFItXIbDARw8wTPnWpA93TO2P10s3JtEC1R9ZDtNKbvZ95so/JUwuyUEOYAPtFgGDaAN9diZZcAhue5GhBz8aFm9pwCyasASDuVKYLLu2yXWtfbStTa8ZeuoWMbgMg1Vj3R0cL3cujKW3evo02zV9QIafH/ApyhoP5ID0Cxp+ldlOB+Nr2lCbdny207i6yXd/tBcjpqhpYRc4MfJRgWyalp1mkEqnl9Y4REYcCyqTsW4EhWkg9+hGWAhb6P1rwkqyydS8NfJK056FUk5tnD5AY73yEBnuiZElqkuol1YRfXNS/aC1ACZWheQMIoGvAPU0fwJlyDQGFspcLlixfvdLvQdMDe5K17xRnylcS/gBlg/GPXYCcU2fMd+sYyjdk/GhO3YXq2MaXKtaHVIozMYALJv8E1KZxGnkJguRYmW0kDHQ7ifuBoeDO6w2GdOqXfCAgZz8fD24MF8/TYLT1wRQ2qGzxpqY0luf+I+Dgt+q5BSkm1qpw4TbU0UAY33TcpuVB4IwqbbHvcGqU8hf1oNYnPiJBb/zBfNrI+mwhy9P31xwDTa3ofh/J3vD26T9V1kSkWcinM20Xar9xw1m6mTcjCL7DLIzSEpFRRPHIeaXiYxqLS1iCQnyYB5owJXhtueSLgKu8HlDikzHwMy8VnxAU53oV5Hsatbhr45kN4byL5hxl711pKC5lN4QPoK60KPj5sv+A2eY4zpfSYtwW3J3Y+IY9J9EANkbz7FQklYRMnFRo90wvKw5dtNuvtqXKV88k+cbSw7Smuj2H7jyBXhfEt4kUiWQFYaZRZD1b1rrd3flq4nq4xSoRvbVZzcQ3andobm9uDGTQ5yIVQLFVW4zGXY5WEVGHO6+fHoyGCWTC0UDq7VsFNm1j1HHy+gtPyWlr1UscPexjTmu5UMJ9EogcPfQ8ZnIViOPuAwDIq7L5QQUKHHz57/kIOV5Fh5NT3/uf5F3o9OW4zFaHxuOKpEljJC+ylm/DpV4j39FGeVNAfNGPOrhradpcplLuadulsISATqqDKSIFg9BXP4p6NT6y4yHNzrtKxP3bZmf1N57/wP/vPjrbF/IGhcMsERpuvuUkUekTEWgyt9yaZ9WUCBN6ldChZDMiXo2Zcpidf0gpoJNolqanHSrJOj1bjz4Sww3s3KQZWaiJUbKp9cIQSsO3+++T2Bg4XoJ2gq26yjrSHD/uz2DVmS04Ufmdd0XK5yGuOci1KbZV3FScvkBq1D1mOwlz6QCf6LEaufYRWSM+vUjFfOB4cf1AFXcE+gdAPsA/QPdeMRiHKS/J3QrpIT/5OcARekfFIUrzIq6bee1RlBWGsZfZE+7j2z9FUZlL/9oedx/9RtqTvCF8OaslQcVQZGq1TAmkKQjSU9hhjc0A2coiFpovwv2eE75mnLDUYCL4XrVRPxMTQMyhymxC8vVqEV/EIIfTBu87AV7fYrlIcWuXKjbIxSLahaHg7I1N/T3zQcKKdramUSBlrfkNYMDhbVgHan09YufkPX0XmRZJLNO0j5h+mHH29S+yUHXhma0kvXi1KlcAjzDEnebRL7PafpheCeVIQYDW3gOxDyYVFfbRqHWK2Hp6JU9vEgXwT+2HBNDZX5WtTL45mMY2Bq7OfCKagbo6bpUzpuYhPQpP4EXimEkIoeP8aLBOKs6yNNXJ6FqXis/SHUneOCoxvSce8VMi314vVmYJsqQc/7f7sTOMT160YKfsMvwu+EiY1e3qwfxbVW3JmIfEavaJShSmFrQ45WdKtSTYzvHlavUDX9Up+H/X3Cqz5Up1sQSWOWwn+xRrIA7R8T/prSxvwuUvozasXEL44BQDgvHXuddSRLQzznUQoj5CBqT7v1T9pEStJ+b3ZmbpTKRHly6XeahCFMsOqSxM5KSST7ZVC+4hrWRCfhHSECC8k60KUzrveB92tgaBj95ABdNMkVTElBaUNOLEmPwx8QuBgWQ71BTxrP/bE1PFDKF02yudg1QJgIZcmsnELb7glxVGKY9F3wOE59Ld22z3QheQNil7pQ9BXdHqra/pdf97wuam9Yq395zHX6ViGAGFZMTz51XzlxUIXjaBKt5PUJiBvTO00rt6GxmGDhEAbEDdKTxHsv/J7+SmKOQj2H8+3z8Nv8dMXO+sxczuGD6/IGpLXbtb0OIqywevt/VbwlBN1n91DLhTTTkKW6uM7hW6p44bC9s/sJVkTsH5+h2dyLOC72iXVdYDlA6loPx1u4ROk6GC2s9FnPmp2BRuonnvqovWztc91KvleqQms1oFAsoHkz65TJkvccyOuKNCUbgTmBhmukENmEUmzWUbcGzoSzsJS8YI4oY28DoRl7ADkooDJ9JjwJeDX+cutfBiaOllp7ikKsy1TdgRIGCDgMbWKoN3ZBwop+gEo4vmeuBtf4cA6xzEmxscfQR4+ltxT1Dm3fiJSvHZXfdYW1iTX7RugPfoKEP8tz5L7MFf0Wt5OQfJ2F7Lq3No39Pkqr1NUhoq6MbaFxOwPu6Cl7u6K5wXMk9MFPVDtSIW6amOShAlzgwddSjqnWVDf80z7luHqlre0TVSKF7jOpRA1fmycmPSE/tM3N5esVPvHSKa7ncOVl5ekB9UhFGQuW0yAwdp7JKgT6KcDtR7Qh+38+N6pDijyCmW9VilDNZI8+m60t6oZmr+oge2mi9cmbsNVCuclrQEF13HJacxLcxoMCq7GCOwg8v+FNrkhTcTm3Lsyv7YE4wbaykmw4CFoY73XuFHYF0L965IngoZPVQwgTtWShhW6XhAwBZr5iehnezAHlfKAOwQcy3e/EZqvoHVWaNDUQIxY0g1cTUwVdlDZyHTBPIQ69c9s0M3tXLxiet+pHivGCkrt9YkcuXz5X/I+WUl3FmC4z+O/kR4Z2RUV9gGmbDAg0MLsR+fQ9Ry0SpNspJ55fwivsxLxumBr48jZE1uBqpNs7xjcVY/Jz+rsL4ITntSQsXFnLUGcPCYJQdRhehHLdPkYZtZ9c06d31lhZKvPGtluUztU93rOVCLYH+ds/PghZTvuey/+FcOzgb9A+X3mMnLCdC0uB2gX5V3v74M6wEzXqL6QzfNRzcYRfTaW/qRaMyVqri8rgPTRpsKIdFh4fSrfpbnhhWnlxrlDbu4+mvOeeOpg7bSjUxosuUNDn3KN1ch5DSjPFDzG3y7/JRoalmvB2XVTehV9O6fcPPiMFm0wBT/9r+eSr8YVPkyxbJYEcedJ8q8NZdRdk8Z9Y6++qbWkFLTeGqhbFycSNw+Z6SGFhVhBu3+PGGEEQq31PGZDA8BPA4WC5sljtkdJF1tFE9QReOZaOC9rnzfVOAcNP/QqLgeT3YkXcPhFalzZC/CNvJhbd6mgG0SL37bbGIvfzKGA14zyZSTXYZGr9WH/DzzXCvajs2uuHbC90t9FDJ0V65pVhIJRfu5WLQoT0gpds069NVFpW3yVbxXPEAsWGdtGMa4V9/i5kVepWgvV24Ak15tTofaynIb6sXRJDpNGqYi7nrU+iqEwW18b4xDIP+RdVt4EuNK6BlA6EcQjjq3EO2t1aijULF6ZG/tfgpEqafkHi3AIDfpch22IBuamOQErsQ2RDd0jkdg9WZt9V7buynf80HxG5DYMvOwjRY5E+zwAcPSMdPgdjR6MS0N+ZjCYRF6UKmrrOlchF31oFQlPjTxSegG34xgvlcoqHumQon5P9n9EjUkIFBX2xWiZugTXQexxMuhc93kJYcoRV0fsAu+SDD++umMykTY64CRbdxwJROizfwAnCWTpJomM6HvvrdpC2GBWqzhktNKMMeI1wg991vxYnD086fS5yMeqf2NgisidO3RKgP0YQeZ9s+uS0UBt2DKVpBmL9FiJ76iOmXb/uSvgFD42gA2mCgPocAO9mphSL0LeiEDyoIuWJzutbN/BQZ4Y71tB/S8hPhzFoiZJQEsLJOt6MkB64b6Hs6rAVzARH25fdcy5dqWhzVYrHT8TUmddVB4HGPZ+mfI9LrIDUEdEzgxAhPOfrtjK1SItUgZpNq0g+oMKpb67cyfyc99euScYVH8WXoXv3Gi7DdGsc4bLR9XSjeY0PagY8qwWnwg63NyR/pxwkoGF4lOA4410S7RT+EXB5pvWl2UJ0gSRxZEoIIJoixB4Q4Rq+NztrQUCR/GuXfuAoI7isd49zYkGsS8cn4x4RzD3UjKncVVWlcAL+enVY6bbc7GvarUEmf9DO9NrRw8GK5lDLZDrkdqQsKaGsv745IOcw4b/YYF6ojYR0BSyC9J+vKBHNbFdwAjtIG+4vBfoAbui1pg+DBV68eE4R+r6BdgFdsWgalISM+PuLGetvDI7rQa3+ATUyxRVk8QEV2f635ZCrKx5MJ5TWSh21yUMm82FVOHH0Ls5+QghpXFfaReRMoFfSV2t7JehA5tVh++4AUSYIloZiMGTh+zgqOrA0HFIxA5RBP4b+Eoe+oiitL7gJE3gJZL0tgLo8SgCfODgSjG0355tLwn9VyOp2Dar2Lc5m0QTQ0jaTARz6gPN6qsJao3luRMfHDoG3PU4M9EUsNjbB83wwlW0gPEC9+SZvWEJjbNF4/CDFI3u3uQdNtk769Ehjz4XUld4G/iEVK1m4326zFwZHTs4Yv4+FSQMHbsck9K8v6YBMUnB4na6gwVmAArYBRIcSBLiZowz+PqNzT0IpiauMCWjmxecEJ1+ZLXZQDLAg46heLP/YJ99PPLIA/AoTQdNY6Um0sS0yMtgA/ZicB+8QjNO/4T1u4aKez0OJtboIcrRvvqXPyUglXosKmYrGh3iww0xVgKR2J79vsU+CgsYNIXcJMCpgGZPhvsRD4PZWk2LXWVH0+cUCesSUsASqjrFd5K1MMrW2pICD6HpAYUS2O77iqF8i6X0WUBqRoIuoOOz+PrvUHCjAFWvq8R7BhZy2YA2anuZh75JXEJhy0ZKKBFii5WYkAAaj9AEYjB9EN23RWAKpThaawf+GwRichxGCC/ILxMTMR7wtRR6F/BqcJa7n5w9oPPe1qjPhQykdMBR2D3cPRLNUXmyuk+rqA8N46hlH0k3nEQYSOVLMXJ/XBILOIBQ4RCcd/HccakKQwCHr9huskSEgM5PvjshEKSBneDwCY607NOAWXPM8ajizE4rZ1SFHlx0thRhX6MiyxqPSV/h1ZBeoNFS100sQ3tIPh1nYusaH8K4dADciS6u0msXGjCkIeXrRLSFaRlgISlY0+9uPLJ0+UWqFt1GBU8vbz4GAzle3je4n3yD+0b56IYNa0HCui+fmwJElv4QrE+k7BHG4cl8fyE43ozkBIjy2GcMmhOA/FUWlpSpIS3lseNCT1o9Dkjb4B4jWXn7DQBqwAfeOYmZAqzKKCPSwPqBuXgCRRSADhDPkTXBjfjO3nn6Dbg9a+7qL0oyn0dmMPIr/6q8HvJ2WvI+Ddr98pgz3NKF0/Sc8v/8DO5hQn4Hx+x48tD1xDE4ftZEz0b1jtZYVAvAlxk5CIZ+5BSaYAccOQiRs58/s7YWVrnWsLINNJ0CcUM8W3S6M1PMeeNMsyxwRxEiaQ/rjfnP6CPODzHtYZVgPiFHpx/KgaTA/fdU3C2x5Hn5yVuSgTYXvBZPv/RBiZ8yLdGm1SdWANa2SjFIBRYFonWTdk/Y86kph0MhW9QBnacjpUBymbPhp+WPFTburmOXNnC/aGEfAQa0pHYBUgArsxyv3hoLrcCscXNRK/YOJKc09AMMNC/rOAS4zzHCJrTkRIfGt3Ssx+QHGmgN76+Bnbp9UkqKITP5gVAoTRinrxyAZpCkpvKtYPU2Ow96nuIOZBfWrpoCbo+MAJnuac+FHLZh4QpHHbvCxMIj/mftVqEYZFVj7hwJtRppxkErPIGgNA9HQF3X7UwR/5ElW6w/XKn76uzXTJnPQ7MKz4PFjQgarpjKpYlOTU3nx2Ap6BmMnYyEaYhYs+vS996ZoJWoUhOeVso/IL9eaA7PMfxBmUjrAd0gRsjZXXAd7MwKM0A84L32AlwsjeTr8cF+V2Ks3EItdWsGfU05XGceV+D42mkBq6wgoUOr0eTrBQyZ/adHVxAp2UHdo4en4trwEJjdcwp03SpIf7l9QXES1en2XEy6ECFI8pUP0Ug7GTAofRZ+B0Cg+SoN93BwIIbjI0cg36wkF+KSTVIRogUnrKHorwVKGj3AtrxXQ2BNAbJog9EkCKJZfQAa74KgYi6Fy+zjELfqVAzML95aXRTQtfeAU0KE3kAUeaAAjAEMk8KlZ6jCZmoHMyPIzQXASpPf6aZEA8CAuaBBatR8KU/wi7qbhBBxQjDeI+VVRkeMYiE3z038xHbmaHA9g0OyuCMftoA4QCUAIjjZWBPJC1EccFY9w498ZDjv7FLtjIABvDfVfMm+t4IYOfPZ2h3MuF5jTCEFbYVp6+ZTvCehROGsie3XVux0BAj+PBdmNSvob1LRrivUMYaBojNgOBR62aJZ+53OhzR9dh70dAR3yx/DmV0Py/KoYT1T6Ep0Gd5B7FD9CbP53pX1jgV/55UTnoAl2d9qMp4Q5CZQn1FHl/AEsvfi+emZ/xwaP8wsSzgk45vNA6I1/72IMuJHNhhoCFFiB8mB1dAgFXqn+MC+4DbjOq1MBe2kNo4cFpQE/rIeYJZjbcvN0DK/cf+iGz9pDhANKWhF0YBpnOS7rIttAFEHRDoAfkf69DlKWblyHp6t6ASUQc/q/mzMdoqBhdcsv7CXIsQgDWADOrdB82mN5bcX7S5pN3eIDgvp7XbqgPz7QRWhxyEnniU0WEEfL3VDc3Hf81cwoQH0pR/ngFSkUcRe1C3/oucLfZTfYvojE+S8R7fwe5wiM8ATcmPguSrKR8HcrGFZbAYfFf8wl/wsgNEIH2TfTy9qZka1pGjfywE65/1OAt3kwRAF5kTTl+PiDOo0r/BgA8HvbYl/VoGNSoSYVMPq02/O/xJydJpwWiy1vf3oe5VWHBbYkDKaDwAj8UxAI0FGBHYEBWBnSKR24EhZx0z7JJpihPOFFYRATw8T3BpGnZkgm0ArQmKhSIaQdI9HfmnmmCDr3f1+lml6/wZ8Xh12o7ZNSigXfODIxq3AZAyyXrtVE5vtzVBA4NOSDlGyyVBLzbPUODzfNgSuBeXS63QqtjUOC9iTYyXL9yj5Vh6fFC3h2AMf/mym5qqvhjLR5ntG5hnk3K85VVhHKo2zhgtU8B/DqaLU0nVYEcYfxUgMv9zfhqY5qB8U0PXZYi6KQhx+HZcjO0yUIyyAJ11QEZC4aigDNU2Qgm1geAWUwFwI4mtxe8oW0vbyNhg12Y/GheNlJbwIYgQK7dqXJ8QAAr0BLP+nGbACUQI3kgISE+isLW+TtY0JafIZA39hk963+fOHWSF+G19U+3wmNi3xgINvPod7ZOVHD4IsYNMsi5AZexJOs7q02Q1Or9GpMooa94NJgON/04yuGxWDUJfkAX494C7QAAQg9X4xjt8QUsYVOmjw9NsgsSBS1oW2MGL9gdp6gS0jEOb94Gaa31JXmzbdEhx25awJlAfYZlItCW2bkNx01m9X72yiKKfXiyzwUU+xiA3KgASJIhSFOnljCFK/UZnyFceRo7mXIfj0Ie8QiDZk7vz2u+t+cYM+manQlBW8gR8sx1pBezOA14pJyR+k74ktrdO/MT5NjVxWyAqd4AZiC4BA+fPCAjwJ71tQwuufM4gY3QWdNnFSgl8mVwfCzvUX0FxmdHbREK3iNsnSqvv3JOajWONBHgzLky9iKF7N+PZ2focuZ9XlyuEXRkJreABwBhlljqqSQdl2IAFgTobFfipFactN8C4LDc/CXrsCzMo4vxufAuFjzHXeE2tfjcMDYhjtEHKGZDwweBrboVlsrIsgcWjGqBLYAqC5zKzwt7uTPLkBFXCbwmT5+p+0sjzF7+Ign0ZFTCh8FYMezc/1bORw6FII8KMGegEcAaSo+MvLXwURKG/ZQHC7DLvZ+3AWT51OXitDJnSRPeNi7tBogoAkjleG7iI+/FHjPMwieYdCRCPFX1NqQBqyHwAGI10YPc2EiWjv61OLzSh59se8FflloYfnk+8mZlZ96ULPBse9T9+/VxBxYUTjPZgSAt4cwr9536LgBTWQXyR58IcNumCkrB5EWF5BwJTMDIX9rlOVjgKWmBTQyXfhAwgU9Shdaw4MyMg/f8WZjGEkovtLdRdZ+bVOC7fHUR3mKf7o7YpMXoF4ErGvDBNVB6bg6JF4WO/QvL0LzwfCm8O+wSzllCwO0auGlDUxxfR2QMdLML/96sGzX/MVn/LWKdGGBWm/6uMtbs5pPnIHogFtYJIf03CYYH4cS8rmIntRPYH/gSRWvg2rs6hMiGn5Y7kQSbCwmzPbThrd6O97BnL8WPWsV9VV76NnZdyzeJZid/ehwev3O0PQmd7klB+YAB2gwWJnE1ew1ILKUJ9ei9j0DPUPuwmBxZdd3QdtqFYm4BQY9UbvfkXgBcK6Ng5zGUDtrrCvcQCaN4taGPlMA/OPu2JcMUFFqWcYAL3TIi7UoTvhhVSSJmtvPpXbgGStVG6p5ylXdASDpiM9xKphcxLRe5kNGcXkunrFjbJT6zwy8oIUSWR3lxGNk1MrSC1yTi7Xlr6GKnfvT9Vhlmsg1qzK8mSppSmu2lKNsEjYDi3Hr3I/2eNu2QO1iELZGs5ZlNup5ZfghgPc3j31oJN+Q4VAVIjQXo6IGrxqVF1sEKyQan5eW9lHHoA0j2aY9z847gxD47pkKuPj7CuQwcTb6w0CSJOk8nRQKzXI7lf4Wbh7RDTjLsT4K2xga++e2L+C2rSeQP/UmjUXbI1Y2zrTNn6YmjFoWBIIvGDfRxjenj3iwHU3KIlUTyRcq71ljBCGvsDQZcaR9xG6pVF2rWqAXP3Lz5TpU1r1ocNZlHrYZnigUV3K8BIOR7s9zlafIZw45rHqPAOQpFWpC96xGbxpPUspW1zS84JE2bbxsaSIIIInZyxV1x2ibOpLUdTQHZc+cut04nF95YRTsxxwHtbaPynec7EGyeCTzhU1lfpRR1yE/k5sHcCwXRVVMR26LV/RliqSmt100Ojq9Yka8is/NLKvrfn9maS1bHKy/bdWNdcyMJGXMAVEB9Q1KGCGymtHPaQj8jtFFgeyc5ED7ie1HKxk444567tuIP7Tlq20YX3xa2XfkOgPEXHKniwuNSQ4f0MPq6xi8N7jF/Y7/z9mMIRJsiJBPVPjvdGmumKFHaO2Ae2TStX4+ZfY7CgprRh1PQbX4422B8ELFoMxaZ+egtsSMyHZoe2zxCGmHWIZDqDcX77c0w33bBUyQFYvwMbPykB6HOq2HHsOHid7lvT+hffNApLUuNr/OBnMVmxIIk7Q+b3jS4WP/32sWd7WqPzCz0x4mIJwFX8eusjBYGXKimyRRixJdpamRvgIvCCiC4dtrQrrYLGd2clua9gVKbN3Ln7EF0wdF6cflfnc0I+l25rT/ipFvFp+SXZcN7Q/jdFf+6ci6/3vHxoo0/6JKGXSoIhfMzgc2A8NYyZXYogcWaUgP/LnIAs3TDXWQkHq0mfPDATpK1/7K9nOZ5EVizWhqc2f3n5jY+I80c0rh4aTIJqjr9MlV3c6gG71zp/OpH75iIwIsM/caWWnBm+J0ScikOGDb9rVuHBzfIDNHk/YhXw8dFZvCizBE6LTE+5bfHHeZxlEYKDbNmXLWWg3eXYZYXRlEBY1yXMvHXpA0S3OnOKAy03RYytShYIPJ/nwWg9QWMN0dtz3LRQlC9zOzCJE4KEKRgJcn/Wdft0bH/VBhLKSCVXAk3d3AyCgJFlbZvQq7N/88wLFuFiA66BkwGp9I+oHw2G+Z83D1rmU7Sa1useZbX6JPhFQ2g2ww0rY3JhpXlRc3I6eSXn/9/N7Gk7ukYTR7B82HaGrMjmPq4+wCd0bvpLU7cOqr8zP1eYoDJ/KRTYgnrZAT6ktm4CZEs0LCqHEHVdr4a5P3vXbaCrypO2IfFLYfqoRNxaY+FLya5RkNGOB70iwRa3L+PkGgWtMS+G1JA9i+ZmniURIGyKfzpAnz4hp4MFg9iau48HsFwxJNoH1JmnMX39pdZFrLaI68a8Dh9hYMSPS881hSJ8xNnxmG+wVOMQEep/k3omSNnITOurIER7oLKdhua3hsSZpDCLtML+havvKQJcbNr/zj1saBPMY2tPHfh4VrIB0p+uapzz58cKkYbdm/oCACZI784sTD7jrYmbKoucBrq94eH5PmZ0lbZ5ADdtn2roAEiY7BqWp9Lwc/lFgoYXc0MiBcHRP5t4JhbHkJDEY1pgPhyNFP/bqaGB9b29eMsOc0Ar1jfnV61a+vV3iyjQs4q0Z5TJFC0PtST2faWGsODXPxTNCu8UxNqkArAxTig9oJOJ1HSETGRGDye6X7nJS77Mh0VP0/dOn+GSb/1qQo8FFubgUpOr+4hu0NM07jp6pDiDMe9zMAg2Qup5VBZx8ena8BZ57NSNP9Bhfz+dYst0skYFIEcX+2Bch56uKbXL4uwjwKsXF78I+LJO8bixordBqrnbPiR22ZingaAvDrdOOAQ7PufbUkaMdCVXB468NG+E+WFaKB/L8gWrG0TY95YTAfAeiC0NM2yAlKcpxR9CaCu8lArXG+7D6VZ9E7GdaixexdJR6w/K+iSJ3eHmPLxv04+dlBC2i6roJ2sQ8t8FyMnJAiNmGPJ6A6DZKzJ5/a9gz38V3Ie5mM22Nd3HGROEMFN/yEP155Rr7/dL/MG6kJV3CK2XdjGyGriONxLKq10ik9DIQNjSAw963AeccODukx/vwbuBQuofia7e9hd/itwaxbilOzNX3dn+aURzJ6qOXFnnI5xad0rO7/FYwoBNimps8zlK3McGHRFmGT18Uw86MrnC3Pd/vaqePWKC1YYSDwjUBBqBv6mp9QA7cvnMh08WsxHSsh+YfUpfgCPrzQ2T/zu/VNZNncRoQo+zeFml2Ph5Km/NtEkXnTl0L+dSZr7XcdayOf6EZvIao/9wSiN4z+k0RJH8O0Oc8WXHy5wQqBXIVmd96gPT6nvsE/EVrvMuou0zGQTr/tUn+GwYb16Oxjolbz4esGp+uz0Q40E2bVsWEBxGlYm7Dl/ZGbQR60Dayq7wPMbgqQythpkeo1qhSJVbxlZAyWrXRz39xq7M2pTt+qjhFcgEBQOpLr5xt4h4H03AAwmVrrzP32qaWLZHQ4AXPbO/PTsclfZMU8S0X/YBf22TcPFc52+ovzp8EBjXw458q6C+DoTUJf8aSSwxYVP8RIyYTcCcqtTnEvO4uK88P9vDM6OMomRxE0yfwPlUQCBF72IwZAsKyrytsnbfU838gOcP+p7fXgBZ5vpQ+KhWzlV+H52PL7PW8Ofxwi5eFgiDZV/LWz3rW3uQwekpNQr3tvWLzH7WmEJKbRHBavX+1OLv5S+Gob42rNcYpSkpAVZ1FQgLui6fl+nC+6K+rcVHcEDVZXb7zpEfko5P7ktPZAjvmu7ugpbJsID3tpBNJHF9/TawnPkmWQTaKe34dX/IHCMvwKRPBgcFUnSg5dTN5i/EY+KY6eNYER8xauLMpukxE9sUYSXslU4iG5akPm5qmDJlwJs5KuookjOFvPnuiXKRmknK9HkJrWRNdLSoe/PtK9FA2gnKjQAw497cTyXlbt5dTh0nX2tg6U8yh90rFWCSgxBLy998ZedoiXOj5JCrWtmEbsQdOatQi9eILcgVtiAP5D1wEFrnpw4N4Xtz0oncy96KWmGDaRBmskyuGMlINkKEGoCb1vi9inVEBvvGbmez7dq05gp8f44qfwTtkGTktp5cbCcxrah065mbNNlFoy2gwrjioN52Z96IDFA2JbvTzYWSvOoYT4kKVhdKWdbZqznuoBRVS7aCJE3etE3qxV/9wjMkuEOzDhVPLVXtQa3h+MDpqGh+hO0H9wg3k2PYQnntb4lxlYNCIsJIZj/pO8QJgZAC6ytZG87AJtQqAK/8XCuOqkMakXDkxqZ9XkV9OXFjwEhCKPnwoKgjx/tCBl5636iNTqRwnAm/7Rhv7EAJXhC0LkBjMgAGIq8lXhqUVkVNWeSWsF1b1a2O4rVP6aXQnOptazV16pJm3o8dIZaj1Dfy8Q8IhosUjB6qAFiHcG94GOKlzuBUax1y53N+xtZi9t1qjMBUss4jckq2FQSNCNkG4mSpyk+vbizrAdyHHfH1op+YXmiyHx7DpJcqZhlknxKIiRbjUgKSPRy/pdLjzSjhyUQXIwNeoo+ggfELKw40RnEqRMGBlZFiYuGelJKCDQCW9lZ8qOUzRglQY0B8HyTjvZgDobFnxJR1bnDYjLnPZgWeuuNwKLoc5CG07ho1/JP9E0sIKy4dRgdMzegIBL6ep4pc9CRbswZ8/n+OKyTJ2LDwRWEjTw1hU7Kq9ULNurpVZyY2VglfU9K5UafLZnwBePPKsLQJdWbq3dKYIRLPNHv7hQbxb8rOskBPUUBvwyX7MGFd6efyuf/ayRchseqqZNyryzyyxFaCHfHNb3IUxzR3B25Jc4oqyQUIBKe8WgAax4YEsWoDgTygo5F8aHBQge4z6ArKbCvbv2efCTWai72Ob4wKXgpKoliDR/qKef5L0LvN38d85sEWtMJSGhPLt+7C2kR4K8AGsmPoWoCMQbAkzqzuIdBT5YJNYVOK3SSW2u5YxeoP6kUdol4bz8SMn0vnB7lgJmAtJusx6L1Ix+qmxYDS+VuXLvCe/zRypKTeg0lugGnuZRk1TuTTL8oJtF9Lzry7h5H0UX9p/TMRycHsGFEO+9Ba9BKfpGt+1jt5agWCoQLTLgk9sOVuVIyDGYz2ie7f8fVfgLL2e/BtLTKXs7FKH6LIt8ChiWJXXRWaBC5ljiJrJ4EySFZzPM9DqUNpGjSJP3HA7LqvIVoO1Bf0XyRNDPgSX1BOZ782zsJPsHw6xEryYpHrodCcAbh6sUTp2AbdQqgyYjpxhNMsOFS02ABzAjRrkUO14UzTFuVGqWMBG062Dd8/ySQGwxYRgCWNjYnELMn5pGsBiR7yFFhRfz6eNQ8JPmL/GF0OTOZkuHCGV4KbOYmYKRBGglyzhgKGgWEoGkafhz/hACfjgGdATMj8uOPP9daHZKwRA6R8Nm1UGpoFGXoS4bMOrRGcjA4JAZhEQ5X63MCYy5AsBQdu6FX2a1jNh/GtIKWzlwmP2G+l0rp2O7XUAvLkYst85ecpkY/GmTTpWD9U6597t1BZIQKuogRGMOuqo7aciAYff4v2lP+ZaSZw+dq/OQFhbxk9rraxXM3gj6OVjmEUV9RF9uTcZPPk2cltDv7cyf8CfYwAtJK9VorEpOAzVjpoDoykySGpA34/hQEgg45W63WAzqJVHfhd+yNoeB/4jX9SgVl51LQ2J6nx221+/a3WdKBCRv/ZXwyY1mLMdoB4b38FRvK7wWME3N7DQN6aR7TFZEkNQgJGjMUkShpqQN/CCqJu/OoMw3C0/ctfJEwOe6gIEaKydUDujAO4HjZcgTPB2pdgzP/YTdNN/OoVLHlnT+rP9hG60FNmRbVtHSfjSbKDwGPINGT/PJlwLxGHN2MrvL0LU9n9xqfXrHmH7hcyw98YsuAe7fF393BTH5gjwzTQFeOQCVbHecn+XOskinEUMEVuhS7jlQbCPPAT/BROpfQBX0qyFfrK7Dgy4RyCyBTjed8vYPQ/yFwKYYCO9/x+EUHBGokxAjcvrlMQAgCuUKkdOdQw9DRP/kGPmBOUgJca/OAVyQERtFhBAyEVexwy3MA35Ja5+5v332/4MGtNXa0LvyIGYmA/72OoPD6Blt4QdOtpQFSODvc3EeUNPmsLLpV/mU7N1NNgni5AXDAOe/KrjkFYEkdcRBw4+yfLh8QeN/XbFiEIseU34TgXD/gsgCE9Q7QchPDQ6/07WjLstDU11iEAj+xx1MUD2/KRpT65mVwVDURaSg77JueZczO79U2oCSJaBUlNFe/c7cBnfcaSHN3y4r+FAM/0SgFpCrZyBlxXQFcOZzcKScJMng3ByAWah//QP98ITMZuEyYOfyVG0kKjEg2D+1jiKVDG87TyHxpBdfCDTrjkdI3DQZSC7w6F21PC6K7UMhbowM8rFG/YIQqZ3l6LWYu/xF6Z5rHZQF89WXBtCQ0xE+XeNkLniT4VIg4eJVNMM/NDFnBW9s51MEWmNuNgCqAaN4IKKbZPYPLemsGiEy2XAgoAzttppIlnmJFvM6usp+aElzFxqgSFz4bnweJixph0BHvncgSvrM3eFjLA4i7BcDBRCPazResJc1Rt6T/5xDeMPx9+OEbqLboeYEAwhOnt4ztLeQch4ugJEeJ3a0dLbHJltqVAWcl/Y5oPErb5MlOfGSMzRK8eV5xyDlDxLVDc1ilF2lB4oSSkgnmPIsx5ynrnvCGRoIVgfbLL0jLnfmndqn0abayqT+STt/1m4mCTVie3Wi9Rx4htjJ9igS6o0MrwdmUYOrRR1DUH2s2Rgz8d1HX5ZETUfJITvVXONgQDsHNGrlVKpTF4jXHiDcEWc0EXefleyVKhvAY60beAC9oHsGNKyHZoVc2Hwkou578owaHgkFaULM1kOJi/m9HvhbRKyn290E2rE4s8zAuQzU7DGCtK10hywJRiUTvNQmgxtOXYsjJf50y9v/1mZRc6mFP0UteOMWwdG5gnlmSesn4Bl8mwOUkQZ/QIQjotuQo2mopQqPPKUWlRdEp3L1o6Lr3wNjjLL58YMzi6PJWlJJIycAS7JKuINtyRGS5BAzMOjagm7QcUUoCDmq1ai26smP90JQE+LYIyf7LTGrHrn8jBf06CmXFfiVIfYSaC3EnT/q+rAVgBNASqC7PHGDFrkjzmDTX9EV8blGi8NHMPDyPJdj8gTavh62zeE9wTdId446r8Q4CNsFNNX+v2qxSCDmwOpGhEyou+fdeZXoxzZL6W3WoDhIL5QJQWhhRksVwwmi8tbyh8QThWD2EU8jE+GsZFqqLoQA9B8Bj/6uiabeGyzOdeNT3jx0odfbYxtrcRTTEbTuas3bB0rh/TToT+ZMybZ0yi+xL7JPVH7R93K6Ikob/oIg04TfDxod/0kW+8Wf6WBR+K8fLlpAa5aUPggvxISwNUh+eKF+gnIy6byHB9dQCu/004YgknSRGRDMr3qAWqWZ7acYO54rn/0ScRYkfC/HvAOuRUBgcMpCC5hdwRTHsQnpAF2ixlt62X1TPMez4wvAlWw/1TN86Pf9ypg7T4ShXe5cX5SGmKA1iN62ZPSsBGUkg3QPgZjobblhOyrR7lfFRGBMShrAI1K98Qect3hELOoZ4hjqmlwzGt0M9uzDk52KbU4QgBfFzFKCTCwLTP3m4DcRZK3/3WjkoD7K10MAKjoARgkDZduQAae7kQ0PfY/ZCTqVDmWmvdIL6ntTiNzeR9wK9ZUGdwCxeMnn88i47w/W74/xGwpxb+/TiLQhzGAgy6ipQVMw3JniXqBx0BYEttMR10ApjXgCYVLVonGjq8W/iT9yqEWMHxy3J6Dzhf5dEUzUi6Anz6RBOUvpVAUJlgnAfp7AsJcognd8MXH6E4w39msQT4JhebNoxVivXRoPj3RHjiO4c56Xc3fNA+wOdpUInsPfiHkLAgu2Zf9TzV410JGNFcG+ELwdvcYAmCCV8BUBoM3wzjNjkNpU7O3fRVUKgCw7hpD8ZyMIS8DL0kJiO5GaZ2gDVY6BUwGoc6BXoiSwjJ/8LIWKaQMGCXkQjefnAGcTVs5MFqjD5mAs4Wqx3jLC/1QGuRNOe1Iflq8R6v0FQY6ZOC7Kt6Y//wB5PhNKbYaJORpKFRtu/zQoD5OL+DSWMy3CsXTUX0HMMJXYdq2c9YAQlkHxg6RUMSywE3hyyD+nnpo1QPV+VhA1Ej+8LYIr9CpENQFfrIJ8DS8xR9XIu6EB264H+Hs9OLIZAyKaWAjnqsF++lAtLh7EigjllVqFW67A3HwFSbpv+D0PP3C7ZrbmLeNt+If+3kT/FV0IiCV+nPkHORlooAyKo3kYEjnEvuAbjgVEgzV/CkGCgIcALhoAsqHTDQAlzOTURe9zZ0fUpY6OGlw9x3diANZkijQUvdIaenL1NRopF4qm60noBJlgAyVQ2YFlNetHtoyiBh6aURLXFtk0/IhbvMmcw0ubfeWuTJf5S0xvLG99AuLY1b+6V21b/dFl6T+0rICGVuqxpD7o/+HHrObvusCsWCd+bkFpBd7on41/UHJf3mTryHwQdnayctZ8ggo4DqKOVPj0VeZ4k2rdiqtEZUhuZqU+tMpjL4kYVP8FjLMUxQG9S4HgRxOPnMFGU+WUEXVX4ox3ttAHD5JXlhSAetbMym9jm1QnaPMkQJuJMfY93u73rrBLsimbitar1cRqiIPqM+v92u6hrmtF94sPRK441fvsm16ZaeXzW4rIxc+HpkHAYySGg0P458egepJz5ki0SUz4o8RMbtTzYkQlunmi2RfYJ25i6s4Uc2ZKxeo6yUbj88+1XtabUWd2Jw9QYt9u5qy8eg5VC7qpv4gxFbZGWfOsV/brL5br7krMROq4rMrGeq4XOdMW0tWDLRN5Axta9WdtlPu0A67CGYmcRN2T31vyFLRynjAdyTHTmrPhX0ssYNEfDMD7rxSUqES3GWFRhAamK5muO+eXVH/LcJJOlUpLUnLo4J3DLG2NPrK2G9YFv+8DDSULOv/MC7O9TYfWfP+5uu8yFSxDQLUfPPDnMzV+cBhAWHaprZ9F3TzKYJ9u8oGR5B78dHuleFq/Lro98VUm8gcJF1kkr79ZlTt5gD76N3Rfwl8bDkhVgzb7bTU+KAwP58JG677pySH7rQc5RGAK9O2alwJF7jiCPWJcUh4GDvOqvcBIXJ8P72uUlZtelgK4eSUcdhGQRXTtvH1TstB4UQnTEUB76oSTY2DcsSK+dsyGtr9EaQ7h1gD2EbtFOcWuo/ooEfqPX8TW9z9mb2h+VZkZOheH12FYyn11YL4Rrfw0GRgL5Q3H+ucRqZY3URgK54+d/7uhNMyhaVQEUHkW+3yc1S8XcD2PNAN8Osn13LivDWBj1e5jhz7fjnC1LL3F1MmfkOAJrGYMzLq6Zjrm00RT9EzZvxA/RYlVx1QmiBRaOjUKTrQsxZ+s8lgFPbYXq5b7UezarM7aj9Nq3e0WrnDSwnT1CDxTo1hPGR+hrPMk1iHnmXTvfJfiZTRe0vRnPgX0D/k8xEsg2XH5+olewp+xRFBZQ1kok0RifQc7zz6CdnjNbG0Vkk4jlbEt4+yxK8uAYcUeaAHmT76I9zMiWDXflceofr38wzsMscyAVggXO2KiqvbGRZCdt79Ax9p3DsIctoOQV4Xve4plrGFyuyIYxbkg9FkUoCe7bXlk+MIrY4AA7HVs1CwaB7fZgVeHTQ0CdxAV2saKw4M4JgtoGadMaOSE/9GcO5LW65dMywblb1SNsjKkC2x2inHKcT58hQobnYx/9IG5Dbuu3gpCfCruNs1j+bN7pLsaF0Ligd5WliMSCrtSA2EBHZ5jqNF4vmXqtRAyCqu+sL1UyiIAvgghBknXDik6hydAQkq5E4iagN/jA6b3o3RwVA+hloDJNbNseV/M3OKW/eNEl+yuD2OTS5eReXquSmpzTM7sKHrNqsfWy1IXdelBGHkmlWic1WSJFKiTZAqZDSIeWkTn3LO0WvnhPV4euGC/x3bBMv7orj3n2dBHO+GwpqaQ5mw60ZppVJSga40B2oYEJUWfq29gtWwqmZicyu1ZL0OPt0q5xOgOTUvAxUMPVt9MK516Cjdh48TfRIasOGO7gi0SC+Si6xjgBVLsFBPdomfHpZreqxiNLG2vgHlsrhRE63vy1i1NYDj9geNJgzNbq1ZoLVnM5ZcQ1xbxRPduf0U30jNmLgjVufpjI4MBlw1x4hKPjkuZvzRWB3HUrpmxEZ6dxMgd7v1qStZE2czf1RJtYJl9TPSTUqmPY6zHmkxzJB2iflq9HCPG9JHMlsAl8OTAWhVEx3A4AwMXYWNZWNhlM3UGYW0ybOfntpNujB7Oqrz5ihVsO47CwdJ7+/LfkkBrEDbVMJi9ZmiFv+JfsOP7RnTga0X0TKM0ZjyvYG11jvWE8CfQ4sxH0YNdW9qz/3O0IiBnH3gpM63q0mF6VQ/tnY/g6F020BDLtHcxCeE4M6sNirAf/IDLldt/2yuPVugdxJq8UPZ3mFqTvyOsrhQDfgS3TDMTYx8fEPfGylffbPhJSCJ4s7dl3pXRaZZmrZfn/OVvc3LzWvwGgJR9yVoyI76o/2nnbHdNQwNERrjQ+QfqHtcvgnfjZ28bOYjip5uXwCtOcH4WzxClsUQoW3hgUmyeYFdtU68LdWF6GEEQjPdK4VgIzqsNhsu82UqYkRPH+XWSbl22tt4L1TnLWHdKs5eK4tgvntbTkxhG612niri3GJDqub8EJH8PgMd+T7f+Z5X1bSaqrKiCAXra2X0rrVC1kwQeXCUpjhw4KKic9rL3yTRG7ti52xJzADVY3WbMslL1/ZimFKDsKfBUNuoFKFdFdf+DKv0GA/nJuOWuZ5ZtVqmbNIl3lJZElZxeaY2fK7dN26Ac+0LCrF9qrlSPPp5K/dumK9BnD6JAhcK6Pxcrf9VyQUrx3ZhOZlkjF4XYffcgySk+ZfD4ryYEMCWj6n0Cw4gSG1yHFhFdcyeokS8L4njCTSus6sbZCNrtJPr+SOZ8LNcfwGUgyQtCAF2p7M/0QTMNyLvFdeCs8B7OqrRD0YS1qY3xvs/cdz/6IZWorXRLRCrPQ1HdfaocmmJOxF9KnEXBEAnTgxnHU26hPYm/Gp0h5gODoIoOKLhqNcGo5EYSk2gRFM0SVEAQPBlBlLQw+D7M3aGlhAtF4SE0V5G66GDY76DuDoGQfJPb414kyyY3psP0H71WdDGjpTdw83mS/C4upPgguhowIURoUg43DvEKR80IO9KgsMq6yc9ABgZ0HfK8CGXr2vO2aWExTUooru8crqk//G02Y3Jbf4q4YKrbP9oQXTrIut4Jk/ojP9mDCfuqk0tfGX9D3A39QstjFxk4pT4/tHRyDt95M52juC1Sw6toTUaH6rqZFLsm3U48xBXjIMdcybDGSFhpllA+bxD7obv2QDKH/xRpw2eKPXQ3Aydu8+Ku4YM0ABYO4gbV50UDEL4bCgnAwz0FaGspMMQGx8U+Ae/0uTyggB2puIlYDEDirFqRQFNmrK1f832T6GTNkk7xZAlnZ2ND3NqCCHwUbEgY1GYuJAuDbkJe3IDKq9SigOnsjWDNQhKg+ESbTHgtbVXgEIr40PmNKCYnu3pUQ5NcBJVPyyGQLfJvW2X0bV1kvoadFnTjBpkyok1lue+sd7QoT3I5OwImMwD92UoXgYsqPa6+q1UpkyhdpptFel6QCicxSc9pdkWMr8GFtFIqwWV3hSJapAA1x75EdWHnRriVSA4W+1/afFSgqwEdXtWvMBA0D633QTIZxjoH+qWgAQE5tFIiYRZ8xV3pkiCrt6ascgYLGIX15TrACuz9edn9yGjwfLmtL5t2iRWBLVMolYhUWepzznfw9Vv6gBeB61MDGFADn5EJLiuY5E5EZJ5OnBPSVQA9lx13tjbhE3UcCln59hQxmBrCCUQiFBrQbjcBXisBZABdKIgedGMSRA4wBDLwZQNO/hFDCnYfpcCzDQA61Sib1cHAFgelvmZKXbw0tNf1HRqmQTgQIkKbQ2LhgSIY4PT8R9iimAk33+EiZ7N7iPWHu9idSINNEzDsheFYyiptyR8FCdxmV/HMmwcsYZpJCoEelxYFT5cb+9uoQ1gD/cxwJlSRSOuT2o4VHwgPLrWx9l/dZloxAD3Wy/XOBtABadAXwond6KX/YnbGSJgGgq1Du3mKnBL+LnfBx7AQBi1+C0xuiKLiX4I9whPIewANdy1EJBasoJ2WsPYWA0H0BZAPgHsqzIT5LZmLek5QeSJ081pNTfDrTdj/IbeeYJaXUAdNG4DfR2JUNCmZH9q1Qn8LhvaQZfif0Qwu8DIb5mA3FKa0MRTyFZ1ps8FIIfjzZQ3J3gnKRJv3GfOP2uBy5YvsYBWO+w9dD1tEhc3h/l4DOi/T6TLC0ITE/iRJW6DR8fcVuO5mJdVzvoddO5Ni6wUcut6gtbL9FktwNY0cm42DbdT1Jo5gKhj5nFeHlP9QzgbB6QDXP7SC4EShpc93e8lUKgjid/nTdlvxjCqNXUs0FUgoHVEwQCQxdqC7EOgIsiZZ2Es2rK4r3ecYIe+FrWpIp+NFM53C9rJU1T1KoUSWfDbNgL59VHZ9P91snnmmZlULZ1pkhzjMQ70U7I2hwC67yHfbyVgI+dRbELz38yHg/Ly9KdQMrBcUAjqzT5QwuF2xnVVTP9M8dAKYkBmRPLBADmJKxQ909YwUkeykWutn6fvQwtVMHA7dnhd8pwfvKWrOSuv314PGj7sQE5zLRgBY9ANbHQADy1u2qZWAQ2B8YTL2Ws3lh5JfBTp1B9/q1NFaVKdredbelZ6vnmeYl60KEFQpxnBeHGVpNHACNNPPaf4EMoDpbRg9j1FuFZ3GddXwAHx4DGKiUNwZWC4APeBYzFYHsOJdmNCgFBD3X4i9QQCqS84N8udZw386K0JnmGqzKM/9fcW5MEB8vY0sfjJwzSbKFDBxOPswjdxMmAjfeAM0CvRiOYyo6gzAa04rcEYMUUpBpWtlMi6d8+b/z+ZCkg0gCkdIIR+KAUgDKBG6b1TkR1uMSgtEKTEaf47G5BIQIHrfYS9MkNL13p2f88BLtNronjtHUUzja4nHO21DL+126mWNsJDW5BHhHRHqTWz7CzirIWmNPnRGN27oN3xjzacqo5OASrce1DPXAIkbGvggu6h69a4hxbl/9xlsEz2giDcM2g68rLQoKiPTyUbXRwlXqjv+BQtE8+Iu2faMcE9NM+QdFlVPAAwWqx61SZmVvlP88oBo914zsriFl0y1EhoiwcA2GVaABn+WU3yhqiV4GFQJn/Et0AAAKmGFLTmCDNwtfQIqM/KZdschkb/0x+Rdstj/ElwlrUlKxuS7EZIWYBwiVo3qU96x003Bd95Dl0ZQz5HQMvhZkjaGAa/Ga8dBR4SIAIbwk0WF57RuamgkeD0dagRuG/r+gEJ+foyfo8Dm6Skl7Tk6D2EV/fqdWvPD3BzQ8BZrtkyFTXSmi6VXVh5Kf0yKYMgegr/ewZ2iaIzxnvGs3lSkml6FSNBNq25BVz6dfGHpxfTRRkSV9rpp7Z6AxDRFkv+ZbOSo49D4TKDSx5IolJAcwzY17lHtiDqv8MH0zmL6L2NpB89IpH3efzjIkgGpRUM0Se04G5/5OBkNZdMRiieSoGFBA04VfZZoEAc/Os8S2MD8QAi7rpkjUkwtTad6BTUGUORMYUEAhLCyPdTKVkiquYsNJlF6QFMyJz71V1/G5GXDjyzqLkvBuHqwjSj9DC5aLMCsjgB774sPqwcvAAP3Ki9+e++EpqBubHweLoeH/+vVWetHTmmUICIgAHHy5soaiON7CwLIuZFJ2lB2Tb4teNDAOfABzvRrRHefv/YoCF4X6C6dS11A/6zBod1tcxiMVcSOgZjIBLBzGT/WM++D/0rlCreymAjvUF0banVV61kR0n0DtOD47t5+opMxJ2cEx0LEPwquYCEkgBna/iRDsV3U/RXMyhnpQLgE3OkFt0PRRhZmJCPsE2ZvEVk527KkFaPJuVcwHtX1IInQ/WIhILNIfwEQ1Oqt/S0RJA6Z+MMij8wdUB39yyF4dveQoDF+aLfWPYAAoU1G9uMVWLQMEAPUWqFkl64Tm/VasQbbk2HPLBlYCO8BcOkkXEJyMwKeAFr7hffD1bKqz0ewiQ5CaXCPoXBMfbQdRgAaY9k4+Bg3cgoIggbH01j+dx2As1EcC7WDFAbOH8gS5UyuHAfqZK10NxCQFjI0pL15aiLy3WSKU9Wp/h2or9jbRHjZJ1Sc3mHCYCcy0HuK7W43M/hLVIA58s5BCaH4yF/xox14pQ/KxuBaf0NZq/nJolqipgBefS8sjMQBhBlwIUxgCFRvQtALVjUXAJr2krA7RFpVAMZer2La4AN/QZYEAsL+hnqVQiCJ5AjNr/Vh0BcJmnB3xfNXemoM3oQ++LHfCsXJatZL7EI+Pydu6tzfKDnNMRmazrxtYo8h3y4AeV1BGflc9s0V296EUYY+shZMiQ+d0G8RGRB8JZ7LJQbVHZlHY25pHjH6K+Z5e0z9foU+yvVO7AEFGRk5cluqGgEuFopqqCEOKhLeM9fKXsHciDGkIyfyJA8HbElcYkfhACyHYBcAjuZbiFSfCjclFjJur2HZeUN0bU97tQu9x+DpuXIEJYJK+64HxQqVfhRdIhtuCS0ve0rN9SG+cgpPX5waQsVyYXKhmKfSWsLgUanFcuK4cT8jxQ4nVVrkAgKUiBN2HAWsMsocxAIlLSQR8rl2uf0HhCWTyJpuJLTiHBqe+ri3P/wmxNfBGGTWTHd4gCyq9zwS3qe9B9xlNjJZF63JQKbwtiBG6G7frNHo/2CNPgCEuAq2MxesJ7yyyoDUIt8x/YM17qtlw19H+vMBwuWXklSDf9eOqiG2JBu2zvhqZ36yfrYXBB36tVdYVW6569z2AfU0y/qMxt2q8emnN5bjW+6vzwGB/8ne89kADaGBZ0TptXrnCT0GAl4+IK3FUryT/aG95Lp75RMHPo/8IgB8kcjhNIvUCCBTcReAAwrjEf3MudnJVgcsMIcaoPeOCUmD8FKpV2500gEp5z80KZ3VZZwrZ6chsJXiEtzHzGVGDRNntAoEVP4A+1osv8TAdSMEYhLDKzphc2NNRV4Es5ADBj0l85iP8AmTARrKgxwJ1yBiADGXB3jbNoGFNXlUTz1zAqTcMvH1pJkdPYEw0T6R2BganhDvD5vhhQdvHjioLkxQCDfFjHkGWGBoZkfPpdiuSVfgzjNapw0q3flswkoYCmXpNeqA0xoYZE0q6+AAaUD5FiYAIXIyAfAYq5t2RmkPhWLBxnwBs3BYPeWSg6E0awLBBPoM0Mdy5BDOAJuj+h9wnYH9EyUzZ3MIYnw2auNhY1uvsxVZe1Xv8Lex3mZo5B3i8AifBikyFsZo+XgcuFv1UsRXPJN/yFId/KXKkjPTStPiOhPWYwMXRRR/9QIrbleEQ6tDHrverCuech8LFAiRStew4P+QADU1/aNyikm/0n6M9vjSQ2bicQEcsF0fPZP6Yr4225RkXfKURP1vqwOAZq9GYryPIugQErNU2K0mU2oBZhWevY2M5Ubz92dJgfDyX/PA5kA2aXDKFvpG4ZZtaB7kzH91zlzFiiuTVQbnyWSFvH/kEuXCed6BtZjqI8NVbNpKArNrOEKwaIbFXozlLntmtNu4EghTYOaTB6OqOKNNGlot9dbdJGzb6PtVz02ETqDbLujIVRR76r7QPn8Tx62IChEHS61ticiTy/xZYSQyzFbWjgRGfGB81j3exXRyA+lUs0U2I2Ca+FQv2lLtx4QKs83Nhec6zNKfREZWNnZWVh5Kp+VIzm6YfeLArH7jib0nHtNlLNbY1zCYoH4frheW9f+fg2zcWd09/ABnlDeaiG7aiw3yznWoN0zK78i60BYhVgTp0qs+80W0Esz1vA9Vi9lLJRRgEMR5H0/yQyKGwG9H8TBibe0COTotADBXobeuKM3diB1OHmZC0QJ2wZMbrj3uOY4U9SUysiIwEphbmIZRM0ijS2/Ie2NBaV0ZEtd0hmIypzXyoyfF2rIbovUuZpr46TOQQeyCPtDyitnRqELlCJ64zL1irok7SmcYNTrSoVPXSox4m8pN5HhK3AVe11ozyXo8lKYCZwNPMBX0hbUksTvOo4RX7VUkp527VjSf1mlIZialw5nHG/ccpBJ+u0TE7ePXazTEky7i8q9Ypy6rCOu1ZfRExuU2TK7MS8K75GLP7Udm+AGFS7G1V+JsnkLBd/D4JJQIqgE5jb7brkqBWsjJBsATSmPRlu356hSJnvmkoicNjJlRmCb9/VAD0STdsns6Vzwin43rHytN7ZHRfFgIOgNkoBBEGg39wb4y9S4oCwunyJ3zCrYVApbbMPpA29Kjp058PJYGmc5XpNNB2cVoMZPjy7xYdLwlEb7yRQEQyrV9QEW67MNuGBrAR6x6fDPEPRZ8YfMwyx/uOiNPt72aqrpJnKFgR0uGNoJUR7HfZ1FL0z1sqp08cIQr+g6MbFGPrChEWZuPBc0VlJnosS5POyEev+yYw/PMwjtRVXtSrEb1zw3tYpfwscIh878oltSpGuViUQhkdmP5YOpwqnikOeZru5jEBF83t+18IXAJwguRHU2iz6VfThhZ/f52KYu/ZU7o2f0awBwdyEL9zDqNhC6mr7dUaL6ehHU6xqVa+PIk1Ez9/W7cFOgX0pcJJ9Yi0QlSZza5+gTkrS39RQ+aBHjYdkUnxV12QydFuag8w6DYNzjbZFU2L63r/jnbtzFuS460+R28NvBki0Xzrlrn0P10B2plp2rjnhEuvQbojVjhwi8xI0blJKp1I/Ya4MCHt8cHJxoamoig6pAeB6YkNvxRA2+RCteK2V7j08URFJJXqALl65Je7aSjDxpi1bEZc9lNvxj4ZfnVEu04Y14hbSrBLek09KIum1xWD4bcvcnTKF6HBn/rqG/h5tk/3anVhaI3q0Grujtup/tAtkORlF5/wN2Q72h4JZ+1ec2DvHcfdJKc4t+5g/uJgNBlmwoHophSOuw38JqkzCqYYCr7DyMRwUv0WPyRJhxihC0mip8Gzqz9acv6dBeJy1akeDgk4UNgJ20ZQVWk9cSoKx1I1ezwRZPquS/y2jYYNKhw20aQvTOGTWrTK5mEuIm1/sMlkx+FR+o0IxDwB9tMaTIoA9kGcPCEmSRWa5/sau64NKZim7khZtSV7NSRjGROQMClG79o0tk7fPxC4bX63cMk/LNzmJVVYpNzJ2Bo1oKNrzktcEN5QPGNNG7XhLQ6lfNmzVYPeTRDDaAwtN1yh8QavW6VeJDLATV0gKkpAmWGNJtEQAOtUlVSwO+gV8A0V26h6VJWYKCNX8DuU3EgP4rZz4LTboIrDarFHwHnY0XG4jRr+0FCTe5eVkeTkUj9wBQzsr0lJ23QbH/XxQyZgCIEFvC48DCXfwEdWfBTlhuLgULEaHM2rT+ETpPEPfYzjzqPIMQHGUNtPiOdbfVt103JEItRJqnSFUdq5GYwoUf6n9ojoXios53S5TJOA9x9Hq+iaWfJ2swrr5oLqQhmv+nNvEPkeC+7Bfy3kf4vkKNqwk5RwQd7vjjFRNJK/f5WOxKdgl0PWUIU34U3YJgUL2yh1hqYBLCcUwSa0H8bO3ya+/r8/5UhifskdLt0NIwBRmobKXnVQWVS+WLNkNHGw1wepZ4xIn7RKIEeBwVWDZG/RwSjBMeewrZ2zLHKcIhQ+Trnv1S+3H/sq5c1rhzppiqdTxQ2+voBG+3fiQ2C5mucAhVbJegr3Es8PQkrGMNamLeL/LgjnqSfzyxy0PxDaMOpPtZGyHeTRAxv2ZhZymh6ghGsFpx5YgFWPORamodIAirTqVJe9p2ue+IDOsKkUzjpVXNOlpDuzLBorL/nliOpkGNjiCEo+c73w7ZLukmKOM0MlUZzPO1U4+kB9cDsEBPjwIYlTBopQyhJHoz0ACSUB0DeagYGxfDg9NsajpBPFQnehFJ1DIDl9xAHi8Zbl9bt7bQss83Q+mfzv9+Fv0ublrPUKReROA0hOgS9yQIYvzmYp2IZ+QAbDBoVduP+FVo2VCc5JXMRq3PSeQhm2zG1wIzGkC9ofDTWVcWRsUVEFvZsvwzWvcCevqHeGJOoYAXI7KxG1EfSB8NRFdibfjxDILFee7RpY3VOpWNglAZpfPh0XssK7wig3p3yUkjV8sF4EoYADKoQue+TXHLRR/aIrUpaMKFx9oXsw00gWGHWJFaoVXQVLjFOKk0aTETCqCLX1lrmORzOxI9uWTjIkI5a+zcbAVEcnQSfCfT+gmTsKXDAiksqbMBnxXFN8lvrQmTEBABY4yZUDlcusJ2ekYiUv87OM2bcNIUmcUKUxOTjmdU9vwsahC9WwwZZ7QQUESB9EAQTP93f+Sqiato8+4GkkLuofjF8ly53tZgewp5TrmywAf+MKJiUhM3T0gxfKXvnnNfjP+dokSMplRy2Cdcg+5xKCqjYFwFwLIQkdiJhgQ0BB3XFkOZ6Eh5THgi3wyYTyucenT9kmI7nzljbfd4BA3SG5HIXi2vWa076piU3wKsILl76qhb3RNOcfxFh1fJ4AROOl0LZ++eJGHigxUFIUM0tk8M8f92nLodBdWLGPb35XQo6wBhPm66UrJy6mAXYiBd5z0DY+4k9S80STQIVlbhnmmrRLIyIgemWRkf/58cHH0XUATUrbGUANYqFO1MBav1bAkkBUe6bn4Xhz/kXvzAQMrPKSccq1Jv4QkXN3Rhl8RpLJxusyF2nXgidN0sEgpz7N/50vy9CL/rNTm/eAch2fNyyoaoM38w0YRhAhzlciJTYl1kuVVC0W1GYyl2KLVrQ0hnmEoJ77rSoWTkb7hLhG6F8UBYtm9MDjNGtoKTL7oEAYsMA+GAZKC9QZ494TPSrxCuvHfkej4hBeXP7/GegJ/hANIoj8Ar1gkiZfC73s35GLHGO2KQ0tUbeT4ADSG4DnlwwAOHuaQ8CCkYakweJr/4QnAfRNoCafmyQw0L+T2sHYF/wCVMrMSQtEoNEgBqB4QWYRX2wwUKm+dAuJCprgzd2SUyOXTBe8dAQb43onr5JCmLo+1ALDc8EqynLmfLNteKG0gZnTAV/IGh1qACMHxk+8mwhHjkrUDlkRTc03Agoo1GzFrxOA+o4B6Xgr2PVSdgG7oBs1sJpYTGEU04oKI5ySF5gU5mYyeUJSn8O1avhygcU6hQACGcJtsdgJvsIkTe7dvF908cJw9Megq3Jbtw+CA1gcxPe8VG7EOBNGCOl7ttF+TUbnvjzIBl7tHxNsQowsC3qMtIibEXr5AZyaP5xyfPA7CcgLyySmYz48KiCtZdR9lv8zIMj5SwRqmit6BMi8ehmGCNVjO9lzhCS9apNudvtrqBQcxWeSrrUdke2fiCpNOIeiQZf1Jbhz6k2apdT/P4Bo2vHjFLrb9kBEex6Q+FZjlFjbVxRZCRFIKoFa8RDohJAkECcCAa9GkJvTidPlO++Ka4T1dyW5sdfZ3DPuJKyIr2mKb0XRn6QHGtuJlDATX8EkdaAFoV/ORPvYF1CeqnBcj79aHcCVly5fAo7oN7CYYG411Yl8Y+ctZzOMx1DbCqcyz1DepZsmFtTFjTdubjhEeLWOhDhIUFufgoD89UVsy/CASSDM/FXK3Q+tc5yJsXqV8OZun+MTO3BHJhi3t2NhT1vX2Wu6tIAGdi2oHJnQBxkn1GDV4tZd4QDeH0JBZZSEABgBFdEoJwsltvLF0RA4s1ML35d3DEWIrMqjomiAAiwGUn90WjKXWv/InihjhmjnpTT1eL1JBhstYKkVlQFkCf73ov4VaZZsYFcfTJEaUpA2nfojds2rxAKWVILsxwMvtAAIfISzoQAAv5DVN3HLgQe4Fnp6pcQgk1ZUSSYFLWOqa5Mbn1h4tfCxEGP3d9aujKOwisNzBEJ8CAIUmH6pPWVm/wNEVH6Cz8q4hGrefoaCEADMpBDN1SjWY/gAAQJEPO0hCnHm3sakxe7YSP9ysYjtuEBcSlFnHjIT1mgQauSCBvfvY1AeVNsEPOd7xWE1Sj7NdgpAoRGnjB3F4MgUxCkPQ6BYg48RQHA+JIkOlkO8/kltZ3pY7Z/XNnlzYCdQz3lVG2TkpVEVR/25as5ix84Lj5VJl8Vj79souhpRwJKlQVOjtj9BcBKAUEM+2zJk1PYLnT7Hux74Z9x7nA3pFAxG8FQIZg09Oz8G3p/VZ/g8+CZcb3rMmF2bsFz+xBH28t2dA2G8nPVjJn3uFxTcO5hNp4G//VmBoQ9ooSwG1BXgU4Uup/i16vs5Fy7s1g74N9ikqKJcTjb1wJ9GPT8l0pFUQdMtbKTrT0X2JHr+XgcJS+JAzJIGGJeFQZErvacMLpsDQyRJ4qSw1imFMHuVHxbaeClsfgPtWuOjCwUuBbYfWczjYz08hBVAe2c2GK/V87k7uJbVhEA46AA3bQILXpoEO9a0dCc+NOPrh25Qow8Gi5ysVWaphb37gB9A4m8a4BNE6kjGcjtzRAkLLa73HST+4akwzffjZxjba/BwvjCmoWw3s0c0+8KI79hvlqD7XtL49RlQQrOWAmuiQ9X9komuXpOYLDos8y1WOcT1AOMGBJnTxbgpVd6PY43JYh8JpziNjNHix1yE2JQ9+0/77pDwWOWtJs1NARE6I2BgSdlUPPuAFmfdsjAXgA0pD4J3sbumWKF3MY3h52cCx6Zm6bFRaIt1LxZlxBONK3+jm+oECE2hQprOvjgySpKGDO89cEzL2iL9u8QRmpfX18LANIgeIrXRBmnVkAHs9ojp+5i3GZQDJsk0R5xLPdIggWizhadAPy5rRufcwqM5woxGwgDqCUPtmYeaFA6Ix/ClRteucEdeiR+bDV4530G3haM/luVerEJr4BeBLl30m9gopXG8yecezbJBFo5BgACBqFMR/ut/951DaIAtaYugPqA0tmKFEJytNq8Bw9YOTkAnhxB3iFPmPjv70aOrxC+Yh8S+GYTgFqYpAl1Q4BouvQBVhlq1g0sFST+4zZtd4kUxgH4rsJ4jXaZadQk7DHkmw8E2bFKlgzRWH0foQ3fLxomL1f/sAttjjZGYdDGdY1BV7fLEzZCrxvPah/Y7sl1vpwTYFWhkgCFfueErFru5o6oMPMo2OUIZWpFn63A2iEQra/i+bGw+NEuAItQ4hIq1faBEoE/IoJsGqOAVxKzw5RBvtX7gx3ZFFqgKOuGYowJGrkn7tmoLJRygQoLyKL0A0VLAQZZADPPEf4AHlwzA84JAOYC3schw2adbybT6wqCtuFssFw/S9qJKtA7IC95d5/PFOhypwxoOVkzUwe27VIP8qnJUWnLbDFvdBUP+uvsZltU+NtPZNO48U22OB/5aorakU6QGkWdZGOgO2UWVhEGbu1dYeNAoP7sVxprqBAEfFD05GTRVjMjSwyhzQC39g+9ibYmCMxI/QFIc9ld3eDfyi4znrqP0K+Cv8PRufCWUhakoAPe7Y/MbC0IOwdMFvoYg2LTAp22I5yOlK7yW66NXyN6sNnDwdSeG26BfFLP5c9d8coNNYgsOmvQBAQDuYPpaRr/RP19oc9ONnLsVyrweDaBuT9Is1q8DL853NQBZy0vtHupQAfUEVKE5H19wGAjAhoW2OZGg/GIUnsu51d7yEa+uD+9vZ1Clvp5nCKqSOITwAHAckfligZwIAUdZIMO7jgZEKyZYNX80eAzm6EyQDh59GHPmouqlxITF4VNUon5VEXAJtQwWJtjujNvY1FPYb3t2bbYIAYL2RPLPC2Qn0TRi6JX2ExJowkqxloATtOL/cGI3zcSn454xlMDbuslwCbHKC0MP+LimEsdAxS/yrPM+hm+JgKM96LhLxuMcenoc5bfuQR093gkn6+sm4aP4z/tSMWjziP1zxxqqVjVjCgKvct4vM8RUVaOvjwBsZb44H0nogaL+E/IHc0vYisgBNVh3bohS6DXIUO9+oI3fr77jo2fAmX3a30+8bK0J8aSF6etc+0CQ1hN+aig/6e8MJxSL9janMdcdjW+Wxmdusk8xIUc7eWpPodfh7iEzD7Qc1zMVUtlwcfmSTEAm0qfaz8+Jsd7FmxQrlYnY0J12eYDMSJYJx4frkeu8xWcRV0iJI1CXBf3ohxEQLoKvQ+AMCirJtOYpDu6tiAIehCktRX8xBTPBOXGygSx+u1Jcc0AGsoC9ctCtme0iwSANwDDmhXU5hrvLzahvBD8PxoAGr2aG0H2q4YXx9aPMGeYS7yBhTlrcC74P6cD/fTylbGHytH2bwHqvcjiUghfWLEZGr0/CHb1t4aOLCR384dA34GtyNAx4iLMswyIlEFDYMW4S2OINcyLdMzFaqZVTgsNe8qoZCfdxWo063eIE7C2reezo1U6GepfFpgxCd7MZFP6j4JFsuTrHZgnAcIwW/cY4kw60UXeSrL7U8x4b0ATObXk9YCFAExNA9HxUUNYHsDVB9ZLQh/1tZ9hBDDpbNQFuWh5GI5hMK7mw60tb4dh175YvsPcLaA0cBh99T0RuFk5SyReqxs7pameLAjCwGe3EUNRmcEUod40qQW6R9o0p+qE/3EMIuu0KAB01OlxJoWt2dA9Z1MUy313MW6UZYgl1ZasKRBvuh57KdpgvFUnNvcg3KLbME8O40ayVriHgbsf2vSe5EEn1dwQCKyMo6nBG8JEM7JVVEYIr8n+ZaSj1TpY0fvbfNwnvPVzV1PN69vwckS1MOtVTlPC/z3Fj9idJ5pHGqb+lhgEItuh0rpNbE9uqYWaBdNiqn5GGaz83YyFJEr7gUk1kSLwISEofFjsem6yY6QISI32R6KTKNnxI1Z6cUWqIzs3z9aTwq0qgvoggdhU4GzxPBAClA12eqBmW7xeeTBaqAgD1OYsyIlWsdxkl54jHwU8DtsnkjAIw4wK1rNmqt6DFgd2lW7KyJodQN6/lhjT/ynKUWUr610dVCGM+3WMaouGnALdHeZBqQhx/jlcze7Ama0hWDQV761z9HH3uN/n2NygJI45hKJiTZ1A7VYCpaCxUn2YOZqfVLTe4LNLPP5nNZ6P3XdpLgX2J7xpNqz+lKfCvkkxUyajDL2Ahi4FY4ClOQSJvEK3AuMMwPEQn4gPcEAuuwOkt065cnnaxJUaGnC8VkeTYFoXitJQV4h05wZxtOT7QH5sI9lHgR1wW5/WyEkFm9LCTf6h3ZyhP9U92ky8kc3RDSq5Vkem1aXkINL/DBo6j9VTMsIn1L+pjY+iza4nn2UxAAmBDd4H6gCxipB3aoJU0d4VZwAIQRPwyNVrhBdI4VkwAbzdypK6H5a8vc0SWXYpy1wwM4OMd0ecAQfwQtBXBqAsWauiiqrvRcxk8Zb5IZfBCx5A+gDt2kIMlJrPrtw+76HED+adjvK6vBeWERYYuC0TG+xJ3oFYqU6zoIxesOcFzPRRtLRlaFwRV32C8HSbVk416HhvFrVitjIIX4lKE0Rrnd4oOg5x9MBQsOlOm5ptJQbUW494BT1FRD9lKd4NfJwFxs4wWc4qErJSPSSnpuSRjqIDwb5kltMkYqI6A74wtyb9omWEBHwDOmW2D0NNs+HUy1ckcO7RkdMK1ZuqGu0kGxBnH2JHA4GHTM2q9AI4st2fSEgpnuoa75QQmlhpAtUo6cdQaWPvnA/1NTSafQDbUA4PJ+BWjOFY6WfKoEtvUOEW6ZRM2nyBW0JBejN3RLrnlic5L6L2spAe7j63fk95QhCn0q9zkgvZj5e1ZCIshb3lIxHeBBw3uyag3Gd7p6Tn6XtyihrKMhT3oIM0GOYqHE0N64ZdkSbTYmtt5tDDvrSGqyI9ESOke8RB79XhXA8aPdKVf+59jBzYIl+sgs8vKZ2gzc/ouvmtXo6JAyE0At6zd1AerrbaQHKW4ynwN6jCuiGqqXT4u1hfIkvxSaa9ZE0WoCOknQe0Xb0MebfRSc4YYkAiiosKlrEY28lVORsEZN8LFM84aQtQNdZnDHrZRjefUBoFBVLuiAWETp/0dRuSsANW+M6KLA/kbTEHXWrao0mis+Jia5JSO9uxCGCivabYYJaemKg76xroO9BE6RTpIcw/ySeMKn/vkXhO5XV5jFWuAX1VFjiLu0FaAV2/dwuJIT6L7sVW5o/vbptjDMyDsghJAEp5IophvcYx4X5aHsbHiBDRHmk4lazajKGjNfVqOAn3arF5zBNjnoUdhk2C6Wh7WWnhPNKdI4v0Gq5b3VFTFgww/ZPzjI+XBXNgHaHGIr3AvOKI4nvOqe78IwL3evLaRaY8SVOo3PNawQLFWjANEAZWBrXPCop5UDDMCq4GhSMHpeCAlORy2QdpYrcH6MB4KGUtcQtEu2988lc1QGlJ89HxFJWxiE+0rVPbA3MJfnK50HqLc2KaoGwT8jM13OGIqdtpSkgODxjovPFLtK+KAI+0xrKoa8eWiU7R6ciRWx0pjHMuR3VmTTSMxgnpFy9gpiusyxouDdTRJZgferjnKJL0WAWNjfLf6BCwCrfrAEN23qerqZz6IMc3QqCs2vwaMfLp6OkmsuqkJga+Bt9Lxvgx0MyJzSyqa0e+n65FNJHlmcuVNKGrDyLatVf4k/iMmI5+vo8/7H5znvJ9l/9YKRrXgAsDuIP/EPTXoCqqHMP2SAz1oWqZ/FNql9+A2asuggjbDqqHvCfwlACz1Bwo026USCkhMPZMcY1W0BlP9S5DwBPvVEidRh5FoIDSRFjUJXNFzBqS6nhcOWqSQDl6J4mjrjz6JKhXq25uH+ItBaaDMRG/wk0CMD4AR+G2DSI4/TUiBfXaf7A0XDC7fOXt46tOfBrn5Xgnxc3lc4ZCBTzgHeXFckiIIF4AXtYYj0jVD+fgQY6jyB1Y/Nz6IkwpK+OSQphAUYDzIjlGaTD4Tl3Kou71B/XC2eDAnak+9vPPp4CdtP01ctxg52h2sTDZBiek8Ir+PgoOVf5AqgB62NWL8qimQtD8CkSCm1l+C5zoDk1AYIZvIlDRaoZl9YJz3BZoimmSpRVCUM9BmHloQOwVJsQ3bXCZpryYWv071105LXAwaAidJW/c5agOtPOl7qZ63yCiSd0ugzSLN2JtUkEXqV/EmC3cvNKRO+2/ttpxJhby+WbBP6Y/IX/n2+OqNlPzYzCRbrmFZaXADM1W98wi4YVzLdAgzR1wR641MCkfjkh6gU5w1QX3ykPJVwNkt46sCFL3CsDJgVtY1JPv5MHG32v8iBlvyn3pkBA/TgudiywEHks34s4r9WkYwD54SlCIQMpdXf5ecOIg86QYPWNC1qVCdIuMGdfJTQA0WYEEEgJkOMvUFAF5rZeCX+r6LK1+ZlwoGZUixKed05OWsVAXo7MrVnaxZL+0/JcLzZ29q5uHkWzBAW+TiJFxeKwA622XoGpNruhmsrl2o90yrKdLiXDVawEIVwEm098onFmfxw3DnpqBFDQFqCtrbJSHYbqZBOeiSBEGlkXJJme9rsXNXqdCAcNZyrOSJ84xUBggBumDYgnehhkDtx19GJkYTyOq2EKD+OhqpggrVfBJTY+Hdf+tUv98+Bt2FTfPlFOBMX8MEgoEChd67Vha9CA3oH+1h4PivJ5HaM+v19+dSjYIparSBYlKGQXuvAwg6f7ya0LXkR8KhgMekEBzofnKnAMDB7AJ8XjRUwMKaC8C3a2GFaiHcd085ByFgyUAYFd53vgwICRhdyz8iaSapaoplgu00COw2JzWQPrNUtn2hvmiICx8VbF6qBeNqRNZUOa7QbvS/m7FXwS5M3l8NUSJFurBMyh4Shvv4nG/t9rYTsvjgjIcz2uO+jqCXmGU/8H1wuPvBaeAiIPve0zqLIML+ouoLW6C7rolUpWuiogUsB7EjU+AwqYdUagvvhgOwhtYeZ3d0LN30KzI3n35yR6ncyoRh+U8cobv+HwGlvY4yEAAaNKKXdT0p/nUgQaRBkL9SvaGBRoJI6nSEKmsO3K7AvtcMMRpQfhO3huTnvjv8IaCHIBwLgKCnHW/jQl+1YyrwDqG9dg0ASnrc5/9Zovaduc5xWNqLfXIf1iCmM/Vu0iWfveOaHeLVLJQML7yGqiT1/XvX682uC+yN0TUwcMe4AOtomNGf7GOPdKIJ4S/qrnz8DMQ+S1jsCwqRbg1CkpZiiGyUcjITKdzGGLG9XwJRvA3okeB7gM1PFdblev+vk8XA/p7ELu/rSsFYb8N+U1fvkldvXYRqQYWHDwzkrmXyQzHnRL6gAACo5Ag1tEgAzlHF3AARgQSsWolPdic16gFX37Bj2sARSoRegCNyYAgjFxttXFsHWDkeo7xFcVmeL8uAaptlsCVzyACcUOrIQj5ZnxUTA3KYAAUgaImGsK1uo2MMGMbK4AC4hNyiFg/ulY6qauAxxrTK4wcG3UAB7Zv8DfATXgfKOCy0l8LzEWqE0QT14/3f30D9tFfapz15FT2C3PZnM09K9IHOb4helxGuQOYspIo7rUWtgF+iV0Mtn7BVejK1Ozt6dsFWPAOe5H5xYQSzDk2Qk4m7kGUz+LoksrN8TXg7m5Rr6B0p+TLomWpnD+vWn+Dn6lr5fm4SW7hmpZLNf/nBWBSUgdZaUremFiP7K/2mdIVWCigOtdYLDGcfoteDmF9q+7s3JKgRv8CzpxW5XpeqPWfJiMjXzHh05p5IhLLw5JCSfNKlMizcOc8Wp4kH+mt9ASAO7cs838zjKxzcOY7ZXoRNUc4WeANoKQMwfg513rzvIhxDq9Hiw91PNaUdlBGqaCKWpalkVkNwv/ZyyX70uR3FS+Yb2AftQ3eHsTWSwjoIXZ6WzwiFFtnBur617TaPkI7A33wS35m+2Xvk89Ttve3ciOmLZyT1AXx4ESgw3EHI6AVzAAObYQ0MhCaOCXAufdJJ9zw1jZQs6VPrwhvgsr+REEl+p5LDX1C4znsxAGZJZqs5IhJ+WH1NF2iBxjfGh0K7AbOyLGht+VM5WwoPrDRghOEHwmlfYkXJAEOpZN14L6kSl2OvdlTq7vKlnNTRr1uljZmJa9nEP++XwPkqzpHY0kiIxsXfV5zntsIkS5StKjnEjhhTZK3JG5XkStoS9oNdDgcZ1MUyTSTBsJZE4Et5B6tMybC6U1KGgIpIGFloGi5TMkJ7ssTD4oicY0pdTvB5fcnPYAlOnZjkBmQeV9I4FqgHnLi+E4BzQiQDJ1Pd6sGSV3U13fG0EjBYwkF7jntdCdbNsf5N0kKEbvQSLMNAEaM83TMOIbGITqaO9RL2jQ7E2rSlAR94IYt9hhVY85HVn92qevi8jqbg0bDshTay0r6gDoDTH1zEnhYT2Fpg6FXBbyPgAnSQKmT2QypDqQcAD3iftL8YLqxKaJRdgOz1ax6FFCOlaRN0Oyn9Mxq/Sn4uAZcASkBjuMkAONrPLq2UgJVgyCp3EmKrq6KNpGuMOc2GP3j2+qYmZPljv685yKdCgXuJgGJCMBGhfQc3kGAEF0AS4FvessnNnBptP0gk7TeSeC40AuK/HDvXe/fL3FLpOmO0OUYYdiqRzixyGzLASBawWbZEDSdNMq1awVC+wNbdI2wMGq3PfdWArbB7mIP+W/MrSpmeEXtkHSqPdaDOcRKtpejvCPjx2E5vqFLgR1dpEZxs+r5j3hoQo18eadGS6uGHc+q1i8q5fjFTgO6PbAR0ba8xwtW6p0sQlITwwZ3wfGE2D4ObVvyDvSvlmwN8YrJKR4ou37mrSRDo4CVnPr5uTpRHtCJECq7d4MUohRWV0taLsA0DqTd7ElIB3dkDXr+MhYIPOmM74t9OY7+EPOU7FSwQztb9hio1EVyR1bFApWKwXIXlDJiogqUYYl1Kx0QXImE+Vvrkw6tgrz1hEtJ2dFA+Ml9nhbhny2CbFkaP2odT59xZrq4EjS5yI3NFQRsUXjrwEX5PFSj1Fw8jBtzogOSNLcCZk60qzIliqCsJtwuC011pWIlBQQUyOpzDjfmxSsT0O+MKZQChRJ7ctXDHYCa9imr6zxK3UHFDUdwIsvKLw0dGeSN/gBrIE7Xd6INrHS5hcdzehgdidA85d7CmBbu6InD/JPo3KdMp8lVFwMab/BISSTPZlIxVEAKPWi63zZSyYCOShwOisc53KuWJYcOL4UwNbwQUlEDAYbs8MOedAkl53aFOFoUzoSGiYn87kj+uZpAUOCmIQg8p0Xbn0Psf5NaCch8t0AVTNg7wlOnh0nJDiusAXaVgncof9Fu2QZXfKF3IsUgcKNGh9e0ItfuLYDsEaIeFbk+AZzjhVDaSCoiYYCFp0WTd6m96NfbyRLgE15hcKJBGLjTaO+rZCESta/n9N/xn4gGfwcD7aZuBwuJQyy67o47CXK/IGJA7/Ju847lVSIlEkEi9j43AGBOH58PvtWgZcEAns4pkEAjEYAmIDYJA6xVcJ2COQkCgM8jCCbBWdc+pMf9nepeAAKI1UlUAX9fZSQdB2u1FjrJ9CZQhUBgsajc3glo2/eheSS5bIzZ5gPMasZ3DTgkWoObT8b0QdxsT9/EtT0NQCpz48P50O/zsYZUPKAd6aMNo6e6Zu/n+6uhaJd0rcVYjhUAkkLu2tDEgy7A1KWrIAGoyKXmxeu0xv/aEwWIp7QIBSUmFvDAUN1x5xZiKPFuhBOVr2uLZ/fbAiLUTukVJsVv53K4przV8MSXX5H1hp9zNQms86H9IUVuKJsFlNDAqyPPBNOMSRm6erVE2pyPGqnpdFhJuOAxTyUGT2H1LwS1/0VhONIBX8aCQdKU2QRzi9rKa6vGJDOu//aS7M5Sh6Sn7XtHWul7yKb65aThwsu4iU2uQ5GeEpKxffjgAJtn+Z9mz3hAWq8ocKm5351Q4yTMU8mPYGgNbXCoEg01AHkXez93vKLIYenPFlfVQqn79+Ufy7/HUR9MMnKlFggLRsR9pxCg1RkqfSNvFxu7lBXDaZIZycxzxeTsh8qsUDa+5fJUJ8a8SA7eg9gMgsdGD6UgbypR1qNsjAUmtQt9BJZdQJQ2Anuv/fJrImfUzz+mKxh2P5V1JxIiCggOLf9J2C1DUxA9rJybAZtf+DfpTM3RDl4WUTwubyoGocz6xMsp87Aa3pYIjiczIiJH39xCMPPrxuTE1FNIFHqWi5coNhaC1r4SqoDqWMv3PCvzbAVJnoT+h4dXgoFfolkf0K+WGJ0WJcnhSvIdQgJbmZzLvkAbIV/wuqwGMas0Pe1YNyf+UNUDUkznf+HNjdwG2fy6MTLN9TRnDEIRtAo3Les93UxSpOHOkkt2gEbjy5E9aSWuFpMx94BWlQTjvABrNh7K4SZ6WspBVuZG99glKpcIpAJKCXhvWMqMOjbS24mwxR7Y3hiVh59tdGnKyVz1H3OvOr9CxBia2pvTgQp2/e91/SKOnRLLZbZZ8NauFRFyTA8tLCVPUiR7pyaFH9IH2MIZlTPTIOnZzSqpjArPDYqrOGYW1iWKx8rcpxPgpybmK7HJVHryvr0qTmmcTd5jOSSLh9GK/FS8jTl2yF3SrAlIIYNCaI+/JNQos5XFbwK/3uQt9pcmwKNwQ0mnXmEQQIsrkqnvMpdqpTno/TjPo9LstLfUT21ui33N4fVTgkYF+eB5wx3AYo15WSgVlLzXlevO1XNQofkGBv+hNvejmFqdeqAYBmXjaF/6CXOyCd2g2M92AyACxj7vqUI9PFj0Yw8UJ8OGanp0ILxzmsNiF5Z0DyIolsKUSWc/CcxeAWRlZfA00gXm9ofkz2Ahl0jCaI0kdkom7Exoc6xk650w6AClXgig/MdZ7WjU7DH1VIWL3g0Z2bzIxlAUtbV1XhTURl64WN7qLjzfBvUoX4Ag1bnrKHReOzShSQMSffwTULGx5ueMK0dim4CACuSGuZDptWf6AZCapkUiDRRhycPhABNkiTgAK+fY3VDCAaNpCO0BQXAKSVp3ym8wCezR5Qr/V341j+Nq+fZOxiB+xZWs44ACRQMUdJcH84R+CBGC5bMDbdtdCFnLqlj015NcHGrFd1GVmvq2i61KslT1WqCHCyRuf1Z1m1vO1My5JvVfPCe6GA+14zu00Gh5yHcHwfAXeYb+5ASYhAwOOaeOmJFRwE0FnZ2CvITBEHCpTGsAAGvGTOivU5be7ypNGxbEi9G2Y1KrYI5JMjdGo0g5rfPcPNMcn2BwciaRQnkSkhnHMeQ3MsTpvcyVqorUsdJKtycg1NrzJWKvVdArCH804OitPa0tAhgxM50F1YsBExZQKmDtRe1F8huicmWaRdzwdL3ifiAQ5gBLcBw+WYpDduHvM+4AHcHkRkXGBVuMCCX//lElpF1oTsTKjk/LRV7iFoDUQPoQNHj2xakSeztpFxGRMdyMHSAJ08t9D9uky0ktHjsn+8mvUMbgqC9rqNd2/8KcWtRPjr1uYYobalA51p7Z7gc+Kq1+MJ4LYkfNZLdt9KXNMGQuNorq4R2f7XM9fAZo5R55so1RJTScPmwCED4TTfFgyP0GJg5fcp1E/Sto2VRGnwQgXPgKc5B6z4RsTdi5excYu6QsNQ+mVek2cMrbdSlgnRfrhm9+XX8GFZOfHPX9rvwy08PKG+W9Aotoq5FKbPGemAP7a0JgnbUoftPYmpA9BdDfC0kQaIfHST535KYo8AfLJw/7yUpS5kOOiReAxBvneTXXgO6nRbx7kNP7dScQhSLvsxBYwDo0hKhrltQJ/2kkRoo6mEIVs8YIszZZz/paZLNM8NEG8rC/NlKcuehgMkf0tTjuuTDuvBsHsFrbX4Rs18u4vPS+H7lurpi/FwXLx6nN/CTNAm49IMFAQCeWL8Zba+eSZDds8tBb4FmSTZ8eXTS4mswt5oGaChSSa4DTeU/uQ3qg0D8d6g8fQOKSTMRwerTWFD+cO78QWfhOUv3QiYCaSMi0GYSlzg0zB+jzGtQZAOe2pdKO1fFyIerFDErjgDwbEaPD+61rJ79OdW2iE4lch00H4rlfIPcwIo/rzhYKA53d1BHD/NwVYkkdF8kX43Y6Pdq/xdJHxNaPsVv+FJksOtWepm9Z2CiCLF617/AFEUgaCSfnYbeYD2cZQQaTE8ef9QlsKaqLg8BkvtznyqogCra9K7IJRwEJInucQVmL0NzDdml8do2IVmd5n44mKy3ch0NXKOzUhJHlSO00+rml+8P+Tu7er/EnvsOakWTL6J+f1e+iTM9H88buNJ66bDJ0Wz06poW66e31pK62tnI9hm7Mx5+ZzyODXgYZ+s/3hy29LWv8y5XkaCPKakE+jzmWpnafjCxS1ZbtSohKUX87uDtXII3ivx98pUzYuF0qKLpo4dOyERBE8iVF5KUo6e8V2rrQh5WZ+bWf0eDQf0t97wUpv2+NbL3FqdDAnbim2NVmUXkJQV87+hKZ8etCs6Fd/6PIS0MnEpJgCswBClaVyQ8MMAmHGwc2s1dxGyPps0EHzDMiq3joRP14CL7Xcpkm5pilK0/gv0GHhmDJwd2Pz1nvgueaJwmKCt8GSznMUffrPpYAZCvXOCWaefIIEw3KWbYz/hPKN4JRAEBd0IGQuyMJoj6Rrbjv37xkNcT/BnFghyHJkN1kjF43LI0uFwIed3/E9vQspes0jzdNlSjZR8GBvxtaCdwVOS7fXUxPSujUYGOki+igrWQdsnXHCFWZfEuYDZuT643Q2hljxugIoFZIdTIPda+7vBlSgAw59XONIr3yOLYSBzmIRMX/oGwWOR7PTQQn3jHksR9Pt0lF7XdAiUe1gCaPjgua0+gc5b54mPxKtVrA6gyzZPZZFYq4Jmidl4UaKzAKhAFNFpSy2VWEYwbD8RX6Pe16lrXN45jGRXT5I83dvc7n7ZNCV3ZQDrj2wYgGpjVsfMoKbLiBLuRY7raayNdHBp05+ichgnJftIrE3bKnD3hKXwXbYj0cvYpdtO1NJioi79MLtEqwDioWrJCgI7Ui2dbbJmAUhag2Q2XJSF2Vwsg1C6PhlIYl/+udpR2UBcGKA/W6RDfMVrMfZjZuGN08GQKUyqp/ndBzlgmnZ3XeeI6wANLuPxLag/dnvEJ4x0k+Hl3PxLlpNVw/THkOZ5gJJZhwbOq5SJEMYAp6p27PCloQStrZeoISs+MzSjuiiOi0d2hN4yEpCGOaCtibuSfxeE3RM2kqFnU7PbeDhTZA/MtyWlDcZMwRSob1V84i2Yev61Cpu9DV2w3M4dcOO+xzFV5SMmTLAl4sz8jpxqE9QeMmc4cJ2M+idXpSK/Pg9OmsLXgbH+7w2emlcSHohQSb+pIYUbEBhtH2J3OWgJpNIT6ZJrPK9OJGfEsh9iMRmZpVC8bRPLOQQtY48eRz97iH2N0kZxjIHWtD4UBYWCBGELhPrrkIb8pxTxGQP6Q8heXwFUYWbfjuT4mCTBiAg/0KDfB0mC/yaopIQdYJ0FcjAk5o7Jc/8z0V4qVlWGch4O0Vh5g/0E261dyLPcCUHgEruoxxZh14oPzHuCWsUH4/GInpm53ExfFQoTaDZXTQyV6CMHqWKr2p9LvS8szOxuVjJFqj84LZR0J2KyrCAT8pt3MqxgCwF7ifxPmIMsGgpcF36gvXlPsQHAm9GICZiZp4HD4AGtQFOOJAvxlZMxpu8gkatYR3h1lA5ZPIAwRJtviSvnz/u6z6U1kq5KOdzb/njFlM0IFG+2M1Ew4azZRX/Osa2eVLwtjXlrlgAbQgd3MoSw9VVq8XchAGwkGZBF2oicilaxmIVaHv0wvjZSwTpFForBlsK3VJVfFWKQBHXz4Zp2xMQlTcUc8ijjYjni0BpUZjNc8P1rF4dkMKdBZPq/L4l2GODNes9G+fkYTcAAjWX4TWtmCmthBbIbzBY+pBaReDbE+fB+foTXUgG8kMllYqEJVYWEWsjBN68ENba53ESux5EMJPsuYOiEVMIP7zWm1AkAV38qSK5Y7Wh5kYJRkux5o34dUMr+8OECH/CnhmwwAm7+hcFcUSDgWniQtvyzfi7HQCnrBZ/Rf5x88woKWAKaKL8DsMtb7Q1Ws4oLWyeG74eJa8tnylmLSoIqan/8QHNdA6P9hYWiBw3dCik9FxYyESdcr3200SOWOMzODzswxoA6VBZ9rGj9XmQSOibPuWc0jOKIQoDahDZUC/z9XPwknP/WqXMkXXiyJUrq8M+NFCEcno2pFz27NYGBnJZpA/3JdPXqMtVU5kszo9OR8NHLznqGOSCoS6bih6bsIJl32NNDGxUkUUD8TDUvlJemOWDpjbfns4nRHkBAHmtkAjImQCnEPiYnANVZZFZ37j9HR9KIFBfHA4va1hW4/cQYuLMeixCyd4UG8FlVQqde6TrqZcDE2CKQjLEFVX6aSEtlQz7pAXJQZmOJeKyNRG6DafY+4CIvuibMLUTdphjPpW7Qt7nBfZIrbXLu9mx/2/AwSBgwoV8/Uc3IvfCjozlkEwmE7UOCpBYBAhpA/RzhNHDGXiugFcWANRINGIr6qV7diO+v6CxQzOGmsIObXADu7MROwS+vKN87mGB/JIgJbgeW7legZLvM9MbKeUjZ0U8f2rKgAAT6Ydw+7Snc2+N/+iOCqtYETxv70sPkJVoKoKfpqADc8jSYWkEjybjWIMdVEih6mad0ZitgZhUBcsnwwQjRZkHoWfXnB+IkI2twyjV6HoaSA+1ACs8Cr8mCV6RZbAEmkCF98ShOyUB2oOUDYWTEhnCMhvRQyxn5LaUk24090vJwSTgldNgAEegzsKs1Q8jZ4mH9A4OBg4khdEfJQ5qosGMU5CJBg4GB/o2wJdkP9OITOh3k5McbQUjjPAhh3xaCtLlLOCzgFP4dz5i8ANPM7ujk3shTQs5OTG5nSeDECbl1AR1pajsL08XwbFJtGY6XoM6HN9w8UOBttEWPzzuCVtrGTzVKsAcROsAaX71Km+kIBr5iBBSyim+g6QbwCMMxQY6wJCYvxEwntMBg7jgu43a9Lmp0/gp7bDsOJE0aiDlqF6AQTUQcLfncAd2GL1v8r3Wn1YiM8Xdp1d7O9GO9/8CqMoBgqRJMaFWALmwHp4xHXigAdwdbiBYAIJgn5evBOLAlaY+mqSmx34FQbghyYycjzDtpKbMAQVCGpD6ClR6pQoBPCUvxBAelZlYGv4HQWVbL2uzrJdoWx40InXyzOYAi5LtOvjDb2H7FBP4AlDAQ8uoOBqeAUSj3xbKRLgMqUjiXkl35Ky3dO27PpHzU/lUgPZV8AOIzdNzpf6uqWipjmWAfvpcbgQ2XDVSnWRZ6bdl/ZwJkwEgpX3M9FwpKYMupJmDYJTUAQIzzmWkoILVukFOCjCQlwAGoBBOBJxZWFmaHwGN92HLnf0Qat3DwQMODxzG6XWtAWBGq1KLnqcDzx6qAOAiFIeyhSB1Je8x5Ipqp60ycYODEpnAzN8rfqt2t0cilzkELksq7ZefjHt1gv0OFwTFEWHE3U9sJUAGpF+hgJRlg+MP3qQf7x38JMyvRUsNGOlyhq56L3s7K2BiwACg1+oAERbmEAte3EX8wBBqpOwFaUMQc5zwQDUQMB8ZkYMlAF3C5MaLXY6L68VeXtdsEuCALtROs4YURlhR3hKUAEqEBhIcVBkkApeDsKtKb8om5w0CP0FhwCaX1uPKeoam6XoKGRoAQm2gBEvFrj9r6vSQWAjIuSFKmcU3vAi7fUPtOD58WTUtCcQYh35Dru8BemsofLSUU76zmmLS2ZXK3/wv0YddQWbpKfd/wPMuEmtxUx7Yjv6+KrBRuMBg4ROn5bH1AMQXFbLrIoNweJxhBXtOTk6G0uZTURpUyXUyvyQZ1Jq74ou2Ao3/1Trk3ilmYILzQ3mSRyRPsUm7IfEStkmjeqq7zBAQRrwp6DNTCjAlaJQ9E/PENuooXKIqHxCiOB7NXwOM03vAHNXdCTyt+1DY0JyJCwxgAPAP+g+9rmAX+cxUAX701Sm5wDb9Z8OduOhP9BBFEXS3dT96U1N+jqZtbqxNhS/z0ka1AbugzPsRXy132cc+bE8GGx+NhCmym3h9yAoWT7Az80G1wOZ4nZtUmoY0LUzAgC9sRY1eBnap9COETQxggDn29gIfyurrgslg1yW7pCbhTZW52KO0eRnLjN5yOwfo4L490YNdSrNAPRwXvjA9sL4sV+ebifBMyXnn7HHKM9eeX4b6AKdRU3Q8NIHChPRtyo/AeZZT4y/4qFsad5tRnaBGOlPfsPYvB/ccor7SQmd5S8yUIfxTTVFdd8Fbdl4+argFX3zMlHY49GqlItsSLuI+gYNt8keZ1g9fa3ZCIev4CxjYZ84/cA98og8L3gC6qtSRnZCcJGE5aPAeFxOD6GV6hMHjs/dmc0e88l8k43Ka9fLfnrqTxBobX1ODlpeohFs1M2vj24hlcCRfOJcPBCE8R0K4N3uiHlf4/1t4JEUX2zHU2n0cjHu66mBK0COWjtuLPPT5pRvIRfeqmjk2UqahNaES2xUITtXoGq8iI3uyULI4pbv/GlYigWPNefD31F7tOFygDq12hoUqZyEPYNq7UO1SSLY75JQB93NpnDozXJp2kPMfWSU+Yjvy7HqZdcLfRCdRwrOwAlfP/D2jlmxdMBv8JdeA5gmcOEg6Eb5lYTmhDEe8KbYzL7DixZVFZ4RJ07iFA6uu3bw3kNB4wA71q7+HI+yBWtc71L4tTABExByiN4tujEYN3kVzyZ1wX/A5hKVu6Bk+gNjPZY4CMa220bCV/NKdXvS4IbXXm3Jx4kN2UO3A8cq8ug93sRi8JGyO3K8pRX3Gna1DRYf+iunjdSfYrhp3c7ibQYtZygai40uk6uzLHKH5MN+wt5B8ohEmyR6KuJyn4hZ5hH7DhokYglgRJLsSVgXoU2LAHApBwq3t0r944nHwPfCjfFDmMNLbUeqLCg0jdNIXCI1znkM+dFvTCdLmWfT9me2O78CHgig/PXQIrPZQ0RtapLDqF7NBPb0hHV9Nvi9Sv57Ph9h5WRWswXCXw3yasjRpLSrrd7k1S6nAr/44hpBtr2WK0ytpjESX8689cbKevYIVzncbo4tgnOM1MzgWu0lcJvdPeKshi8+Dj+BB+M3maJwI3DSS318P7c+tg2W97/r8YM8ZLVPJun6DhxJvdhQMfHFphCPwRs9ZI63TPPiuX5GfA7FIOOCZFoSkbpdCC3Mkv1PpvzUiR7eqQbn6pxheWu2espHDIgUpxSmP5/5HHashjAl5az5MqrqkVr2sGRv73N7fWa5YjSOflZ5/hu2js1WNtxAMFiOe938Ag653jBnJqfqORUkmQ6pmEJoxp3QXQtSNy0vszzaQusarwNI8e4e1etmhVEnuF39kwJ+xn7yCeCrG4Q85lEoANdEwLUizSBFi+OQr9lyt5IHMBaC8Q0C0bHkTVPzM+amIN9qV83sVtGmYaeMjxhsVBb8RoQXgFpwUGMEKBuwiA83wnEb6TXw/4tFl/PKX/SEDmR6yK1oNxYAcjtwSzaq43V2+qaklDMg4T/BkDSd9ZjhOAUeiXXaALOwSb0B/v4ssg8k3Oh1K+nC9FGe3IjD1LBt0IdSpJHNEVzV+ofvT6WlTOTPflIS4hVakO4CpfWuvf3ZytLAc6nJI3xZIXaJIJyKCUiuYjRkUsIlcm5Tp1gdcgvUIXgmV9tspnSUzqRAy2mASO25mFcs6pVzptXFFsEEWCU5thX1iKKmS8ZGUKqawwIERPdV4tkia6uiN5Tc8g/2Ke7O+j4aPLJo8ddr9tJ9eBrX7/0aNYetQddj7pHV+LpT6PeA68UMjox4JBrshJM7rFfVnc0Jx5KPhcI+g+h9J79a6nsFxG9rymmawxCMZSM/pvNoY3ndZ641IXAh61mSX8vbt9fw2vYF2DaMv8j3JYl1Am3iiMTN2PoMWiOs4inRsLn53krQCpXtv9ai6a8ErhrXtSAASiYWl99uK4mJo3ZdnobytxyB/wg6JdDZCWLsGsAfuznxSbgpG5gVNpUCp7JXO3693by6qPhczI2EMclQ67TJ76hwE2rMDRl53MJinUeVJAjEkqPa9pu6/35SKa7/CNrvb/8A2A0AFiDfDbVf6Ky8VzSimulW5RfGyy5cG1DsUSaak9/HBKMs5usicBzDdTm4THo0X3MpGZs01dEHbMvvlkIOp2zxkMSZKABKNOyBEj8zg299KY63pE72jk5cGBz+PNkgDs+fFbvfYwOpZw67osBLd2tf4SaMGrbI3ff3D11bMoCSa0c1XvhRjWuscCqApqurOzK5n8YDy+e5Tm/vdS0N81/tWLSdvQoP2ieaiGCFCEU9fsXPOgAl9QA9FwwPbCy6PES9fHDjISH62Xn9YNqD11WFesqU/zTiPsvrzfA1Jz3YOXg4tPYP8DfsHW86GBBEDexeZugq2dGPoQSGqbuHN+0WmbC3HKXGzpOiScKGlSq75VX6F5BBecDXQj1iOA9QCKDhkIl00wdyC5d3INDZum5sy7Tnh/iyE7vIM9tJOGts+EvFjbCEVZksXwyLoWdr6opIt6Od4pU9Y/maO4PbOfw0P766IPIq6gGuAwdlvdTlbcoOUTVoMqD4gL94ZN4RLtedx/Rejj53faIb0wItMxMdtTVbk+xJ6fPPIDBl9rKVqifCnB+s/7tNKtmZ3WOxVBhzRglf5hR4JpZcRCSWd745Kz1p/Hwh4EU2rH/NEMhAFKo/K4WBzoHIwIC0Z4NbXn+eeo6yDDbY9bzHhSsmAopxT3mX8yJHCV7LvHirO8iWrYdNC02se7KXnCGZSxyo3V7FoSXFQ/mCnu2et+g5gZIA2HSDkJAJfMReduhBxy3LUrIKOKBcJ4m8OT3q/xbpMwMGP1zp/yiybVop6wig7i2YnkOu4E2HMDx9XJqoX6dOW6HGy6defnaFum+Px+hwGYuPsdu+/wDz0b7gCxDzliEu/Wo3rtiOcwZzFay7FFb+2d7uE3iRS69K8K/fcrNpwn/ZYlsPOhbvT7nx6TEpCbBSoAHqMtalasQoh7C7etU8nHmOCsn4gwXCplBQtUwUAlMthFCHdDD+S5l0eCOZn+/dt2dgfyWkxvU18bwJFamno1kmt3H8ofupWtoJHMn49Q8Y942tjiGq07r/laA4zKbamRaejoSdwIhFRhyhlWOudCx0feOczEEXlcd2jaiX7xGAP1vZGVo5lKTdln6fAe+5fESKJL8OiUVJ9WeA5IzUgg4mTyAmuMccXzwpnmRyKP6Bw2F4gl/Y8SolG6X2qegrzS/TuFt8ekiFfbmHmJqwORc0ySWa5CO9VxESmJoaknptE6pZ3QuBabo7E2VJAFCO4h1Ncj/YD/245hw+q4UOahbtu7hHU+dQbIKiVH9mi+rPLFmScf73FNQiOyKsy50voob8M8kMDeHwEwm77GH4fWEay5ODcYDJ9x4vlKSElihVy5Nge8Y3lDQQaUg0gdjDZYmvLr7p42N4/9C8JHD6X/JSiAHDgqtLHdarfWh2pBT1ZwcvV+lYMnqM01lm9Wm7V+LAXJlKIMhURulZJa2BnvvgElDV6vYrjd1eiMHrIEPIZJZR82qZAmMjg/rYmBW2VPd8FEwD/7hX8+HOwA+p6iDO3Uxbq0Tt+L8LIsHXrKIPgUiOZPFlf9rZdL6udBA3F1STeztchj278iZiNIyDc1oV6650BY3S5Pmf6jZAp/8jaDQNU1P0pBZUHuywcIstjAnxr4kWDYJ7JHJ4w0BAw/6nw1c8p8mm1zW+qsoZZ8yog1pS1PQOOvsSYdOB70AKQMRfhGYVVGgpDFmwdkan2Nez8GkULLlPk3nvVhqCLAIafSJpILmo1OYfa5lFkIcsrQDrjkXVPWvhF4YWV0LxxeohE/EpUWZNjcis+RgpsQj5tYAB3giv01afSerqSBmCH3i0p7ydRi1ozapOiDTLQReHO/XWZwGWo2RMY5lBV9NzC30C+OMLRwNC8+U3R/QqMn99flGZZ/lamQDoALcKRUDq4tGnF1qwQRmn6j2ypkaeOFuS5T7vypQLSOWEaiy8vHKf/JhUkK7g1jmkaHIFf+TNDa9U4LqZyixE95WXu/W6zfFnNNj+tMDAaXWF9acvm2rO3mqxoiDg865rthJu4Ep+d4uG41t2o9YYfL7fEXDS2IIPbhThMQoPARivgLuviJCWreD/2650n3Wb+dG2l8vflvOjIGfS1EECBU+Edq35VRe6zd3zWMQMHy8ea2S8slWDO/54ZnZ4TA1Kzh/RPqpn9prP1HjwO1s64Febzz6bWfFbEG2vwfTPwVumqEZqwoMCJpVupwYPsUAqKPiKjS7RHQPZF3igYqNUKyHitV8RwaCulEB1YjzyQvntvirS+eU/RYKR9Nmpyf5M9LuRLMNwRmdKqTr3lFySi/e9T8ZQMCMKuaUE+sUqpI9eVG9Jo9fRSmAoMROCp/dbemZaPgAGPljwJXB/ipSCt/8RyTwzbNOsE4ClNCXR0aWGFnih2pSjfNp//y9S+SsHuewjbDztCcDdJ25dwSMkBtJDTez7XwXWBOIRvbYXJwx9R73A2tC4h7isbli+C6GxFlPxRY2X5L08QW9q7JWxsEuXP2xgKcr6iS0+HvG1sQoetdxDzZ60ZFqimb5YgdnpYx0Rd0oUTsCBU6/4AatuXm/tlSoKwWZnkAI0+cN1LhLS5FVfCaEUwLxBtF1nlXHD8O5CzW3QkSxSu0MzAA1kaTq7pc172GVCV5USJ/68BFdPUnW84rVnMmqrJN8Hz2Wt9igSkzErW6ENj1KFWC+JjailkC8SrAmuLk/zUCpbrrJx/9a1yQME2qOBba8fb/iJa5hGZtBSsznbsy1eWS7/BqOXa7Zl2ubQ67MUh4klitEpA9Y8A2ikQYicERvzAi7DHRAzM0wHJdkwR34Q8mpBuSLp6ktytyp+mPZ1T735KRSlBNXwLy8wwoGKnxds68Ac+E6hNgCV+wle6QhBCPochG4HAGCK2CYc45sbN/3yBS3oAYxQbBnBcyPJDSxQfY7Rh9cRN0rxHjSKBdwMBTVQP/hzv4JdAHf0HI3GhWGBAvnDvwIOF3bxDjxGyQ4ow0DBk5xUi4zahOcrLpaXjOP57HLqyRQ7RAacSCeFbCcluZ/XBBbkKbnFJDlCadXlTu5y2v37UErn7HlwUHSNRaaWPPcEUw8poMuEu5eRUFU4p+oXLDZVgVgSOEySOtCi37FcZEbGt6qHSNuapIxmcoPIKte6HXmI/7eDPdlKMBT2Bz0PLfiqn9jmIErTwPQ6AH+T0jdmNmeEuJSABB4XdN3w1tyK3gSrbSMtPeEB0jZPh3lJpve2599sk1Hiz+4dkjNVMqeEDrDEuSESANOPvOq8zzLUlHohigWnbB3OsKhqjuXog/fXzyOCrp6RLNFsP+MERFJe0Xqcag9GG2wTQkHN0kLJv38zV8nbJW+r9b79EHsieBvdN3nRFtI2U1ubaDHtuYsn5c7d+//L7QIR5OQPvgWSsJYFMzyQyY1P6lUNUKftjceQFA/cN54x0UdAITypDKIYNgAin3phX2RTaKDvGBirRj6UB50eLfqWs3gDEAZBBiBKsQnAo3ftEBtY7svGlWVR5aUxoaxFEgR3yEYXF+vb5vAxQ3X1xzYwG+wNKZmPhJth2tJs9maYFIgBIAXD2AzWHirg2KxMj87GkFP7Yy+dvcH+IPuGjhbyldHFdW5Z+hAyaMyECSLo9Yklj7x/3m7FsNulCnauz5OBNtAMDO2gKYzOsB/N4+nQRO1pLyU5keJbXCYdudo359jkauD3lY9VV+qA7YZtzMCJvpzyBAGPn0wZAzbrTAHPZg75EQ8EfXohwCrjvLXTDV2hFAnvXWqb6MoHs85YwXRUmbAiz5D8YvOd44V+ImgOTfkIu/2ORhMBZGgF6vpv0J4UjDlVMWGqQeXjdLS8ihBN2J+7I3CfsWgUq3Fn1IOiKueAaMUET+Mxwm/aYOfT2v9KurIopOEZE+7yYifOCb02iuGG/kD1MtIrh4m/rQOVh7G2IJraD1kgauzQ03FP3SrZoi+RvKgY8D5NzwYar7q2wTs6/SUkTWzglgJ2SNCO4FkCPw5+aLtxM2zlRZTXqxMj3kF9yJWQcgkmA0w0oX0iNLdCZaJV7AhPvHH1uWGs3WEo+yV+5mmEc0iJ3en4BIyXrJHcd32DjNca/Kro6Ky0RZwBQOTG+SI7Z7ImCI2rq20Mnc9tABtOZ+mbCXj/bZhL4sIavTEkLY9LMM5FuAfvZWWsE9SHzfuAuaRIfGqAnvxE1WWiszGIjXGRhi1lSgs3ePtfaNg6M+RiUJummpY1gQV6mX1GB0uaaZJdnLijckAXi2uO7ooChg24s3Vt3lNQoAU4vsjlI26BDTKuFQADvQABTZjIEBKo2la605se2su14jYAGbC4BMmAjfdTfMcGXpQ7CYDp6DzkaNDD6cFJp8P9Itpr1ab4k0f6XkThLTYBpHUE7OWdQFOoyU+B6zTGpQydGwQj6vE4gmM9POxRQQpNr7M5yjNSLevcjMRogFioCbgWruhw+B56giZ65Oc/nkAEjMkzRm5XjbXKQDuOzv4NJm/oARhjyNrUSLggihr8FJgwQctABSQdJ5wAdQ9NDwgABE8XrFhfFNYYSL4sUixDWhbYyeIlhW+GVQzsQJgUiKIEhQlS/QORvDTDvOxNO2n0rlyCJPG2OoofCobKeHpgGIu7hbowDoVARTIewW+O/srR8MOVUxbZbpeH5Al6vhY2c+jRQH4Il3EvrMYHTrwyDgyXZ3SmlzIa9uyFsq4/zt/B62vdFJN2/+DgZfOwllWSNBJsizILhgJVtEs1LAhMSWlAvL+MJD8fIFrra/nAAs0JSJcYC0HvCuigND2W2Wlh+pDw7FRqaae28/ueEyifJisxzVXzFI4DtuEGDtkPrw4X+A9IFqMRBzOPn9nlcBJufDOrKH419fgfqOXhGKOt1qmfhHms9JcQBkaWjnBjws944B6CjcOKRg6gcRg91NzILPAqp465HukETDcQS79tQLtVpbFctk4DoEFYKSnoZkF5p+5Mj2eSg8yz52pkhhiDKBaI5aJelWv/kfcDAUBBEgA2L6IHoATmTnxnDmeki4L+yzmMK/8N4RBbNrq2A7QZRxMLrwkb2f8Me7fxnACx7nlQU07YIyZWxLIkDr1ItACAd1nSpO7yePNFC5QAFpvCH993jhXAEHp0OEXUIYj7FrslZhrSMM8x65cNkJTpuBBT+22OM5sxwtZ/hqG99zR+OBGWAhfkTi7gK0y/ejouFBHwfci7mo3uyo5JKWnB75cAkbQA2RkzvhouzuJk9taFuAQnFQgj+FNlXaMqBRexy5H1K/A92pRay6ipmJj+QXh2p29LH0jn0ju0GpB/1xeavRjRHBGIwe+BVDJnp4i7cNFDAS99O1X2CAGPiVybB91/UdeqSX/FgIdMK6DxL34FIV2YG8paJB5DHTJRVsUBPGAxIxfUa3usrJMIR2XMMpgfJkQXaB5uNxiBRTje2gUDQVBxsXF7SG5b0qr0WoUhFH55qTZl9xr9KvOsTwiCTFSy2sXX3misCzRbGadC9qugecJ9/h3Lz0scaipzIA+OQcXJW5fL0xthee1v+nteX2vgXxxHO3NowEdU8QNvcrOX5jI53D0xGPLMjwlCf06wVxZPPsaQoRf412l4dzPj8fNqaBgkxznBbT+IxE40TR35CBsWL8ABVkdvoB6Ct4yHgzg4RLt5YA8u6pfSjVM4HA+MQ26g4NyYBSnu7/yQe91jupKrfXZUhl2yOT3zdH6CHkulWpuk0FuB3WCk6CFu14NYw1JwUS4xHgxsl0TDNmHyuW7AAIRM3PmF+DP1eSOONFRJqbeeL69pOVABN+6LtJb2BLv0/+FMeymKIzNkdWHMvl8SRGhOomQTwh2lnt0lr//xlxrcY//hqmAA7+iFhWTOg2Az2qZyyYJ07HyH83M7v205CKXrMR0OcsjArReViWGLg47W07QYRAX5POQ5DeemqmYcDItT15BRQkahg5wWiq5I5plN6eLPV93AqDRpcEmH6QccEBhEQDIlQbcuKYQ8nMkIBaYuX1auynjE8w6h+LtWWy5biH5Bteu2BPH6xvYmsQaiJjLfde9TuJA8V7973hqy0dhpcI6FZBH+phzxjIXzP1scnea1DVipbdTV9gz9DxMoZuKt9+50cBK/K7pRL7B4kcZW+m1i9OYwfuQoN5/uoCFwlh5UJgA+Kxt5jo9d8OO0S1VQhXR9uVUymSDzHdyWucpcmhJE1w596t771NyyGiZkDMmFt2hDsXkaR5MCVAcvFAiip+7xPM1pNj+nW7ld7K4RvK5yAOwlWYbbuGnA71y0EMeZktSHXtF2wJda9K1XLaD9zEATmmNWbrfF+0jqQW2mhGPU0LIdIh1rYpXkc6an+BQc2p/gNhuhR0HW53JG93iNllsIvSPZomPR9S+l7NvzKe4wAufspyW1NYKkOx2vd+3IbLWfk+dD6CeIsRBg2aXlVUMl2KHGFPOEJjuFvNowURGYMZP5NZhLc264GuD5Nk1bj2Rvpul/Za8bdJUI4ao2Omi1JS1NGDct2bsPpMiVneEzq0HwcXIgYw/eim6NBnagO9LnlgldJDLIrrUeldyAXFrEf2MwPyZYro2IPOVHnituxGumSV/A6AgGePKVgvm9eGb3sw2iXSaPBiQ+RkKk/pb5xyIgPUdg2uyAWt16eq6axzRMyXadca1/B6LDoLd2IP8a5VwYVVVf8xV8oZEDIyPnNmTKas1iWF6AhHsWwoK6WyTFvBYHtusb9FdkAVMBATwYMAKUwsulQgYpInxEnPAy38x5RCoy27AhiBkVQVknc6XF6GkPVmo7edeYFRENKr3osG2jUNKwqULoGBBssBB6ghwOxKDka6i7++ETDY1nlI29dlVImtyVbWjelQiRNwdF920j2OtGKNqT+tnFUk3miRQLZgQAU7zlFWHITtgeM2BAj0OEBjbHuBOSODdL7HIIoVn1peoBRnc8WXZAVxXE6dD9E1DPekvjiFlmHXinhpFKZkTH1BZuBwmvVbNm7i4XEev7BpVKULj5kQH29n5Ac3ClAyZAxkXsdo6R79L28R4WPrfsBjNZzJn+P/ZNr8iYdKjv8R6cpPo0CUkeBrhdFBj7uhNANjiSEzV4scr7cDjEprJdwINIXLsy2iWLuvruG3j2IQuHByhsZnd0GkJGUaTdAbwVt0XJb98yTBsSk42UFCKQ2xAs/kAHXKXDE2A+Xzx/RqTQehE/pRPNoCx2dIAYTH6NvfLJA5BW7BwlfPoDIBB7vJsmi3zHSiE2bsPTWcQd6AZ1l9lx4ODpn81OpNkjXjSGjcxyFAMOy+LUwYSREhFMFb98SMhbd7AFAhGsGNaZycFyMGXfoCtHTBI/PGEwNKc7wya/EmjnQjVttu8ElNhkrHb284F1lW1EbZ+zByqRuXo1eanh4Ky0km6Tpq+t6VJ49dlSCGyBnKnYW6eKii5Um5py72wqSB0ZVnwYLvU/y1C8OnXnyKq4Wl3cj+cAP9rVye3RjNP1q7SUC6DXrEKobezPcU9LUh+B74aINDe11vYfe9Jb2L4nwI1KPYaCRe/hS9DrNFGlRBys8446ZmU96qwSnkJQjs+pOOSrw+H7Ho7mhzCchTQkNGsWrHlS6jCm0eZwnrORrE7oA2BBxNjttsEwluInzRRqTUmOj6g4u7x0i+BdQCPk1POcmNshg6GFIG+awtH/iR0MdVImzTXsqN6ZActlKsHUELay+8qCh50NkjvXRFH6azgFxU4tmu1nth5QUEpCDn8vo+EsoqCj6cG87z2LGMd2rbjBJOsU0DAJYMgTGEbUe2MFPfO1+TrSbQZp7qqIYads0/kN2CpvtKK/tLsSmvKSKotc01cbj+HwzsGoFvMGcOw2TUEFyu27JfuIQVlfqSSDLkHYCFfIAATj/FyOxeHgXKvL/KwqbKD6VZzUn93bMos0sHd+uWJlYUPSF8r7fMiuy9PM6T9UqVpaENrFB/082wqNgy2aBAaA71PNFHVmVKj7zNaHHY2thqxkS+9b522/05fdfHTvpViy+FiGd23r7ZcuW6+mak/ni9niJumjY1r6KRC1wd3HKJ5Bxq2mYno7D/pW/3rA5at1CL92TtbkzjbMnbO2y7o8UXtnfi7NWM2ZJ0VanhgwBZA+LJowfBCG3nVz/g4PKic1EzmZ7fpIDixCQLWhm2MfYfDBimiRdZPeaHjSP9qEFhCwXv+m39Yu6hG434u+OEDl7CFfUGneGfvaiWfaEO1e3NsgSvUXDpmsJXFOIAZzORtaCa9rgmuvACZ7JE2oNmnjUO/nUT1Pcqh/AXn81rYeZdcXUonaGWOU28t8YaN/Z2iqnO/gkBipvkt/hhoQQ6PWDIpfN7HsmSyeWh3GfwwwX0Xp/2H5mtLXBHF8YAOkkRGXzRL3eM7BfB8JNIGWtUGiROx0Q9SNI8bBlRNG8uuEZoyHnw2mF6Wp91LS1c0Him2m4pIduAZmDxx6+VCEtNaymsZYZ4xmxkkkKjMBqFh+rMZqlXToNIYVZsHCWhxofF4VZDzFfZtEJ0O3kBUVq5XYHzRpAiOg3C25TuYZ2UjPh5Rnhi3V38PT/NtoLfVL8TdYoSMdeyXvP6gg0jDuoKXl9YAQAE74baKFiYvtLNkU43qk1xJ+u8egM28w/wxox3YwtfVn1dps2iEq0n7u2OQplQiq+i/ycJXCG4jXjMisd1iIq1jrfNlYkfzS/fBhG/55V+FxDd/lJJW4iVUD96SNHE5Hg3VsyuIeXSq9N3Yq+2DLm062MZ1cVb+Jg3HaAZlNb+RtpgYhOecWlCP6hnvw+nWs47zaAlaOiJYbTYrZFFL5i5lFWRi8zhlZpFqGoiaqI8V5bRFbTPVBDcLwmCkIcG0zZFo0cu9ehzPDsrT+CapcT50g6QUgO9cs+tFnCS4d6+Eq8iwuYZNAEvIKzZUTUrpWvjkMKOxWG4F5gWP6mlgJEK1pEHOVkUMTTgieAEsgU6LBQek9wTqJtOuPc893/R5PcDpbYAB6MXrRnJXMEeA49h9oqyZ+sYxoywLMhU05vywBYtQGn1LqysufskRoy8QmpfDbhvTj50mRhmU/8MWWGt5HncG7d7NmwYUvO/ov8WmjzYQsosHy8+1EYgX9Z1fOHHfkisni7fgddm/rbMtq86n7KRv1Yfo+55pfkImGtbBFJIGCTyihkpMwon8paByzKAbayjIXAf8kP5adP1Cttez1cR03GxNG/Dlm1tdGBKr7aPw3jwYtgzZIBAT8MfY0O+j0mlUNUC8j6lOrlrnCAlgADDLF/tTPas+3WqyhbYb12DGPwK3m5FwExp6d1rjjKHdPdcaLs8BHGiGTxB8uk9k8hueWgZ7hJeAvwg/SSKmEWPBJq+rAcBGvVwAJH6unFdgVEkNwrv/zn5b8tO+lG2XSlWefk1+USKnwVBUbHaBxJtSXHfA0pOsLgl5k4D1rHNsRfzS0ano8ksPSwtwsf9AmYSYK7OMiCJfJ6BGR1XeJ/fSy+/Xf5ygDnR/8bjMyhaJyXiD1QQk23ZcC2SGN/3hobcsKoQU2NApQ4mMrqrEkXbuK59Vzr+WsbgpS+UhK6qBOxQS0Y73chJXVrzdQVpRmVwNblfSeQ09OaGw8FBf68XqrOlSza5h9xcqjs+6GobZPKeW7R3uZB9DZCi8SvwV0fr/qqO6dUKJC+pF44nMHfNYOUOtRFJRqv2JrJz2y747nNAdwzMhtJZRZRmnesttdtF1OgrZtGCJTWe7yQ7uz6QC/FU0fhVWsN1q0PaHYqhUwE+B0uQTJGIRlX6+T6d+a5RtgL/v5r6aRDYs2pAxCv81C0Oqcs/OqKKsAV2BZ5P+3IDRrDyX2xNG3adChiIujhGTPI1jv5q5s1V1SvGXFq8RSy/8HlRd0KreQ+B6WwjVjPBSYuyENle8qhTrhiffU5dVR1l3DswS94sFXRjMNGzObYKTqJZpDKp9Sr6QxpxT6nrNWYVGLtkfToAhRco+xq59nD3vepMY6uN44NQz405XFnd9bqRvwIPo3Ojxux48mnhDpAmtBsgPgntJAtbqCXxJe97lze3oiaFYHCyb1ptbOYgZXzbv3nL17x+HKnxX8Z3JghHcikDMWtxkkSWni8H6Dc/T01Kirbun6oHn4D8Et9QCWstHEoaDFjzs7wInw2l5qQeTHSVczloE6I6sBL1mj3LQDPI96XBPPGLwgqiajELPUNL9h5/yEhFm+FLI+6DCuctQrUz1gjfiVpxkCCUhf21fHht6RjFS2v3t6oFlNO7ZkpbbkcGRcoGa3pbzF07RHFMgca21ad+dVrb+jZQs6wv0C+G+QyNLTuE5nDGFnNJFoxjY8ITlhqj1PhfocUO0Zhy4jlE2EopxCOhlJMY/ZfszJgdypBPEtVk2x8ogWB4yxYVbdstfa/Kq5S1TPoq9aHm/XfPPmaY7m/km9wuUQ8m7R1P0pGLF/qzcTLC8nc49YFkzLlgY9p0V0nwMtlLfLbwmxajTVwjmHYxPHN8uAbBagZFrop4adYlGMikiIiC6hdoLGEHRqP8DjHxaWvh4k8nQeob2UXNJF7GvYao8X6POfT9Ysb+8eFh8YXNrMT4Aj6ovNT5QObLqu1nXI1jeYJjZybtkoTr7jCM/twIUox2Xyh0g/2pPUBCDF3MQ5GBRbRdku4tia5Y62TtVaQPZ6AEckfddsVZOF8dTKPEmc6a+YwrlWToQAbtIz6FuLFGybuxoTNIKP89XJExh3mQ7tKn3MC/dDjgbKQG/wOkqySjT984TajvW+PtDEjnQ10pp5ku8hP1FJHnF15XeGSVzsOiUM3WKOjib/UVVxwJQJuruKgOC0dLFOlLcvK18r9TnGJ9v0zdoctNULAW4pTy7IhvIjHdkT9QSjwsGTK/21WKX9XBNjd56kVoZ87qpBPvBK9VxiEY1bLg062XUYsWJYPOoyE5gS3hncAAmq5u3dolrAX8IlaEfPrKKlB0Q3Jql0zkq0QOTvZEj4UsFw7X2V7FIQrjov8/XWs3D5qWYTH+5nwtjYjW0xPX9Ip38qDaBNd4QweAXUropRM/4hpKHwmMLyYYjIw+LEMwg2OcIFiH99r3lFLzKx0cv6wplmZZR2FFrClDjbi8Ape6DFCpmpNIrySbTHS7ErO41PJ+p035Y2j6etbqyCyu/Q3rfxtRoMhk+/R9zqSPWobfWIpQ2/RGaSTPMrTu7mEtKIqFtUqqM6adppxyO8UkLYqbtw2oRTAEEvwcb0fjhQssCEb1fienU+iBCIe5nhIkRk4hEPal28fA8wmsyzCvFzDBwqA1W0m0wBpnNUxGDTJqjXjQA8+1Dc7Nlb3+tcaGjloxGD1y4BqIcq9nPQ/H8i42HGKQJBiuAvOxy+rWdg7t6e3QxPLKwxr+9jZdZwfKO5bbmnRLi4mqi0UKSD9eDtgH6mZCeyJAmxDt7ULhQGlh7v7R9AEhPnnnht8wqgpCrXDUSNukBRBIj4tsJdg+6h8BlzKFx51KtQK2kP8zAgveWKxFWzabEE8wpEohIsLAO4/5gBu6KRSHl1Nn+0X6pkWzvFbS4yCk1EXZXRIfoX5t2ecNFFmqkRdVRxJ9jFWGlFA+76PCAiAIZWIYoUytbzOyYAhC94d2dlGK4cZRlJrADeqau49H013S5lw8TQmrW7U9GJThPlC8x0Ecste6IgDFGXgL1CphjBFcrDAhxiOJN9V6KY9lQ3gDsXe0Jrs7JXpANV6a0p2J2jDo9Ci0UiFunEGFDe9bgTJC4IoPyRJr13SwOQMmOoeiIfBs21E2bNfXRbwEl1Yy5wAqhedzsVjX2+acZVCc18xlFS2e4moBRaWIP1WQ1YLwJVmLRqqMvfnEi9VzJ9trLiSVl8ZF2QUPok9CicNOnfrKcOoDUUSURwW/0qk3So5BwKd4XhEMOcCZhuZtx2812BNSn/hmQmqF7HDAbY3HSCgutgGopjSvNDDl4wXjZGVXbZBObx5yrwjdG0fzAAAK1eG+vXZQTaF3UsQ0dtY7ZIAXx5YCCPT34da+jl0yQB4ENmEKtg87mEAZGtyKTTDAQ9gH2qerimgkO1s75yv0hCGmD8n1+X4v7Bg6jxJ3s+7d+JtdHQxMUa340EUibrsER2DcCy0AEfM4XSa65y3qJ28IyMtFJ9SueTnkkkqhiGOfXSc3vcaJ2V4+wNFkEGGvmuUe+1S1FgRvHJNifLAlkld8wg9BSGlIIAs67Xt1wOwB0W5wzEo4HwD+KdL5ry0mNQMAhR0uCmWnJYFZ2nujQxBTs7MCfm7DVDimc2z928p34bMbkoZaQhJzDXlAABHMMQOivtw2X9wAZLNjcGSuJAEtn272IsgyMhtlhb+JmL6tFmJft18WsjN54O45d08rTECp8zveERpuQLMstKhIDnNwcABTfaUPCEs9IswVjTWun6pAF2HICHmjGgg6gOA8x6xhsrKMKRixksBAafkYJUQ5fJGPZEV3ogRy8LkoXR9P9/QJBnswirEqyWSaxnzTYB+5pQR3FSh6d7iibA1yA9kooFndU5jACqOvgYwDrUBxJlYIAFvl0edh8BigoBUQMbHbEPR8kL326ncSVNcKck8j11xVPiD/tUIgFfDnK8dVm9SllUFOEIUsCUFr4pusjdLQWbiyqWVZVTC1Y3M2q6vWJtcJv+5IzEj9KAD6CAMdC6lIpZhuYeom/6ARjwiCPmRgwWMdh03O5aJ+rY74xG/0J05z0jFgNJfmJ/u94rON34acEdLwIpg6mIvk6iVKJti0srGAicTECd7kk3HhtPiMAANDEJyH+MRCXRLExjd/+Joh8rwJVmASfCdZwAIK991zz0l+6OHoZlrV+PuaczmcMQDDZSxImgQo9s2CGf6w9ZCdChlPS92yW2KqfjIyH2IzKVSnk4BodqSnRwXiPZ0MXDyDQCfMQzOBT54X9aTtXci/iAY4EJJvMvM4/65wvhgA+AC7+rxNElmclumZg7eIGXIXgIDv6vGyT0HauPw3v+sYg6Y9sh7zWtGuZK/NpjsLLh/sXj3H4PJQfsF7ueR56K33KfrYjCWekxIUofH/tW9UJ1n5sjgY4WfiBUqGGfD1rEMKF4ib99SGVda/1vzGdjYFRlpxXM/TR3U3y1il/9KKf6eLVj7J0Cgnf7wf/qypLeIu9/6F9qTi5tZC4K+LGi4VTtJvr22YKf4Vr6GoFSBL2DMHMBhyabkG+AvEUIIAqBGkVBdYswxv3j8gTiMdNADTZhKxJYwa10X90c7V/0BfHaIDRKI7Di8kygncY4LXsLwMuBB8mSPGpQcAMI8kxwJoiCay4QlwQGH398TzHmy2Zb5Apch+VThgJT1TOULqgE6BlHnLbkkBu9P1Jrbwan53mQoeuzljiGF2qz6YqKu4e+Q5OQ20e54MIcDODtKAAl+aJS04TeKkwUlMI7HxgAAp4TrAF9Z4Avu5+OfSezmTWnB7K1/ionUYf0iRzMVrXfIhc4A3/2b0k6EAvirbu2OzjQdATPBTNKwlSRI1FdDVVIFmEAIe/11HBCKLa95PZsxXE9iAEvBh5JDVoxxRjcl56YpZg5rwD3ouqWmREVBR3q2da9bSlC7bImnIGxl+9aF4pbTxkIFJgnO+ygVE96Ciahzeu++ohPPjRFmAN54eVM5VyDOFpmJIL/3bB4t6BSrLk4v3Y0JWQtPuAKoErDyJ6tR4UgEtc7j2xUxxwNnW7CEuRWgwWnNnjFdvhjmkkwGX/pkDErkiZLojsgHZkfQOw430iGXYr5Aayy+45MxC9zave/RzU2eMZcX3d6w2P29owFCe00/Xr2+QFT9rZPcGl0kFbMSYZTeEgd9VBGLO7uu1d37wAdx7Jh+rJ2iD6La7Z9fpJDA+XClyhz4f/rvhye1rtU08LmlIOZwfnd4HT9QN+CmRu4rM7TH7MADo7EFD/E7b9sHx26WI5Y5/dBJulrDv7CeP1p79AV1UpwSwtePch/n+9LsINg4M5r8fVJRAc1hzItfjkOaNQEe+Adv9o2HB9/aaUncXu4JnSf2GYWC2vpGFIYPJ613Hmk/YT+zoQK+wqvdm2UAtwItH8VdVlKQrJgph06OxChbqdjPXCYrdXcRQQ0cS+0x2ctCegNdiTycfrZdsrJ8Z1HwW7QE8RqNTCOj6FXp7Z0P1KJRsMI8Y92p+rNIFNg+Up6cblEhxtMjssorXARxW6LBkSh47qNCEj1+rwKvP5UobNa7TuTHKCInHJGgbru5PcKbpcg0WC/uVScI5SdIkYnuwRAiHAyKUnq2D7mLoP2+2hjM2tw08j10OMS0gd6DKbdy2Lq3pq+UYEqee3po4VWEmjO47HPTRW+bFs0oNQLMmIzSeBCbRrwmvz98D8knIKZYAVseF9tyRO2HWskrnRW9c+I0OwE1TiILD2jxXx8Ky4PyIPEjstJSBzKiyq0xZg9E/3lQ4KVUBN43kg+tVErnuBK06K0PEXSDBOAMItx51wI3YwGV5okHLxzga4ag3EZONf6mIJhC6vDk93kxEauRRTYeKpdMkX65aWbCOqTmP20vb6ySrsGUfy6mVzEOe4f7oLvGu13PbWh/fZ3q7qY0sG5wb8+x/pmlUMjFoYlqpP2VrhHBxNdLIGNOEczZe2da1eItqMDkkza67sF26jkzoPUcICDD1ElbpPP6G4aHbXRZdv6WQo2VwY6Divc9wnQJ344vTGK8Q9hXaqnh43npFEsJLrKjUYzcan9YLp7inC9kfj6h+ZeBocsez7Cdx+gWyG2HmzYrQziyde/AdyJk02dYa/iD60MFsUxeYCoPHMX6VXaSKna2mrl+Ulx9kidyGKn6m8ZzO8p/+Tx8XgLH7AJh3GmzJiIVbEK3LWTLRgsEDuowZwgZME3DEFYUIjAE8USpbkg5anhpBbsi8vAs1lqppmWDLmmYTd0ugWcbBRz53uJtAABf5wOZziywkgXzuSK4IT8IcQbCH+9XeOtxrnl4YTu9qMlbSgdJKtXhfGodyRqim4+kufQ6qrAq3ITHYZSpUhO3nXMCIIkpGKeqh+hNCVBGhA3DOmZ+hn8BQ+DvYDQyccq05OndHz09gTawQoC7OxsBreOcyE8QvHQupinS1KQDWfHDGgG420yVxs+1/ybnQYtPFy1BzBDjMLxHxb74N6NYzH5N6G5Q0MhTfI+9JxQpnjFO4eVkGLSCFtxjDddozSzPZXKdOoUze3+Bw77QBjl7S+gXiFC7vBw/Bm324mBe9sZucY9IoFqheIbPxn3t/xCP4hOSvpCOWDkgvKaTIEzBqYQ84LpbcPKiXadeurzFcKTCqsIrptSG9SUuwvAVXtCtAP9BsAqKKURbdlSxxYAy0xdPuq9Yl1i5cpFycj2JKNJJV5Pqz65gtFz+QFxuYSo9TivTgCZz76Lzz9EOtVpFF5ykjgAk/1sYQXHke9NYrrue9FgNcpAI58V/N9U4Yw6OO8c8WAEg5pz5etrwGbe2/ypxdwrXp0bJyNBzzz5+WGtda4n1V2tI1rk4Fnm+FIyOVazJOognR1vvc0Uz49Vy5WYw3tiVzpRshO3+V88pyuho8Rw/gZ4liJxrEqaKjQ3rUEEsAB+gqmenUheG3QFMz6EVTHa/a6qZGtjimI19WzXLKuXBOOaqxwJDLPI9osNOPHCOl89V72LF89wKF597owbeCBFunk6e05gDNGF3hzRUK5RMI/D+/xIr+KOQjYzxvmZ4w4VzVz5naFh+ITo6XoXJOCPkvkOe4BhEBhPBLxmFW6h9bSM5GTyEbZvrHVuDVLqWSKeoDDxJfMAylyS4YjILz/o4cMfBU6daKWscce4WRxQlOKqpMh5WUq/IakZ+saHFJvyef2ONdby2kxqK5Zw1vvap1ydJjPiYJTnVxt38hA71TggALgkA+9W5KtJtlP4Er9eNR97VjDrPK5gx3Aov8SwWagjrMsaTfBMEfYtjnraVjI0ldPjdOQCN+9LRxKb9cuSTmnkB+SYvkOoaxh8hiW1wltfgFVpDVIAvhz9pNp1EtI06wh2KLr6HupH634lSBmkCXLKSW5A4l0PbiAR+sqx1b0nERsQ4IV6CQlbfByax4QCft1oxSCFt4xtGViHz97SEJga+0XiZm53wySqFT00gG3sb3CzfiEn/TdtBcfgssTLgByQ4Axe8FFCNemtu25hAItlMvLJT537zNUoSQHFplInn+O6liChEDbppDmeFk3Z+07fDnUdc5QYXm9wxG50ZDRJ1yK+CQIVMdExn9QM60B1OzCuAyZjKp3OeGkoy0wGv7efD+vFkwHWcnAa0T0nbAPAu9pb5T+29n+ussJwe9l/lr3GWmxpvZN40NNskSxLP6mp/vJC57tAW0GXHmpBk64RBiRDVg5urXBK8YnsWAXCXUJ4LWv/BzZy6+lr4YpZR857qoHVnF/itjW0IFOWynx0mzljVCYlGAhZGH7vCCQK9efmhpSPTnxdUCTfDellEd3sp8U7arlPnqKlGZ91kvuHjWpEnpCoa23I2qOyQAP4Wro5VR9y1IoCrysdDRoDWTus53IYsNjxqb2DIVLyIpnSZuhLZ5OoQ7v5yPcOiVnrIkiZnv7id8TKwwro70coOZJakVah6HhtiZ+6TuPMGTtZze+wyUP+35J1R2s2n91eXpYw9rQb/aS/zxfgL0ZOt545MEYLodRjjgXLQymLQtatG311uFxsFR0wKxtrQy5qEjfmyIt+lRCypbb3h7Afy9UOGbAeS53xDX8ub4s5qi+CbsgNZ6Km6qLoRiNNyb4UFcN0+i1M4mC5iJj/+vFdR/EgavNIrSkcFvoJse17PmjhfbcgWH3jfPLIQAdUOnfTVaQkWzogh/8l+YZ+5L2oAYSbs81PipMtc9N3tx5jeoUwvSmAt/NRNzH9fhJ6qFAB3mkpnVY+ZGf2Mmk3RFW3QTRYxtMOpNTO+D8um1inK2SjLzBfk7LZrj1bzWcYW71pM1gNjyr4tQd0jqcoQomN5wjSSS+iBFqmxSKwpz2h7mkEl2ipqFsOcGcUfsObC3WPvbENql03LwOZJuFNMk1QNsAW8N3p1Os5WFn2SAmPKQcGVd/KwUKb+Dx3hs+P2v4Zt6JdYoO6/PYmPLNtqD/a2dAQtR33kI6c9P7yvZDdYH6TAFyudg43z40588aDnH6bcOda9S4FK0fAIbYMKP6xaPmeDIz01F10ywctP0ZSXkC1pgjWDBCpZYKA/+IwZ5Te5Bdd8R8QpD4yXcPEp2NsDzKjvgs47CyC9/ZK6QewoAl1/RTbFqp4SVNhydZj/xALXjuTyF+t1o1aw26e/XX/B/MONhaymvKTezGVle5sPPv3J+rWQdnbcKHOuKSp85xNaSB7iAU81hC97IJ+W4G0ShLag4oOw82yLKjkTfg7qDLETznlL9u2kR7cwdvG4H2lfF9NbcEp3x1aepK/h3tSPBOfEVIHd5oOywe0+yTSacn4PkO/dugGCDPjHdcPCMP4Y0SKyhJDTtcR9j4/6PD/Y4CwzYFEudUsjj4Vo6GINHzQB4HlUM68TPjoKkZg3Of8kBVAKLDl9YbCeygAlpBkbjAFs6jMLFeVbF9kf+jyjVl8prN7YhSRJ3TEwhn7k1BC/DVqTeZVNHTFh67kY7dwLWhiOIRg6Jfxvt6Yx7OAkf7N+R7t8m/6nTMZuVlJWXOorZYZIhUT2FOOLoEySKdWjt7nzFAFXzHQ+zeUam3Zrw4cY03+Az7GuAkh7BpoS0HIPWpdJr8ApSHhNIMJA7bqY5TLYWnVqk0cbEj+seltgFWKpsBnT9Z/BOUKhT889Jg/5jwUlMtzONQ1zXDFhYrq8r+b+KPJV6LlQE4oWC5HuNncsGjlHvjaoTA7s7gcWxfCQPnI66SQN1UtpstLUAfG/R9ixnC3tf/6Kj1trxt20FKNEtWYEteNsQb25ANb1o41UHfyjDnU7NA9sDJUJL0OXtRYEg+RovHT9NpMqTCC/wagXuadgCBaoT3bPD529KJqnlPP6tZ4nzH7gVOZ70PB34pnmpiS+IZsE9rL0cSjCjg6pHniCD4Nj7Ehu25Zk/WNDh/8yBfko2Q7CF7cw975pmN6RFfwAB7oW8eeVHblgqdXnYtRTF6Uupf2iVwVVfsEP6cFpguzRNWv3yvu5ScUR0pqaqkQUsYeHb/+NpDXYueJpI40+QZWpzWKtuukOClTSDUnhemV4NQ6vpROWrGKQ+p4/sllm/YYnR0CPCce46pxEqbqQzeS+hkPManWQ+KUJ2/6eOFGnbX3Y1aIv2iDmbKJGX7n4/lt3GaR6e0uM8GrZRg9VkZdGiMzQCGN78sgzGiwgRtGQ0NYBLU3hlRmuqBxiY/I+lN8iosoRjMm1phEv95OsR/OrCD7TF5l6M0l/VSZ8/HiS9ruNL5beBxc5OEo9zkyrfwO5OkAwnQce+sdXKFb6Ek2E90Lam+wheexuoWH4YjOiwxPEqZ6zmThSxdY9WdRGz2JEbId2CgmZO26a9lmRmdvTo+exwqBtwUETZ7leOeBfYW5Sr7cHG2k6/u2ZE06An8Q6enlms3E2XC4mvlpvuNTEELvBLv9zy6t+x1or/MGwVUFXpMMtZh/K00tdFqodNByYUGfrhMwI6Od3+7MShjpTO3Ehd1s6oUiS1CNxX9KSZXjwKe4M+njtxUoBeVcxjm4+dMcRiyo0WrdVWew4mcAG3gSC44ZwOlrKiczkQrOJNqj8L6xEIjywXtioibzkx2GjoL/pY8QjLxhVfSmku6eG5bs9YJ0A7ZhyWTKlgDpKBhYrprl5VH+QiJNlg/uY39fuThrmjVmAAhfk4EYIbdbrS9b5ojHEoEmaN6xeCKfkNcM759UCezt9WecYlg6U4PwIAczI/zaeZQrK+A/Ewjx9WH7MqXJolzoB/2PX/JQu0iGjxwJrYotp4JmHyabVxawnYfek0B0SKjQO5FhPy4kP4Xx53gq+ABtyuNoxu9bhhWb2TLhttsHSVP5MEir1DNjxjYnlJkhBekWFP4o9I4y1BiSmtlmTLetgqrVr8l08+ETPt2kr33SSAM0HuN8WIznhP51sq1ZKJaxXgPlL7VDrLCk8DH9BMqclzhSt53h8eXFhO9i8qtq/C7K9Yrb+vSjyrZ09XxGMsSMSgD3rqe960kidJJ7Xee731O/DNGeV/VjkxbPSvMw+WGNYEtuq92tDgf1A3R9+jXfBeqXRZ3hYvvmy0e2TG8G8aA5YrQmnwY+iq4qYNDn9Upsg8iu3yaBXMayjBbSX13LJ4Uf5Mlciv1gzbyp+EGTuOOxOQ4q7wnfaJ1xzyEaU+uqNiGmW0alTKmmrwKb0242ckbPzSylkxoCvmkQldNw4zkCyAfoTV5RQmETJy05KxAq5Yx74yPLzlqYpP8Msb+biO5eWhKfw+PPiRF/9P0r/9GOOA0DSZrUyQq6KfiCawHF38et/31jw6QYuwu1Bs+H/3S5ruXSlhPYBvz47UvimHQktDPgQ7zmh2+MvK3agMSItwoTxNZt4ZXQpQoZqhYCgQd1kdWH2of2UeT4ZLX52Dw3Tk8M4FR7LPXKmungruFPq0lykQtmSqgAx+MbBfQnapxfrmQUmXJO4ASEyXTGg4JVvi7g91vDMR/7GpUDu1HQ03koZKz28kF3jMv+pPCsyQhEJLGafEndJwPpasdmO2LMKOhB+nGo++Vg/K9x811Dt0o7svb2ng3OXxDEo9Bgyrj+CNBob6Y3iMqhfRqMYGtsLMBTPXcar73/cBfFOljmnxklXUJc7ph0cdIbYv0dG1ho+D2Fjhp6JR2XqbB4sEQkLNeDZJVT6HHCpETnwiL+X2BXdnRS4uFTttQRfZPPa/gKE6GvRE6Qg2SaEDsEG9rsIsQTVm0IkEUmhQRej7EvL6LVZLKVD/82f3Bs0rsDjkvhNItIAaU7Kv5vPZB4S2AEyliVIibF0G1059tsVvWmzCNfe5YfQanLmbIElH5eUqJckpjWoDPwoSc264532KWXF2vZybZBN1eQzvVHVdhW0RcCyW9KiZqIFR3s5uReCgVB610a/0tTRSl+mHZfV3XYXdB7ZLhDHtvggN9vu4VlkhcBU6dxGnCf/ItzWVMs9KFLQt1SK4DhA5b3uctEz6mVL8jllm7e+/5wzGo5opTaKlnVLJpfZtucUHAa8IRDqkjOTShLcgKWzGe5m5GASaignVuNpM/aYsEOCqHziSOVYgGbvuhTRTsvIDnNqnvAxRfUnY9N3Xp+xDmAl3VtBAnBmpgHL0KoFNBrK+TXi3gk0qJnarPAI3wxmiFVqugGuUcIIoIvAzfvahIBe5bKmrl6W+Na8bjAmM1C3rJ9NFqDJ2b2hBPQkfI6c61LHVXTC3Hj4QXJxUkA1OKk142nPyEO0vWknxPcFeF8rrUdx0mGeItNmfPWxtuIE57a25Gd0M/iC9U1VYwoUvjc+pCiCt4vQeR5tfU+Pv08B6z88Ls2HfmlmxoiMv+FEEM7GtttXwHMKBzZgkMDPsuLlKmy2DFTL73g/oHtSvezEQeUxGm3RGl6bzt/ktTBFpep1PIQhyTnGMlBBRnofRNfM9BTAntiWx9BaV/hScPuPXYtjW89679axwuCtIirVmLdd4Lym4hrsQhNHyZrThFr0yjHjTOUS/31Loo9aV0jjgadOZJ976a5OpDZ0JzBDURV9xG8cWbP4HvCVegB/kCGIDekvnaMjJPhhVHgJpEE4uk8oBH1b/0bXw3Se9H3gnugf8dvhdOPbzyT+SC3OA7Le9ISOi2ZrVRFh+5t7I2L4TWHFnNd/BibGIfqCQPqvIKqb2zx58sw56UxwuC04YCUgIO/0uIAb0J2l+DQLN3eWvFR1BkY+ms5VWEpuBQWXmlnkVkDBVrIBoEEE40PskFmdF8ICCwBtDITAMQgWQwEp9giBxplc5kFGC2ISKiv5TUniKpy2O9+W2AtmxeMRaW3u3A+CGVMngQvVUK7MFdsUHxAEYr7KeOFofM0C7GsdH4yQZF0mxjNaNpzu0Ff4Cj/RaCr8cbg8DkNoR8R8Wbcy4YR9DaDr77DOgUTjYD0pNxRVNI+WSSPnTFVR7j6TropZ83ZcA7txj/PED8ctYNzzgR1EWMBpjD4igIF/N5oUVvt+PN/nYIEoViqINeaFUjlU4FqF/IuFwEauSUM7EzMgRW4B9VSWvlEBxvfVUJj/+ce8Tcuc0eJ3OFQY1oucii/kmz1VId4yyj9JOkORlUzE8NzJtU8XFOclhXieQFhrpk/4tR5YbhbW1BPTOnZjGGkn55Y12Ujns69ibB8qKMg31ZcvnQzUSF4DUNolGUCrWUXgrVFkiAO+gtwJ1WWCICmCCg6mJpWhBsAsTQ1Z2TLeOxJzVkWgXKW9zSgJyKGV+aaKGAUfaeC2pCryPHlVCUewsE3IE6ksdmJOHyIan5p+UehelZlFTyMri6uadfZ4rUUZsItUs8j+nD+QzWVw7tJi79+s2OlZa1Hp6IplUZ/hlXMT8EbBDcNQg4ZMk6q6QIPQeMhKe+XB7XmNEz6ZEpc3fRTjy/pvIXjbcTOeDw3trCKswikwdDToBCN4WMWrpNhCO96QR2zLjWupb1/Il26nCIBJw9q+Ir0G46YygeMvLHVk0uWx4uYZcec5oWccIN9MCGo1/RUvoK07TLq8A3CqB+8Jmt61F1ZwWFSZPRlpAyJEY9xWXE7QDw8bz42R9uDYbkoZttFvozV4NXnpxWHsgXZIGFmfkF6TiTDq4mLmqLns5AXA9CFtn74hjiRpEtoMXATqwQ0/PFB8xPrBfEcRUBoq67aCzWNcSS2rFksx+JMTWAR5AwQI8TUBvlpLZeRAIxSOArwCSx3MTPNEKpgb8DBMrdBAASe37Q3CX/LNMoZh9jL/AHebSOFdUscF9nP5C1lLnoGzEP3vWLF2QhLvLbCJ4nvWc0eM7AbGP3Cf+SbWXzf/mOKoNM8Qij3tc7qIxMLSXCMPKLCRKwg0yYzhvAHzBy4jBBAxkqDgab1+Mw5rFdYSOyuYCVMUr0SQaFt4d5/Bim+3bfT63IHAkIRtKLQxhcpnQpYtVaBFlPIeDEapmius0xlFWQB/FecC0I/Bxm5q10xvG4+qdDEp6ea5VfY20rsyVrr/+NVkYdpOhcrryOeZYHZSx+EuwGMGaXe1HF3UlBVFDv5KgMyIH2z+7rtBM1PG94WvoJ6lYtqmDAe8JQ3d9pjvEqEMGEuGFwx1J5q1Hu6FJW18tz/3bASf8qAqemIIG6YMx6b2GoMgKkti7o3EUgATYQhmPP3Ln8fOkhG9GeYNa7GMrpuN3T6ekfUA3LxLum9GSQVfRQnIgop6QL9Z3x7DSm/I2xwIoviX2WUJtaF1bdYb/UgHLRVXxbRbqNbOODGHWuOoKT6Uw/np48tqjQRGczZ81inm5lOXnJYKNCDn/tcldvXXr7/oBkdBbCcmSLSAI4oG6lh3zi5SzSifgaQQ66sqQdJVMczQK0wCJMwKYsXl1u6/lC3UGeyZsUWKFoTqavbUoXj52VXnVHTcpumvLJnSdVkfwNAtqIMb8QUpxtXKBJHgyag2mXL6Ex/367Tae+LpdkoCUBKDY54bjr+bh1YvLdxWcrNnygF2MG1IL9ieiyHidsq5JuQCOfrEBCEac/FSazxrdmoODL4tNeLTkWZABZIpJt0537P2dcBqNSxzmTDef9j3Q+DHURRxlg1srq/gp5mYsIY9bObv4ed+k9S5DlCUm3wJzhf5oP6wwCzWkdjiWJhzWoJ2CW92dxCKFI8rcqgvWRT4tPYK/jpB73mB9iRUnidxd1abP7Uyfja5KS7hwWUb1pTgZFPdeVGmHGVb2GZpqirHOkhCO6UQu3pFJWglaw8Ci239WQbxxu9jV8YsvcfA5ZI0wIaTizx/KII6E2yGWBHJ/9FVNgQKzDudPTA5rQ91tFr+9kvJZ84a1vjquLIe4cDWGN1thLuqpRyH3lRFm47qYk+XrzKN+lhnB39a+jlZI/bb4GJ5H/MZAEnAz8UlcSScG4bQi7tgwhyizlnD5Dba5gORMESJ6jawdeMp2IweW7NkFAMZwMFyvmCLvAbzHQGJiqyrCzcyMWIe4aikiHNS2DQTouc0ggVXdOiJwvYXnRvLS6QRR4nTKV2mrD7gPB/xHSccl4gaGwfC4IVmcVrFmzLQOS6PmZQY+nzV+ScigdbNUH1ZBud/7SjNODYN64QGvTIGdoRL71ghleX1bv0mPsXK1EQKVfFm8KcZSuj9Ko3ETmqJdVVqC3CjedXS5XRSZiqj+UiSVicgW9xmFD/lVxFJBSmu1D+uTQBltsp5d58vlmPj5IP2LszOqwCoMreafQCPFl+nuwCSp63qmp0VJVB3UQOdT+MGCC3pOU5aijRhtqsdwXdKhzUTPGVqRAQ+y9vnVMxrnKsBEzdzSD+CJ2F19js1YjQSYvZrzKB3fkCbbsx50LwBwT+BUuvD5L4Y7YHCWlKFMZBeg/NDNdL3EkUnET8hmzaxUIRbcP6dqh4ofG90hahDnK873HDO4a2BnpiI04mDKyI6STh9ixCxit8/newGRf3L3vIZisvxb7DyRR3ilOi1gjW8BcWI7U01V2lMPVNd4yC5XDzQguZoKCeZBKx5lA+y3wSfVxc9tmffm/4Jt17qnmB43qf8lcjrIgI1f5t8R24f3GSAVq9OnJO7f5W0rCOyKurjLGVKGZGv9PwlEjbkM1T/bu/uLR2UzmrcILRRpuZq1NsoxrC76QbCCYJQtnLhJf5wJyD3SIUgz4IKXOsnUjSk4lLWhHG289kMyLZhd/7kZ4IpXWOcB3cXnmFx+zjSI586zG7/AgTUGycDRBCL1WMP5NVuDA3u6niISZ0tgM5TGnN0F63uhlbyIq3EnHBMBaFCDsNol+DPpbamOkjsNN11TD7bj4YeyhLqpco3yl/6gfLaMC/nxHqAYfE+iAZkgAXYiQ4aKTZaoV5nSkESypqaPCIQ/MlsHPUZUb8UUscJbMMsSqMBUQmaBOAH7OOr7+C8UHiMnnreuxrdauMoL5WZAFIgxkSPPsWPA7Eo4DZeBqZa7P6Tso528jdbvzpwIM0dEJ0XxIEexPL6lN3pQuCIeAUO16BOAFmBJUfcXR0loMyjOBefRfOGlCFtHZh5NA8qR2kWo4Ny4WB4O79lwYtifJ7HG9LldlGRjMQZkXb5L5XE4wXQfrLnHTGpxN0YZCrKYz3TB9GVbsiZmzu3KPQ3CaRzX3O8bWuBm+ytTxbSGqyj7ePggTxY97KOJgbxhV3FJSF2T3EIa3YIqUV3/jzMOJb0J96cvbws1M2XcticPnMNQdiYE6NUx+lEeKrjwzcFyIBHPtRFKesO+npt2wnzbqWjycEAiGb9MKOsQlDcoMnw6UjvS9tPdktFd/EozRSN0RbjVoY9bT5SByfQGytL3+LvWRMS/VvgC/Sd5VWG6TNAMJ6uKJm9fMOzT14ln2h9bVzzxBwkkkDTMBFqUydzlfeHrQOHUXEpDpoVqOOO1DaOWeoV2doNtG1/1t43OxgdcdhffcpFLUBXLSfb+DNJ/0dcDsVd4Hke6EaK2dNPhYc7cCYS+1Ch2jmcIEzB49V2Kj99fwMAyyUpXzeiTlwRd91lzK8kAkZtLyQ4wP5ncg2AyAzLn/giLjpWc+KUzI6bMJQNpARortIZUrs1rXJm633W8kk2PdNq/tRez4QW14GA0Vxsdofe5UndBNJ/yZ763dDU651e+Utme3msct0KMVnbdFlNqsLW2LLofXgxmnbkhVa8+M5DEgloUO7b5Fd4FP/YC2W6sDnL+zLPp3qMTQhvtDC8cKJBiP0nZOhRsdyyfskG8s75HDH/4EuS9vClWG6V/TJm+7pDfHqPLgS9bv/Sh0gD0YAaFRPDkrhgNYI2ggQnQgMhNmqLWEmnGtvzp/ux/3EqDAGAQzw3mIAZMAh1tKWG61nBMfPSen+xF6RuBLieohfkY7s1c/0rLOsmru4EFJwhnbrZIT9f4IMzNtTM0JyOBlcTdfNzRfSINpAMv8bwYPdlzyh9XBz7pTG+gef5h1sN+sl3POKrrR3XTqyc8mo8GyEfyNxX3SNK7sNIsamA1lqtFncJ91clMrtD9TNc1feV8pGHdRO7Dhb8c08apX2MvECM8lxO+3DbZCDPS5iK8kkdr2sybq9rln0dcgCeCMczw4951SgWFotah9O51Y9RuVN+naAGDzTdY+H8BIy8YN9Aq71C817YEkwOX+E93EnkQu30YJXMOcCr7Jv74Zt7Aqn0jbdhKCOpSqIXXmsNePuSGo0jxxLL9QMHQkN0BJcMprR6luRY7qnN1gCEiMUsWxG3Q4jRO/Eyvg2SVRfl6h1U19ghWRCXG83dtqML7QWk/SVQ9fjnfBKxoUFlahR3GA7iokqdTUIXGw6ATJIGgSIIBtvTG0wIjSZRHgfyEA3qS84ZSwow8YC7rUKOJ5buUSBKv6HHXA1g5xb3XstnYcPBsEFPGQjODLzpUOuLBtL4fhA07nNRd9jAw21/T/mkimnIjInx9s707YT0BLem0Ps2O9wYGT99bBKGAC5PbJtmUqForca4U8BYnzhqtpYxkQEbjzOyZybb1NRYTXhpAxEmV7S3jElggK4B+vrNBF/pagH5faaA5mqWMdkwBXabLZJVTORwNADpWF14j9YKJMOyaQBVLEfUlVrG9l9TFjHKhpYW36but/A117CD9xW08jwDQi1/eZAJHqrdSOcIAReAJkK0bROtkXyTwPBpxY5ziv085+R57A52k6ZARRZH4UeeJKwlBjSOOOW9PFtSO8wdre6mIzhBROBzVzyPfuIX3PheCUbgWHiBIMc2xwfRG+ebVPHPs0xXaNnzwauhp9h1hgY93vzUDTTL6DvxS4Ztz+vdkHkQzp8km6i1OB17Hx1Hp4m237Qd1XT5nIJu0F4+VvDvLrTV6fcBzorKxb3tnLk6wPG9azK4cTKwIApX80BzJWN4e1cyomX/d5DcS+02/jUG8sDAvftOrLUrZzLkdy69hBwC4ls3RjiUpVs5v+GxEvRUgNqjJrP7mNDikGgBn/nRmJDYIXNjJrGl813gjtS2HolMwEofPH+qPvbx0I+k7/vjR15EFgz8z/Jn1edXcdov4jLdfRDixAsNskXqJFjiN35zoUp1V+Y/zNQioOx3ZcPiSSr5NcFuLIzCr6SokT9iEOA0zr65qntAh+e/NV7OLP6kqAT727lmroRiDIlKyqXKyi8poPwA9yRkywR/bdzwF5IVIEZCF/R3lec8OIQ6THTj3cHS0vOlp70sXh9sy+bQdyH0+j89o6lXa3nP++CF7iLP29kJyhP+enMWi9gw9VbXj4Y1ksDyjcWOwR+x6tCbGaM5DcMztWdIBlMcBgU9A1JHUbYiJhO9PVyqYmexY7DKNga6BtliPkjQ73IvPpiBYYe0+5X1/2FQO54wR054Bq0qOOA0yfQinCmBbpGCwLvVGiPg+HN9a3GuP8kfPFjTUptNJluDmgpEGVZrLMSqaV0eU4iAoOPp3wBFwH4K6/YNU5eu38WB1F1quIlrMxcAX4CqeKW4VJ8Qt11eLHGMjNebWRPtQ1+xfk5pO6Riq2hfhE0C3YVidXBgLSOGxzLvHadjlghTBo6qylWLhTpnoklcefUtQghOWVexglH5qZQJyIZDrGzQUjkR7CGfaTPOIRRs+ozQAbwR7zGpKYOfeJEu6fpz8ShfhteMFMVgr8wt6yEAgo24sbRSsviNUmMetBMarafML+Dw/1Hdz90voKs868CWmz2UbaLMQY3BWn8ZxiAdHxCS1hC1kTwY2s7y6shKLj7p3Y+mb9D0P7TpyDCsVrO9FGVH1PxPVRdM8AUy7Nb6yot7nwBgDfWFbP1vl8rTlFleC4yccSdHasf1GSypAxf0LLB3oMZBFukXss8Wf1NxxTV1pdHiuAIQ71OwQY+IXDOrULZXABXD13Gm6x/v4wbMrSw+EfsHbffLHLSELp87W0NFcK3IZXvC4XV/U6klJ6m3o6ZZKYvEzA99ujLboB0gprfvNAsAqnN+Hn+tvnJes56cnmOP6JXJ6JWqDrNii1mNhgNyMGdwLhwDR6xW2v3W3PsWHiqgh+tICTsFEvAr5fRR3oRPfVFlMZax9iFiNDC0BSMfNcAdtniF/EpdFGfnfT1quWEFcj3RyOt5BjNEBMrLZi5c1vOFa4zlWIgZFnMH6cUsZxHDSomIvvdGUnl+ecwMwMP94FOOgAKwas/C1zp+TztVRu+e03lwSj1IQJlzE8kLYnujcTb3qpjnssgWUVMlC2zMI2KeF6ANj2bBRSm6aDYJW8J/ju06yo8abQsuyFCHthirMBAu17uauyRP7EJ+sIiKKKsoAEcGMF+E+fYvuOGIiV+VfVfVO9cfvqV3voUoo8A9K7SYuS+fEffAJoNKI42VQlwhcMN1N25pPQnq1u/31fibcMYtnSaC19TRi3R9CpYTvXpvB0PQFUdL2YkvYsl14am7gZbvmVfORUdHHi8ETvZGlR6hH8fbjjltTLNeEnR3UjVfySnu//KsW2IJFwBvQ2oklpt8l4sLnU9fjQhsueS/pIbbElYH16aeMweA7It52A67kntae647vNm2st0BzYnDdtVI+6+HAmLZglNer18B0K16ZWdc/wzIoNTyumkW4YHaNfqX9yajc9qPDhIKkfzeydTGFjUKxxr7GQ6ZPauJVhPeLIFN9TJpHsJZlEhHHuWM2lyTSKBu+10i8QebCGyZmJPHSO7hGp6a+B5f9+H4RTzFtgk9vgWyc074XdV3/ntgX/r4W05VbIUZiFfsuzdpnEUBmSABHCZ9GvQVXExsXJu+PLOmX+FaWi2GMHUSOI6N80petrN12+1jkFN4pyuBCF11WAUZACleYoem98AdFywIfqhz4hYE+i2eqgCNg4Rms0rqGWrqLq/OtFbUSuhXn2rfkJOVHemmF+6RQlEvY3oFs+GLDfa0k0VJZWiSldkMGzM/ngcQ4XJQyDqHEZ7ppXa5IxXKepAt5uz3hpThV9+PaiQSkrj4mMdxbV+ziFWYhiTPFWjot9e7QUhYbcHmVw1elhq+MEwYAsKwdErcQxyJ1MPuPqOskjSjZDDlHAjKtcTZmI1/R1HduqUJv0gi7aJqaxPRZ4t4k+PcOyGsCIh6tSLiMPuX5TRNmHk+kpK9wVPw5g8DRvOe9X2LyX4+STLIgOsHpGn33zM03YM0+MOUisVxxcduY878S67bLdaat4S0lho5dgttwjYitqPs5BErYA7a3KZmq9taazKZliBokJhNxS4xoppdA6ZRFF/xxn+BvVm15qO+YRyPoqvZMlnEkqI1EocBrET586kbsL8cyoGkEzUd8V2G7oIUyYldLbINsJlErZuZmUNTe8AQhog9TXCnTzPXWuWeCSahKBjR7PvFgf9XwXH6kiaZeQSroXcBKKZwiNNPBOCMcfgPDdrTJCng4dTzXxsKGOggdJOiD13MjnRmo5Eq8GKt9Hp/sdk75YYAtMVRr1+/f9KzDWtL4j7PiulVsfUCsVTbzkHXAxR1jsbxLSZuyaPL1/jYTmBMtVs6IFjYGSpRltC/PFwEZNIxBX6ADJDX9SW/KMa7nw37auZMTmwj8GA7B6UzKqAK7laaiT1QP8gKCavTnXFHvJrxJtkgOYvr577wYaiF3UfjFHFkyKFMxw09t4XpldFnexQhxgTDuOe4x7eN59I6kcW7HUL0FtHww8R7RwOpDJ9rDy5G0FE2nAx05t8U5DAlIBy9a/SZa5WModbO+wcgXBy+VAwJQfXJj/ORyLkFbIlkIeSaRM9cJo0t7QiDu1sniPceIiUMKFbKqnS4AWPxssuGthhCbhGmVDuu3vWyP8sAozBy49aTudv3Je+bFfoC5ZF6mth+fdqeS0H4IH+CI4BVq/JaFdCRdDRHIh0rpgkRKO4GPayBZnjN6M+Sod7XdW+Psto4Luo0aK5RhWILstNtdM9gHih5HhXkETW1qOLn+EiRIoLf2BRfL+uRuJju7oZooivQjrvQ0AD43gC0en2x99IkCzoUYk2luEqPehDVmlbJRd70+/PO3BX3OOd/htwRgcQkZeHO9JmjIKsjOVB3VQrW/yBXYcovf9zP6bN5FarvdliNhhmWBclfIAYjI3fjSBO8neW/M2i9cDtgFzSbH6q37qefrHxHL3/1JW3Z7+cF+66PMM8jdotbHDq15d67P6WFn13lKISiT1373XoFKThOfF/p1Z0V3pIXKMWFG1Ehgd09waY+I+DjJ8SLBuqmO/AO8iLWmNCN7Bs1kny4e+/9jeGfaGvUBPYr7LB6oMW1Nt+KoznDJD324CZiGbudCB6XkRWEgiv9bF91QBVzfKz6T8qe/dwMZQk7SUNWE3xrspPryj3IXLm62OuFJ3+iiA5Z6oiysheq7jI2s8APJUpJL9Evy/L8ANLc1ydiyi+qJyu6iHvo+8yFIL/8uQcqjEAWwWr5UCo1vwp/d2P263ADHKHQ0p9sj/+IREDourQw1VFlYnfiKd+Tag5TXqYDi8+xl+ip2cDPG9CCX9t7ni1ujY3To9yT5Px0SZbAbzGmm9PIeATNYmnhbx13kbjuxc5wfj+7JkfEmyNcGqehsFyTtOGH+sac7C43/0Zn2QdskQtUcejREKanj0BU1ZZ/VP3qC6IoowW7bbp34WoigH7vIKjkAbPssu/tlT4KpGwimAvFXrZOplIlun3jfIoX2RCnAtLQpqAK28OceQKXu2S7yJgQ3QJqHwTb31na14MAVgfEnX4PVZkcLa946zcdGlmI3wJHvBoa36A+n84j9Js5LK1hoom0lo7BFfVYtFOdStCMQlY5vobehB1tLMJz8/CqIwKw5qE3G6PIeYKzSWKPsxWHOd6orVHQ4J7KFPLI3KBerdOtoVa+QZfABXzrTcjPjCEt0xKOnFE/DjG/YBziv+Xn6BmyXYpG8WCs8mtY7r4OjglZBUsNkY/UAcvkPI6hFEQEedy9jb+iACan8Q4IF75VIJ1cbPiQ46GOmE4E6WAfjwhcS+5R6Js5nfJfKI8ejhtE/8VWNn3wy0E8C2BL/gk+tj1VqPLpFyYpvYFSYBSbLAKnOoSLZy8BlGU4uiHMdfNJcy/Maeuq8jwHojBfFvm/oWipxVSBkmOagsWqCazzytT7U64poiKYuqaqsOWv7RalV2Hty7ZVRzB4me7+mPIjxQHxleWN54+GRXxzWSle4lM+vaXckrNBUwrzIsIpF7dXGGIRsuWi5phcMdhT0bsTTB+O1M/dAu2xtIc4zGeVDfQxjajQq9EHs/P/i9hrjqCWq2916v2sFWe76Dwzn5A6n5NaIWREl+FNKXCvgadIH1JpYSQwnqwJASfR9aGKdQ9JO+j4TmffxA4N/wQAfcmJUPQ4i0dg+OZfqeQtlh68q8jSRfXFbHm54GhUPst5NSVKobjgA2Ci1+7TtSWDhWp5gjuKTjkUS3KRF27Iu/WqHfreIkwcyM7dEqTvKVLzx1EycshnjybfAdk4Wf5rhF+lVRHPOKo5NetS3QyJp//X1GYhbF3M96rOz0GhClvIKiO5cIzMTerApV/b20ymy9c5eg+vh9qpwM0BQk0GqWgzVVfmvDrDfmEntcE5rZsRU+WVcCSMFZkUU7Igbz+9dHc36HlZ9+T4fC1G5/MNuFczGEr6Xe9SE0FpqI1s3EmqediWv5oP1VTwHDS5/ow7ogmpvLvNDShacOsSLQcCDPiXiUrcE7gXv9aJI/ijKSpHd0QUEiOCych4m9YhVW01DugNYFLVdyiYKwETRRmY9HWgqwat7pwO3vegu0HH3pup6iKoSPC4t7UyyMYLrpTq7aOUN2xZKfjrAoFc6SQfzJ4/MxIYInxFvF/WBi5ga6H8hNIhLtvzKgBDOTJnr1FhTuknmDpSyQNSMWurHkys5jN9LOvhtXRhENOp1obk4tuDzwCPEU+AxgHkfO4vlXFD3X3FfBKbl8FW1PKKyOAPGyWX9DOGhFDUwaxAWZ7HpGXUQjnvq3VitSuxRG+XtkA4bE94Xnyld27DXLv9Tqif7tIGV2G9c328dZSHcqpMIflBQ5iaJY9xzslbIIAMVhapXMbHQdk0kYWaGwvQN8CkPUtYC60i8V0o7M/YPBEe7FnE5uzBWlExOYIdGPA1HmjY9j+wYFEWg/DjBeRTsC3jH1Fl35uyt2v4x1hFRg3/n/RVH521Zm0+FL8wzj8FxTdNit67G/K12HznISxLGWNGDI8RZ4n/rtmkcK4IEpczb/PTq4I/ZDB6vPTXqAiEOGFt3X9NtZFyBo2nFsSTucDaVrnGaN07/dJ7vVA+9O9xpV3ExFGwQpUmelwkTk4kzRoqav/4vd7Mqk3m2o3EaK274UbbxogiNZUEqJcasaHvCaCGC8J9BZafcgK02VlzZ+vZs60pgkxgr7AnCWFghSPz4UurtoDEQFcWdq0tcnk1OwE7YsHi1X/fTxyWt9cck2CizCrb69rc7ac2/uiNzmcOCC6JuGuG19v/SurYArIc3lbnaAIJx5TgGIIqUBqw22SveCMq0p8uaIhsIjGKVGB/Ljy07ar7W6CrNdgJvy9/gyzCIQpCou/D4sdo3H7UtHgu7yRoE2J2c9HQJDZZwWDYMMErkw8XBHHN419yMJ2/xGcUWueFwvgUlXMPMAq13RQN97lTmqd9mroEhwGV2VXjrKMzVOycc41pxtOJJATV614dTT99tF/TSAz5JG9avUvV2uwCKTVTtHub0V3PFHZfmpnHWzfBPTidl+lHf8sx60XV1DsAnyQc5Kj8wMhwlMK6EH+CDbuQpXxBMwWqk/NOttJrSpUU7NLBblTl/aRuOYCC0hs2LStXkDHPMCbEfvUlWt3TE45+XfpeFXuahPUNH5bWByikhlRM/DHQSKlVnX4AZIqf8W8UlepesTeEEPJwq3LcSuL/LoNlhnubfVqTafrkgo8c2bSQQQ6Jg1kZiVogpZ0R9W9OaQY7uRPTtitwcP2r9e5mY0ObER+bp5Ro/RzcoIom95lUA48DevE+5WdhvcZHfFUncr2JaItDfE+yKp1rBNWXPmtTo8bTNddv47PqXbP3v726GQIP5c7z544V67iyG8Fm87NFWK/F3YScTgTmsf/Ze8bwqcBDSiq6DceANb4H0e3zwUy4e9eq/rDSlEKvKUzg3FYRFys8I77NpJqrOgxZOAqqe94WcxSzOX/EKaXvjSfe89fkCAnb70YbLNAeZg69yEsjMbhUDrRt//s5HqlVJmPfgR2rBp8y7NR3xtmebq0eCTRU3mFhd8AD2rmJYIgEV/AS1pcdG+pI+0xEg0cE7BFtBlgC4mEVNN4Q/yZZt4x6MsoAN+ExDirBfTk312hY0H4sywHm2yd0Q+1WuL0GJzDrqqhoWeCiDzeV2cdaLAXZGYUgu2bcU0CEQdQIv1aSoexfSbpIc/eqC+hUaYvvjZHwZ73VXeOvUKNi+r/xFRFEyFptjwTjLkB6CBQ61Ybworf9KGQnOcur9Xh1HsBIuI3MY3q0EwiALF5CG089HTcz7Kqz08FRgPWz/xvOzGAst3kHjxounQ+g+RyaMeGucbDbw2pcRs9NEg50uHWhlVTkEj/JlhGT4ZP0QBjIiw7vV88TeajqdQZXxfm2arbcn21vGDZKgnqsGDtG3IUlQS5eruyRhVfRIl1FBOlaptpqoEtXzaP5nQYkO6ZFdR7S0g5ynDqXLRXJozLab6P30bUT6fGrl6/hffDTcAUT5eZxXWwGLufyiZY+7x7yXQHaz6OLrEB+RIVJ8mdeZYKTEM1OZQPDJCtnJdg/K3rxqJ6mHqdeVMl5sL1e1xdDxo+h9pelr5gONQBL+vr7vQf9tZHNQU+DhX3SfYs3DrqrBFE5TdHObLA800yg1isxCZz43jKP58hZWxRiXh1d2zBr+LSY+ddIrPZqb99x0bpX8xQ6ZKHqtD+qcyONd2V+9B6rle+buIBCJBxeQ5XNkv4AP6DlCOQtrIh4R7FnlVVGZmTsZrXmZh3NkPTvw0Z/r9l51qIBfpiuQw1m/jwM6NwxroT9soQspCZpqhQ8iasFE6BikGf9ClYp3Svk8MXcIFVvLJh6GfXw6UkfpyDy2CazqpLz1CpUMWmqKyOq4LK6wpq/GQL49nC/dK63+BdsnKg/TlHpujZZs2Zb7t+itkmiubHEKJG29y7vlAiKEdKpuwaOdbYW8Pjnl/745hNb93VpqCHXgmRZDP/ekINhjovC4IB64CZeAM/uMAYHDHM33YfwjcrQTN4y+mLq16/hUQYXEFXR2+SFfmeZb34B1Rvw6ZPRZvjZ3xAvYvH82FaGgK7s4POIUZnnXqv2JIvK7FVi4dJeP/p3NL42PCQkbHd1raS46JAHQiSoKAslt3jIx5MGaNDzEI6sMYccHjA/A2Zfu0GFZSUVKbS06gB4y26sAF6BJBG7ScRhtNjUe7uNQ7B9Hx9/iziFAZ9sZE8D3orTJqSlJtt7ybh16byx62GUGZkItwU8RCTl0BbnzdzqzabOJToUoHkBA5uPhg60EXruS4xAb2mLMw+1p2+Ae6h+2qmtL4jO0tkf8Ixr/G9TSGkkPedYhyBtpsl2HhMVSWqRb1/HeEZu5BPwPkWu9pu8MYMQCAIwDmMMdoUOkqbHhNLL7HE8z3jjMxKB8K6fDA+YLV3+mpmkH/GDOu61LIB61sFsBKGACFwFYaMRta1bYmf7mbZoU5xWjMtPfQAeFiBQHoJ7rt0vuCEAQep8O4CybwIWhwjHBphSBbHV5104dp0bFCfHcasiwEr7A3iUhgQxlAB3kAwtkAE3COkoz4TbbJVxsHcTPRFloUEuxZU8hzXnELEtw00hQjCynuAoVuZjsOq2hcdGsEm9eDcryBXbre8K7uR16RISs4Pi6wmwKX1N3MmtwmMUAJ18zd+q00b93+1LbvzBqFtTuRJyaeXFwZ+7RWCxYWcBSGsH2BEis7+ioz7eaYsRhxDObWlAA1c9Rp4VY9EV5ZsVxepJtLmlMgC3O0qV7zPy/2vpORW5NfO9TD/WkM+o6579fBLxGExCXcFPkvN3S3xsup312al9ZZCUXjAAE6PfsylekaRLtQCIliSQAmMejRG1dhDNXfpqmKpJFSYYDnxsJiT/5fNctaD57u7lAcbm7w4MYALlKZxTYpXVL3MWt/Hj7TNgXOiRgXTI9MyfsyMFBc6eKppnIrDyQI9Ra60Mn3JCjttWuBD3+uH9XOzEeg8HIZAM4+4tXexCOQYosulAk+3qB7fl53TF3AJ6GAve1TCEUEgmscCZS/l9WGnaduytxbpWnOEy8dhkkmt9j0oLqwSTUrXrKrN2rvWu63T7A+KNi9pMtrD0Fk2dHTt2urJjezYKPeB6DfkUkx74QiWfe1Q7Nzq4F0MdGHT1F2G7hC8HJEPgCGbBJNSezl2pIfrHPaFr2qr9xic8SyiMNyCuJdUGae1qo5inR3JpX0JdzCp1af3UfUXXwGCtPiRxb5038ljaNa0Llpuy7cTD2ZvzhX+seYA/yvQoGUulhAuNOiwWtC8Cof3fRQWvcWGnEQo4KSc7w2CEPNPPVVbdxZdEyEyMgCtTLB4cIggqUe+6acEhDLUKVopOmKQQlqrGTt9rrIC2PmjzrR8LpRTe3sPpzGABiMoe3ldLaLUXfJtIw69Sn9GUDXN0UQ2vurlWhL3awb6unfnXJO73ObmUnb2XlbmeMNhipSs6p3va56mVsCme+GGiuFf5BnW0nD+6pauNbBTkWO1CpcJx3W5yFo0+1nVbkqrG1e7pt14mpS2n3M0gVU20fVOaAs+H8q8EPs26rRLH40akaJLgr90UocMGiNI/HETcBVVqN250BbruI/CiohVFtFcglhlszsLr/zjtreJIvw58P5Px2bCD+jHLRMXEucE1IpDut6DlejOmRq5R7egzrQ+Jaql8mnK9Q8Z/ShLdkQ822ZGSgqV4fi4axT8Bh30YG18Rv+NG5DSSR7qXHbDLnywlUkd1UVIs33UlSc3I/qvqaFEOvLtai8oqqinQNnqh8KqdZIvpuABCtD3FtRhh4I7AeCDJqbg7pZxBk5dwm+Cq40HUCoakznOE6IiWHiOEOAsr+8XUzKWM6SjFUxb+kuU5LKm43bpDqiCytE6u2SN2aMQrDhYzSWc93np6iFJbVrYHAgfk3qsMoeqI/Yh133Q+K0qAZ60BwrzOAAv9/4cVElvj6CWqsdQN/0uYqDYVYI1GkeXMDUsUN4K0grp4zAVxBBxNBWVFk5CXxvh8724RQ3B62XvB78+B/G2OnGhftOIOzI2eZMWIZ4dpZQaZj6JuvunUROgMlwv3A7JYxiwra44RICj/Jmn/VIoUKOWSnWrjmR0K8XjjPGs5zlmTWRcAG2dX0wEN6tTV8ABSuKt30AqOAE8X52QF0vtrOu9SIEX8GgKWq4IjrHU6AjGB30yNoqUh7VMpFsBg0BPkB/oYY9NlN5KoDTAGcmSbPc8GARZqF/TemMnGOWi3dmh0MiA0JuqIDldLA6oxzPWaQEfZ1EOh4hjaUVtEW93OKT0UmloYRCcJjHJcByfSWVjYiz+fUjiDrQQgaqBTm5dvsfYoBW25o1KpHrYIb8O/q/I+nxMUbODNhlPF/U95pQc6LcLpGq9NEpA3F0Pl+6Foue9mpJbcPE6dyY6r53evLQoZSEn9TRNj6eMycnarUlK4al2xGZHAX5IPhuRtxShOQskU3sJ9AMIy5i+BTVj3+r/IiMEgd66zjL/eEoPZFTOwcmm3dKnYxKKTs8JNVrhRIFhU2JbW345qtrtvHWVzK2W4u7HVMUuV+p2aw6gHyVL0p/BMjS2P3LUgxTMxK+Xb89oFKtlODWgbOHs5kJLJvaIPrz46BN900di0POXJzteh/MTKWx8yJ++VU5bz1jggri3EHjE3DSiZsIZVlEpxhle/F57XBHvCCVCiLn8U7G58nWxgJyxQMx/EdEz/XtKEXei7atiuMLtAk6szYtqqvolS2F119Wha7PLvf/6YGyBtbDI/a/srh5Bk2F4e90E5lmi6zkw+Jdhb8u3EQZhHYOBpjx3Oue/aQMyFu5qfDfyVNyVyrzY9DXNmbhp0qTZHftzTH1BAWNuCkkQzEeU611+Qbw5VJAWdsD90pHPBoCadkqUgu7cnzJw0792fKGmSGEvzHU4hEGrWXhJOIHz4fhNlLXOe8qEmiXA3FQORtBw66y6XVZFQK9BVMh3H2a04M+6o4XDLtybBCK0LYbEddua3DV3a4chtA4aIYwr5LpBk0wk149QtGhV2iU8yfSn+X3c0ES8m6eUs3kDtgICAl9R+sjJaFcH2pcPxgxixPzcUNbAJBMEhkAn7Abk3/71HShchQpq0iVgqBlIwBODoIbdOhh/PlpRRAszbv6K+Hfe7Yxdu7sk7zK8iU36nA4ZmQ75u6oMaXfy64qbNE8qqtzen7412rjTBPL0kNXf2NIv0wmESR1EBceQ2n9ipSQX+tsXNzDbj30TJZQXMUMnqjEj7UlJOvL3XmS83B/Eh7/3fB0CTCcBTXoJSejyRg5Xxc3uhmR54WeJsPQ6+xPceYA1AdOMXBSA9PKDoS6B08hTpzew014IQgvNJCIQ03NksjTlIBpWhj/NPWHNK9D4LeKap51QzVdJcVJJiTKAIdMLJlfqKSKjg8n1mbh1sPKWruNnQNcUnV5kue9/z4JEEfu3DsnaWKXrwONMBbVpuNE9ijI8GpmIF3RTesUPyyKfxktUdnRRTpc7j9NAvZFv6TNSi4fS9gAOdGTmIinpC4vFS+H7YOCnak7bRabewrFoRcLM9vCsNOj6q7IYMhOy8y7pnpyobExT0eYJ0o88lOByC4MDXNbNekcW6ahtveElygbfWjxTBEGh0zlzDzYTnYpbapZNGbRtJPp9fU8SxP/kYKm0VlXo4/dgg4b+PpAZBhUE/8Mz/+Bi8ZPMgdBIB3RZSzxsi7Mlo9PcPasI8vLVMTvbZfkuswEROCAjBxUajAngvKORTe3mTxIQ+ht31p5vEx5fNq1YUvDJVP3tn7vUUcHQWNWFh0uOSGsCs9D3+0/OZ+/+D7YSb2A5s115ZjruBbXWQbXD6vcWLBM8JJOWl0eB90k1z+60h6c9G6r/U69dYuej48zcyg+FkGybzkbTavORC1AcBLsZW+lJjZretOcQNK3rbr+p0QMNwTc9r1Hrx5vxJo/bNHoryTFtWcytdn0R/tfsdQ9ZXPoXqpKg9bZ6ygsJT3jMofvrpcMmDxUnIOplCc/au6bq2y1SizrvXfck2RyC0hYcL9yw2OVgs3z+gKcCiTiB6XNx8y5RyucCKT+Bm/1kT4GTKuVL4cwDu99TTZHkIQ0Ei3zOL+8FNzFio3k7GjLgg3CnMucbkvkVMp3hNOttGiFQc+iNpnZiGffFExjqf6QYdlS0TawyRLrJH5ztPUiJxuuaZQJu/52KiiGF2R48WEeBQP0uTnLVt62keSjhUaNNlO5OqTXk6beY2SWgSSCd5bEU9K+//xJHDrU56dn80T2WEtNuT0NWyUMo6W5U4dfTaJR/1nDvZvzzTO+AdCz9v5XgzAvOuSphxDzt+WHeQSHq0MPTFaePeMO3TZmnfGuIJY8qwkK2q+2h4beXnhtR+qnJeWjGIVObFrEng/FgCMLv84N4iGbCYVI8J6bWA8SHRBNZoYu2VUr9RWnzkg4TCngpyBCzXTOVLU+geNxPo2d2AYtNjwizpux7m8WqGdP4lxYRvKk6W8fEkPTkG2OREVp/LfCEfIzes3eVplAmXZkk2Rx4QCMZW3+PQHZxvmaYEuUtgq5TJulpb/V91yLVPQiGR8qRy2CrNbIJVmRQTgAvuPRhHXKNDwJDgyFHdxman6q10gVksQScz6gdgbcDjTqE1YrPLLL4JxCsBC5JNlCN3otdKF9wU/i6ybdyxV4q2evJJZ9PwFU2aeFxYDxs/0mDu9RjmeAW1FxKRlmGCOfZ9pXCs+2A5DZ5h6/H2rGeB9l8DdY4YRkZm4mXfj7FpS/Qqq9kxjtU12cl33HfBhtE6UoLFjSpp56h+3NIw+Et7VIsGdjE7fDDRe/YbqTH81UroGW1r/gNSrhROYfqOGF9ebl7kTsRdrCkBdWCU5DIOOixIB5u02KfyMLlLa48kzlagDlvBNqe3DnBCQmv9x197FTMpLUTyiPXEmkVPVDyFzMY+OYPWJ4128LFu+mVwEQJ0BCbtLQXrN0zVTqz/mj/6xkB5XCu4r2ScNjC7mtgidJ6PKetD6AbEISTG/aeAfeaEFJWFfCFZ44Xqhvs1j7g0qYz6wQXUV9CVehGyHmeHaojJJrcEvk6Z5+eTdHXLhVCMEnWEshZet7Tq3qKxkdD2LEDva46lorSWItQeaBIwT0SjgaowQem2C8mSCMkuyPFhF46cbqSzp516AUPqek5Sxw+xOqH86RD3aIcMJqMuV1ot/IR4p4EVYS5Jgb2b1Cgh5HxLT2nO0mm+ARn7tGHNgd4uH2Lx7y6e0R5R8uLqPd0ryXv9veoXY70ZERFw3iyYpcU3ez7VUP8Mt3QDGHmoqcNKMyyp/R+UKZvzWZDAUnct1p1HSl4TpJoowShhR8JRGw1i6NLS4Tupxjrb1PKfm0um3ClmKT/0379LJqEzA/yFWE/roksCgcU1JQmzWWcy+OTlAyyCfQ6e/uoOceWGV24yDkEBa+kQdR9usSBEVYlpY558swxX7J4okQG8N0WFLKasXAjWtF2nzjutvPA4GFUf7CobJpIMd6lTdWz1631f0cWujVAcN6cm9qShS/E/ZhENyMQ5b9nJNx5h/WQpGf1amfS5Ea7sRVcuhxW8wLy9CEXudZ1Gjjxz4u39hxruiE8Xc6HaSl9iuDO5PJRSEy8eqbOdX21wSz5heK6l9ajfC5SymO4KIZNq8wQXomY1cP5rzTvE/mPKgJVTZtDypa372FJ0rfKqQQ3QxlrpDMVB4yFnheizXk+vxlVC84NsqLRNYltdsWr75ECGwZP1PdE1zcnxa3+/RAtsLTlW0xnBr8QF+sJp9Rs5DIAZPmLKmVo9Ha3XvpFNfmoDaWvFEPCITTyhP46Y58BwXKOUxsSC6MBuW1XEVQJu/1En/eEPL3kUW2fgVapr9e+RPeq6JCL3lTr2m6vremCoXDi2DfSh8TzN6KzDx1BukFZO+2/X43rPNJ6EaUGtd+6B3ysLHjrS/MrgPe0ZWlMb44cuonR89qkkCF/daJkVWOgUnetxqJNWfFiY8+3PYG1uAQC34ydB6cYWkevS0L2UTk8pTCeUNxawmNSjk/oqvKbxi+q692xeTY44CvGf98k0dtax8Idis6hcVEnZA75Tc1UP3e7rLUVnd+nFqQb8KhgUpP0M0z4UJoiXIVvzUCYJgrsQx/F+9kPJomks/zEvXaWpzTOH15OJSeIovlOiCnbPi4VzfBT/2Hq3JXljkIx7ijm4m+HgMfwyb5rXIbkeiMyQypH3p0QmTq6H1YIqhqINATTSwiaPu7b1ihFPcYCbUx/qaNNNIBeLFLliUG/zUWXMR5k1RovXp1bHrh5S1xST+H9EhoXt/osrSgYGN+Pc278MUm8yHuKu2DNA21likFh0ZCY8bbSFL8QN9Ldqudc/aEhjnhe1d4Ge1Gyn8Zv2W2JwFLBaiIZta5Ys3aNcqOVt5h1ppFjOzvEySlPAY0W+BTCWXDkse5IZirQa79Ib1W105ia2cMc7aLiN7AC9v2DM+QUcGBO+0L4bfy6ZBSqK1VG+H9yEEFqOdQ2AJMG/p/W1jbHHbauJVeKnAH+dP+ywDltGPmZUrzV/nRMDd20C4uNENLYLXonffSFdmWHtpK450BRYaZSZgnufyGtk4ACwrqOorV4CfMB6bLUwBRAMeomEKsax7cD6Ipy+zNFv/trSh9gSN7NLisoX1Noo/b2M+U5Tubc2inhTQ0psGotftzmXuRaYLbBTDxZ6MZ2tZRew4qk0aVkWBA+Qujmz//pEYPy4Ttz8TkgAcdc2ud/lfbTV1PpCXiCi/TFUgiywaBxEWB6mKKtQ5BnMZbJx+Gx9NV9r9fWKBIXWt3ij6Zi54FSAGIcpV+RVzX0T81hLlZh+A6Sy3Oc5ipeCnOOt68c69jwM76/Vhj9njOfCkjhVeCIEQb5ZQBGooNP2SGj7UCl2HrX6gb/iR7JNeNiqVPDX3UPsP1RYlwCNi3QGbMd+6HRBvBmutoan4gpZza60d4f6Qr4v87qbemj8yqmVVWCY76kNAC6NuuXsMCt2L6Py/zgdmeFdCxHLSqa8Q+Y4R+AYNSSS+wC/f9UusNwAY9bS3F1HjMtrx8OGWCrZiW2N1igR447HNbLST9/CQWjVBV0672AM+G+BeA0pekIFVdY2tOieK1IMrMr9ewmHpINk49L8PO1+hwi1gcNILH0w/7vRT3bqiqupY41tDIV07mDwu3o/57lUWKsqZ66IcEpOCfl1IEy+zMx26g1a1qKpvL64wFhRdd/3yHKcNSJMcFMr+cgUx7IEXnFVu3HwXWJ+kILfVmidDwa6hO2ZHzBpOtA/LrNkvfB1fod1jN4FelL4CcR7vvP0n9z5E3UHGrdg8d3b2ycIyjn52e9xrr7J2GSR5Cq4guKrMmQc4trdfZTiCsAI+nwO5rsYJSFkSx1G1SjqzSSvt6Ef5ZjzUjkG7mu1kK+uZIBK/Pb96nYm/5RTaFI31CyirXp8/1hvxqPZveEQK8XBo5LmwJKWAe2vDKwJpEOfd9Srm1Nvv/exE7oR4IFtEnvlnrfs1hNO12VN93/axeqwWmOBvVEqZtV427YVTYA6/BTg5sS18saQzoJQEq3iVnsPiSjEkj5snRYrANl8zfj2A9F0Wp1z1nhIDjw2wRX3grQ+qaXFMJpXCmlnkV3L+FqfqTWYr49Ej9G7wOXUjIOLFeLqeF394j7EE2lms1qcPspTaxYYplDjtFh6dt2+B/hCIIX5YIZ1jDcsuc6mHnUrLR1C+yXztfNCx+pnWUFrDltt7rDuUsiRNiwJ5zPS8+XcRCzNc6z03Rtmh4d1pgZ1z2Zoc+NQXmi3ILWqSU09b8ypCP9foqwOto/4jKLVRDI/QwKTK+rVykyHqXOx2IMQyT6Fld85r377FKvRo09p+ubjyWZzfp0DXZQ4JOFkfeyG6eP8o4aKzxAohfgjhx/VskicAmeiebUvJ7HWha0fL4e7JWD6Nln4mroGKPGp1ujHPvrVmM6uc5UfVNXXw3Nd9qVXZcp49Hr2CQrHQmGLzS4wk7jgARfykj+KGVvvj8lUGs4DGMa9l09uKa3jwt3uRl8EEPAqJv2UIPQBI3u1Wgj5cocjgB1pCAaBSJ6ARc74EayisDpzl8+ReAVmFCVuNnVSO6Z48P4WyjhO8KIpOOQfRqBAsr6P6n0pLRXmc8speogGblPP2agR3nWwDYy7lpBvmCsY8KnmTJ9IfbvKBe+3rnkfdW20sjNoNEv3XwYqCaBa/dud0GP2wPLNQXPEgLsWLeBamX9WSGSJzfGZVyAHOzBWaC6rHIcLenftkMa5A5I/+HgMrutC9pjuQ/46tUkdgSj99q78uOdXkNdqIkFKjhIOp6Zlk0CyVpN31U3CqPVbDAQCxFK0F30cpTpieebxwfooYKN8VRzzKvE6PXLveY0hsK2fw6tJMbtwLQKq4FweMouMdUC/vVP3zvoD/lbhqmtdO/fjh7tRhueoHEi4P4Lyq06AxHEnrQxdL4U3UjiKcg4CgkQ0KR+7onk5RkAexR1CFcWA+TE38RZwnBrlYSF/ZcoeQikmPqcfzNCT6o2iMCE5ppIz1tMM8iP2whg0CcxUo8h1D3x5Msy8uys8bj1nybmyQnF12lnmaC5afzpOpn4r38OanAJR5CciNeA7OLS+ERwjJZSjx6oZpsItdOPPS608X5s47VbucF32tfP89un8hni8MA4qxjD/GKKeQT8fHTGTypC66MXrCh8kbH3qf1trcEVzEX6fp0WX7JTU1U9uKTYjf59C6JuWZexbPbDiv8IA9zEU5hUW6fAzbJE3RIVxxjPHJAxLmqizYif4ol7RaBE6A+pAba+OymSFfVyloyimEWFFGfBsHmPFhKC6azCkTWnEOhVbYp0G979kujgXk7wvDNXMgnK72x6ZKbsrcQO+OE0lbWTGrx9THqPl/nStHwxW7v/68g3Cfb/kw1wyld3tQkPDea6xdPc/i8kUGcTaPVb6QAVQHrXowFzjICycm27Y3QYeaBRQ6fGW0LRdqS8WM4uFZw+9FAJaN/yPZoQJtL7BlYvNBNUKDMv2N9Mxrt8bEJSnbwp08VQxnAaiS6bVlqDQ+UVaG3Gm7kg/AdIsm163ydt9wDXxmLjvQuflC7b4YFPZ9oDL2MTA72EzESNg1tl0+ODJubrR1MGeZkKxWzEYnSHGTe3GIdmPIoidgy3CffjkQ2BXMHjgZAOqlgm9JkKevAmUXixBFkMvsrjRAVbhs9Kk0OU0CUyuS4dLX9z052aeS/XQ8wSD3DOIHRsIdujizV6mdfli6VPIS5WC3+QZznYgLWvt8sy8lQMTdXth/Kuhi7zwdhzmLLgzleOJvhwDiiIU6DxF2DBlH1K1oZ8qsQ+mcebjNNaqNgdp5y96BHUVsLR7fcWCesDzWr0chEGzMaZ2LqvnFvZxFXTFw+nWrvFNS76ar1O4FQb1CO8HTWOseCZdXpWr3NCIMcCs93B8avqv2cBvNi0EVhGK6OlN8ZnWQlOLQYKBiuWGIeIcWQUjLs6LBpLNL+1UXCCLzDy3xBuE0ZYQWCUKr4OZy8VRfM3DPcPIe6UR9v42VYQhYdi1DIe/nsVa/sfK6UuOT8jfLU+kWr/vgerrDO0RY5TzBVxSeuEGHTskbcn7n26IcONHdcJqfpHEVQDk4Dw+tObIlTvfuaGn4CkCtYq2MHAAysXilzUgGbXFoaJzgWfsTHpHdlSbYCroPzsvJ8G5jHnl/Y3Udc45fq36Y4uA5CGBWF70bbN8uECjfQc9OEopZgv+nPnBNeUhq36BvQqEgzmv2EOAR8e/fZvMtJaInBeEk3RX7QWu9Nm1/e9LYixZHq1XpafdP5ZpP27b4wxsdwW2tuH4gxH00HoobTzt3K5CoKMFheN0PMfnqDetAT97l/Tdd75Sz1vEEDNqswRzCbfstCNKY4sYjk9H0qM9wn+qeMlDaXlFpm9WueKYoOVqrnL6LoYyQ3pGHjgubVp958FUr2fRAKrqR6a31QkwOi2JupS6095NG5XFGfz9fmhZYyGjoXdoz7cAUeI81j1QxT0Wm+JoyaOq1geqZTtppssYq4HH/4vFjZgg+UrixUd7sulK0+SRpSy2MHqiOINHCK1YZGWdvI1b9UbbP2CKkCPFEIBaNuGUjtvuXHbNAfcYO3cnQKOIz5xEeGExN+8kzlt/RCH01isazSigfdEbGBOwKHImE3oTrkcZHGM9zHvcntgDK7M1YGB+nCwV3qJ9o01jcgzQbg1A6z4GBaIguDk/hJ0+nFdgL1btyOuD0+eqA619qcHtxkSw2tUbzDY2Hgfm/ZVngtiDjWkgwIkgdXT9jCm8+paMebnAWzslzZiQx7X4O4zWdar2UnkNrQGz03/hDpZLXg3eahpsESMaqZTm0j09wkNwxi62ulthBTjfT/Boz2l0Fa7K8CyNQ2EBeGdUnAXE1ObrPa76ShUg/SWVXLszr+OuzEhIXyo1Jr7BPUNpQaMLiFE7bQtakF73HjPZhXdxIf9xQzoq4/k9rrZ10aRZTviSW+0kTUk5iwYNDTh1QFhE6orcGCrVCXN+ChGCCGchWIrWWKSnvJYDer6N7e6LF+t8rBHSApy6OMIVa8Oi+0YglUe3W1UHNkPXkTEriKVY7TLYgYoW9F85L+p0vldbqYFhW+ZSv2vI7jUPNpscWZMfq6FV1AiGHPMUY2vujPsnRY7cNbhOtsZMIbs53QIbHg/Iw9NT7D4TtwFGhZ4TDbb8nM/ow7Sbb/2h0FENQQHvVQ671uJ3AV1FDg4S8RlqVTmowN7ivD8Z8HX8Onk82eRgCMveV4VJM4Q/xdBb+tnfW+8GKwkadE/zbzMB77V3Q5tG/BeeLtRWRBvRwgb9JgHVhtT4ONfloZ60ptU2Mj86SAzvFFrjGTw6Bkut+eQZv31zdNN3krGBDeGlwqRo7V7DpNxuDLUBhQ4mBXPZ8ccH+rtfahr8U9Re0MJExlam1AxTOFczvlukb5uFbgwmemmoN65fO9neI19f/RG8y27IQPsztAUd2bsJ5vtv7BAyI+HsUQb/grfhShucXL8jlo1+MsE2Qivc5jC3i8W1V5EF/+OJXoPp3EQ9+A0vg1XXEzjTj6Gd4bHc64m8d01Zh9AMs07GRnepVvw8TVBTNvzbZ7Tydgt1XHH9cTu7YUl6pIEVBuNgTxF7CBnnkGstjSmfCwAs/YYZ1DEvqR9dXL/j1LRwS9m1C8BffszvBnOmhGnz0RuPbQe5AxbtZYgSeQLrMSIoJMw+5CFplmcr6AxrprZO4VK5f6OteeI/MWFGJDKA0VvfOHWrHj9DFiBUEbqK1798GBvz75Vt0ZaU4Od1PyOTlGxOvRGgGyj9AieDNwFZ9e7xcLU50ZCHyPM4cSLBCpl226Mr6ysI8iEcQFlGbNpw1H9MZl0dnRT65cSzYigNFCMQpQYbNnOvBZ9WUw740Pbj6J/Y8fQbL69NMituMVVxgxcyqY+Ci8I6BgKcbKJrxvjQ0FvdXHPNrjJwVKB61b24qrgr+kzQTR7lZVmF0RJ2UA5qWagyBSDEZgjd1fsTxMGgp1381F1WIeC3kHtwoLkHXovGd9bBIES4tHgkaAWUdKoPI7mkxUeH346r2hLmJ4AjHSoE62djL5belIAEd2RFFSq/E4JLh9ZbWT5Cbo4BNBryJnwP+OVdbdZK+xzboeY0UHHtqM+gFP4AAPqSb13rZYLEcsSx+M9r0snHvHSzrucy1hSPo4GQ8/uG8c1tmMF1b/QOjHdTi0P+1P+CbItoO+YHMeNWz9k/JNQj1QlwzDYZtE2cRZerrpwtQDdBpZ3/pp+fsgMV1Kfnsp9E5bpBLWQBmQadDpmCfGNCAD2cYMHhUw2DjdWoPlERMnU4DIGQfuzy38BAkhYIqI72sJiQ2Q83wkK94AK1wxaa9m7a++JfCowlgxpG8WRkEwYCRg9bJB4+U7NIKanBOVRCeSyUcWK+lm5KQ8xzUKw704xMR0QP+Q9FTY+GmWIz8zh0P2rvlUZXQ7RLbNKc8/3Kfe+MBFtr/B2qnbworFW1fY5iJTTic7CsKZD/+KmaaOWMBzvADIt5qIf8d9dQZqtmBw+PAIVl0vXlCiwdmgn6UCSaGBPqqx1zOt82I6d9YK1jNCE9aE3QKTGEeILnuFJVT6fKmyBM3q4JbmIyeqDyIatQ49K6l+BPljKoiLNTF9B+bH/4AZtYR39t4WqXtA2uPUnI3cKYM3SxSV5lWFD8ZF36F0czYBZe6oVr024N1nr91xQ4yxslXJmRwUDjiVsysYcWEslIqP8uC9iNGWzPtC3I+gXXqfSvyVzoa6iSnJFpPQ6klfHkD9mV+tlx4ORcz9DE2JPIfut+ahg/is4mAF3pa7S0N0JHHUi2H4vOZdqLEwtNjEoCc/fZs/CHVxCqUdLqVd+AcBjEZeu3rUQoA5CnPbOSd7VpRSUv7NHghmoJYOYGN3QTmbmneuTuYUsphq5kODrLbtlFlPKsf/jltf1mX7MdqIhJbqEvb0jcUEOXl1pSUu047fo0Y7i7kRrM1giaoEMk2pfbxz51TZUW8DgFJIVryEf6vytkz5nOnPAkxSOkLueTUz7aXMIWqALarCRs6BFtGU+E4yZP7WCmKffznTbFQAEj7uxwCQA2o4mMwGByc3o0t8qm9xYeyHQkN1qBAqFDVGY1fJNHUh6s2tvgQWcPNhwKtopVP08tyEhWxcEa6fU3+IjmUKWZMzLUEE19o5VxcO/d27p/OvHKzmQO/bGO3+ohcqSVCkvJHIX079/Gl+cmI2AoMm+pNSh0N/6lRFZp63CeUr/gECgFe/vKFx88hrUR/fmv9sMuoUu8mBDADQzdZgvCZoZo2RIQZ13kYUcrMUvlbrRlDdA++9NLr557b9T6bMctDZEGiBZNU17Ut37jvUw1jCBeNl9DAKiN75zED2Xhj40GiIY+FzJE6Rv3q0VCsLN/PWjrTByCImPkI9U4ncp5GrddMn2HvxLf4JUWyEq1A2RTGxBxxwwMR7XRddRPi/XQC5kKs0Ya/eIf7WoYAWLE0AJ6IQZ7NwRlQBc7QZ0VzAFvtbk9MwHCns2zwf6eS5Q1YE6miKGLZjNYN9Oe8Zf985QMbutK3mOD2IsWQbMeKb4mHc4hKVvRXZyHGmFwoMtnBcv7us6RF+YwLZdt+gy/sgqYDIIJFA5JgVJJaH936anf8r/oMptsHz9BrQNFciqhDPIaqRaY58SLKgL0DNBibhmOovzcrYIzmhqJmTFY8hVmOUwV3l0gAdiKVw6r2iEJhz69RuOnv8LpUZLpfrAprSX5COKyqEqXYV6uQh18XJimh6MCbCx6bXhsl4Dv7u9T4KOSV1SnW90WjoUM8U3A4RCGbrkUatA+yO2NBWEVu6L2fGr1gM2wvMf/A/SSS96D2kTh/9EtfXgpQoO/ubRvhVnVJXpPB+0LrGcCypjUlsefC5Qzw+YfIRIrNlTJGTAozwgMbxEOvEGlrZ4xJ/+rGLJ2KaV0M6/EIl341rwJmLCcw58B230heZv49L1MRZKVXP2o2EHX32OjHb4+ZZL66iW7RbpsdHFbS1xkWoB4VMaRQ4NW5afiamiYgwq0JEkyaiVNx2QbYH3jL7ZdEk1+aDM/QKZwmmbdFcTpJ1MG8Fa9z8OPfmgxpTXXZayQLb6JvLjfQKO1qX9Yuumj2oqlM6+53qfpWLVbISgwuG96nE60kz5szdfkGopAcBwSRz6G1bRD9sT5TgXICkw3VJ88Idh4WthW0H8YyR85x7FRcfSfnr6dspHD7sJssJSpvGztQmofXNdvTyicFR3TG7TCRZOkU8+OuoXzn0Z9KaDVNhk42cxp8rk7n90AcyEdWAdQ4bObO9Kawu8dKKL8mLkkqDY+Eib/bzmunyCB0EbnWUFRjgJs3CPDNCeHmKqYyo8OdTyYX+qbJcBPIIbW1RVNrF0pbcPVXaULjg7OjiMGS5ltYsEDmiPkvRw8X66wVJYslzRsJ8wFwz+NScWwh2oknHvlupgEEEOZThiEsDdGE+4FPMRdBznb+akpbnQFhsmHQrsx94KgvMy0xl5s8Pnn9Ue9EUZYOPIglbWLOwFQ80LB3mZ0YJi54PywXCvHK58uR+Got9VAncyX1+EwpVO+Ta6yG5Je0CdanMoUo+1MnPQOf94Sp0gc+nTKhg/vb6a/E+ojUBF/hmrVnX++9hFkW7RI+WdKaTjhxFXq78hLl0v8WD2VHor7OH9+nAqbFYbSoYucODLmdK2KfkwYDrDoAeTvnQWFxUA0/DQcvs4BN9GSfVHiO1ttSU7U3vFvoiXXDl6va2zNNJWwPstHGC251FrLc/otwAFLlu5oF3b754ioVHCkgXZVVSxQ4Bjwjjav9Bq1ehznp1maiiZeyAyCscn2DhqEB5PB/E0qlHDSKMNHrZHmHkUH9EloNkGrWn+DUurblk5VyiXgFzdYG2L+sZKUF7zel/kSM/OFz5j8/5nlqQIfDJhBwe/Be+tlerwRFFCh3lUFvwbW+zyTG/Gzcwro4HVT4ZQkJiLuJEZ61yOyR8tbQDAqE8f1deJPGKxg6+itS6yqnqBvhP08LqNuSqOfthxjcU3X53kKYu3YneFzVi6cwUs3s1IUy0r7xMVPEh3KizMko8LNADDT9GA+AoJaHrVp/PKKjnIuibkpPMnZvDM44t9fGtf4Zue98uhzoNN9YFLjbtkFIyy1qmx4ytmTazwRW0jNGmo257RwPhkhSofclmYeTMBKehUFiA/izg/B5VGb9OZ1YB4qFg5qKbKk+9euWqqyqWJkqcT8B46o/1tedLxPhOOGAVZXk/ZqWi+bhpF/UvhbnmV8sY+qzSromN98GlP6+AzX+OZ/zVaXS9lai/w6bGnX/liHye8pQDBCRmJAqN4tDfVioyPcecgE2GUh47fuMkRAK2FSqDpqoMvGd97EAWY3aRDa9wIWKfRWrnkkf+tiUVAnvL04NuP6RgRUU9mYclJbAAZ0hEtaYXzLCm5iPchvxd6RplxnynrOZeNZ5M7WqOQwuOCM+LThMO9EYQFLcBpQAn4wvUWXP2lcnJqqq1z0dhXMCL9/h8Gd5QMKld2SytnCahU8QvnTQ43QP/afaBynS7ZY4W800/sdWuXPD0/FwI21+VyRsznvMVBKUZ9TOtf2QenhprszEzFgc3djQC6Fut37u3+fNTP2BAUrYTTzdT/v5QtYXDtp3EXjA9seLqyjU5m0FepNEacU4lMPa0YU/X4Muw8bxXFBmNXq0Pku85sgstAIb910C5XhecbgvPZt9tnftpDVvaL3ctLz+SHjWGfWo4iSSE1YIpIK3Z0gDrBH+s46jsWWNMhuICS6mXZ9fLI2YFKgNqFHY9Gl62amhnt0G3Y3dGgH4xtFUSwQUX189sCJSR7oP6/DaRlw9qESyby6EzlnnLSWnwOIYFXFC0oWg93K43ZHb27VpKMFvmqBG1xPgwzZRvJ7r8RWpCWzSpVoq8opwvv/H2juwCt66G6Oaf6SI6AmcV7kdpGV44IOIk1u4usUeLDkAlRvHuQyoSH8SG468De1+lmIG6fcTla2sirQbZRGAYvVxFTR6G3iaetdWJ3VsdWRHz3NMjTDjxNynNNDCXBCjweYIraRe9cwZTZeyYDbZdBarnUHZGU+pv2yuqMo33J1TTw6SJ41tVIsVIfCLoHGsaTUJE4CuA3OfGRg7XOudBfdAhhYQhwziWFgNC8hKyLy8TwSaqJ5HN0Yofsq30JW54N56mCPZ0YXOTrJ0bQtbnucgZDkMGbRYpPLInN6uvtPr0td5ZBNLD1cR34x3yF59X2Mkpnww5hCnsLKyaPfX3I5kNusYlCqrvK0g/3PJznPvrNV6HuO71kvTTTn8ypXw/NTvD+LqBVQnKaaetAS+cr0yFuzXgKngJh8vqzZn9ffh3Nm46Q7CMjE9DZpyIZ1B/5hPkpgUCD5cOMEBUIelYaV4FcUUuEd2wzKVguaSg1c21b0x3lt29AIDAjWhmeC/tLuFfev9wSrATquC3b8OH0LIjm9d2XQPGMv3Jw25yqgopW4UAbbmELyAZ/2/yLz6p0dYx53yhzr9lylv2agzWniCnuuntK0J2YHKcg5gyKWObmnzYA/XqEG/Om08evjEWJAbShKCM7X6EBEKdNXNe6kU3BNtHgWXlWQfo3wMOMHVnjp6KV9IQ2TJUL6xf6/aJT3FF3ojRnRlmH7K2bP2c4c23rGAnHg9ExQGk0AeB8Jb2NwZEUh3YfuCewar1yBWsk12ehuXuZrU/u853/RYvs1RghBfMULncChnUye6S7HlMr3n6dkS5aFsfftmpXHhUEFRr+2L+qLLYn5wNWotu42UpVuzfo2RgPv0VEuGfFj/fFLu3xu3tnQp3ptY6EBJZzhlWquBGZ2pdDx1rubCU3/6t9wd3dbFrc10WN//6k7pFt82DBRnJcbV4GVMsD99p1tbLsUYvlRxk2n/OpVW9rOZSuKbBaA5iJ0j+hCXw2r6O69AlgV5qoRCZe+v/Yxq74DOum4kuRVoyI4iWPDh0HD9otl8WVagDd4md/yTrGg26ZGVoFjZvjtHIGNskNuSFpJr9v0Cb7KjbyQmnIF2fpJQiCnc/cFEqGH7xCaK/Z6pjk6IrjWD2tvxjaUPcHQH279m1aN9poI+g2G37jpjJFJi2JJA2DJGRWub5z5qnKPBETNTFImL1RQTS7V+F4kF2FLgQ1O25kGuXnyiNgwfl9GNEfRvvEmDSjD56AkhJPKQ11ypmYz6N6VDyBl43093Oqv0qxFHDrWh6ECTo1Takx/8h2giMh8rz4woBI6gTsrqX1bmJ+5CLiEiaU0OnJQsMCuuahKgY8QcuTmFFR9Be/XBvR+t3VmW/mP7ju7kBnSofWSqHmVGpQ+Mlr76jStvKy0/NofouSiWKnHh/jq/i7S8weofL33Mzb+D9sKyb+q10k7Kjkd6hSATMsvuBrzPuSNLZ9uoStIeOPJp0uSh+xjJNLMknEr9vcXORJ1Hjjp2mxaHEO2JRIXad+zqhpAKp95NSx+F2icaoXbGC1SD5P83l9mGTT632GVCENmoPhnLf18+c31aXpGKUbM7LrMYgExncdltXGw3SJQl25Tk0GcwJodd69KQdC+rCwRhZ6Ts/FepM4e8K+dD1CwAtZA75Zx/e4REcBJcggLMvDNqMoB/xp4/FgJfv1y1s2PIaf3zHk17lke/HuthT7IeJWxMC8Zyjy0JmIWD0eoBaYHvnr7bmd36fADl9uXc5DqcHULgwTVyib3L6JD7GDAGKhfAtANI/WbjXHJDV1viLxTAIOL0MfU2Z7JjgRhzm45OhrgMPkhtWeLLLAFWkL8zhwNgjS2fI7OnP5JrDbMGFAxlhljMeH7vdwYOOWsEQQztTWevIW9ouol1yC4d4DTZM85BX9wEGeKLKzRDHjlOeKEngd+am6wH0cQs/OgotlWM5uxmRq0SEo10oxb5nwDuFSby8d2O3SvZ1HIYpIl7RPqPiJQToW7QlNXRfTtXbjnGF09XsuVh9VGSSDa8ysRQiI8tPeIUjm40wnCYGWyxyfYHdxRVJCs7DNKXXtisplLdDyHKKpv+5xcBxa4QvCslt0wbJcVj7katJQd55hrmH145F4C4b6SJbJ8g65Gw1rNhccqZvrD7J6mJlZ5ONUbneAhFtNgtW32wG4jPUveqizpKAtHuRNEFf5vHWxm4XtIfhg/Om1VggMtAQIaT4ah1CbpkG91XjuirUKg7/G7BLcEYCZe/aCbkGo33C3tGjglXgiZpS61DXFPsFo75jeNnKOevegmYSaoLTQXT/RO5C/mPl2Gs7ewDqxDZDUoAKOLN0UAZrbJcVADOWElVOtDziYOkhG+k0L8MpWZszjVs+qubsvT/UP69YVpwtuXSghRG/B1085yCDy+trfv4DUQ9Ze1hv777Dh8HSigwbpSvyDBAtsIV0br0FObp4b3vWdhW4lQYLVF6g556VIV6EfmWCjDgOQJXYX//CdS4ohR1JbPEwHri9ikWwI2LS1DmdIwazPs3zOSEYJJwUsdNpNmnhoBt++bcW7gR4dM4kCJSP+RG0UPzhuYCltpkERUBQWxPpugAzylTsq4XkBEZteNXbIoVeKMmIG5zucuWst/xeRSSqV4VOLEYz2AhHWWQwSpvgE3IUB0orkCcAJWFjBTnY8agJahsdpGVxi+YKGXOSPpJbw2c7X/9nF7ycQ0EPRFUJHqplTgo+h2KXokighnBUQMhTEcUnWoUuTAN4jZgkAruNi8ahxd1pg7vPXm22xLBLr1EX9g+0QDMEg60sDrNzHqy3FlbKtD2ZP05hqA3FQAeDCgDEU3kiK2B068b8w1iuXmstRi/FaYzDKRRg0BHBW/llLijqyYeg9X3IxBVCU6/lPK0r5/Jk+69IsE5QagPOHz7ahQ1FbtzmsUZx9zalpt1vHX7gJxf9SJOgwYjxGZa3Zz7XvKLGOOa5f/BbTh6YNOywBbtj+XYvAWyNIto+rxbriAp+Cjii0cnRUFNu139eXnhULM/T22U98wR5HvdeznEMd00OVAw78HYSMXMzMtVW01buKBLGINjGDQSni1uMRaZ4pGtY3+/WH8+FLmX7qTCkWpGyysyOUcJfSU6qM6vL7zEBVBykUkmmTrx3L/MVT46ojuwlYUzm09MgwjrzfVzLyHhM7fyjwkGwHn3kY5kLNOpqIpFueq9QKIWZVV9WSFqGeBZRozKq3kCJn9M8q249GRN+PkaS+VVtryLQwPqP4Vf3pbEri394o5BTphbaspDuxkNJsbOyT3CqZvPKDr/gAEcWdWEOXfLJqkxHl5PQz3kX1zE0Cwho20YU5Q5Ar+GeXRSgoSPRkBZvdVgiyf3Ze+o7dJoWdCbdZimnmUCe9h1U5YFTewJ1kq4du39ZeLzzMb9EMKfiUDzsy4PCZ44s0lk16TF4v+kPRPu3CD4Aiyxs9SDNSZCWfWsULPa9e3fuPpOeXpL6/xN4iKqUGvMx+BzW/BC0gsHK5MhBp5LPdsB0csxBBG6M5uj558Bo8O1+VtR0pbVLI3bssoeCEMVVlUZ6ocv8/0cfO8Cs7aBfy/nUHUM8NJc9IlT3bSiBG8Fzzr5zR1xU7ojSjaqZcLrgjdVcHoyiePykBZT3vBTdZcCHHsg/NvnRraWb/3YtayIVC/UESWouFz1+OlPpszORvFKNKzSesLGgvjN/gVyLVkZ/JDRRHmt0fzXR6u33eBOuswYhJU2xW6RnZNAK6lFr7SDwHBYbXbjUXbShEmXsNjtXCjKiDceAri8TMujrPohZVGSgA2u2y3JQaskPkmPqyIoj4B16/AppPmq93jsy3Zr1N65g0bNuJj0J3tEGLzCRGs25dCPJHU59k6j4TdcLAWTHft9vafVmgdrxzArxotR7ICi5oH0KU1o7Q9twFMr8MgBfwEcZxQgW5cbRApl5L3MTbfCMoQEfVBUvIYbxmwtNZswRGnaDv71D0VOB5xK2AOV2IkSprjOod3rXQoWPzMWT0zKm18M5o9/URxTQ0s0UYRuaUUDflNRn8ADRgqyTS4JXyqgCmFxu8zPoF/x3a4sgnbITa4LNRJ5q5swmghpk6BPyLHKHgzMUDNs2PI69H6iKolFQ2FoKjohqabP+Z0ozUk1xpGCfwnKj9RAZ4LxobTrWE+dpmRXO5grFJwRwuigFB6vWKYX9Ls30D4cSssOL1YhKykSxeSD3Z0biFFXRxohJ6GqimyQwlT8Yt1fHgdRt8m3bguhHShu/pv+LiSvoRmn+SR+2Mw5iGCJf7KlI5VX+zIXBLuTThe7hCdaZLIOFyZyd5IwPS9AK7+zIIgG4SKW0LKR7FXEKP+1wVdMmwpJp8A1dPIoxUamrZBgRcQMSRJ/LGBCLiwcEnrzbEXaO3oDZumv/zcDvrnR2432MBi43Cd83kD3847DrcxZrYeaQM/x1pMfZyB3JHJMkMTpmfjgsdFlbuasuYKKuGaq6AhBlzGdheLmvmGN6PIoAeGb/lYXat3NJJPTsbcRnMx4hymEP4tUOUcbg3kPsY6tveb0681y5eBlwkk0XnP6j0cI4atxB6K//d5QPc1l2chMi3WVRiGb1gSsPF/xV9QzJlfFVWIbUllB7rfYgGg/X/AWPztiSHVoq1H9NTqprC5UlRv5Aaoz6eaym4BL3JcEpOB6Y+UfZCt2qEaU9Wdqlipz4ZwIiUTodxESWAeKQxaQWgXLITidtoyZdgX2JqC3VD8tDtJUGubVizgTmKhDKwb4FmiNq/3v7eN1JvAnAwT925EZc7nqgZIOESYNe09d6fn8Za9kt+qL8lr/1OHCJ9uUQTvqKOcsX7p7gE4mf7kQUhmzBspN+wJD6we8oZqVvgP6KC9xfdaqvDDZa65ppcjCgZ3YncL4IKrorSRql3IbE8fgIY3/wka7+e8PxOJveWNGJCmmzv2qrlb532wT5qGs0kLLOOpY6nCQuhzfYBwI4434pjtPdyCJlAROdL7N5fxcdYPTjljAhH/GwNhdd14RxR1Lo1EzYeAqBvnOJY7mu89IdRRbToDzHaZ2Oiitl19T1KDgjApPuF276sKwc/3YKlRBOJjuRPyOEP0Wkxq3jW9dxIyY6rr2JsXmRQrVWNC/d28rpRHsAqqDBeG6YnDFeJLo1aK5p2pJfQFzX/FOsj+f/LDDOZHcq2LNL/hu8Sz/x0n8U53fTaAm3LLfUY6KgG8hyARRtNoBCpE00fOerzxqNMV9JMfnQ4YUU45cXMKI1asSs1DnPWHqXeR9/JTXQEEwNVrKzwwMOZxTGjIShR67h0OzeTiJcxr6azaGZgY2U7hqzimmLaFuOOGG/ykOX+nsqokLK/NHFjCTbQNnwfDyJyjeW4admcn0t5VYDnDedx+/4aZBk4vOgpTVtswklkdUTBRRKyHcmrETa8ZMdJ3Qu7+jYsPDxndwxeS6qhNuVHIEURsbK4oQO7jpV7jBWXK8gYwl66Oqe/7w8mNwL8vuhybpLbXMz1GW6mvMP25YtRzPxY7XpLPCzXiGUtbqyZ7S+Xzk82/WHoPg01MqFkfh3aBoKVh8BvhVdXoYWpKMPs8zOx8dO3El4eZXkwaeDi2xpRgf+6wOEqXRfHkJCVLwCOpVlrkn8D4vzwcZfiOSHok8dTeO+sn3xIks2coruRjL1JBb13xQFzgWLRCzePiVxrVj5rSnmvO6paB9i330gPALlrd1C0xFInpIU0DlR2uJ+8mYuN/B0kz5016NPdZkcDMLJUKR0s7QJby7Exnxgp3ytFbvoiQMG3t/y9gubpc5DuN1UjH571Q8uFwkhn7Bp28D+YTtFdqc4JPY0VShF0jdL1+9DT8yV0KnVaJUYX4d96M5zwGSSj8fcWu6jAX1QILC9GDYK5frK61RKLQx1DRy60uKKFmGfkmbuMeROUha+U6Hvq/0M00Dy6hZAzui1MZ0iT0jUzcGSiFF1Uwf8jQrggMEfG5L72hJtBXpY99a/MWLR1c23KIYRxAOHPjoTKeqypustLZ5Xyvkh/tDQfOPafBl78Db+rJ9ZbZxD3I+8uLNuyrDEhiZmJT7Py9jC8YBIqM2ZmKTSLF1/J5P7DToXVJcwdL/ykwVm1/1OkHbEZUkZYtIfffjBHpHEW94w5SpfsFWW3/cfQBCXFDlT70x/Y/hPVuBNUgp7aUAvqrQo8/IYUeRnEe1kTBK8Lp6pKDhoUtL60gRcEdXE+Mj+iCenzigxSjd8O2MbUu41GKvyUvJxqvSaStTgePzG4/IQQ4CmmfEYIA8xQC+pBIJq8T2lqoT8pGDPki7vJnIA+ZRYDpDYxp0Rdff14WS11k6x9FjcXrxOD1llr10sxYGOZan9zxvcwqX2e/8ZqQDZllFGpKpwUm02AhJhnnoNk8DE5V6mIy/FFQXVLPtTwbJIp3ewWC9v6GDMN+sQiLf4D5vmv8Ib3cXBpAV0kHk9Ypvt5mUy9ivmiOk0VKOQ3VUUaipRpbHlCHk6PRY+Dfo+SkPQZtGd1FvPT58lA48WDMceJ9cSfIdpqwwER+eT15x2lkdQJmoduKKvZsvDljbpZ84aGfx4itTPaeEnq2lbydJBHJAOsV0lbzyw76kRMSykYgQBYyh/7fItQZ0PF+++BPmzfO392hSmszQBc+XVOomeQW6rkCr3K23fJTyyJl+D2Uc+4esZzIeL8qPGFUTMkkJPmdkDWz8ek+LZaAsmcoZLW4R7CVErvwTVZq3RipmWK/EqbnKPVrrE2qQ5X9ABVf1CPuanf0owM8drpFhXeVVzl/WdzUlopfGpu1mca9ThR+eHK95iDrLVL9QjB8B62Z3s/fuztrdBXKnMpyqiRtaFOLU5Q0YsJ3/GUA8RmTtcK2FttSG1+tPRHmj+yhX5Yj8QCfgIxk3TKyTPTysJUoqOXJY415Z6BI3/R5KYj/XmuQVbvdGUt3Ue4C/wgbmXdcszy7clZjwOQMd1ANIeuqeAX9+BlTlEY+PQgvNrh6h75dUBgJbl6FMFoNBL9ITYw6IoIZY19KcCaJGLdOUUiX2AB5iVoLTvPPFmXGCkHWH58ubYwOt6A8GJB0dhWzxuFJCpiG33sLAPx18aInCtuOv0aRBTgO7GeOIp9dX1il/UHurRu/TXdb93/LUqRT3woUcuuLTs3FxGnQxkd9bmPHEXk1PQjrzWM4+Si478nlvDYC9trzgNxx/rJTg/u0Ktd8l7Zp0DKjGU4jDnnFY9gy5WuT3sbV3WeEth7pF4N2ppccv997zwyt/6fGy9Thq7ZorK740qkD4/k/eMayeWR/L1x9AbKK3zmDZmNI/fjG2MKg7xfVNlHi8J3xr+4gJBQxMqcYwMAyZaIz8Q25zZ0kO0nCHWTExBdoW08fcqnTMS662nvpb3NYf2pEPerH2NjNSgT3iAIFpEXFZ2h7uXbL3lsBGafGmbd9wSaY87YsqCDeFVcRinKqTXJLCOYtUeQIjVb6toPn+KkCazaxm2C7aJ7k+fre6e+1fqNxSRW+g0LxxgOS/b8X1mvZrJF3LMjExsuiuiyJw8bIhuW2bsVccu8ePWssCSY0SIfWBNkvebZhOv4yG357XPzvXTboLqM/kYVGnrimGQUusRTFPmBkYdOgexG03T9pIP97wzYd3CwbBmbUkMeIyNYvQubKqSmTZlg7bdFi/XT8kBKs4gaIO5Z/0g4Fl8FznqnCscVnNw+qXhRIBFFZ8Du3ZxfuLLC41kCRl+cZgUsGtu4hmzCwDgvV8i3tLgvCp2cqcyrwMtaIa1LgSq0/4RMuzKbKqVwOx7KZmr/rlr3mJ7QuFTH+mTPSBoGkl3MwWYMAMjAzTxtiq2aIxEz++RhSjWxfR85wPOixCMRg/M4CF3D5p9cZKggkXI8RQytqD4K/Dg8FrqosbyKpgA+hochNAXRfZdw6jBjZm5kJBOphc5HBo+og7U80e3e/MOyIuPNUiBLMeYOlawyJGxv5uLJnUe4G9zvPCiWyaFbrLWqN2ehOaOFMkreTxzwxQytb4Y6HymgqNtEvG3BoqHR8GLsQyLDXJ+lZtwOiU4Vq4Xp/t6jZKAnIA8ZMy7kVC0grNDlS7YKnWNH0LpFNA1OWrge9gew2dT4pvCUfIerVxp3nrL27iu/+KHMcPj6EtT9iQdq0hbQUXbNbuTZDa/Ike4KB30QngKvLLAqdtWbFfQHZAwO4c1Exxi4x6UqxTwBN/rwm5resCnOctDMpZXCPsFlKIxVLKkn659sR9a4zUtmcTR71Dr2oGChTppDdt42BWz0ipg567fKfkS24GZAwl/dBLXEbL0d/TCuV48lELcUc0kaZwdHayFeXxJlHrz5MEKfN632OPvzW7riAx8OMIHwesQHw9uqvtU45OoV61FRReNGAWp/bMhZ7IbiDFvNejp594Xt4nHkDzNzBHcn4CFf1KniNUk875bf1c00Guu2o2UOe7rPAFcamAYBvmqYvi8lpZwzyEGT7J0w1mcugMwcT8Nno/UJIuoOQW5JXc/TTfERfCU6T8LA83kPmg0OdfnHGPimBfxmXZSJHASm1kX1J1CJKbkAW96p4IoIu1Qr2p3mzpb6yYzY0gOHvXBexMlCvkKFZoTu1lEy/UKe+JGdIRksvcNGldwKP3LOav72ajbU14odOzFGon3py30gaRtUTuqkNVJYvxcRKmDJ3/jYpA+PijrfOV2CNcW2pl7saYtzixfg8E1fgurOv3jUdR5Nltqg6P8AnxIQKMa/i9PKDATQEsVHO9GI2nrDwB2pwHriYrMlzYkETfncKJbYyR/LLdtdgqkvmShsrDMiNcUs17bemDyQAUzTuDwbq1o4FY/I8V/cP/tuFbR8puhI6AL5Sf8HiVn/12xWCZbltX9DRPggi8fOtQIkqE8WOWDB7PUJH59qGbXxaq3NTv30tCNrRWE8ubfKGaiOWMdGlk8QiG2nFHL1X8htT1tK0gBdOh3W8TnLfWbVNzuqo3UJsyTb167T5PvnrO/z92/eakNp5Hd1aDE0yzfkum2x4Jn85GOxDQarSPVTd/eS44pvwHnsKfFek7VGiS0XXom4H1BV2/27lXyyyiuMPWRIcHeTyp5wLjkyNAxXcShfEBxgdmLkioDefLsaKfmSchpXUpVqGPT8qIDpbBZbubRaKK1NXTr7qHWpj9pZSob9ZV48gTK3YN1d/7MEuM3H3q/4avJ/J9ZIxsdwBtd2UUbsXjMEe7KcKo25zuUbSpNUQIVLEmjDr+7Aw8vDHIrApmDQg4uMvwYqfvemhqrvoVIezh+hFElPOvd65E7ei48cq495fJdKUn7xMql2y4K9BA0EXHWFE9Z6tK4UQxS4TnusCHvcs8qTX9mgrbjmjmKKDMPTc8J2kEG4j+GN+VIKai7TWR+tEfwt45S7QSLYaGIxLq9dQoVooOcwx9t0HunaWAWObo9mFk7QvhEWt4A6YkWuH4lDQinpX7VXZCCoa25fPPhOvNqo+xzXALCP3KbRGIZJfATJ+vM+8vbRNd64uc6bAig1CfsKV/vdFrjGNQ5CUOZRhadrm7X4HFwbIjwh+yYOZXLPn8zdrlDiK9A6+wWKRXyrYsg/He8z86ZMU3FLa13JRxXajE3bffL9yAlnuYwEkE5hwJFCDJG4vUTiImusWVmIy3ov541v0+Gl5/NAKN+QM/LLFZkIGkOAwR1Z+VUOPE9sKDekORyth2l8vdQxebcks3VjH4ENb+NWdDYvxt2HT01nZIVGcluZ9HrS2WpC5Rlh7qzQDgr6mHnMaN0SnXzGmIiSr3TdggHqIB9JkOEbgRhISEPLLk26gMUmh6BjhLpXD6P1k6tsOW2Nl9ymVbUfbKsNq6DFP4DPEhdUazThrqt/yYRqoH6uoRZokxJ3JCJbLSvMDOJ4nAQyFqvAU0MfinwQ9DAElvbWl27bCPXkjmkECzpMU4sDiN/YLBAe2MFafZdrndhZzew+HTnSsK3cw7TWeRwIEfwdC6LJVGJoy7GmCn9ez89or2yYxuJl7xVB+vHej/GyVxSJQhCY655iXthpira0QpYaOqlYymNDlHmxy2p3KAkDHC4MzwTcH9jHAgZ7CJtgYID2IUk0PNqGseq5gLWZ6Rw9D0gjwPrL1EA7gHv748Rufkh/bX1FzfbAP63UgxTQ70qnglydDGH1KeGbdRIMTJkqS6Ib2Fr4/fIP+sT0wPwYzAKK7tFnPCEMJCSU+HkISdf2j1IhwJ8lRktajoBD6akAgrqN4/xQtlkdLUnznn/dNhIj3wUDPUbWQ7dx6dyoF0ZeTjta0Ngbw7ZQWHdJLyWeMkjJI8AGt3gjJ0tlJjK5A0n7V4XzJpss3umlb4vrUJXCycE2V+HxJAfbaJSN5RmwlOcYLzro/EK7kvZjYCIJdUtgRvl/r9teldXcLQLkTezxLB78z0CJcL+SOL+JiBaEcZc2vrNriZkHUaSk5mRTwAU8iCKydQbOQioPVzEQ9+8bgIe29YhlEMv8HrbVSmvEwkjTS97Ko1dFgYKPolB0XYVYI3VHTtF+de49nrTtP9Ed5J8XmzXZrPUKUDuc4DEcwKrFcboMeuueUQbtsb1yYvI1RrYaV79qod168YJP/eDuD2ZoB+s7I+Fd/dTkWzFgiThbts5VVH2NMnsHc4DLBxaap237XI4fPNFlJMRiSIiWF6ATGjv9Jwd6NDNYC+aDYgNidkjY0L1UQbT2E8aGium1kqOy5kQarKUhy3AnS65BaAIiQkbZMDAW2VtiAvabsh9za+wO5GjwPIZo8gMNKo3JrVG1eg1upY1VTjE3tcl0ycPX2hL9hVbdNzWOi29rlP/h1c+jr5DYsTPjQzOOSYsGYeYByTAsYlV/Rs5/yIxWJXF0WTIP4+Mr1dSJ/AQRbAQ55ve9nPnQLvPlji6n/1WVK9d2SZ6Wlm1ysqBRx0c998D5KZBUvEjtRe08aH4KNar92qYQyasClsmRYWLa/nOH6wQsKt5y5A09UdODlz7JnrXmTXWuTDWkXf2O7JIT0fGtcMzmwDzrla9tTCvXw6+2lKyVL7sZmVpKkDQjvnfjIK28CM/hB8pQCo42BrqjqdLPb+XyURbiymC/nCoA/2yo8MSRBU2KlSSsYe6uCKsMw7i5vNfxJN/O6i+TCx9APnxBfc/McAE8pRuvRWn65gbAD64L1ToTtYGTG2Bkp/wfCnZwhxovLQ/wXndM9Gro5Xc6sgMq/sburcIYXXiwh0tOsVDky7eq3WM8hUVdnENFbYToAcKEt7GOtuYrlfuoiUnsrkqlFbsfQJtQ7bRbeC0wlBnnSLUFslQ/wq6zsB6aInz4jiNCsD/qCNHDBhmpVpEFDrH6J6lsI8VFOhwdMsN7AaeuaqqTSc0QqveIoKXI+A3KxNLUdQb6g1jM2rliDHSvINoOYwFdnIU+G4WS1Ho1uRZn/QEPfeFWLeZ7RxjZvI6k1qOLBcHqTn1ppRkPjFbnqEe4/rgt+8BOgBG2qRVWtw8UIvp8smvP6xTwDU2CSvFRjDO1NCpNc37OV9K7Sl+8ZfKbmhzLThJDuoY+OTKkAN3wO2rNgCyRkKqbPebZpc8UtTLXR7/aJq9fmHAvuOjWKPZYhhMLtvmqoZSgWTLjEIn08luVhbpzW+zNlz/+ZqJ13LktvB8MOlJVZ9GdT1Z8QjPHRruUjqmXCFvbJIgiiZKyucydnTQPIaQvqQmXYldQJHvEGYJqBT4pPKXo0yn2I0zVepjwxwY4ePCBQAwszBgo2eHcsxgYlrqKg3sxT2hxdnKzGj0AK6haXF50fyXfzKeQMhRxEgfLssFlP1/pC1xxfbWrKTV0pmf81aoE7BhvmCgWeBYyjfPKN05cHtp7qpV+ZcrIErjhEthZ6BXRbLy+8l2e+WI40XIeuUxsKqR7Oa3InpcLqtzTsc+MMKeZqt0hUa0/0HlFkfAPN1Jns+7OHZIsk5mECa11cxl42GxyvmLv57ZrQLGhv4y0df0Y4U2cg24o4WtNQG/gz5D7rOwyZvwrtV9ApWMHA4eqp31/T2grdyR1l36jYFLFBwIEK4RpiRx1VNTAo4MkCUxBKZFCh+avjzRZZ89M3aVW6YhyehZ1eZqhYOpoKb56iM7BrSMZh7E/mrMBOCau4gLEpjmStuK8rEGu4uXXVzsMa0pU0+241c0ky0AIt5ernqG90Ay1ts/3YvsApdYlRHF9J6wkhV8bokuedA+Lh8CJbldFTO70vr2BZm7h5omy5SupI+nYKUGhCmo4fLg/taqPdO+Qzs6v7/Ww9mHo5hXnwvzuDI12agRQNV/mvHf80KdPhM8K/8pq3XRcf+ieo8DYsIEAYRsEBDQiiDbW0FOZzhT7hxelLlmjNfIvFNtvcyVJfmFjFU4wUzGmNM3MMEwONjl3LxLBpiFj6T2CaVdRs0vYG+19WoAqcU7HCgTKr+wGki6Vn6bFO8hlCSyEbAbaTVbn4pT8Q66Ukuz2dZzk7LN7X7mjNB25zpLhsXTbEP7NJ8tyvM9qt0PbG5qWIODwmH4edNJ450klfj+i6skSqRqOtO5Y91dyhZsYTJ1MMxzl8K0q2q5987iPSk6FrJBSjNzgbDurw4hNRGzcJzA/cltoD3Au7Upu6g/5cr760c7eSie0s9f5pB1Amr6UCmoSYGBtwio9uNRFWLrcLkWK4VZCmzHB1X8SgACudwXiGLSd5mrNacfB0LF11/0PFDwhvg6knup5HF1toWJ69iZ14v5sHGggU1ljbzWlWbQte6wVE1jHDe5ZcX62YvTOUvvHTurZMMjCNLEzRZN7Nv6SbWLCsa9sWncZJrds0C1RrpimJdbq+sSpHcF79bc0ypuHjVEWZJT/E63r6ZLUqG0Gkzbs4dwKWiHDv3KXKL2Sk6HdAlIEq2k6aln32vnytuQxE9Kx4ek8fZ5L4REzFJgGkysof6h1B7WreVGfmLTwEuAwDdh9osdCxjyE4IYV71GpQXH1jkKbC4MPX8SpwuNmhp/4pCN4CPfet8ez7Q0TVIL19tKxNOS4vnRrkoYJ+RvSFEB7MZ0Qzxvms9sG3mHdD3HyUKg5Qn9GMQ8mpjW9tf47PyTlNVH8BBLwhNwQC7Bf9vH6nXPnx1aGczbkrbydtUIcLrIdxJboXrqViBkVAqMajuRYXbXAQX04mjNGKcWlh8iEFsqwO8L5gUOySGaGEAfqOS5BHAR7LDHaxXrQ5ntPptc4G6RAVS35Gz5+q9dGYFqNpbn+/7eplZ/U8yfWht2roK1qwDf8iYL7BlKh1vFy4FT82lel0wjuuThI06X6YpL3fJAXx66hvTkLLyvi83WYce3YfvTKI0jPpxOfkjp3+hjIWzwyyi7vFqt0/HSxFEgi9sy+hXX540aXBw6by1HjLJ1fjfqRxDwWUqLCuv+HviViGQMkPKl/gqnHcN+01uvzA3qTZ819ot9aKmW3nKGpuJEw2vYhjFp9Yg1gZSu3gItbyG2OmnDdJcD5XSYM4KOFPFbqAY49N1Z2ir/jZdAUvW7eFtfvTZtQPEtnLDjF4AJGww+vzoWr9de+iZkKbRrXf9lNj9DuegPOfDokLT100UHTHd3Pt73ZRg2rZfEdN1APzrPbwMbshd52d69JFN73BV4RgvT2Ftqv/x8523bYrABQJyfHZztkMEKYkHdEeh/57Q3wTPylzL2aqmGpy4Zu2WlHEYZzeKKMDUKcxpt1Ttw4zgvDkFlS2QSVamTI/nT0gGlNWSUbI6wvw/79VWbJyuMnptil1gvp1k42wzpCatTV+8w+P0rvD2xyXog623jRefLtzMz8vzab3vXbn3boiPE7eCb8weunkF9k6MHYDN5EzTjUviH3EvtYvjIcjCw/QUjPBtsQDrNAusEpoD79lqgsyVkM5bbw6+nDcgYNfqmXRGjiFxC1eH4jl4eZ6N+yiimwBGsa+oNBRVv/0Pa5NmqoIW0BCxvDE+vdgOCHsJHhT0cntmTxtwK0M0jHr9/sZAd/zOIA0grHZ82ImaI9Gd3NSBW24+yptGF5W5p8+z5/eDa8oxowSd27CcZ4Nhw3Jc+28QsCJUNetw0FyvkvGpqSljPa0pbKztaloRAlTyvx0TwWO0ApTxkYjXI/1+LxpVITaGWAMlW6y4QIEGsz1UwmRf7QBPN+jwwv0h79lBq9uyYmbJKvF7rk4jn3XqR/+roLIK4KBGgfJTPLfdYkU8b/9shWItP+eh/daCjMEeQQjvuE6rDaeIvdm1+iP1WsilATG+dHp6PMOmnxrSepw6pfrEenskkqpcZ0dA/Kl5FlU20ZbRneG1pbH/G5287wR6r6EyFBJ9IsRcAelEMtUFoJbBZHS1eZyjg97HrieVqT4IgX+IgmXAMkqO1ecJb5yr28J7LiYgb6wiE2OLM9hTpohIn5zZTlBEGiJODL0+D7/Z9htVTNN4ODrpJ6xzpNJE7fk1wMqYrdpkft2di6Imu9oXCG8BDsYgEUGUEqlBzxBL6XkCXaRYImeMr1HDC1v5KeeCI3cA+xdeCdcgV/JPB7puJr3ndQ+uJbDykiofcQy0suruKkwtR0YU/xwxtek141g1eHjBBeE/YHnllv9JiK7DWe7eyKaOy9kOHORN+BaMsm/h5r8ovJCznvzNaJYhBb12yj3xhsUA8TCmbmnZS6tyu91U/dnyW6d+PwBW6FMmc/AVFV98cke3rfD30ZHMqjn5K3xdHXLRK1V7zXQADLVSwddgXgmQei/hOFuqV0uIMq/SJN38ohANaUwP/e2/fdOCPoam4mj8G9Cx3DLumCaoM6HR0bdmzZwMHjDzUx/CpP7m7uKLeQrem3h7hxLpGD/avd4ZMkyO2SfbkA4kZkDHpgIWfbYWMDGc7OMi/VZ7dz4/430yF/GFjApSFfGA8Jk8b3afOTRPXTd4xnA6qGSq8NKkS3n6lKBFO9UHUCT63ntSKe47dgNPakSSH5N9s3fWRO3hZbwPfD9YRWscXy3CsL05w81htwKAYyVwiMBW7quTCBPgVeeBRRskJzH0UzlhTIxd9wieCeK+jOYaslVcEsouAtje7R06VUPVlEI7l7dXUZND4XmgEQfIPYNDkb7sfjw7K7gJRDjEtu10NKfU59flZZD1edw6NhHNLDvf7LmdlFscHs+DAYzay6F73SWGsj+wGjT4KE8PmcyzdTSNRRntVQqajYjCTFcuYk8MykeAAQ9g3oRomvwhg8EvC2pGKKTDcK+//Evv7fIm79T4LXuVSStjSvLwLGukoWz/1YNhDiGheUZ74aXCgEnbZjkLPnR8Ox/PwLaT3G+Pp4J23RKq18uHVsOchS5VDsnaA0IRv5KIiqymN7s85wxdrseyOQtUekC38wXqy6bsDuP/5BCP08isffKA+WdFUrUrqqzGJXAW6CM27IqS0RFNPfHWt5d7pl9p7CeDFlqba0XD+DsS0LH4l/wGR93SEjYWGiocTR+JuD5aZzm5heqx/hDwl4r63S/mwh41kMscmLCNn/pWtfQVDz0PhZ3TNXnfIq8gE20dCRttZ/dc1YtXrwvdIutC7x1gRUbL5XIUkZv3iL9vBGeJ4tem1Cdpc9hq+ZxENCxXfXDYcmd8eLDSGO8/9o0X/x62T0k2zvdtj9uvvYeHo/Os8+7AMKYSM8Hz9BXopR3XIN4fDo3ctG9k1tPgI9rUnfveNYzRUdYXmIVSkowpkMmJFiQikT5S67Tfohb+NoGdwOojPgF85ChSCcv3hg5EaIGpJlfqgC2OFWHzc6golgZ/tBkNdXiPvtkjwIGdqcD+VSm44AtKYqMI7TTTgQfLTpEeZRAYzAKZ7SFZ1dTUQxwx6+Cqa1KgYj9OYJfCCnaSN84GzyoO3gOqtxSDWfbg9TWDSDRFxNMe8kq9ZUYL277aw7cTUhU5TG27PeyXryXaeuJSK1L757Lt11SOso2El+H8xT0ofguOBYzO6uZlnSbRq5T29UExrHEwPBpCw+jtCrTl71PZJXXNe3+m2C/f0cvYltUxM7xgAkfSV61ScnOLEGf8kiLQTd2vNNmKfZn2c6DRxXzSWZIoKSYcYHZeI4BblyMUyWfPusdogJwBkmuedMP+f8QBGbIkPN3MslMHBiAgFKILyYY2AwAU5VY2ObEEyvumocK9Tw6nKSqoiNDFSAiub0oRQsarGQUu340S4QOi3gnd3ZsXwJkon0ZKwyWB3PcFP9kc7MGBYjLPrkCUn+WexD5vfRa4CQBE6OuYYYq5d0ghR6F0K9d/y6rMedqmnZx+Ad1sEBKRhoJl+1G+l662b6PsaMv+UY1Yrsu7RpQrDqw1dX6YJv3/iAlhhSAPUcnK6kU03ydQ9X9XXWPQJ1StW0t3pQZaDDBxO1xE7dW/x+VGnGfgo3TR8zRl7oCY5sjYoivi3DBMm1+omeyK2Nye59tUZeUrkeSsROdBYQR5hfNGmHYyY82IQEFb7LstuK+4DfgwNTErkDXo2skc21pkW8tOw8QmaxwkhYpip3YmZ9Amjj9A6unKjmpuqsNB7C9rtTcXZ6wrmnMR8yPl+D8RbEHXT8XHNPyfwVHmQev3qolfV1OgO9G8TLaQgiMeEwzqDRoDemSH7uH4i6lrHJ64KcX8ADyQFAjCvDCD/sT0OGskUCkH3ETMwc1XOig2ZVEFfdMqF7qo8gglyfavw84yaE2AFUBiAFFUN3yqMSymejXf4Rg6TygQ4F48ytFxiOjSuLvtBRzbVT8ZkFyXHUs0X+vcOEOb0Q4/y0WZX66ea0A0WQsxccZZuQUvyYjnI1UAc2Oxh7l1M1ZJDF0mc1U1Yn/KG9PG+FYrwy1yDfW/D/dMgtERZJSxtnDtDGbxOfrdhubqMevkEzyxS2qO281SFFc/WpddzMglaTVDjCuzJR+SQ4rfg9vFHKMYZvcbEWScwNvadzYMfbUQvcbQofd0F9Zf3sNPHbqNc9NVV1i4SPy+ulM3Dhz9dxag4z+NJfMJOU7rxmyORaroEfgqFVXRfmy6Qc4pr0nCk1aNfDviz61MZeKVAIP2IGJJZTjqKgPWO1B7hEYpVO4+Kcb9kp524rlTC4GasUnzqgpgNQGTJ7V8aNyCGUhusgIsskfhMONtFnPkfaTpzlB39aJIfWosP2q0/la03ZXS6YqeDOLJVwt95vk1pZLB6UgAlbFpjVxSxJgIPXncP6PYw6s5tqPGYpT6okQkA/WGb9n1+lYK4iCdkQJfXl5VdyDY9SDCQoQwGNnaaoP9WtsQRnAR6udQfakINP8v+YPATLYbwMJAXC3Ii/zMfjS+FrF4p14553lyYvwfH3YTMHgUjiLXZ7AKco87KdqrNQ79uaSSZ6083CsmKDgpAzyv6BZfcaLb7udOa5M33GA2OzP9+QfY2+Yk1JiLACIFs+AGCqGZ6A+jzdgW8Rz9dC088aAkS6UVvw9YhQjNm6aXTpPz8W5/qaFW6kh5ph4fu/cH4yPaAocdzA2jTF58651s+uq2EatBTrnx7jcJ7/8KIX1l4ClrIK/1uFLsQFtsFl06ar8on9IEnojr9OTzD7xuKkvNlPwpkEt0fNnS9fj+BfHiTrva6ZDKfEEH7AsQ/aY/yei5ebpFJ+YlRRuOa3iBFtd9jvI3sxNR84BzcTOpI0ef7+VXSEUnq9UZxTntIkZ24eOoxHmtzUidHYew55d8IfAjB8HOE3TFEY5Yh8tQUPDsDqdQs1G+BpyonU5DbTgIwwkb8gUHKMOtCUiGNAtDruBjPpXE6qZNCjRO4YDV7XuHxZwG0mPYe5iF3klD7Mt+46YcFzQItmJ7psIvm1PR3qsMAnmokZQ8+my57ZmdN3fQQ1Ow0VE+j1OSaRS93Cdir3fjMEplkru+1ZX10blGNOdE1Kwk3QhXGo8Sl90XA/KJQDw7lSb9vBnfHFTEysVpyGPcElRubrWx3rzeIAgxFDspgiXVboTfO0lJTIRDjFHxz5ZO/OjEb7rJk9ZELN852UA4cwf3SB0akLCAq73F9uzB7FAzv6mHiG3zxo57oePLM9NaMyZdpZKiOsfdx8EB+J4qZnhYNehtSoKRphnMTb79o1RuNbCd5AAz6sZaa88cjSey+8ooX5JVIUPwg3uqOvesaGcgM6KDd1I0gYHiLicghGvKsdouWhCVa+sMvKNFxqdVcBKDmLdFEvAmb1MYsGSjXPYxeHwi4Uiu+f8AAw1QSHTHUDyaGXfggLLSKSd3p1K4AxxR5/+Mg+ZV0YY9EQgOUOTjJQ2XzQk5KBjYjy8t1DY1j50dCKEACELHb4DAsApMYtPSaPcLWTtE4xr9RDEqEkQnpg/pRjTCuuCwBSrwTDipRt0xdEXUltS7Z9C9K3yRbWbY6iGCdddRaoIbni2+RJKVuaODLQhMubg5Qk3xT+/Q3DTLMtbl+sPni6PQVUdtrwumALcQkx0ZrCiRUBXRy69UKy6v5mh+kDvGeQ2RD+M8Pl/TsFI1pvSnFCX3WeIez/LR5yGvG3zU0lsbrFRKj291owVnYTUVWacsOHizsWA0jvXnC0lTkCmumWHquRXpDwXyfZnpdLW0fZvgOe/c6KnzpXdLidAearwmI4K4owsmkjS4rAiwRTK+ZQize5xqb1Hs3uXeEqmYmhz0SHt7uxp9CDlwrio0D37GHB7baSuwUKkUc7jhrKUd/m0eNDvcUnnipVWJ0q6mMCZPVI+akuxG3Vxx13DZV6xEq4POuywVUfnQomMKQnPEPTvDk6d965IFzb3M9Z4Zmz42K7fLSLdfnETN8dHDl0IyymbzQSfZAnMXnImT46LbQbppKBwJ4v9m6cSn77zn3UbLz9JXiGPA4V+gWYlI7SZaHktX6MjzqkonAmkzp1zGz/FBvfHFOptdPCSJCsW/ffMpGhuyPU/4dvJB1TJWbwRwwiKDc/jm98IlntuR3U4/8PTzBrvPHFoSQYZI5mxPtGz7iWtWnhARbGVCFRDupeTwLGH+yYf8R7RFOpSIRAod7ygytkaQiqgLlI+owc95v51Pe8eNSaXrkHuXXILOwvm84uRDC9lX6EAnbjl5thBzTU30IDjwo4x3wNFP3xkSDfYgd1GNN9w9Knl/+9khLV8hB3n0WSqfJJL+7QLHBLrmqxb1mLzgC+rWPAa1M3j99xLzSEGPDEH+xKcdMr9N1AmupuGHTMdi4etg23D0OObyP3thG0klzQBpZbmQ01MyvGAu4f7osDNYqTjpzAddsK+GYbG3aYAQuozmYOcFOtEpAZxIwUkLjIbpPf8rQS5dliFH4zotFGejtJeCcS5alrY8dQ3TaXtF4TuLa8ad3FAKgCd2Gq3Harl8oDXzY/gsdieHvdkNzLVJAn0wXS1XzcSTqy/5l2Och6ixIVZKdNCQM4oGZC9eaOBgPRImz4bnZj0nkEko+DmRs5f2pi3Ll1SjU1B6cHQ4lwn585WJS+EkcN5osDub4GB9fKoNQDBJvp/l7DMewSyD2xAQ7pKkZpkHfMPGC7RJNNS7bzgEheLqamcBq19kUlNFGCGrjQgRjkVI5BKW1OeK2leJVJ+j1d20QwGt9Oe7IgfPPPxmIyngTXV4eEREUP23c3bWuVea2l/ih4Ep6//EVFd0EJaWbAy/8upFTajQQBafA8qGvxlJwie1OYXOXhA7JJcI+RCY3RVz1vECD0OWdVebOxxRlFbJ5WCmeiaNJniCji8eKhwujaTKBCvWhYyyacfOj+9/cF1rr0QoGMsWTXnOM6qgBb6WJexUAoksCQDPT0Zs0HjWYvi0k2vOY+Mvsb9mVaLd8Ff61UT8/pVuNy2Bv5sUC55Ws87XdPvIf7QBhq60Dm1wb36dGv7f+dv5KDtUEy2WIJdvFzbqF+YX9ujC/iTRzTWyAXJwxeHe1qakUdOFeeftT2rRj/8YZo+tUi6QKKhX+OuVASvCaqFdK+WJrTFndC5k6WUk9tQJGYYm/PoGT/Y/ER5kfltzr+HKXI5CClnkHCdFv9FX1HNq+rcv80lLGtQ3+NAqoZJmuFQj2Rc7sg7O7wO3Rp/KslhxJwY5eLJNyfSDZvSkCfGB/MJE97lF2IoOQzlza877tcfFQ0/qk9+AJxJByLiNuhvjxZz4PJsYzSK9UZARaedTWYSOMNuZGEIuJtjRqbwDEjm5sLCat84OP0+TtBbDn0tJ5RYLap4lBs+t8RQ7v59tcRwJm1+vJ3Kk9tZhWjoVfmaC6GBGfNjoMJtaki3rKzt+z12Efwd/RmHbiqALYcittox4zF7fJ/KqanxeNqYCVs20O0bneMzaf4/+/jLLs8WA00ZfX1M7XMSc3y1xxt1TXYKXQBi1p7UwqKFo9NbRizt8H3WEFRcEZ06xH0SvTZIcQQZoHuoJm5/8yrz4+b2IB+REfaDzEO5QhsAnr4N1sM7qcLH5yWXQC81UiicZisQOaPrQSrX4P5xndXj+ZPUHHPeMz+0L1zO9obqO6yei1SYZCv3ii4UKhPShhEmzSxlyhD1/DQSKQI/o3j3RmEq7FmiImX/WAKFq3WOgYLS+LjgNJ+sYyi/Vau/leWDaBj84P7aJuSwE54DaHYhxtV4oV/aJZkDJCaHRfB9fmcLAFy9VS/Wyr38FJpXcQB2Q3PX0qq8+SKoHjPUTVLR5aBNHkk3hoWWFVcPMHJvQ/rIrzY4ZTgaNsuBM0ImC88b7N/Hpjr2vAfdGBBVuUAQ9k/ZtVXPwfKVILKG3f03cv3p+4FvQjTXbHMhaQxLbHwX4GCc/a5hNHxXC/jWQT0Kfj9AKJDQmSxhaTGYRUfBD/PjXL46imdZjwUGyvOSr8iyD/SCCLXjYf4LCGIGYIYxpeVpOeLovhm5RxR4Li1Gt5TXI0eM5937/hqawgVP/+QM0d30ogb6rC6INH4qkkllLwMnkigHwSBK8vWTYTPVxkgJJs6RzenUGaw2KAFxPboOpEugZUiZGhIq7gs2stOtgZatJdwXJ5gwr9YY2dGcoAXYBuiTOnxBrc6W375Ixv5ll5ThL2Wqv6iOspWKcZg/92yOrwHzP7ahOe9bgMDHpXr/OSvki48U8ICHeEDkEAvmQcmepzIJsD/eMMlll3qcVk8Ym/CMEABVl9kzUaZ2puwTLBJfx/Afix7WHvttyl11ss8Fn6U/7bHCsEDwiKsA5gIudJdvSxpbYrPLuFv/3UMYZCQ6FgZUIRiKHS625Q504vBvfy9fSWfrqXjxOQpU9cFSuNZNAjI8yWytq5q9b8V3gCogBILmjqvM4n/v+cvJ64OE6nqFVVHDY3vSfp5IB66d+Z+k8p6wgNLyBi+HN6RqdR5wfRNw1A7Dh6+wDw1l1jf/K4+MTeua2ADbBbIFA08ZzHGep0oeGlISzoeY6r0x9bTXsN9mnO026qmV0SnQbU61qxyagNHCJB++SvdOd2cx4pfmGbA7GH2DYeQq8FmnplyB2CywxssDwcdCZ00IlP4TYTpa0PJuzg+dkmf7MhhMSvqbx0SKoo3TKWlQbcTutnUm6HU6hHkAC7XphlMukFlxhiApmZAMLm6thyJv+e46sc+Rn4NigpWqeSNGiZJDJEa4rudVD8DofTBYzCXFzcn5Vfg4j8548RdbEKCz4Lif+7k+7osSot+w1my6LCAiCw66lqjKYqiTIrS2fXLiBpkSNXx+96ufPxKUSsPofiLF0MtbOTDWXzr+2gpBc+1b/IISRREOoviQayGwJ9nld0xuiW3P7/e0z0wXeHsVDtCD4s8UldvoJOr/wW+0SWDYau/l7cBFGFJWWK0EIOpvh5g/F3a81gMfaujhJc4C2oDeuKrl+fuwxQp3cDzDg/OOkeBP24lEQGyBKZbVklDyoaMqNHasvSfJ64pRwJhGqwx9slERSgpE3MO779kyVeLkUEZjCggbIIY4SWxbjCe6RevEuggYZdPuMBrj3Dwqv3bchxN3KWREeVqI1ne+VptmSLkMXgMDgCZnq5SNM9oQ/QVNQylTLXeGSU2Tui6R0rl2u5/ae+4jnluE9n67BVnSwNeW0LiugN7D7VNYUIwHJHFF9GJ3myJ/LYyDMrxta9ONed7Oe4jZyp9OKarLkVIYZnO7B8sjJ8SPtc/S/p4xduVv8ako0eXBG7mKNABKTRU8zRZtp4kU/lb6jTWdx3CBSQESlmeI3+SPir5DDQeO7u5eItOHg5uAo5ypbJzz2oyA1AlA4TBsh3kve5GmKUpIKT/X1i7cRumpn2EHFVmDbyVyaq/qJ7fgJChxnjJGOS8+SvEczVKYiUixl9dmEmX5GukPEIFahJGiZnvKZ3zA4D5RgOv1HsACSs/qSqJlgG0Ip95gMROfX8uHWon5yk79hAivULx/YGFfO3UI/XUmjSqJl0FDpyv0r0RYcvrLccG4YPMfaiIrlfrDubSwUUGFjdeCZBnnXHQ3ojBiwc4QTTjUtQLt/Qo7Ypg/tA5kSx66pmcKJoThHbTPLTrHN9CI81btkEKVfY5n+1bguhfxO5K+8ZfnWRhDfieZVyjstuOEbnZnmVT2WxwK/brBwNaMlIsG3WQQR1LUu1Bfe4pho2nXx2wEhPm8bl4WprjDuV8+bErPZWv0PVCCyFwKo3E/wS1lTVAKnmIihnpTF/euwdsjVDGK+TQtE45Slr5McRifU9jg29DP4qkQL/djE1tsFZ6kMFFpxvZ9HHuom8pUD+X/GzbKtvnFibXM6obL41sg5bJLtctzTaFxsJItFIWl1k1bjy62o6mUaqo/QWBYmLO+LwBQ+g4M1/zkl2Tqk/3EGpKgTOhOM19RfpfyK7ObqZV17443gVtafJf22TfLkZQj45A7aUSJTULADm1G/a+N2h+T8IY17xZGksA4px21uIKdwa8MUiBoALEtjv0UtlSr+G9ZQ+h/XaETOewwYV721Tx7o8NYtOy/kIiYStMw8hMH/zIsczciON8FgFWM6LXuYO1wdsyPKEKdG4Wnn3zI28ypNhHw0r4HBiy45ZvnYCwD+sZWcSBKqIZbyGhgJ7IWCZwQktZfGg9P/wZI+q2zan6jxbt2B866edVO+KJ6K55REabvTEPLQST77DK8KoePwujRiJSUrrTxebis/OOZqyShj05dwUVXz4miChESdAbQuc3xDZt2Vze5NL5lQzYPpxlABg9ddWb8hzRJTBsKbtH5AGiD30JpQnDHPU4jH980IC56VPqfUWfdkPPUOKKZgqpi/KaBxETcUFr0FBM663zldtlKHIAWPjUBgxPcWPWFgP+mgGCYWqb8V2pLzwoMS8ow31cCRCUYjMoX8Zdm+EG1d2rW/5Ht6ut3ExssMXzcF+hfokk4oclRyZ/URo+n6CsDsrBKYFxJnBZS/rTnVjqVRBF+fC8yDoGmpB1qsRiX+PLKTq9TdJDyFwBNJccv9Y65Nkwi/XYcaOG3ItCJAU7eyVsnQ02B0dN5rLmh0+7DyPnR1/0zY7k2GVBlCeHxsFOxcDEbtZ4DBINTM1ye48doIrhUhhwU7TogWd0LYC65CJO9rv3q4KyShypFpKcYuuK13gC8YCWZoQhnMKP338xt1Sriwv46u7f/Ptokexp8EFanWXrL2RCiJQXpXbsC5F2oN7rTeE9Sg3RhfQTwgirqMoeLPxbb1U1fCZFLDvG88zgJwrymhGUwHY3B081GnN3/hXsXF9pGLz5gVxqrDMfTbbD3GY9mSRZAn9ipeLuQYgUN59Oh3zRdJCTwTZekDJ2j0OqFg9fHNfzW9esEwe0+8l+S49ZFjSWt/S/Xo08LWxwzE1IsnxQPDYHAmDMgJMUyNhz6pBJwoNk8L8MR+CsmICRLTyE3YNO3KwoYUbId1wI68jaHwap6O6vKK/AlPNwph9veVT9FoEor0Yrfct8qthCb5fCspTEjyH4Ypd9V9TW58+YLUHT7ZDY1te5HFuI4nuExM8H6Gz3WqyHrLQNlv2669lzQbtLDL9vsYLyjFe+YlmNYDwkq928kOEBKPYqafqJhNAOi4ha0b0T5XNcxH2b4lHRifcmvShds/q7xgVnDK/njjR74S6nXgQpjEKOb7iU8eTuEU9i6k4aPZrQHRqmNUmpDvsJ/cF7roZlw3vEriRbS7EBDDJJ8KuwVKXl+6GZQO2zyZMCFMW5CzmImSpTQdoM7nyo21PjAwuzS38hpDHV7PdO1c0tObh3elzw2hab5PUPMvtUmqLTlUx+TBFyNHnD81Qm2OWqiKBBlrXhrdZxQ2AIgAx+A0Ii5jCTm37S9sYPA0oYZypV/b/XLVXfbZ2ugDGMsUphqEoDDrJ2idd1eaZBcp2nB3X2N4tsWqJ7kXpAWS9YZbuR9yTI/lNTOVP7P/o8qBsrTaVMFauZC2fo6y77K/hsoAupJYPHAu3q0MKhVRRm8loJAZT7ZpGsYH/1Hct4MvvnP4BRA98axPpCsL0Cf8GedFFRz8ko3nmnfk+/mx4iR0TldvMi6iTIw+qUMoXF/Gvzgv45DKeG5SYcr2O6jka4tDikQUXnTTYYwjNME/pGRIEZugxHyuvdagAfO28B8jLNduI4gfTptGZVcKd5XCzqyclkyfVC3A4fdvB2Zg6UVmDRBzFgQIrBPHflXgFPKdM80FMaoS+R8iPWweM/T8di5HKvqt4+oJiD890wN68ggm6P5Safi0OZBLuUdraj9+kgWA9mHvaz06JE+njPHnBL/GbfobKEPeFp/xQof8ySqG4XBPnnIi6O2lBx4Gs7BvUCwO3HcDzQfhTsWBGpPK8Fk6j1KTdNjB/1wLGP11Cuxz+tClNhwdN9vH+Xcj4gCMQ7mtZ+0poIU1HWgMiw9D0vhvPUZkzn1gMRhENo5u+RV1FiKKfPPY1+B6MylHfZTiIVUvy3a5QJvzvR0IpVUTay8i78pddebu+hKacZ5glWCgWamHmp89xfRW7yv0P9LOUlprnhZGNAiEQ8cHa3/hHbyIMUAdNXo95sEC1cJrebMATjydfOxj6FQy2yXb0s0ANEbN21cJ02qqmR1+PQ2KTC/8P92Yf+JnIgvC9SBPOEM0WiGatb8Y6Wma0+YiDQt7Ua2YVENTd91zj09DNoEuInDi1Snf8La19j+aYThRfhX9pzCjXJAxHM+bKG4bajgrjxcNw356Rs0EUwarR12L4C6o7yhzbee012zAv3sG3NnEuyxxwnllGfZZ+8XnH5l0/lz5+FTAs5Q/0OcAcQQmoSB11PVqpcjeiAeeVPY98o6Adoh1FgBP6qUGANlUjyo/BqEdiHMyNb2nqqZ/6zBvZAE8DJZR9TdH6PmdfPgrN40v7aHAD+kuVHHX93uWB2RwauagcCiTkF6/i5Xq02+rteRh0eZ8KuThER+gVoVvzCrepSq0W1uOXb5ed9vfaMCc1/p7jY+upA0bl9mKpKS/VDI1FH2nz+MeG8syVA7Yt4LSOVYNAs1O72UhjUjC6BK3SFBEravmyAD7k7fweejKEZSjHEv1Cv1RHOwww6TPBb1kYF0TW3GMSq+y9LS438F3wcCqpJjzMy50mc2amcEGXEUod2WbR7ProcqK7mFlL3rrvCvOvhw0TO6b35iwT6tJ/8BM8VxX1odkhhmJDUMKaqk9/HRlLVOU5BbNM8fwU633S4HmTdj3drQllvac5kglxXnNfQ7bzgoGRNWXM8bO+uRjONdOSfJDhUnHP+9xEvSF96ltv9sRs9cTzalZ8B9v+w3Q6eZfVZj7BTzQ6H6oQYAXLTwVUauq7BVjnIs6wBs52qejq+W+WIqfATKORqJxrVRBtWaRSXhDH0DDSQvIsDtXWn01dRc/bmYtv73kyDvNeq91+gNQQ/TzCTvUmfnT1mqbL7tYUFsXXsonlAsY9nuh6ionBZghiT9dPUdDSgrx2YY8PLNUbbB+EWkjsAxpsuorMcMqZynYWOgG07TN/PaWtm6Ilh4kmVfwvkBSf0rXAkAuhu2vS+CwxIPS80HsTSYIbOP5Foyr6mpw9vQ2dFTJC+8CCDVGm6dH4WRbFsIeBmRHUGlyoQRB4QNrKuIAQsppZDUf9eiwaAEPCKL03cAviUGVQIIwCH4YRYz9rq7I2S3rhVOaWfhJlpmoGxYMRjbtxTQE7XTObLAQZad2ADP2aDoO8QzeVSgzEG/BVUwFjkg+URcLCGW72uLJcVpjOCwXgDVBFxq9PwPwAJULhK0Sw4+BDZ3uri1kcU2OjsoA0r7lLZBZGDI4rE0L1CPzL/gqow7ftJbJha4Xn/2H0xLvT6HLU3tESKnKENWVy+0tpmRcxIKRXRfKlfY6YwXbbZzzp6ONAsOknGbnMOsXlG9A03z/nmhVD5XxTyyOq418xgDUmy/imIn1wtVzqVTExUcTv4KOxi2WiWkGcVoDxnWbrGOal9T1O65MhO/0l8Rj19y3Z7yjBgXQx+ElNYbJ5K2wMQCBZ1YaODzNukWhiqAECskb9eM2DhCq96O2VQutozzovyN3Qrm5Ak1yadxOuVzKhAYxcLgoKw+jEeaGEhRcWFGOltKb78DmfO1FknvoWyosuNuA5u8vfKbZfhd0CzQFJy8n0X6p2USUdqhk+NN2ktDD9kJCkHDSPj80HnFhuB61d8TthZ7kmHYOS+52nkLiqrR+dvmqa0GzqP1Z/+uA95vMepR7QDG2+7+ihGbIqRvxfJUNlU8GmycgnFHNKbLApyt871UOtveHg6xLS+9XcBKpZRVBOksJoFfexCHQ2AnB0HRc9P9wadDkTsZ+M64hhgGApZD9Lo3mc/wFB2DgWfCEGe1iUnRJFL5Z31zNFPAWBR6EgHDzhHRUOnieWdUirU/jZbQc4+WjNXzo+zcKRFcJeXDJRXEhiapYHCxhOs+73pWcFATsqNee/+wf6c2z+rdvUtPtNZUIbxPtGGdvbd44qoCktdcQdjH0YqfVPYDCMUJUBzV/qGhWaHAQKImmyzcKQS14SJ+QrdZkY6OrWPfXTKeempAmL44vjFvjl1sd1yT5P242EFt4RztwoMCYmB283A0VHPnVNbHHo/KVmqsGZJS+A+UIELHBH/I2cb5EvrUf0DByI7KxCUtAZepR3QJprcD/qxWjYcUSzmycB0e40Ik7BU+bEo6Nb2OTAtcpAIeGKhpt73eVLLrGlF3hQ5vG1HJ5l6MVlFHkoBwWT/rS/TVxHWWpBxXTx0Fjvfk7tCo05peFE5ebO3p4xrNQtpDqikYqdUZinEyxPannVBbwPxE96htDTdO4OGdelWvGXJirY0y9cd//Zditk40BqxkZq671NkDRlmniJxRFQEXNPz72OKepVmm3stVeHK5KDnOPwzD1FUG1Idhzu7UU2ifXAUVhA14QSGqvwyZ4Tj3yRtXpAMTcUivlmUcIJsjwgt42o1jW6xy+HMtcTOB1JAuw1lSyYjjPJXrnXeG/3q6UaIBrYG7ukREddsVbPQGOWa85pUqsBsmQ5OJfAxjhUw+0p3kzPQUUBVK21CE1l65mdegUP0rf5YsMV9UQrYd5QbkpxiAEtIR4bdo+aMDa029ck6rghXKOB1eB6ZoYju5tq7Z11x+c3LO3tK5QuudoJacfdkLUg+1d9xNkqcHWItmNMsjAEyA3e8BcLclD//ojtlVu5SjrCLG+Inx7F9Ur+ehUPIQtMqqI4tX0G86prtrj106bNmS9vZ4lm2gd9iZGZ+2VCZ6kErR/LETKHc4Ceqq2vXs21txr2jQ+F79ou7vuM2oz1YeSJeevlD78ifuN0jiqJWpe2jKT2+OaWh1j9Na927OKYiNdICqFiDOeCYs0Wj+jyyTPfz6A61C40wb8EHYncGf/22+HF5Sy1JILcwCiO8XtGt+fsCr1ORayy2DRuM08JNGkajL9mvjXxOfZ2dCRiDmbmwA9uwXQSHqovbnrxPqGe/X2xq4U8Vxxzr57NFtyLA+zrTyvYOFEyYKFWcIYI/F8NGeGZQPviO39U/aa+Y7/RBPjP0W/RH3KSVde1y8nEOibPI5Bzu6+ceVXu0OWEE0hn1RoyOtSfibT7dLIC8h10E3Br80bRAOisAHrSXWGKYJ9adqq7F5V240y5ePeUq+pVknVO7rrpLGnm7WO6377TatR+CWGuCGe4dDzwYrwuT5lD/Kh8SxLavtJJtouxcK+lJxRxRz4bFVKpA3LJ+AK9v3UG+vz7Mtf/f21tsUT0Nk3LbbFlZHsoAJ0FEwu0oueLAmm7lNBMnruUnpOPuIHDL9wdvXQ2dvYt6d6i7rvLKJiW1n16WN8OPGUZZe553r6SxvzLrW7clIk1mAymfrBN3hjuU9ic2nDPuFdhTIemnC3z1kcqJtg0+0N1m2PPaT+Oln9lEhhzXbzaT642ayqTsfnBl3y1OPRihevdCSeICQS93u8USjkRnQLfM84rWKWXf4uAhMXBNSPTKxafT8TIUY2TD2FKj1uqjVpM/2l/IC5eVs29aC31lRlsT05XXgw057EbOuHmJhMZU1nxvabLpRU7mW+839en+HgKM1gm1cxXmGkdA1GQJKHDUR/ZTx7Zmi+f+c2UbA+AE9Yg0Wz9tCawMYODVSNjJ9SctUzopjNMQpfLMqgTZxlSEM0EmfhI2C3hugC24vrXkpPz0/Y0GjTG3/V7WlmUYziHr/r/oEMir6D93PfrbrtI24oHddliKTr4MY79QIJ31Gff+W5jOnPRRca0tBjrwnVzXj3z3r+DV16VmhYgFSg8sDi5VtZcRu0Ca6EOAWwX00Od3LhePDjJgPPEb5khdTscmA/yeHAqrqd+nIDmqi0qAQuXL1Ltdj0aggtHC7YPtkC8riCW8epZW06av31va/+VakwGOThm96xbdcjepp+Z/Q5T7lekCQ2AN2U30otzgOj253iy5PEz1lbbn5x9tWwE7Wf8b3TUAxKYxxAszeknDrdvpD9a32Mi/gBypy2Qj9EsDZQflkYGfshDCG29ZaDWh64SrN7+T00JLT22teQ8OD+l8C8bX017X4bnSLjfN4hhg6ibr3sjC0WDO/Mx7NAsBPOM0t7dyS0/Yjqj6C1BStbvWh+l/RxjptdsEiwYApFKyHFl5w3CS07qBDLYF1BgUDw11mcQ86GblcxZQV9IkCgx0DKD95td/YVIlAIBMTsqe5YNJi6GP1dZZ8N5d0T8m820BAUgPx/gPlbbNkOp9+0snbZWl1DNOOUjiK5zkEalq+W50P+cLp3KsvdwgyywPwW6ByZfLI+CZELmySoZ8dLKqvv+klo1vaEyhP41q32wxTSFdD0g9teQ8hSQGjYIXLal45/dGEnYEqd1/rPDG3r3ftWSwmTU0GTj9f+CRXoeU2E7UeVsx+u5yC6IMW88jNvxW9E42I2XGZSqhu6fkGopwkyYqNRlKIX6hjIobOddXC4hZn5a9cvOvpYO3xbEg0a2pnNGtRPZ2Dv8pTsZc67Hgzx0QFQ1JDSVkwaHHYaJSK3Un0WcukN4U9jI2P7utnCyKG+Dm4vu1PtLDy86x1cwcaRstyCqTocZ4NsSEYPfJZyIY8NVF5pkKJzvaUwYyGh6vBxxB7h2L+PhKV0eWcjRWsE/LBC9HHYHnb3eCxK5yfi6v4keXpgBSEzNNPFJh6NFu4B9J3iLpRQCdEeOCB0kQ/q71FrLUlofUy9eKkopwfmqRP4Qr6Va3I/M1xXYHa6MLFSQ2WPXCkgi5adWmklIvgiVhsnU0FsdhlEokrOwIM43HJqx66S890Pe3flmEPS42KeEaX2sLL3XRqSNSWmXTFSpX4oX9B40JbVb8d0fbhFNUUD1XR1owPZAcHwOL3QOFhBCa8cSt+qXv7sGCUJ8k7W1ZqfQA8W6CWbAS0bfRGABL+f80LexYTc0F5Y+PaFL45JiQY8KdpFP4lBjCsG6mTJw5+jQ1W2uIsX423OTxpA9xBnjhm0YyA3fTyg0lZwuneYvntNcCrAgVtX8pMhEd7J+FTZq9EuiUcj1jp0Njdf/UMdgw+lSsSKDG16WBaPvWJQ5bhZdNxoE7zy+3wiWKrP6fppqRgHPRvq6kggDGNcnOwnFJ/ZZT1h1xU32cdUItTRUYej0LHLUTJeR32xm5aUgJsXlCFjrpaUUfuRDvdwvivamcIem5Ub5pe8yH0HPYKd+iEk4AuUJrd0qYr7B+OG1BuVgByteKCLxZy4+98ZJ2uModpfKvQHFxjORxiiuzgh8W59yB9/jT4S/txS2+Cy5oDzgGFFETkJsvLsWhMe5G5VejCFK4m++XLKgRUvDTMOCJroSqPlNzyZrL3wvposXt+kbg2pv97ulo/V/2cjZHiBnswVRKiU+U60PyLwz2tYd4+R3TakZ0Pt5a1r/+1ojEpo5yIBi/w3s4nFW3Or4+eQztx7aUVkrovdTT9fi8guzqL0lSPq0f3cdfjT7TMrmW8p90XS8/WcWJVVtFP6oB51rh5ludNpzDBpDyWOrawky6hvXMomfsWGomp+nL+DSvBzbErMTX4nfvMEGfBiZGbpJGpKVHuK2z64NOQUvWtUhZ3/ob7/ZCZTS6vO58fr4VLfRa8Sid8xP6muuYWWYH5Ra/Ps8MLTlAzRGLZVtAC3gPXCyAoU6C6xJ1jNga9sF6DfcPtzsiDa3IoIb1EI7/G8tk74+a6OeAdrx4MHK9dRovXrhOz0g4IY37L1Wo5pZ2gKdlH+J8yLjm4ia4xZQEytXroPn8TuKQFhan2tjw14OLEgsmNfJRnkGYmndXMc3A2gvAGzM2O+Q83oa8lldeV1QPPQI2QU6Gw2SlEli3TJ0/8+jCVhAQoZTvri0VxFyEwaXEPJcH4JVRP6PmcqsXhuBpc3jKFpLkyPkFYOb8cKRKmURWfWVaAoe6J5q41aT37dEK+M7G0xUNCIkIuTxq4cgWxJQh0lpc7fCdfTr4ZOrU9WEh1dy/5E/j2yV7vyGVk+JUda9Pgy7JsAoWfcJ5aFC4XogwsbWi4Tw9nutzJDXAdZ2rbaCBXQ4jRPttonbiTxiDrQopMI5gBFFSE+xwvmsXKUTWqz7UgxZmsL5qCzOJOjp9oWBntBJWT1XdlRDBrrXEl7XZ8Tfb4bvPJswBEwl+ZyvPVDCA4lFMYGsxyf+04D9N5ktkU2smq6aD4/APcKo1byEu/+EVFo2ygyB04vivLuiRtzs88slWbWekrTfw7Kjeo9GfngaYcstlexzjOTAP92FoFOleCvuqPXdsrE/ojebmMoiwp3eEeroXOZH57ZPOIF+hI9vIQ0qj8bMMgUEcfRdpIVunWiHBK6wcxv7Rdq0xJi5eyHZciIWNpea4dW+bnfwsXWSz1WGWPfQn8XC97D5eWZE6OgerN3IfmyCOPXMmISxFC5qISOmvjXk/b35tPwKo98OBfVLO8ormCDUIPg2Aw8/ROVx8jhn3giRuZOaK+tvWlwKkSpXLF9AsIc3zUc1Bfid5lt6dz3Sxi1yeomTGdSN4P1cNTIg52bTH/KlAMn+3S2BlUWLfOvqYAvgtcaxz1wH45oxLcSi/B9WBhZs4BHqeFfn8xIAwb28gUOsRJLs3HtS3jiE8ICiLihVAkDVXGGj3It06yEilSItA61qlFXjZYnuCDuzqEIoHsfY/PB7Q6QxWmPzDvT5OV7vtbls5Ddl0SGhPJinObeKP8eS5DY4eRz8r9ZZsDT98DsIi8nlwKLU5QBqJrf27Hx3ZVvDS7/5Rk57B0bynD6xS/H84HgxTWx8dCLGbP8gLWCqxydTEIInOlafkw2K6G9ZcpPu4UTi+qD2WE++9zttS9/muJk5Ay6X7pyAiPMvY+0Sb1x0I8MMqMdLn+4HxXVMWCdVY5Ma9wCgt2jJXzx9kFLD4GRtdDHHMh4MY8oDLE1agAmMvCtsnJS8nRj6cVe/fu0oeJLkRVgcSPnjQ+So4P/a8nYARzU2tjW3Wxy27aL1oEMxFH3zv8GPKj9OsAwn2/qsxdSK20ZkhvIT1D80GKwOT4IaPGw+mvvRjMb+8QhGg0b3S1EK6jeuOooyPKUuJnNNUzPih4fq68DPoPaVWKbZ6y1HflOoJ6uJibPdVw4Yw9LKQDPQyANa05jLe3/E29voS2CVfv+3SBGBqABme0/mOof7shcbbsCQcRSg1I7jgG+0wY5kH4E3FU5680urC7iEJV5aMguHym11w4FE8YShBwDlsj83H0HIrNz6GvVzf7gnkc2qTSSVACpXhSrjLuq4eJI5qizNJmKLO4ko0v6ZsXxn2K3KT9FH1nk54mkscY6SZbcqitYy3P7wzDNR/SeDtEA4ipmOwIzo12gpqeVcco4AOmoSm4aHr9psDcXDMGuTG7DZkzri5jTja1J3mujZ/TSkI30W0mrXeay60drpnc7R6gHl+ycrrdtP82+Desg7KjLokcA3cs3J3fupFjhAqLJ+h4pPfK59w4sld85BwfxxRpF0zP5Etrjq2QhhAWAtb1Fn50hN7BJky13c/f8vueCy+qyCQqJWPVtRZQT6i4PfET22bpKpWbMRUH8DnYYoD+jko6b7ALSGg66Sjn4Uwes8LfK4uVARebsXw2wQ1YCDYPhZOpGqAY82DpZ5er+Ob+iXiAz7u+dJ4W2nCv/GNN91dda/gvtlwM8fEYacxNLLOcDdQmHfy0K1TDp7UC1cVYPE9+8hQps/Ok9EnywN+1fb9hBG1D4mKzToVujC/zcbxbMpPFmJbLxexcsQrOsWQM563VM3cWSEsKaOZiAmSucsD9gHfMwFKx4VVGr4m7mtDPSJudSl9nMtD7KAGoz7uD1eksJjtMKtrlpUmLuzPK//JOqVgXKwtzzNcB/eJufZhE4P1ad62HqqoJyFuAiXNpbyInqVhMgew/fTo+jGOeo+fBfINIjw8u4IF7yYplaKXjGK6BTA5SM3ryP42c4Uk0UUnkBa7lnOEGWYbOfw2HSybkGVy7J2MHLj4V0qe5/zRnBMuBkIewzHd04mlhQbZ8aB5hv12fNylbnHmDIx6DGxTJ4wawS3Fs6HueHEemz90MH4ZYqnydHQndmgCpddii769fkGozrbgzcAg7OW2GtXCvtNjppqp9l5pUf0GNoMvULlXSEfmBzZQI0JeYmALbarJPxQQkP3kBqa/XpCf8eMEnF2m3JhdZPxRZkZad7/TfptP8L8Qm4soyqi8HIGrjmAMp7fPnVz/QNodDZIJHvP9UCah/wVk2U1QpGEyw0EZ4E1pT/H1XrIZA7VLjlkgHAHjFV7cL+tjlFpVa9edmHdUPSxpzJ6x7JQiy2HjpcFvQt+SYONtSWA4TkvpQ8dsvsS+/I+QCUsutgSQ9IGOw3GIMBMJH7Gr2TBjVFR0Eceyx0wwP+MgFTcjtLWFgYzk3ifrFouOnjINRgcZOGyR6jR1i5RWN0+WbjHBaf5ud5WVCs8uoAUEEl3a/IRLrPoBi61/f3hB9+RqKPgN8S8F7QH++nLyqbW1zqhowaD6WTjwf5DXZc35P/0oojUKPvf77ge06fOcMKKKb2CQXI3YkRji8otFC2ljxamya8E7FBN8o8bFdJCBSSHu4WqQIieX0wSWf22Kecc8x6z+3LSChzx2IAqndy4LRYVEG1KqVjZN57gO9na8RCfEUDFVVMCj5rjyhwVpY+EYSdBE8x6PeXpZPlaNThiIHt/U6rQDy5nompgps2Yq0IFQpvc//pU9cM0G72krmwzR6WAvGQAsZG4pPolNCRl3a0dw2UvcniQZTyuPexA4w/yst1pzBUqQFfK3djjG/EqqFgBrVL7myGyQ4Z9fr1TU7b4GHSic8b5VrnMAeqidZkAhz+vbdYZ8n+WadaW0+iO/tf8zLYPBGoDohlNP1dOiiAQHa4ZLdvjYjunwAW11mn3Sz+ZubUY7zhxzAMOKgxcpxIymXpB+sWy9sKoumF/CjaBgSDy0ALBTfTyDwVaHzucLzcCG+qthGylxFn6QRdQrHk240Ml14qQEh5KlHAUOnbpwiFlthk745FMafsnL9pbnQFBBnfV0ixq0Bi86ocYbgr7hIM4jtAlWOpa24dGYzBL37rmvs7bNjmiknopD1awveRU8pjjDkdpyM9Tj+WF5tbtKw/LAt5vC+6iwTLd8Wp1Dsbft5IiB45vO1dI0nlHcqs8TlRFRcds2E4OLa1DyzlsY2Xibxck3ikbGWfHDf2Yi4+EXENTIpQZoymavlM1bJUeUCtjE2COdqkQ09b9ylyXhYvmhJt4e1C9as60tkvCn0lhVye+xp1IAR/7BwSVv7st4efp3EIhYH8F0kkg4g2sRE3bbDFzF5oR7Kw4y6cfOhVqaOrVhq0hFWT56/6rP6Bcy1K45D4pViL2AqWKWcry+maXqkok9xRU10rzNa2dNV1BAotrR2BzwuFZJCBIKEj9t9iihMMSQ1BsVkZdzCxDtsnOvC6taKzYwu05pclKePbQjnrd325e0vuWFayzHG0lIuL9T2JiLeIJNRq0OZ1iJR8xRR2EW4Hik9b+gf0FLfQhU9VfLiWTPGCoizcWMjHM4Tnl9EUEgw20XW/pWsGTi4LHUxBiF6dA/mQNRvpdfs6+8tpqco9NmWV5UGcWwN6EXCiHKwPgvxRSukV1iSWsYN56upqZ+41IJoCFYoQThWTPpVMlHSEaDyOFu8vEyBilPgmMDsoTWMO1L53nvgimjOcDde8Y7IkrvQivZP6QVJCkEtGzuO+eh6ySRthtvR1LfdNUzpxKmaGqJh2Z3KtmRdv000grV5kSP7pfWhduApNhUd+jaLZGkLvoSmDpHzC049JyuCHNXDIxdrq2Qee/+82KD8JqYKvfMtr7oq17SXXiMdHu0X/zEh9CioPOwoWHFk+O3Hu+cfoO5QOHPt8AU+jROSHlV3usQn0b6RIjWic3T4tT19G/RtX9bnLLYR0zIQH+2Ep5mkpb9vHU3Pe8+yIPbjIUFa4fUVfywKrUJdAug1V0dLr8xelblabqMOmefgWJrVFFPlyOFYsdk7C0cQAnRPTX2hd6npM/74Q3f1JOOyz9fgi/9dxCy1WSj6hmVp3uUXOaYolWaJgYxVk7dm4XfgrsqvNWrQNV484c/6ZRNDrJLJ+5jGsH4CbD941bO7YawEMTYcdsdLnSrnNnUDu6P6AET3lwbmuN1JYOn0edHcmmHSu7F8DKWTVyTRxsDPUiejuAjsiM7tF91tnRdRDvpeN3r/rASJ5AScDl8eunAqT69UAIrYjPiz7rp0Hs5X9jICxnvxAs8Zs1FKXvQPIGEnlYO2i8+FkIgSoZbO7C8+Msc3ljs2sanRrkMVQAaeX9IDZshTE4hKl1tEagXiV6e27O80H6yPnvVh5VtcG8IBo4GQfQpZ9W7FEOMaPVK/FQWb+xqISn/kSkhrJbpWXqdXrVnBr5wGrT7tB0v3WflcU203k55m2qG+ctT+TtHJyZHC4j9pFwQJWOj+FwOZSNfsdnE0V4bj2Kf9k3PkLXsmg4YaZ/jZOhHhgO+LsNwZYDDQ//1d3p9xIvvvv27IEDW35myTv95MK43FR92lbgGCTalBWCo1HWS6cYGTAxofhdEE1U1bKMmt1pipJvDsNdTrgvivRJAmY300Wg7eYY/iA1yecnDtvp0t8QPYPuaB+/xCQ60EMpT6SRPU3tBJ/cBfm5OpyEhKxRYzrgU5wutx2zl0Us7jhl4KhzR/ILJFN1Na9TId3VJRPWNSnjIJel4+vI5vb35Doku4vYOipZw84U1F+MRO3Z4uquRjNrnDW6gDhQSNf5dhNGPQaJf4Ji4XYDHVp3K8oYLgonQcltS7aIZvj8VBa4cecTM7AAm0vmGeqPeT/YdBAQFqlPPqoLhrrxAhmjhxZTkibUvDhz2uUcUgHJCjVLIBF+A62NzCiioaSsr/kPVAmnsoj1A64g9N8iTj0Faq5ofAPZ18i3qp7Cuh6Sb9xQHCZhdy6ny6VNRiwbuF5Cm2zhcLHRYtZBGrzKau+JqQHp6khcVvTiT02ZfoBV5QNuT4HKkAiRG4xVAhUomawiY80CjcclIpSPz0tEzR/6l7tYbdolQWvsKWvf6k/JDNy8u7M1PcAQN9LkgU4pZptVTjSDWnzcDwGUUVPkDLsiq4xaM8/DCp/pZw0IFy58dCU+32yZ+kKEK6LPJ40M/6P+GDbuKkhOKftajbPfejXAqQhq732Cz1pX5CEbA4NFZtLXWBIBRYGLLVnAQlTq9/pOR/h7LhOzdEemd/HEeL4PK9O6Mt0Fl71vFUXLjURNmZEvwj8FkdZzvvn6vYjJbBlrmYJDU74GIAr5Nh+lfe6Me8DE7ez60ZgXuvZjNkbh0d2WQ3bJbT8wcaoX3iMLO6qc9ZBuE7dQ6IXR0D0a0hP2AvMDoc35c/YmEhI67kDikVpsM2t34sLqh8BVcV0FklSBc0Q1XkAbtgNq8wPlIbUGGOq9u8Ikl9iSLyL5vS1gMANPXZGGjDkbLccyGcaQopOESJgYtISAp3LrMHR3Z+DusPsFzDUhRmuKN/dOlazMmTmBvW5vaosEJTVOlLbc8nTaxzcUqpC12wBKb2N6baQWVvlbahDWV/3Y3mwF5Y/CNgLCGVIxL81TC6CPDOM59tN8A6a0nqWi0TZmHbcE8zVqPvPGLHkg0T6Tb/ZmCW87ou056mTdXfJgO1RFbOW3SyhT0MSG9dGxOAzjI90qgeH39yXu4sxJj8TKIujnJ6ioMIwk+wPpA/aSz1vO86qryW9n5gKko4o4Ie6OESC2QLkUT03xTsoneVmvRsNC5/ReZu1p+tb6OoFVNFuGSOuS60hny7cJM4KqjMT3QXkWfDVGPLMFaDy3J7SsG1noNBSf8yRE7yBpEy+RXKBrMkJ3MuhFx3skMl90Qib2RywioKlT0GVCg3QtukaQs/ZR+lF2A5JNpvQ64NC9vekVUsG0YVGy8TQqKtTi0aaNQZgeaP9L83Bnz253t4pdPVhC6S7rUBVUa2t5MWcuIYIeYlJiCPq18a0Dk6JFJ8zpBlnkv30UsUJkIOOI72z64CaxywTTS/KYgCC6Nx+1Vpphp/0OUgsnVw/qBl39yRPZijWe0JAUBi98IKrozIBoV7yP4wx+E9FwakvhA4mjgHft507ppU+FtXHTghSn7JHvl8vxtjBn5oVvmx5pXFs/diAwm1EZv1HZSi2oIV4NMtB5djf7tlsz65DcckyPkMxB1R2sTJzSkg9c2KawcS3DXhK6hEdDzSHQp4vSMUkDu1tXBdIIJRJBMI9v/ezVhVy1Qxh04gTBlTEQ4BQOPDVIumARZne+dV13SVlbqvi64Q0WUxaOz7nLmKgt+Tjp3zQyv1tu7PikoLvV9IPLOnsi9iUpF3LiAEy5J1urP5ZO9kPgE5YCvrxRFn8HNcbjRsY/4JnHweZx4Tx0tIUjiKpqFVE08r1JGSHdX8IpMpzm7Me0s0wQXxoeiTbbI+rQD+uKJ1N9CtG744O9ImjLdtMesSQ/6qd78/fm1eUBA9RbvZ8hJvIwgxPZx3qHjlyIOis1A8qxQ+K09kl+m4dq6zY1Rv8HbEi8Qxht6JllEA0dycyJZbRyhvoLHeIPz1x6mbYB/Y/+WOk2gGQBT44JfMVW8YTm7/cvxuJmCLEIYLMzV66lHrPYn/izAlINxzUfuNZClq8UISxlyvm37/Vw8jqsguufuHALH6YIHR3dw0ABAroaS0HS+0OodleYt8D5r1W0sJlzapnww6v8y8c0RxFwYQhhCvPdDlqt23b1KBJQpiOjxJAEmiAnU6yoILKCPj0S5Ol6HnGyyaqi8Kk5xHrPop6YOnUBFKTyK2xh6/GPemhFPXYy2y2M/b3Bn0Kpm3AV8wj2ZStnlBMHq9JC4shjCHPh5Qy6/7X7glRoFIzt9xmkG3DMFdYHaNWqwe+Y5LnGhCeTcr4206R4LH4CKaNTWifCDpHdJ07cFxIkGdW149Iqzx6su1ygQd34bIgUCbU8cp8+rFsrnuLJyZ1AIiGfGWPfn2bv5W1dlcy30p9ckNAbsPciGL+RyZGLwaUZH59yBz4qNb85G4Ne6128NDK+M4OMixCHDqoqVswCZxIqWvmeDmf+LZ1Rmh30pMMKJWpz1KfC3zRGu+AjuyYcMHsdGmdwa6xDhWyAjkG6L621org7oW3reeeiJOUv7nfiI2wJJw49vJpIrjobcpjE+XOrOvd3Sz2LL8fY8ZswxSwEGU9QvJvJ0vUj6rhEKVcYxbMcT3XhYSpxeR4E/NqL8E6fpIIKejcN0sznIkCzkcNzQLRj+TuDmNMViAT0Kb4O9gb8boPfV8zUqrKQSTp/Vc2aHutDA84a+oPGww2hnTDI2ZzOiQrokj6ADgQDMD/I0b+JqOJm+Zw4PrUCr+pR1hwSxwGbUK6ctbWfFbiv3W4bZNaNNramhv8+mtJ95CRKbE8QmlPAqAca53biV/qtrcre4w1FzR8qqClhQoHhI8Mhwc3UQP2Mon8MHWqZu3kj+0c1sAvXSxDRM7x/4hSxMU4ACyKyrbHlLsdjb9RpVoDJ/w9MG28x3p0xFezFndPxsFemX5/8tf0v2+nZS9Xhu4Rf0Ab0cs0BedKRxWLGc/cQ01bfTxy+UKYONE0r3Xi1lwUASXOnanzaP+WVm5dS9z0b49IDHWO5RaKsRFeLJvamo32d13cgQYqc5RIhl9KgWO2Psfn4YRRWPmZAPMwkfU5mq/u8zN7e9NQLnIlY52wDTXuvXyLHnHrmnq2jNkuZYfGbEvVCGbg/n7GTYB8+wGRAztoFahply405ZQVGmAQlhcfdRTaGDjyXhmZyLNicuxnB9l1RtJTfPTGMVHApLAsMlUG8LT4+mR4yCM5xtmpwc/A0bQEkyDSgS3DY1aezqvCQsY3KsfwBSWAJgg7AGwk/kP+bPMPXSU/Le4aS5qmu9TkeUoA9CUN2/Hv9nff0jlLm3GejaZwn/nBVCALLLdyjdHs2l1xrjfuALJQ4E8VW4zqlOFwHhaMkl4JrSI9Gzau5VowcZxS5oZujbSrMM9hPQZqok54P8oSAIOhWtCyX6JYrBYRJHomN4Ub4giso4a82Gd/3/y3kt/pZRvadYwIvlu6YRLRknQdw9NSPV9kTKd9EFyegNlXv5ddDRf0orgoKs1ed3DodNTuftX3KBDKHpvEW/RLdV2hjlt+9XYcntLVXZbKziqYs2On6l1t1w3H0kbyjlIg9bKCOKDxO1UEGaZIvbAv+jk00VsfGsvYYgxFxn4WS4YNdQwl2Gt5aE+3rdcMxjai6Wb73wzm3hXz28vjP6Te3YK4aQSObh3ThyCKtoosX/MLbAXpHipSSfP+ye+GiEevJ/rvvUxoQWTZfBZH5du52RuAOhRVcvm3sOWdk9ynZ19TiHRCAqaWq7uGgktFGgB7rd+7is7lEcsbuJuZH+wSIjj/9OhSOM42mLuGSm/E2J5Hv5iG2wpia8l/aXoYIrHtQ29UIK+r06QYPXVrhyQsyKFXJsc1dJmPM8r4bjAaboL4ACBztrjowoE07yEGYe5pKthjlDhfdyAXZmcCm+pRDROb6wl01mx/jCzpFMpaG1NNiMTE8po9O3/YDeRVEQ5vS7U2O1lwzy1ND4pRMsZfTPYU9oPEdyrZVFapslhDenFrq3bVCgEajpTTdrI96A6O8BR8bi9XnouA8nzjqcrhdF7Htq1AEUqLAfwU7pBNw3Ya3RYjljeL1jIrEwgXo9NWy4z6psgw+YVn907QTI5bg2cEcxp6iVfqV/ntaGTXnwp+6aC4J7g+3u3oE5l0kmSnNWNto3IKH8YZQCsw6CvwS4Zfhm/o7DWAx59LyFh/G5HfPrRDKavBDOJQeUAmiWbZyN6L0i4utspDqjCoF2Q8FMDTjo6ydUHm5yOIEi/09BZRxbgQNjv8MWRujOk9R8m17HE01tdKXy3F2z8SBndMZEUTtH5uWs0rN8zK51GLJdpMORzhEDn8DgljOAMuMC6k5tVU9PUwhPeAran0s6IuwWegIb3ns/au2tfLQnfpceGtWdW1ecf4+D4lxLPBr85RwscUkum3M/v2NIna9XJe+Gvy3MIb8Eu0tqddcaE2bAOgpfQAMWbBAlmk6KsYudf509PsJkERLRuxbEy3RRb9GKF5Ur8COt3Ccm/Ga6FJcXnVLt5uhUem3joI2kA3irxfMW/2Ru7U4HemyU99nhSA3xtwXSppClXZ1MP8wCSZWGFuEF6+JUWm8uDrNn3MaXfoG3YzkigxiOCbFpZi+zXXl/uZ718SiqHWztCFzSzg0njx6CUdBqFIR17maSr+chMQNXdCflzw+nw3x4cOp+Bx1/UghE+mCMKNg34uW5Wyp3tvZmADGNzyC1z47tITdZpZ9PSA55KHlRxMso2oNHmdVkisKWNPpJkunFmIMFehPaA1QjRAaHzsn4gy2CzIme/wIxfmjZT1ZEMAdyAG3m+w8jLtsnklRZTTvY/KaDRyVYsH3FcVrApiq2UBxN56NuYrJ60Znrb/eIcREimF6owuRC0pBZnAIBzJSGWJtWwWEvSCpcPyEKyNz5SqspIQASHHvN+IEp/0NV26/jgszL0RXcyx1VGcnqC3aUHBKAaxZq0yLCafoxbBodgcVF1tzYeg5ZPWn9s0Uu2bLL+DdoCCZdi9P3y7gVV+VLJ6BDqSVf3YmQlLeheXWIp30uftynZX2oP/Vjq/9mQBefc5aR2p+YxQ2T9ktbRj81X81BZpLOFvDGxbaSWjWM+Fz/zvy+q+FQtQSIGTf0CtAhppIr+wGmi/0AzmYMqGOcaSZF3fcTDKlPVOFoH6bhM5bmz0n8nZxOFzrwDIcwyKP2cWZAStkJ4oQ4Bn8IZ8Mt1nT5xYpZIU8ETIsVLz79kPQxxyJXkgFuLIld8pz52lIlejWReyDpYaZQI6ouu9EqEtjI+zedupC74TqpKn2Zgzw2OUQ9bSb1IsaD12rB0rAFGxE+tqBPPbjN2kHn1LZWBuuWNUcMhhjzJUPS0V3mnElfbztjxHoFfPLVRLFeB3MJ72ap4bCbaZz1YWnCUXqtK2TdRudDkfPKKkXq009H6s5wjDMqleH0ng4s9smyyhoKFSkzoMvq30xTdsARVFBXOJPvuR6TDQQJOG/+/hNsbRCDv1nnV9lg+70CNh4KpO9tcmcIScuRZUhNeAYMnCDP3eOMOTft3REmqGsicoT2c+8XL3WZNV/qNjsHi/zE0bbmgCZAZ9nIKLs0EYCNndn0U+NzLj4rSSM+1ziR51XMad7D9rCkoZ/OwO2HENiLPzfOL2St/hgMrCvWcfATPBR3o9mVsdbzvCSLIrkyM0/EYm2KGwkzyKDi+Tjg/3WK5SZa5Wy4iz95r/DUX/bxdQl7HW7Kj7YTNYohUFQhDoqd0rwJkF9Rjpgj/uV6Vkyf+PY5l2fpCIeR09DnVEqRKyNn7duZw9Reo0bmyb0xHbE9zVVDgbogJ4x8YN/HchUsFrxpiMNkIuiHRXT8DVDixM2SYy5ZiycQ2JSjtKgLzuGJIQ+wygN8r4qGHaoTAggC45qQsfaK1aoKzKA8rUmO9S1RtyjT25EJ74p07GhqYdgBfFAQkZ2ssg/Oov23zIBLKuUriJQp1AdsQ7Ap2WBGSbsDWt3/Z37loHJyRtEUAQBqKbREkQ11e5DUznQi+0/6vx1bKiAEPSFUw2BEVJwcMyTbpIeMbFAAjaSw50504r6wGHlFROpSVhzDEdvak14m2GL+XLg7QNgUCbEJSe79WIsvRdPgioZV8E+mfAuX/z6kd4yfQQLGv21kZSroo7kmSMGx+dNK3d/zEkhH1qBD8wbok3/4Byslwwh2LHierqVi8e3KCZFQv4iPEvp+vO1V0zJqkfzG9tSmJ5S+DP2VovgvbovogssHBoHKLCEdzfFb3cvE6ZmrQLVG5eFtwEmtlsUSjkIP5TbWGTh5CFeW5EimBoarWeQwOuQ1tOaia7MsoGIY02IkX0A/ev8ObehoAsu0QWlu8pnsFSntV2v10Bepf1jIsiI0EnpfvTxa61ltfebve2535hqu4XEAHqPuV+8rnCHbk2mMdFLuYkAKpSDeG6RM3Nq8WeUWFB7NM3ryK7rlASnh4Wmf2tOXxpO9Frt32q1gHp2rw2wLExtwkpmuUP3hCPefVgdH/jJhEuaVHXTwh2s06c08eP5cGg1/0dqnql3jHjHZxHc2kjhhJd7SVqo2749CGxXtMRnX3yDt/C+dZBe2Jz0HmKUnL1e28u+37OlJa+HcjUpHyzL8BWljG0x7dCN3aztkHYazz4eYmvenVgoKsRCFz2/N/pbglnaYYVcDTvF7AAHH8gurRvTqwdh0tuFnIb6z/PyXkahCM9GF1wXQwqcShri1ywEymK6ltWw7D+BtSko6R5hVden4Jak1raC4N+WsrY1AoNXzadsU3hYkhkejpVmKpwX8d27XuNzXrNLYjxMMEmdzFosC9PN1fZ+NdZQMMflr4OmIC4kfuyccoXxwwtsch55IrMJXdSLa2k5ANaJrnHPiqxExmqMPTRbUbl1J3Ts7PMb+RIBHzIF18tcI9WnA+MnkmUtoxg7y/MbZm/tlHhJo8wwXuj51L9LsnyQEIyMzjDnmPXkAwWvrW7iXq4xHbW78r8OAB+9QVlPMUN42Ggtlc4EDKM+jtJhIphIpSyaKB3cn2QU9uNQJcDGEjaWrmdu0xubnPlkYdt73mdpIfnMF+iXAaw6TlTcklNI0frN0z47HHrhSC3x0dG49GFxUi8hHbA5+Jad57dIqXa5SA09gPxfs+KSLoOzYbQ5nrmE8X+jse5AwV7CjCCr0/0Cc/jesEktRVhcRUVXPnr2R1XmT5amAxMS9L2gRlFXPr6peltFg6DGSa2dbLshZZG2Cn+jAkyGR9S5dDL1dy9EuQ3j4FwxkMV4ChT2VmU7sUzfj9a09zWU4A0rdx+Me4w45kbqTnKrgSjxUiSEMi6TfkmHc01X0Xg7YbrRkg7BmbuNGqTJMh6Yfr6kUnzzgyujJD+nI8Yc4nKh2Y74/TKTJ3nzRUk7rhtUGk/qFWWL0Z5vyG9qLLRV1+W6w7Aep9hJ/ImTpQbJZNNcu6VFtuXo2l7QQ4SlL5GjqWHd7uuJ2CPOICBBfE6/YcyZmWwxUcv9hjX/JfVbv7B9YgeQHuvQ7R8W/sleG4fgxtiK7a1i60oW8hASKMt75B6BzPmWxNcxPVxTpBvNsSTapRRuaOJuzvxgHxufFjm4ACutLS+Zu4L2hS5QjJHaxI1vf2ez3iyI06VfRzfMTYZEeMUKxQtBBCajrF9xudkRaXo3bIgJUTXDjAuLftZ8OupMSLyqfPAhGcXzb/a1lifqvPaHfiXQoYyJiEzt4Q0qQun6jerdj3bYi/ma/7QKtalPBWs0sy04qfawUCz9EodLUazAPcXcegWBp2lDiBv1XsWg5aDN/HiB5Cxm4ORPRMRtoqIj0p5E9Vacap4+49jBn/HS3Q147TDt83ZPlFh+e5vBNn5ZLfi8uHl909N0m9/FttuhthaVjbsEO+Royf33eW3cU25RbIrxVuypQqhsyBgSLF2zZLb3hd1w8N8MsGXAw9cgzyTY/ZMn3fyQrZUPgxYw3KOLGv/87f7MOel+SCiNd13tE5uVdmEOBE9T6J6L89j0/QsKaKkVXwwg39OvHJZ5nwR7aE4xHnpFV5OqYt88VjahEluAPRzHFZ7z8+ZVdJ7Cbm79lMo2SAENHg40azOeYPJ0d8+QQtJ3BHddd9h5l5O/FxoSPJU5z4X7Gosuw0zkZhtfZCGdwRujpeAm+PSNJIpFDs4naabp2koshQ65/+BXa1hckUlpjlBulqBwV9iXdsDsN6QWkdUJO5/YYllVevf6NbmHtfH9xM5nL/DTgxd79iuW3xLrvaFYUqMdpBQb877IyG6MOVhGFNtm4l8EXuWoWSoUNI7Ofe82trht2LWIH31uhoSwu4oIdgKg5CZL1+asLPIlQ5kiHxZpjVXOc8bC+BTOpxZNvWCw+VR0uVZqgMkQZJrly/HpmHSrAsGPFG9OcenIK2eghCN2uMlQMvOYJtsztn55WYTFYj7rH/LDZBUEOt9ya4kY2KT19wVh9cbgxkj0Ejj/X/A4OLqTEKSIdy9pdvDwu2QoC4EGTGJObdKwJkkADdBH2J/24mrgaUoNcL0TvuPGtyFco+iKsqlvWEeBKGKMHkmV2RjGM430eqe1lmIUht6An+Pdbr9n35WqPLjtc5njmubta7zLJrwKYMpSbAk7XwfhVde44aXsiWRQ++72ltP81e1vFR8gTE6StyHFmtS2A1YWLGILB+RYYdRsPGXoc6oL2lnILKTxZcfnxHT6t6lwMOQBKhbZ+6JuCrAMcakCKGZeTOLF1Ng2q053F8vIRWw8NifB7t9ddFr0KiESlXZp6xjkGgJlIUFCyqWWkBZ4begnQKjNau9txEFICIJ7aAq1tiOHR4y7vY/Xc9YxvdEczbGNSi47gKwHlvBryG8iWQpREJA9yvOqHjZjpt4LLopw3jvgKQmmNKLcozQw5wTWgZyLQBaiSk0Agwtkg99Xp49/0byWqjWX6qvh8Je613r+wkt78K+pgIZkO8+bjNHWF01WCEtqTzDL89I1yj3E21j1PvnPEztM4XAAw2S5+okOVW9nKsADfRYGL5m14ts3fo2eVoYHucyerCwe+kyqmcQC0l+CJY1Yfbb0oauQrGtngz+/SQ0w87el7dCTZHzXfQKMVuk/BnE6ZAWEf3/CH8BY5HF01buWUt0Ki9TwDG5J9GHiuiSxSD52vABHfczZyLFShqWtoK3cK8nSQ72bHue4zo9l1w3yEOB0BXN8ytTu1vQ0muLs1gJa9Ype9wAuO7CY/W1rZ14MWXZ4XXpWaWMveLvwMJ6uQigB21XNHiKtlWjTe2cnnKeaZcXptftmnQhvOQfiSu++2YEZCJX7W5VCkCAIMjvNX8vqO6pMwRBnovGKWywPJowvKSsllFHq0XdTe6of8vnPn3F2g+Dac57Sw8e1iPvHqdjx8UlJg/LIRV6AiWsstLbSsZBguQOCBPZ8jWOUiKtOcztP/GwZokK4waac40ofwPVd/thGHSc//ZK4mV4af44JxfFsf3AP+Q6MwHMsKsl8Y1SxTWvZkAF/OiODYqdfsVra58njXWJjWlmGfAVZLzFX32AnsvVFdRx6cxHCP8MeVk24MIoc/f9UB7DoXIwPbnHBMjX4L1CQI/L8ujcxO6YainETpBxbg20QlgSO/mf8r8nbBkC8ZOXD5hT4AFTOvSfeONyaEoiGFvn7XuXsuxXoGKWRfmB5hsSjezS9925lVuNAsdc07jmd44k6TnmVydvHwkxLymnwOS+XM0zBmNCkJFndg+rMhNCZtaRjxhproWn/22xKpBzU9BjJNfHmsx2Xr12WH/Lh7lliOqlh9BVMFFnXMijD7BlkEKOlZyrGaljmPgf7kAMqJENAYxRtcWrh+kdrSzbOIEtWtcK2mPzlGYdF0bhcyfi8uvqr9P1UoSlL5PDPyqAQdOsc4tMQ2Z8KDRsX1JQsPaNC/rDs3/psi51hQQCyLBc/et38FneyT5v8zEOjbJdkJxYR9zEJgO1qT91tr4NqmaNGiFmfApjvPT95K9NT+kbG4Jr+S7z0hyN+Fbq0hIsUb5xFypCUYOpk7JX4HO5BCezRDYFPtEpH5Kdp0O3X45P2IOSOgBq8nu1RZZdKYIoHnnt4o+G91HcOC0w6TVvY279YyuE2I4HkynS4XVqtpYVT6HAMYLk4ISRWd38azfUF4iTu+mwzE5trnWkHNGDXWAkJTpXnxYk/3uLdnRXTshAQlKlqDhX1o/ZJCl7KP2cQvRuHNrFnUDmRsM8LYVdHp3LENe2m6/JQ7ik6MhQKm5GhhQazva0BxFKvLXTRchqqs0qOx72BS07mARFAvL+372XMz8hmAhsoSUencVu3lCUwioRiiKJIvsJP3wXqBFjp+IMxNGGXwZnWl2L0/KgLmYMruXCgFz+dt8fyIlu2VXPeAaYDUWR2N2lPJiyiEXxFsRQv+4qinesONNelp131VxuVnMJkDYmWkhCzB10vnK6DYo9oNffubZ8W2pBXJw8SPbKoU26uikraLNiSMGVrzSc9OEe3/H68OD2sFbmeMP01D7avu9Qn/FsTv21XHDU/Nbc97Xfu5kYTnUvWX6o4y8MoRBLULgz2ZbsWIkvYM/ea6tO+BkW/q9nyqzS3FiV2L40+Mi/tzg/Ms4GBABbueUJEiHptyr+X4J/CQ+XA4pLojMw4Hm434eLM4r0qPO0Me/HvValYqWsGOiB7Aw75uPYh4SNgAk52hrcWSL6O2RVROVvLXrNQhlEu94BCEheuq6O7g8m9UNRcVr6EhV7NHedrdkkaTRLzhqc+oIPY8MYimLO87HfnchLf9/i2Xe5M3Qpl4hwqi48/L0fX9OC3QLPgl8vMxTqMPxnS/+py+HbUepvPiwOrlIvAuRi4YbbXaBd+Fp8mdiKIBqTejDlsJczmkFrgNd1In9msNbo/akAzA2B+Ep6gDV9R3Lgusr0tLUWvPBpY9oBXtPlTWzCAAdqFoMtPc78TJuGYsi8/K7YPgd5Ui9Fvy5fGfNSidOuW2wMZLMNJV8q29r5+/uh0w3QY6R1JrmGkWePnpdLuMTPMPsZSrxH6daSiqySBqMlQ0nF2BhRrIdn37eYO0UGBF780526IkPwXN+/GbMYPntSDgHKTwrwlJkAtofhOBcB4mQIWrykDLLFq/MPYYH0o0whsAPkbluBLrjLsZjPDUyk0kUINNVKAh5JSGT1UsVG9Vk+nGccU9tBIrYYcFnPxAnokTYAn5VYOnRrjIpoExvfV11UeNeEi0ZRY7EJlr4yvzFdpusQeqHNWaoFLp/PSkClJihrtTRRMa7GC2yJiiiiqPoQ78BZ2haNPUlkbhR4EV94vmStXjRGcNACV9P0En47rSUGJbUUBgwRWAEqkxHxv3pNsDEnzqPq20U0ZeHJ2UCDF0iE8J0+621k8DMXTYGZ4htCv3R3093tIWZb2pL1MrpsEZBVTNI81KHC377XzlISZJ9gFCuO7yggueM5hdDdLbNKrCA9zTnXh5gfHugjgl9NIr9UXlWMw6vgXl4RqeNVaocu722Eu6KQ+8CbErEp5Qo8ANZ7uaH3rek4/Nsbhvkd9dYPUq+kAsZoNXdrAg7dhz2lVFoLTU4zrSZctGrhqZBgIXKsPnnEyn+QfOb3gXiAhRyHWfloVB7280VBTaGB48bfL0Ss5z42/wEzjCpzbyEpyMpFfMC82rIeBpGk8V6vd5zWU5pb5gYt7+S3IcFek+Td+IfHyJs/okUgT7SK6CwFxFij6uTwKyT1QNUDxvH7b7FM8Gk0tPn6Dfx2UrcDbDuMhJHsqzmlN+ujQIjnX2MBxDd2ix/cR8YcuPsuN1ZuBwe83sG3PVUmhE6MmbQ6UqGtuo+W3pruKP4aaaVcIDCd97V9bOsxv9ckoqKWw9kmICK4USMnqK3Wwiv/OWciZ2OXGN5SqHXmj6Gfxr2nAx1FRUAORxbr7c3QqPIJS3zK9eQ6tptGpcJ9HNuF7ctdlpPB2nLw5kBEZ2tbrAu1pPRg9MOjJMtWK/Mgrbps9mabNbuYskO6pyUmNhRCWhFxegcB/iNGdfN24s/+ydDRrZvnARZvCSCPSper4gIq1nMIxdyKsSa3zY8DrttK5Lx5EFugsrxMAZU1Xcza9GSG93vuRVCaMI4KSHsK7tZWTX4UcByXHQnA8EQcnGvnm2ERplBUZTK8P+W5M0QpJ+rbT4T0JZ+cXvTgnb+ex0xnwMXM2czD6AebS85/gtK1Z6tO//3gFTyf1ptfBRH3gXaMqZzTCDxH4JW7a5506n/CIqk8yoYRJHR95UsztyRO1KOknKbqtlLb/CLejSY1zB4yVYCNiXyAf8nQKa8Jy1VcIEIH+jK2xU+Jmw4ifXEvQDxTwwly74czTASVCJcQR5BN1qkoXJf0KHHp5HmTvLG7WTo/z1uOOKPEdl3guGcKGFs6rGDeIoBYE+fH8AXYUGRRzsQGmTpyzdXFDyM/NcR2KGSFNQrhMJ29Uz1B1vOkp4zdoP8DyQnpRbKweuds/EX1Ad+z56rQ3+wnxzoJndWTBxg0agIbjl6JOU0I9w1xhpYlYD2bZhHHP+49F+35U26TcSCbgNRh75ZrY5mMbnSKI900rtQ1aSJY/wBlVC7AqbvvKGVm/vLqINIXmsupTCH8RCvDvdex6ECYBHwKNLCWre2/8MfNdXZdPwMvN7E4Sym+5GTuzEsVwzKk7xZG3bCREPMrQMkMf2DRMec+I65WfzC8YyZmzV/4qrs0VzXQOC/6smOosRJVVqH7XoHVVGQNxxAqfjrvpCPwk8mdWsWZggmkWdCJntBS7BJ/FRfUivX8TxH/Dysp7ic7tjuM7L5/2Z8OZw8X9qbiizcUw8cxOaDAUMhaRF/JO/X5BuYNB+gdktW3/EnBP0ceiUrCb27DD1fKiV7ZcELsyKwaEWykxqNhLIpo61PZ5YJ2pVpi/8SPWTZG693jVhH6NNfKMmVw0ppB3ewVqGQHot7XO9JegtsBlPeiuSEhCg2anG7zxT3/NgOX8Q0jEcpv+Df2j6zyE8ibg7ncrbD7SagllfmpdhdNFqolWfztSMjmtcgNBjFCZFUbdh7B8FCHS97dCQldByifdDrbjT2eiLBdV5M6B+Cb8TuFMmpZjWGA/etujpO2K3c9dAMVu4KwY81GLtuZZTC2fpjn7s4wdSkgWE/+SvrlkvdPL3wbSp6pxOtvc+A6X2HVuFVEkMxGg+G+lTLz/wFemIKD748y8BM7TbsSOfretyn1DH9UeqSuRt1y5znO4/sG9krx0e/JLBD2m3lHDlyXF/TRxtFv1xHtWlkW3h4/PHdSb7VLRF9FxJrFJj5BOtvmSk0gdEpTGWd7TlgyspqL2vstDOwsbX3UOcsgef+RcVfI7gCyfPbKyo+nWqymCvhhYRxmnP7ollufAkSni32ufdLiYA8WCCYTmDDaWxRQKUVPy0XJ0NZKd0mWy3oMwSHHsy4iJv0zVgKVNcAzw8nkmCL+qpbdVSLKvOE8ZExVnmLGPJcCLmsK3MFGwOfyFdZvNDQdxmdhP8ljyK/JNxgGTc7YNYCFM/Wjkq+tpx7jisx574GPUz9FvY+fmTyV+f/FEnjklsFaSj1Ja++C4zk0y1gK3rtB7JFczU6Q8Pg7PdqFA/SOfzr3UMNKZ+/RSVb8dclBHgpDxMJaLrO5elRFrSBhkjcNLbMI3DTemKQkT5lcKOLZhTfm5yKq+szXS9pihpX8hanK5refCt6OuyNmhyu6hBQsv/aqMKVNdi8AaAtd+08yPMyEDFIophACsG4URiC35x21EoMO70n9lAwqATc0kJGyhimzss6jMYwuxiYyFyPKWGGEhOvmbtAbw/FmnF0yQ3Oqxc9gKieo67Wz42k85q7QmK8gufmV/cRv7vfv2oOYpZJzs8ZmvdlPmOUW08RMbO4cjtP8H5ljwNZDqRYt+SyGki8m6D4YCNC7jGe/MyFONBosFn9OjoWjYLwqbkvY+V7pqfrOgB4R+Pmrnxna3LaIMlr4YxB9mnEam08d6IedNw4L6Wz4BbbeXl37XQSSIWCEDAbX6Cx1kyXtlJPLqJn6Z8sbWirG9wIvJgF6uJkudwydYylDHspn0+mjTsEwIVZZ3fBxzQs94yo2Q0WGjw9YB0D9wa8vS2wNKxizNr4dI4NWLykhI78Hloi35Uo0CD4+GhHOlr5KnsVzgB9YKq9MAKSYGvJLxLzg9f1Ff2CYJzvsR1YcxitPwY+EFdPEFPHIgRACdJPq85gDKfnB2GVbyGK5ZoAFr8+HjgIdgoAkXHBC1HVLSbWDXLXZBJZUlm1/Dt7ODnIDpORuW7mX5pYJ5pDC/cXtwUbTfjAPtWAJw9GSaqdZS7VLlIfVxxwEBfKiHERiYB3sM/nXswgDNqzFUGQ7lRHIHkH9mIwG1pYS5cTQhZGPl2Y7fMluQht46NkfGf2hR5NiqIps5ESlIjHWC4cogBxj3e7VEZlPJ415VSrl9UvlXQOGkTW6XewIWv7HbhnrS8JeLP0CgpRMG4k6Vkk0hTThsXIT1j3SPVtLOUh/iz3EhMoK+ifg1ppxeBhqpbZ52iYJxwKu1G7l/BvKznskaJjpI1gEMbfsEHaphpsGIVGmCBBKlL/xeGqQFVdobkfF6UnjwqBpbp0HGFDACC/oRt1C6VOaGAG8zJ1gjzCWg6SYUYmtA+O9dG5A4zj8o2Y8mTls9fBq8m+jmbsZIHAB6ndFtcGn3zRWid+oRvhoJRscW1HJD7KRLiRXv4DNCX2IGzU/8PqToYJGb8P9gIGSfYQov/ofTen/51/UfP98fYeIFNjt2ggPEjs5CkyiIWdzPuz3wZjFjy3sROv9G+W2HFJZkuFYHUWqjtY8RuH+mFf1bT9BYBlPTepYAikY4i7wBkHKt87XFdD2gpwlq4LWPXjXMCmlMfXiADb3oZJxmpzkAMw3p4YwsKjT2709WHuzyWVs5AOvNpribhHUNR8uI96Y3SCzSgGBOj/WxN6NKQvdYfmd0u5MvM/yU04/SCueZatYLwNlnTzHjaXTkT8DdpiBuDStqxueow5SSD7dcBh9B4t57e6HnZ1d0LbAQ5h+46DaENupxFHNwcawxpacdAsDaHrF3Zjw8egtLbXXiad2KYipbxAeo8xAXLK2JEVGSnsmsXjDkkZ8mEph8DC5tRxrDcfj86AMl4slgRuxoaEyzsQgFMO8AL0Qf/6HgeqpCCilcuhtDWRvvzvY8FR2HYDiVMemibLhZU93LhF6Qa7+95F7v6p62BUp4ETBnkcEMCo++C56a+Y/Rqfg6s1MDVHuzrqpnWNBvWmf5F3orlsR0BPWX29dlQUZ7nnkDntrZ1hgqwwhag/pNgQKk7N4r5ExUqcWL2RyL82mEChq1+u/0fGaF67vI9HQGaDZVILMYTef6wW27rl+TgwGv+Xe0TuG8vwJBq6D65HrRJC/cG+W9oS2AwowpLXDO8EKtWL+xsfVw6+Nbmhvsc+OEoOeq6ySMuWufZyBeLWYMorTKvJSiJBFOIZBphCUMmDLdClZpq8bt8soJ5MKrUMQ1Nb/Zz73CMkIyYh0qnxnEWyLcMysfe6+MFG8+R4MMD8PNv3el/FduC+i/+ei1Ca7ct16O9y0Pc6XHfysw/7g+dQfyKsjI2nEnPgS+xJpG4dO19B5U0x4J772Dfyc2/DPdvaHjNzK/zONtG70v++Tenvc/v4wZAHQKqn1k5yv4fHM54daLWAegVwv9rIWPYuzx0+dROxFPIe6cU5rir4TMFQyJCLNYiXw/ewDYvz56dXaXgUg8KK8ayWWzNrqzrFqAVIFLCy3J9qyCe6q3DrUrwhmqkyUvCcv+fqHShONn6bEngdlgAahf5U67MUvfIOUwXRhmnS2NXx33qRmJ3BGf6fPIBd4RtoNWNw62tK170xt0RH/SjXqWb482THvpPeHxsqeYfnEKcukkD+NnBTVk3QLnyViKvsv7B0uufF9vzWeyc69nj2CnFmwUBeRvRoiDZSkaT7YnxLcuX9vV0WE67EYLsYvgheDD/iwT0ZPaDzmf2KMfCret77elyaiPUX2RbX/hq6FRRRF6nzrwlUQCNF0SiHYagxS+SPu4OYuJVDXtqIB4vNwfpYSxWxRqVTYrk+dQQRpoV5QA9mY1481/bmESTlCo7tORKbrkaIsDMy6dBoJ8fLsxmCBjWRyI9MuR/4KucX+Hh1fc/HttHsy1L5DB/6Yu0AmBANuo/Qi5oas2NKKQ8cFmJDFlDrZ+4vNziuh+N38kWc9QkAOL4L9pCm/jMOyU6Et9rEgJQqtOGtP35f8cFx/yPbtKHpQLjO/4rXUtBuVtC/eOcn/6KxZONMi6a6IHtYtA7PDVnvSm4w7xzRANoVochrocpbupjDJq2mV04nnRZXeSuWts89EjGj0i7g5dwbwRamWMsfMi6QkJ3AzeKFsEgbLHU1/CYRK0wOD8YRpSZERvoUbbIpIh3ZXt/SXU7ia3zW+F9eBcGpErTa9MS4N96FYUwg0xnJmqvXia48TVrgYR5MMncCcpso7sPeAu9400Zz5/xX5LcDud+DsKtbWvn//agDfUup/7I+daLScW0ohmdViiy814eau9IuCzsXfSFyxSI+8bg722wQGPhYkNbby3ju9Q0gVU7/5dOu8usfi0/uFg6c1jRQxE2yeTvWovP48EkszI07m3Eus313wTUYImW2Hmfz5aVNOgrmjwWy6RY8XwQfdyLQNVd1mEm1UaRhpOmfbw+oPccpWpJiEdHNiF+Mg4JZedJwFoIiEbbR8QBKzjkqp9W7lVD8jArmrAsNUPULJG4RBahGuCW5nhCH1qA8kxP3NKDhU07jL4mlHdM9Ysy3f7VbT1awD78gAiv//WAkErpxkiHBfdy5Ie3/SQNPp8lh1YiGZLHMED+a+ldN1jsanUtY3yCt/3VS3kyOwfUwjUOyoTw4HsoWRd8gC4p9+JrUO1+2+uv4bCF/yaNrh3aQz8avOrWv3DuWAmYCdm8REd84DV+urcWnQT0z1OWpmpe3QgBlA09ogTYu9BhO1kYF/h3do7pX3zWrAY+wT+fN+KoNa1+0OwLZJY+8zfQQ44nCyJu9FNnoJJ7XXOiaqoTQbNI3kN1YZv9bTYNOwBXS4qGd90akdD0O8EiUrmHJu3Xyjc+m7sae5Fewb7KepMSM+WML5oyzEpzuPn3fsZCgSXLbibUfU8iSO3MCfFOD9BuPBzQcVr0mAm7rFLQAiAq8MmtDca3vn+/jygNLoBCT2HEE90uyYJi+KpaI4bv+Ji+H7ctx+/7uD3oOa4R8o/jubd1EpyBT1L5sx4RM9c72ImSw75TJSi1Q4LKo3/2bWjmLiNIjwmdKN5DS+pKxXLRcrXrw2cLKhiN9yhsrXVIommSM9ryVj/c5bjZxsfB6OLx0T+x6SrwVpR7fNJgyURc8ElWX0JyFhq6sScF19Y5A2OiMfdhtnWRaYTwVVSTcZLnifU9Ub3eJbis4I3d+1Q1sI0KdrEh8eCWO8w/PX+f0BOuItdQ5jmXbUA7/NSUY63nAVsqJaIvHMgBcO138qPYT3Yd+X+E8+3ObjBhCm/xDl0yfpYW8ZPgZAq1MlG4JBgRup7UYTWTwV05GW5H4kGNwqzwZ6OYdTHDCeMXipnOa6QFenqtRbG690gCa9H6NoWholdP2vjTca4nQcN3WpfDmD8K4CKwdW5akWFXSfnVj3IUPrwTrWyk9yqooNqvbI1SHin4ARe03j8whHxL+Paxk5F20S7ZepowitR9+uVd/epBUG16sbrWT4x5sXo0YtckW/BMCt3wVtA7Ztrtqys4hEM1H9YpON1j+qa6mvLWxMY8lHZO66BQWsu3LaBaKVZ5maDA+Vl5mmQUQEXWjU0smwBR2uwav6ghEeSCeT2Ju/nJSszd0AXKF3hz3ffnAJ5dbtuk5jDRGynV5Q7DwgMhdLa6LDgZ8Vnr3/EmNCqzw08GKoEtSm766zvBcgQQxYBVvzF9OPbMzAlLctkRbSfGdjLlAnGCt+7Zqf7kiyKTQGxcwdOHct2QKbLs4s/P4OwrxocCsv1k3ow/9juEJnIbgH13DGtVPWYZFDsBPqArk2ixSUnJ5N5WJuNHA41sRMOhoe/Cw22KOuIMtGSdxsevsHy34Yn6uq2ElWFzf84hrBRSBgacegdKTfoEXN+CQSEJuthBYccbyQXq8kqcUg/Y3vrFAsTTJsnj+vtF/MLmBS5pT9dGlPsy84QI8MyH9iAk0+6IMaOKOCgO34kDov0VuY8kGFPkUHHB5Y0JzbDhuZ7vhC8QIgfgHlzXPC3/BhE30UeuGFzNlK+v8PsbhKqR2n0hlLI4B3vDDUkgecNCG9yhGY1YtDDKBt8y1P8wcylXRKPNImnGpswRBscu/nnywVeuC4qdL+1vu8Q3QPz0mFP6Ds9OoEqK/GSuMOhEiVZIgUK0Dl/pNouxcDYRQHP1nxcib9XLGkqbVFVpuDIqmAYdgPVEii4D/Mwt8xza+8gPk33PkSNWC0l0F85gPYMlhhLRc9nwM9ZRDm9cvEQET/02nITHb6I6fTLSKXJ/zSf/UBM5QkJYoXAlc5+aAjf2v7ZUm6z6YapAuQTeooz6qw6y7EpVDQe+Mh967odGCJ/AtW30s1WKiCxRRHhGKuTqPfuqwU6/QaYm7PwJW9BESNG//H/eQcrDnDNNZThHWgul9IDEC+6azKqn+P+apYHPZ+safFrcqLcatekKPooByhAyM3Bt5iRE/IEYDMNikBqxfaDAmhMrogO+ABUYROQ01MhLZQogwuLJ7kbq4V+c7sdXJS0SPxQGrVdNx02hUU/FlLK81hq00H6wB3Q0KvIHe8SPQJ/gNcp7QdFuZCrjZle+M+U5cwLDl1epjl+8zKYSLjrt9mcroBd8BUsOb7XK7Xit4LBS2R3UIY6iKZud/ImP30sw6Aa/PMhcht90WZbqPgLyaga0zJugJjNdaF4UcPF8ym1YBGySEVnFsh4fPvK6uhPB4R8HNs7YAX7elxdzpm9h5KxV1Pus9SuoBZTmz7SqlWDBABq2qt5TW3G8jAqxvoaLuzPPvUz7Sb6VwCzOP1K3PNG4SflxsOayARKB0oG+Bp2CmCZ+TmJAM5temAtbed62d60K3vlxntP9bnxeTrdT5LBZI4SPdfepuDxY8ZR/txJUw66uG05opXd9btQpP4nHmkcy1l/CULqqU98RQl7ZaSciWH4yJeheFlKN9giBkIT+YaofMGUhLkXFkbq6iyvY0nDOupyLNiyfgFY/fG3+NaLMVDbnXr0WJySHPzDbpKFo/63Y0uC3yTPre7/1wWhkvIv1G7smFBdqJ5iB4flgKKcQ5XL6H8B18wY3gguhfJIocbtRU5e9a2HiADjuyWCzWnWlWvvx4cn4Q7yX1ucCkUQnulZQ4szUVApAYtHxa4E/SjVKwpHggMDa1/caSxPIcCu3DWWNbSKQSDu41qUGmC3sHbTw+Oravtd2znv6uUWYx8YrMWK2W+upOxpXFjVXaRMWzBZDs977+YNu+pwBSaMjcY51kMUoYXd2s4H1Z0+T6pBltSPTVQRbZPBb8QgBdeZPzc0m1b1uFTA+Bcnb/TmsiDvFmucGefiLwRXX8Ot2nYbUCNv2cSv6eCndjHNP4ya+BfLOktMrApo/LYAQ2jXoFhCk+r06NXW2X3xVK/xbVxJ2g2/ZtYXAbWNccD/gpBHCR0SYTdtTGXomTMDOFHw7jvn7o0R0coy1ym40WKsWVBlMGOOh/PtkEbV6Hz3EtqNvHSgNpJWm01XZY47jhbf+MlSpp7V+AADzgBCHeT8eacPTGzbLPR+IPPa4Ni3yTAnQOYf6YavZecTl1AB3PxLle7TBskLbGnYL/Wj1ZUomscXkRDfO+Rq4cf9ZbxItjQFB1rbwHzZz6Xpo3JDrn3902PHhXVaLhWrxSbadjRLR11kcSNfL5WRf8viO1RE8EKvT1/sWBg2isdLWYNHFvhDD12N+WOUN7dGvCyFp0nICRJfxHGr+C5zVVw3UGgjjoaork1Mxriwk12fwstBhMH9xBumF1JLf9DYZzR/09DjkhiLKn+/riUIUyjNqNqWjtrm/875oyh6TJDtO8vNGApirPMIi1c67Qaahw4zji2ZSy/lNUn+R4acJd9isw4y7P542eEB22qVWEZJ7uxH2KJYUdPhSE0bNjVb6Fl6esFeJGSfiPz3IaJFnXVSE0o8CXfiAPwbgQYYoTsTRAr+hYTcCj50dDtCSljztAHYML3ke29iicNBJN35tDxqDXH8XRO6EgHG/E7BWHfDgU4lKtcD3o6CQcXHiDfFPh3uUjuhZwgyLYhQNeP0pVphML++D3lbUlqaAguWuOUAFc6xChTX1dYAvD/xUFoOH6aMSv6M0CAJg28PVOuPUYF+AUf6GadvSkPxXsJMFD6rS78Dr2JqEFKNcG4NfK+YrObbtrdSfuFfNTPzKGO3x0WZ/XB70/fvS9KPPMLzMnVeo0gFolxk3ftSKZbZlHw+YbhmRinuwIYeSO5WtjvgQE9gSBdGEAfFT2mAPJAZERGZKtu35hhEtoBSelaDhS7g4FGaQCWTAkJkDUcuVikRC5tE1zOCUUih5jGpCvBWiyq5dfQsERkAQioPJfC5VWhNYBJNrpvMpTQha82o0Fzwb/VDshKyNBbeCo0+dQDj9R2UECj+csrzTXkbHSsHdcbLyKyHpfIiFcIjf9GJSerKacb+BE4T7iqXR1v450s8ih2TGKTn8fmSpUyvJKerGMPkorhdaHk3EpO1TIRrMgjw7AJnGljPM71cO4eJO5FKFMii6MfhASRx87QacvLvZFzbfoLO7/FOaBtV3pq20rLlNDg2ZCT4VB9rZ+W96/lNzLFuhXEULLglB3lwt2G/a59ho1cyvHGSPG7IGfS9sVvAX5eyCgb1YLm8WqsX+7L2j7JF5irOM7KunSI8OWTPd1lRwFwTproUUUSv4XqTHDq3NPdGWeAkPkV79fSiKXi9GLmEFrjcajTpxXYUEXmXJl5+h2hQqpxtgvFQHpoG41uCnkv6VfNeCYJj9EUjVv3zVEitaQvVwNElY2HWdnxN4JC4vU5WOsZBtBqEi6GtTK+ov9JJNEN1AzfNyxBBero0kB5VlGbJ/uniVH7+nnTmLVwNI/LrwAgreCAbDV6cjX00++MQ3cIxinsIGaerlp5WAUKpxOjR/BLnjzZBCO4mQUmlwlyXf6Tplzmvr0iVqwV1L2jLd3X8yEL68qgAnAQux/REaXJcVXmwy4DPrDrLvGIBmjfgTwBOZCM1/VCi+jebkWknBy0LX2LRufSW/2m1n+h+lJ6Yg4GC2ARut3gmOleSJBqW1UpvYrI8hY4rAWydCNzctEQD05b1G1+P5hTBj3r21iSVwC1SfjIweRGlNWY10jt0O11pUWZzmNpThadoAx/WQqE5/R+f3y0DH56m2Wym+rbZ2A8I/QcVgDXSFTYHUagLTnJxhcUPYH3vy3870M2pqr3bUEfUR1NXGgEQ5SYNkWvZFTK/M9Ysqko3EVGDqkWk0Fb3s7/0Z3EGOjeSn87Uh4icK+yKKLGjO/xgyOCIU5win5q9i6Wo6Yl/aHJJvZvpdS91YDUkhXrdbEmOYrJRfi7l5yHmC+4C4x9jwPpeesRlCqEICodFiTBhr+f52vUTIbsZgQ44jg5RN6UFODwWeJlUuLEDwc/3ePqCVaGeB5vWGdbSZUWzO4lpZgVBS1fkhbVuSHN4v9fgkeJm05M5NQuXuRCzKha1riNMofMahV10xW2nPG4Rep4TSrEFCiBmTAZxKjZrJbmqBT9AcOnlpz7nr6U/3m0zdFTqGHx0a4LbYF4IjOt8gSTp6iJ+fWCl2djYKsUDH1sxQk5DwlFP478Eu3BtIC4C1FeOZfHIRwJoamAX41fkqhboTjXbK1MgaIwuaYHiPLNAAS+eWmr7zhdjUEnZ95WY7/HXcQws0FQOPWC2eRkEMcM85ftLKhTIh4ZYjdOcY75C4tlxoRTg5fkczz5V1xr95+ffxKDOMy3bEfNV2As9RfRgqSc2T4xqMgd2wMOMBrEHm1xYW9iFTwdkgcaXysdiFCg7MAQCd9Sj8oPxbQcOh6nk/jRVk4r8rGpaA5/e31ZWl/fwrHbJ/xTbSSf4ID2WUOcnOGZ0c9wdaE+1dlGFsRpQUqgSzP79VCpHD91Gt+rvOaj/+7HX9fA6XNopi02t81RjLW3VNscq7990U7i5sah0pHe+3v3A4Uj0culkuTLv9MNIEzyUESnZXDuW4bnEUX9mik9i72I1weRKyNMDW4Y96rtkAaNPbP21N7Qefjk6bOpReuD7xBs8zTVpy0kGT+nxbn4Le9ibxHORBs3laxqxpqqE10hmPIkTsbdIVNcmtK6JAm6T3oeuUXpMWNZP6dIuALx7N+5F2WQeMVISwEIcAVsjKDW71vFYGlSPVFrpEMPkPx8T5ePChJffVdhyDYpNCpefQsIibgAx2GxbrMue3PKJSHxH/ygPs7yQn6zwmkt26zQA5vVMjIAbzbIsIu2z9ssnKV5q0BQ/ZTXRYdMLgIPslqF8XTGDYDAKfsSXO3qkyv1Vfqk4nwa1sfOjBnFXglhpq5IKIOThRNSfgiff5dxJqEbhSwdQLAdAUafAHNCI22E7hs/qpvEsgaCO6c8kb9OVghOP7N2WG0iIEhv+xYORa4FMFzrsVOvG7IlWFOckzlk2hfrWjbUMi0oJz8+vLvzvzp4rb2h1GBDWovuHqfhMMrwH5Qzs604aZZlXAnkML0hYVJwa7+xUpl/srhicZDDGMWcElb+xx2GtVabQ28HrRfBlXVYBf9efOajeyqh1gqkxKDkxclWP1JekjmMKlAKa98iEUKIpw/eUqKJLX4oGREVKp/najnRU7xPkv3vfWvzroCaM4uhjqXdhmOb27NkRbta7VB/NLvOXXHDDivSK5WFe+thxucvogweLxFkOEIs4+qdkkiTEiV8aVwHL6wjQ7bt5ro7H+85loTBXkd+aZuEnqoSQoygN51R6HPlCRgvAp+AgjYd4roCR/QWP94Ovct2Tk4VH5Lw3NyygiPmsLeQ04ncaiCnAKrbwlq3A2YLwZM1TTEeFklPYdQ9eFocOfzIOu6PyMk2ZvpEVKtuIdjSvbYdM1YfmydyNRErolQtPUdhO2CKi/e2Bw6PnZXdJyQ8YXJuaRT3cA52A/w6w4eV0Z/grKi1vK+rneGb+q4s8lh94R5tUaQcfDlPXGF9Z7Sw4MvowTXI4SEGveyKdXb2P0eXG3j47cjaINBAPOJAvgnsR8sHKjgvNDYkOM0+b8vPQlVQcfmY87Y8GkFyPijKF21H+ncwhqi1XG5LLBdLkqytqbtm/+rz5JUWMdudA0SXBgzna9Tu/Wl+tT9uSDzma+CYOI18F+BlRnby6fciAoDQQsXUO891DZ/sfn5IgJ55EtLuXBpYjfMfUD4LoalQ011zRBc68tYVdpG/Lb7cgL1v9Er6TKTCAQFi9PEm9pyIq8eKbB+T1R0IzYgqQbFnBR5ezZt07b3WhoEDsq0Tv2zf4wd6aaaLsTe2TEwN3c9TWo6my86Kb6hyTSub4YimSAzKenB1qmMrXIiNqjqNKyvLIboZ0vkHd3c3f+kU3X9QP//YuUToZsJt5hmbZ5UBhy80bhAtvuqWigSX2Escx8Nej+V+4ERCfQUc7du7ca7vwjtECRFtWpZNHROROek4kHew+Lk7/zcRYfnOnYxJD+tz/WjyDgWEndv8wNItBWWpssraaExm2n9Ibp/09bg6Mmb7671lSsjW+IQniyBdYxnH5owP6qBLNkg2bPsT7LpBpczIUmGHuSDWlIf4lZdlxHMVIVFr6IBGE6d5+KicvYu+pCbjdSGs7/ks92q0qDnx5x6JQXWI9/+Gj49KpR0h/diJJAkX6a95Y0w1kNFM9+XrieGV8k1wfJfx8wlgg3WqhFmSIfXgurI4EuPSKQg7If9XK1KG3AaogA6zfDupmbHf/+P8U01ulcDv6Y1vpgDwhyFwgNnZ07BxOk0MTuxpKtgiIbMh00TWlFy08hevdzWOIqaRNiCFUGV1v5uOj75j/C8DJ/d13AjSSzJ6EDEC3stlcMaAB/CaBVqo3xkykThc2gtHX7jY3UkvBvMq4AD8oUxR1quZkVbXXQAz/b5lTxF9Y/DoMCYJsuIt8Y99DGZ5IsewdmuTgp6pLxHh0SheCCSoyu5l33yq/VRBRF3ysfSHWOUZFicmUxwVOMqll2bebz+0UB625lyf+DcNmHpj2M2/zHbvL5Gx94YPPliVx1Ru8ehueMIH8uEA5Agg/s2HYTaKaHo03IVmmFkneoBUJ/L6PdVImunHJ2mYoLgM6BzxQCBPiZANzpft6RcAZFJ01IdQQfjV7G9QNJ7vbsE03jhXNOW1dTwCTgBtCB8GXS8+4Pb2SBxtteYjm0yMT1RFyTU45J4RSyrUALb7nXYxIkvrUD39Af7IKXdwTmAEA3FPWZfbSo44uTZtKM3dtlyrX75SWJYggEyaUROHcD4D8CVNK4Sld2OmQfP6WczW6bIGE7MSxYrIqGF4hFa90obYh7yrxazXWaO8SgCNIYwrRQ373Ijn5URY6LtD4meFeFbKdem7pOeR6tXWpFW0X3OhpcOq57CbPv8FHVeQAtWbcDj87AfCP94sG7PENxxRrFgLA1GIl1TEIfX9xSf3Pey2cL2tISz4ksmCcNO5YnTr1Nz+T93hQpr+2bNZ5BADFtUnKLSxVCwdIGFtrad34llGQntrlGbLrS6+RwsGDo44uTG5vSqOjAWfXR3wD4L1pxv3RaPjQKGotm5Pxcs4t90H7L63ezF502F1VZ5TbFKvS20Dv6M6B4J0j1QhxcqzPWkrBuHXkWLcaTfI0pIA0oimOzsU1xdcFlofz1++/h/HDeZNA0kiFJGOKF+vhSGN38HNbR3TWJDgE3uH/4kMT+E2fO3+FtYEKd4IpuUxhibhP7yq+xIeLWOn1tIa5QjJWtRklyEqUT/Fx/IGCb+kJBd0Cf4GEAhDzqfYtynRAnuEaevymrqxiHwu5GRMKy4e6zjVohGoKJCtS+ZfBxM19G/s6Ntk7p3IaBXykcjchBO67pNf0OrzuDbDY5rQ8PImNHcQYTJcMRR06kW/P18/7A6jPrBm1/QgqsM+NbQ7mtLfEyKikCPFEbrqKOlF6MQsXenGjKHfJVZWKnIQoGLs/wNOaljBCn8skxP5Uw1pofD71Ps5pkO5Hk9OGACwXfFoainXm4ArNIK9cvkupMTItX6gm7YP/VHhd/0fYxLUMxGKPGHB/trEeQWgn70Ea7rTyLKluyTtKRiQKlyUPF31UocJOa5ySRPJbxdAvRv/lxCj6pa4zT6bHaAN+qyXoyOyAn8XsqzNQW7og6qEj6dxERAbili7qSf/HQ6720sFKX9ozuUAEpImYQWNKqUmegiKfy0T04Bzj5RUfMFxbKkyVUTUv9sbVfXt/6sLnyIakqZkQYDpxqALrnTBEczEAoX2/TQ3pUknxHGKRQkZRCUh864f7ppuFyqKKAYPmhrP9OQPcEvQ05ya2btvpp9GOx3TgvDsU+mczoqLMk5thocjU/VALdsDWvnIFGKJfS28/bxNVW0Zx/LeWXf0AavwecODhf/4jAfX0CfSzgMPOnWnxkH6TP8wqhk8cvs311eysLAFy+PE2UO7aTbpk8QO9Ak+10XqlGLU+VdXUsB0VIhRkw7dSl3llM1DISzVS48G82CyNsWM/3+5oKW43xwq7SdcoA5WENqioEiTCB36dycpYyJ7IlWXqDOb2x3oIRYp1sd4J6oTvtrf7P7mu6pqOj3Tecjr/P7ifQBjMBVfYcJcyUIFn+qO+wL9AizkyxGHShuqgX0OJhBSy9FIMNEZsqxBpNNT+IHB60oZ3d275jUt3wlmHavWEE8C+sEwL+8mlwhG+cTfNN3/hdMjsNgeRy1Ny/VpW4OdCohWOkxQCvPMKlcBEVXs2EN4+f1Hg6G/NzbawtXH6V3zRewm7ASmJvZmaA7VkyMj1KJX2eWgQO7H1BwVn89RaUPKxJsvTfLDKr2kuVNv4Jy9JPb5+vAdi/SkZkXDLMCDsquqq4Yt24yj0R1kWAc67ZDcsAX3Vxe0MI99Q1JPxtLtbVGEnAaSIQiPMAE41FCUDWx/Z00/iC3ctM/ivkAVRRtRV4SrHXejdqHztsIcOCppbyrjy9YOs2vlnuFgH/bj9+lml8htFOg/Pcg0g0fqWnFG6JHyRVl5Jd9KBW45QkYIYxVeX3gkUrguTFMNVDkICyMJwfpsHpdji3cQhUHkOSvvMEneHIX7BG+KWenqi73oX7IYgilEx5Seges9HTJlnbN672m+1OacIbknxBhq+ZTKY6Y65N5Sd8xJ47KPRYUayE8bUbqey/otvQhTxFPd8cTZFpgdCbD5DOB4XeIy44TJaycRbI49pkHzUH4NCmFe5l2/IfPUT4FAvaQ/bnYzJL3wfrWt7//uqjA+zHribOotuWpvb8le6xKYiuLKwg9gR3+0pZeEvjss9LQz+bRH9f0sKmlYhTUy4zdwObvu1QHMVxy3ySsT72UwqoAAXqldYaLhzHdbXaUWHRjgBkz/VMpW6Yg6eLgMbbreFDgBrN1e47qmXc0ON77NIUEAZJzml4OO4Wi+nD62BU1hxiR39PE85BcF3t64TPrUXyjoUIIipNxlWSNCcWiIb0nYcZHLLDshwM4KueLkzbsfD82x8wKCIh2KaGeIF+aKRgNa7+qTzZxF20sEGsW/lqrVa5y2Mjzx0eHJMr6zA5BoRN/aAGoerxnmHkiYen5BDcRtypD70Q8upfpa8l1I3dis7PsfYsAOUxfYjOACaUIRvttyzg7PFGBbxPXHQ13d7VasQCbwanaA67CkmculJg9UBeX3pRVY1WDueiN2gD7UY5AQgdkmS2n32iSuLSdLipoKoHZ8dUm0txqQDGbfNAsdvKN6nrT2/Q6aglcD8EoE06p7YIiFVEXv/4oMYr67zPTcwAQo13bXQZ+vYQWNQKNZr+uHZE3yhNDz6vwF/GcfYpIgLaVONeGM+32BbiLhfDl5HQ/FtTbtu/Fxn0qN0QgQm9duZkLv8L2EmEBv04SXGkwBeIlhff9Ur2YrIWiP8UCfQ4dsin+159HRdx5GpdsBmjbO9VkmmMQDCF8V5MrIynzLRil7+iJRCPqvpupmIyKlGLiRQehsTdaMcBdpJvQ2B+5JzJdljSaRmTGp5AebOP/MvE6A9ZlyexeYHnN8YZvu0vCHK7mhwyj5/rnPGVhBJPzIjEI0SFQUD6SY8eykcjsgRszhutFXK0C7ls0llIC6P383TAPkAFo1fy+2NElxZmWFqZX6qRnAQwE0BQP4jT+7Jx4v9/9bS/7NWXtQDV5R3ojT3tW1uhnQtFtVdfbI1HMsIxx2FN0Dv8d2xdng/ydq+lB4NIhygqFnzMetzm8O60yZYYnMCt74Qspbvg/xeiqF4qfn7Qhkygn5vFQZfRB7Q3Usz+kL9/Zrjl+GZ/UuvXUHHbU7tPQRAmbqhIKhTXOF1ecJotzYvELVDvGuUYHZK1ZJhz5IUkxmC6YWBrrqCTa4vMBBSefNwTRuAWneX9hOhme3iKqvoWFTkfQqSunoID7L7OnbpaJtSkHKZUbwcV6rQ6vkyMsJDJW3l0JIUpHodizwB4rrCwFw4kcy7lwtLetadnB4vJ3q/YkkWnCS3bWUHfPWKZjLWnRkZQsWmL+aV6SrmpCZRAXF/X6lx4a8rcLfNYDkkWnW5GUJ/9IOhsyESWqe6svG8FH4LENCxcwbKMmcVqwbLkBhv1ZhMYepgvHR/wR1ibqm5AaMLh5hpJw2REpOrmcDsb2hBf1ho4618uOwqs7xqxbTGULMpP8yJ/5yKl3fgKWr/CcYm5KxcgmnerdrYufB3nqrIseSUZeXoreXQVBzhQi2m4CDvdVGBblM44ml2c2BG/NC82hhF+hBEsuu+L7MCM0Z+8pKmOQilyhAzNrK/107P8G39Yawb/+y0VV9Jg6EHiAAkIox/wMJLiU8qORge/ylpbkH5MTD6ZKi/pxg33c9qZfK0vzt88t3bw3UlwDAS9xlCjzCSA+GY5+Y7eE7cidLp42Xdzrk2DurjhkadrfkqekNLQenwd4RLdjbqlACPR2dhpeiBGJScN/FvDpNaC6EjUSrvWdhgju7kPbvPwl8yFnbmorh0jAVWHh8ZPMmgtCyxr7Rte+8ZZAs/VBLhsWcpiGp7W7qId7429tcFN8/1qZ60CoOC05twpv+x0UWsaAlMkzQayi+uq40gACOmfAZvc36qHew8dD0wv0k2MMJnO3wq+D4RAvisM+vAvnizGhkz/qgAiNvMcm1LmI9qUCmCDFl6cFEksfrfNG8j2kA77mJxhzxh+DWGxTmB7DU55ImfDAgMPcvZbEOSYc7HktqhSIaMKC88upD2wbVagi/0mLx0GfKGqcPEYq42/5arP7usDH8yfc8pH5tIQcEfV/5FA0jm8uGmJTG710Z3Y8mMniaoF+rCBNanGDu02qoa3/0YlqyiHLUHgg4QHK9O3m/5WBsPtndeTlK3G/EWKqRjlIwyFnL3Cd82Uu4+N3CVefbqyeY6IXYF8PzvSYSpOWPsfKgSvOXuxx7+wh/NmQcJ9WxfbT1OVI5hv+KBdyboFew7wiPqkrWSIamW5y3GiRBU1wcFpuCduSynUwwRtsfj1fl03tAhUxTomziTlL/kZBYYL1NNbh1VV4s8DlXzAJoo/+BBNTJeHP6RbQbpSJ17uJuUOiygkjX8mknYe7d7z/GyTyhLVWd0sxGs0v7M+gZo8bp8qlwvKc40eiLQbMJUTg7FjzG7wpmDEhIUwJQnMqdpqal3aGEXYTPVx6FglNa/+pPTm3qiy5X0vmBdjmlIM3uFuaRVAWhfkOPiTCEQluUeoZfCQXejZfgkoULF0E94TqNVvfFfVEgaulXCSSeF7Wr8gKRMW+SoyAv+PmN+ZqUg9UABAFJdaXsN5YuHV/kPK+8YqazuWMvKGFpbCDi0LAtRptr8kps/jSnsy3n0KLXUYiwAJ9xs4x9BIaE8a1n+OCOU4dEDff9E/cAIM01df7ZtG7V5I2axykD1nuUOqbb/BtRSrJ57dHohNebhLwmuSVgLAqapGsz/Mx4KcpxGQTU/aWq63olQM1DIp5olirlLSmf6kxGwm0rzZAu6oW1GzxfnwNG89b79tmvTCeSX0H080Aaeru8bGlUqtpTVuBtYH4Hgy7L2Kg1ub9VWk9xcjFCOhKlGpb1upbqg4Tdo/07UMrLmTsc3H+ubXLaluxnm6yBQphUWGKT+XufLhZB3SXq0qeLnrIm6uSO8jhwoWLDGs9IVSLLfKIi3ECOR3X0p0CTMVjHMyL8b1/KgpQi0zbvXiwM3/SDvqoDfDtLHqSjXg2J0XceAZL7YFSk0JVokssIp2jCTEC8SksG4m9ACe53VhyiBthd6aN3mlk/bzdE5+F7eIeRfzHsgFeq5zabwd/f+IkW/IY4ENCFejs+YHDiRgdpLA0qRbxdrQC23EaEXbcq/l4AC1z5W5ua61w33Er09+lrjV1v/6CbsyQkka7qH9+0WuuceKgxRpqrC47l4O0s1PTiwUoK5rhc4aF0qtEFcXfq35x8ujuz+suL/NXc+CRbeXluBa8rXB/iXD0RIvcsrVhGeIKXM1FvOan6X3316QbLi58CJ1F2kaEBNQd3lYbUsPebEyF7vsbC47dpJ+Xz2HUl1+BbJgG9nxVCq0xauQQ+eHLcpOyrApa4lVKBJs/gvbvd01GESxPOHZ1hTcBSUn9JqsiVaQuS+DtMRqCiQB/0rhjZupy/jQCoWYaSYTqa67yUBKb/e+IeaFOEKV9E3fK/99g5WC3Cq00P2NpBqsibwJ+tFTViKT4XjKaD5YKrBai5tnnKbSVtxjPPL4VBzGzLtCle27pU/zqiorgnyYpzWGGjgNjx/NrdETLgte0NRZlHgwBSWdl+cGQp/HR06frIZ7jSojh7iV+nixH1evz5FyXMGbN7QYKuvhQIXKabdcebHEwmLjversUtSXPfgQ0EXH/aS5HqF2dg/+z8AD67Psn2f90tC+3tBuARGxiA8mKKWEeTnJE4smdHgU2+Tla7zy5i2ybklCIVELpz7YRpHgZ4mD9+/9FXFChvJQSHP80TnnL0dNH6GJMggay+YSSYkcs0H/+WbBJSgES7qFqwyVCTF0bAP3Z948X1+OuBGL6LOQhFQDj4yuvNIArNsQFW5ngftWGOg1g7il9A43/B0JR58sPefa1peWJ/2YCK2vm0EyKTGWORCRBFVXgKs0Sq1sTWetCe/WTnNbXRHLnYpnXeFrJSL+PYHKiX1C2TOHaS3k+99apMxlfzY4gS0chXws26wSui6sYMXGwzk4dCDsQPz3VtzxNqfT2TFoR/Iu8Fgdx+qPGqe/goa58XO37TQ1O/hjLsMoKgV6M8ivQoL/3aL8apkd83RwYFvV2w2YUWF1Da5wZY6utwiJB4eP9MKo0iPqUmENsPcMgYq9Ef8agzx1bOAzPtcNEkHRuV1O8Z4Yusm3fAGx2Xl1LNH9UHsSzZtKObywUQVB8PeI+o4P8Ys9/n1wrrasUMJjGRdr2XUuci5IKTtafZxc4dZVbwz1yE8Cwlqlr/tGEx1gsSIpFlP8SW1cQbZEALLu9L5P7ysWJ3m7QweX+dBk4pkkPy2VOtWVOx0sF+l+w5bYSOdUJ0bM3wRbxz0PFV9x54IGJicoqrLXaZ9rNo65RwJEZZMybsbSNGyHLZ/rDeWN5vfEgo8zI1q3tp7iOnoqUW4OcTfiTRaNE50X8voL8prFp7+qzNlbnO829+7ufmOjgdOUeBOqUnCkHE9BotEMe6ftzLD3XQrseb1dZ9vlVdVeyjdd8Ng4UxHbjvGPIGr8Z0AfiVpSDbuVPhMnyiqsd72r+Svjq32nfzbslzWgCtlKDvwFJyXmjQZmKEpq57tr0VkEqFVS+Y5zNxtC9+6D9759xegO14nmwUxY1G8/C9VIaWqiVcE37w/JQMHmC6295MZPm6E0t+XieD1a+qBgr3JrnXiv7bTYGzk/ecl4zgVF195VucIevpLzGO1wSgS7vK2nY6+uOj6I18alwhpfWv0MVbwinK9Dzuq+up8urOfJTd6IWDi8dx+pUQ4ssFcsfT0NUjEpoLePe0lLXxHcIQpcI2nVfSnzEBEc/iw6UAi34CdvatFTM0Jzu6FJKr9q84013ltutTmnCAvGe8cyKtxj20fOfVMfi1e4sbPCwnPhOaLlIZMaGwRE2jLGBYng5XkwcLkFc+eCKSIUzy58V3KuNDJsh2/aFp8Ih1FUQ3A+eTBzM53sqHY+RyeUY+oBzaMVkHirdhV7PSWbSZMQEO3lTrBs9KErdptRwsVdg8JpJR+MdFdzUVfG530/kkgvDLjxKJ/Fk9XurWCL8PJDI1bw2Xj+DZqs05l6zpqs0rVwbu6/j0ASG3brU9cTbbfnk9yYv79Hww7ZGIz6QxVuN9hu68Joi/N5kl7DXcTz7/qeKwrxPhXkDCb1bvuqAztJ7e61nODqw/RXWK7baRAAV6E0mwO3zBpTEEcWyh/I4bTxQJoUK5XqpN112SFRnHsAgzSWIkPlAME6fVUipq5NBAob+G676lFJaZV/3zkbtw7wnxLQ92U9eyyh4bKh2r9ovtIrjcCfLc/S9L80J1C403p+7lYtyR2bJrI193i9YRF+6jNT9cJMVoqazAIbiesaD0I7NoFo1K0/SDFqSvBIVTTCahjq0HOCR14JBIW9kkKiBnMGxS0OVXt/4jzNzoVttM+KreudOmtP7yJK8F7MiU2krYijXMW8PHCgFjEMlC7DGbWrbsvSc0wAg5hQG7QnZVeIjbt9XnxdCpuxI01LyunzSTJSruthKzK0D2dCEaxH8dNH3vpRgRGSySnU6zWtMA80a91FKtHgTr2/u9kSubfg/OlA+D6yxw+DhNI5YrrKeDyzQ0rcWm+6xNDeocMphZ9ghXmFqdnvyWiF+U317nzLsL0baZCTK9Lz6klc8npru/2DVYfTX92VKw7L1YYT13kjFh90+GlN8FW0lALOODeOQnUSZJe8BaYoxSFuP/1+R6gryw10S+CxhHlUCu918mAATyAO0uZvIOv98wRMnavDQZDWFN2QpThTUiZnEFTJHKPy62VBks9W6/mRoMB6J8DfmXRCS0N6heXzoQ8eqoH5RDdjThxjk1vt30LJPLdgQmqrtd6TBZ6UE0rxceJ5JuZg6/5cKHSi3icvYPqWu/Ufhb6wB0hOctAZ9Qfk1NadcSRxL9frnlGbO0dbXJR1XSDwySvgZ0whQz/eHNQZjRmCXcR+GIVI0NXhXxNGee6AEPC3r/ZHywezqLbr/WB6wpMrv+CqGxzRMPJlKrO0vjyEHfgjGL9jXvFzXqVRnXgLaIJJ5EFD9/S8TmY10TzM986F2qMiUg/LJ/2oGICTzsv0Hp+d0j0lW0EPeniZT/IJhcQJd2ZF/+DWwDbnBz/kM0G8MUyRFSCvt0BCAJwMxnlTTszFISEfb3S73ll6ie6nzWsEJgXn1MibuaADG1ARgMCCWtRmw6ZEzb73sq6SYQPkuTuvpX32GTRe+ILoE1CHZZhIdOzkxf48nMEgc3ypQFzo5DuSQDoUrXQbWVZ7/lgH69ZxSpCxaT/w4WJ4iXtPQLBnmCbSNfwvDEMMSiz9KtEyZBZ52zPjKOUp7xK0FjEdUPPRS5N//C/cfUtNYxlLNCj3A3QMowzVeU3e75KAwxE72sUUugsdzHSSTz3AQRhBqJN8gbB14tC9PQoRdtsh1g3MPLQTtc9bxXnPGUAMmd6xRPaZngXptqtPhT/GgRFyQMoKz+Ty4l7lXQn5jbkHkyBZCsntffkgs9eIX5M+MjnAutByr3V/G8tfZjO5tWKOoz5K350ysAwvlT3DLANipPrCNqj4T75ZirDdHUYNczHQDe3AJ9iE+TxWsfxN3g4kw/xqP8oWsOOKKWXG/Cv/cBLUKyAWpBjGCNXEpBNG29KfdB7ll0MIjeaydIZ7kYF63/rUt+Pxnb5t6ZBIGkLbpzkypDJhI9QKLUxeEwhDRLq3ooYMLkWJ8rp065nWKmNsqalaUsO5LyuOMVzVZIOu4UYLDVdrpBiwMt3w3f++vybDfQWklV87nCgKTlIC+n++GinxVavVyKLzBiixiqaubHHglGQyWfveNxdWxqdirjkO7uCURfLOIFP7tTsM3m4JmT9/Ceep637l2h3AO6ihJP/xey2cxrstjqVojFd8hOIQDOp2ctB1YQX6aH+0RcW3YbDvlUg0fdapsf3JIH46ol7KMH3gSfLVfSBJ/fwm4r2kzxFNeqLTfm8Y1N2igKnHqU5pOdz9nL69Qs/sh2VwQgDb1z4p6OkDPDDlVzjWokH9g1YV4gEmBDfbJXW6i93NDyrtzw+5UB8j8D77fjmZbset0iIKOeu1HTx3uM1B5TYBhAszqcHirWakrrbxLbueJvUiXBvTxY+bP6oyqFFSM1JmC9AeMVx4nJJrNLHT6/S+EEbyZpAdKzEq0PjgXYIDEGBkTzVXdGWCttYBpTJcBP6imnCOwFLEc1Vn1kN5814Ao+xI1HWz1r7GVvDLV66pc6YoYzUiNTcpxizPjxSZx2AljbOgb6pMTHV5niTqCRR8HN3EpTxtJ7BTgFStffZLa1Uad2LQGH530vu4mQEV8TdvflWNt7M8HPbqnPCInaD47wnEbEKY8MC1xA5Gadv41HL22H1XuH58Ztf9fpbUonsAilL8wwn6P831felhLUOdWwac+ojF5S9h77sKlvjQ3tsg3GP7kaz9ZsP4A09Z91S08elI1YZPp687Vq3GitDxniITcpHfglnB+TTimMUExGCtyE2jd2SS/ZjpIPZf85TyIekTg4XgrILsZpBfDAq6sPYeo0yKFzXjzsVHA1IY8sMWK83SJ1+7W9yAd5cMKeNj2TxJ3xskmOFYGs/dt0FbesvSGHeOdSFNauq/9zha1sn2ZHPexQFJNBXX53/mLa88QUavwkMmPGQ0uw08Ocs7yDn0heUffsWXG2FSeUW5h2yqbrY/iDmpv1oq2925rn7GXFC6LTRe56O5YwxHjP89xzAuqs7Xa7uwFNBjEXNdw66T16ec4jVlRsBDFGHts/kli86HlQf5fkZghPBIEqdFypZncjpm6PijnJvvs66i9A4aV9S8rfzJxc0ljxeVQnMU1l14rcQ7CF/k8EVDJ2dhyY3MVGPlfaeWKsRlm6oBkJ+In2JMJkLNw9Yo/9qF+12ITXljA2RXfWe9hfW5UJKBuayOw/xtYuRBgSzEIG6GMfa3ZxXYNvWJqxYkHhYJFWmgiXMinlIJK57f6UONrjcqu1hyZwq1pIn2HbP4wfqaUQxg0tF+tiXr6wpeHxJd1nv9K3rH2o0Xy7weArjLnw1V6HG4F2EmPgjSDiALvWI7XCeNqzbBwYrSAgJgcswQ9Zc93sDN3jP/gXxeG7d2grX6wztFlFJZSBYIrYkTW9kvwTZ0M5fi0RsxmUNPjyC9zvMDgh1rdEoA/1+BiVMe0yFAQqEVlSIhuhTladebvIrX+bkDNjmkaUI7yOegoY+RAW6Yf33YkEQ1DpfzpWnoCRlRKGe3Ag7oT8uBLiRQXJ1QaikyhYi4lxriKBNmgVDzYGYQodmTuJoV1HuHfRcrDyv20zz6qoo6dM8k3qvMTrdZKUZkIbmtai6Q+9fIcFw22Mb67XvsWB+NM8RH7dle5fHD9ZdjzbUcI93MZ8x7oppiTwK2OtTtehtjjLEtrYK1LjjFNs5QsCpijj9Iu/H7bmI9xziSNkMLKewMVUozcIhiOW6RpA27sc0uHvsdEsvOfkmjOVpy86hDanwuKxhKsuZIRRbnicj+84HPOCByp+JN+/aTVcR+75bRIjCXIpVZaGiBgfBPO5ygHY3UXJwVkC7bHjBfGSRJSuNeD/F0S5ii0twkITRvRZmAcJ0Lly6dE+RiRUIvHNvH/stM4lMYFdgNRDTH3fbU2mfsmgouZG3/gDlGWkctd5e/ggLpbJONFVrAiUobJrhvv3zPy4yI8v7Chb/3YUz8o1vchzx0nG811bRkFMERZXeV4F4AdqCav/F6XPtMWIAdEXvfcT7hcMpUtrK+ly3iZbe8lktIhOGhQRg6Ib1/C61Uy4FSXaZjwgElbDLhdyBasW+NnqP9GPJEbvZY4xZKSWLjmwyzSUMNwT5mavN7ttj+3tYesKEbjyBuPRU0IlHLq/Vd+u1NHsYWoKH6MwmxUWOX+tPK5Z1If9a4WZsjJJSadC1Gg2T14KVlQN3v4ON/+vpLFcTqtkQJqYMuxYQzuq9IHgOMQ0jj/BWbd+EJvTdImZ4EmSgBYynt58SVCjXtCjwOlgDzcqGHRQHCFlN/Wrr3GGsqBgr2CnYaq48HXttPr42yUmtW9uf2NXz8jB01GFo5mRPg1ItuXsbj+AfUKGHc9S32LKulEC0xRq0JKdfpu4Zls/kVTA3/IlNJr2cOFAbIIaeb7yodgjPUf4dn+GdrY+K+9uLgKH/aXc+NrAtVoECWNq9lvySvIbPqgk8ObqYo0FM90MAhw4toy/I3t0xKebLQ3653sQsu/jOg+BfNc8db9JP3jtiLf1RIpiD8E0RDsBKhm70W15x1Lfs3qLEg8GoVipecAmZOe/jij/ZwsAVVzPB0Gw4W8UPZ5OXr8xEiGiEMmccN82FI5zXM519zgWx7r6nvcJhdgvze5UwFaGKVBFiU6wHPotM/MiYiNfv6ePzx4tqVX/EhtX4oXer4qznihXHisXoneEQVMLymAR83sAoEoK6xfe/h0ho/FPdWG4/AbzWfNWhJ3LJoWoVabHZfXqmlelm8/zzsxYtYwknhMsstYl3Heba7al9omPYAH/nLhc2RLIJFeJujblD6FWSLVUaJGWFiRT7sEqKTrRphmbJPxScWtcXOPjPf6vXOqwJG33W6A+DKCdiP8nn7uSDVfy4AtPW0sUuYc7041oAZJjv/KPumGVVPdgMcsvIBv+Y2rwXvWqYWi4Ar6p0e6m9bhrtoJqZ5T8Jp7VmWEUqAyXd2DaBoGLD8HyHGF1pyFtbaSRlMetVAHEt02rI/fGweeoegFJ5wfZGhx7Ehs5dsDqe/hxsYDgJHs8n7JHYcE2JmRXwvAQZPs7oSp6pPA5I1YGXXNydqkLVPifMXZY0AnDdRb6pOfYGiAhdB4FJ8867t4a9Lr/uISevwz7PzC3wzIxK8x035HvMcu0309KlEOMSnknNQoOZPiiWqgATn87Q1500eYkV5PiQ+ORKbO61EROsV2LNR/FycXcGQ0/K/17Qcm0zrXhLWQ1+sA3KD+E0IsiwEFl+O0mOXpVHZXtHvb5U+Jjy8G/cyFqXs+qc2i35FdcIRlb/nLLxSUfj92CkDv4DVTF6Wr9M8emKfdrBaqLNKA9G0wB7iQZNbBwEcHCGMoZm3EcizwBbrMPUz/2LpHqfC6QHaTN9P5oQY841lCZOSejtLJKisCDNjr+Ie9j+28bB8OktLEyiM4eaq/uCDk2i2ChVXPKVGI9TdLe97SQzmHHr3NEQP107aOUk64jjus6mWTlIdZyVOhwo9EQ/jSw1x6f7vWx9dCpuawnXEr/Hz8ZeddHTXVWyayHGM0AGbX2NCyR8zvEc088AffmKWquH2BhWwSAdDOmSGBgwvAqlsGdb+sXAXvQ1A7ipCKg3n2UQC++y2x8SAW+WTuCKWDoIyz+VbhtFaFnbn+NfWbQKsqv2MGeMofjJmU3lZQNK472elbYkLI/t6Uk2heCKKRDfQhFTF0BK88z0oWSUZzwpg10qmLXcG//zUtfHiAz23GJeWCRBUdN/opjKbtK0Mwfr2ueicizLAwpshMBjSH97lOlc6yBufUZ7z3qvGI/8nzkEDQ24EU3GoS+S9/7msDF6WqiXQMkgSf2srYgoofUYArptZuup2glxnl96m/uzJZtDtcSDK1WHnVUbvkzOSvYlwSJugGpdEpdtn0kluBiwfZ1RA4nG8H4NTFXLeurprYVOjfGJ2uAkwRMwe7oyRmqKNCJAX0ITWJPTxdGl7TiqiUprXo+RTCgilusI8g+ndODGfmP5Jvv0iqNHTc7rXPBwoyBwXRKBz/2Oj8ZxCzLAxHkMszCcEMgrjaTCEIxbrq4i2Bj/1bpLMO8qASfQApMqUbK3dtZnJAwo0wi8O6cZemUxwra+LEk0qZZhuS8s04fsnitGo/oyMIjpZZFtDx8EV4yb9sPyQz3xGCrxzV32oFMaYOxK4/Cq5jTvPjAu/nlppFFCOqF1VzFIBXufsrLOVy6/IJ2+v0UwZ5vyhaeJ4hlrifOnTS/y1dSrTj8BHh5DmYTTrQ8KhD0SORlByXrRcLGZzIbiDzWiV6PBWGqgP5Cr+uDqbxN0Dwty2YsZFMBfxnUQ+8grGlI8W24W6pZrBVXwaC/ViuJild+5j5oi/+h3ris4SoI4/jmY7Wb9dOjeOg+VGzzKX+he0kdpTBthj8HkE3zDyOiuuXHUeMLCsii0R3fL7GleFtE6JalFija3I1WLUoLBbBwPcXPAt6cx+mMP5cKWGzlAIqSTPcW1kal4LET/Bh1S5BCDzDTR0zHeABbPU1d/WU/EUVbSWfEakSvXAUCHS4wZRVlzEtj1YBHjd7K/0vTPWGPYrhD6YnlDzyu9rrOEil7mqnpfOEjEs6xzX3WMgZfqYk6rMAavM5WOEdOEBBTxf0L91iKOBbhY+gZtQuHuWWjQA0lqPbNNGcqHMhzBcnLibTJVTWan3euejoqQvOImmhRyP+CS4dqQP6oeotMLn3JfsHJAJEoDIMILd3zZChNpv4uiDUdoQwZKSjZG/UWJZAqwYf4vSTIFFnu15NsgfNqfWtIppP9iAz8CcUEczeu6D9anxtAxEfA6jkHD7E7MtRqBTL/9u2janlgfiyw3ApdqBzGXtAkmtnx8VfVOXBHeiwN2lNdzKyGJn6bh9iJTBn/TTdVT08dhkBJjS+4p22hW5CWFzroOTSouSFtXU0RbVCNtQkQOGEpJFfsL01NFD0+5kEs0yGEyPSsBevlMBdFRv2QRn7pI7DjXJC55CuD87GwEswlK1tuF200ffwQnu+Qs0CuCESgjvUkb9Of6xoFoJf2u+8Q5prKg77xv78SK+f0fMjKJcyfRhxFhL6SFcszMTh4XzQaeHtgn0W8GnAvhFRrQ1T88yu0H1btbG//MPynsWx6VyJWZH5pygT09CwcPeg/R0RFDwScjUWy6v2h8UY1Gy73QHpGUVxYVRIJIqnordhqP86Vmq0CUkpx7AsHheIWBYs/ylhJJGzSPwOW7YRTyozPovVigPIbp/jlqHBWa58YND64NTLzqC21ZnllqpISpx1Z+AitWsBdWNRzZzUF6H0lvrWU4KmI/n35Ohg/QBod1ivbhK82ANuQ/bZYW8UHkw9TAogzWLBZTxtWCn1ms0AYFv6Hv1pib6bYm62hmsYxolkwD2nHV4vmlTeJ/dyMA4OyHmc4g5N1aM2h9CNzq5Gcte9g60s7/Sk02hSssFbYZ046Joz4+MXd4f/cxTsbC3djZ9mhtqmpnm2z1E52N+Ib8wtCrZrDQHNCeLLeXLR9iZ+hiHHT79HwhbNemB/IaVc2+4E8YKz6mBnAfDVYufglER4QNTi7/9vmyq8xRlw8JbA4UR1LpAolE9hCoTcv2O5+queGk3xJZTXooiDD/a0JZEVdBXRh6YHdXjqLH/CDzLzQCpy2vWc8gGOk9V7bElOpfVbht487xWKVfAHB5KXrne6zM2cueQ4BR9esisytU1R2H/qfUGLtxU58F4PooM2v7KESyvQGMiKWg5wlXWTMR7mfy3R4e5wWCilEVqCqf2pTomAR4xc5g+9/UMp2SFt38/j8zoazmkYBJ1YNeo34B6NCKB3rQsTPsafiaVaD6duxM1arrXzXChZOkRz97A3S/wpaq+734ama98T+ANjhkf0oqa+VtdWtGrfF3CC8wBDT69i3s5zbervDD1IOuU3dd6gnrKGPgHadm75frahORvgsTiElZdIxW8KLr35Lpivdxs7w/xlKoVU2PDoC2Pl5V7IEvI7DwEJ0qWhtNd3JCedioRocWRvamOSZjHiCm8tL3X6ghZLdFbqy2ROApWQT9xWgufEyU8ELI9WFW5x6jrFl5z34DyQnd4gD3quFkA3GCSvj0nY5xwdY9exZ/klSI5ANfs/BFYM7tG9DlRs1r9YovHPn7cGzFBznX50yKCiu9gD5hITzKVb59GiKFatSBSrl70iiuwEL1R6ylQ496xWPb2ngIDqgQUbgKIjK5f5NE3Z3SknYLADzu3eq+7xegWerMWZdc4Dl4/BINl+kyLeIdAYVRMJjt6vOLR2iw8lIV5/RfTDHzCXv+7P9bBDsqTYbB4IpoxcM+UuU9hHOfoe6GviEqCODON43q/UBa8/1YWzjsWIg6VYu0p2oDqD/jBDcqG4p3qkN++/ivYDI7FGVsVZGdIVP4/uirGyZppWS/ZcLJSIaPNS43pNLqZFWHTTArZW7CgMbprVC2KrSMB4OcnABb5yUr2Buq30Nj7bZrBoADSzpN+OFyykYdgFn7C2TQfFeOGQEQTdggVfmOleTHMilC83Ob7jr6wL+mIzrOEkzXb0GYSf7JKwkPAUJm7fbLP1IJbh1/HqBKHHtL5mVnBDM9CQTYVbpa9JLl/h+wz30/CKeYZVTXx6ykS+klwA6OM6w8mIrPsIyD6abdJ1cML9usVzy0G8nudR7DWPGTJl70Y6zYM01o+6L0yMLyjghAohUuup4bCpKFfzQOK3dniIrvIKG1iSxfY8xGKK1+kZW6hjQwfiIE3Cec7iH4cXzb40reLuOP0oOsEOr5D9zVt5/rAzTlnY9vOKRHuKdf48wPhgpegVQ87Nkt5UeTVMT/PkJVAtBVy5kFYeghQJlaO6bwWD7CLI3ML7gPYzrMO+Y/CpkOigsyHDtp/7+rKpBULW0L3ZSAaNqjRiXf/j2DeNI/y9qCtMnijsejSoRYG2si8kAWR6u4Pt17f1mOP/ujG7eR3wR4EODl+8B4tNssE3FVZ7mqY6Tn0FTCRh++38M4zF1Cb4xLImApopF4q+6kj79u3uCAcKDgq4cNkGtm3w6ESZQbn/gDMvYZh5DTF+IKl9cJTE5iuvrpnF60J3OOQxe87JqpGTPrD1G1YkZ0a/2lxFkNToAUg6BLLFxT51dvN0oX99qyG7EvpVsCN5E5KVL6BUDtnPqseA/FxEUQktvlGoCY8xuQsrLmSCgodsSIgZKCaBm1XvwnciNhnUnSJWOaZnoPL3zyz+iiFXjUTS6KL48tEr7y6u73Ayi2WES6f1Vnc7A6TDNgnaeevUI+msTbG0ZdAiW4FR8kQJVv2wkSk9l8KEsg6iexklXKJw186TPZcFVkizjeU5ltJKgt5ZxD3IoGHBngkdOelAATAbRErNjpFX0hQ8hNLo1lvoUUGZAYzsFPeuMOJ9nzmTvZqIsUPB2dM5P7o+TBKGDzjlw8b8/8MFSXsaElZ+gC1wjTNkFtKfvreU3cE+DiNRyWL3H8hD3Sqchb7RqdO73NtXD4gY/Gfpu696f0lpPXFQqnJcY3uxIA8pHRlhqP58O7OX3LLAtnU60qBNu0XD2x9TLmp9hNuIEwx0P34TzKjgxZtdI2tMooKRqAN/dkqHHQkve/MJkvr77GM+TAp+X9+T2SrI6Prp1fTzmrD5Oeb+seLYx8rlSHzjWR567vpXCDERaBAHApRWz+yW4IcMC4MZejg4tj/gEC6qJuRb/o0nm8UNjNZB3QJ9qu+A1S/hBjFMf3DlKRYphqasGpgngvpCtZsurM3mRiOrsnGTnj2npfIfpFpjyGvo1KmjQhGnflA+tNXcVqsD+1s7S4dX2OWweB6lrbciqFtr6N3DzHWmi7kpA7Hjk0soE+FtJGvb7eHu6HpXOH2MRev96OEQ2t6c4d7HTMFMIlmTKrw1kQJtZN6o5v5vg23hzgMt695xCgfZgODNCoLT4i14uh4yeVaMWPmLyJr0235Mclocg2dfUF95VnPcKFvVpxqGUm396x1aPf6pl5hjkVvRvG23b1jOG+uk3M45GGezEQtnTghv3EUXw/oPu+BQabLBnh9c9lYZDlh5XvrZgc5pppgbWgsTVi08uK89zIOwDLlSJM4N4t4cUYXnxM2VZVwwEE7QCe2lkgs0eOPUCmYF76ksCKgxTEAOc5x/4BQCbaou29AP4rKXMt4CYwSDeNz4G56M+EFugdubfrwEpcTy4qwp9QMvTIhSN78nzHwzxHRawTSte8WdQfY61r02V7OuEJqSF8WR72IHZFO3kXbo5CoDdvqh86E18k5uN12qkL3NJmr5/kJAGET8Es2E1aGWF4W6NpeRz7dJ8JDAGVeHLeF8sSnSRx4lcyVxsp8jE3yKFiTo53NGRwAkJ+q2nnX4x3s27aQPaZ3C+BY7fSIujUcizORYpbaiPP1NGM2BJlYX9AF5u9ImA/AoBciRPNtS+5uxVGfg75idDhokbmgBmmNCsTEz8LFCnjhZEgLvwitmyvX3AiBl9V3TVJVnD60WoihVxY26HXTeWDIy6sk941wNHjstTPXqzeWm0SruvHhbqfBODYWUOeewJdy7r0KMq875Br+l251GvHq9maYhsGVeCgx4XwFFNOhok027lPXtMNURpBIIyVk2BMLZiLI1DFyhD3qY982Y7lFVlTJoIC/3h1+yM+or8Ui7eaXFfHXfpgfc1tewiLX1QAedWa/qwKXPux/NwmEWOG2anNYlU+sCENUAwE0z61WCdHJtlbVaS8aP7nrLvPWeLDdlX5WVwDki5e5Ca43Vb66ENKgt3at4OuhAxD3RW7AbEPpBj3GtqHGXqYL8W5AuEavByTARliY3VtzBhdkW5hon1RK8oz68BWVLd8fBX49+cIbFHmmX3yBGjRxXbcCRctgP9YKjZPvuGz+fejucPxOxiVyanhUzwg5iI6DB0Yf1/ehXnRgUEyOyeqv2oWaj7obufjIFj8NMzsvRhfxcxJ8/oB+XFQK19VyI8tgtNQvJ4TiXQsvfia9aLqc9uz5Nok0TDcqQCS6nVJrpKk6RgSEypbY26+COdvJTZWEk345OVPvlPjOFbDJMY7NDhqkWz5cZwsXVE86vw+VIoNhusCsqlh1hao54kSVi69EM8CRhy7ZlQ5qtkyEcRpUikfKKF/dD8v/u9CYhg4szTNQ8P64zIpAq3MVlIMmtf7dSlvuntUHJ1i8CZt/cJhgAzwzZ2otmz/b5bnngDM5ZWBof9CWespvfQ4P83MqV9qijWVRK9kyzk9NgA2zHV3xr1mgcwJM+7PPRVkbFO/uAXdLXN6aJ3KfqsKPHicILcyXwp7Cxp9RvDsS/X1pU3li3ZXnWwwI7iMDOoxuDmyuyOhyx0R8LDN87IdoO9dMNa0P0MG+8aB2EwfpeqK1vO9dqe+lhzSjIkBxVODgfY1Ew4VzHJqCdKTytY4E3qn9cDYGfis0LjxeWA8ek/ki14uWwyK6zsXoL2fU7n+sNvdBUoIQJvClarNGAxXO1kIX2nuXlvZeFeZgTWeu/HCSJY7UoOVwql/d9EjfUYz0U22PYxKhc9x5kvc/SkzLubEN0A68ICSyDejkMkLvJ5JrU7VlPNqFTQYpzWa3LkByZkWPsb+vAVul6KZNIfwZ122nNYYUTl6leuyBMZMy2jxbDV9AKzf5j+0hucqXQPvkA5cApwB4WvDwy3yB1V/4RmykmyFOsplUGRS4F7QmHGBdtNe9X80JKIEsAHuG1R/OAcV8VFfF3+zO0f6XkimPd0oLYltmpFHVNcK6mFnLbmtx2BOm3+nYDu9g2lC7UXDnyza3UkJT7VM16mxJ5UB/sCznS7kHbVtYumRCKI/Wc+jDQCQocGYSFEzevjRBAXarKQoEjPlAb9nhv60/WxZvktJZE8cWycEvSiVcln0B1TPLDs8MQ1l8wwHtzgqAJTI6JOnni/StM007a5xsgJW7r8tlt+ECfCXV8kFAYU5vuAmuoiJYiJc0h+bPehHgaKa9y/ectvd6aqId4srBlqRo4A2l6XPz4ANJsEmNDYsISQVpGUwDaVMj/IkLlX3agz1p8Q1oaDQtBye6X9I1NVpd6foEOL1zX+j+hALxhUPtrzqCsyoDLzVjmnbrZcYwu/GOE2BrF71tzxs0tKCNvS4WdZ9uljV61L7dDHQ3RFE5/iY6RqIIzbmQog/X8UHWplX4jH2VvhSc8PvoLhZ42d0poIvCaPyYnSiFabA2HPVp1xXZT4sASykXorrbzR2JiXe1yyWkDn1MWxY0FfPjQZfb8wt0P508H1sPfbtFIRXt760MURKWAtU6LlmB2K33qu56xqOlAqfmTIp9ihqweBWYKXyC1eEpV+y1fNqDATx3srlgwZQSNYkYgmRuLBzPAOXOCKLm3fQc/vvYzCIU1jQsaayN+zmawSes3YgRczj8f8Q9UAsgiOJC8dcTWEAfRdv5VzG03WTn8Fj7TjftK7dwXRYhp0fhzdPbEQBIEkToH5XQzSSIPejneQP6LPOIfUjmmKcdFlzjLZAEr7wTWQvlksn+Py+74uWaNv0vnFvVz70rto2uca9tCdUugcqK4JBAWwEplbex8o7+2Ah+7s6VxjgzTFqIvjsbSV4qNMzCIxZMoNrgp7Iz9z6JLgxo29k+fCr6YLjUY3sC+eU0zVAxOM7QgBCG7IEX7zfUGZxsu102bzOaxWO67h60XIMh+KnymnQlM5OaMSS5m/nrjxdPJcPb+400pGzE0VzojcXywZcrf3of9rhfBWTGSGDfks2/uhJTAJDk3piM+WRKR3oVXln+5+h0YwVIytp6zmC7etoaB/lRQ/aJBkPt3hgiPbHtwKlLn9ryqQlPL/YKzwcHfHlyMb+FXstprwFTHKoJJ2Ohh+8pJHcY4K1E8qnd1BgjK8wle9Q0Ay5S3kVbhRv9fhZxjb2QM40uI9nkNv+ymlGYaPd13Gn/m/tQ3XYOlVtnniGg+9hvue1INTAR9dYDs3KdD9L23IC/Pz5FMzYlUMundQjs5pbIQS0E6p/7jXf8LdasQg6kttMuNsYLN3hMqPmJTc+SgZ6yMgSk72y40PhYx9NJU1ofXETREvLnf3EpWDICQW++jRrm3IZiLfTPwmAGQwALF+LkmWjG6otjDpSTfrv8/i9ebZG0jj7PjCuonO7EnXgIuEUhxRHANXuyXIGI7mF4zphvjFOLFKG8tCIXxb39ltqKjNdKRgllZNIkY7FwVJiYthL1AJ3tsT+BRoZv+Ak5xqcqLyrbVPoonS0oIQ65O6KI+m/95KPOJ8p+FzAh8gvoW5ePwRUe4SuC9Z41/sMxUscnafHYVcFtU68ycAhpa7EU+I7PU0Lkavex0HkQLyET27U3n5N/gp1Y3CC7Ek91CdZrLBxrwp876Iv+CiTgpvw9/IqIc4D5NP6GBdtOhwW+IOCLEFIAHVZrbW2YgsfvyMuZlZ3LFgUo5DDs7/iHrjST4IaW6X3+ThKP15MbxhM7nHdzQrW4lH+JwbVozuhCP9lc0l1lmUlynuBmEbHGBlcz30R4adMhnm2cgWaOYZ9RIK4L4Z0+GYsaFi1kudt3kRHHwbqA+KT+qquw4D0E69KRWw7kKaXTvDrhpusPB0/tlU17BfAG+6ZfH12oSlZHMh3A5ioddYxmLuczkQZmyWxyTFnToG4eyJshcLohACw3OHL7fl3iQlr5szLGpFbtJjhP+UN0U4rgw7054FUW0FzsYPk/nYNuXa8MoLgPeGOyHfsSWrRp6yIS9FXqSwk6jBhoGDolnYl3rw0epXFEAWpZN/N4g028mt6JjU317fTDMcM03jX4fUrz0XP7wSRZy+c56ZsAanWeobkH0l2qEhhnXMuL75/H4JNBBRxKSz4An2as1jdOOVNDomyHDLKBldSQqe7kARIHCbvlqIItk45xMVPCZjOG5Usl2THm9T8s3M1Ez+u0LntESBiPRkSAzItFpJR6DX0/HcuTMy+9zK9Wwz3GUfxZXxFEhZWLJKL+vkI7kw7V91uULdBcUv7HKVQgVBdJqSuf3ilnVrgq4+zvxemMMd1PVxUJsYLO7VD6WG7MjGNv39ghirhCOH4n/8K8yzsv9uSnZ/Ru4FZEDo6hqnIPmQYyUn7ne5+xHJjsuxK3lMYbURsgwog3ArHT10f01iC8/b/TGdzX8/q5JPodpKQwOo++aTJedoKk0wbwz+scVZJ+LdPpdlr4384pP8NBigb+AHw1uj1yn8fp+Lt0r7RUlyEunAdXLLg/OvujB9Uv8rXhmfdMdDu0HNbVvn7mByK5+coUyNKtZgDvgEbkaereamusbkZVyBH4wwkA7L//0maOxCcWd0tax9bQcRVNWTDRnmCcoJZ+IWbxRmRZxqsqFc+9+uLT5IiVs6165L2/8lof/wsKzTX8OOLOSxq18HGHdLX49NFjVvfHuy+WSRUDHi281ikdVklakOOfvvfgC8di+1Mf1z4cnuDQqD4r9GsXlCdTUEVNGJErHb4we45/1gzFPdv4Wo5olK20MrNh4eoT+dM3GFYT3ruqZ70Z6k1XL/5s6f06k1e1zIT1S29IhJj0jXJT+/WxUL4j1RUL5xKi15EKbr0uL1llLfk7PrEepdmK6lA0zVIgBkU/87fNAy/BFPttonrZTRIzEW7cK1lVvq6GVH3HgB8R0gad3lvJn0OcEBW9TDkGIY1Azrv1m1CrJciaTA0AMlDOsWpO2DTfJ7DPdwY+ZvJpK6tCSi5njotBAkQU7VL5faUtgvcjpODjR0sFpRfsbjITDNxdAlLVr/GHR3/jAhxikWqGIcEX1GNkY8MtLlEOCUK+zf966LCzCNj1jOXo2wrnCJY70crFuARr5KoxZboi4mBS2WFwSyv2RVlcHse7HQXRf3XWxEKjfyjx7JYQ53bOOpwSiJGfyIL/vzGpBxspbhTFnR/3dhPv4jjB+0veEIr9N6pIgR+LxCiFPcisxZhSJ6BmQ9vxxJo58kWt2ubJQtmi96g7/sKXgaOD8Z7Ydf3RXvqF+xbV7ZsoAgH8Y9eM4675PSK2FekPh4sKusTrQXz2gDmCbRtEuT3rmidEmv2g5/JmcjbL7yYhUU6jrjHvosrakEGDtQ4mNTgxkFb3htX/D3Vb7F5FcRS0/t4UsSPRAxfmxFx5pKnoPg7yVwCU7BEKNSr4aONxpenehPvhBHC+DHsblmQ6pK1JPtQB8BoezBTPx0y70kkFYc89pIiVZYR1HQI7l4qj/crszdeQ2p20Kny6Ji20BA5qJh38wCaSp9Khw7QPcJ3XreEmtMkgLymS6tmty1do2mmmrLhMp9CO2AO6o3/n4Verg+VgdMFjuRkV1FJHrnbZPuKCUvJ2hWb+0oSpR77mbEeYN4lxh7oZGV95owD6WZ3tnotSNFMJBfb8EYFbqkSleFMOsru1rK+tC+PsYn/VxMdgY8B0uFLZPQVcdm8BwsVPRdxljiTsrmOjc8MtjBvQfQrdLmtDZ/g0EmHBnTWP10/fa76uykZOWXjSTWASa8lkLkoylmD3EOTVpvRTEv4zinBS0dNBP5eTig/IYq8HktEH+7AN72sJ00UxXC7L2In38eLVPV5YEkWMtn5rpokXQ25+DCPFtUL4Q+1BGBWM9xP9Gt3zqEXx2JpDdw7plvVzlb5AiTE6Zv/OWVFyJAV/7jBwn/ls5q//AKyKWZk68CWCVvHBXyBcJqXM1cfEjDcldezUl1noAtkxf3UPIZs+o6SVksRlXGiYjnwoR+0sfnbZeEFmyLqgz+OPl+0akfrT6ZmX/f7LnREPTTiU0dMU8FVjP32evjiDm56PowY00f8vYY+x6N1TZRW5k3pb0khJGq0gEWpj5+kK8r53h58JqvgT7SMo+oYBxv/9lXaFlF0Au1yx1LF2Q1a15rJesduyjwriShdDbjuOJotGdgfYVXUrzkPqfBZ2OHZ+537R9AyZIckPrHRBs7DOMcqufkjVwSeybr1EM6uo2orWg1rbYU9/4ZOI4zN6jJnskMUejmKNsEALbVi0d+Z1L9PuaEdsMkND3m7ZFrDgqQdxazLmaEcxwFkwsZHKx/PLKkHt/wBFT4cerw8WG6P//AA3La+J9x0WJJXSBjXOLwcKX4QA/3C0CJP607nvz0XQFIssRCVxaxxVwzKm6e+mVxgUi0DYmTW2TpNLHYf8bgH+fVyuNg3z85m8Z3i74y3nA0pu1UL5DIDnvSc6OMmbEERIL1GhUQ+teFhyZ651WFcSGYYjGt5OLmtt9zw4qxNcSQF9O7but09yIB+qJM0+GlhyoMStmvzmFlckO4aevDqvbyHwAtHH0DYDWeQLCAV6MDsF0/pSsQLZXETSz8CABpWuIRaQOUvkIaOfNfWLl0q2H2E897dGd/pGhUp9TqwFVqsnXqTHujSd5mAD5/k+DSYAWFaW6o6nOM5k8YEBMvUFjPHJqtFh4+7ZM6A3ptyGVoVI6++z05VR+qQvAs3uQjcNN7EVVs69iUFPwiAK3LAmmR8zSSAkewFYRTFv/8agcYgKsEZQvuQ02G+WZmNGcNP2508EAWPBadGnKy9AfjFYjt0c1sdqV54D/1vDcg+dg4Hn8akZH/5I1iMPIWlum4qqrmGCqnqoMzVMMBPf036iJosTi5zLaU+hvurrxvt3AjoC+G07xky9twAgOl7+uhFkD178gA9Zx1UJuAb9dDIrGWKL98358Yk8ORJdLB5zUxJd3Xy2jWuFrSlzayQ35ZQYBLCEjRSu0RC20yAMaASYrxEttPYev1AovPfEThH/ngdf0K3gnIKMmTY/HkD0ACv9lVHrszPZmgI26yy6zPL53RO2TGFkmOa9KfqMhFhko/uAZWmw9TYEcJHBjshNy7n+UZzPlbKp3qT5JuRY51QaCQ1PqwsYGnEqde0PEGXf7n9EvV3zTAeBLIVo328J8Gtb6bkvheKBtL2q9dGfwG8tbRQt+ITb+8JYi4GbLsxMVGzDv53ECUX41QrgVbwtf6ATtzn0x15jWyui3MH8/IAs96wQudIFingZ+5ACbaEv1Qt151D0cuFqN3jb1q1Kkwp7DjWgINm7gGQAnT8mygHpVTeubp/9AcffulRDd7Uh04R2zR5oH0luz9Gjoi3lJkPAebKP1OnF1rTf5tcp2etKM3bEqwjUFm8yUTpAtSWOgZPYMd4xiVjLs1FhCeNc664/0cQl6T24/K8ZjrGZ5B8MQyXE6lqJBZPTBs0ZeflpvJJZxOwRm0Hpk1lDXAe1fxGKZh26oG1Vup9Ph8EsT7PtVGzUC7/h3dHL+5wE+c+oD675EFzYGwy7QG0fdv6QMBzF5OirnAHLLRnSlbM5UMEQectmxaflRDt8tIXFd7epMCq6bBOnz3bMjKHqDi8sGn3zpPBmFCyh8wWdxReVt9rNSoJ0cIOGYGehcPxXMsBov0G+K7d4an6DwIcEaFUyNy/He06vqrR+ogPAkQp3SuVWgfApMrggTpyhfdXnTLkX1M7fjNAye0MTyinxmBnJW+8ODCO092b3a0ZgvZmNB+ryjJfzTBeyhOtsu+wTZVe8AVwQvu5CVOyyPpG41ibqIFac9H22e5H/2laPWFD7jADZ18mVUcLPrsgbodGme1cpi1MW2+J+j/41C+JsygAPypCRhBBH+sXDp70TMDHnfT6eO7GFciK1omVEg6Mibq1jjopv5BExCX1pC2ps/OGhU9xI/CtHqiraldN9vWSty+MLFF0sQo4mHo10/ovjxSGvzvTlww1ZfcziiRr0X0PN6lP53crwoQc0U+ZCcrWAAQCfza1oI/9O5LfvrExVspg8JtFIw9sFV1Zenni1nWHrt22siA710UdM0Uvkvr2jYUY8S7SfQ/CZF1zCoN2eRXKc6siRqvDz/hdSlPBipyBniRq4XOA68/67P3YxQ++xveyAwgtWAa45LekbEkeeW2g6GTRz2njO38N0ttTU8IXx5jzHA+L5Z2vkalYBd+67rgnOXiVK12TkWfppxV3n0WRTuR4QoEBhvYhY96d+ayau5aHy/tb7WOvb8wM0ViTOEyhuGxX9y4OhRS84LEDK8bGkMfZ3J6qJAHW92bzunzf32yP3h0IwUBtvg9evVp3Ef4VmhT7RNwDbf49Y5PSMzFnKvmSmzNyFU7j+EPhawCXCRn50fHoSxvC3IBYXjysWRxK+l8av4wxWwdc698WvGOy7z21+94Xj7m75LfpJHUutYplUQtQE4t3Fx3qSCzKmiOm6ALQqJLBTKa3/VNcrtmav5mykMusePF673fh3X8VlSASqLKUTxOl0QyiI3mhruK9EVWMtJYVodmh62kzacHlMEMUBM76IQKxtnY5xtS2P7sp4QkwdsLjPxYVcHB6mDRL3clQnyXvPfs77lQti/SNxbeD/8W9MFraXm7dRu2VnX5+caBY4zBWe/hHxB0X/OaXIh23yK+dzZ4NkvfpuvUb3Pf6bLExZ5yEPf87GKG7Z+diK+EzP6Ylva2BicO7WKf3XPSfKRb1R/MmpbDpyC1xld1eSwZWsdP/95I67eFgNyFM6UhzmsEiXkHbLlO9Ue+QL2xKw4jAIEZq2TG6PwIrsJhS08wC43H6pII+grEQecbKS30Fo8ynPWJQImLwAhmSxM6BYFGtr2Qq8eqQgygo9UeE34M1XlD5yx0aoZ8aDhfE2kfXN7UUvnfWizBpZIJCEIHxnDvRgUtdjIUISUR/LWBiLv/GRgPDbvKLj5hhyFIQ0rrFuPNTzthuLQ8PZ2oSPZfCncOE1uAWwTgNUyO8toILx3YyRefA0oN3oPKMrX9R2vrO0Oo0zfxEkxiD7TPCGh/h3mU9FLKCh51cR7i5LAtRwdU0SPNsPyyJlvQ089sfnyLxQxsTIbTqRKnNY0z0fTLhM5BlhA3KF0pJJSHIO0UKcDau7d4Bih3X8mN7wlL/hNksj2Ga/CTX3OkdFbHJBn+MGBHvkskdujKHqhgXWMy18epdhI4ymQklVYlcYK1+V4G0fB71FOaZ6g841DmmsC796Ln0ZlFP5eky3ElGt2EjiJWmE7ZmTgbXlJ92Vvano46m06jcADXuJmjjdUvLRok/BkoNonkPs4PujKydV+CjWp1ramiAXyXjMy54y5ygTnreU/wuqGm1ADdxNxW/Mi0SylECC4Q9AkdOF65F++OY70bq3oafthHgQoopwRv3SVvSYU0jVoSLQ9OCTEYtEbhbzjRI2UcKDjgCIQ1TtVcW6EvwzlVE+UGsMHZa4yuqqxygQ6gmEj3MgmvY+Q5ChtEk82B/ol7vozaIKxcYxIo3tQ9NR81QiRZ82QfdPmk1lADKwVoHrfVryP9RL4m1TylvsYyTyhDiaPl8zvv3ukrVIChc5bfYmkUPwBsU+3xRsmUhSoHrNFYxEkzd05ZRv2XJpu1ipYIRaNrHDFQ6MGfAv6TTjgfq59VCEk9Q9uVPzHyRmzBjNVyKaihk+GARBD0IXHoqo6HXWn8Fy0w9dpryvWHlEsTzWJe9dttINrMd/UTCieznIUEH5rmGa3+sXzhTFIATxsKJBcnZAA+u6kjCKPVVcJpKxsf1YvWWOHdBp9b6u5C+Jj2YLlGeHO8vtGFtT5xH5DcGCtpzOT4nHsHV8dBmdBChm1U15YL/lSykvSab+Uth2SdB/RscQcoxCIYzB3f+LeDn/8ADVumzOzK4cfKOpwuON/43L+fUFt658lQsWluKdXXOvlSVa8LymS/zHhXWvlSvx2+SZsUL8UP0CgbWaTIS3DmYsr7wQvcppQ3gz+3FtzLhlAtnL9TJOZTksyC9IVHErtDlX1iEmCL2vU2cmhHockhCCoCG+NM2C947c1W1DvDx4BKZ08fbbm1CO/JqCtJRCdrmb7yDTFstbuZXioirKzhNybVTCUzFWu7UeULKb2zITsS3HeLoLtLKIxGKv9C29Ip/WL3CFPPJSg/iOfsHlsMGCbmGB8zjCJaeZF/lQs6J9t2h/eHkwGSRe8wT2z9joJiTephdkKkosK3IivYoPhyPwKUi3aiL0ER7Jp80EEpO55LFvyQsYxy8c6asx5+XnskGrmTwzhsQSY5QvDWMB1/xXgZN/WW4I5HrbF2hemMiyMQVKfi3bRLudI/9LSQToyGWW4m0vLo3qwws+hldVcsGq0YqOYVPAhxs/6FOzNePkx/bTlavJWlgImqmDjraSLU5g+mRlIGv589ojhXUT8eASxQHwwbTAhWYAY09IdfHG8wh/DXVqupe01FOlY/iajryU4WEKn0/P8MlU0O37Z4S8ibYc+KUmOOiq26RrfHxxmhF4VRDQNm+AB5RG92J1MYh6koH8MDc3VGUL2LsiyeE5jRw568k2wawGxTs/RMMltDw0ZsVmTIYtbYBEwXN+CJBdEQaNpYCjigsjleI8K/VgUPzkB+lS8eiteRrm6Fzlp0Fg0A//HU2SjcOv0Q79P7LisnGThK/pOKuGKAhXsF+OV7DAfUAMjTO1qXvcDvc3fIzmyNE6+ovep7T//Gtm7ol75QR63zPn3TxYZcOmzlRwoqLomuFN/bdIcV39tdQOfIPoJSAeipQaT7X/wOg5b83+UJ+lKpd+UHV/lt2gnNat9oa3aLe5/id0AqRZfw88YG0IBnDATpU5tj/8BC3VWyxJqGXHV7boiGoFGpIC+U5YrAH2ZprRxYA/VGFSUHXhSsv9PBNBlKH7ONHQpP7/1bEb/Am+dAa7wV0yffpLeHVZN+TlmLRKqwS8xVw+w5T3VPJnu7KlsWh9w4yuAei0ox2i3b+B9mC2vmYt1ewkniLa8hDZNdCRpu/krDygfnMZHIgnzV70LMHv1Tpy8oLxbgWdmjbSm1mfBw3HFm94nMult1+gnlNPyxjVpE4ImkoZsNRlhgnzKp9aQn0fxMShfFi76hRpHKFuLFOZQt3jtQRHkRkwYteB/kHAwzOL1w3RMSz7TbHqpGiClLFj919sRTudD+M6iPMV0fW0f4Mb/SoPjS3odVEMAzRMrcSiLf78gUd7fjaWN6Ay4eUPG/HTV6KlL4TuwlZX14Bpw/AHTZkJQNCJsKD3AJXdWqHhspS0NSdpbcvhB/Z+iHBHlY3PCuqatB4E81bXCTWRxtDXhf6oKTNq1HoNVDzDtNXx1Z/D437azCSKFrVJkj1M2i/ANHIs0UQl16KZafZKjKf8Z6g42jSdP+wR5OF1toXGjXovoBP/QqsBciKXcZTaoOam6cehdKIygarr8SMuWgoeX36VQ37/duTIJ3BvMJi8g+9W1PGbahl1xEdWqsYIbsPk33zGIpaYetrjKg/tO7Qwf+YV6WHCRRo9UVZj+aY7gxqjAUkh+HPLrU9EBRYlhcn/HK+D7FdkXeQPfaQSVXq1vNbA7xjq9ptdEEbzOBf+hOJDpKJqZH12ct/dtrz04NpbKfLQhEVVeP5NoV0FoGusYm/sSeLluCZ3ACiJFl6o3j8UZg6PEiMKDCJKBDJemf809g5rUm8wjw8cqPPZvIxTPwTfgSekNDtFI5RJtZr6uKB6ugHNzqhbZwbnPoHGLy0QCLpYo7F5SoDbamb6Dzd9wbX463atQAQiw2T0Uc1OVnQEP/xjQrYkBVUWJMOSFHTmx6I2pM/Y2jCKNQSemfua0n6irZ23vL+ZozgF9a7x99X5j2YW12JdLesU6gG4iBTdTFLV3ercBMqnikFRgD3iIgxxkRm/f54rtqxe884QtCnGwIIghormW78T5K8kWSJSqU9Zt2GuxQawBXeIHbmatXRIvJB2H7AD48Dm2VQ0hHWMEi0eYslRnFav+FKBcKvXlITlQQZ7yABH+65gJrfBchJNpfl2BE1Y/be1OIACdYYkxzbkz2iUXlkPrYFIASbf/9D4Ufct1G/RfXDeKLdIz7ws6qCKUfWHtvdBqB6ebBFxPsehqTgtcUsTXl255klTveOBKNmLKjyL9Rg4sXyvWFBUXmfsWDW773bcaabGupT+g3V2N97AwZ9d9DlWX6jzJV56gwTY/NSZ6ieeL5GcoSA38yKEuBPIHOUpDRmXEIt/AFQhkKkGvh2p1GmdNsvjv1MzFHf1+QoCeyCmIph/SzK8OeWKaiN+hrssRsBGNCLgc7XCkSr545t6+gqGUPIsBcJHdfAzQGK6hMDqO+bnVr8pDFNGZjaY9QfjJi+ZZXJSfm8RCK0A4Cf8Fu++erhmWgBoxx9YIByV9UqsPHe5+ipXjYnukVWcddMaDhpDR8bej/rpZac+NYs/UYbDkeCxThiBy/C3UOCb6znVSGR5IogeQDiqRQG8zqCLoOx/UtF7sFx7t2tJ20syeYAeNeW8C29pHPyPJ5yPIW2IPvtilitHTstgDvC/gS6F1Brob6kNIc/EuUQaO/IMcpfWyGERscnGyJNd7p4LcIqmsODhBCm2TtFUc/SGeGGs8TYIvT3y/zoLjwsNLpseXxnb9+Oocx+NB2Vaaq2XN2q70lrm5mzoERS/LCS88dRaoY2gGZRdORjgfTbza8nsiwmmGaGSVimvav2kUvlanbsUWya6/u0Ory8/Bh/ErthKTopBWp9wSECvVn0QTvMhUEN8b28txnuQkZPHASzIE1Y19J/i3IPnd0N4CdXq/ei9wQ776Lz60JqBRo9Qnip7atmFKu6fNaXDDrnwnM8xS18+1ZVwBXYAvdbjmICztqVzWe5DvOoRKXsW5sbgko3yq3RmjUsGIRNUcZ5BrZW431gGFVAnapF3qv5+Ao7P55myUpZ7DuvRHzgkuNgHscNv6q59vqK60HvX2IvCWLPD9NE8cFfhxNg31yMJ60X2kMPbG+pQ4F8fRPT2GdqNmpVwI5juXkUcGzpflJUntr8TDiJE1dksUcvrLGZcBsQIFTwKKJBRbkfNuxPfmdu844LidAxLShfijfqtyOVW7qiO1SqBUptLmwC5KcrAb3VOIYL1o/+tViqVYpnM+9OkJ4nPX5ZSJCrvmYR9idmDbK8OVNJXpeHB2SeTO0gw1EA57/wRx/fzfIas0GbyG59MhsSsdS77WhsMv+6/PQsB5HypRdTSPztw0125IXzHecgbQ4mhh3FN8A1i0L20EXqwRPodhIijgtJ/9Xw/caEqxD0znZ5L9hGopbuHlEdTbxXaUSoByQZ3aRgi/9WWEWV/hInj+WwIrLtU6FC6WFxPU3jDJTqS+irD7hKBgwAItZs4fyVtPBrzb37pCcQx8MDn7ki7045frSzOzDsW4QLrIaW6/jKZSKsRw/KT/3ocdsmsEVFyKB9WgxWajO9LRWe+qs4k+Pl0EkOMujxHUA/gHccuyj8AnJ8ofPQJnrQewZninPIISsb9GtJ/vo25MSP/ncjibEmHlFB2xUAIZvsW8q+ozhESZyz5QFCYMrIETdILxDTiG1UlTws+FCNY27U1gYobeOF9GwruDhS8JA69DuUy+N/46WY09O9fQ8LfqcKIESTbt9jxFO3avR84Y9BaC4PO5cyFcW69LzpVUhc02WP9zdI/P2AfvuQKTYhRCglkIFdHbDqnmDJDBPrViVGjokeguSoKE4GtefdYwjA1opnY3+BuLJjjfeJ3T6EnOGxYsEzT8Qe8Ls5yxTQfRODzOahYyNSwv5/F5jus8mNylXLGEWiguVotP3ZXJO1836S4/56a17Ul2kNZksEX5EjyqfQ5zZwdcusGOoRy4mny8qgqXX1864ci+SPSAGeXFZqlNbhWnKOVaW3a07G3G8yOGplRu7jROcLc0P25HWgNm+XGLGtiX1rZY+twLYz0wzaKBr6wxdPHMu9NQYYHRbYIajZJAY5+6G1CgcUDUIsEBsm3f3PX/Jzj+bVN/XL0KQj5i2twDTywrRqXIGjuKjtdml68mcZLq9uVCXa029FQuaFKM3/6J62GgNDG9f+IKk9qyhCFlNde/ez3xgPF38649C/eYk4EcryPgfRt0fL4SoKH/V/EdFMCx4xnOKpfR5w9VSKUZBkPILeL9Tld8e5hiE/P4O3qkM6OfiKroqdNZ27an0METxsv1oCKtuzZFDWxhNzSCNzlcSpD8//mesXXIHtL7CuyqtZ0HibnkXKLOnmPWcG95wYZKTGtmt4Qs1Jyqb+WYC2BgnOX0QN2pzsQaB3aLOKfEssmFM5n1qIVMJTo2YfoosoT+msBLnXftwGA7Ob9c0XE8BbZw+TY2TWDDtT9dajFTpn5KC6rfayhV2rgbL+6UkcehW9MfySUezaXiYnxcy9croRCfIDr1N6+DBQVXk/wJ8RXjT8VhWTdDv53RCEslH5XZpEjhblX8sfZAJb4MmfAH5yTGMvXG89GxjHlUOEkmGghdaR/aPPmWJxX+hWFWPzZi1PHatidOckgA/IPTQBTXE4cXntaN5DgU/SPhV5k9MwhaGikzwpS9jYiV4encnd0htTt0FPSKp3WVsMZT8eapkeZ9vjV5GXZcJ9JX3BKlIhWlx4ZCr4UsMHPvxyp1qzUppnVm9NA1sCvXNe0lhOeb8/SwbXXHrYlfn8nlPA+rgVsymXeoMfDJjUruPO+HizwhdCmo4O/xj8XlqT48szuhBp69rh9lsNGQBvDgdYgQygtf/2EWvOOMaoB73UWB7JQhJwxMKaj/nwOLKfkGptqVD+DIDGozITRWeHHapdgl8JC8lmqIkxribe2y5rU2XfRm+Ncikhos72eSaPkF6oD51JARcG459acxx0ak/uEmRra7a2jdHQwycqE7NC/MjNx5gYGvycLM+sFJKaAxKQlYOYeKkCpCfJdg7sdlXcsbZ7oog2wuw0zeWZK2dOLi/k3f3K6FuBlxptb6rDKO9aBkmsPtfEULkmMiCR4d+Ia78QucEz6bvYq3WlhVvXZbIhWiBOaejHOSNKya0Dbyy7aOnscbyvbAGKyyVH6acC5wEF5lMT6ipqGtLFywRoWg8hE13+2rDzqc4+8HJIlaesevtFqxHI+GM59n1ZJWlNZEyQi+hh6pK3Bgkkl53qhnFyb3uFt7SPSLamxy6yU5PlZZEjXRARaOd8P6qmmnkgFTyEo3ct9tdSgQeGZ1GbM8azcw5bSQNYBXXhmuKRYcFeCJBIjbZEVNgFTIAIYAF68D3ToTvcggz+eKPucO2iJ+0YTn9z+KiPxVqJ639WXqFfcLgaySWzPhs1UR+3v2tIFVUfUF1znaX2NlC5Pnf9QMPchmlmUAT07v/S53jN+qtMUtjo7ABFA+mvgFvcyGKI+T9tvNqqz7uUxQzA6Omuh3p/BVqWiOgEKeEPsA6WPoxuh0HnNUY8yu0UoFgPPTtVJPu0daUNoU4ha61VnaSEs48EIN2h5VVv028ilgvUYp2F+tf7g2ukMrJw67qUlvelfWAGWLlr3jnAd65iNyZvLj2d86wO+hGKk800K5EuuzCTgYyF56SMkyaT4TNixdFRFt9v88g1PEWydbt66ZDEoiLmpzBqlY6LWAY/NUrYXYQ2Ms+Yf1fxdIpHLN/aIKt4kGatBq/Iq1WgDJtZl9CDCGmQV4aQfiULpcnoJsVeuvL9Vo++Vgmp8ab1fh18pNH2FcTtRzCPFFO/wVF87I727mpm3Ka+93DzGpztW7/9YLMv7jAJ65wL3smD1RnDSxfr9dOwV0MMWiAOivRglVvXp+V9luGIwAJePYBHlB/42RUvvNV6P9pcyJltMYD7fnQB32sWEZf550LZ+yFKQHvgzJ/Kkr1IukETT+zjC3sugaUBfmv7Yg2cDvxt7IeLj/M/sGRN1+N/5RAEwmttk64yjprBMnLGaTO10Iq04VEwiJVLe7G5CDH8nzoG7pk0fev05xliMJRc7Bpwy1DE0KWVASlTccdpA6y403+HLoi6hjsN6Z0V51wjvBc1mfI2BcXLu+FfPAIvL1DSI03oUz1fz+L9SYcscD1neICeHzJx9sauFtO+DIxYzExZxKWzH8SS24Y71pX0uWbsbeGE3cq28V3al/oJCy11HtkTeHtphP2rX93xXa/EMRtJxhd6JBvt+hjpBojAxJBDdrQkJH6VkjH4LocdGfFbYFWD23uztAmADk1FCDJHXaoL5Q+ShdJpaVyWLEGpbj/PLcUvjZKi/14mkqiXeQtbZWEz/ewbK5NXCZRkUQVzMzn0XAPpSYPzGSjunRKYdpAVqlSji0VzhMM6+5oscI9gX/KzfZ6JiTWtMmB2gCnW420f0COOqsP1pm5Xoxm8uXzbO/+j/+pjQP8tvp7jOr9nqK7rnrlsTdVl0XW5Jh6FpIjxpRqFOUS9bIFsjv8hKBkqm5YOWlhZ7/46Zw4GdAvEgJWLWfq4EZlkr26uw7WR1qT0pzEE/BS25P7/C88z6RDkl25fhETNrBN2JHuiQV+pGB59bbSraCM/65Wu5et07SuM/qYQ1TwoLnLgxxcJPXlxj3aikKBKXdXnPGBrHC4VwAhT9Wq/+F9MfZh1lG8MjrItSnqsPgPbomJJ+tvIOa/MO9RXxJfBJEkV5sm+oB1PYX92M3ELg9H9v2MQB1v9OYIEV7/QsJMWBWi15gxucK9adbf/8Ty3zU1dHOPVI/nzzef/7rzKpOih7SvxqomoL0MC0NUSJtGMGP6s3aNHSvLyQ6ZmYNQXN7NzdGX/c0x1PDqtTCTsvDK0bZpt/qBIWleQnITaEilYc92+NenIbXPZQI30HRiNJSc6i/GfKmZxSsQrgwSpbpFrd2Y2f2STzzUq99q3KNRIHph2WNwWh4wSNBTfkXhz/+6jgxWElnhLDjoHN+phIY5sD2CSJeHUrK61D0xzHydi1D9SrLa45/+1CmM/z68csC361BLMKm8MtYizZ1GpgbcEv4tHx1oCLcHjtO7xZ6kC7UHoZa3Pm6oqyq2TC/N3TajGLsh3UIbZvZVZqC+6yFNW/BnkJS5kENchWHbsnTuN6JNItYjIhbcm8UMvzYPO2wBWc5QDfRSYTMqIF0V4vHKk0F9YWE77Tu75TinPcKBR3KESUT0MEzaEsPMLcrKwwndrnB2xKYd8nGipvfBxHkvGX1FNeUfER4cM+eUjx8BP7tOvtxO3nz4NBYUkIdbdYria7/opc59afZPdzgfUgOy76Q5xymRJjNFqg1JXAqG3rP3Qf1vTuZp9L8WU8WhPj2aLY8MFpj/3VW1mX3Dp8WU24MVBzFfqvIBrcn9HX4lHU2v8mOAZtTIrsfcMKW//ipruIfbucsYUfoUUC2OQFShphyIE0BYpFPXQfUEaHjQdd0NOJKkY40b9XNg4S130c1uRNz9CxFHLGJCL6Tt1IcTbKmBeLGzDxAzwrqK7rEAB4N0gUMm6CB6ycVvNKl4//OquYg/G1/Mur3LAtsaxIZcaimgNgJAre2T+xt239SLa0KOVkG7ICJ5JyhObhREcWW6AQmLkzsjwdGAXz80+T/O1gauxDRJ6uB8M2yjxnDjBPIXENo9Ln0/GwAWTiG1HmZLOUsqrJudQ66fCgXpsD70VYqTHc9p3IWQzD60Zw/Ag1+dCflH1o7GFEy0P5f2HJ+MEe+JKzC0aAv+9GLqcvO+fTjo4pLcB4PE9RexaKk08ZijQRHVpPWb9y97pIq/qzWaKuKS9zhX5DtMS+RX11szashUoEt/4613s5yBDNznz4oC/z5S/xMfMXEOua5Y9QkEa6PcY6Pvvy5uCmULEr4X0TA821cfJf0df4CgLx+qLylRXR6ywoNBGHeNyrvRaSQuqmuu1OaqUbd5KlLiWavpc2+hKzpLfr1lZx8lT2JJIpmM0mONELO34wK1o+XLir0ow82s7jJchWBjVEQYKRZGpF3tQhAUJR6coiVpiB5bwbKrYM/nFClcj03yWR+BRf69UB4qZEM21jJhVe5+735MaD6ckKCQgrgnYVhLKUpJxOdZyi+IfUes+AolYTmLnb5UA57Q9/4qNXw5OXN0aJlMrJX1gYxgHnV4dnrA5r25bSTHA+LmuPObQuTtngVe8pnN5i4khwH7DWSpfKxl8ZOJPa63jCPQ6iuP8M0YWhR6u+FuHBrJqZM8t2y5URKDTKSeK39UcIOv5oGKhkIFULWM9IUsbulqG9n2y9AzQO3NKR7u7Qny+UOuCLhpP746dbdoYri2Yw+bC+p21lAFsWt8rPZ7vervJi7n9+83RSdDFtUhObY5ie05+BBvnHb50MDpx0qCSAxtezP+wsKlqerqycvQvMeb8RdCXUXdhuh4Y5HbCTFpGQxkfCwoB2xqCOgZZM8thEfVDg2YhWj1TkkXjEcAMD3ay3t9J9ogOx5i8g+63OlmYXwBGBUT1FfVv3BzKuwDrb9J+7AP2kozC/NAcd9HSSLh7KjVjxTgfC4dymXnLQTbWuy8SMVTTLySzq6wKkTzaDl1F1cq3qsLcxQBEODl7MpJvKDbDCw7iipaP55FIzu6cZNVU2a3302kjgC7XBlYP4FW0TuZXiL5fZBmLGVZ/8fjXpdIciEb1GWt65jlRSWXhb2vLwMjyoR3xgIfr39DAMpNAPHSjiGwdYpJLVhYZFpf3ObhuVy8lcO4iuftei+EAW6a2dwjBcl2KPrzM/61HIIKQvK3wTAVSB4KM+UcyU+IlXFgWa2BxshvlkKGjIDry31Y0tSikoR9hvp6CMC0u+VDoHqTlisEpBqFq2Av5yZtr6FP7ndVXGrqLYLaLSg2ArhGrV+ugvxvIcnNMRWRpf1y7ohpS7Sl/+1ZvLjVxA0s9rHvjVYKO/07zki1uU/1Ui2rrNle1CebfH4Oi+ixGRby4iJ1iy778pGam+2+m2f7X+klLTR/KdpLiHXJ4LQnnUmnsBFfWTB4HNjT1CNlvv5YmhilvT9yuT/imBUa731EZdSA+elqu3dak6OngZQhMaRFcCJJKhuPcmhO+kn0dRTwalnTaoPm7l17W0PNXdA0dYlbsrGWj1jrcfAko/Mb+qBLKZb74sRrwSdmjp2E47JXkhEbojHeKOloMppJ6nUSn7HowBD2B13B+alpVg0b8ffTP311sGMDsRNw0XrHPpRNL8ZuBM1a9SuPkRO+Z0AcFAmE+a2RSRfIY1pWR4UbGle7YpWkhUm3M4pZVKIcscfAqQZxMJVe8XMiwHmwJePPCJwelytvSZZGsl0qIQoOym3BPw5woJSYgLhrDQkNWnIp4IvURGE8ybl3Qlr/4s0f6QhStFVXD6+pgYsTbp8uLI94vu2y6GSZzui4YcDldlTgM98rOwMMVSokA/u5gIgn4FICB5GD5MGYLFrlaSNq6fPHrw6Oa2FTxo20qyEXWE9EZjxtGvIMo/bRuakwrfTrUR9hiJfQ2xtNbouurQiSd90mkWaH00ZZ39I/CavQDAOojZzVwYzxdkfGDJ6nNJshXnQVkc04yOLFVL+IWwNn4F421+0qytlIKxnPHDJIgBUw4GwyTzb1YjnlYS5u77Wn1BZU2InH1B413uykfXpzuV1InKtnsDoGQRKQcEph29OvQuaTGOI9HqJrzu4Q8OmlMFiHsRJM/g90fk7YReX/Eh4AxOKZcZheJLmo88grECB8QeY+xQsBsR2tbAfGuE5JAx1lEEQ2eZXm5f1ocAKmL4UUEF5cvAiDx8kVk0ZXnaK913xCsVJd0wnsGlDQaky27eGM7XxWAPbDU883pMnLQxVmpkNI0q3dKc+qtd8lUaCgB0yd/QFIRbPxEy3UhifqnEN/HOuprWDK92XI4noxZY76m1G22IHM7oURc1DZg2qCQy3V85vOxqYN8A57k8j6YKDIyI9IgXL8NhU9ecZ5pfIn0CKcXZ1u1XjUJfQCGimGo99vFjaH98ifBcgcwds1x5/HoXQt81Bwr7QSWUL19S8Eoc+/FnH9puJjv0LGACqFvvSjZuSEEB85Qh6eYWsKmDjdXF2KVrxeK9FcKvU9z4Q+qoBrysNKMvQpA1YgqcsbtMnlyKvhLrMeaV0LGMUwKNPIdcfkKJNDFsMNhZH4/ffy7SLNkCDfCp4NL/jNqI7V+dyX+WfQoLBPzTeI9mHjLzTIQmtleaIxKuINru/jn1U3NtKfXyoDpqrekoqOLgN32/mWai1+aIDzz8O8sE/1loRzUL2QLrYOppWlHjQSVGrRPT3sUAmVyt/L7rDGgfVAs5J8c2BEGhVJeCQv8b5ktg0n8b5j6cLUwfIFGE8/s/Qm5fCdcusTDgbW088wro2OYWi764BESAlpKDvz1wFpfGxIfECi/5W4sWJXJm53E3JmEouCTD7Eb3n9EQusVDW6kAhQrXta4RTagK6E9VbUZV3pRetMl/Kmgk9NrvIBeqmuZSqYqECisyvNmtWd/pQ0OengHqdOFJGU4zpSbrktPyXQhHeCakI5WxfczwlSVU7WUx8olSh8DqiXw0gs1OfJkpUpkuDOyv5kR/njcf7I7DNEUtadlZFBdIkTO+XsYGDpAc0VYovhRHcEz6cGAfriktCfmvNzFfW0qOmmD3Me5UxrqLecAIkZtwc8itdbOjZNkD3/mqXvx0ujaJd38oldFQIcbjtBC15xSxoG/gaRuRIexfHZbMRYztwq5Ep/hlikgjXSD1L7bhgOgYdCJyWtdGAVHSdNXtoIz7Bmi4sZQzvhnE+ft49nUzSS6IpOoOMxbKJG1x/V7r17SfR/322a3SAJvn9XEkKI2p6hgMVe3OV+IQGQTkhxvhubfUAkuOMb4Vgaj31XpZz69iK3gyJXemlWCeN5FXOm0/m+g8MFAdTJ460wzd7dF0kvrn7JC+UDxqcY8IaWVyyIdTVF6RUUhZEGHf9dtolu5ZQdg7xNRMOaecAD0vUxFW57+WKFkhB6Jsx6Ziy3NQVHUiTJlV86MnZxsMjUCTTzxk4rZQLZZ39Hmz/5sk5IjcRl/vvYxrHdV1JMcn5Wmgz4pBasVJ62bVEay3lm0d4ZcBUwUCBGLDM7Xz0TFjR4gdu9ALcaacKRxSirqYisThnwgN9lQAiq9FoU1m5J4mxwTQr2LyTyD1bMfkZpY4bDXMl+GHq593l8M36869mLTLxmJ/SG/5/rUCGrbqU/+HrTzXlIkJ+rBOuRExQGbeLNnxxRd/ME+o7FHgtFcbfSo2VPbrwr/fCBnY1VxNs8k+OzQzOYY0BaRLpFnrimsBTU6BQE1fskECiN4Zf7ci9wKLT3xt7SIrxZrsOpCbKL4NSry2UWSXzS4mt/U3COKCcwIPFukJ5SplzlURu29Ao0k+bpACcMQgzQodYMQPD4NgDuGYsoFbKBF5ymybp3z/4/PGpj+zV98bnYwQ7RXm9LkcmauXwthD9+Yt3Ssr1GEZSCx/OxWPZc1o8Ko/bsY4dGT+Gmjt+4nYG7i6kAQ8FuvoLylClyxG84wqhU5ajWb/0nw9hxNy4PsShY53SEyidFlswJXC1jjBqeWM1Tevs0ppnnhfpGbTXcXGbOTybdnwmluo+SAW1T8Xm3PcuF8pZYdAJ1kTfYOzgp5gCqAbBfIgK2actH4rXRxKyVIrtRzR0i2L73Uz5E6KcuVity/zDDnGDdDg5FJ6ERvrZi9wIVZ3hze8+5PmJly0xdxjuwB5P+kR/pYepOm0Ca3aAN33dorMzA/N4MXrgce+j13fNsCQfgEgaRZ8SOUTuLfkUqV2EpDVZpRXOiSHF5nV7AJhnxsFljZ6bJ+jKIwXwAOxTdMtsk4Fh7vzYdxG64ZkRGQzBO+z/GNEKQeEtV2R7m8yPTi+toiN/zZ1fytBglrhdzxm0diF+/vkjnYdOO4rB0gTyURibGiO4P8qr0WDYsqtnWndgzB2g0Qhf7a7v3Ycn1KzA08UljB0ZzF5sbLY5oEfGCWB+XH3TzcgNtyuOElCFujiynBgbDqeXFSbbCpPrp5buwax69kK6FqFDAgzATC+t8Acz2B6h5si+jviaJNDtXAUokJjmPoYkfcR0Z1gIeYMYFaqxa5i+JOpu0Nq0xXVMwTxeYJZc5f7CNLA5VJ497cjWQ3eX6k35nUq/YCxqKdQ8cHRfoKcL+zExYvAVF/ie1uoZF/0B9ja2IUqtB72j417EoqgTZyCHBMVAAsatCtCla8vvK+WTG+fiAN0FySqV6ZZIi7+tJb/5WuDx2ZefZx/eAdjUdebewEqv6AwSsty92wyyuoUo7TX1Ok4DktVN4R6d0WxAA/Hb7duchiIn9JFdgna3m1f28MHxr0ZT3yRL9wc/yk0eHxob1XNgJje3a8yOhDUzSs001pYwUt0VztQJ27Z/rEF0z8QmeMtMdtyePER66uczA08fA+f8njNiVcp1H1a6+29wrolu9rjlc0allEclm25TMSXKiEGUNbNkXK7qE5bJhIVAu9S7oxvYTCIMDP3Q5AXrJQwSlmOLntfE8Ap+nwcfIgViNz5mUQqPhZHTwOUpCBMXFHfSUh3RNfPYRj1wL/x+NVXYA6dA6+Ku5Xd4af4upPpBJk5V0CUmwtAWahj6Bdvpj0lYBVG9ts7laiot5qIznO7XuireG3KfXVq9PR8C9lfZfEnTyjksBVQJOmOWlblYph80RYboOsJ4KR8ZG22SCtZ1i4AOH5U75Vdjdh/d7qUCkko5wuPXACCmzPCGrL71VhuI+zhe7+eEFJDJlEr9lWliNrfO1qmAjoXNv6D7M1Mr2b3GdxRKI/qfcjQV9KZK0dEMqO5dnCpBrSAK9ieCVrXmobkDl2pmOE4llMlWiJ6eyrntusdTEuVDxeZ4lZ8h/XHk259/zQ4Cl0rQvq/L6RrfjxtcmH1XkVI+07qVCaxukDrfszl2HctHwDYt12wEoQ/S1y4zG2xezzRmjiQLxky10g7gVVxXQ0rzcyxwR9CO1CwlOTknP1wxDiw4id3PnFoahYFnCof2BwjaklcN1Nme1GkGiCtD44a9fA7eM2prjdwohZax+OqFvIt/ucA+rhBp+jmZ86O9UDXH+qz6zNWyxnr46SCnw+z7J53d71ME5ihE65dGUWn433quJyQN7DEmOzYFfpM0K+97qZmAHaebkV4DE4rFU5iP+Ok1qeGjBgvqWH5zIapXW392LU8s2aFfiZ/v4XozuAL7WdeXogrGu6jIm3h8RygtdTo7MZzGiEt4yrv60amI27BPM2/OlEBq01+03s+7ka6r8+ZAlHd4cb9PPPqA+aQv/2TwT592rlC6i/+Jfb6nn1CRjC/GQJ+JX98JRBHjjROkYvU4ffZeCa8wloEv2x493SHSxKhImV2M9kfaZPO/08r4H0BQcJhmHj9TZr2Bge4nSokv108r313cKKKP5BKrRZiGibPIC1jT+LnI7O90CiNqkkN6APq7+zSffnmY+rW1NJ6SYJY325GvmeDsEJZFfvXmHgVk/C3BJYk746WDyKUiqPFWOfoCjt+oaIxLszRUxgZOq8qZyZ/4MoFwknH4WI8Z1hbH5cyTJoyudTcQCk8kFKvNCm5AfiSF2zXCz0GVxh80gdRtf7o/mTaovM/DPZHJXXkxPfhn8Dj1m2gXqQh5Pb8G1EHqoge0UlmqavxRnX/Ch+WcOiTsWE7+0MflseYWE84QzwuYP9NEFsPtSNpwogvw3wBu9QhbPgDsmPqVFvFpZwLvgfu74SsKItfG68qJYpP4C0HmQn/nEJL4Ysfm3iMBtbKhitylnzq49MQD+zM7uRmBG8TbCxMCvSETHfcc0fD5bNV39sB9FwiXyzZIvBtRdn58yqva1ax5eS840QfJtEiGlcH0ihSY0eEnO9BGjIT3PoHgRt186MsZIpzotQEgrpLXbbCT88xkjX9dRclUC6j0Vg3w3vqEJjwowBYQBSq9l9NNcQa/4JM6IhIRPo3TIbz+9ADbyp+S5tocwCsrIuocZ52EQugxrJ47/8YaVD3yfNpCO7F23255b6rqJyNMWh6vLpn2BsKGaf0kPJUf+xLp0do9FUexUNaQmvpcwJjGrUvn2LNpB1IUCPF73Paf0m9rhnyMjiJCfuXticYUhRLpSqPuXLFyhbw/iEhUuT67crE074dsDWcZLOgf0Ad4tfW/fW9VyFmOUdM+OtFemxMz3vD+HdLYZYD2QQWA3nXgVlxxhbvJ8uiDt+Gqn1LcahTZUmcFMBfFZfZ8GBHzQdIQOs6t73+l6xoIhEN+Khj7G3qTIkFU6ikhppIDO2FCRc8bCZrAb5x4gkYHR4j+8PZi3l7I6OfDXDlYMolos0KyCBRr21kZykHNB9XJnEH0QEZx2JPGyjaDhv/6NzPBoakr6K3gI/54qYSDFE3IeLIdAeLVUm5o5wc9GyOu+j+KYdBKInygeM45qxRf+cFr+lhYzyq78w9gCjAX7w75DNrx+kgTlU5Vm9LRlS/j9rOvyKgBd/OIH+uHWyl/esxuH8ZDyr9l7BPeWTV2Dc7WV89jog0UQCb45A70gY3JV3X7mvZKS3y8EK+xMe4iTSleNus/cRF6h0bJ4Rnkh5iUzQP4rOJjuFo4baGoYe6OZaV247rW4ogNhug8+Whva5NLLEfaoOS8pzTWdNgXzTsys+CS1nnXpNp5YwghYyGBpoR0micmeuX+/RJNRlsyD0DBnVKFrH/0qnfnUxwqM1Z+9q5OyNtbP3w3GqJO5+r0OpfdmVZA0ZL00VjUik1Nd2c3ph70Dex/uJQnVaua+YZ+K95cqLfMi4Mv9daBuIsGYylg7H2Bz+YWtMD005dqNorDBMjzLh8xn3A8ImwvAWJVr6woPVJ0Tci0uLer1DqmZsKcPSH+txYZj6If8HXCdOGF4nu2v1GFvD//yKD7Odpr8cPLPW7XtpTwqLpQPKLjoo99nXcV6DeHeo4Iya3JmOqowSqs3R9319CAa84YMtstOVNzllTCuVcGPlQLZsM7YDui4NfjHUV5a/n/tw2c0mGQn19KAXofJWKJUKeo17jUNxPEG1AdAQtRFcmS4SAJmR0tnlX+nt+BSlTMrV6jSZ35cSg80+hoKOSD3z1bBvGWi2L5bQO4dzwGcKnpmgztaEUoHsfJcM7Lsc/g9tROuyRZvzfl+X13XWppggLyLh35P4oQPGm1GbtvTwvQEZayrj3Mt4tRjKWVXj7YaDKqknq/KO/xrv4UWPGvCzsCbulCFrAxr7JP8Y2daUBjVx6rrF+a9c5rLJESkXsxHfKhGjDD1PXk0ysIAi3dDSWeLPk+xQ72/+hrTIqDmrmzemtRB10MN5qkKFDwu6WZV6+/vF2tRGJLeHKNPtmW9inL6BDl5e1+I9CHMvpz4A6U76Py6ePnmNNKMx0GjOHDJGYyxb0oQRadZTvG1v7rr9QLDLmBg8QM/6E3EwDNT/tm2G5GXJe5cfrjocmk9KpC77iZ0xfxjyccrD4qRZ8S/VX9+yfNH8aIsQlDBGg5SXqoy8RdYV7anTxr/V5vRlqkOXCRdEUdzi0qpbPshwxizwEtzdWxx7qxomBXab91m1r5LXwMs6q7QYPMVkTEsQT3VMbQcub3HOxxDLYRrZ6dfq9PDmmaitdT/x2SiQh4C/mjkNqfb+8JKTN/49jl9q8TTIuwrYAnANnaX4bZdyo3DvFeTW6E8OLSZRiYBYOpGofydKnmfG3sL64wHdCYgnb9BUN7onvhMtYh8SRrNWJf0c72jxllW1OE0kwwSMZn+6dcbqRARN7+gAqMaw4lBMit+CVdkZHoHQDIP6Y83mLubEh3dgfyhTSxvmXVbWwlgTCmB1CzPeUlXlpvSKG/m4SjRcovfTzrnCJ19GotlIJxH74IWVzTPXxWlv0+t+nyTez77f0D6+aGRMs2nxvx+1ovGx5Z0PllhmUOvHONYfgHgv4jrqfb2hQ9k8qCtjow/nRbcSxvTj2FTkN+hOAlJE9IZj3zaw6InkmNy8DnQ9+sBWecUen2+zkrs+bDZwjUlyYxmJSPqHBVmDsrzZEZxlAV5iPhSUwbOhLTAONavh7M5AwGNObvnyuGd3MwbcmWXliPUH/MK+2aF9GdJgnpOmwVD5rngqHs7c/tdVdJVJmQcK+FCHUrLgEXZQEMKOaNNjbmWYlIVkyaIN/l2XV9fdc8tbMQgBpOKD3z/wnu3akojLZl8vNQ0tLTmESf2FG0+PwqBQ0lNp1YP/G9MvHgFXOOfIeCJGf1yzgt/7S9J9JX2vSiJ2toe4Gqg9Sc30f82rf6eGeCL4xl013sAu4y/iEgeX4+cNyKlm5FJ1jtmq+OlRFkdMegw3zj29ukbZrTlfLU7Fctt5zOmtHZaKmkDcJ/F/S3aJ74gn5XhnDR0LYYx+hG6JuN/wu6eBVsWBzP62cBUtP+mWKxBJI95WneHpgUoKI3GtETfLee9TxjOWUsxDNMbWJotqHFoGNZZxQWGk5T+huCyLJh3Cxh+qpVV7hP7TYDpV/nWcVimVTP7f9U3MP3SjwWn46BItOXkLcR4tfan4b+LqRrKUvuG8tsv9Tf7PbGvv2dm4fk5IF5C/TW5WXYszPE30no29SltveUjVLztdB6zpt+yYOSGUtjiSxJ+64lww5a1mrIBswvSOzidDpYlA6L7pHw6gBfMDYMInCnUHMQaTdyDwPH9o9DC/5BcX04RzMC5ScRuVfoEDVXeGE543fVRQT+ShUFwDtuc9LSXj2x7y1u8ca0cPSRfJRmZm6ij8L5Z9u9v3yEqKmdRRuAjN2dJXH9JudmSAnslGsj8RIQ530mtxv+Jn8EZDw/oN9otBJkZIAcrM/eXZG/rZ4eScUeJmtGm+s9/1WHyRHHVlaG2J1PCcZdcXslyzZMvRRVvaC+pqJDlgrwPUc8pSPXL7V0ANZOxmvZldXmiw039ji8d325bqE0B/VgbsBiHd0qtvo4PRb22RKsuaDNr/JSZ6wLmQnGaKGuEOkDpEkU6RpS9B2OY5vaJC61fSfZ/pvzPLBrcWEmQRLB7NcE/1+d7zO+QfXlPcxPWEOfUZJFDgtq7yWIDMZlWMpGU2nWYxBP7ar9dMgDTCZ2zs+gjbGjR6MTrg7/NZdfiWyWXJRw5eG00EtdHQnUDvddhIKEKVjFcLctP3bxIZ20HCNblRt3v+rCDO8a4eT/B1ubpXX7x81qaBc/aK18upETXJA8ysqRzpuQg5DF8lgw/DnJgazTJ8ShquPFNdGo9wAafpftu9xDPtmXnCQzR1QckvAUR0p62A3ASUVJi3idWyMmgnbf2qf9Azr/Fqus2ctsH2HsKjZMvYHGZUX+VnoNqTugwMhNkidGZk5blEUU/NvPwrUrjjHAxlRGB4LYpyBylFdz63K7T+QIktGyqRuY6B6iPf0IVR3VDuNoj/oeilWUefNS9JgrtsP8Q/y1aBUJ9fIDk8JugnfCifvsxpJPrFpcX/1vjZpyK1BOA+Im4qMvdLnETkrIjCKgSRphNi8yU1TrlOcANXV7A7+AERNAZBqPrGDkremrBOfdsjlF2sYoSFW0tO9DsiqJGqOV/5zW4dmQDrc2gzRGJby7Fjf+xtbtGm4C/d/yLlVccKMNb+oU2hR4vGKLAZDm51g8jFEBJxmYB+Y+tKAxg7PJS1cwHfE77tmYxF9hqZwtrRXexpJ3MHjalyXZUOLKlmCFSiJVDP+L+bnewWYZY7X2QdFQJwVFFy0hBVXDOp7sEHvxqXIQ2YE5G5J65CcXdbvRyZ79B3MH6wXP6aKuA2lBXX3nCjaCBE3Lr686P210lJI+Mxcv9jNdb+jbBY+TDpaDDj81ZeB0vFPMzwHyhiL8MoZS/9Z6XYfrcDiUrFP8hDzOF980R0BrY3snakRm8YxKvrLKvgNNl517aVphjsZrvjT3ss0oaaI2OiyuB8zGzH6AXnH9SOOP5jUcRnAm8BuLiiv1vZeGTB2llhwHOymOzjaebaccLE6rCIWTgrqgvdV4LD5NfwwfsoRoAYWEPNLnXd1o98lQUv/vI/amEwztR9YMAa8PpMdSp5Tr911P5tTut8tKNdj8jTCiLwoLnXd6VLIC6+ZEi+lrI8juYOOZZFI1fFjLyhyiqpRiWhNHO/ero0E8ScKdJGiWt6GmcJ4CgVb5B0Ezr86f2p/3KJ16VG1+95AQLz7V9K6prZrksZjlMNXSRmUSNSp0g2FGm4ALNA7+n9pFCgSJGS9gIAWn9cEl0MQRo/Ij1DdpkjSdgbrdINP5VvTw+uSiwzqT3g6t18TqLATUGN0QpU0VRPx3R25ERg9KPMX2T0iLK29jlg3HSAsBZ7C7QWhojeeF9k4gAiM5JxYNJDAUrsYbi29O/vi9M3NDjXuK230GnhnoQdceIh/v+0CZrmoFH2e+uZYHyDmaLkLTrS0He698HmZdKnHM2PSkTuRKhvbat2f3ZbDCLvnxpMb5EtwoGdU4yf6isQ1O8WGxLdqSIHbPzC1KS3orV2tYvMHaXypyNEw9Nnu1C9JuxLfo2V9RVKU2QQxx76js3RBOgf+gDk6U2VWyRo4RSYtk6gnJK0LGPwHLmZRrdJNOBBhJ+pgu+OymcXD4638ql1DCxNlICGyF7d6EGo+xCzpA9p7TtVrlE/CVMLc4GBDPnSm2pOUhm3Q9tSLjG2amfmPgHCEKw4yE9dtQbaqZVpwwNvuQdBUppRZRco5bV8hawMLWH/h82o8+hcZXqQTS/OZZ1d8CKTp+JAuo80sQT04D0pjoGQuS+xSv4LS6xFKNxnVauBltmoRAOHqTNLiHO2jSiOglwZnEJ7Am/+zMidJa12qhZFerXtE4cwGA0ivCDhdcZoK43n6dnza7j9WhOQ+cV81aQ3HRiBAK8nZIAahczkY35vpsGzEAP0w4eVlMnNnbD0TrlhPENz9sBDmZRsJbpmiyBibXo/HXBV2LbJbut8zxjQrr+JL2ZpQxsSC52c/b6Ekp4v78/0ZXVNe5+4V+tmG7dCq2llEZ1BfdThzkhxGHDZEnqByaZKcxJ4xkrJ66JMtdvJIcV4wANRiqkco1t+PVnXsa4MLTGOqfx+5+97DsZFflkS04NyIaARFy65T08tkemazZcxwTvz7CcM7a7vyDZSsv2At7tJzyR1uScxxcrhV1thZ7Z5X2Jd4mlGtk1XiVktY9/5Q9bf8FJGe+mntgZtA1KyYmbJwOT1jqOfm6XwL/rPzdEzxpBps1zJYkoYP/wqKKzf7a/JRscLxILQt3cAMwczBNvzIsB4bCyVB0EQW+v7+Qaf9MikxmUuC5twWM2iw1d6/Sy7emL8nl51S6LMJUwY0LjhTDEzJKafgXezfe/lReorZZ7Cdcd5Qu8tMHsHJ2DY5T4QV2Afed/WfOrv4vl6ZBK5cgwOYc9tfzYc8CpTENQhpqXYrWgsVHYyeRLL2zAU9ZIpw1kFBNLvcwVku0yB/Xmyc9HJQDqm133Y0Tbqkm5VC9wytF7ej3QN0vwZh3O/CwF+i0Ms3qVlTP2H1OBuJUUOYC4F6mi0uz3FZnOAAlTtFQIelNubDcUxBIgahmTBnV9xHA9p/+B4tTLXJxYYaPuDWh5v/I47zAFF9mO1qz9YZ6/sIZ2yPeg8t+uXSnnQ8/xfJsv4QDfEaZ0SmZcB0qeo0GZQVitwBpbqbXOuNPhM4rZZd4K8stdF3rLCcEGdmWYVxIbZl1Y8o5eY58EUrbrNlmlKOjRSrUlFHetdVlX7VALK1bz9KpXNq4clEfuWU4npcDDrFbUUHRHuAwZ6hhajPRpzoT4Z86VPNgxPx8LlpJAgIZP+lX4ebNca89xTXHI1yQ0u5Lo9a3j4gwoY/mgVLiXdOlRuzJAWoLWKf7+Efk/GxZkre4JbhbXWGkvoM4b1otDX2t47Iuf0kin0ZYCBDr/mDH+2h408b65lFBJSxwHpRQf4xe6ukpcI7IyIH97E/22zYORbjUjAFjPSXRUy7NiWJUUV/rNjEJ6H1rvrEBcsovg3C59ZNkFrWTexg6mMi1Iblwk4sq9d+Bern+1I6/T5j+L83pQO2Xzjxob+k2y0wBmMLLgb5glCEX2kAya1Y360P49V0eJk+pzIdvyBgZFLJHcXWvp3ppediwXAYybpYJJpWnupIMWblBCuoLYOwrrnrT9jgCvzMdpxhvC1AJ+gXMij/P9Y97NPCiCT9m3KwrFcwkyW2CnXKhhdp9rB+zEvB431ubX0oz8akNscdlz9lW27ZlsCsSvXhJ5P/sVeqigsRRDAUwVnhAq0eHnJ8JTPhBHDQ5nh0hBYwl7dN5vBMkVB1z973EaqyEcf1Wr8//6X8Bj37Qbb34RTwd+N5uAWXuDNuh7z0U4wItlremCczScmVS1WzymslLI7U8sgkzk2s2iJqi+/tTKuW3pdX0++p5ejDGe7h3+b3Y/1xgZ0SQTH2wrRiCym/frESr5LLAO72HrwNclOttwoNzscbNYqQET8s9kZRUXM3w8umZD0GtyconPTGtXPAJf2k2j9o2LhbEY7oUn6v7envaaSK984q3b+rTNGKAAXnWwm3NZ0jzn3BC5qfa4jleojDKw+52ztOGbPEl0kQSLh/yGZFt7QqbhzX4npjKYfrVCs3RJbD4aMFUZ31nP+UV8TE72C0cdstu+hzCO7OpvtThtcEzYprG3rwMQDLSFBBBxJJUUvoVXljx06LmyS9MmkrvE8ahte3QaX2IVWZcumalUg5K0gcXaYHalOMmbxxHl8SDigNXaI32vkvXC3kOrUrtBvTx1Zq1Ww5pxzj9i0DACQ4X4Mm3LaeUoon8P/Q7+OuoipmkMuHbUd0t5HMLte+a5cTxJmXojc5OsOhLstOor9x+0ZeXJoO64RvpWSc2YcnHxAVUyMIPMP5PTPT6hB1rebsbeN1h5qFVUP4FPUx9oMD5LM02iYnSxPjVmfS6lNk+mgpHLNOkXHDINYWNMoPPLhVQF+Bmzs28MLFaqkkAe4dV9MbAr1avWdZl6oP088R2TfR5CclbFRFIMWbmIMj9UARyCPU0+V/J5Phx4uWWcvUV61B1tnp7sa3XM+In0speithN/DBGBdDZLzZbXNyAbQ0L4HqFDct3OBUtxSzP78yxVG9tJxe1a1L+hNZbb1cBeZZyNl666ixu1JDWDXD+LlwMX9qGD1DQCXvYrvzJcx5lnNrbfTfAQVobbtZdtJ1PLuIbFU5CKLVZJ/wuumA+p5lytRot2cAOY86upqNp7yq+CmQHQyOPbVV36tH92yX5B3paWvzE9JBO4Dqxr+uJNt1+1P5RWWIXmDPadz9EIprv4ZqtNfjQLm7gm+2zpKrVs9glLdJbR8RZWE5zQghIxO2wBs85R3V7+adiW3pNM+zVlIjYEQF8aR9VPB8Z8amw0QweYtMYDGdg5rLVYlPIqoG4Qh/e7TfqUO3BsBSW33nr0nNXTVzl37WUHO2ZVWW+x+IuSJ5nX+yIGY6qHeVXjR2xwSgB3zQNjTR+4tk4whUK80iIm1wlFqLsJPJ/3cPLaTja/1sCBcCmntsLrWSne4NIxaVgv4SQP0wX/nNpw79MmfRoW2QMNyoWriwqGhWz8NVw0Isa7ZYiFwKdVQY2ffdXR+aMSfQeTMPzGu6kY7JpX8KNxI6197m4Dw9CnI/g3eDIXoMj3EBgwXdMUAQcbjt1dErLmiaFFbJpqhpVqXY8yenIpqoa+GS6bVUfFIEQd7fz8Z+3H0D8ZSlS4APIKpl9I/mw27f3kwI4VW5FwUhvINHU9t9xdOn5lcfuELupQl9I1V4EsLv9BLFZGpcZB6P/jouryTPCc9PsmvVEzXlJ+0IvfQaBT+GmSac0z2QnMre8gJ4yOUsw4DRlpIImXMHdeKrMuibfcbL3YkmuhDvzKh1YPRu7RvZfZKfqQwDEVgyKstMBi99j0xBEdYEfWMw+Lqo2NmstKu3097OTnAtvYaLVFtSCi737gwa3CPLSXzOmRDFeu/BxnC+fxBJ+4KjN7QwKjWoY7g00hCzwd/gUpeMcZig7GURikJd7UzDEAp55yoen1+N5PU6hM9KKX3E6MDn2mRXFCNK2fFG8yEAGh/tsEHNMPiKCI2SfKmnHyJRn8+9iG+lJ6zUcca8lIgVOVXJVK84PXudiAZD7bev5iOzTPEf9n8gUWV+WlQAR4nzUzOgpS2B3ylQ4EIVv3a/SS9m/cle+a6nLzHIrjWW34Qo+aCCEgBkP3zT7Na27eT7hlVrnrEGJcovYHL6Eed3NwS5oCHpKNF3wJ1MrBx54vA7YDQ7KoC+VtyNjrBfEqIuu6bkiuXItIQJPhJYyBESgnV7HKgjzjbGf9rlZm466d1fcODx5GnmXGrel//7nAjuO4rufgTSiuZerXCXoBNkVJNmu6TJqUiLSX4wghTFCn15tBK+wpH2DqwmW8aonu1mf+b4vky6sNDsibQ3ajJeSxj6jlVkdqjSbDp5nd6k6Gi6FoJCC54EXMR9an9oWhqwiXQ3STxUx/5tXgkp2oal9gjMf7QUKLPHedw2uKSW+5jiTrGxm3cGlvdNouV8HIxReGx7WUf/n3Hfshr/l4Etoe9K8XqTl6kl6ghUjhbT5CHg1UbF5k0pAJ3LJsED3W7fFDwRymkKC2MZ7nAE/SOs9ypgSd72QP7JaYKWzCTOFT+ZTz4rP8tEgf/Xmv5pWkFByT7/uVFFX9sAvUD5uYJlyNvBKk/lfBQCvZaee4TZM4wyZma9Ji6LENNg+tpXUhJ1a8zddYWGwv/cZ7rvhseIb8mqXtJOSL4BfuBs4Oiq0pyHH55LTWOhUTxtIv3vm76wuEBWjJVKPAvmecpM1v1mgRodo7nhr8AkAt9W75faJ8ngocuUnIOD3TzgTxhZr4F/HNm/wMtsiAmeFXy/PVP7TkYH5fIJCIMlOp8rO2zjWNSeOvLfllRiEmducnYotRTdi8PBsfmV+Gy2Sn79gihGmKuobnfDehFD/71/uv1ZfF0PDMVn0a2s9kfHfxKW6fberx8jApQMzugVclrdfZFXNdEdr2bebxOB+3xpuNcMcHq6Y2JQYXvXtLt9rUNzF+aQhieURsnQdbzCVHU9S89bXAImTFj2lj/faqNjAZlpj5Dc0vges+ecxiykl8o7rwx1YOs6MZcv6wbGRC60rvWFCsWc8yWMH+yUPrA0+6Uyvg3NV8AOjGH9QiYHQ3LLLI/xMpngEzpv8QsaYmKQLDM/9N8BGHRUMyD+h/ggZqpEEKd1ZBAEleB2nhIyx6btJ1Kk1lFXnXNP05E0Ci3TfhGz+pR5Cka8XHybC4dy9pNQr7R6CvI+FXUjfwXf/lC+mOawTKD2pRfE4pCuixipQcmif9pjvE6Y3IUNTDrxfCPAtKW+bJFJQv5FKK+H37XtkH47aZ90TxYFhDkPIv5n0dKZEpzPwSJHV6ws/qQc+w6bJGrowCMF3k5uzuOcEZfYQBM71IOcO2EOCMXFJAA/8TeZymLztYbt0J4JOlWF4GpLDIaR2DSKv/yjl/+RKxozzTfA+3o2mGkmPdvZRJv/R+LBWw9KOFK7s2E+8IlO4+dQ+ER5bdh1xQCZARbnL+zA3n2cUpKo7onpRgyQKwEGjD7IwxiW8ulX9XYAqzJL74jlJYVe1qXoV9qBzW/EcOo618G4Eu9SjR2m18tZhhKJYN7Lix9NLwgF5cqN7WLH+G7zs5eXLpjWEppZLa905xv0LYbswuDGCznHp/HJxnbBwp5c2o3MCIbjZK9Sb+KMNfLYIqiXV2PjWZBCYORCP861tCU5cmaN1wGCESSUol84IL+WByq/wUi4GaYEORAoRIt/y2KgXQ2vfQk5NCYn6jhv1FAlxzOxwdVJey8FEQK22fWPQICk7bf1vkSn0JbDFCi9CKOc6xdd6fzZLOl9MCqzJvekqToYNM5fG1i0ZpQOTcmwHuRKaRxf82ZEn1z7nHSwPbGytLUYd5SDrJdwN63GvLFp9YBrVTrGjVNOohAj8c/avUv/vBdNeWofuyTKpI3viig5PAMYyEG0zaUX/UHiK1Avk99bYIa3/gk+r5lkz9d7wkPQ8zAovXmTZnpDHaDO27JgQtCIYtMmyjLy+lSezAqX9/oHFOumWSDyOyOfg6d/4mpL5Zuu51jTeiqaGVzo06YJz0n1wd4dLc76NPdMJblQ/yp2JG2no/vzvB3JNr1/ly011jEz4PxQLuhUobgnU3miVPucBeSrK/9t5PrtW1XsgR8aK5gfTZsXZwGImruSrqhFf3w4yU9OaBZoVFbb/125IdsD15d988uuFZbL5yT2prnzocaEIyTtCZRyTDS+FDiSE5glBSzTvwdXUdwgjE1QUQfOcfaxjpWrsROCIrEvEXj/Ya9C43zV5T440RaOlkAMG4RNfXptB9VZ/BvblFbMMElnKI6gbL+lAXAuvyJ572gpTxGOUXdb+kPPJg7WZNifVrf+BYlsMj4Sc1vBbrushKCMl5sP+QJyHCPNqZVqHuWuE8nIrCfAZDoXl+1f5+DkHUK+yklAkDbUadZ4u5enhg9GG84quO71QS75kE8LS6m0rlUkv8kdvj0MlQ4nva2WWE39X1qa/5Px0/1/zQsWoR1Ob5q9xNqwx1JuCgjRLE2B19+V7BTmr+EtAlIo04C0KFAIVEwxs+oEyFZU2n/vwSNy//GMzxkHmEdVawFOlo5JC+e9tTfeUbyHMa4MbanHWQMnB4kOOyBeu2b2J46ZVFZp4hfqp+BOnZ+xDHZKyVsR0ByRarvCCLRXld+7XopR/agQK679SqEQqr2CnsX+SRIMf0CK39IEJr7pdc6vLO0iwVWC4SGlAw7nCRPR1D6YORFzhyXs93CGcQSBhFnS4Q+HruyTuN0jyJ6qf0OVyi8+U+d/nIuh94Fnq4iopWH4c+na0DIT38WhxTk00k0oaBnfIt2CIUX7T2y+5lfKN0IvXF/8xZeX3GqBjsJHuxsZWq5nmEKrtH6od0yjcYErWbDxKfVj8InF2WFrMimhluaPNyNU3d//DqnRs0yQmyyej34rP7H05GMtJCblbO1GSU7xJWkM32Ow3yOgmtE3ZOqeUeFSR1h/hbhDtblLIDajafbnUFUotwAFI3jykVQeaPKz+jxP1F7XpqcvOIbJBfoBAMMOLoCiNx8d39UNYMMfq//lhaUPkP5gH2HOocxJzFRQmnHR2yXJ7TYAdrMGwz1YLtUWYPspLpI1tIdYh9AUCA6zOZ3BK+lD81S4cg5QErYFjz0hxtmcoMLyFlg29svPKzNcRKtaf1iPXZ5DBZs6lDIdYgeP5FMlSdk/ksrkQJA3YRtGh2Ix/mF4JvIzGm5J52AteXEcbluNDTdukku2n6JhnVyFNbf2xVx5/cA/xQKwh/A2q8y5ABhZTn5Xk+O5nRZh7tKcV+6BwmkL+tfB54Gn8ejRuK+D3sjYFTD7pH+3PZ+vNbHILp5ZGzEO32Qc2hVHwjSTtnl5KpfvYm5pHpaV9JlDGpm6wvBZr6Df7vW6DJHjaEZB0lcd9pd4rr2IMzO3zHqzE2JS++yzdVZUi61EkA7qEmuAkAisBCrs1+mXjBVIxS95A1vZfRhDes+uumCFq75U16BDuTZlhdEIWXeRLkVCjoLnrUoCk6Vbdt0VcoeA60D0v54ljJmMDHLwK2akXjNZM049IX6qeMg84mVK/j1POwXK02H+/IapFihx3WnDVepok4Ld3oS2uZTzppZcczEVSk2wn/GW0cMdHodK3UPoLyegsL9lb+Rw4YfuqlVm7pkL+qlrAKjWNuAQcDOBhocbaCoJZLu+wLW7keGsVThmRo74+NamYDkH7f+khvj6Abs0plNrc6+S1PLl2EXpIAlxeuvyLc2cfF3xD1H9IRFIwL3IqhKGVtTboMFEUKlkTLXT9K1yWxCLJCNB5Wxm1McjEd5xxwGXZIpJXtl0s/3wSVfxLLJdlQhdMQvfq8iVYoPt66cybKwXNED2zT3n4v07WVF/iSLXZd4bkozx2dI+Tn+y33QccntvIcwg708kXf12Fo+QemRmSF75vRWCBjz68GvmG/yYRY0BzRrb3+dufbtYESrDLWc99//h7sDqxWV93seAgIUikt04+H/Ke26SJ4NouDXguPUr8eW8wBWEJxu0hB2JWG/UdL7IRw1iRH7+qZ79Mw+/PWZ5JjM6L77El1baXAuuvefzi9tWiYTRHYMxBlpPEfiMgbh0EY0FcAECoNTVwSbXyw/CSw4eDrMlsBE9F+JZQra1MckWh8/6dbb8rP3bQwyNarUb68aa/auLMbVyAdfU7is5YuLDUEoJ7r5jS+3QsuhCTeIYGLb3UCfD7HqW75ntwHNK4pWcb+mnpY/eNR/SVvMMdGLiP3YtWZ7YJy+Sr3mgS1yzA14++H+cKKoeT6dWafxe6RGa5Xq3UcJ437H4tSw0AME/aoXbnXKYlgh79VVZVIdRkqL7qEp1X0+fUknSPLNRRaGnG5AwLdVwXPjrfoKSxlDibtbp23ZmzP6uuvZZHHfwZ7orCN8iM8Uaf0mCBXWvQPHbs2XgJkznLLLdfNxZfOwDzJ/hRME1YK/4/N1uvmj9bUnyr0+okElheqBPd5mQFer9X/YG6e5F8udg0ZHFqoD+OwmBjvuF620Io6Fs2ZKX2AW/QfV8Vz4jOXphol8M5CnTWtIs/vdL9jboJlCUakcDzsb1E9aI+j5g2Y2mtq+YBeuA5XWB5iwlEy4BPmPxhQpoK+wx7dwa/F2PgNK4hUzITyKNIEXDrLQOALhUjKqfDf3FXPh1OaKYHicTMkCfY8oZhlCXcmXq95wvQgUCX1lbS9oxYTYgeiButFxqxWjdHlgzuWnjq3w6ra6An7phfvGFX+QlG7ttSE0xX9IXKjFN/uqRPjbMla7GmcslxIqayvpT+NBXxax2lF6PrYWalC+NgvH8PBPCJcnlRool7bU8DjU9aBznICSjgeGWQSIE32Z4iTBJpWLII2OSLSWofZGuL6GELoLX+1eEE3lqYozDeCGWFy4tPpJ6QQPeWnmYRwFjiadkguv2ZFzOHVu1GsC2seejbjdNOyyOYo8YuNW277yeM1kEByW2eDMt+PJAhA6A3AwonYaeYTjL/H5C2Ng3nJ5G+nfjP5kvMull/BZjAUE1FS32FT/rH5YkabhJNiafmFDI6W0sgmyuTqrhY8Aqr0ceRsFL/5uMPcuBit+4Or6CMzu57BlnRhf7N9Z2MTJGAEXuFkhMWD7NRKVgczZIpxdSZXoRl+PApDtsIYl4wdJ1F4BiDxwICxolvqLviCFM+9gMZed1IXo0fmPpP5Xw8k0jfjhpc/0AJfiSrcqsiT6qDsOO4SxNS2KR/HoonVd4i7LtDCy1KJ/du72nxolq3osAVYzR9hC2oDJDBMIerRbXCyVoqSxPuBiSBLC4pZNNOPf9eRScgImjLyqMgUdK0Np544AqfKygyyZD3nm6EZZ7cw+8K+aZGO4op6KN2G0g1ZBTRXLGoj0atkVNjeukDizBRzkJMzTQychxb//qEY5fIgu6sqmmW+pkz4eAGCKIOVRCGCAz9ycY9YFgG/ANvcvk8yzhxdiHU/rsHmWxMMgoQaWKzu8w077Db1XxOpdhcx9w4rBsD65jinpiMHEUtMNmyuTdG0NGqRdecEBQxJTMwGThYUqLzOk6VuiydReWuRJI824uKblhzVFP8rMr3eVTxxU0Xbnll2SZBto4BqimnQpXK6lEK4FKnPkI+NwcL6X+hftpCylAIbKkEXb8GdbbZrP64zgPc/AwrsXtYWI9h2YkMo9caHUdtUvHjpG3Fe3+DmdpOt8PNCtXO2rPb7FL58QWSVuXs2QHEsI0ahI3V/w2/q6WJcHuBJs/eaLShqbg7gixIyJYbgLAhXmAerlHBK7EgjBY4DSC2JXwDqi5/BJEtyhc08PRC2BLNqwSPo0uxTMI1v80y/+oHdpBtW2+/HYfNxr3aZfaL3iptmaSZ+obp5m2Kp1LZSwZrNxk6ZniZZH2qq3HaZHx58er8+FJ9ulkvvFouyTsJrcPDQI+cwN7y6R4LgrbJwKJsKeYT9tvMUJx5JH35ZkkzvV244QHRpRzwibfaFrQa5ZUacQIKdhMi1fxVYh93R3u2XCceunj2dt5Xu3DogY5mIJKBNqYLWnDM2QVsz7+4i1ctYYYxRziZkXe7kM1cInaS5/2dANlcPV/1bkwOkbSREQYxj63txQaGehiB432ZzU4kCcAYCrofI2MvkshEwMPS5c/80L/5L8ULnviOETL7cVTBMmNX7VZa63Qq19sLbV2g0Tu6Y9Png3HcDS9z1ohsCLWGvv+BZE3LgLjvc9mRtgApofLUo0+8t3boAeUZ63tK3zrg/PAn0JiD2kgoRKIRtdvLNfGGLnzXp36BJCKbUY39Dt6EgSbjTHLbNufry6pSETIEYokZfYK5l6hvKvgVz2gn6UCZAdS4eEWFnNlawy7cq8GjU7Ps+Z3TV8KCatSh2/oJ0MKbd1oDbFkpATJda2GeJt2vO+q34wD8RBKeV+26XbdWlGbPMfcdb2Um0qxPkXy0/esWqG0X5bn8nWkDVNMThg1TTMOfz8QARHywOj3DXkr7dU3MgY765EFv4XcZ7IKEkql7d/qgZwk9rIJxpUNxYRgrrM0E+kAdxGhoXQaktEOTG3tmV3CaiS+4OYnloR7h55V+NJJ+zvWUxgAj0PfxKTf7aAEZl0QobPMdhU3l1bvMCQ3IPAEgGk8XBTaDAmMs6w5spD/keRvt3dLm5kdg1fWQDah8TYTFWxt2fFY5wON0ln9/SmgQ67TUWrCjnqh5BsyMvWyRo5OxnWWk06cTTU1MMqUWjGANiXCh5sqzD11b8XNB5a5NpHZeF1Q5O6WpVAYDI+9juzjP3WqhT8yDP9pQK7asi2pKUtXqISNutevj5ij/QA83z4CT+xoTYZmOFvCvKgwY1wqj4y5rVT3u3yQhcK1dqWE/7/o0ku2pBQZJKYhi76Tfnii9yqNLEc+my7Vxj9M8fC9dkHGs/341dzcRnHh1xpyHG9YuHYXbZQh9J7zdCjJecjOmG2qKPzrBUE3oBe8TaprD30MmTC0Wk/o1t1AkYvike6aJvHomQWyIXosLStCEEFdjg79vt/fx8l7Xhqt5ntUqizD5e8qMCHFyeY6Kw2paea/Cg3PXPcY0EjQZW19u7QZWNoSS6stlrPvc8Pgkilu9Rv2JpOs0Y+aVLK2KY7Hi8otgTCTbqNaoQgdbCsAm8OBdNl6iS7R3+213YV5JkNQQHvoxKJiQ4YBoNRNZSBrSTIPfa4qN4RKN1JBpF9FSBc+WlikMAVjU5G+cVq5Pb6MYNa9CITP8UAgVJV2ueqAgqn8GALu2yJDKWQnQTx6eR3TY5GYfhoudr7AItVip0gkDTGKyFfb4GhhZ6oFAFQ5wb1UGTuqC0pKBg4eEP5Oz3PfUPDlR9Tg2jH98BqmnQho9uUTLHO92lDJecnMIaUrqFSIxTPhnCuoOlVR3VUJkUuSQNuUcIEiKidJOkxMdlfvCsc53ojN4JTesPY6s/9obBUMpgGmQ5hdOoVUEdS/ZfBGSI5VGPivTygKkhToDGWEAyyw1o4RkUIq1jzO78s7j218DR1Z5yFwvon0J3pjMbFkWNtewcy/gWLrnznRca4zWoEqCqw+T38ZxU+H/+6Uth7YXs8r2Z0u05nzPfP9+z/L8nUO3BLzwQlAxq8P1UNStVsz9bmXhdN6QszerO+qfAp0v82FXxILVKMTzNE5Q31kgb3P8qUNf1v/8NAjlG1acu+S8jWT8owOnijjA0aLHNGK/hWOiozVf+JIk9kEAd+xOjX0Of6cwybYi3iESZ2ssfynGhe7Y7GXXeTs90jI4+lpymiw/s8Lp8w7udttUZmp5FOlVicqhBBhtNE+YJKZi3/Y1nSwpqDQlOsGU3hH6leT4h020MOnXgzy42GcVMlDeNGRcxU9IiXItcxmb3+cP6Ti6qFPz2ceTlSeJMENgRN7q1vpMpxLSFG/bqwEP4neoNAaYiVVMYZpT/+eFYntGe/wBEyYAGQQLpgotb7QnfLJYjmeH1gemccbjolL4gdxcUbBnPxN3iwPD3vIwZFEgrnf+dWbVgvgfNvu2Hhi++blFyK89NDyPV3G8YiEPrcitD/wGigxC6O5M1DP5KRYar7rXcdc0FsfsmUSFbSM5zhnryrLqCp55UQbe8Tj3WzgK2yMnY9HsOh/jMxUJfH1ihpmFyQRTV4sEpKhbsQ10hhTlgL5utJNdEbf7JkzPH8j2D91zg+2q0rnM2bYcZPlbKte8tsqSyn3g4grcUPcMiEUG2wixbuzmWLMaMM4TA98nRHCYTCv0zThEXiKQuA6lbSZfjb9BZS95Dg5DxiFsssFjs5KcfKpVcToS38cBnvDvJjgyDaYzsW8eABb8zymSN46c1GLSTyxgrkZy2RndLhv3V19ZvUlAcB4cQnWxNB5PpSDMVTZkV0U1vFHUgl+tOxCQ2V7A6gSkFokMBcpWK8HsU2ZrIvoqHIDI3eyjKxge870mzBOc/1bvKpRzFzn6SiUOzj5Uj9ReHghgiV3k605QM3MZb9XI6ffmdoj8i5WdPJm1QBHWiuf1CaXbgqAy5sN2wPjJ1NU2RpSfclvP9LwKFXqRqnZ9bOv4S46+n8wy8c4vo3ShoIiTmOHEhlgc7pM4bJHDAmhMPiaW3PsPgIio9dQGihg7SvkM6KW17ZCFJTyqcAERLKmd7MZ4rNiNNK+g9EDYI1HDV6BUbIFqIgCfRVZUOOT4R2P/C79lW6CemieXzdYQaIe/LkqYRH2bxCLUJ2Cv24XRfvHxLt+VF9fZcZysmAPzv7ysmEguT6/y/Hxd1x3gJcsDykWSjL+qowIRX0PJmo+WtoqG073BVf0gJ7csE1baGvIE5EWxkeIxetm9esWy7y8Y2+jD9MEvMHAR/CeiQ67MUchPqE/OpixbzXck3kyAdOEFj036xC9DXpCtiJBEVPU5uUQBZQga8jgZpxkAZr1BN+qEJv4GL5gTZh3sODhWhpiBkLmhUgaIuj+WQs1a48WoxG30l8I6gkDGLB3wfexuNlASA3ZadkPYfM+gMVcMHQyf6EX/Qfhn9NYgaVQgWTOVeiA5infj1a31UcKAEjwlWYf+XtJEX8jP8uHIv8XQey8dW4eSK+7iJ1PdD31c2knfxMmduFkW5Z12PY+jlq66lyZZ9UvyHwyPpPOMFq+mecl1zFTPICXIO7uH3AjAMKHjsn1dMwwbNb2BaJTYylyuT2RMcZACRV/BxucxhKxN36szf5gnCwdsiRDrXR8ekUfAVz3yYH/SDpKOBJoET9INuD4rVwObQ95mxR8pd2LljJ/AtChLP55Qcf89/N5Q+HIB4Sdu8dmQfmNLPDSbDCc5021xVVDZAZaipVDehzvd7+QZx0nbmVsocdsT9PsT6+IxbPk8YW6jKf/imNMDcL8iOCQ9yjcOTc1wdEcTcHwz64r057zqUW+g3MBwzwuZrXm25NeZwUkiTUK9chz0bDYAH79XbnI3anea5A2E6pGHzzNE/tXHLja/DGWxJQk5Gza2JqulrruWi+knr0edewGI0Rm/dpa9eeasrajEn6cpCf2yRaoC6kjZj+8tOc9HCtKkC/jMOrOxhqwsHj/Wb/8ZRsa8tq0azCRfXBMhbJLnK7Gn7JZYTH90eWNEn6pPwdTqycCKuGmnt9u53NKj03r22BAbi6L1flVY9/diyslDh6a9i7sBo4G8XKDujN/AonlKG/Qpv9hJ/tkjrJaMupaF9L7DMEsXl4SO9IoOyMFuVhggl/v4vHb26Zlnr+ZZRossns5XcQ9la+AFS5/RphWQHcq9QHGm2ctCzXz/7sBBqoieYf2AEHocZJur7W0lI805GPgFQNCyDAlD/Otj2GwnzsdOZM2fjEPfRAY9OEyK6mA97e4t9Yh43W6eiYKlWwk8ldLeMYhHUqJUygU1RKnLOL2wvzFVrvWPFL2l5hYIFdDRpKsgnH9psspFzNVRetmdafQtxeka+BYO1hSUX/A2K9NGRjQzpNFFtnwlnXX58Iq8wrh8jOmvNNOawnGqKewkht5dokOspdnmu8bMY5bk/Mwq1Y0pp/kwKDOC8EbXC2buGnnlDYBncD/1URNwpSnegeKTlyTZMAL4t2uLk5IQQeSJ0nJZddpw/Bdaku5RwqgMsXDc7bpyJ9mFW76MAGxYdd/nHux4qjaK6bKIegX3qzHn2uMSIZI8y1+KKlVwQkhpa+gUWADQqULUGiHYrvmRGMpK68ypLQhEaF77IHB6L1bdxhHmxnGmHn98C6kyWwI8we/VdmaZyjx/GHNZvs1K5l5pFuPFGKE6qPYpku2HxQcqvYZx7XtemTPFsytTKG0HXYZQpBGYZyArkhu1hcWiGgPuakcTl9DUc4SNrIFCDTVoagIsrcBKSsFH2s52uppVCyuL/1/2yCdLL1Gz0ZtMcly1T78OrWRT0W/DDV5mQHMOOhv8KTIhTQ7eURyixk/2nUUWWcKF2ZXOqiYG1RVRYKdhgX3zVQTunuAvo8VeFyU0EuLbWJaXBzC1O2KcIEvq2PJ+FHeEpxvon91ltdNWQmqjJgs7PFfKR+37wZ/Apn4pWn6Gl9FWL4sJImlhDJsBatyV6F/OIrz4agihqEt8/aAV7ZwmRigK27QrphmYGdB2yF5lF3nlqz7gl62+Zu5OmPdBxFHCS3lzE+wtTTB67mQrbZjgr2zXuXnd0iymwQX3cTh7mMtwoTAQjQWB5ZGSxu6SN2I0rfIhRPRm7M/sKa+yeGLEiqYS3yFgR4pVt5/DiTTyrgsjbgtIsdAFhwUxdh7+YEji9Ni+wB2+DL1S3oGwakwu+rFKjok8ZHX4q5JPMiXHmiUG14K/5hGdkpmOVipT5ZjYK9HeiejEub9rcUOVMU5v8PBeSgfdA6Oz8Wl3+PZR8q136iWEF9ArfxfG4EUPInnyD8zte4D9sz+VicIGLRxp34CYlegFp/7TCLy/IXX6VrPrHwBF+FhqgO9XfgqpzLViGdXlEByTlREPRa+IDytJl1mY/nIb1UW9YTtTiHTFVFPKrEiNtBBjEwD+akfESInqLLfQ48qKZfTkd6BgASxfZUMVhD2bOvGxUzYLb39fu6xtgBVt7JYKI9WB4GPs0FzDnDHtnHQdtQvSRr8pnVzGV6ohBL+TGa6yHNYwfznlq+s8IC2Lscf0aYmmv0EJuHt2kgKdCYs7b7Y96FDukeUAo3toGdumyZ3eK6yioi1e5ugBBdiKttKmPWOAHdDedKQ3ke95trAt6tAWDzc5pWEsdlFwe5hvxvfjUdokNlAIl9DH7vTvJCOMzOCQdqzmMcfW7DJBAr9z7VnK++0oQJGzPjWfaU3yFVSRp2Mxzkwj3YFZ0pxJnnpQkVJu30wBPMbGRl4NLXF+4M+ag/PklJmovruqYoWvRNURYNqv8sYQmDHpUH5zEc27gZ9m3oSutHVPklx/fBKhyOnOWZOE4K2gwhkS6dM5lMcICYMRUQtJQfvwhN5Ii/F3Q3l13d2PdZez0tpzsmBNYlqOAV00lU99d+pt9GvSuhsVWR2XNeaAClM301U/qdQ5rROZUic1du7YU5aysvI06Wdi1o7Hx4mP2S3x+knmkPAgCM7fxJ5Z7UfsdaBtgINLnB1T6n5Pus4SxlluBuyFnZsShg5ZcOVukXdQrwSER6gNVuEJYa7aOSHu5iP++c4w6WyFj3xSK9aG712Fuv26MDern2xiDV95m5EZNVj3tUjcnzlIe2Jby0VOM6CrMIAa7rr0Qdh4065pja1D5HI3OVhcqf+QWze13TMlREGOYWr+MEJGO3y1eTuUk6QCFWtyWuEB0/1G36QImK6ieo8+xzwNmqO8+scuS2Y23cQ515rmwDNuabGXK4279DHakjyWDNdnvqdwuTt/3eCFW67lWYNg5JNvJ/Sf5gMDmRQgk/Wn0rmd8C3JlQtCxVbjH7NNmF4V/7w5jbFHmN0EkRFUp247cS2eIpdcMMNj4jfgtuajvmyxWYOk4MgDhLvL1TtL0/8xjAQNzdIfm5h6iFb3gevY9QFmum7eerPIrHbQbYMjrfbjQYaV6bhmTCfyIs6HIYKJVJvAsO5jCRQvPUIkBDzvGXFFLmQu4Fhn99faOlimxCAWWHar2U7GAFts4e+NDl7aIrMxC2uS9hl0qx19qJ68dnydBb1XVpQhXjrhhZClNIY2Tu+UhYFYMilnouvG1V8lY8mvi9NGpbwOuv+Go8+0ckoZ3pCsZQZ7Mvng/h2jOm7g64vx7LRzdNbE18ktPQoSvjxv2DWMGgUd5Fr7UYvpzWqRcZvlcfoprbGXeCbZq4yHcpaOr7K7s1XAx+p8qNBi2PxSZnXZBJMN7aZLG1OzD6D+9/wmMPRmazJpRa4CgB7EBJZf0zSvXzzSjepQ1Af/XezmcKaIjz0iAVnKEs8F7WPN8WtxHMDO0CKClZ0R0pAXQwiR0QueBOO38zNyLR9Z5dk0WA9wRx/DFiyq7AdSbWJTEAnaooj9ZMA44QorVkBaGU11FBPG29PdZMtrKVDAo0wnkFRm7266OHVrVepDs7+Fk6gO6pFYCtC/qH8g9BZokTlHnBaRMqUyDjMcGz6SX7RzjSlcfyPzpHWB3rk9uj9YQWkOA9q8YRXpHAexu4BhRQf3ENqUMHKNI9XE5wmdPiiN8LbQULY8tBaa195HsoPnStUsDzVsy32OukeSQnd8K8f8VTJOQ5SYZbOiq77j+JIWMn1qscii4pEOQfF03RycAHiK2xIQW89VZIgMRZharYw2kEw5tw96b2E1L8hobq27ovq8GGtVTdoiqeGohPnkMXSEUa4fOsF7thyYT7Z+t41j+EpbT8zjTrCwXGWvYhQC/yT+lrTG6Q5BF5olVx5bpm2Ecmc9xbSKaZHuB9JXrLgcdPO774F6we5EANqsKMpsQTZn/Es0sieaNvgnQBPFy8pACw2Ukrnr37R2AWEGujK+YbqH7ji1KOUQ2rOu4LW5t+Ibw+aK9MgNF+OisxdLERVqqccAfbgblHYh3ugf9zyTCtVBsTjCid731kiJVXJr0jKQzqDYnyZCUromjKvLXwP7GLl5X1g/0p/wnD51diNJdQ7zn+0S/rvhpfSdpx+6g5GeevpoQHQn3QfCgI3UbAQH9i4VeNFNLk6iVhbVnl0e/jEEtUOEkJT+JO++xM5/i+z1GqEFc/HrCKVl7FzXGl6AZlSOSSfGahtPGc2kGLGVcYik1Cvdc+dPO7r/WAkCYHmwuQRF6k8SB8yQ9xfjVPbsYjyEknEry5JPOJERuBaQ/FBjs4sY9rk6jauGCG0+oqGD3+9c326pOn1qWiaM1tAltDPZbkj6fxGlC6pNX9gy1k8Ex150tMM50k3JSFys7ndPva38ZMNftmlKubsKhDHJwcDJe4vcEacYOmWSredrqCg0e2UiK36IAwz+jofHJAJBRlNc1HUYBDw+7k1Gz9k7sMH/0zBG6rQXueaesWyVU9tDe+sfY+/rnFAINlMbujTFhnMhc0P1kVyWco9JU7W/hIxgzZDPdopBbseWewHYf5jM6SgD5bt4yBrHDq36mCCGnoqjw2jdHTD4vjbQQSGt9qqoSCK6Ex1S+QJqNFVa/yj5hKjS5RaibakdQ3X2XpHhPbbK7LWr39USOxTTOPsAWvZoUdAFAO1pdNYudaS+h1IGMcTlRb9c5tqzbb7yzDophta2QrQcbcFwdX75NPa198WnIZfTmYPtjh+f1SFH5L+EV8KDWRwsNMqKl+gUOJehohklfryJR98XIif51jxQMcm6J+iMrjGRPRcGRrWmL0rfB+doP+Xhcx1xxVAgloNliVFVE+OWUhTEel+YyP4abF6n9lK2Egnjzgme4Hi12i/lnF1znk5tpmmSz0I95QoB/DVhihcQ1JsFD5r9v/pjBB+RJmNTX5lrCpmT4DgXKPNxY8rnzs3tmjuW8gcTSFhmKWb+rHyJOQ3nGCz2u59m8/nspDir9j3G7XDFEzI0nxVDTK+vLyzpdWVTy5I3HpjZLu0kRxHnZjLTBOJDknhVpad6PEgrp+9a05QPGOeSrJbae1kyH4NwZtt458nMLthO8KrRq8nUMqvmlFSfV4B+/Qb+1/hxiBB5Ex5gy8Sf12q/onB2mke7DZxquikTy31Yy4yAvQkc6Sc+P7QAKq++rXUcN+ox+3nKGSjyqAxRBoAfOd1rSKEzKZnT7/WWXE5Yn1V2NJhSSRgUtlS7irP09sWLg5G97mX0zmLMO7F80u5wTm7Oe07u634Kgx9RwN37coPrUTeGeJqjkGYOQTy5hMglFT1VaVf+gDrD8kNr/w4CeaZO++ejaExz4uokBNXKSxtTE3bAH+H2WUaRQZtRSO0vc84uTwdhndC8rBf6+I/+Qs3Shi8h3oT/8OgwiorR5ltVg+AxbZP5iHt4LEsmmLUEUrjUslSWf0sVnYSEOyGdVBgUn7EgV+uQbuPoLML5yWMMgPN0cBF0yxCfakLls3ho+HUhO/PrqaNTcXos1tAlT/7XphcR27Td2GpI6IqVjqX2WZZGe8UcbAnTCuH+9jZ4Q2NNUt+FM51hCQUcMFORJB+Hjjh9xz9eaEHAh+cI5jxQYnJ1QrkLC/ydedZlYee14sWyeee5cI4o40iZ4EjxCE+ds0wKfFJrbegTLLZ1Z96e3PbW2LnWuWjGr/b7uxMGswZQODMQFwLX3aoQNPMiq/F7gSslFtffBetQ2z3Dk0d1ROLoIRdvot+DXRXf+AsjLQX/6ekm4SmQy4ODJB4tIc7IKYW7ehKMlDB5rXCwuvkYc7rfodB12fEGtG5nonScFAANVOJ5wTpJk0F2Cnjh4t6Y5elNYxHrYFU0WJprz2aJqAiVi5+e1DVcnytNiL+Qu38cwaPgC4UcvRPR4GrxuFOWzrznue5ND6usux+IkGEIuAOuXmMwMbL/kpyIcdVBctJ+gz4UvxhSWoQJ07fn39HpWeGpLpv6QV+D1fDbIwl9ZdlwiE3Eh0qoG7DdtEq2ZKEIJwdehEyD5mBqQcSoUn4/uv3UgikRMJPFTPseSWrQCmbr5g6Ejho5If0kSUGPpWsgc4MsMpcolg4tWYb8YYbJABJsysumfnjuz011oCfmSRe3JywHDv5rD9/YJl2Ar1vdUP/cB0+m3/eWYkg1eCf9zOqnp6QaA/nbd+tEGYYmPai8E4DxwT3duH/amHUGYdkAgGxTMMDPkhdnccA6oXGP1w77IUg/m6wRGmLW37UvVGI1Bh1AWKfk98kyCmWVd0U+mdC6CSGKPet5U+MZ/LdvkSoauhpqqVwgpl8X+c/4rSXP6xidEmQlqptSuPu5mn7VnHvBkBI21eFESoLanGjTAFNSN4r9rcczxlL0H6YqR6bF4w7WHdooDTasxJevG/TcC8TrIFJD1ZRiuudaZ6fFxPYDadmwpX/x+XC4HCaA9hAtr+T2sjdv3AGQc1DL+dprXtR4J7lGW/AK1mDxf5qGF3u/FXdzTsi6UNQv89rva2bPAG5FnLASpZoirBB+B0A5pnCvq2KusiEZKN64c4e37TAC7ASuQpZFhg1FcwnDxLoBgJG4qhyNIgclJh4eMgXj1Qn0LoDUf56/DMpscfU22w/YTsQlWsPikK29hT3FsyjXUrpGC0zbotcnTqMhd4KW+wWZdDoTddzAzqdt0/QW8Bhho0iCWwZSbFJWCT2rseDBCIeQWTCiFJWhtNvyYp1MPlpoM3ptLWJhN5YXkCiT8s6L1q8HDQNPqxAboa5ejTMAm3C5tDAqO7l0sv+BaicwvvlQbnOwxLdCeEA7GWSucOdoV9ni20ASV2Ur9rvVzYXQlVWsfoWM4Bwzd+k18qTJLsxVs9Mpjb7RVqYPfuNG2/vBBuWXMYfY9PnrrMgMrTLWbHpQd1oWyLKvNt+kyOR4sMGJi1hb+7PeuvYeazDWDB9FCTJODEr7fS3mArxnlamuJCbUsd4bmyH6Ui3PsKObdC90LW9sjlW5SBYGq028zZI4cxCkiKCG+awYuBz6g4A0cLSSLY5LalnGn/qpuS0VuFFd1JgpWq183njydy2S1ZfL8dziIvmxXl2IZYyAk6cmWxxbCnSUnam5pBZ929pU0mbX+d4ZX0u5PR57g1dQavhjfeQsW6oA28VjWkxUHh02PHXK7zzxvSfP3GP3mSEhd7It2dPDBZ04xPg+YVTQ5TWjshiYryR/7TqCQQtH5CGJe1JmDKu5yPCLSc2TTsZIQJgy6/oQMJ55PJugoInEEb9hbb9lREhnSavY+jqpvd1Pw11ZCYKP+kp9pCu9b3lv3orv7dR8NK2Iq3TBogK1ogiqYXvPmGdYILpy1xpa9ozD3AiTLeM9g1hi8yFqmJzeyIrbjjnL96s5RQsoYyjHHPOl73iNKlyHsRk5cqydYRx0sqOsVnzZ0FppxHfwX2v+OcJxnevdtvWkAvmWX4OaOwzf7zTdnDrh3qL2RurmAqaV5ZXLofVIMd8EdjFbLCNTd8gA22CQirYN40v4PgCAuJgQlg/MG0nDZDVg2+p3NIPK2Lnmj1VueiD9NKT5yMY4KT8EHEo5TpkO5yvC5SOeOwljXsy0FrEYJT1FMG+fuZeWlkWwZTLFpzlcWN9m3IEF1lbzyeaXmJxBsN/wA8RCMbpLvXP5Vu4ocXIrrRQOb/NOaxLN5F1wmLlCZgvghLXv8NoliF2ZNS0KL/TSGSymGfwLK6G3nDzmTrQQESuC1L/TfPU2vMXGNJ6IcFIwIa/2/A+ch6yRBE2qm6oYBAhkb4JJxrc+RwyWrwc2uMbYjZJIl7Rg/ZTLWNMyJvTFm2KnheWUDgMRtchWbD/FTuQfNkcUEDm8sfqDwwlTxiuCsAQK13fkg8RtVT6Us28imRFPNkqg6nxK+MuDrFp9OHtfeje4zmjc5It60hDbF9CyvwDzVxOblOBne9xQ9SRtGaz3NO9QzB1DM1uaLc+FxJ0kii1S0nykq+nQlv1EZaC9KH1VKZS9PGhNyg/UwxAPoyRygqltF1/gMfVhxCSPzQfrpkewFOZIxsomTJKUzlC+1dQsFSQ/bTk7rM+wwjRePAwzLul3wZsB/OOFT6mO+sQSCCAMsA2RtWWnem9UJvwHlhRISnUqHGrM3Zb+oxFr0Yz8DNevY1FUgZWTvql857NCwOXPGW718S9yubv81cDNW/ujo8KniyLdNXeBoRty1NGZkUZBZuQvpsxGHVZh+cAVaf3IJUntKrtVEQLYsrQ3ZZeHaRr71GCireE037XnvKTifOxF/saa6R8VZ2Ve1iBCklcK1p/rjUO+LkLFTVA2Tc6L7E5vOAR0mCoFLkes82NkQbp6jgLLUZ0UZ26+VrjKtmj6d7mLkorwaduGB03Qx6PJUo0Fc4bjZXyw8kEbub9eCw8ywRlMoK2V54oAwwkXrK5tnBn3gpSgJBpYDX+8xY+Yt4y1QfxjYB4xUzaCoU55J4aIJHEnF+dlUM5n+Xyqjm7Cx1OQsdUp72HWueTQbtkuKlqkPZqJSHIbW7Wz5mbNE125MTR4lH9A9nq3L/5IjnH+NlKXxPoCgvbimgiaods9M4B2kyNjLjbJzW5wtV32mm7UqiIchXNPeCqHxZEBZb1JtHrexF/K1+SwVZAMUxOXmmMKfsFbunqh0DgBX3uTXIxnNxi7YDO8ltydr1sVqBaoYvyUqZez+0cX1OzGijd4gfsyhgbhiHhT3xSBxqJ5tkZrYcY4kNAPy20fDaf0D/8RmGdIfd7yNP8NV/zYIJ2bSPgNMmWa2Q7Dm/axG6BvOieEU5cpyzK5C4hhTBCsUq9Jme9x3yHzOSCtPBl4h+IAqwm400bXcd/VbK/Iw39DLuejwV74jjVRkMS5ZJMVWx4TGIzxGcnCUfjTTeIXg05dSsZEhLgUXm4Y3p+RXuzaqB5Ixf+8bcM+00Vkndt/OvrutLmMSsy/iXp/f6B7XO8GqanvsyGO7Tqtsi94z0Quvdm6tgeEtc3eDHkRIbzulBUWDCXH2Wwlel26zcAo3aUJe6tq97S0Cx2qsVUvIS/x8LHKB5OOdYvDWEMq8VSX0jnDnHePkYUx39NlkBPgAPJ2bu7EsMwdgVK0ccvPoqKNK63NtPncYlvzDnMsqVZ6VefsAaLROLV9N6L9O9fUCuXobZNh7S8HCN5RT5JIlrxAD7m7iw/sG7pSXEwzETNwS3hJKzjekEPxq0W+dC0e8xFK1IddGydjZX6d6qr3SSfzxZ14pWqXLvNPElTjM4clp5kIgvvpxzabr6zGh/AWklpaER2wDsOn9R/i27WPDrL3IkpDx8d5KX1xHvd9XvK6LrA+2kvzgsp9oO4V080+s4hdbr07XHYii/PGhhxi4+A2rwqN1fh87tXzG+hKfRm5ueIyEYfrZCG8ufVU0Nr51opbKyRDPelKhe5yNYxav+HYfjEsYhqvak6D2+Rh86UbXQAPUUy0FqMfvemvDxvUauT+0fXUC7+SOC/XpAVI92g9fzojF7UITusvFh+qodYx8VH0GYr/ukizpQ3Qe82QcxG3JZuw1dxxoQz4nV8bwl9deNUQj6ptxeYMi1whLvjWHX67b8uq4WYt+2H6JT0Me58wnzPsAvZDFi99SRnFoO6+UPhJUlwXgDnzG9kN7yyk1LiQnP7FHcCUkn4SuQqoZ1d7ikne1WTjd3ITHgblikLkow8PXFDlhLjH7tKIdUb4SieCUMwT0elO6hmon4Qqxazc7smDjozub24r8q7ZHJyEJzFI1Gc5bO+6L+CSBeHTAfIsv/oHpZhyrpIa/QaEE5r15/37G3aqwgJMTE+6RlRfIQTiC3KA8XWbGm0pJyFD3oD6J8SilRJaJXnIvkLRbbzRo+soyVb6hYocrHnv6cxlD0n3UmvnCAuj+d5X/uroP4fXPpyV29dA9CvXo/Kn6YFeSo04jTRAv7mu+/0+3G44jOvEPTVGZizzGHVj1VYUNOeTxpM5OycnVnOC1SgPKp+sJG39lEMA76/dzd/cSIKRVc40fuW9hzQZ5UCgb0y7AWNnyCoo6TJnL2qX2vsmk3ScBBKdPl/rlqK3g3tZw8OreNDdErueOWm+HOWtDoNM+raLufFkrXGuG264DVVY3q2/laOLEWM31uC7lmoQbpGDO6mCHCXW0slrP9iDHdVLiwlXKsbwCbJlgjmWcfgZf2ZA6yR/UpLb5OZd3qlZ/cH+PySERyMacmhLcNBK1ut/hnQWVJOWDF3YviF1jfk2/GKbDU/H/tAXerRgqXwpH1ciDky6KQMIjSSCLeBjGkmBK0w7qlr5H2ta9XGblpitDv19ujAs6zHHGDiuXI7FVlgbA0zPgkWWrfT0naWsmW96sr/r5q5jbwt3+IepQaBOIZqoOup5JEcTiUXsX0AlH8abD0TxptSsRhrN848Du16LO7UEzaBTeQq+Rr6ZEFUy8iutBD/iEuUr3WA0XNzt8DBc6N4r89rVJkOKBT6FsLQaXq9WA4iYYe9mV4suHwdhxs+t9t5LhsZtM4O9EdOKnicRcKwIAfO+Np8PXSdjjAD/D97eOJbb4Ta6/0BInX/NrUIPtiJHRHqzmjSORHq93PuwXCfaVaoK1FoR2v9ZbdDuC/zaTk8YUXOZcoRAB+wrIMN4cy4tF+4angWe/2/FHGuEwJxBz7zsLGRI0rdLOBP5unsUzqAeBa7OsofF2A6nmCv+n+ccoCUuwEx8bzU0CJdnHVl5myDfF4n1/16nyNnR5ry0rbHhzfbxyIjS4fxqu3Ry3o8+SfMryKt+LQDdsbuiNA3UyeUhRdt3Prx4BWeC6m3mDwMkvXytvvZC67gmLi3ifByQtWa7Z+yVY0QOLN7Ty5skbmhU0eTUeSqDkkpGxjOQdp8YyfcNztOAxEFDlMOcAFarod4woe7kf+1qJJEHResEnEUTcmLC5rNeYN3Z5vDsJg3A3YHzL8J6ThMi9Ad2qEfnbcnTY7b9R+I2aQOmWvolYzbnwi9de68L9quP1dwQg+Kr4PkAnGslFiJOqfY5NG+rHoidK3CGllOPQROI6SHHsy5CrP5nJ3MC0MrSPpR1NAvqJbwHYtSktu+9SyRse75vKP2kbWySyJtw1IyNx+ozlFUSpb66qdZ7aTI8TxfeYDafYjTtcL2pGBjVOvxh+Z7Y+AJtQ2aGA3yQQN1qdA2ca7jUm7yfi+CWae9hJo4fp//12Jx/1wX0OwOW1CXCnI6/XR6xS4aTBpoBjWRQ+s68/hPIIdkeQBSi12NnfvlHOuXvyAu9JszuTZW/dKkyeWF5OlOX7q0rwKZbKN8OenUS2zCxFBmhFPl7ID6bckuvJFnmPVrp7rmdvWN/Yt1avIRqkPkFhw4XC1MAAepafBW8Xk/IpbF3R2l+U8enMm8oskd+HgNOmv6SjzHgENy2zlBC3f92XMYAPvECbv409A8MhoLn9dLbQo1nFgCmbtWVaL8zo4WzoQ7Ht6sYKt7qU/gjZLysmzel+c+RzhEQJeQxVqU95YxN7d3/LJ3bYLXfN1yfZKaH4goGF4Sexs/dH6UaCIQumfzvNl99rQmt39v98vXa0mUtk6ne/cxP/y0MSFSm3929ocpx8QRafIPdtJlABgY6XRqkKxmlaYdVOuwUwDGBmyrkUBGEcgF2/uRodZDVfzXehdEpYZmsT3ewy6WZAJeWFDZylPTTgs4v2nKOILw1od6kbe+5o4bFZ1TUFQvpxhNrrnlmxFjB/IYahuo4RqT5ClXcj9QfFZz14yD3zBZcF97TzkwJLCWSZujY3Pkjw+H9PwuKw6Ak0fcnHrmOZirEgIkRb85o2/RCxWL591tiYNM60W+BZjGKfHepsFLyVYslx4yvxlZl2fnRnWteUriKU1clJC248P3anFHUVqyQW1HFX+6i/g4r9js9bmuTyJ71hpDvVaFkzvRgvJtjbQ/buMIHR3Z3esGCcT3ceKrFxwCthQ9T7EeAB14GP1ncQJ6HFt1+WCnS2kKEEnDqpBW6W0ALTTDw+BlaG2Ix/agIHlz8Haj6LFKy4Id0oqZrXj/sV4nsLceTkEjSt9i0BajixShWz8IWNVg2PjUGZpLDvu3QchrXOGrceddMVOxdxbcEqlN6Vb1d2Dhs1nBtrk0+6XBhOjyUtJShm7iqHi4D2ECdQ4nZq3Ue/79H0n6/PxBcvi3m6jPm1P2wVRa6yZwRzjHxnU/SzvOSShH5HhvxZGjVcObSjOvYH9zHA19qe0rfbx0dUuIktKBEZcdVOuMQhE1PzorvPK/351DQyRKJDq0Kf2ZL4TCmyYnCfrI1J21ENkAuVwOH1BWi8Zt91aD+KOGdu6cVfO9oLphd6ozxVYzWuZB7uS1gp52+dTz14YW46XHVZchegJdozzfTkXw42wtQ1bfC8pWEIh7a4WcfLSEZjFwS5MQUnFjsheFW7Y0KyCX0qxnE8y5LwePaVjnaogikS1/bJ78CxUpoDm1vIqeEl3kOZC/XakPZ51W2kTHU1X+ZS53IgxrICmeNxWAxeIw/uaalToBJOG40688oqltRMXawZjGgR/v2y7HvtfjoSAJqP4GpJo38oAZ3DHjP9+S2wAUvGd5m3WlI4XKP2lBdUcbqL1mVI5Ui3yTiEbTE7izURxyn2tDVqafVA6Fmfn5MD+4VpJWcn+K6xQNoG45Gy1ax49NTt+V9I6p+T+BaTtdto92e6HBfD1NbCIawrZM/cW0thV9WjGAkramOKhQNH+Hh2QBPaFDeX/lyDF+e2J+cnfLUndrveOAx/NXjoW1ZN9XF1Vf88/2oPfkg8V0PWnGzFyjILRm9lKLXLIUZRs6a+DHzeGiFVG94wgOF7EDucTBPSdYP8fD4VKc5ThBH66V65A4iAVH+hmGcZn13nc67SIroRlP6RPjWnXdodwr66tHfk1MEunlm+UNlb3kdyhhfKbeVtLksbF6329s/Hv+wUNLYWVHKXOqwaexeYembsXq/ZGxZ+gtRXskr2go+Ia9y5f/2GeAAg44Fl198YbO7gm9yR8b2BA8HfCG0Br2OFcf8C25pUjA5Io0wS9yk5As7AQ9D/xKdeeoXFxXgBRUojIL7IeyfbWyQ9wXwjpvcm9lFyMqHjhipo592uXTGmzYqfIOSbnUYWGWwBoWX8Lu0Xm8uQDwN4FyOufGpsDse3ra4Sg9obXIoPa1qmGmHkDTKNU+9BoHKaaz7sk4rR0t9dvS/ZbnNKe5aLekpiYnfk2WM3m7FDcqlk8zkx8/pMMkJAdq8nHF68tWdVo/gPAWvowH5Dy7QmdWmVNsqNBQ7V3hOvfOEWrmv3vz4JbC18LswiHeyk8NS4Jq4upbFpL9raRIGxCMWxi11WsFgySUa5bx3Bzsyk0d2dU/Q/k9VbdSYk1lhX3Pw/Euf3Or9AsQOZKIKyX7eKQDxy93DUD9jlINcCq536HOTvjO9PRuxsJgje8mlrDmArlyho1CJSxYNYIB5hYtfLXZvTw3OlYy11fvwJdvA4SJrZv691VCcDjY7Q0VB7v0fdd8vUd6PLXstIyLCyob1XcVpqE+uJR9pHiSV6vyJhE7zk07wY+cCA4Yfr6z29umuMXw7NZlQ4K3ggpVb26RCCgKlZJUHMvksUzVGDZW6VLk1LXJkHYjdPX6d2yrhXiq/ok6lzcRmHwvB1ekmrlwJtlqED2ydk9+Ozd2hunwQNFI7rd7lrYYndcggAJLoDY6mS4HZzKzKtOUkPEsuF1UZL0VfUWgICpxRnviVwkL6kYrPtnkYl1n8EpIPQC5HpWvc3d/yINnfqSBZBgRsDWra+rwYb7/z/hkz7pOrkpmQMHX4YRUqOn68+NnucEiT5QwYGICarqOR1AhB2+GuKEBU3q2o0WE/C0uYm3LI0D6tK3q5of1WoUx2lxgvzGqUzxFxWCfEf2urJ1vP6+uUIinSB1nUXBjxPUDJaLZUAeg38PRpnmkIbnr5Q25zsH5JQjvRzhoodTgbQ0Nw1jMCoR89ksDuf1FXGu/bDVubT2fEFCeLdwQ+QB6cviCbfKBcJ+aYMvAY7VrNTqZjtI4Tbb8lM/OyzDrtHSIAeUltgkaAw0hm3PCn9iVxqDBC41SOZvtJMye+nkGpsXxHb4jM5d17fgfsDRXk/17Dqw+xHvHUQxyVRgikAIFeMGFJGemWtj2iNsQXAxvY5Ly/CzJs/P408RaZlEmvHt7am0ld/htxB5T86m/ZoxpU+PW4MKSv5kKK7gcumACHkkcQ1e+nl3Ayr+gMM7MFqNO/GO5Oo/MT/rqY4qY+/cejws7XvMar+Owq60aiAAyFvZYJOM4cNC9emHFh7YIL4a/6LtJ3X6CA3VdvHOCjK4STswXKO1piB9BYOUQVmqgTp5kBIZhkSlxfCh3Bu0LsjZQSS9bQY9CNaqbUtSVtrU9UG7bXHsmOiXxT85ZfpzlPjGmpifYS3hk1vUl3XHaVrNnpP2RaZPv8/XbeColl1vJYYClUZBTCEMa73lSxuxEciP5YaE9cPl5QtBTkMaHtbca0BAUzLMFyKVeWIC2RkpNp/pumksemPfOokypXrfaA3HyT9D3YfS4ypLdrCH3+fkEz2x3HY46JYjMWj+hVmvjDraFUptIDB8y11hewKGzPmKPc7fMkqWSuuFGYqW8blswpZ4rv174/BxSrufnPtoEC5ZOAOjGa8qEt0Aoi+7Igf65vWgXt4d+y3/O5txuioZ38dQdMx88vG8Gd3nBipy7SeyoKaImsnnvrPOWoaJwXz16evcpT/WJic3FV0Cf7e/c2LMuiecCkgi9OigjXBbMVeQv8Oho99cJbyz4nIwLcPNvKJGizpnjRa/sTD9O61uDLhqndkPCBZ3T8s2nUWDgzLU7rVE5J7IQij/3QlpJq4SZ/x1E0X16TM5fO3T/0bhe3IirTxR8PaIAPw9DHX4kMPmPrRISe/i1a72oscu4ADAZ+NpKDp5yxLg/C3Qr9/f2pqo7XgmmDafZSKk9sCRoAbeKkVvNF8KL4neGDExRh73WLhAcXcGhG1pqz2P4eIrj4b2vJydxdd3H4hGI1T0FBYbO8snmo9iGq7LY3qRP27TN8wF0LK9+YVEayi6RHStN286Sh0UVq0MuMZpKrJJTjFrV9kP4CKk1VvVk5uvtXNoznYY9w6l30vNy1u3GwdNzVap7qpq9iegDLM4/UnrlODq+g31SPAlreJKPgIfvQBI/PfUJp3MrGMt7e1KzvRnQ1L7okjv9ku0pinUdErrNUHIsSXJbdtw+WvR2Ug6eEq1qA0h7q3hIhiTBSEf8lbKq4OFd/Hf72T2zK1mqp6CFacG1Xu7Q5U7yd18wOo9h3WKGS+lbQTvx62YQCbmglv5GHjJPJ2PUktHSln9MihaiFL5i57V+VHNxJo5J1dg5UesCX8CgAVTB+/xhdzEqAdGod0hZgNQvj3gZwVIbGyon9/jh6NwZCqbWn47vw7Zr1d+R336pfw7rYY1SHMkr7hM61DU3oWBKV7++f7bYB3RbnER9aChWa+9/RiLtL4SUMjdQGhkxmC1KmkkmCiwN0E/B102GpOd6PgwkscO1up+mVKpayd5m3ie+mi2K1eGozBaB4BLBUWCst7/LsZSPsyOj+mPvQUu5bAn6wwbnwHH8UPF0VY+ynm+KqJFvjVGukrnlNf02AnBfTQrfoFOzQnqbeB6D17Us1q8jJEPaSWJ7W6CbqTJF5GsTWH51GpGqU52VPUfxilQcpU6/1iBSWF46V3WT1zPEU1+Ubx8wrTa2rOV0hszKrUx3+t/NW7GfraE6WpzVoo4Pm5tRqkk5f1I+lp32XdZOtr3MYsQUOK7Dt8LmSMY5NlE1aW7c9Sr0iID0FSmIJBWsUNFvUDMDyFGAb6qSa+CEtfg2V8hbEsRhNBYXXIE2oFfB7ZPigu+ovkR6Pa60u3Fj+wPoUQKVMrT28tW6AEeSbTRXaQndYB1thonrZK78OAeXnC/RQcvmG1VQZcicRCnLyAuP9AFJA/h8z0mh2Rn9QGCm/XIX5d/dxbNXewWhp0eiEGiFAJwRQWrubdS8LP842G6NIK2cs/VJT7G3XhEoph/v4x7gueF22xNXywFlDghsuB7fds7kghG14VMAKX61pei619qyVEI2JH7w252jBYkL2Jc4OM25DZ+Eo7l1p1KZYYVYIvpaiEc/5E0Rr7PLNifEXz9Ji5oxZFXoIEbvYuL7J3uK1Ag5NAa7YYC9S9qh+kXu7JPeXJaSxNCZlMr1xmOo91YtZKu8hdZ6ICDCRJXvdXsf2loByHBfGU8ury2Ds2Skb3mA6HhdhujZaGObpGybi2dULW8+ViBvQSzpNA6W9pyCz7iiut9SCLuoRwshD/VsuKVM7WRevwa5JXKmAXe8e8KdI5G6xXgCwWgf81Mr/DxObfKz8M982uptVsM67ZKyKBZMKydJoZ7maN/GX1EW2bt94JMjjf3vMPn79yFaZIZJE5+E67Jc075Ez/cd0YbWNtU+rv324EXnxk3JCJ3KPL/sY56yUGmsx0Cnl3kUJ3WsKg4xHS/yuk94S6SBRqdwhmdW1uCe3/1lGiMK7y4ulEtbqSm+7N+id3183HJ1Gv+VyvoSpQ4Ipq3FIxmg285b/g1Tx3aB41Qg+2V4H17VAq5MtnVq8JpGEIJLKQFcwudzsv7zlgcc7t24boGd5yhTorYNze3DIpsvQBuqpRhGi1bcGfBk5wvKhZ+H4X1cyXcL9/mca4GT13j7nRVkcnqcBb5nmoGijos+3fr5adLsigOgDta0GISoXFHspVz1kZ6biqUxnATwKEMYOT5GZ3xLDa6pA1GLLVQCvfOIsjGlX/H+zVEprM2nc2aJlRYUF4qFekMCIjtJbUr2jItlon/QGe38mf9aQHnR5ffcFp9pRGoQFotDkw8BKqhkCpccnwRH6L1YhQqxsYV8P5wt4U9hMuvhLl1FFNcsMvbss2dbNpFMnstNtfDvTdgYtwhuAm8K+7Y5dvDDWOYDjM6r62qq8AJXzcJ1EP9H4gr/kLc41X9sMOZJhPPTLdKp+SIiw5imsqzVbIP1nyBXk26WyCtj4KFMJH1ha+kIyz295e8Ji8IXuO/Jbe6qVphyeh4ldAd8nBife2j1OD5uTOtp8RZvAP8j5IbZZHvDFQzPAsDWdcraSB+yiekIMQ6+Fvt6W6wZnMLIWwiTC4qO46vUiC/A/1LrB1ZICHChmbYoxu1bUM2eoaeLvskCbXrDqgck/8U7sM7OQbvVfiQnKaQpbi66/ciHXo39ZVX3hQJc9YGMLGiIZCssLG1bkbF+3PLbOrLl7ACh7sdSgeB+YxJqBtd+8C37kfkFfHOHtcH3RCd+2WBn5nfzYYu62n6padP6B9PXqcpkSDeuw8p6SvrGv20i3xr7rlY4UM4RpvXp98uq3TqJoRELpPMD5DcUjnobdXEADSx3Wqo2usQB9TGa6/eW1Vvgv3RfGRgIryS6EuP+YpL8SrOJWCv2GKqV9fDsoy6yrC5VoscGEkvxCIUP0oWqdOyRu7d3ZijB4EBLEbEiCthi9DigKGNJ5oc93eYfxjvUrEMrJwzDeM8Vo4Zq/sc5gGlu7u+rH3jr/BteQmnn+h9+23UFg3JPFQksaYLcpF8ww6/SoxLzrbWtUkeGdPvsubdDNWCIeZ8EWPzo1cEWOv+gu0laNPpW51gLdWwvbwfgQebpmJV2FHXhuEtLLQrSOcz48Qlirh7LVmf//D+5vw7ZTYLmtNdS9+D/n7+CUZpH9liRkCiZXVgjTMqio1CopQvJHQIgKc/nbRQp1naOmZEo/cN5Vjj/A2WiGxz93w5hhfSXkjClYz44te39GmwdAMtSeIga3WUUlx3h62dAS/AiFc8alm1FhS0iY9WH6b8UGrVshTZbvPxOZlJrMZ6iHPODgahI3mj0EPFnP7ppewc70010+b9IneJECjyJCltn/NQafmX/zISVgl9TVjFitwiNMYMtTU8kaEZrf+j9s250p4wntVq9wEKoAW3K6IJp3QZvWPd268fsCEiFFyUK+7uT6G5rZT88p141vq8ydQnBENA0Kqrf00HIuF0q9RFdWaOjaK2EFEtfiHeLKprftINMt8cfLGxgB4vrsUGNxFv5M5vDdjPqowRxMRS+x27tfkfPsb5Gbr9Fodtjy5u2ckc8bAVRpmm83RGxbFoBao5Y7URH4FzS3Bfz1mbBCDojh4/o1KiUgHDBFa3hOVfDWjA0S8X9MgjbUM2o9iUrTaoQeHUFD6FOZnMcCprt9I+qZlDGQ0jslCuKUv+xwpQ66Bhv6VyWbMU9OcfaSf5rCyTvgiUwh7g7kzGErHgqDVae3/faOip7kYH2JyAbZ0WbPjIL+BlfEGBh4lIyqKDocly6CoSdp9GE/xYV0LGUGvW4LEzD+592ar8LXbUaB2X2ScjmOlYonNoXBt/KanQu7BzjH+WpvNLYWoXdJoDYdY9ZbcYRNlyqEBwcB84uvZGSlmZCXZg+wPUuCLrQKI0JksRJsJ0YLnzcjkAFP/xFmWQPJ5qR75j4FfYw2rRh/D0A/MxStstX2aMPdbKQzEhTBxmmYMXqOOW5oFk1cy7q4fnQFjNA8Okpx3R/IaZM3gooWG5bB/rWXFjCPLrhg1sEXo21flmQRddiaQSAgZv90fU1D6b/WOblsVaS6TYEvab+VxBJAXotZ/Jax6TfoFqSubCIzeETRzozKLWoNvDIh0y9quDvPtpAjicqvqXS8yXow4PI3JAomkD1d/7gyB7E1cq0Gljqzd1av867M1MR9E5drqaASh/rJieE2SB1Y8ftUSWkfGfyhzn7kRQI8e3ND3myK+G2CQVW9Uy2/dQ3iEAp0KpmDzFvKFLDFyYdPsOk0KdwFEMmtFzXaIbQbPxtk70pC6A0lB0spwbp3Nbw9nAMFNIN5atTq/4DKxYjoPi3lzKk81wDn6tNC6oDF6A4Bb+SwAfBn7IWo4FNBRGSNmiypg4Rf2zsJvINrQfAa2QRvhWaYtykH56iwGqAHzCdaF8WNP6b3a5rq3BJPmaMWgUzbfRQx87fgLx802DyblexaoZcrJfr2NsysOoLn0FNaKge+kxkCWqPvE8qXX4//a1Xz4w6IenriELu89AMYFks1XdHdyg74ZhcWlt4X8xL7+z+GUInUc0czVKQqWaB9mdcSopQvYsnNEhK1fUSVFSOkPdcWy354RUkQ7uGGaLTs2yr9fX21MCr9JtHK8PVhgxgsCsZqurWiMke3IgBdNxC7MrOQdnXFrPI5ZGKI8DcxKRlYR0QCeg6F2q8J4F53CTkFYhqg+hhF1Mqj9Eg8OS+U7cJjvX6G2Y2Dym7AQbBZ/CwQl0lYSIXiM3klg4vkeygf10Fnjrrjkwv3fvbNJg88ZgKzmuIpcFuLkYyMGiukmjN9vEsJDubgUFv7EJ1tPBrqByp4JbZuBGvTVxoTJ9I88KxZ7KggwzccABvzm+ZB0s297Rjzq3BBP4JThJDzOw6Ke2bTQaTmD3W9v5rwZ2MIgDAyn4wEyf9au14mjeUecekucBBe5DLgCVGDqe+Fsuu5q2kwWC03vxxPjDxuTncbX1sWLrFesanir3kZF6ey5/QOrTXF5HZ7NXaVjk6w6w+6H8KAwufsPSBMY3WwztuGsm+fdVPzuxGNG5EQsGKSO/TBdA+2X/kr8GH9H5ZXYduyD+ftYwTqUD+Z8JdfiS1mbH1jOgOnfVUGi13Q+SI6IH4COnISAlZwNoCf3sMqjTMp8imMEcwZM/juDf0GkVBO0RMhbO3u6+J8QgYdx06aof2G+H85ZAuwwO0ZmSUip9uUDdyAEamhHOQrQY49K0ErFmiSMdZDPbwS+IzwoJH2Zrf9lJLtKqXOox6875H8QrUZ7weqzxCB3b+b5+FBkeorq9lu6bk4cPtK9Y6dztmv5ZsFFYu60B0g71bvwWCBvkOdyaP5wGAcE7Z34iklPA86R8QIUZGEnCf+n9i5eDviU2WSfyjSud2qVdltUM+2Om/R7GZpBZGIRqavgv9du5OZLJd5s2ayWETV/7TEfX+5K9KV0PVNesgmqf1cCtepf+LkWfsx5GdzA4XErCp0qnmpkXJAFZZWwMUMdkBqIjBXyNsdVjkoNEcRgphvFD5j8JhrP+pPvq6z+x/d9GDxxs25XkLR7bFStoZEjrjsUKJg/niH8XeRXIqSOzmQnNyBKwFOfErj9B0xHxoa/Y6JjnPD9H97Oo7a9cRDqdZsD/nC+TK6gyXYe1D7BemUdb47YFIcXyuw7uic2SGI0d+noVtzbBxKp3zEWT+zric7K5VLTafNM1V2mdlTqWtfqjRc5RULxZ6OJ3Da5Ch2zsrtgrMdJk5qmX+5O9dZGgOy8xaN6ZI3FLJhxSOHIukfq9LXYvfU7GHX3xX0ee9BEkG56YY3UttustVmEX4Mt2p+kNHorNrSFm/ZKEogsBKU5NYHk1oYYven5h/9LQRRstfru+OJEQEv7EnB0YLEPgGdgi/XNdqgk6MNMc28k1ZlDwGabnrybxoUq5t6ugabdq91xNlxy2X/MXygvne5Ufx//qe/BN+yjcSBgqeliGvWV6TZS9p+T4B/6oHr0CKPUS8YgtBB9CdhU0Q4iSxdpuPbXkoBcV62ARuuz6WkCcEZ1FMwJ4P/IQb/2nTcStnzeALMci0f108j3lsbEgXyYpzsGvfDPFN1aCz3S5ruBJKuztPpCU7Wld3xKWZ5qFtSuXQWJ5VrCFiDj2j78m16LjCtyzqBUDNI1WAPExbardSffp/INrjUEQMTNoTKuMgTLRj5xhb9DnNG6KAUxWS8LalaMymSqNguZY1AG7fteL+WU6lmxPVQcDrkEapCFq9Doj4U/9O/tJtclVVb1OtUr81c7vEM5ccqS2/U74s1WK9sXXNZiSYUiTBbmh6sIwDlPnL1eRQadQwSYQDMm5wctTTF21udBV0zLiYTCQ4IpLa4fUymF/OO1dk5DWq3Uo+786KaOtYEC9psiLybxMVQ5PLM420Rce72ysY6wOcIkBcSNTOO07MHSMp2yJd0tNKW5GrdDbCo8G9gTd3krEqZrNR5+dYOjFiaDQCj4Datb3z0NNnTsDaINY6hPkAcbXyOFDi8qD4g+VXcx1iebH/rjcUHpFIZnrcS7K8AFUCdtKnUEZrl7vlz9SxfMXHKyoRBDX1VwvCqCF4PRCqpSio6fyBHMLTHADAWE8IP2xDEApTj1t5Nh1muptXeiLOw6Ei9J33NrBWLz9Wxfa81yvHrwwLzfv2UvjPc1sZ80RW794je0TVq2Tu/NppUVI3h1fsx3y8Q/fs5/u8AHGSWdIhhzIITMammAmxdfvmQj/11RKN9nw3cJqX7pDgU8N0ZlNbpwsEYor9rl9JGTnO2Bg1Q6Xvi/RMn3/LmWtKiVNV6RIXgqvtjnbUKbE2lpoLVSyLfOJtoqzmHmK61q6xfjA2ZbdrxHat7T/SXGA5KdpSadXMpdQ4r99txxwI+PEgpBfl/RWMVe7q/QhU3PE3R6vXL3ZUDnRxFJuXwj96Y3lxY7jcTMGODJVKLH7hPz+BU4nAb4+8yg2QeT5md6tYoBXz6AjabzVan1dzfLBWxExbTYgoluzpGZk252apOeGHvKgc6O45EZ8NmGYkhFMcvuxrI1x5nU/BXbVXw9mqvxSPmUGzgDIE/S4K8MVBNsjpC+eq6Bw5WDgYHOMgmLPDyLKFN5Rbo36kzLV1gJJ0GJqLNBvRWwNEpgYSVPtxy4iki+m+8RVM+JPFejVCixCO6ZuHU/As0MHFPK/ZefsBxwRyKkTlZAYSHch0zweuugAmRHsR4M14r5sp7essweSo5a4Q+xCV/WeEj1VOG2gw5gHgdxG9kw46y/W1jF4PDM3noJYCspYlk9EflkMEZv2vqd845EU9ijidjF3YwcFrf+e/Zhl85g3RFxVtxQkQYi1qZA1twa4Tj2n7VN4hvDqhgQtKGL2wbhtfd9IGHtI/7uIcNB9md3NX0PvRCDzX/CuSPU2IVNfMspnZj9XSD9CXZG9IqeMuzYPnAnxxGiJHfRbb5oObkRIZnFc8SK3rsf3Bj5EdMhfpvGNWWM7aBct750sU/7Qf05onmXEyVsngm2xTDRmzTLiVvj5nFfTS1XdEK/SrG8lRJ62d5VOJ1DQJRlPZdnE/dNWQNAa7PJ4lYbX1nstcAyaM7ly7u6xREQgCHyd8aOKck9t+ieUK9HFt9q1fhUDHjeTDtG/1WeHlwMX8nsADguH4imRxJv3InIucsgLnn7d+kv7/Vu0/QjUWNQQAW2M8VNm3fClzdZQiRuaURVTTTkxVaF7xFlIxSLHyKnRv8uAExqQdVrRvBu23psLvw/cCroSqm9rCvFEwMD4zlLkrNmfofPgSihtcxXc0NHpq6B0puBGmagTmXB2ueBh78Nhc/zoe5DP8A20zSsrqkCz0GrYiy/CPqExdKgREKjSu58Pc2m7nB58cuboS5ep6cO/y30yfbRxoFcOLEpFKX1v0t6BW43o0WDtfHUEI7+NJSkGX6Rx3yYaLn24hRyfOTOHmPFcy1wOwHpvIl1+VHBrsNGmjMZmpyf2eO2j5yRa67ebunqFfXsXYcpYuNpyMR7FXlK6wGVGkj+Z/DZotQTE6FUgPYIVmXJe8bRzAjmTg4jDbNyZv2hEtR5iQBEXrhQvOoGWRQtQbYahC8T+An+5r0a4AlImhPmmu1SZPjyPbqeuE7KTkVtj6y+xZ/dDh4f6Ywed17uIYRHFIdvQ/HkFZXIOnRXX5xS3fkYfTdI2q3x5sepwHl0j+dDCSEa57e16xbDR9Y7CZb4cV5+EeLyG06SinA6HfSuj82gpBWkl5YJ6XRctmbLWgVKv1HyTI6galbvRONex3zu12DqR5YWOVKtLbz7MuNmi3A08nFfpG1yFKCujyft2pvSZr2OER9i9xt3Mwwuac4mYc8THJDdVp1XyaEDyRbAh/oqjJim8JJYkVH+2dTQPge6saGHHeFQuoyoXTovtx4Fetjd97eOeff3ZzraomZ8nf2M9gHDr4Dzzm7l+3SGqRx7n97DxXuGPotc+OFCtospbN8AQoZoYDVMc6FNWhuSkdCkIIjsE/6/bqcSPTiZilwtLyT26B85+COO/hnJs+wM+Vkks8k8vbnEd9/pcQGaCug/+t473dqVfQNPnTVuk/EjsCGFBpHIu1YPSPdjz6GHh9JbjxQzvC7MTo9Is5OgSUDHO9+fzBojtwo+Ic9QGsXOc/f0sBKkeXDC9T0fXXRopN/XziVYr+CPfZWeKk/wWswZ1OCXP6gL1UEBPADnL2RY9cR4JL7Rez8f1HpL5YSgvFB8d0zPpuHBZySkRUB/heISpwwofrVF6dUIH7qGuX9zzNvMP4ke04G2DwvGXpmFjUIjNcEGIAjBgPic+ZiHt1/dpOJ1wfxdOc+dDtGzy4uX9O0PgSLUQY1q1m/CAuuYoNxgxtzG7XOXNPdiI22MoAB8+B9Rt7gsyykVStZojekGsVduRYWmo5f5YJ9lo21bDUz2el8bZ+Udkmugd0Qguq1KOT2UaSJMegKjNKR1YhwJGdaJPC8hy6iyoXrw9aSAgNSpXcSEnRvBBmYPozVhKBiGkS+XFAwLl+Ngn6Bxp4VvdGrL53Ypqgu+rooAKNXQErPwPU0SqDW8iURB1koUZi+0b6liZpI6Sm0zPHpQrn1qZsDxYfNme3Z+SfYjcP0Lkpvjmz7/hGBV5cIAO+x4ZlAxyDhLikGhzaTJlaXSH8LDbi5cqcwu+6+fOaEF8lacziizSgdpugRaibVq6MnDemsovpK632slj8bb89HtPLv5IIbaCXKUO8jz3eLRcHfT9VZ5kz5du2g4v0VAfPh2nbxx46ppZAXWtC5rMuke6gFkl3RTuHf3R8FYV3vdvZjiz7MGJBeVWsPEvEG6tG5U8rBH9CRWywYl3OzRmdymFe/92S/kW2n5W9wCFXR3JbBB2ph8UDaHG7Vw3oX1ZkVlB0aS6PeRRSzcDkJP1k8Pe6M9LnfsIGdAahjFJLg/vq3K+J4ameJ4WdyExOXSRyILohqOTTjCMAzoosozUGschTp19HfO/w61g5zn9Zd1USVq0cLLqB/wzStatwTZn4l9q0IOzUNcdr6F1vrVjojfx2Ah/nd/sH0F+tPXP2+FFc5ZfhIh7bj7fC8wSZDtSiSh++PFPve3GgK9utxCHcUibZLPMpQjGwpY37+8/4RbbFQyt063B9MMmDzPKPvJrmjK4DXsmdmMw0NgHyF1oIFK9B55Ewk4TGCGW8adIblmguebPDU9ITWxt7BqJvjYbVDvEd5yzsS/ujoeKNhhVKNAIX3rJNkrRPosxIY+zuozVE2hhDMulNhPuH80UWb6WshE0lmfnm5U0fXPfIa06ox5cyILBDg9Y/3Aq10QB4GzTikhQ8D8EQofFPcdQJzcDw4mhTWGws6CfJhBvYJ+9hAYP1N1DuCNlfUtZ4q7GE9W/A3MYrM2wIvIpNcm6afUYNiCXr8K6Lm1GJQWibJ1yng1uOHeZCtYlkXG28mWgsrU/9m5vdJ1EOBHHCB03WVi818SDfS1vD+ZPDYMbdMS6XioMektjAgdjHUsXxVqiBiDqcLO37qkPi421/lPheNlGkcXvEKfTsXyP2vtX35/adQCW4hvJuOWSebgFkJ33v6/rNjWGRaRiNnz7AG0Adyj6nAFXbovVio6k3If7YCm2pcK9+GpViIFgHLJmTPSF2fS0M4y4FKSxKjxFUY2pDCJACAm6csszGPxCzH0tB1jgfunyglt2SXeffyjTkGbaNs1raQYrrLzii71K/iiu6KenzKPXQ0EPYjWUaxlPICX2Zk0N8V232DMcxk6kDO+zyiQmTalE34MfjmlTiO5TDKrzpLmh5Mn7SntXWRMb5IRROvyk5mEP1v0hZMXNIjKnAo21XL+cOjwwN/zEIpmKKtLsD9CjM73cymBa8rf7PpqzMW/4OHKV0xtOC4fN/Tr3/uMmA/iHzdUVB9kmcOnXRBU4CEHzmGX8kvudLA5woJ5qbGIbmgsuGCPMmUsBNfww/O6rqpjQ7aoply9UNr0QDwjsYFWkqnNMvG9e/UXqbqfjyOGbQMzypvpEYWgdZxJK++zgno1EfJw2ySSiFIClE7qUSxkdeQPbpb+XjOc8KB220dMc+p4UTE61E4Z6v6s6FJjsxVUKmm1Wouc2YSWNfM/MGk8vhFc292jmLR2b/sJXdlHnXt05ooYd/uB+plM8n5QJy6AGLa7ZVojCVTSHP44B0W7JVJorvD1mgl8nFTvooo0P8Yz0NIRBHWBzwIaom6AWJ/eYWlzux1EuLSWBj+29lFvLEU3fxkpSTNAt8hkURNOIakV2xs2e1NTkCwk9BTFf/pdXI8Ne5COXgVhgUtKBCzirb9mprzSCOi2b3iPpyk9/ZD5mD+z8y5iXc4tPrGvePKFdyFWobHjZCXFEV4j908mCv9pSionqiFJC9Ym0PIv2JMq0jiJu6wDXOTf1IC2llnA3zN6/w6z2PwBfNDjO2zCaDCE2tc+Oq77QFFKKpTZlEjUZQY63egwG4y71okG8kLhmbJuVmpQmNiAKFILSe2AGu2nuMr+dsRgaSfRXxKDgQDHqK/i2kuWVay4Uon1RT0O02gRhnUqKlciLHePIPpnk4fUW+Tqz7/srCg9xnP4/YFOZ+8+Fi+waY+npWVw/aGpRhLLJiit2opGdsl94Gc8ePMSlIEmnNZkBNVcNahwnwq7YCTd6R2qwy3uFwkXITpDDEwKcIXoj5mdsc83Y8r1rPaddnod7W4C9O4iWQhl/qs+06z/0thEf/pwHMto9yuipNcYZM9V2fznDMSgRNL5b321WPnMsN8YF+/MGYy32I/aXMD9z/1sOSNUeMk6Bm+dFomXdPE7sb7rPsKw6cRSJssXZbVD4CPDskjmzllK0mo9Wlw8oc9OgWARqvfki5Z6BP9+EInXTIi3Wav3WlR+qa3LC2X27rfHzswcPCis7L697MsoJePb5cMZe6yOR1vbaWjr5vJ348JcJ56ZC3uqidMGx2KpRMVcHQHXedW8P0YDki4ztdHhssrpgTgYNyq6iCYWPEO9HQQBzsz8LTktWTTsXztY5qf5VbYyqNa4400BHtrNNUYVUeFq1wIwQtihNmmqrYjtc+BFUSic0tRFRKXAaroX+aULFj8pLdY0E3GXglP0LyfxxfzzAO4Qhztk8CYyjFkp85/kXlCeKPOKAxHd1YAwIq8HZ720vbrHogT+ABNNSeZEMTwx7yM9w1qnsue61SPwSG/9yGwm9ddU63ggNzbYf0/Uy9r0S1PkilajyTxGEr5qdCjAWDtGoYWBzCws7as2XmezKSMPkkCIz7mNYV9NOBsf0Gbq4N3CQ+v59YzFS8650FFVsXI82mQaxNcROo5HMiLYbiZfNYfWURXqCweG5kFZV4zVdQy9Eo2VNDF4fNwgnF8EMPL0Q1+ROl0BOyAT6ODMmz9eEsSt3HOesFRCyi4SCwgQTCVrLv8XEVAGliznSUyip6kXyX9ap27wMAtrSKQdgGqkDJD185XW+aj3Yi8A1XskoEJ2D0hFb3pfe0aerhMEOUk66lPZHLTrTjL26UgvZ29aJaQSTbG9Xt5mmmuGLAD1Ct+57T33M/8V088/cxAQpiNO41yDCryXubV0LO25coChgVbvpXcwEXtEoMyVbq1a9YUo0VbjcJYtt2UDkFTC4poQplzHfyUjd9IcoGeE/BxiFTst93+R/2FTbVbO7JfFjjcffaqLk6+HgswQGNBzc+ErwIbnCpmxZHkrBmJdh63sJov1/5XijxfYOTDT8TBhKtOS8AtQBeA7+eZXNIU4pMb4LXlAmzRuA7QLyJraK7aI8I8PKWu/GgHFzK4jASvoHu2aNbaI8ZtAx0POlXTniQFsOvXB4eexV69jGSs8SEAQiuOvCH7QZB3MLukB9JDzcXWeYHYeG+/moU5OivQ/29fxFKwUsBVzYCYcOfeUPEnw1cRj/yayGCfOVQprU41yCy8ZyV2Iq3jIUQ/N7cTyZYiFya5M4/654gR7Ec8GkW8Q91sFTf5fbqtnD2h1HwtEMVbONxDezvC2tgHPra+DJKD7FsO/a0d7WcZB8ePUPTZqo88MrvQZL5sO8PkFOdPjuTVCy3m0l4R47zmTzatNKhhBN/7r8dx4GV5N+sRdLpiR2bsrs08dRL5V7bGnl0eaIIfMnaUQI9WEKEupB6K2SqllF2QuGTQoEkbZbghAB/p/lzDmc/vcb2KyuUQsluT4hDT893a/uTA079Vf+YY1fadBEGTpNrw1+o5itepXgitM8PNXepcdJSBelAXTSeWQbJYg53NQ7RrTVUFqYknaLskWrxm1ki20QpVsFuqk1hPXMUEdLPYGMvNf91AQ34CYMMMk54u5wBqHY2uNtMXm9E38Y//wCl+Rkf+goMEaAotEhm1G76pzLg5frWVQMr+gnwj4nw+QI4PGDXKdIzcUVbdziwNLSEY/+qMz0PFFtKXRvpuXB2CUTLPT+/87fsB5aa2ZpIvXiOhGTD6JKZV8LbBmvrGwtWuccLhOEa62mNAPWwZT2I8aCC+UCqfronCi7L2XfvkPho6t6ZWJkTHn2MsLLk2X0DXRI6at7o47EPaDohWp5OEg9R+UGfKADMGpswgMBkrwWtI6vrzrXm1e0IoV+eChzWW7BrAY/NOULb8vgqbEyqtLsZuqi4WKKkn4kWaEEOiOLqE9hMDXqVYIivV+ZcZnsG9gS2kvGw+xO1c9SjlPwkqEc2Jt/WElrlIau60S221b4ymZJMcM2OGwXwB0067nOlKABwO1L30piWzSz0yoIlTuUAOc5yHb8TPxhSMV3qe7KZq0j/MlL6aF3iI/zJlcDMNO7DKT8zLg0NGTsPFTokEinkcbSRKbNT9ezP73XC6aEDGpPa2xruAW2xddERwThYgiOQMHQou84REn8Z7MnoRqUxce25f4iX8xrb8/wkN2p5mBOZ3BAzqYvocVRWZJGpBs9nt0jT96Yu5dTTNgfkPmeXf+w3cBYjd2UGCmlnGgAGqvnzfKD9mCabfd+TwsTCksCnZmEzROFFrRoE0arRy/KAqI4YiIhgWNcpvCzGxwQc78aKKpHa2GqJvktQumddGOz4/QxxU0Vu5rnCMZU4GrtrYscAEUIdi3mZWK9tSEBAuaAgE08gbHTLRjXtZKPRPcHGU5fYPB8dB62joaPJ3mhu9WcsOoBzgw+sNGvU9/YniupfUHwe1vGgq2iPnEJ1o/l3CIeE0mwX2LWXIFFdeMpEYEK6GRohRqGSihtCyH4tzxFWduEu2VjvSu/C/VrcszmPXqG+/bSBvqUi2iI9KuY+3Ju2LG16Ju8jwR7yGd1GdAMgMxRJeG79zn59G9G8zoyH8pRXgdLbpmzQVFKdw4fZNfz6MJlszzLjXfJqyRUuDgLZNjHkJuVYLuxpmq23d8HmlD/bliFa/Ia5B9UFeNscNnKx8uolkBWYHZg7pX7QPQiUZw/qCy+xO2YIfRrM6tlimjkYdrhCJ0mz1wtKH9+N6tvKZ2wtR8QA33YGZ/WPuDuyfwgNjYMQ+b8hhBIqKgsMmnzAVe1TtJ4CjrF4y6LiKsBU/jWxr+aWe61A72Nhql3ATyq2Fe9sX0bdkNze8BWhJ0XG48bdwlEJyTwbgd+AyD0wzGsJ1SuI9Tq+8pOC3AzeER93RXHIXWV68UoOvkE41OO60GlHKHKsb18flo2XkUBxQjtocsHrmDyPWV5d/NX4j7vFvUdAs/hyE6BmLHfxuIEKjIF4UBp/Gh5DSxaSYB71rB0Sa7mEXU4TusJOZvRwO4+EzGkNNAMZxYOk4JFtBuicDwnBdh293MKOtpr50PyvKXqwLqvof2H8V/snfAQhkvnhNbJYvd8S92nS9PGc90G5+acEGusbswZ30K3S6+XH9gC4ssh/iuWmN25hm2pkIEKbI5trP5kv8o8dUtbkmvboeVs4bLwIqkMCJdbXipHp6ULf8NhusCdrEuRm0p27vZMNXancYRjJjtO8PznvmsIwZmEo8rXxyvp/X6nUHsNJwPKCF4rcDg7HbSf2Id3+8nwG5SoUbW44ZkbSuBwITfQVs+jpMcnIThCw1AIf/REni8Vq5KA70L9X5g/jIuTGvLU1EVNIEQjjg6xi4HClpa3SlEQKHs4ok+tT/dD7c1wITsfzKz5VlWTCUiJ/OOdOcc3Da0i5Tzne8bGZZzxKv8/e2v6D6w4E2Gh5fwqjOGsylp6rL6w4+2DOZXQOuHMr8f1teokpdCReFrlfUY/7H8Bmm4p6BfXAUfVWHls4IQTQxKfk9D/juhQyZ6+mHvYPnB+iw2u7VNJalamvmGUl9XUjpxIql8HpmYEnyGOEa6zdiIa0d71JxWI3s2+MdpaqIUTTyPgF1QvtQ0E+56tPdaOS4yUY61xeARrrN6mU+KMgsikS0D5yl/OpR4mGwiWsif38s9vnn4ndFZ8u9ifWRiHEmPRlEIi2cSyMOk3bbeoWNWOHjTT+vns2T2wRJW0zKN8CU7ck81dywbvBRT0UdrEC4rfB/TDVCdXFidD4KbRx3U+KCpq5I4x8N7xpOGNbC8eZBO6o9Pn23KD5bgFs4W9SfWGCzUj5NHOvfYnW9jhTcRXZ/1adBhWD5QdSJgOSML4oP4l2Y29Q6l4HRIOBNXYTrNzzF8BizAv73FIcFs79J/0ZmT5z9AUufZnUXar/YranD9XoUfWDYKhkaVtRj+XTj0WlAwBjumS8px0/c8vCoZ7NPr0TR9ZxyMAodeOkJkij5RbOUB/fi0lisY4C6TLssMiTBygOar/+81fpZj1NpSQMGZnRt4grZ/riaHEjwp3tIoRiMOvQ6f4gpXAEOdkCXNvJvNMsXDV77MTnrUzPMevcuvCsSIUrn3xm5ipbjnpdILQc74RPGtqNch0ZMbBRrY+18Ur0H6Jd4d/vbk+aRBA6GZcfM5LJYOOc5UG55mYGAgNrtf4ecMDeExAh7s+xAZiqTY0oJjf5+cmGKWJFjw87xf5YIiY1h2L4C8wKJSfhH6yBSwQNGaytz0QSzyNV/yXJjUFsx6Bcrf1oj4N9wTZYdg+9RMDL9B8D7K2a2YmIK6qIAEL8xmTgcQ6wS1V8XWIaN+T9z6fffq0ohK60CLCL9RODk2Qq4CUFflgAhsbX4Fc2sCtNrWIZiaQ5xPCTCOVIyyTDjlkQBqdEyr53CAJbc5iVcdCDxs5Yf0kt2NzKvkZ4keDAWnO0vnJx2/S8TUUuy6QLocR1tMmXFb6twZqi7o/Of3mdxk9cHcwAoZECNrKm7ARqVfcfWTemrX7MZqxf6naZJMnPCHz7YvqkHOPfougppCD9z1LinmuXXifx/vIBlERsB0gTWCv6Up+MNCNLFn/PpI6lPDE6eP1CjDMcnGmIheiiJ0b6Bh0fYI5ODYoWimxTQutI/u82S4zoB1xW8EPw88mwk7NqGvtYhDPRdDFOhDPLb40rV+khFnXHa6pgjRkloYAAzZTIHRiZKiBh/R+00Ownw+7fVUQ7KtGiS49L/yKc0tDnujYrw8hM10HBrsGaRz6iiFRj9ti0VHsDFgzwvKHn2Sz20YjM3tzB4xDsP5vYsAlaoF0NPa86MZ0Y4zMaa7mSESol/Syw2ePCwerEl9DJlr9xoawbreJNaP8H3LqmFDT6ipQx+Uz2JLgdKqORz0843iZN870P5VRgfZVH9FnMpxy4SvVr1VpsK1QHnaCzFaAoMUv6ZxRwfBNtmjAXn034rNmOMRXUw7MHiFZzZn543OXkDoz0/y1818AuzowZ1Wax050gXXHrUOav1N4Fl8OPxvxi+9TOyEfh9zcCafchLcUI81MGU080SfRm3E0kR5xkuQ5wpHYwPMNDVu21UAiXYdKpD8Ulc3rLNlpedenTLo5G3IMlU87ahSLniUVzlpM78twtHJxN9BAXdKPlto25c0U122fouq1hfQWUH8fxlK2RULpjzNWzSFjxgk0Q7SwuQmydF15tPxYMan/N6ezPq8nbhgtH6rLmY7uvLIeg0mj15mDbXWsZzOdc0Kg7vLX+IhxsFxjlbefGvGiBA2KId4NaQxs1Q8gxPGSKBPkwcxM204j4miEuRtoV2tVObkQE78KcUd1UTRLECEI9czl63F4yTbV7uiZG9L0m+/Vaqpn6KwcVvbmS8Szv87C3c/OAGv6mDkar6ZXzBvSjgI0LLo2Rl3jwsr5Y66vGIduBylopm5ujFHfefY2EvzBne61BZspMVUQ491Kc2I1Otz2snWQSUMCdmsHVVgfwsmpqieCTGN19WEPPOfMjDnvFWG73BkE96p/BPTGIbcWhl4vVjG9ew14RU0K7tijXuGUdhSxlHRoa4V7OW1KMyyrymp8a3gnNHF69rkQEhK3dekHKd/n1DFcdbtWWt4r0NAPmc5XyLb9ubVpIAoPFgFyKexeA1J76Ecig3LDzQNy+JGgy0fYLmmpfyC4s6UrVe7hPH6LCLhYdD6zP3Vzgj2dnw5fHTXAXSFiEabLhNVqEEjQ0PAlh3cyUPOJmLGDBFfKDGp6b9YjBtOF4qehzEy90urdJm7TkipiHSNsEUhwaCwk7jCiYCzUrhBwknU2/Oz0dwzbz/M4lKeYOaDIGQYNvAk+HkzKHXBlxne4yIx+8GnkLwesb6uBXmo1hpxOmVlY1F57LLRBKLwNi0A//T0tUcMZUVvwlkkWCGBKqDsSpG6ftbTIul6uaArTzOhBou5Jk9qBwhee6e/HxqlLGkGuPMF+2/0OI28zvM+5okAzgGbzrpY9c0WTLoNkv1D9T7wp8JuRVMY+PM5NkbsLufzBN1e8YZfXooNcdmrYUhJiIkKZcD2GISj9tNoIDeb2WVSnQMViD9C/mhgevpgOTIki0xw85uKkYA7tH/Ie3wNV7Tg6A6G93+xjgdClXX4VUOjBuvhY8tQyaomKjAgh9oYG8j8XT+xMsvjPD8dlMwrPN8R0zUE4AXK/8b0cg6XFjnAxI9aDaNLDP+KQTYCY+CfjN+330Ip6ms9K6gqD2cwabxbZWGvPxsv4TONV4vLhYFWmGl9qQqimCeKLUU0rD49M8OrmqskolKnNcy7bt56OtFGo9FNjiV03a52efgkYA7pzRpSaCY4diES7rlLgUYLz7MvOCi9xYjll6KjuDLac+HHj2FsTUIPXKbmzF9AK2FbIQe4HsdniDG19uWHVDt8kp6xtDFscQrIB+SPy/iJLECH6JzQZbvyWlqoBIXJ/EzJD620RCVRvoPY5IXRjAPQIxiafDzqH3Xcgbv3qaIXrw7RVSy+NHuMS8MPejfdiFi15BxwnvEcitLESbv7sJQl6npGESBBK8QnfgyckcmBWnaBHWEJ1qvsLyqvG/zCB5IQLSAIVFCmDZcSpnyGyJZjQPQlkbepJlqPsMnGZooQKTdqYyZa0Z4173wmTvKj415r6DVr1nHk1bWw7I+GMHyUFZmTYhFyHzP7afYU4nEYzXK4Ftsy7C+63n4wDQQ3LLVgjfnXJbAGM8nFODVtHlLd9XFGPRnczNkpI2W7CRfvshcWy9ebN1z31flyXOc0FLgO2K12DmpIHdFe6Smqkvx3o/RDPaPyGTr/wZMDiDhQsZw+lLqjYDMg/lLBHwXNDFPsmHcp/TUdxi0OipXtePYKUFsQqq8grIYXibWoDgkAkzZvJhiZ56RBbYbrjvsVaaa+nqXDoaUa/+LYUzKiVuut6cB+8kwuj4+HKWSoq7yFMoNZk4vStdBSUrFDceQkig0TQy8x42GJjVPfbbM6mRaXWmVVJlGLyGK+C7JjEIN2BniaT12ITnMiJrkeynIcdXL2t54Eyr/SkTcLAeDjSiFt0MJAI+lBb7jzGVRuw+vpgoH/kv9DKpHoezojArRl8+ZWPOkUT+S+VEydaDGLBDbLoSDsS8MtkA36hNi2L6qbp/imVFoc0s5rDVUepgHfKy73g+/6C5g/dkU+q1k8dsPLIr2Cv27s1HUBbBhyJjigigsRbQi4oJIMJ46sT49ZBlwcBwJYEBRqxp4K3NDpRdOTHwVqRSM2MqKb1d/NNgRQUafUsMCcRCS03ASNX+1HL/eSE7cSkR/x4rc96hfTrXiw/vBtuafN0vFKQHF1eh6oCHF1aRW02UWoRf61Zky/iyS9Fgbab6nri9FJrxmilosJSU7Kq6MxuJ8JqjV/oBPY61S60ji0hI6n1qIdnuhIyBjFTHTEor/8NJB1VV16EQERdMZQMaB+E//K0NAQVmzGnweqQzeUQkKO8X3rqp12/pf+ZbXxYKsoHeYZHWAoFCT2o66PJ+X+W2Q7BEOgiqgR83cvj3/H9FK/jLO8Ym3Pfkl2unpkwaoHTUXEeIWbUIc8payfja1R/pNHoVDYdiB4Ijynkbq1I4HWNpjxn+ioxNvtVFUXHfMqe0ZA6AqhJL5uGBrXnjrRU8gjfhRmKVeuxshJ76trgatuF31Qa5IP7xmmyUUWCRbnpDr/CQr4EDI5HzzufAgwEVU7I4KFW1g8ACq6tSjjx3EUp1EMSCjpaXyyjR5NMCAwhK1dHppilLxXvfLWy/uYD0lNSv48VsXXWzU8pcIPHI32QNAj3h6LvSEdS7PfJodm9dryXpyiErh3Xe/30DYAZthVy6o1bXHE6ECGs5tvHbm8Zxxy2jpRmvs9WqdQBxN+8H3s9HtEe1buQ8NhXV5Yswk+8IZcWWSzVR5Tja+qIWxqwRi6pBZQNqQiJQQJFhlDBeGlEoi45yD7fmnjl6K9v71xEsxN9NkKynnLZtB2xk8L/yOcpxB6IsESoIAXsXA/4nOprdPZx84h4dLg0v7ZTFiTqBvpZbk/wdCauWLYcWpzfKTppche2zFehgrQEBAZbmH3RxWDICTnKPn2jZFdP2hYezfgBhOFxw7b+G83jGrIErU2Qdq3n/ircuKjE2lf22/Gdg5bqhro1NbtqBQydG/DDwqKPjLx6CtZ/J6K9guIwCQ2gsHHdDRindwZqXUwDBmGFOOsjD5rbMfyxMDdCqcbuNurCLlNjAQpZbutBJJu5/JLH/el3UO2n2mjnRmUegAiiUHpNlnhRHIsw11wjpguakozbThXSjo2u6tlhlJX/yQQLuE8/ofOMLQFN0hs+VNHDen2FJNF5NtwjCKN7ikbvgVPnUBjyyk+ADfP2kfD5m1IV0ohqw1P7frasM2ewWjchXwaoddps6xqjkQKJO5jC8J0vtk0XR7lpf9pWXemd6AIShKajb+tDnVylb8i4Ebfq5Bgv0Au9hwtXWvkru1vxMghxhzK3CjN2Ie2pFCm9DML26j4gHmse5sYviGBAbLpCgctibCskdZ/uCd2jrjuiVdULmPkxl8ceMyVvXyb04buRrpXAJAn2cLBIOQ4pJxffGbUAVPjc+BziiMbOe0wtNhC2mZhgjci1wzb4nJIbnjyIwgEjzuFEZE6N7Jy3fs6Uk7UNvjhtr3ZTNjsyEtQfWFJl49iLh65iDZeb5hwe8e5ehKPz1bxCgH7bvNQA+1JEnZRmLbQjqlmsjl+Wlj8VMk/wWh17Od8AeSqsLRZ0ddPZfAcRfFIKlGDp59yawifg7Z/K56xiCrFIu8Rm9XboBFY5ivdJRkahYeD9RqSoJhimf3TGP6N5I+iONA8BG7FTYgdktXVkXiRoT/GobL5MgTAFkHhcYMVRq6BguHTUqhuKbbyxcZuw0Dzh29CELVrRHlvkbLg8VpgZLKuGjzTBfMyR18vncf/5+1C6/+sQj9f0UvZKDmA5nyqfXdD06OuqUWGpFcjrxrcs4xI+z5tHjoqBW1JnnPvRZy+xQt7P+AxmZUcbE0m831QTux5gqqANPQ287mnndYGM4XsoNF+yM3CUvnEj3v3Sg+HVXhnacp6KCMcVGXZyZvYMNrQlYWPSX/g7no6FISTkE5yIJypAD74XPCbWGZG/G06lyU5F+HxUgiguxkVZ/BlO8aS32nseZcd5OMChLbE54D4CREbrM0jh+twWW3agh7y5/ST8WH7arSgT5ESnsAKmrBv3AunexDRgY0cejZ++QO1MjStpw0XUsw6E9Jyvgntmxm4bDGwIwj/Bf3H/vhxEC4f5y+fuI1M5bnVmE5Gt65hTYbFLK/rYoIPTZTbH/yWubiThOEhboLGnxm3S7Mg1S94J1EudxAJzklW40V3IaJl3pb7ATRGsVpfCFx94Dzz8NHCXfDaBzHk437zOYxXFoJ/CQKPpPAjpbQVrhTcJ1Qr5ZCGfWQ+/xlcZZwgSaL79D9YacIfiEbj72XKSe8K2mehR/eqnT6agueCsEgl5YSm/EuUp1ule2WHA0kmTm/PggRc9dqruzPgNJaOAF92t1pytP0n5ZN1QqHRpkJ6FvrUB6n5DJI54LD95//I/AOoXoJnp+qBWtI/0Tfjpe0OoFGf7YVfFvQk4Xh97Lv5i1Ec90Tbdit8AhLx1Qr0Gc/qv7YQw2jWdWTar72HxkJmBlXdp9T7M+mhSDR7yjSMhEC95qW8f8U7+NIRsO+Nd0IaYxsZ9+qbv5Jgii47mEDmX/bXev5J+fnqkR+0C8I8r+y3NVjIwhK4h+QAMAK31xKV+yNLEHS2R6MVUpTOL7NfzexF3HPdQ247QvS947PLd7PAnkGg4QwK07gR1rVvNVhVh3BJp6BssHg3JQr2Qh2vsVskssoGb7+ZKuDkB1/HwViUm9qV62cF8C9UWr2mJI5Fh0USf3mdNKdU/k/t1RC4UF2KPPR7U+VmSWJWi4Bxxyt61MsFqTF0UpraGeENgeB6NZZ69Crldvb1yk1WwoT4b8XiF6cyr39P2sk357t9+G/A0AjLxgCsQ9Z4ZpxQ1Ik9Mke3n3Pel/fL8ctKdHSqkVjcWJKJcmQ/DIzGuoRVCk4eDg18xy8pvjhDvcLVuJwGQZ0gyAyHlQo2VPUkDLrhCUdABykHNdHD2TkDxs2s2HChlVThqsZUf4u3s20AzCkwGEGZrKdan08hBRgX1ocKX7F9oVRzGQ0o5YpcVbS8crkk9PuxFznmpC9tLPBPKRl7eFg1qyW5S2xR1TJHp5ciMukGdNzyTW49zzwp3K9ydaFtOmMebFjEr+ZU982jiDug7swADR8LdXPgrBhcM+C7uVStdP8z+w8GVpuynuaahnmylrQXtxYsZV5mBd28k8MTu0aWvy/58CXo0C70Af+V/uwYn+L+YL0j91Sj5vIUY9GhGJ39lngizWiZ1p6qX3mMeaaK+f7NA5psTuXtmuPwNls1jwo7kdhvUZRTwoAI3Ahkk6BQf72K1LQLxzcLA8syGZM7ThF2cS/rCMdBn8T5xnvvJ56ZyCrl8MnHh7LMJlc9l/d6V/uW/YQHSeqYLQv8qB4o6edbJlgM4+criC2GL15P0drQHtsRV/7t1O6dolbpEKUjIr9Ts5rtvPG9khA9idYv9pvMHgYMj5kIA6MwQkn6yFC3flRifpqPQnbTfm/77htHWP/WE9jlIGcI4t8QxKv3Wv+qFi+NQltWKTnQ8z4vjSRm9J0Rzu45aAgsI9kgR2DiaU9LY/dk8nVFEHeskOKwQOO9Cvs0W4Pn6wVECdB6hh5Nfktwprt2As75tnNYznfqebKgUgaXWDRfWl/svh/OgqRf6OuGDdhEhE24RR7x2znZRg00GXPNrtQiUWuK+MHyYCRDBXuqqzkXF4Aop7RVwAygeHz741ZMcXgHNKHqBYE1H2ZW7phPL+nsDBd09G9vIiMqNYkfmqEVB8Z+LIw/iUXIh+0IgZjyWq7y/ldyiX4oeymcNXKWfE9KYX2lv8IWazzeDTRJtKiJuHUH39rQy3fv2PehZi5dzmXerU7J1/i4uCCIFlVIhCYTd4Xaeq+Wx6kF0TJtzRZdv+2jTQU6+TVD88ELwdeomTe97Z1v7XTeokZR50WX0sFJ9vu26r8T0PPkBf2Qk8Icd0ApspVQlN0SfEkShXNJ0WCxQTrSMhNAjiBkUniikcMLAnmm58qNo9yU52ZHemrIFUZSFdYtNQOTVDaAOfXhRnF/riUxItgUqx0h/J7UpHraOQ5byh7uKZp44y8dQZcHifLyrqgCJ8+PWyexYJnfBOn0aPHQUa/FXyjnUxliEyxdfIcXagmGrWn18t5Nhd5WD6cI4CTjUy0YqrORTyjf1VjNvmsMIdRZLGFyaXGArmTJboe3G19sGnd8wyfKcORQKqVx5LQpjmk2kKZMrB3BDg0bORvVUlBoY7Me25C/5c0VZgLOQlZ8fWTt/Gd9lgJ6G+rS1owjWOGqe7XZgbHR5VPAQ90ZHd13eS3OgmPV8bW8czpJz0Boz9uSPqB3b4bx3GGQIYQfqVyz9f0f5gbMsgu0L8K98NM839ORuHGzZb7uHlQoA3lRI31fH154ELHYNrs02DyQ5Iu9HlfxoZI83BnoWIqSff5+ICxdClDAMCheJSH8TSMzVdZFab0iJtunSN8MG7JzijrOiYbg4pf+RsxmniaPbCN6uZUhQb2C1sc6dHWzSMr4RUJ+mH9K3SS4aclsxso2gDmzIt4z+gEoBrToFJQgo91ZP1nhnKKC2DdAXR3tCK9s1AOEK27vZ7nBhgVQZZyrdflU3lc6B9UfSlyF3mK5ALkkUhUYall/Mn1AFl6Iy8lehOPVra0b61yqFyNgX2bzhh6Yl7VgfOlt88STwl06NnQPkYPvlu+dQ5V0BXwfBknpr48JV7N1WjR9xDgcEWuog3H6thKPA3g43tfsFUUwxlug14RPEAo8ZSstVD17Tk0YLYE36PcgPr9RC+TsYHkfcxeTvSxZQNc3Sbz/Wsag03wkXBWQc+1k0ElWd0JXNtytZ8g79+cEpKszT6hX++fBOZBDByESor2xX0HA/9ll85TXF37rO4d9j4v9k3WifJpta6JI6842SKw3oZki/A9SlOk4AGcdak6xFN1lfshs15YL65g1lME7DAy3MlZF0c9QXXpOzcuRPNsL8UU1oPaWCtSB4c4h04e10SKOn2BUGN/7SjumBx52eLPFvGX1n8ZnjrFsy6cyHfZcFY8s67Ngi7sbMrtdqqX+ZVskhQ/nmEv84Msa+QIL7HsCDU8ypIqXvPLhrp8RJeN17C0/cHgh32jRT3k4HDxtwWPjRwJtfVigNwI4Z1f1sXYq+/gR6fzcFh1hu0xKUFJVQuJbDm0jDmcjyP2ZUeGT9W1gqMbQYEeW45wqwm96/XL9y8AOGfMj73wwkztqrfzybK6JqVJAfQGi+MNtEbna3K+qLdjlPyMem3CQ1R2cwOfEz05y0LOUpl434frJwYizfjQfrZMYPTJ+YUz6Xi0Nn0kjiA44TypzxrnQWT1j6OONXD9gxnyU18qTa0vu8PxIHfhFkJKgowoOZFJkK6q5nP6cNa52WzsQFONzcu13Wx9dm5pBoeC1Pd4b1BUrLkBU7e0so0nf/UDz3imY7Ktk9xG4eUorD1OyhCZCj6K1wTmNFr1t2uEy04c2z/2p9doFSftRgphiwoojFGpo8SusThU2soxv2Il0weXVLreeV8fDG3NQbAWZUVEGW/Z9nJG8ZBgbzcrN4cPbMxzJoY+KFRcqjDDRMXs+OFeDfq0DgohrxL00RRTgcQ+sFFmnlLhq/O41RLCiKhEmJAAtT8MAxIxOyhnEgni3e5ByjJubCDEV+PDF/9JoUa742QdzJYqMVnKzyFnl45SNdAQp29qt302U92FbHQFgrtJz1DJomSplBpBCyZeRfU0hnVd29N1RWh0JAloFxjc20ILgeNzMzMfauNDDKbYpwItrbkzRYUHynQ4+n/E9sjVFK0LiwbhiyoLB7wXIG+9B1nIZyKuG2E/9X3D/9IHQXPK/6O/FtfQ1Bq8cpgWKMctK0B3G6Eyz/D3+oMLUinFsL49+bCeY/FFcsKKFeZ+pd28/4cKqtv7QAcSKJYie4lGVi0qfIfRFlyOmfDrmR7JSvNn23E2RKH0l2T01JB5PKiXgp04vb3QrUIznDALTmhuFhbKA9VExrtDZt/jqjvZWhN+bMVvjSGeJApXU4k31YXqebtAMxdanHXan15zOhVaoZnICpkvhHpmVsVrVoPlqYs53cjmEWWnYU1X+dVsEK05zZQmccNszL9Ai8iubqVhiwYmvDLyM8E69b9WumAu9R0CbZ020ZpsTlzZgy4LXIXfGGiw9x8PEzerjgowpPLroijbOCq4Ny6TMN7j7kYEvrCtf1ipANUexjG0SKWfGF+IYRs61sUbNjbsNgbaDKWUhWrhW67wcXpgE2k0jPjkoALs7A0BoDQM25rWJdnrJg8hvt+0i3VSTJU3zKT6x76KsfUC8HxRR9JJx0VmN6/1OwfsBk199ueqSvHPVsQl3DbcFtsXPpJsZJHC9XXKfuwRYTv6VzRSJRn4TY0BmVIBrR0gj0bl1L/pcARUHraMlbyez/oCXZidXqBujA98YxR6XTXBWq3JwP1OmbRw0Q8wSga7dZfmSSp/WJS5uunSBM2B4F7WEXzRikQpwpIrI7mhLGKnsx1MLehAqpxa1zxYcTAtXMX5zHy1Y+Xm123Evt6mObqm+XT13NrrCs69i+bVj/y9iGKXYRP5ZaJkD83x4SUeZj78tOumyGq8nAJ9o9bTSoJGewwbM95uYP0SPgnNL8tgRvzLtGsKtPHBCHIPadVDa5G5mA6V7nKPDEn79zqKX7lQ+faQDcKKL8dujnEtz5exAzgSZnbEU34/VBPFPuQj2KKGx+uH+FAcH/uB91GvcWUCvI3sSTkzy/zAd6yXE6cnKJu/JPIM7utZ8xg45W0tkbJN3s7s89JpXAC+74lXYTYr5D0FEH52tEoTxy6tlJFSLmRh9ZR3cY04M8xBYaXCeRM5pVSLyj4BhAX2oCOYIj4H/0UCbkRueLDXvBEZWMFc6+0J80OTfbLclHbzWPrZw8f21GYkHQ2FJr+ML7e4Ms8JI2stAaFk2AL02aF41I4Hi2o52JLk8rV4ECQWXYbDH6xXaFeBorGQZUtn8fms4tI+AyLcXmJnzeNAk/tZ4nhNa2b9Vv+rbfbEIDlB82Osy/6Vb5mULbR4tTgQUYZTuZvmbiY2PCzfxqac1rdS6gO1kISqeLEop2svqfETstRqrLEWceQtYXyQy/Eeu4NRIPQX1E6XlD+dwombbq9CrsIJ9lj4/JL04UrmNNZTyyUqVlmDf20lWffr21M3VFGb0BKHvpupHHILEv5teNP8PEouInaQB6sr0d6y69yiEdQm4PHx3wp2S1QWzg1Vmlavhh3ysoOD26ygg+7C47uSpQpS9OIAo5UqNTTyfiyDbUxttcN+UhOeGc7ca5CDrnHN22UYwnnsN6XUSv47zpMYpFKidEfcz0KJQQjN5NHfGgQ+5Mgi+QNNMi66ZDPsPKNsdDICKoKlnWjdW+bDbQfeFEmlgUEjPG0ZIyPqZ7ImVGRvP67WrVPRat775NtEO4tsRfU9mLAWapGXNvSnl/3YYNt0o9HWVNmdAYgMi6ynQaND+h3eazqJMRd1/nho/H8nrKrV7st6bDqgqmCpQ8SnNJpuiYU/kVICabrarbyrkFbaKdOomeaF/rq2HSXmTcttnMLlKhf8AzaCL2gE+xV+K/QVilN6PXpvaaSbugZ2M73QAmdCppv/o0OtbOJIVnDJHU7MYT7ozll9neXa05XSuMGtncJmnAB94o5uZGZk4D6iNm5oUWFwUqwsXPOGQhPg57H9Zwq3faI5btinFIGjtwfb1KL7n/KLsYzisLQWcMMA3XqFao7xaU51+CTdxD7+h5azIYHD+ZFPrsz22DYO/H57eZhx2BNO/YMSZMWnnQJ5fVmUeCVW4V9tHD++UwCysCv1+WCcLHib2gMKdRx+syKQZ5+6UQsQhFN/luTmJAFhpEuqLV3d4PH1jOFon2P7DMT2ab+8ES+D7zdeqTfFaVKHDW0aGbZbxGQ6AXY4/f8HR9b6mgRKO3RLAoByI+Yw4BSjC/0iY0DfKOuWAt6Iz+WlLMWiROsa8T4VDjz+l3wM5jw04uAFybY0O88tyy+6pQcGJhOxfxpaxoz0QlkXnzpymZQBNXDH4f0jozg/uiRKxRVkaqzZNUsr0BD0Eqdif/aUigMcNiUNh6qNYZOojcZFmRSrpjgFPZHfamvk+YbiAqATHKSlTyz+1rvCDX4m3eoIT47aQvgATJKcgvkf885NvBV0YwMzt7FSdSf+B+u8bZ6kw9kh83kkzBqKH3BIw9a8Z9Sa9TCdPAZZnREw1SXvI0eiRyxpZVH6VkP9WZHEhU14A559dseGMiYYrnjjbwf3ABC9L4rSv0Q1qRGoheHSyicUw+wP1kq7kzjz9HieMXA5MXrkSNJ6RdGP/g/L1xV3Xk88qM0bG7fvutVRUsCLndxAmHpL0E1AvSuG2gIxByqCUlJ/1FkokVqmC/hsL0Hsmts6BtpsB+VIJnfoVM74F4DFowi2LNNuYsqvpt5m3N8UUlfK9Qg2M87ZWmstLAE4kv1w0DMNfH8iUX6gtA698jCNolwXxeNM/ZYAw6UKZcoUZw4WJgVUwdV3ZZkZQLuXrh3LVlrRWQZLyxZbsN5zRBmnMFW1CF8l8VCCQzMaDzCYCuifnpzvtyvI5vLkm/VruCi8CsyzAaGi3PscmJeNOMN2C1R2WYJZVWIWtErwDAUb1WWbQG6/TB+QqKf07S/heizqZ6KCKrArsH0XceDtL0MsanBusbEdApaP/MO1EeM7busgWYlQ7X+qKvyKNMBj97VtLf7HREEG2l8oSqzL0IMeudCNdLfx3sJENyDpo27vHJw6I4c6a3znxU1Qt5HKDuPMqdOXxXs4RIhXaLymYy77506dxQiM2YYN7anbWOJmy+ngflo8rehaDWcx9WBTYF3szGeRpy4+mEFyqKnU7JdxVRJgZgo1Io12+RiiHNO+KvVgFvEOLbtLISZBgmumKkif8jcjz+kkhQfxhmt56PmTaIxIuMChHcElzYWKGsYHSD5yGPgbYjTE7PC2fZ4N32EzxcK21KVnmWIj8DsQLl1vCwdZ5R3F9ejDSm2lCITCjr/tl/Hupz8m89fv7BsKBqRd+AdY4eqjMV7jieaUywtBP+Qf1fRiXd5qNEEdkYzEg26RyttTbrr18VAJYHpZCoZeA14IH31YK/WiBcXjPK609dsTUVH+1yM4/FzQkBX4GMvMT8CRLWLeFNQSvZXGWw55AKcSZB60UGSn5gfN+4Ci0jrj1GH1ZLWy9vgkGhUkWRPmce+mYmKA0iikevM54WVxyNsNMGjf/w+TFGmhRpx+X2sZNfcVjBORKewTayTxrIV/Ifaj2OB/aACrjiQ75ZE5CB1/Xfm3L6D9HQEvp0xl5Pyt73PeG0tgD6ISeNpuvJ9XrDmcZRlPGGcUD6W99yle45IjccskdQj2uEokoQ8P6y6SGCB4tRUADNiB/iaLWhkrt1DQilIgCR6DuHckJ3gv2XG//KkR1Gx+finq9+elqJjL4ti37lMg0Np3gylSiHLdGQEj3Iq5ZovzFsQRFiJuz4b3CIjVx4WWvDucbeSNUeiX2MrtYz8dKiUB9n0rOOLiZIMXwUKri0gYzfSjqv9QhcFo4S+sPBneRe07zoqEwqmdUw8EXswDWXd+rkOztdR6BOa/Phr+ywrHRFFg9Lczi4DUIPLhcmAiONkCQTa//jLUQG6alhhbunEb9pp9cWvLzOH6eGLshU60yVKfY/vhkMSfUKEQrzewTlJmNl3HNoVhdAb+JoNs++mStoMzf3E6uZ+GNj8A8/9y2dG6XjjVH1I81/ayoOK15fEKt8/8pmlhzAkRpapFmOax4VE7rs+0DVKCGJTg1Nou2TAbhTJtx3EUWxluLfTNQMV/ZFlRjFskm8Swjo9qg4lp5RWd3axM6/1XvqZTPiYOrMZQnguzTelmxvWFnx61chlNNmBDGl7vKNhtiJfh+ukhmWm5oTAn/Y1A29N/yFLhLLONVKFWTVonYIG2NZ8Vl4JqQI3BomPZXY1+GcKjcL7CI+fxtOCt371Su3Z1fEUBTFVewYMob52VDFAcaR6wMvBH3JzZ57EOFvi6IYAgIXCjAtFLq79JDT0qx6PjlygpwhiMnQbIydB3jWp2XsiTS29KQD6JNBHIRcFEcX37JQKDcegajI6K+hCveSgqZU9VtZI5cn3J/xX70++HCaDz+WilJIXv2Rs8ivtt3Enk5tFL2r3MNiDt4dXciZeHCwTXp7FpvipPKVnkKG/YL8dDeDIzhuzw77qUAVQzOYtsNh/Ku8E1Dobp6WSoF2pIUInLlbszBuZBLrlnJKwAPhLI+esKqj5YaR4daTjxN8GnwNzsFRSiyfdhhQLTy86VUYjFzp40gKNRx0B6Lof/ESxRUD1cKEcSWJWFVtmOwkqzrpSoLuvchWCS/rLtOhmm+p2nF3ddFE0J4KArGU3/T8zCdEnlQEhwP3vzI+pZ4qzRwJ5HA+UdHPDchYdi2p2dm4h1kpLQT+NwIu5AelW4u06eWt98DRr+uTYf+ak/bgMjYporpSyHROqgLTv05bN7RMcoZrqk0skIWItxhqwpgU0bygkbjeyE4pfx/LY+I30BGZ/01Vao6Uf/EQ4N79iFV3lkfWCzv6ZBnuSTgOYt+ws6CAA0cRBt9T+9R1q7QfjdkU/kQbn8SIRHB9cfQD2pU8NdA5ecjSCw3IKE1K9iDXE31N9dGz+8O5ONrKqrpERKYOX/2BlmpEUwwpYOWxPRVT7/IYZL3Uq59JEB0bh9gt3WCMmzf3eB5VKZsRUpOd0ETxxgFlpuIfi0U7VrNPCszbIV6c7pm7KSg++93nWw1C5gmFWRaEArjXiMfr4KQJOCRfwQNEycU2+4+FmHCSmE5uCWOwV1J0XQ7egEJeN9BQyhkSUOJ4BfvN/YmZUf6M5cw+C2oQ/xfqXcDazqsR3PhiK2K+hbS+vCOxgrmV9yka8Bl/XCNjdB12YRd8jKRVdGi7yebqCO4xH70rNHb2Biouli6S1+EEZ/RkQNMi0XCNtpG7EvjOh/M6iNAbhTHbRMlYpqhuyUU6br3SPVbKajBQnKRW9T//PgnnHaqDd0xukLcavzScJYWxk6V2k+nikqA2rIorfTLJOackhhNspenrO8mPXI3gdMTwe640poH36/OY8e5KfZTQApZQWYIHj9h7XLn+npDr7Zka/bU4oQrI6stCoEmsWJZUclJjkTm0ziAAa7NJNQdfT0h5liyvALib3VFpttjAk95Gd66sbs//oVU8v06UJyBnBy1lgtrRvxAmgZ5V4nOrC3+VWrtFpK/7z68449Wxe5biblD2WBID5kkvtwNzdQJTsrmpepp/OvDijAgNu2kQSNEJ4j523GOfMXyr6LVzn9J9dY/941ullE0lM4UPlN423Lq/z3hlx/5pSK7mtHccyJzhjtd95tm2k5dAz9emgCZfbt/KoJGKyt/oXjDL142+meCQGNpn30wGpR0x77Z2rbA8iocch/vgV88IoBG8UEZ1Ja2GgIlMX/MeBvCgBp66qJdtsqiCTGsvqcFQhdyQw4leFhzFY+GPtxPC/BcC+4eHM7UMQIc9mRlFY3ca0mO3ZQIWS6NuD9zjxi1+ftXntdNIVi/6GhX5VGeFBA9n14gyql4dML7E+jG6q0RH0X0KpUXFK5f3pUtPpjLFb3/trhEVHVVEvsS4sZQtRUaj2R7RE8Iqo0bdHRNgPdvLIaKqZDZolVugkoq69tGe72WFeOLK0ihhI9cH886OyR2Xss0v18Grub5QF/DDz/V3OsiLLgiQX4cA5NtXD0g60wY3E4KQhMSwHS42uPPPwElkUCLqfpR8SyeA0QAFFfTfBez13mQXiTMVVGYjjkLC4URZ6cniUX7YlJVOPMQJbqvJMrEgmzSk++UrZWE5HWku/ou4R130H5cbW8E7yQjGnjyeWXTQo8kVCipiKvDTsO9Wbz/k9mClIBDv2isRAe/Y9xcsRSOjCzkI3VCMYnE44SJIWQQaMcxjE8itRO7P03BPqN4sswoI2SyJHm9r57IoA/qq7j68GX+oDoJ9fzIpOnC1upRifWeHaFr4mySLInCd+8H9F5ljwVdi0fsM6AlxNvdZ3p+vlJ8dsf1JQZ/R7rZmZHsKaODzZFKFVH8VJwwag9InHF5hEp2ro067pAjXxfqMpGIyjtqud0gw+EUKYAvm+D7mDb1hZRpJwdVe6l9ydbDbi4sipuPs+jw2IlAXsL+hwztvex76GAcJbij2fUUcJuy3hrXpLQPi64lcgOZts9rZKrGhT1EJ2QwTEqKqyTDXjaCebRRHJQrPkMBYA1+AqkEVyFWBxp8qTy7fJFEd+8xp6YqaS++Q2uE9Yu8W1X1TAAQoVhJUG5BZLTloiVdXzJcT7o3tjtiyIe6p4SUw1oDHM0hdqNuYUkumRovW7Dxov3tqgPj+bgol9j2l6AeMBxLaMDq1rB4a2W5jcr0eqS/eQGEWc+ZIjuiiPWjr6WZgiTJVR9A+1BgjAGqxMsS14B4cFva2ce4Uh9CdBXVH2BSkq8Ix6SWZmUbEPA/Lrq3W49TfndDVjahdNeHaPgs2o+76zRF6Mg7SrwxK1DaqO77jn7228nZFfVQvoURjQyfIvkbFIhlS4K4aktNTMl9WH6wroanUFcxRi+7NDvQR5mXt/Z5pzNISbr4+7y5E3oZmebkGV9D6DQdm2GwA23WplEVXZ5GXvjqtKCcd+wmJeoTKoK2GGF6wLWbgVQtNxvGknsTD5qEv+G90qV+BcPgpH5r84JCn14zX9K1iEHD3wfeLENeNJJUxD5vFWFvJTtwDfQ39cogUQJjQMwC6YDdYUK/361Z3x8Prca5mTm0VYiPsT9GDYZKCxkBBEymS2GKLPgqs4dAb/flTvPhrNpnnH0t/ObH+LaL1I1EZ3x1V/a5asl2pF/NDbbvZs/xDLvrkiNz4D/xDLgmO3athkzpR7SI4rMxBGVd8/ezUN8ePG7ONTi2n60N7OYqJEQ3X7+kwrI4SW7INXjBebA7gP9EG2NQdwOApEQKQ17xDQ30Ncfl5JbK8c5K8h8Xba2hYgNNW8X9rVjY7yLTd3Kvuf+/4+lUxfp62Id00zUAVcPAFXJbRwFtYjllIyt7BsJytdMnTb9YAPGCANVg1MYl2GySbv/g6U2aTEbKrADMzYBJsi83YVjafgH3K01Z2pJq+6G+Y5peSffo6US9jqTY7WBLeMMkW/m+GAN7sdaxVV42tXJHQWasT7Qaw7oaUZHBqySX3qxTTa03IzyXGuTVd+SViDF/zJryMGpC3c8oV/OHG9wDlM5pdics2H2kjMqTQusQ0X/1fsDfgq/xD8+jkRbv8ojx5CEntr9lZzPBsrkybrf8OXrba1qXgKJhi5GYsdONzHgEDSQp64uYQXDGFkE2hfrn3u8Mrv3PjLHoX9s+4ABdW46o5HLbHJKD0yHkecn5cNYxwotnOQXx5K3EYVFu1iriC+WGDvHXHDNu4pY/tC/horaaCyf2ZCJroWt0f5lXNzTpZQlqXOi6vpVW4m44oPDctD3mtWGG57IEzpCFS0R5JdYxH5+gRGthgMqlnDB0b4f6PyU7ovb/1rT5L3DCDGQuVtKRidSHrWuk/rqWb14OUScfvHjMYpaG3gFxTFWXvdruaLk58MqGy9C2qxTZgaKNYg+a5ge7w48CoeCK1sXE7LE+X/rjjwbuoAZcVIgvYsJ14ODHnvc23XnDsPe762YTKZUSatkxWerI1A1ioiRPz15AI1iYSmcX4wmkt9vwiy1yqhPPb/DcLid7e7a9RWMXQsGD9zkwlPVg3wXjIs6mB1ol4vIVuXENNSvFNhgZNQHM8G7BKi4UUwW+OeTYkiUExRigGRwrLTnwlKZyLOBvZVfsf1P0Fr8zZrd0D1WpShvYNsKoeroojsh+7CVHpM6D9O7FODhs8Royq7MbJKWblP/gOuQsxtJni4+MWUT+mooMC43aCyK0yz6aHT2et/s3Av+o50vL2J9YhsbDR3gDJX89yKEGtwTE65E4GB0zNVIUT+6SOSPc4YYTyY+g3Mxm7sr/uyUKyPhjptzIz03vxdlIFegxQF3fXk+oap/4Ox1qYq9J89IDCZ1LKFnVPhmzNksh7FghSyEJYmpUHbjEKKIZNL98lSfO8L84FwoKBmEBLaTILfLVAN1btORYQ5dz2kUA64/X/jk2SO2Jcjo2yns5R7csLCdcQvtkZimnEL1hNpztUYOUcc6fM3sgaANskgrW7hcbA2OTS+UbHDyjmxX/f/1xMoiHjA8AUigufkYtertcGoFOgZ5s/sMnqN83Ucy/4Rrlm4u8t5wzp1crRuyf61Gqsi3EORgs1OmeJq0mo8yFHIR5wosRrh5tXll9JDqMwkEowLO0IyBJklkzvnByxUwVzzhHtM4TsnY7uMFd9McAaoqalVR4uqI1lWOTkBKgI9dsb1omEVi2dRgzFbibwsZyMDqg/lnwmFWCFeP/FcSu2lmeeLjOyPlGUgTagIMWPK0kgLUQOfehlwhzY+qYKDSkqUukKG14EWxx10QY5w58IwqnX5wJnFb7DTxbOXUtCDg1fQEB3noTIgHllsCjTf4V4vvotiXVQBnhDje8Og9Xt6L8aTTvz3zGecDPApu2OM4lsVk7AoMgxfuChEB68q6EoZnrnli09f/p6+Fn5ShULjS20zF7yNxTK1x5ROs6O2g1Dkxl/KyH+Xu5V/EUM0XCACuFJiH4k/dEM2pHTcR3+OmLQ1zf4bC86vleHv2wNZyW4R86VqDAGgKzcpq7/7h/trNS+aqFlW0TIpUGKK030oMSZqS9StNigKkhqnDP6YB3L5SBptNfnYace4haXwPnbQAzUbGbvcKH2+KfoHoJVgpsdmUjZX9s3ww9r1MIyBNnz0oxGRmh8JVgopOyb04XKZBMlVU+Z+z1k4p6ikPe3Uq3CYR7Tgt34rOgD3IziB0AxONpasGI0OvN6oMub/sgbWs56JoOyIh2dbQU2jm2lM/1GkF0TDs+H7Na+OJtCRFOCPubm5GsqvaBbxwPYSznNku5K5JOjq9CAf1GCGyj2YbjnRbDhJd6dz2ocGe40NzrALQp8T99X4Dxp5X8ixmUpb/384fs9oroKetdMp1y/Z+Ek1R0BlRXgb1rL4dlC3iZaLEpGPqi4KaZAs7i0/q/0cEJLvP87bmDFgs3iaFzV8ZJYKsX2gORfxhXq5G/jHwG+MGAWC50nm0gMKqnUnMlXYt/TzTNh+SCtVfOcwTHliU108z+r4zVXwe05N61wCXPc74LueQT4ZECCmGUBOhOvgLBq5gsirzBSfPWa9JLHc5z46qUtldpMPHs0WC/EN/5TsvgcROdJC53+XTZEbvA8aONz5PlNMHdXOplUgaUsb6DNu7FhL1iw84GDOkJMkFrSsYa9erwqWDMS85b1EqjtWJcKX6C5lyFNW9plr9udctVcIO9KBeo+0C6nBpJ4owBeQfBSByfeoOJLfVBuwf0GktcwkkxWptLfflUcPefXi/OjEudc9H5jtEsH2MYElTkUe6x07SGEM3km6y9NnnVNaSHN2WDrR8iWAwrekA3gwvSwZSHwHSQI45Zo87t5Vs0Z0+/gBY0ZuCDG8QTL6pEU67C+/NeBPjQbIqpT1w9DLA1A4Sh3c0nm2sHems6KSU8jcgknZt4q5R2165YEYUzasBNiZq+rgrLHW3ele5+o0xEQNrhv06Yc8OvEL+rRoHsczN77gqtiJ+EjzaRr3Ng3Z8a6u3Dj8zllZoaWItiwInMqeMR+aP5kidlPZ8MmxZZNxH8tLER5ezVAyy3k/mBL7UmLaHHbjVnVu9FmWGZliu0lbYd7mVq/PLPSQrBKPPuPjxAzfhzmNZH97+2aJ5ONp3ZQQ7HRLdFqPbuL+RP/hzmm4R+iS3ciy/bYLyIYBqyMa6vd8WMX1Dgzk8q98fdLd712QxCTPJPJ+bI8fXKUDjsFtnophrBAvUeZGhg7DtDgBbWjT8cdNhiZdoCDxqzTXiIapNMIq9eqX5iTs0JhhfdfiQwVlx0c981bXeYQIyC+BtsgF4sqVdRRrLXnmuPjdAJNsy/brzsGkc8sUufkIhICQAN6Y//b4GSPNv55NmgQchFw1uPSygzyVrVXaPfp3+0xz4DZSvZru4TlkFH8jrA9zCL7b8uhnFSqNbbvF1T1foyfVOn3M1ffSd8fuQMVyK0+fgV8upKlxaOfC5brHP0ZX/eSRLX04c4g3s2vcs9eeziMG8WjZDVGt3GzBXKkeuRWbYxWn9IAL2FCY1b3JSLIe8nsKhmDeImFCcJNHZ2R684AzaAjPpUWwJL+AvUWzwgUZEgSG3vJc0y5fRNOBbRToFdAUoGmGj3FZyoGZzLJn0aRV2BWejJtHstYtCiAYX5jPKbNKFnPVhEO+wAnV3CAFmEuLdBvxU65J2RSiZfz3Ohz71oqxrAntqRWlmsCA4FvQo6vG/F5irZ6gCRncfz6y17UA8E/B65rmQjvnzft5SKPTxZfk88RL5OmzRpY74JSptiDaqTrj6oIUTlCPqTIqKchID6XvxzYyemgF2zSqF0xqamkDcdf3yI6g7u19tfgl6FStjjl79ONyoHh7oyG7Otrknj4ytMVvk8NXQhlzqKtPVG3C1p3lYaSYZ8l1M+nd41Crio2pdx2KMjUm3IRvO2NTHiQbiDDt7AFxduChg51sCMF654qKeaiQe98rJer9UauraeJfJBZzjH3O6zlcIzpxaQ9PaKBqQc+N45qN+7U5V5XXknUfBW51YBHHg2GGLkL3xITK+A5idvSv72nIQNiN2ueiqJPEMW+wY9iU009WAi04oEeiNqCgH2+SRooGJ45SyphXJIi2CbcW5WjA7NZH8FXlrW4r+amjb5ly+Kb+QsdynO88PaxNXmnY6BHgDUIm6Mh89oeDM2Aqio/BwdNUUJ1lalot4ZbSnC/f//8Byc36zGK20LF2jjRFcI27exsDjPrRpSbR4gr6FJj008MnwT/IotyY0Su22xPJIt70NXU+7v5wqWIt+SHa0z8ZLcyTjCwIzjHzmm2XySUfn5l2eD94jBEvQymFFJmo5Gb2NAkp7prligssiHcuejCY0xpK9F5u6q84x4GO2pF4gba91ezOrrKhe+85EPGHJAoivWhbUtrPQ6MKw+zBfTvli1YyNmt6JXBrCPbgr37Z2AUfX7dbOdUGot9g5SL0mgRF1/XWDRuZmu2mRgDVclj3kWc5PR0Zw/bwQTtsTPsAUNhSx3cOBkT4J4F5S+d3B1YNr/5jsGn+z2xruwfuXnNONH0WEdT/S5/TaLNmhD3StPZsbUfq1o9TRselnpwTqMfVSXSDbrXqvfqkV/WKcoMN3Vev9PegHBgYlz7rPBjNIWPW6PM9Li5i0Qr3PddG/W2wYmMi93leuOdwyfEyZ4hWDGirkP/2n7eafYbYui7dhpoWDIhSCBer946hyT9eq5uW+t+/yhNf3QS7i7bENrrpqlipu4JCs4RIK7iYOqeG8wZdWh5UmGKf9lc+Jtn/gJast+Qo19mXXBAK34C3ZfnUd7cYzilRT8LHzkekG5SUX6ptdyWcfOEA6+Q8zL+qA3IGDCKPADL/FpdfpISs+NDEpVGcUP/gUJ7E8g6XbcoN4D1FuhLORrFDHvkGsOyDyrMRifh0o09CWNFZxxTWIvrr1PFedecv9Fl3lW8zIp+zBDNz2IbFbR0THZOd2MhJWnNNnn9igWOoU/lEp9mhBJwWyYj932tCRh+bc571Jo/HADovv9BeezZV92SJLoCj4Qd2nauXTRlyeO/vllJZLYZZEEjYwnqnqovFeqSp22uGUlUY+vVQej2YvIcYlS7k+lRR71Wh+n1IWlxzbyIZ8ZppEAOFDMVupt+anlUBk7WUk89ktD6CVh252ueR/GrnF0VdcP4LPAHZ+PxsyKNVWZm8PQXu4kdg/kjZ8ODAewTytkLfTRbV4+BPtyyDRIYyQz1vH0QiQy9KfIRZuFq+XS+FGmqBejIATfE5oEY9lY/3j2l+pQP8J8fFaUp5JixoG/g8D+3HAQq22lci62cSmQoWlVPFroRN7E8UaVJ/0a9hm7zMc6tJovaxeQ11oTrMhq8iMAeK3gCHU4kDOCiKA+o6VaKnteTi3bquBLC1hf2lDFCHF8TpSfOrB5/32v8MjUdInBB5E3dAnYcr+DjFj9zzLKLbCYH47kX8zW5FQlQrqaV6ukp7RZoYMtL0vgPANwPDsel5Y/LnEOuvJE3UIsQZG2Xkk+VtNbeqrMsmtdcKr3okzFl4rNfuqwqCNiaRWq93lOBsYb5XTsR0ZCXhXrwLGlO95v6vJEnbLJi3MHCjMDxazNB54tg/7xTrTxbsX2Dmy1ddObWjaMAErAre1ew5APenFRFGZW6nNLV8ye/Yk8C2kVT7OIzUbo31FK+sIfSRo2SjcmNeEPx/L0UAPOJDjqmwhrfkemOpgfd4r7C3oeInL2r+5Ax0W6ocJTvNgCJGE3XGJeoQC7batNXNYqSC0hu2R5d2HjqRseAxkM7P5hBFU5vGRgKW5mTsjz+lmWa4b72PYYvbYenoXH2o7Uyv33i58MJBJVP//pzkbs8O4MUQGNQ5uZ6p8h6P6LLMILlv2TDuICTqYWZVcaLecAXb+F7Z+GHIjMk56DiYhhpwjNhidOWtyIh/C9G7/jPiZOeeT6YkxWr+F8WflgAbZioTvgqIBnk/0UHtZ6JZ1g5UMfHKmvGAki2llMs/FGyDAQSonRvrwO9R2UuYAUx8+mVlmFeriN/+LwUqUsnIco3LvEeA70kT1MHqt3AXbjVyblAkoBSruIF3DnQfDVsyKKxu8Q52EUYOrzwW3IkZK+j0c0Wrt1V2jOcNKv/usdCBIk7eiJTXDZ3m5BEp4ZlYH5QmDyfhAy2wRHKn1TVuK8f7CW0hO43TECnyQuZsig8IJ16UXodrJ8yIOoe2242QKes6F+5LcSBLDhRye8gaP7WO3Pin6XJIJjuYrLcaDxfCvrpsPkaahlQq4f2e3FVJy+oB5P0wW/oDYvtm66H2xtyk6X3SIC6YQGlb3TP5Xx0ghGXJF9HEQVT9AbgEdJJHNLwTTQ8Ngw/LEjqygP+J97bdDD1GUhfy6hpYks7r3hDNW897L2msDSUJWEbeuSJsJAwDfQ43QGOtR5QIOFBlWIhwerDauWISwRTeNsyROJOTeGoe5w+bqr84CnIPQqqWhIDRFDzgnM2TVrG4boE4jgHjaEgBAuQlNBPMrWTIdCwoq9e2mgfTT9B/hVx6Ty+E7UA2M8QwRrCBst0BJyFppoUxPe06N2rMJ8TxiWrA8ona3U4nmhDKdDMGfZH9uOAiAfna3PkTfSmI4cb/rrBzj0Fsl44g+GfQVPn7WSJ4OB/ohyd1etfJFEnIE8tofHxljz/jEUGGmAgKP2taJqVbN3L26Pctu1ZZpW41SbaFF/zOyuEZB3b7Z0TQI0qI18KfAEbtAQ6o2QZik/RMookld2te5IyIQngbN037y9p6DEl2pwOMnckGZ8q2WXUek7IObUXQFuj61ERUbUssz3G6rzdVI5sanIkdxJg5kwO7xrD2Ma5WBNRkR0RB1ywzqZVxvqauXmlT27UQVGQGg/VV859w6+ZJFGynBABSHeJaWBl3gvJzBTmASy2jBnhb2DZgyDsXxA7DVy/dMUcEYWSY2khfyI306689pwSRH+BEYYw1X7C6iRpvzrT+Qs6hHrzRC8/zipZtfMFcY1E6dPb03gs8U4oCb5ASMRQfjKnrp3qmVAXOV41V6+Y6v//aWXRpjXIU0U2+Jd2NrZ8MGLxT9QhZqbGIrZxTgRvp6ugTf3BjTTzTvvru4Ylp2kYiVL5XOBXDpMRWCaLqBncx1odFsoADk/VPEZNmtkmOljWDf2/AQfbJE0o0RetscdHPUtR2ujkMrLPc0LxWIn9tQe6WppneQCk43UIqnDw399GjblE393HyJv2eWBez34hlzD8RC4ii9LlL1cpEUwmDKe6pHBG9xqGFM4f6IwUq03PH8zEPULHnqCZ6xThIaB5jVpDcqpx8lxK2xCTIS3VdmPz5yID1Qffvo7ynHH2JfuB8XXP8snaSZCoV/wv/i6jmY2pfiaJDpWJeuNiyAlHw+LrEglsIgtKf2PlDWwERc5LzfeoX1PU2h9l+ASdu0o3rl7NUWmqlgIHHc1usksNx0WiYW4i6K3aLikPhC8eF0DcDYhneChj6uYoxImE5NLtwE3X5cPsRELNpvbbFz4SujQKLDecJHkL/oaocOP0inq4Q9vUKvBheiKHozgFvAcepjgBCXY+issPoGJ/J463TkqzZAKE34RCkKCc5CAl2X3vrMJpxrhgdLJKunC9kb+O+kIvg/08u9M+/zv4Kh2+MuLokob91YEuoCPnfgsi6diovn4+PQEE1ck8XfgouJe/p5C4JYulTb/isfsewBJivxYDyXrcigJdFC0jeLQpGYQoG8rKtpXBF9OLJyizD+2gMYSZQNVeivarNO2JQ8gI0S+Ia6I6pJHnbV8ECqgRAIsi8kFh0abQSmWOl0gsCjTmCSc6RjYwlkCS7bCcrOnEY6TEKWd1A9fhCDVnOpLpujtGcwenwt6IL/7C89yLXqpnu1ryruxRgThbyz4YShKXEOhh1jI3HSg0rLWF7BaYv0XWMghGWGZUziYW0BQ+BeLVh3fJxJFHkySCjkHI64mV3aacdVzK2fHN+psg+VGvVTAcjEVX0MrEaXZxFW4EyA41UOcAq9nhCk0ocMQCBuIPfhiUeWvVgDmolnzGjxCduaqaqlAQ+Zd8H22P16IbRGGpZ3GE06CQr/t10n/bX5lAIBTbBwMvrWN8pZwbQ2e5f2k+ngIw7FS8S2hSVdXjZuY8ZoPD9Ftv5mB2KlhK656JqfExJ8bZNzQKM9rVB7LkYXMtJtwf9gQYh/0/7mAKlKBixBnno5uSvUgh755cS3LVEXeYhfqUWMMsoJWAiaoOODzkz1bzExOKi2b0xAtW4JEh13UdS2x+FHVQqS/wq79GWVqH0zxVe4ZdRa0JBapZoJRnP1DojvSWCiXIIfVEQVIDV46qilfxUgRrTiL5QkxVtJqkrzo284ZfKdskz5fBYWMSr652UApKhCeF3PuTUQXiA4UCsnP4e1eo6EpgKn34rLB4n6xz9UamAc4SkR36nIdQ8sVHx9u+Ve8k0+KU952X8UTGC26Z76XKLfx1rVT0Xz7aFcnj10OcCoR020hQFcXghT738o8RXYLOxg9qe/QVUsDQg0QamDHqvN6ag76SRDcq2oI6G4baSlGZthSgBeBGqV17fNM23xWJb55vqap4OeyYMT605upI7VcBUBglLuc3viu4mu8yjTwG4gpw+3ducbk4FQy5zxyYADsILjpEctQebAmwbMl7TvkWnJh8Imk8ijWudiYOg7VNMMratsQjdnoyz68MUhYbsMI+PhnyXVQDiFvL8hsotTJGnyzuEyZQAMRIF6KmBbZB6QHKLJnSn0udYJzt8FLo4L2YuzIReEMeuXcyfEOV5TyaKnJRnOJ7h7j1FDdQr3mRrSYketAlatce5kRdxVZYsgMA5qJvr1OeKlbNzkjNzC3KtaBi+9KAUy+MLnxSTV6z9CxtP05ZIf1lUdYBtcAhg8ghl/KZPgEYRgUPjcJ0QzVR0vgr5QrEhd796bHTWhV3WDkJ1ZjCCP4hoRbvM5RmLeaU5qzno0X0bBO+acReylRdo+L48GfdAN2GDwHLGu4c1WTk0ZzE95mO8wv5DJgmhQnXyHreUCpx2GXFIZaupTQxeH4H8nF7lkCupDCqtBS3srZucqlDOO1uXc8dUt+HWNb9kjkIcog6SscSsqIvJRiIn8HPvonvkY665ZxAoPC+2bcohf2hCSSzbWGJGi2Wtsj9muD5ScnhGS3jWpAXL5Jnm4DnOUNfL+q/cppoLefMlwnD0QUqmCJkzAAVs1AXPrMEhVW4jbWxHKLNjZ0VrYiRIxbGzUqirf2ezSjphz+Uur0aW/WGarMzkiBYPRVVU5GRqZHq7L1e5dWsKMx5JRz6D7xyWbLAQGEyDCLKptK5m2Cjz/uTHGt8PvPJ14pH420S1QVZ1PVIMrntVTBV31jqqxULlKt8DvKAZ/mRjCjccZPfBxIJC/GRIRBaMjrXA67RUWn1va111AE5o4S+wWpDpUlItireWapitzQNkErSbtzgcykbsiIvs+5lMOFDG/9euev0FOFa3WSmukqVeeCOZJZvGwkAhYeXJ593bO/ocCfqfi/CV5uQEjkGQOrlAErfmAaT1bgCcvvV65QDrZ/tSIAGN9hyIBRAIWQfG8IhhfZqHuRYxPsUwi/Y31Il9bCO7dWxMOHi5DhPI3jzUggH/w1yeOmEOTqI8IwMSz9/RofyfGIqY0kQTkgIsLcTjqElMnVxj17Qwl6698FT0KqbzNq/0wLq9IcKiZ9ibFPQB8at7C8a8gc1d+0MW6jvbHnVSY/HGcinDlYmcxmlUZkLdznqO4Vqs3bVib/tNjEB4gZvYFxr14Uqssn12ZcxO7LVoB0Eh+2/yqvfsorsY4Fxhlwb6nm5+ZMenxoeIyYfiADADc8VNhOGC4dNfmy6QfcGc+EuG0XwEgT2s/enQ/4nKiVlQXrT922gVL1M0zhrZJqec7El/CLEAphhdV4i3/BF/mVMPbF5W89GaxJ6K0RmTzsdaE02cszmeGsDLKHcLRG3SpzU0egKGCfZyB9mhicjYXquCZvtDI7hgC7wk3tJ/FxrYPNSeCyFm6ug00wItKzT2rwtflTIZc/rb4pEVvPaJ1fUrhCFDq+lBXHOjjN+lgGuW9DTyNd/dJ1ifpAqWuLc+BORBJJTByvAtsn6+dCDLd2hF/Wqqt3dogoKTjN2jBORGSiWcPrgqDSnzZm4D/C2HCVDCOEfPh53UAa5BwBxuoBtKQrX2bWm0hiqFF/4/uJMqs819Mt5/iRqDqHcPVFBKEFmi4HKXk3+VMHSiSYSO4mtw1TT8Ft3KBRh/QW2dYAsaA8w3Za4zHakusrRc+eKW0EDwm+SGbxwyBQSQUEzFnB9P3To/2iZ60Jtb1eTlV3vVwGoqIiR8A+kV6A7aNnzSe9sLYsQ3kWEgSZ5w7WDIYT4IXysMU18wJkYrRL9kqoQCkMF0pL4CAFzC6/1lQPtyVFUVoCmJDlL4sjLK3n20TL698TGvJe4DbaNs1/lca3f+GqhiVDlPRmdCEQzwMqR4S19ygSRdUUtEYg9pwqst8dw46WTSVF0/LhYj1/PfDz8h+AtjmlBeXOpvTs2QR6TcMioBwStb5HNiF45J0r/v2lDES1/qJz9XmPAsQcFHpxxfPqg1TsgAcWa7318Ws0/55FyYHn9g86uv+YYt0T/L62CsVmHkAN+xxDpq7JVcFkCWQh0kfyPtzFCeyKdqkkjjb0gvvg3YDupg/ZVTOCxT7EMyJ4kENL2MmKG3cDQb+0lojgH2stZfgS2Enm7oWyY03LK3iKXlJ2Gg6H04HAbYyC0jV5LNyeAMzFMCUPM4Iejal+iv/jfcRQPsgE1A980ikSZsu5aFZFDAZyw48wm+9yCXKtDR4+taq9ZcxQXLXIFSIUOL3oMUgUv1LhJIHXMHG5Aeya3J6OlRpkOAD9Ehi0cpy0/KjBLRCVMAvMR00BQfrOtN+jhuR8C/+Oa4F4IByVdVpRjnJr75gKDwEYFmaAlpYbyrHT+QIkYp68hG3f/fYtoNvKQPKqUYf2J1lAi4I0osotc9mYNjZkCkkZ4ZV824STaMeWrHAHryLEpy49o95HNmN4lZbrZR9YY3MsRtb3ssrY8Gal0efknVl1ofrpkGu2Ejk9i8a5SPMZsBFVq5vvITcl6ylC3qYmqFcx/Urw72M+OZnY2fMcMVjsCvWbInuOEAEWHGSsh2McW1jnLW+5dKRDgQ3XkUeJCLeTqWxxhrtnxMTH9TX/ENiLsqcBl6M8vbXvcG1uOil/L3+6NqV0dL1hSMkJd6bgCcc7yC3JfT+RwwUiS72buTRZUAPhTXgsrs2TA+Q/eoEvS9tPMCejBFLXAdja2tsdNL3h27b37vPt1GyxA/AAwaKweOoyn+GfDeL0vMZxswYclQgdumla4QYMoJzh5A9bHzUiYBnqLku8jCy4R/HFJJCcc3YhXAInMq7CYXdnQArypl6x99Z8XingkHhcql7JqZMb2r80xA1S3+5Vv0Nuqsr8Q0cmkkdwlInSLkp26u9hBLEhKszFKhPf/CYVvQzxBSFq3BT2XerhzOaEsXW4wlxMGKJDamkr1G6iAuekcC6zqLtk7dvdS8xJMovy8FLMweDJVxSaBPY5+B1RE38BJbgEqqPEXAd2Qsmt6yB3yeSewH5JtKwkansrI+XN12SMT7wr9lFqCGR71ugzmw0+c2IECKEJPncBdB7HSuHB3KOxLQu40YaH2FnBoMmKuJXRERAKLb/rAfoh7wKy51eNq0sMtiYhQsi6oMOzYtTbHOjpmZz9b1P1kMuV/5HmK/XzpNSzVO9rFl++gwM/1PtSmxSSfbD6LGo/jl4HU17ZOkF0LjDRdnnu+gF8QADHoqtpVEu4CbZ4DAIYA4/A8XcYgiLMf1Xo2a7yvKqRvFbk93cG5oU7Bdmt7sSe4Q7ASBIQP+aNmErAx8gk7JLvDtQhR97Fkfn53emM3/zOfAjtKk1oz19405YznDJIQW+6oYro3HAg9C7dUhM31H46X8mcGA3eiCAmC6eY/jWPtCL6I78vyxxmN2BY2TVU7iNbi3Jn8QioJ4hF5/lC+MJkjY2WAE/svAAzuzuDdPpbyOYYGosEZOXzu61S6ZJfHx7pIdO728ihPWBZT8Q5aK4blBxIt5Inof9NFhLFYIy+JPUoGYmmI+ta9hn0GnBCV9OfWwVqYQ/iXpQnetpkoi+XnhMKMod8HZ7htjHpPGWIjCVA8JDWB9zKRnOdGbAszh93ZCZ3NLlmVe58Tg/f7urOkT4PxErbH28jrCt99IXA3S2J5OvBwslv727km/zD9gIfjFnUloeKi42Xe+XVgmJIhPIvJzB+WsRnjTDOXZkb6IbJ54w3x52slKW/L6gBXM2VAl95hvhspo13dHLLYC5kxidHci2oqPD4drWqvwu/MSH9WnhUNKyl1nZhl4s4xytQw4d92N5Y0TZ5E7HPZVR7HnzD8mfjsO9CmzXwA9YdnDiPCCgtIqyPCy4QLh3mWHpvMTC3S6oekDaLGYrwuCWqLltIUNsV271dTkG/bXS3c2tSk8X1g3lrEC1vZ6PJocTmExNKBF95U2jCphzopMpdfjxQpI5Q6NoQZ+xInlJnqbd1opmmGmZoazR0ZR9YqlD8KF23SpQvWU6AafLNz/DsX0cfRMZ06yDGplXw3/69bGZiMaoXQ8x89KYOb9sRCBx9NSae6Jape/S5jseyBalUyXgqpc+43Yujhf6E8oxUoj0zchxiNF2/2SzcaoOApfXYBsQxy/nkGQA4gpuE5GziCN8Koz4eeJsauUHmHkslZqCaeu7a2J019xanHtAwATCh2cbNrsY+gUECeMDOAfbzxUuMQrVOekAEg2txZj6u1a6Gs0BTc73nq1a12lDXnF5jLdDWKodgmSsv39bv2w/0AJkS5Icg+Omzhy3vHG7liPXuvpuQu8v6N2LH8EYYDw9+vnOLBOnMunUfCCop8FZzfTklsNdr1noKzQE+VQ5Sd3kBP37ISrUpiuR7yCI/ALScPR0ITbmDblL7eAb5enbGoTWqTawG7HUUqPu1/2baCXKih11iTxyklgrPGmSL/RZbBk3qxh1i2fXmn1r6HzpMaPEhgPEVrtzUD1bjNDs7tNgz+3TFUiUhhDck8JwhVEFHQ0X/K3xPD6TqJTkI8hXVMpGAVjG8Ybh9jwLnP0z6+QWA6qqex8icGRmFpuHbYnzY2AlCFAYfUBupO6qGy/xwIcKe17U5ASQhcMSbk9QtFMoMyrlYnF8u2lhfJz3e/vv+sILt4lW3zzLf28ttv+KthJMREViXXuuvRmKShgMBHA9VIbCeianynpx7ELJ9EjRQ/VXFW6A6kb0bf3VNLNfOAboaoEln6qI7Pa4T6l/VJQM2u3/jyxAbSPq4r+Rn7jMSbDtYsaUlE33J3QdN9Jp3km6pzv6eYaf3sYKFYi9EENnCyVd9+RptUbcobHsAk+MjdTgIPZnRonYD7VBfG3ENSvEX1Y1HXBJgzyzih2rq0Ks7MduvE8z+sQA22nzqzjc7Sc6hN/HfvTlZm4fYWj1M7UiXkl/cKqXPv50sL2ou5z/ItARrKg+LzwAEjBdNzADi+JfM0GTc9ZOrpv/JVYUEa5MV0afmur8xCfMdyPrl2YxHVmXxErD7HzAllH5Huw3dGfSHWN0LcDpiBtMTlzx2/1qpufDYhrP0SwToB+eJ00HdJJFk8j5mWipg9eS1LVdtcVUQi+sGxn5AvetVVEdwJnqIHtdJn+2Ypj9yBZx7ijpLQvLkW0l9LSi7qId3nyJ9TXLq3S0v/oIBKqd6PECTTwHzb5g6tszuSJxm53pOUfgUr1AexNLAicRj97uLjmjWPd5zZlvKYEIKRVUWhnccQAZvxrnivLCuLsDt9NCrnCOVPB/1YetkYQnP80HKjNtrV4oQStrxG4wFv0jsp2s/cj079uln3elv7GBvOHE2eBhwJnR6itTSnMoW6AmGwkGihPuQe+kWnPB2oKNTs8XtddTl6Tpi/y8q1rV2RFFQTpQXFGmFxNa/9moVPtGbQXKD52vMvjl/8NXSChBH0A3sF202psbv6dkE/Hc47M8sw/qtwkrxKlFUwwjmxEwUlSMZ0/Xv2qcWFrxQwuEGbGQztbJJqDsV+10EPY63F/LY2kFMuaA8LHje8QbTuR+LoWs9zbcL7ImaQQyV/hwyh6gVppRX+UNcS9FiuzEapVQjcJdlMvCLCDxpfRH63hnVbWHcS0KfwowY5QKSvmaPGdV/6Rp+wih77TXb213wUt5Pp4e9Xbt9rsdmICSxlQY8S8xjmDUDfwQJy6h6TLF73ZGvOD8k1795UPZGQdjXe1X+8YfZOOcAQXKlUY+/nUq5vRkeIpTr0ouBufdhoxRYaitJb8jh/g+zH9in46hYOfPB7ze9P05caSijaR4Vo8A0a3b40y6wz+YwNZ/59zWc0AqQV8w422xDLNpjcSawimHYxMBHbZnFElTsQ7mBgPdOCMfBq1/YIwr96QLuklw1yljHfu4lOc+FJlYv1eKq+nxy3TmqLH+tgSKJGtGi9usAsoRBP04EekfzIxLennZ/Z+tGrzKX3ib9b7pq2sYUVNZ9lojPCxDOxueYOSCuWS8ByPXpij63tBQstSmtZH/XKxLkzn++t39jsrD5pWgVoq0iK1yMoQNT8HmWIpwpfUwWFxONURGXAaPQp1y4EN+/xGMj/rJg/l5TxEdRdWJUPHlwQyZf/KL4+tNSzf5WigwpZ3HAJk/nshujwdSVcMJqNO+tJyKe/I6pj88OhltBUpkGjtleopSlKrHOIAOiDynWmoH6jc2slgl8dVfybHWNzxrYtI00YiWBTHStANrfOO6PvWHjznYjmBHOnPtAMiIbNHQcYA8JFUwmS/mfUgoxgi7njI5LUhuKwZNDvS/1gayzjtHGsspvkZFcbBbaZ3o+gDAuKMS7XuzQiHUym0FkwCsClDrS6j/FjfT4u7PJ6owPxf/qZg9KK4AhDIYIq2I4QfcbGoQONs7KJo1/kpetHf3WiIWzn3SxjZAgMqjVVf24UbmvYLJ3p8ktT15Fh4pEtYVw2UdvkxTfNI3bedY30GIEYnFseHfVns1gHeEQrQ2JzArahN/zq/CVjBRudBGaHm2jHEWl0xkYBhxA8sPsu52Rhu8DELpaqnaBoqncAZJArzn07Dfsvi1A82S2Sw8sJBYfl74C/vPogG22NbufGKqutGPzMzpJy+s5oLvwDW1fYiZEsyP0vHUMh4Lch4wy7UW7bt3gK9+kFonCvNj4je25lDZz2KYsfSRrBT9QEVwEuWyjWZnzDDsxwIeq0qvgB1QtWt07YFskCOsB1P4wMPeHRI+e4c4m04smNBK45zlcmHpB1B9cKBP9cZ5MJYXrG9fHcWovTnm2FxSxh4J7qLSeqD1i1jHD/YdSzQHdNeRTVpIDpDGTFx/jae/MZY1jAZDxsYckS5rv5HW2L1vrztzQrFxrAF192dIGpZbCCn5NIov545GX1SzDrMast+9IPNvCFq6Aek8KmX5ZVYugFm37F1DqoCI/LQ83+hRs6uH17MeLVYIFioSyh/T2PT5F2IXADd8v3DUK3r38Uy9NTDvchtwlo0fLtVni4Svfp93xJc8hYnXHke0bHfgcM60q3iljOnxZFOMwgco/h+p7e5r9tUIq8+rUepyx0tl7uskITRoSnyEUc3/bBf/HzctxWy77WzX3hvUYr/puvEPNh1skakCPIk6C8IW0PL/K1n6O2tSmLLnGYdjtBxxZFptHHOZxdJ2c3GfJ38WMuFNIQeGT9mrqcD2zurZU91XUVFrdJ+kH1vB/QUeKlV5Etw0U7bZzdUmoTikQbmyOSQDnlD9CwA+l3prtyRzqmTvCV++QtsG3Mv8XGQ7oOBydroYMFUwLmUumyjgcJxE7IgFCvY9c6L6AsD3kVkCY6TLl2X8yWljFhVotriKCFjDpQpzmI4QJrek0GudeArPZGM1fH2eUxRt6tB/eD9h8bsPGSAPRdn6ypuvm/PA5+DWKlEnkNwBkUiYxKuGgmSWpHwnxlq95EVJdCsEkz2ITCBbTmqlUGTdkweEBiDY09JHaDxOjNSA/YDzUtkhHCxAa9AhORaKzWWvijJTU3iv9PCtY5J6InKtVm33s0g1Zqbd3AGu1ofWZztOwwhE4Hd4eF0sJLdUWfmOaeHZ8uNWZE/YNIqXhRYGtkNOzBw0Zj2Jkq6FDvciwA4fFne2NBlxSCmAIn0qtEPKpRrmflF1YKq0zd55+CJp86vEcEs5l8f7KlL9MEG6lbF59X/nqbc1eYoUuKDAeLYyyszxUxulG+3KcRIQjtq/w8S1DRQ7DeCGp3xZVtP4EyXVLgktU2P011SSTjLy7tSYyejHzdP93/wCweh3768Na6yWjTg3uPFw0rqGFih2P8IKQtadX+LDDw88xTVJ9gBDG8gLcGWtM6FysgNpCr4y4AvDiTcqSx8TbLD6Y6vuiynmjOjIk1FZrZKxF3iOuEPrRAnrR5oKHTqATrMebsT0cx2y6hyXbEssKkgv0xknfJQ5jaURgYLoUSOSzJBQQmgUCtQJR8CwnX8VA8O9WP6bbQgfDS0IZGwC52PWVvLSWbEtj5Jt132ynWlHF0KM30G1WgPL36pRnnxx1Qayc4L1pC3QMP4mNyhf4GHQc608gbBba//MccSLX12esvjSGuQOih8mUjPP0LGed36J2ZZMZPJI9B89AEKYKP4A5McKGLDnhOzFtmTcFOyISyMLJ0wAAHBZ5Z7lT8WRaO7TkK6Bmosd+RtOo8IqpU6m8bbG8FJJkrGg/6Z0MZcBjkeQ67XbGzwIdfySjEpJnAhh/90NSP5G0OOdJU+Lk26x9Z4m0a+FEntZpwtCnoTyDIq5SvuF9rtcXJkTyZBUinSZyzmt8wuQjlKp59KtuiA5lGUtc7c19O758iAGm5acFpKk9arp7Hj9xcwhbj/6QDh1HMSyRzMMyx7Sh7WE51igKYvrPJsNMZqlCMgR7+XKmEynZ7U5rL60ZrQ1J0IIUmi+DUBgkE6Ob5wh6i42qfwmmVDXKrMH3UWLToiLcQZluAyAhSWh4fmTd9CWtYcxcBcv9bXze509Ns8NhcyLXJGWvMa/lnMLfEXRCsUaXSaxN2JYXRYv59J08zRWmItZsFd63EmKGX9PlICPjq5GCmXe2nLSpW1rqs8S39SRtmNxS/0Fq1AqM7WJWcM2C/khL352G5FhB7oZiVWeF4EFXTXxk0Q/7Ipf+KRHyculOOogpl12160UGcvyQI35dFeC86Wh7rRziqSayMJdVaJsFnTuePwwfklTeyrwd2GIoz6ArzhTf/BosPzvqPaKpZZTIg2ZlEoin2BQ5pgInjwpjuw2C44SIqv3rHi80xMyx2cJQYoyho4w3likH1Io+z6E9gmbO/0g3p3RNM0+/caeb98ptbqwuJvuDTYBdgxkVedOVwvknrFGNjJUaM2+fGc9n/jKoQV7NU5N1WO67zmW+10NaE12mnfjcTNXnMYAX1JVr9qBi6bjhcpdboGeLrUt2r/bUachw1HKqtmOhFqmNl9m0o0cyq4WaMFpfEJuM/wW4LIOR6ehGhfWf+PLnL64iFu7OO+T2gQiEmMM1pTbMvXM+tVM4U7KIJojpUgsd/rEyPVuJWo/QBgKJmc/M09Ps7JFkLNYQC+465nASvoYAtjk+HvsMhCNQl0DWCSS9e1YMLVEp06KvE5RRTP6tdrHjI6Bp3TsvzBlM3ode4xjG7DVcgF1yziw3rUiJnoCSHP3NyT0hIB9oG2hYk70uV7YvWxn0Y5T+Thbg/Nu/FGRVy2PTW7jRpE13NzLpJSlMEGbnCQ67bDIkZ8dcB/Ptgt9U1WlihtKFHE12cwsZ/dvYlQ1jPbWh0Xh001V8syaGgcoM7dnAH8mrpi2mX2J1V1aslWMgUoQaR4o6N3cZBtFKXcC+qMEiWnepIU0leleVWXcQ/oRx999crJ7bNulIkOJ5gW8toh2/3O289m4UkrCzt0zwgdaYVakcyFqFxfzuwaasie0Vjoon7uLg0gBm3tlggnBXjWIY01nrwOQZ34KiFziKxbp9dxDDT2noKXIknhir9Oh4sxrDjZ6+U7Yl6Pn8d41vanNBLuvsfM/I+aGYNkww86bRkGFp218o/oTHsD0gnc9bmg4vioFalNIndHfwt02yDZhl8dkwhyWgdcn81DIEV42809QR+J5Do4RRJ+Iu0NAUpUvxlo6kaVlLthFJVwbHa9XwqqBhwSE/6XvndBpk896BPVpTgeNNvziK4T8ZE9b1ChHlQ0FWwExNuZYRItp8DicidVkJkNh6VdapFUf+FH6vbUc+FIIKcr/crnIqz6cFOqnKXcyAQAP5wQif8tLAKkqRH0QnKo8N52Lk8mB14UVVsCIAEyVaDWSNxQz9ATtlAvI4j2v4w5KGQSlNmcfbapNUAISVmbOfjB15gcRN+bA4m8PtTabFc7/1Fw6H9BnGgf4M6dprX9vM0x05v9oYAK9esK1HSAodd6jO5mQxdMHoqGamQcolIpIolxMs3Qo2z0dFA41H8hXjutdWB2EXE5JOoMZZgsxEXmgLTOfWMt1eEQBXlVIBmP3NRAFJ3Kl+5mBkkwxzkPjLNa5xaljXG3XpCizkH3YYa1G3GfonXMWgYndSYuPxzJTeWgF6lFo8gSGsWTjfIV4DEg3kDPBVmqw3qjIdiHA3zMvVM8BSHjtKujVDFRQewcRf1rIixnYeDtClLeaHWZumy3dUl8O8SGx8PPE3VNwVlRvPKEF/eVZx6P8HwCXsOmMK1pr0tErNkzdBSHSdHWxNj/smOHG9swxHBPQ2vuGNv4qoT2VCPf/QV97IyFLPIT1gOieaThglpkYVjtBzcEySINiJjv/QibF+FBbGWPHENe343K++ICunDGx5S/mtNocM+QZcODS4+5/bjL3hEii0tHA/4KiW6B83agKnuxi75V/bRhJZABIX/iw2O2iqCtmPn9KqySX+SjLfPKTudXF4o8fwgtEpQ3RHKLZyyBCo3OOSHnFpLzjp8ZxnilBlsiSryYk3+f9P2NhgCDHr0C70hwBoGguMMGpee8ahV6ZwTO8VltiWz0qE9Y5D/RCLIULF8doNmqH0Kv1N4HFJ0jPEE5F8aPPgSuoYchu68f7g9sRw4ldSnABoc6J4Z/Y72kfAUXnwDsPacOzBhcU2bayCjHMoiUbcfhzotjoXO26l1tJ6zTqKg318mrY9akDwkHogJp9aFMwgFu3DKU1HEnIKmR0mqLG8n4pQv/HILP8abOU5YvAY1MTFvOi3IT6LfruUtAtqIOnJSvq9nQi+VDFgIYBpj1QQAs8rlmVA6tY1rg9Jkxrq6hcax3UfI64p8NyjRhJmtek+hiRXT8kv/UI2wJ7Ekrwg1BGFHRf2xahk4p5lRU4XoFAGXqcr+RcbVzHP5HyvK7FYXyhavbPHBVWAUMM+iI9eg67B4tTCFtKJ9YHFctraR2Y3vl2NElDXmEQ4tzoI86xzSBDYjxkspke8tnamhoHZrIoE3Z62FUODwPBuXT3rEgwKeIR1H80LiVM97vAyd/EllvUAjsJsxi3UayMwHSSujZ4GF9L8m8jQELzP0+dUxK1l35qlQO9qCviOhdb24gOEZSYzR++YgUw3RCi+3GeKftEjIyNyIBZLbxOa5S4U3fGVoxw0RLeeVP8iKIloegv5IcGNGSi99E5Y5KHUaY3A0k1sjLad8LlNzk4C0ch9vJrJQ6yHFLI+dnFQlAfbfXlGMT/wCA0SuVzCoBSQ/3nIJzvwYzkrOOpTmU3AQu7tQRtBbNo524jRzjPLVpcZ8ShH+y9uI08QMHMaqeXWXDenbPOxa4gYJCJ/bfZ9Jyo6Cqp+iKHc3EC+hrtD9JxG2qwjrNmfPTELzrMnbRfe5X7e6zQsXDaQh01dRMeg/adQ8wFdc0o3q3qtaIa5XvlGJDL3uBv9KoRIakHapEv+arAQkevqjlZu7n1+9A8fXxIAQiqFDXNkGKApALqL1cCDslydOs/x6hmnORAw9S/LPkg0vE76alopUNOB6VkXw+BTvx4GhnpZP2uthgh5UFlQRffj2jQ3Ak1ENdK5YvbXD4eNXrOT4VrUgyiCXdUu7z84TVbdTaGNT6ytLqqOCvU7szrJwilDyBu+Vp7uBFQMhHMJgF3wjW3/koI6sPlKYSIwcmskuAtiyi4musU0cjaS9UbFrgtEp8sKyhI7QHkdm31EbQ3CpEdxz2uRWP0nDGwOTrRt5bIQBj1MqrIBWhWl7LzVITPiCbZfwNH1WPzjeLg45bdz1J5kQjlJImA7vMwkl/uAhnptbbn0JAqmu1+M8Mjm54VeFln/eutVIeHmr8SN6iBzzFdukoMz4kx23xm7PoulrLum5ED0OKF6CMTirBNJPbujUvoTpx9ACVXG/7NEEz/Moa8m2ScvbvYiFgCNHnQR8zJYz0z++mZsNdtxGykLo9Nlw0N6LcTnZqMqOC09AytRtweyfIRFSDNcPmQt4mo1ar9x3fHQKSjcbjz7pGH52KdvwUb2UxkryVxpb9AcF5TQ98cfoBQleviVXLEyqAH5TPB8vHVgAZEDUYTpLe8aYBi1x1gZ+6ytKFANTRmtBojwBBob9d065co3lyBBz+nsw/o9lia9clJNOujUGRP4tAmYUqql0m43SNMFZH2wYbkw89fUHe+eR2BjlGNnyis9YahlO2iWJA/ljElr5upKlxyq+VvHQxAshY4U3QGJXAD0DVfCSuW2nmIBayVzorUubN2x6j3vLB6RPCqBVcok8UIHib5iHqduAqJKZ3p+cp6K3zW/GUlUdCNTNd7SdIyhU8MshH9j3Y11HL1YjHH1ssqAUxsu+8+CF7U1Tb9xAflQE+jqttmZ4g5pceKGb19PFpkgAVWm/mG/FrFsOjcossOdAzDuiWwwjELH35+7f2bcoaH0MDuv7zdnVPtQvGt7kB22KUfTsNvbPJhwt6VakAuBIBowOyg9+PdASrpINdnwy5OoBc+X2Q+LfCXaEPIP9jTBLks9J2g7wGe+JVZgpkOKeAxVssFGqxvwJOmt/WfRH3TpQHIsJFPBiMqE9qs3b9xII6OEPdwUs7Gvv60Ac4R4fVpuQvp7hYDrGWs2B4EftErYATfjRZ7ujPxWNtXKim2bsmWn+rFiWiHx+dLmwJSQceT2O6AhVj0YTQ1OqL9PVqe0HcD6M02KRkH9OUT0njJ7lPk77Y7YGcS0DsMifSq7ylCmsbUTZU0m1njhcBlaqcso5hQ8fPaskoV8H/H6VMDQKGb79HDmhdrFI9qWMOP3t+DPXlI2+l/wAPvzpDaMHeRWAAfrQj6CyhoAghGX1mOMzheJa7HZbHOyvISuY0BqVlneoNlu+WWgIn/Byv/3HIHNtMYHvoI9Xeipfc4vRIlT7aalzdtD1qLxbfejvhIFrPQoz9IZrD1QvE16VdrKmtzOkwVTEjSYxNrhzlSC0MJH93es4JvxeOqBGXaWBDhyiBbcVvn4CwV3ZQbAGoNBL6sM1dMaRFpxnOVtDiAd74Qk+mDIomXM8dEMq7mC3Jpqu3L8BxMHLABvHNcmdirHmck0o7xf7h0AxrW114g7IXH8HijyEzsUr1H44HMM3UQJOoPxsx91VKmuX5VGnigPnwfDnyvaH/+Hos/cvGsT+xtR6twZijWHafcS9EO7hPDw0AjZEekqlbNjL1tkQ5RHKE0zjxjj0VAYnwKLjr8U+7O/6nSzqh5oBbPVaE0dDhbUji50Aw9rpIp8IBCJVE56alSY/rJuS9COdjCU5Tg6ivoWpWdh7GJDBm4HD6PE/+QBzGvohPvXYRR2oPYa1iOiv4xbBySrRucjobDfgrqK40OeC3CWxA13xI8urMq8vqo8wz5lvIf1SWE/7tvabpEEYqIZnkAVyKGwVV9CkaWNGbmwwwhp6+NZiqZK5FtqDzv9PFH5HvABmQiOzJCHghxigyH67MPQUPwMP4ufu5fanNT/0GQhNX7Hpwbd2i/dQIHwoQBjaPShxJfamDwN4QH5jMkjEITbp8moOijzdwdy00GcDU/XjdVIfRwQiGF0pBSG4wDwoza+hQd56CdzOT3NbMCSePuPoR0Rd6lA96s7S9wS3nQkRDdrIqnxRzbkfCV/vEWs1gB8rqcgIo3ydhXUbSOwkKxqen6XpFvN5qPj3WBn3igqxGtHKDXbBpQukQPN9hrReepPR3/Qrfvpcc2HHoyT23TaPQyinqxO22b0rKVX6l7Y6HIoRzL/KLJhydZKlZWIFYzHNo3RrnIC5GXrf1nVWCJMpKXsaPPudu0vQwzFP0esPXvqy4b6z4UIMPoipkb0pyTDTXw1cNZTAGb8R+wxHk/nOflnwzAFf9cdrF0iBapDfqN0aB4/vmwZYd7DIg+rWslqOkKrNzE9sfhicIFnj9tA+3HrHsu1khoXAw6ptQ52WdlM8pu6RzJbV+vlFoE6U9KFKtr4SgZLigi7NusVvW1VegxDZQRmJlYqNq7zQloPpj8rfZXVN6dz07Ju5XMSxwS1gFN5Or3oFmh+FLsIm8dJ+aYnMZdQqOTRdMd4mQA486nVGyxYNqGyhLsgjwYv/RtlozZ9+ELo2TSAIl2nkbmRBn3NVl89gJ79RPpnZlcHb/2r0Uduk+x2dPUansQ5/F70GRFCZ+2wE3ksdCpybfwg7UgxCOAvslXeGvyVooQf6Zoqp9Gg+5nxRH1E+Org215Pf9pS79yudDUn5gIcHL1Csh9LAB4p8sim8mGBXB7ZBhjDaCiVHQe85Hm2R8HoVzZvOyO/HJ3QK5JmSRwC6P8wMs3O1udw6o00EVx/d8A+bWB4mTSXJa91zZISgAAY7yQT384eWv+tJf9Wb+Ay/Bf8a+Twj1NH/9Kyaeg2GVRZBmlEV3xZW5lgA5QntYn9d+tAQd6A6xQJNrQ8hQZB9/wZWtPDtNYKbUKOtiqGMyB6mNuBglwXqW5HupTEXsdPhxaq/Q9TLu52kCm+XoLUXYBBfwU1DkgKR8kesa0USn0hdv6H/eEebUlRUYkT+pblYKUF75aOpTANXm2+dl+hK70xjpT+ZkU/CRn4B10oGMZopQekIG5f2avLTPr+iAfjzB8dofqj4VEbx3zLP0xIyiMpQ8uKFOnyICIu1UxI5ZCvKCB/CgtziSUGLLdIHGM1z6plNtiGbR0G7zMuc+8RTdg0lxOKR3FSvtKk2PO9RrkZneZymokpkUjIqdnJZATAGKgnLtJr8Kkv6MAziKbfZcHHV3E+CvtG+mruk7jGDfiLZzEfoIRJj3KLeL4IKrpme2VuF38n0E8EqPWtmT379g+UzECLdgiFthzmF5QEEpiilQU3xgI2x4oRuYDSpCTeplNi7qy6CriIiQZNIvcMuWvCoHyHnMhqmh3CQ+lMumBJ3DIC6j6KUDKu43nn8giCZGfax+etF0N01lNF3jvfX+3btH/aljfpft0W4hyeQaT4qKNhV9Ki8Ttk2UXA4hkiDKRxbniBMwZnvnFDDYeNnxh1/OC1VMlgu4P1tcA9kngbUKp5QnZVoKfc6Jt7gFO2tPsF6QWo5lq5Xsdnaxod5/CIQrVB2+1gRTnXFqNNQDXrtQQX4sskBjF7ZVYjth7MeZY0MdfZjc1WLJlv/M1BTOpe426eKikIFi//9Z6421xFPz72KbIHZ44+lwUP4OujaN+SZv0ig9PdEbph5/3ggf/B0GPOVKDZC4tfO+CTClAhCwKtK6IE3lqdJsVbAHUtGJARNBMwUME9mUp5EL853qncmyYD1mDZHrd4x1LLi845bAxm9MwQP7p4YrNktYGX5ttqv/zcW7sc7AllbFAEiQSRAmt+/hOmGeD78Z2YqUNQuyjyX2UFv/PzjtX/46yt7XhDRGtWSm7UxDsnq0jTLKsD8AL1IPqaub7J06FqxwHqZjt4gOh1LT6WaaVrLjbcOB76KxVRAQjljumXQ4jT7h2dwhw0iRjovSyY2iyAm1+woXOXvkP23gX8CyzF1om3VuSxAA6bCv/3X4u5SRaNs1RjtMBG/seZifuJ0aTNPZtsgbvvUg9CwbUE8NKhhawC3V0JQ96bLuVZHclJoQZmjWgzmG5FL3IXm1I6GUWGSg2pBGGFEX/N5JRcIw5+Rw7vDm8GC2+gri8qSQZ64m8voRo930qFfmykHMXYGTuppPtg0RWrA4tKbVOgNaUTqLr7ST3gvMcfadV8CgrCRpX3t7fdbAQrhdU4pzpm8eem8l8tiisAhLy1y2an6IMsdK2ANvHxWy1VKrQzDOnzFITZVK/qLBfVIHBoUv1hgbxauVydm3+fCelG9I8Q3kDocE0QxCtjhQmnpgfh6vewaZmEWS4dN32Pg4P0nN5v/+h9FppVyrJp/eHsMxpUu4aWsLp4crtDXp/mP7OMMQB9SeKfH97hLuThM015hzohduOMJI3Cq3b8YNnd9dhItczEVzw8q1hYlCgTVosRzGCKb7HWhqeW88GKRSYQGVeAuSR/yx8QRIASFt0iZb3AoygH6IGr1X0g1qn9h73TL1z9U/UH3eyTQ8QZZAzzSNxJTq0Tt2BPa8CL2yeiPCe4qT33b6aH1iknzAO7DYXYV49STW49GNK7K8ukyV2TbyPKJSBRgYT0VGaJFh7S/+ftvoWQ1hO4B8cpwzxtUKFV0dogZQ2PQe1JO2YR96uY88ul6oS3mPgJa2n7STcNTYVi3gxOIzbCp9UPOYGHm5q+o4YOzrGi8Ln8KRML1sEMqHG2gemoonJ+JWQUutFMDx6PUYN2PWBvxeHZgBQxdSCEXk/SaCqX1B99lZnypy3eiHq9xCTu0W6MORKfcc+Q6ZtnOppe/bLKVxr8RCbSxaCAIzhJH5iwV2KXNpHtp51L5Ee8TEuK1/oIFJn2eK9R8KXLgMaswRHTtZhN6reRXINxOIVAV6UlzPZ2g/PpN9E49W5v4UIv9dimbeTRAtTLPhipqxkdKzTK2lVCPqq8RHFX4wKFCyOPBZAhm68/cNI8Xcc1gj3BWb6R5mXfxApn2mRBpOde7HHWkBzJFpo5VH3LNI52D/R288SU0QnuMQINqw8de361Xq1JCWoynu/JuP7XPFiPa3OBdtuzdwudSRhcc44YyN/XEHptYRXb0TS+1359jvXIEJYBoFtMRF9ra06msoRneuHdOK7aKXMYg7DVKUDmLaVxB1h/B5a9f7lSAKwlrASeRxRwhtZWR36h5RzcNNSP66Dk6cOxtms22NyKpO2fYKLeD6expv9+/J/UdVdFTiX8frE8hmV99YcsMnZXzoOydrqhuGr1fii4MTH4hDvdJ0RJZ9MIg0kLb0jY9KJ7zCwjuk0MyFrHKsqDkRnPS78tQwcTbBz+aFwBUlVns6UXuSjYCsuqiimukQRdx9bZTdqY9Z4hdxuXpIq0tZKmmZ4fyIp1mxPLuZmwInnsGxDueEL4TeayqOd3DkIwCV6AOf4cINKCnKWMCyrVdio83/lyGorNt+jW/NreEI8pDsDVdCFZ/Rj6Trx0qAsi2K6E4dDpMXYb+gW4MCV4C9I7QrIrVLApyikP3v6HpPaKOsA6CChzDb8L7XPmM1ntlBGsRAwI3WyFgUCtqp4SBN6L98sELpz/a81l6tqx5Ggfk0uuRb0YobCJaAuU+gJlWpeaJL5wffesV8JeaTVHlnfV0z24IijFd/8vFf483BbuFiKdhYTrEeLZgMxPXaJux7Qh7QWY/RS6lYk2jMS/GWplFc2a6fwDJvdEPfMETNqdHlO7hamZFe68/U/tcS+65bC+yGsrBcnS2t21E+dbUpWuLLpaH0AlwDCxKsmNxmrJNjOsNljntu0U5vemTb0qQfDlav9Vm1HkWRgtQGuBOcZX14vGJ+5Jh2HE8gD0YNgT452gQYgtvoq0JYIOwc9jDcI2AL1lz1TCGjtjar7JOYN/DoSxCWeM/upsCE8h+bBLxJyvZIiVtGmAImdB6ZYdG22d397BReC+uFqUACcc4TI83b+V4Gl1AYeav//Zmm0qiGdlHhTPPxfjpj1+XnmNaoC4V6dx/1xewxMfjmGfhxFw9Jsbi+Kxr33yQFQV+W5v/3GWaJuV6FV8DIvjEOlyVYOcMjMM9rD73mjshtJI+93tEItOgpvaolxg9veHLd/Na4+uO+X7tcGXT4mMKzO0nTO8M1Qpqi/NP/rgbC+IfXXx2AX/Vse+yLRWlFE2jrGiP2xZKBW9qXg1RqCNhgla51osdJvaOn4JLVLAEAHj2sMIwwtQB5FNRLXw/U2bj0/r+nCgUHOMEuwt6x/zKaFaHXWxFZ++qV083wMQ68SjL6l73FwBHIlohD0HRoPMjZcb0GAQqJJ6MBTtdwAfpm8JsGYx3f2EkgF+drkkldXhgwEUXBRCjR56NVYOCE2SXpZv74UO/ekGP4P3ZM28bqh0dLef1SplcHCdOYVuxabd9QiwV9X84nMy497B11RO8RlkKhMhHKdsP5Fkg7GEWmcwKaN+5QxQLF+yMdcbZSsNeKadatDMkdZezdttlB5jWecPviYWJS60Om3nsftynl+iTyzwpnenUVL4w6AYfywzBT86n/OWiN6xr5obMHW7Xa7civdHavfnh9FFuKiV8IZl+GOGuCH1m0vfO7qjgOA+p7Azeu64s0m8vb74i6zKMh47ScvMkhc1lAkzatkCfyrrQ2J3D2EuRacg1TgHuR4+EFRW2i4U3+3o4S8lXMfB5PGdKHaJ3W9z9DhZ34+X436vOq7z5RpT+ZuiwQZzOsUDM49HgVayjV87RfsW5ZJyEYbYbI3ueGGie0Tqn3UCh5pALdSwAB7tKL0S9A5f+4hzc0vfOmYbZ5vgrkDhlnXr4oRQGjbp3WopwxPxyU0prtxEjUUc+pyZJeKlEgPRKfETRZ3mp9TzfZcK0f7JiGSDk4tL/HoM3kbdPCpHvJM3LY0iT2WFWhai9DqoiQErMGTFLbZq+00qRRkfUepouEWnN4AZhJVyEKHvbLtrUa1EoAN9AtmeUHUd4hpKbwS+mew1VVLvrD6CD/HiIFFzpPjxgW2TF/7FEOyS6pjB8wM2jpti/tRELUxXYe2SkCJ8YLtAC9JZyuOLUs4XaX4dcL2W/AaLON2heqE//MSAFCt+txWamuUeHwjdBY70Q8suXIB37gPwtVvrsEQ39yFxA5z4EnyPT8vNZiaWLq8aq6UWq2mCEQzpjVxSaUsNlhtv6eH6TmbCKZkRQi9DmFcg+s4RVECtwMjAeRs40cqREIUhwE860Gyu14+x1RklpeOKBquQzH8D/p5TUgd88G75ChmPAyNFHMDrnV/UC8HQa/Zs8OBkhEuCTowH843zXBJSSWr1HSZfdatxqws3FLSK+68lzO+MwPBbD5/Pnh3VBmXVhgL7eRepuc6ceMpu0KXUdfrWBhRHEPfChSv2N8r+tOEtNGFpwVvR6mlTNLm1wInY8fbkvr+IfjvPRjxUzXcJWXM86fir2RbVVHAx1CKADcDZqv8udU8+l6JU18k5e/Qe4tx7yS/MODaTkENVuhPUaIEYzf6EP5dFMJBSUN1SrPgDhkrWNgDVFAU6S3xYm1H0O8bhqwPcqK07SManF1il0/fFCOrStUEjIjzO0b3wF3tyybIbw3vqf9FnXfYGkR61hJsjeOZ9sJZ9vTXOhiNpC2VR8qm6CmmM4nVdPe2uJ2pWKEqtjsh+S3+YZ5IRor7vD04+9Nc0t+I+xspHhhe1iQ/Bc8eN5peDLf5VxCoI8tdP5NnxPgScxhk6y9B/fJ/VVp3T2badHupauCRYokEbunkxRqXUiE2/XhDbCnHZQPop5uZz7PM4PNGYdTusYYThahFEtyt4Y64BO5poAj7BxJ2BGORZ8Hown8jmepJEodTpNoAOgXoFF2suOLJ5f8xhodyGdAUI/4/bZWty1/BjaS6pgosiplvRY9sBzEWTmDd6zmxo7aMwmern0OJz/ZbmgHtgQbwYjwPjNSuC6bmO6CYuoybKJUdvbxYikEgkVRccjJU/R0q7PC+H3ib63muJWpf1KI886Jgx6dY0l0iGEhfPLSKZur10pzdJgrABoL0T2t/Xd2kyTCGBsGjgOYM0DlOHPGfyob3ahJ0zmxunkOpCQxXycUfv5Q3u7PgO1vB0LRTKuWMnwn8CGwc6CibBb2CwB9fqNwlvDy5HzNtCd61s6I9ku6CgHXiHQpBdMVHmmxEs5enRfM2TQbE24h4BQl4pfhGFxzHa2BaO2CO5zprfQkOd3i4nFQpEaf933BCCtSj3hPDt+Th37JS2yH8qxBfA6S2OmD44E1LvKLQlRy0e/R4WOnSoLC7r2ByoRokx7qMUKRev1HkukSDHq4Lc2fnaWzsfTXgwWROVu7tkDBNccqdP9US9DJsIDJdeFY9H8moDx9J0k4cpP1G9kSzj76aPaPxa+MDcDFZjw+APrAFj9TnElRra2GAnI0/ZwLzlfnu8go9ABocyDx7rM6bigurzZOK8cUTV4sGNT+ZbGnp0dv9b6NpaJNRjeVrfonUXy0OxGHgAAXG/TTc05moDVbJCpjxSbmok8fhp0lrlixa2K2mF0rKZUXCQ+tmbKcM+ezqajmxuuqz3xM9nQkyk6/Dd7FLvzGpB6fgI9eEMtV+S8HelyQqMBgAHa3+QLIsMja3Cz88GCDlSZ3Kv4XOl1+HLwZzJ5SdnWJWpirJKF8z9WYEN684bo1fSuotrfXC86L9vkYRWmZ0M5QfvhBog5AsPS59BkYKK6csqSJYpMlvSClNblivKOdAv5HO0plsQ43l32x5thMQ7w8d0GL2/F3985J/iDmrltD/METefsY8QXNwduIYuAD98Y77nNttNpY5ASH9ElCLuBk4FEJ+DcCu2lN16vn67+eoWoySr4+JtMDEn820IvKM04xTIC79I7lNDqF4voBKdkzBRiFy4fh9qODUqP+IhHIsjTR96zYfuujOv2V7GD/1CnGascaB2SzoOE7g+kQK0LTFwAAnLXE+aogLY1X2NRoHaGsMS6RB4x6TULIn5oJgVR6IdE0yJ8KuLoCPvKTwA+4e4reMcc3ApR2oDSa5LeuOBLa+4YQnnJ09ORyEojG5Hw6tmswD8ykLAHVULAmS0m12GFyYIwVoMy9KzTF7Gj4ApljBZsmjoOJC49RmHEcZM2O+4YrLmowR8lUuHCsn0LYcWL4Vq4o8pz8fCgK/L/OmQQfbiNn0FewRgEg1OKfThp6wx58aybKPMlRPxcRTyzVf4AOgnW+8qTHuMQAcVZm+Bou9TgOG25doJyiHtNXr52nh7mLBdf7uXGLFf56i5WCOQTpS8IJK+agrm/acetITBkml4ViGUAutTzRrqDhkqK1Alxuo4wuKn1wgyGlbPvxVM2UktD1651P/6HXflpN1EqUQKdEYHAqGNIocUeYJzkvonqdinKCIyqTghXRLHNgHmaxZZkGkN6n5gx4QWlyempAB9JhB4qMAiL6AiMqiFvXvobjFSES95K/z+ApbhYp8jZ6d8Gz891SfpoJe3j/m4rcUqzX0KW5YmN0d2CHKf53No3Q1o9SpHOS5u5+Yq9UJdwUYI4gXhZjJh9fDD2usWVvcss9SGI7tXlAnZlo78l+kTBjiV6WV18hQjftV5FMifz54SnEwQOlJ7oxhQ2kzsYMRRm4TxLGNztTuJLd+tn3at1zVpPho4PgQYvXx8Gsjdj0+0x3oQClg/3y+mn9MM4cJk9qA7P2SUzfWwL+HL3M7aPHZjW94UpgvuHLNYH7mfL2UT/gZ30awXKLlb2h0AcJls+hb42VAIWk2rsqfkXNDLQku3OziaGSFVzphpsOMSyKX/Mr11aA+0UJQ2olT9++C8/V1BNBtDUUdGCwK8XLrAJISoGbd5cbh/UZQrPHQr+ogkh1fHT8+uGH/AYEmyQEPVOG213kLVpjIxE9P+VvRV2pNNgIsORmSzttUesdCiY0aU2nUuupIeZtbeX8HFFF+jlc6WOe2wrObCQlWxSUXBFPIYEvgFH6vft5OzWimXQ6Yen7GGU42mv8lHPwWXV0CNV46qFZ5NO8Y+QnNkhJOFDEBlifRRnRz6tIlkCzVnlp/jUh9yBDga41dbDxQZuCm1YHU/hzUdBl7jf3eUtBtXVm6VK2CrYJaHOeTbwVWtT+hQy95q55ps2oqtRfhy7smQpZD45tyCL+MQ6fumqRDhgRAZ79JcrvXmIhMe1v2Kd+NpsebO9ygqsmeLgIkrnHQvMo0tpWcEGUL7cMyOdTma33/OLFElDUQr81uKwkEEU/p1pcrlwOBsym2ed9krovx/BWdmGhAOuZfx44stANT7qU3Pz9BLPdWYiEiwDRSdSugR2m61g3NXHnbAH7h93jsFfJ+0BcaB86V4wYU7NleC1Wfa3CRHvH2C9mNYODDJQMdEPgPZLB1O8HiiYGgbRzhaknnDRzYduMJ1I9oxAxFT1FROd4SZqsCI2sDAbsMxp4TM0vtFrBPpxgAHSy+E8LxPim5SXAAX78QO+ctjz1yjPdjyR+G4sa6mTwGk3VNv4NiR3p3ZvdOMfn6t/NqBoKdZ5VHdkz1bTd3m+kUYcOYuBYdrItKy5rNMro80fSc55l8FZRB59RvXsAZrxqCVMephqk5oGWEoT6O87B5pemdP4mxS6NrqP08WDDvd31yz8BO9EfpG4IQSHqsaZmOZLb99NgqykdJq3CEjZDfW0qiGm4DLaoY44W0MR23bTefofkWKFdmExMrV5giAegOw63mYZM4BEkxLT+IzazHi+jsk/z9ndVkrL154OVBDV8D+fO9YN7SS/K/JGz6ducKIQ04/bAkjcsX7i1g50Q73hXOL9frAxQUx0Ksito4BBBhaYQ/aW3OoJYKJb84Aty5Tbw93YuqPHNkOX19cyOpdzt9XgyiNtgg8OpgmI7ctldQWkwmM4g4ocNVvdxiSka8sejuE3/klAb1pMopcXbizKYK8FGByGe2tomNCEtkts36jcenpNODTVYniwiLs2k/bRAKovyc+Nntj7/mDu9N5qJdPCFEkWCTU348Ke5LEwF2vsSvcT3XG2FlNGY+6NhxCMjvHPFtojS3Xq5DuLljLqqjLLpL7xukCYw59g4Yl/diIeda5rtMVlMGKCI33Xlp3puTXGO52WQQ60kkONNcO6XjoxGXg0+dT1T8l0fPe5ypWBItw8Tm3chLIZw0/xCzs0rvEchJ6dVl5L4VXRBJRNqvZB09anDzxATot/8lFfs339LkPlu1128EkmWhiqZxib6zNRQHtQ5b1UoDdPDpXJk2LJRxYcPMWNusY7h/55P6McEfJHpxnyhXfM6x9RMA02VAm1eCJM/hDOxHvin7gdRCFSoWjo8kPNlp7EKZZsTm7Jjf7l7EJmcIOl0SYn+dat+iv5UWiKt0vOJWtEuZWxY2mc0NQ74A6KDvRYnK2bEqD5OKqyqjKCnq8Rd1Eci5AmTOgnXn2vDt25vI9j4iCmQozOP8517gK2SoeaKCP3+t1wt2pUSYqg0i9pU0PS2bc75YHTBpOnbzJjK3WvMvCTu/sw6amwURVIelGBY9PYPF1jMZhhzC5FbIeFWr6Kg6bXGOAsOBouSqtxzCrXMPW55y3m7C/DWJ56hLJ/t2zDiadcGYEHwC855437IjZ4q7cghzeJFWNo0X6+ibCXJnoOZPmBsEUkzHs4sp6I9LLxcXVt68HXZcHnPLnAWt43xmo7ifC55upQquZLBv3dgFP50aHmkX2Sf22Dk8JBsbMQEZAko0A7YPF4hze4vyROqJiui0NuWprIdMX8rKvwFy7j5W+cVEEpntVIDdT2rX+ujWFPO1hTzdLK/ml5rrlud8egrEFHVv1Ec7so8ZlYQCEIY6RXdg8P8D0YwqsfrEg4tT95Bh9oM8X0AUWjQ9NL7d5aUIu9tfOmbxa/2ynqGd4ER3oY5twsBNBJuqdHQKzLIsyn1NfbCEOBITvcX7DkwOz/xeNKcFbshcT77flhqjGwJSd4+l8qOUnEVWhyfo84HVQORCPcc4GiQBwzv89IH4Fp6VqM0heCWE4AthPt3V1NZuqdago/wAh6+ZzA8voX6J49muv/+9twBsG+7HIeUnEsttT/K0KcEiR8CEH3jjAyczcv0AUzKrLj4aPfLVtpaoymg55uTkVy5CFB3V9WPD9gtuQNUoTrPf50Uqyb2qUT33DdM/mWKPAN9f/amVyx2338jEliVBNLA+6QvgrzNE9T4B134n6rE4jvRXl0j65c86cwllbb1H1kzAWZ5BmIKe49wEHUxwDnLai9iRFBDze6iVXuyCAjT7yKaL3YzUw/7cUOvqclvJBol7yKxEQS7pkrE3pI3ruuWLExTWEgTBuGzFxM6m4Jad9Uc956d6So0TQrNc8EKWQVx2OfaFhxMV/kat2Haiv+rhXqd8F0Yk9vsD+9o010lfNHfKgwbeHCiJYA5z/dAqMnUX8gL9bWbrggnrzWXa2TLhLZeas/hk4FJAm5FyxTSAsJl15cAgHMKD7p7aQrrkQtFGhVbD3h+o4EbNweSZb5NlEctCaALQgNg5kjO1SlxxgdDZhgMbbuCdHlReTz3hSgjHfSW9xaKkmXKDaz3iaeI+5UbMQgZa2KJ36a8ywDC7HKtPnkO3vAH/ev3x/7abve7gcBoiwQo8PA3ii7h/Ls0jjkbQCE9QTt6j3lbudiaLAVrHujw0CluuUV/Hk1lHxyUoQCpXULabt0bW6PPOJqbN6RHZBsIPnT3CwPWcMRH/t7ICTHc4EpSUMaqkl4VaLGW5NoP89kOI7aet80sCMCNhdY1VZRLHeU6jrcgwM+piMW8sAgJ7IxT6F7T/uY1p/KrSSgodOpG02EVhkXUV0Ku8ecl6gyjm397wf6LiIuPLiomouw7VgISZZcvNu1QdTfjxMGQTnQxxi5qRpBoA3/D2g5I7TB4ReaduewIQZskXJhAj3Bp+AudsbMYYdKkhl30ECXHbkHFpL3CmcKuXjM1AqCp0QDFwvXhxOJ+nquy/xo/8rOVQ8RT6zdtIH2ZUhyTNLfhIV6V9ovZLTGp63xZJYqbRXIxk+np6wi2COxwPkoOut30e1kocqQkHQwqhg6KU/cfcGDqCRrb3E9m1ZpGccT3BV02MFoqgMhfknNoffcKsape068as7ah50pApA8Y5an9tcn24RZXM3wBD4ChoVAIyKoZeF5Y3aVsUNBEHwJUEBfNuEfpw4yA767gcpxjnVE3m3upBORm0e8m+JU0ugkQ3BRtvjLkvlT0iuwSQUpb/uSiZZ4idyLdPb1g32zk5Oqnj74d3JhpTC+nlYlquLGSmyScMiH6piJwy+BSGAeyt9kXsWSjPxDUaJEQoeGT0/iMRfLSzzJUXWDKVyPCG4omEV4jz4elPgL/BryIDKHlsmYt7XfJrf96prMF7BJSKDz6A58W5PcD6MAKHa5A62r2HZeAuCpC/YKBPlv37Pzjv5JYYNqtgEAFZSPc0gyqIrGlXyl+uYC1acyvK2QXd/C/+XOJC59DqMGtPrZQMcZRPAazGL9uGmfIvkaDpAOW/BqDFXriJdfOFSWfxetOEHCJF9PGiJh7nV3p+3mipcW+iQvfFYpkl330wi5ghEUs4IM058fx0IgXj7sOQXnHNNWOQSW89tKe/C4xWWDRtkq8kDdUikaDXqanZZggyJOorGGd9cyTKWtvcqnWqcSXbDcYlho0OoRobkNroDWuGbhrOn0k8lpKQ4Vj/zLuK7IMaa0/WMF1j2fIdpv/RdNrCF/1KHO5ArOtCuLSEc+9lEOERicUFrCa/MaNhfTGpUQVLyH2kDwrmQLUnQKjg72SyAwuxhlPBeftlkGUkNS3rkPIh+PDl4rqxIrgkQjee9bVEasoftkKdHxZ2dYLRRgXKet+3iRB4a98ODeBo4PRYpX+pkn/BuN8kliltlezKGxN3nQPKOXP1sbGBr3AgFP1oV30eR1eyunCNL5JOPJj86k6EjNfnITgT3kJ4T/9V+aIuMlkaHBv9rsOVysYzlYTVrilNF/2qXIJKsJSpf8kUvnZGr/ZKHEZqrJERSuf2MBnRUPC+pMpSsSr8TQNkGefLDlIBWE05Tcs11fy2rnBf101Pt64P7VQ2kcWs+rBhI/ESDrA66Qy7tPRFOcp+5dQGKaT+GLC5N6bsmJ3n7VPtNSRrf+1wefyaWgKXuQsq/cCcxlhZE3VMtb5iSB3usakNmkN3phWCtqP7I5srrC+i6PX8IaVlUkwpcaPjxJWqeUjzMc8Ojmsi1gil8hU9y/RQZZOQY5T1vJQkPZCeFuF7JlRnivgt16I14sW7PkugjjZweu1mW3/pdeZyZG98qHTXPRdQL09JpKKmM/2+ahykBRCu3DylkWY81yqnQS9865qQ857vfmVqgzJ6mj52hpt5btsHvZ4cKjIih4kUpUjhDgO3KSugk4dyO80QKO8CAvgTcJni66nc2cYMD7XMAWDpYN+7clV4ZHx3lKD5Exm01ATEvYrnupQiHjKFeXZC5OmGYiOx1oF/5lUBXBq7K7gY6QmENuY5f2KURTawEJy0rtGMevgZConkym5Hxyr/+cCXT/tU3wynYkW3HtTdVKkv0S2c+TKmsyVcsWQTz3/uq0fi4n2lfNzuPATBGwOvcpuYK9arq36Gb8IQRM3Gg39zOgr4QrWtHBpVEuJfmyBCmhFNy1/k34UqSh+26MB/fziA/Ye/xZisU3qI8iK+9jIl+6PpB6DwBE/sqOdKJYSJvQTEWAEQjaN/MDrVLLoosJVip5Ignej7RoSsd6agHoa1vf/3C7A/PcJPW3xc6yrFVNFFhmUUvXxB82ZH4O+TvKZ3cSPN12JdRthyOAziIot/Z1IN+le7wQYhih439AtsBV4C7x4pVs75/gqVf12bJKxJ8IZZ2dKPihQVD5Jy42hNmCAdo0KBfMps7cCGiGnpwm4AKLSR6L9gmSV6Mg+pbCwYAAFOa8Y755rTrBXwXKo/+72SvtrK+mfO9w5gcUrg3Fhut8QKTFkYxdsYgoDW6hHMguJOPYaKeWBVQuA4Sfbv+LYreFnzT065xaPB653dYf+Sz6WzSUpwnz5iwAbEoiZ20twazjW82WBGuOhrUfcsltQAkKRedU3a64kjYNlOVuYk9Bl+cE5pW2FkoAzccjnqoN+0EXY5Pkg8t/OSQSI4QorXUGqTvhMFKifGq83gyfc5IraguC8fi+z2NXR4XV2jH/QzjHAnt10IguQSAZ0Q2NbIOoUWAY3oTzZUgmoDbdZRMq3n3iWArpv3+Rq7pfZdGgya53uVu4Zw5xDRvRBeEoeBGX4SJz16kWgMKYTgv3WC3vG9EOFRScqHgoa5v/VRSW6x4saG9Qv0uRiyyG0Nu4j0oPWt7otvLOmK/T9Wd5Gs5rCfMYPkjv2CRXKZJVlg+pU8vhTp4fiTgQ0Jn356JPDUtmFaFdFCdKHBulWIeErKL/R0C51qWfLUhXj/BGv9R+7zvPv3kZz5JBq8y9PWGeWcmFo5F6aOZ6dH/4rfXyH9pLtBXeBguZ6afrpCwTRiyzwO3/zUpPghcds5HI9Wr3svBKZ57To4q+oQeY8CWUIlL395YhPuwuYu97GnOYjwh4bpTV8refLba1myqfCXuDsJXy+NsW3q8v3urTGE2s4cEL7rVPRE8nE3OgXVBjfg9zaxBAxkdZ2Tv7HtIILqXvFybYI8wex+CawrImtd2ueJXSvd0HLAzD9+tN1lrmaGtC2jn9Lsy51gGuVeG6ebxjScruPOtvqO5c4lXC8pM+BgrxmjsRqRamEJ+NJXuiiQzzxf+4hiBCl7C+wRqfoHtcUW6XsiWp+NzKLOMceiNIXHoBxpILN+fsR4uGlIWVnv6oH/s+JHOWUHvRBYwsQUz1Ultw9rVl4RWOUlwCDKxjrvZn2Fc3ft6gLc7GuS+gLseFA//EeRJvvcu2ss72MwhWCXD3sh9DFVZWlF2Ppk9Xax2CRXCbubc0yp8oVAg+0vL5dp5jvtytrCyL58rsjnyay9Ln2mALyFJWSdjL8dOAD8yubCoWQE5uC38tSL4HlrtNWZNRRvkECw4b3XwX3k4vmW1Nf/juH+cp7sBuqdTw5ZepAxJc35IodhQ76g2tJUJmm5L1JU007H/XUCKrJkUqDh0qWZTnFMGp66q3FtJMC9YaKIZdtZ+zHEvxmmbZgq71NLcgWwecjPJHPbUyAKRXvGIAxwNELtk/TGS7luIqUc1Lv668MkpL9zK1UMj/qvxtYe+8vcyX6E/ofQW9zqJoA2eRSXX1n/3+PIDXvHdNaY0zqAK2wZWtU/NKB90Nm7pC5xfRxKRRCLp9P6u6L97IAKKu/ig0GLhWvKBdXxqjC38b8MspPpK/EJ5Pf5eF6vJPeK7ULRtzK2/nDexWofczVhWyb63UR56vDoMpn+64htxXI7DNqe9/x200WaDhlGgz/z3I1a7Kkz/BMBWOw7MUncXyxis6YMw8tTbbfzfCOVsl+LmHaC8P1Yl/EAss67xu3O6Jph8IWGwHIZgaVf+1tydS62eiOmIOkWI+kGqEzUDrnm085iJoi3GsP28u7DP8pCB9Uu2hZmKsX4mUsTRlN0ZaNybAR4r7tXm4MWgyNLdX3SN0jiTxMzZKjFfRzG9W0KwhapG/8/n75P2mv9KV+8gjY2nWziXwrCW/Y76NGkrVq21VWJabiiSE7hdF+/TdOhKIwp2SZv05Buta3yM4tMHIZFo2GZJYseIeNjteMSNUa6578RIBbFgfuitMl6LJuELIdKrEI52h9Lgi7fljfAnVb9JPWtS3+IfDXjdQ2mRk6JM4opyE9SO413bg7LtW/OnscMNsXqR2tcE4IbQ337+W/egy9712sdq91dymTc0M8vxNGaM6UOoeg774u4ZrYpG7iF+boF18+M0h+FP1XCPA89l4QhaoNCDPjwRaEMl1VzA7RHQcOVZUqGeL/kpGHst5OeThZN/9lgfmzkIfugnQAf9Tf72GivB0tp4jWUHv4aq4asdbWc0XhRw3dJofvW+zyDvcNL+in3/rjLkg7dnIjxuQR9bH3jlDca006E/iGLeRdltNJV/mxFKVlG/trb7/Qf/1YH8dDY56Nfx3IqujuAHIz0i2zJS2f2BLRofBfLPWJqdxrekly2cl16C1w4zvnYTNezqlVcOMEiYi/gf1OP3ukS3+n/GGiMFCVyR1p3i37yodldcnbRbl81D/F6wXgpPqnh2Hrc9ZJKv7yy7CMfpdiqcs+QXYv/Gvte6fpvP3CVWCn6j/+n2xOmbcbgniczJrsuh0sBMpXMZRaOpKgTCa45JLQiPHvrSHEuJp1rOwWU3V3AQBOE6LehnLYJj+BwQPL3eMtUyv65DDKUlDs/B2fS9CFO0WeGqfIwoU6fdRLthu0jcREpN/GlO4qOygmAo8/YpLP6zqT1brYzoBdx0SrpWMFBIxGvCDZkebpJ+/lLnnHg/FwCChvVBovoivEzhDKSDmcfbGVN2GTvxoLEk5tFxDvzozhMdsDp4NtwiinF2OjpsEdjEv4KhBRLA3ijDo/1a7sqlh8Do0tcYxSFkwZ7AnT4A+C540AAsKpWMxJAjWYHzI63FWIBlMmawKsDYgBq8pSWEg0jIePM8s9HcFYoznwiVmeHxng82TehfoCgQrLqiV8N86KZQ/Ela7AhBYvhZisHJnoBL4tCDiXSdHUJ03y+cfwtYPT8Z9MneEOZWilQSsr7mCV78V/5fCXNGBIzRs8D6yXwVufSWHglOXexAKiLvxcfHIKHZ7YlVW+wUGkQtRNfzKFhh0qGVvYLf24OOfIdrv9a5l6EmLTnTZRgPFx5UbzH6tMAdwopdSrkvxWIX6KQOLQAvRmbs5Usnyk8bLcHjfAnAcenC8FSWbSNimKgvQ8bK/JJHcJ7PwccRTuSOlNI7HkXDOgLsD/z+M7uhu5XVenAcXzw/5C64FzkjAm0mdoa5nPUEBWIylGjMtnf1cq1gINhPQ5e/LYi6w5pnpD+T8Erhz12zFJn6sZJrC3VMJo7OKchFxF7Z5gVXoRz6gu28WKMKkv9ZRct13nZthWvpsEfiOWaIKMhLfw9N1s5XrFmLTcu2zTv5ToMkPQIc60Zam+oyvH9CRDbF8nUmN09WQ1YUapFCnxX2Tm2/pQLoSIk5ZWIwcCerlM68Bby17CrJHwRQAH+jbR9zQwi3BRGxxB35vVQ7btso7pF6FF0lOhdIO6GGvePfEblHkSvxx5P/KLCbo5wA0XDdcMFsvkL6eMiQ9pFjOU0SyUSEjHMe+P7mboPSf7CLFQ4KsvGMv3kRQS6gFnFRxu2tm16OvlzZwEDy34T48dBf499ERX700xyiIt9vc7tT7yCfhSTgLsuPvzgMmy05ZNKQAY1AW6uA7l7FS2fybWHT/JHBS35WRzdpYSGeKI8llNlwbFQcZ5tOuHi0/qqdpcSf27vhNsjhpDRHTI8pBftAL2sK/P0mdorydYxvekvxhD7BvUqiO4PxOnS8ohpcJLQjYXIloPAQ+I7vWbU9d1jP8UHgKx5X93npzByMJpUyA0qZj0jeILYru7ElJwaRL6nvs00sDiK8nA8CcGNlWT6UY4KFMlptR5akSlVVKxfzyWbRw5pK/TlD4JwM2UvdQxoQEw7ojk6m5TOIK5NPHNL1Zs8VQlMzvKp4xA4cog6zn9jtr52bA5ArBUatCgyoj4zzDBxvPnYJ7U/EFkUKgwF8rCBxuGsZepM1gv6ZGFr3g5uJO3J1fFsNvJdfw78pPsa//9Dp9rMS6JbKubDpckIjKHX3wT2veJLSbYuHxoUPid1SmP2VnVr9/GRHOS0k2Uf3m4+GBmWJdxreElGEu3imAfsQgpQNB1vDmWGF0jQRY9QMn8/JDlCXP5lYDzZtq1peTTa/8otLyYkh/5JC5PDvk3VrDY9mmu88GPtzHNfkEWMAQ7Ef5FheNVQlUz9ZYuyQ7NvPOT2TvxrgwxDvBuVboZES3LgVYdHZ8aiZgLilzu6sB9PvRDg5+6mwUJlo7aA75JL884NOsaxSCfD8qlvi338SgZywSg5TZLcCZ2PxZ1BMtHiBiwEuBP51Mujy5lLnUPxENFOrp7dx+Un1ZJI/h1ZONSQ4Hax71Yad4MDTdSqYvI9XnUF12LUbujgZLmiRhYXY3lypFZOgjFV1kkT5BIhurssCeMzRM41d17fNAhEzdEBK+DqPoVlTO8zViphgQCyd0P7PABAJ6qKZaJ26lGHYAPMdQD6YrGhTcO4vnovFP+JqiLP8awHpWuiiv1np1bYSM+7c5XDMzoVvge21Ay3DShe7x08fKjVombsJU1xClrMRIwgKawCVPrNSg/1Ugf5f6YrwCoPe94nzPFypwsNIgF/CzG1SuQ59yjKuUGqDi1nlRgXiFN+mldY/OJfYKe3pLY0DBsc6p7xyX9wTN7iyaVlItvhMnbK3Lt3E7IzF4Sx7rbPr3KlznTIzmOShoYWwo3KP9hjVFS4Mk3he2NR+5a3Yq40o3GIYy3zxXzUSinQB2mnOUsh0ji5wapmRO1efY26c2ZsUP8Yra9SoRvPY3nl5QIQPxmSaigVOi/n9vF9iEQASxhMJ6iZcXqkTbGJnKWcVlR463KqzClBGnFhpkeD177wM/AtIJqzSKch9wZlK9q4wiYZtlD00GtpHBbhvBd8wDdL1zPHpwuT9SMD/m/fsOSdhfrqtfbo/amKTZDc/+ln8t7SwLWOkIdvWddVU36YZ34eCR/XCyyoqckVnVJRe7tJ26FtNx97b5H8jg7MG5z1fcmtZD1j6M/5pV6uSXkaSdhfmlQXCT/8QvMmaaZHFuAvZoZU8I/9VQViis2PeaT2h119WWgcxC/sZ72d+RfzP5v1rOwIzorChVMsSLGrMvXYyNsD8XJZiht2Svct0pH1R0n8rad8s6ghm4YfbKwKZac2WMDZtKTDVQ8OSFDHr7LkUYKoO8g4AWB6coTGS5yPKMIse/J/rKkSs5o2d4K/7kblLREPV4Bu/4epsbKYiH+8cpe7xRXNogfZyI4CnUmkBKo6SB1F8+N5pqYVFBTt49diUhJ/IEFAumwv/AltZb5+wEoRI5uQemXhQqD2rhxNlPJyNywgwgwg/lLy4yr44ZM+uszdhfl1mojK3Q+9gX8zoOh+8xCP0wZjvUKne6HXpjJMcjfWffDD81yKndtAgX//1mDRK3WdRuzqc9iNgPum5jkUt8L7KpnNlq18v/kML0yLmF1Lbg2Uw+9ksytBocze3QAK4QxAGWuti5P5h+DHhPzxCjvdcOJlgtOImA69pkp2n+h62si7lr9Prv96HfP8dfO4/Fyn9IW/KDeRPx7dwzL1sFzS1qQxR48ubiGRfjM1GYkQ/HVdFrAMqQUCBeIz3ZRyJWPUJcGzn51Z2YGc+QcsFawUAVx90IU/TjdG0LQ5uKYrT0xpoLqgtKKj5OFfJoSaBzv7hxkql42t+bbt06I9CjGm3j8HDXGrkg1KFHbDDSEVt609zOoU1pySwMJ5VCwGtI5yNIT0Y57j8nAx+YgQ5h2NCBeuy+S0C6IlqA1iSAEzAc1+ohWYrUk/xrS2toCzY5jLAaOjTsqmNqQiRDOZwd/vY25w2QTYMYZpxsrcGRgbEWNQhf083iYEjw5b2tNNPigEBEycNpF/gAWaUptolm7sl3TKyKeINShgtRLsYuGRhLiBjBRyRMLWr08YZnTNdQJGpqQY2vesytSISa+RENXQRihvPFVF1OWlNtIkbGg1slFR18L67GXA23K9IJYc+8faAMGBV9M8MasSp42WRzgNv0I3B6qYyOsm35avCzLLFwNqL2gTUhjqGVMOGBltVWLtdmlShAq/a3VQlRDuR2Qr2dmf514Qh8VBDumqVsMWJlU7RVp/M32HG53M9aB/eFRhjqMj77WJBA76FwObVxocCBxx183BKjbDMPI5/pcHpwtI+qMwLLUaYpYiTNZJ2jWgkejsQhvTCuzv/wLpS1xg1W8mLvNKqHkM4fNUeHAXs5nKAogTvnKqm5vUorrFU0JKEjzF4Qfm7sOv22MsTTYocM9EoALmGdJ7nqSyHYiwRlEVFRZiPWrzJO875VcCZKCz1CeCM/bivwQPxiFnAC34EJRBQAarnCA3/zC64p+g3ZB/vjSl7a+DvHIXZLSg6EVXx9cXZHDMLi1E0kTfZAacpmS0pmLrYIDX6qmxthN7lC7YGD7eXjlQDBt/VbvvTcKNaaShR7WnelUxaxyXgSdwaH4mdePO5RRkeAbHX/coREXA9JlgdJD8KHlR3ncrsJcnB53/BLLObuNE97wRgkK3C0qIKha2q/ntfm40YnI+rZ0s0dLwSX/8/bxcqwCgO5IXupUTwlAPhnwMg1fW+Hl6y2iGyXQgLNJnV3Ke7B89TANI9GIkiUBMCxg/HqPW9wo7klME2JOYgzLGFNPB3PedhEHTv8kXfPsnC0SWn4Yh83ayXOSJ6n+TRooGe1NbQfse03AlmlV6XjoTRU+NU1TfBMnmENpCVF0Z93OSvD1D7XJaLLgwYf8MZxLGdRNadWQlCyIpsZIgt8YLnR7VVRCFbtusEB+vI1GlVRhLlWYrXy93ZQOMJbCw9Nao56sd7m5VA7tod5/aQd1bGOpmwrWhbvTyYzwTILqqxKFNazDpl2q5Gcp0bESTdPgcAXMKdjaWfvq3XADBbf+mLcL9V90qU8LtY+koZ2298+ArBfBNB5nKH4AhZ7RHe/PgMits/0ExKdAfYirRcE6xdKmHKnNvew8oA3gN8LSL1ghf6yI+O99i4qdjDe5vC7om4o59MksJUMwF2a4BiFe6lIKxwq/WOCTTYs/2YLEbIQ8loI02lV4aoWSKKADF6buGGcRGXBQfKG2gTfDWw7n6JOo6WXfJgxZccmCanaxNwyf4syAANCajjXPXs5SxHCAMok3xJW8HmF2keLUicCe+5WbxNnSVAaeLAryc4IoEbz5fuSy0/C3iJf2QzKbsOCeGOjUBiKkODb/QcqIJG259HYEi7knSnCIB0+gGoLUNOBhfqH2LcQjO5qWx71t7EKUqJ8MhTdhk8nT1wcxx2OJoBrnBSj+qrVq5EE/mgor69+GVyjp2TzoX4lamcCW2F/1UfAv627+X1QmdR0O8rp1tt4sZZDtRVoRJKDXNOKXIwva5U1ajJoFctD+T0PGFOKKBoJNEs4IWlgCWvDFNR7adad3JlFOXGBg1JrjevTp19tTz8aYMnnnqzncXXtJ/IJB5EzGWgL1jpBAkeAbAjKYXuuYNfebLcMtxBGtVlXWBeDid6VvmqYLCRldcgnE6fjSeFQkbivzoSb7rFQ8KzNBFlQm4c+xLW2lLAmcZhRBDlVYjEoDQf0m8IST0fwMDMpRBc0e2l9Z2qHfZ7yJSeYabocjlfytACt0YY6n1PQqqO4y0M1Im3Hrj55684v/D2tEJD3l5ZhyMgttXS5z8R6Iysnp8wavRNDp8Bw9v9LN+Sh1D+TeeRjdWpaixOrlaEVyRI+fIDAUWQhTXzOfItMOCFtwh8qPllDPzDgYdbwCh2qls1WcUSdLgNlt/yfyzYF1cIC6zFlaNLao4unxUF/gEQ1gWjtxK+91pXkpY7pt55qJm65Z5XQZI3tclYVKIh5QQphhy5kn2RRFaVS6qcV89cJNOv2K3396x4JngJSKCIs2rCUerYz4eaQJ9vGTDky0J1l+4ZNIa60yKvChwm8xzz4PY+i0DdgwEyyDK4BmBGkllTEIlkMhFCphyWKGU59jd3xplQtCICibozvmdMdM6zJet7IDl5wonWqEA1YNgtL6ytsI/hDULGU3j1y4MZUee4mdSGf7V/6j0nLoSzsjgw4YIRr68IpU80Gi3NiHJtWc+P21/EsfXpwMUKGMURD2nkV1dESnjoHekZfYNMSL9YBw9tRBXlA1ZLpoyElO7o3f+DW4Bk1CNjtNU+ZdePJmKxuXQ8j3OLMft5SWEH3b0+8NzDCb8IvR3JpLbcHJJ5IoBHCXYAVFtjwvaSwkDSStCDVVJuR0dd6cDLRzh1LfsJKVTZreHQ160JTLTECmi81llVNSyUwJPicr1tReprIoBUMkftZKgUtsawQvIeonLJuUOqLTfrLJh10RhN7PGUEtTsqpOkCDqMaYlJHNVgZxuOYQVlEOkXti6GGosL7UNadIqcZXfUUw3j+EFoi4PfJOkO+R2q7NmdKEmRV8MmoeEM1fOhbqCD/aYzUvQuMwMjhOU8gk1YBz1XefC/rC1T1Bf0tYclVf+bUzyidllX4cZAHwXoeMXGL7AdSkuzsOlOt0TEmUgRwIqxKsN3M6OQKen79+zssRLwkabi97gDg621bHAWJjMgkx0uvWjXPQKndleJKunKje6MMlBaCM2fSckelbAqDTrpkJ5S1wyOhv1rD8GZqQo1eWZO48T3ma4tddmZQPHoMiqRcktHvPBpNj7/wsq0eCKmWB9O1dTvSvQQq6P6P6CFrmmL5L1J0kFUEh+UaSNgPg1GY3IJB7BUzc7D1vp0rTSjbLB4im/GV3yOoO+7FTTH8hqEZeUKGIkoA7kQtICfrhmpP4pgVYh+kMbf1UNukhkv6iegao7uz/8ji7MKgJNIY2pd2lCD/TG0n2bNDt/OFDKjzwcGHNlBBPmp9Kn/KOm49KNQeVH4E9X5mm+TJnv1EANj8ZkIEp+2FOXXOQE3w5MInIfBZwG+eO3uAueV4qgfCS6mDQsE+ZU0ZZ1EWGlABTDOrxk+k/5FGJQMG8ebpFOQRIOY//L1iVjjYsgxahNmiDnYbddlR/IrsrFH6whsi8SFxTcRbOZqtsT47qExY9/59fAL6lTGVU+zkQpwMRe+Xu7e9WoiZZ1W4HFg8ZDiUdHITN9obYdDEXQWk0k8pFuxCZMYsNbkvgRNP/1ie8/NBdKJY1DVOqNajd1M95V92gUjxNxNoBJq6My2t4q9LmeohG93e86076BJv0KGWMBjSRpr+RvBHYaHrqAyah/9VzFy+8yJ9+kvsBZk3I/vJ9exoAkUfTpNPfAPH/UfDlkDb+WgESQ7xugraxiR1BeXAJw6/8DqGXxy3nzP4lvDLmjEFMCm5w38iV6/Va+YpnQ4T0jREd5RBx+caJKKh5m2Pwd5FJzFvw2++rv7U1rdvtrC1jSFbJANBknx+PMUxG8V/Skk0uwQ+TeBJTbT/ThLfBGXQkSNs+vRlgCmwG6+yOpJ7IlAulQVBGDTYUm9VtfsZ5f8algFShaa7irHTT8d56Nm/Xwb+4OBDnnPTaUQArrJkwK5MDrTDtZhU1QNGV+5LKUGlxIRsp8LdJXHZBVLxExqDSBuP+D/T2QFxmTGZCO+gQnZcqwbtKLe9oqrK5D2GpICzJ01LAC3p4aAzHiAM2kCkx0+kxz+2KlZuuA0IoSw8P1ljIQDHzg3NVAtoPHN2xQ0GiJExvicymwwn/z0/yNftklDdNkz0kCepcFVIKUHRKSroUQ+dBTEcqDNVHTthkxX6B45tudamrZTGwJuLK1jL44LjLIhcxz0/gl79LqWnl+rqtamJCEAU4ObuFz5wLac44klOT4AJioMCHoFwbVMLlx4HzmXWJ+0rXpHF8Ru9YGl3B45D9o09Zl7vQUdCvgKwmAr9Cch8wGagcoNI7tb8HPXUwmbikLWUh620zBNlLQh9AkvU4RIyYsZSDZgbbekWLyUwRJqfgBoLqSSwilmNZmxfTNdIeFtQ3tXBbbWFhG6K+v2hWTwlf2ZJBp5YmTJmH+ghNz4pKeZb4VhGRUGXKmehZUpXwaBXK4JKrJ9mZyxEn8/Z1LI0ISz0nkKMRgh9lca3NPwsfZ8HLxZQ9MdyUP+uGimTi4FPnINs194W+x9/9H940qLNkFZSkKvExbvbK9XNBpElzaA+qoKulu9gTI+5RK5CDhL6sM+e3G2aE0qMVP5YMsqw3Kv9Zs5dNTlvL/q7/CfhFH0JzMJyoqHrIfR0ZESpcEtC/LW2K5tXsOVf++9jZLzaHZPPA6o79Rk9U2HYkEBsqvfof5gRubmYzLkebJ9XwGev3RzSy04D0YHb7d3jDo903CrzYshEb5LB4TcT7S0crzwkntKjUgCP2Dxw7zsKHIlxprWDIO+uvcrCEZnsBtpyqYtCGDRhuz96FbV2PALIOFCWuTvhemdOQPb5SuOYHPecF07zuMrnLCbpUBKGuFb2RmIwpDhCNuBQM7zTaqI5BaVh0XCjIatV0+RpSfbTA/ZFoy4cumGN7/aVhgCz7PfqGLj/UCqq2PmS7V5HskUNzQ3ERA4Wnp1DdPD9POdbKzcmrmtiFms0VPd5nHju/8E4uwjPcCdE+H25W/4Pt0cMs7FvBpbR3hU6WWJ3p1CduMocM+LzEP3ktlr8Otz1H5IO03g9S28kMRr5nvk28Rny49zoQ9XuDiaF1Odlf1srN3A6h4y8MeZoX5St7czrieATF9pCnlXnU/JLatYPTBaSk/MAxt9w+ljIIv5c1yQ/KEtYgAq0oT4eACVf8HbuoSDA62U5GVUMkC1OnrDUvrXdT2tyksJYFuljh0r0zulN8imREVixX2hLS4rkF0MHud2j+mGKaTxxkig9xTgvSzjTA5Z4Imbp1Ixt2nHUvWfSx0bA3IpztMMdz0nt4+Ehs1/TwegwnjCJD5MHRmCtBEz0RHSZTRWmLugH4kpGeXZBBetZdxKsAlpZFLHSjQzI4tebOFkOI5C1bq5yhN4Qy79ELjFpyqQBruzWAEYGuJ7/yzlMfH2RfyOGt3FT6kGXUlx6aN6gWUCLFn/2XdnqC84p6EbA1o1wMcWTKVEpylqssuIbRK7iKFQQlLIlfnWgWy5+cxfq1bq1GsR3njJEZ8gHRmL9okRa4okLvqUyr/ESuV2l+dxvJSI+1+3SvDrBuFqLNZfWnXT/ZKEz7UXnQKbAxUdthsEBM++kWWA0MsTcfqkOAjmhOihyp34fluQNRf07WDOt63ZN9mpjvtbk/X+iMTXRYUbwYaeQgRJZNrM3sOv5id+lyKl3oSqOPBZZKFNwfgPqrOwzT3LzSSTY2UDL9usQRWTDoiiBcz1xQ0AYFf9sgyWp2CcNMAml9H9N7FZD1PASTPIRbAbscJvKZCyrzTYI1xbElWEU+eugoQyxuX1FxIgqUQIBku+9jLyp32nVbUDsWTpZOu4Z83unMuky6vDN8W2uT2rL56F4kaGpu/Qq83wjj0jJRvVqnpchXGLf3SbEA0mqie8A02zhaZC3HLI3PDxqpwLwWrtT6IQpSNEm4CsmxdjKAvRpr7G9d2XqvJ9J0dWI7P9Sh/JWjZ/0vLmfU0NpGJh8ZwMAghYVmNIeN3zKAVyep0cId0zxLBSKSgUO6A1UVVhjeTKgF7ajmxgTFdVu3I+qh2/avqlREXUZc92btCn7RXDp/TAasb3ZYN3DjcpME4RH6FL/KX6Uwn9Nm29E9IfSMLuB4asqsT9+FUTnD7y2ax8ITR1rdSpg9U3Luzmmo291PhIcuNH7LawHm6i0XdV47OmnTEbUToXiwWC04S4YXgjfS6w4RbX6PXKbs4TtkJU9l2+Ps+uZ5+FOFj0WbXKhx1MQUcyUuwc2Eg9JSp22L5M1jAP0M9P3ygwbs5IQlY7DZqONZAWwOknIrLWw8FLUj9wcl6c+dSdzojUb1zyTplMXoLGOqMFERgFhYLFyJ+wgUURtVTgP2AuqsAdNJ+UESYSkJZs3G95YapwuVG/OcJyoURu0QblsniEMRGc12Tvj+CI+Kc/Eq78G93LNTEfRIPILvKFlAMAvDA5vzhw+dGEdaZRVU/wzNqbuhBtj9cn2XR13nnLuyk/RWQi7pb81TEoBGzIcR21ONDRbndZHXlN68ahs/0n36WItSb1dNFAml0HJveDgfS7jBrTgCugm7ri9AMkFajQWC2+yK0D9Vyc1hbKYtvXRadMZlfJg5BmL9ctjCAHXINYu3U7GBiiaBmwd0AXz5x6JJZqXuNlfQTCsDJ/sjNq3+M5YKoGuSUGWpYmqZXDC0vg+/SVBa4gW3IrGmnwplJALp51Py7RkmcN1JIfxF+MsPyl/NDihb2ArvsFfw7e5ziP3n7fMFlMbECflJMRzPJQQ75HZy+vyB9adiSwt+xd6mAoh8OZak3jKOthLnVE0t4WLMXp7i4iAer3yYh9pl/xap8sU9NxGkWUM9iEV6E5T1hJSffCf8S3SyhNEdgSXaZmeNBHvE4en11xQ5LJKVF8L8tF0IAFySWozkB92hgf4cd0cT1srq549e5XxgRIQ2+Fi3XpyuH0n1FJhMkWaMhQjLbocxn6DoAo8AVqlJ3VdXFBie5XTcjiCWhMJsWvswcCEMlapbzr9VjRDMsRSEcFPgkbC7G/b2XFT+DlnOSetrSGncJeZ/B7ppcjyi24UCto0PqT/B8F+/2JLHPr+ZVBFrnA0JCXq/4G+ziTqCUJdAum6r/nuJ/dZE8hdgxV+GRNNW4953M6Tt9cpNWL4EJ2LT1APexbpX1oERO7MBy4/x3pIqK+YKIYZ4Md37TJzaZJdIsizgWqiOgUzGx/NFFjmcTwVCuNr2YszPDF2OGDgCrYbDpGQOrUCPnR/8UCfXWu88IY2FB3DdxRRbd6QIgviKNl2nTswcdD5bv71GBtT4xIny657XlLbKhdd93iVI+zGHHVJM9IVbkGu9m9v62QYC77+aqQgu3a6MmqBIVGoX78NGAaJW7w8QiP3AqTPjGdS531UANpo4uzLOBhHRmCoHUZAeK0GQyzxzCVk46j7azeoZw1f66lZbuDGZ/7PKg0c78FU/sf9N6AmReunSPFSbQPdsaV/m7OJTjBaSIlMT+11RL/Er7v/kQQHylIAOq7lIYLmjmSpj73XgnGFsHXx+lIAgTwWOzMkSlM9uQps3ubQ3rUbEWIOEkMUdDaeuCKsS/T8dAqpwJfvxFTlndfFXBbvyOZedYIFAXzdMM0WMglcO7XidtnhE3/dsYYE23QkI5lRBbAt1j+jwH1yEpr/NlFXYQSQXhi45qwiRJ/FFAB1iRd6Nm9y6HUPfZDlvCMxqxmy8itc3kzXMKCFt91PA1o6KJUA2X1wBZR0HZPdmtSlmtUu3/B4pholbo0cobWp4exa/XIBbTEmTaK0NR7rYqp1icfMvnWd7qPOuPCdznJnzRb5VVdyqx5Qto1s/FZyLKeNlzHP2ggzsEz0l/N940SCE7jk5WBRz7vszGOvpuONvE0iz7my25hPIp1hC11c+dId8mcsuGObaFOvg+TLoCGY3nQtj7mSPHncsZ5swNBuqfxYCMBjbyRjeOcdIoLw/tUUn8NzIf/D4vZEs1uDm7U+Ea3vgjM+xUvmMAy5YA6YEMxXNQjdHiWJujE+umukpIUprUWYA/vQVzUrKZGHzc2FXkxIOKm+f8Ai50Q/5qyaPMZGm24g3f7zn0Fz/V4bt5VTZx0OmqI/w5CgpH7vncwDB5ihUN6mA+rQ8YQVC/MZw06eccaVg4a3me1dXovDRd5SwRWfK08I/OthcGKvGsUGQZijVQ+OYYvN5Fbv7w+6QZHSojOu2zQhn2F8tWu8rr0V5IInKBU9iIFcFC0mR8yIthRcTTp+zvJaP+SG5J6D/G000vMptCrwZ5S1hg3+4qvZSbNhAWoWm/HEyTqtsjPbFdNEgHXG4vidPZEfgcwSnVxq303OMB99awjcFknYVKfDCd/3UXOcRvsk7vzCmWY3Y3B0T0g4qYnpAy3kPeRZ4khooI00EEU8VxApcq3OmzSI8RNVF/d7SEWGUmPIr5/oBZ5AsMNOw9CO8SimF/YUYgFopC2hU+ignEDUE1m4HcM77KSN1FORF7bFPbkl3k9dh0+MDZyPgI0r2JfIj7TzZsthYPg40Mj0I2L548qAlpfvVXdErU/QrrXpmKteGCdhcS0oKojQqfcrx9HarDSd1qP4prXE0BY5DF2gwMPSUxBJkez4DUv00r/aK7/0Z2tpfoCreZMqP2EFZzr3t3GlxJrrhDMZ23zLwqOIN9FlfGpVuC56Kozbn4hacVE+TX7n+FdPm0SgzqbMVsdZniC2WhtQsJ4hkGc0eR5cBnMA+7cIW3hY/PSZLrIxLGPJACbymKOpwhevYYz9sP0Bs8uIwkfGts6dhgxziJVA/wBloz7W220rerA5txYKC7C9zOj9Hqd2bXcLTcwjzSK39xdYfT4aCGDEfEo5KVhb3M6TGhecUa3ZwL/AHTriRIACL4PhKdtlwpUDc1Tt9Y1MuFq3ZQARVjpOpiVoTPvD/ousAiJ88/dgsbaBcOinagph737BNAnuwIOUi1SRcRDb3Y9AiJytxgS/4nHkNPaEcLqmQKmMx6vE+pLAnU4HJw4ma/24OWWr3xAyWtGDwwkQ4HjnnCFnuKFdchojih3xCO9xV1xxIaau2ZVhkyDArQrWPGhHR7btuUnMJ8+KBRMAMoebNcq9oazqWJJT3AOTyrAJBbsxMDcrnBcNwamJgpcp2RVKeLkg6MjxFZMynnkMyhcUiWMm2NVuYSharsXcYTI/NARRHYAlhn1H1b6CbCBJO11bcl5VtE/d/5jTpCnSo2aIx0FPWL8PIZZOXmfuI/RFTCwwTTm7qNbAGAj/ntiRlKVtZfbB2p9lVGw84GNo2JEqNdyNeElJ0+qv04mFnCbpX6ZS8/1jkYabZ4jZCbdljnAXubpjoC0/Nu4R7mTWdT/VFc6/ZnFpP/QSI40T4nQvzxF5CucuE08TmjFmjLlbuUvbzxyL8cJaDt5NG/iRnEXfk8VVScDjyJi2Y/xnz/lttSL06tqnZEM15jysCTG9IRsRuUByYACeYuIkhcB1JYclUiGj56pWgSSqyLaFjx5oaEOVlALtmm/9xFjiKAelO6Tgkj5iEWZ/dx3Ax+fva6/qwWMn4vgl+FLtAXYVoGFZCVWsMdHU7x/glOtyIS13J4XxW2j5RVa/Tq+69cNvbo7HVfEudrvZx5M0gqFVKVtu2jm040fngvnMHEUy7g08Ro1SGyBCywLsknAAO4mss6L3VW8qiRMNkf/9mNoapl2g224DxM9+Wd8p+c+yp7EHKrGKPFtogu+5Ynzmn91HzQVTkO+bFCkJn/c9TSKEnz3YduuPgtNT5VrJNA5XAeceKXtCPZk2aTxsgmlP/R6ES5YlWiCHHbSxHcIW+GuFsH2Ml1j52JC4+Dxtul04TMVx5kY5cMwT4/6vtdQKWHfmcUq211V6PsT+nAVl5hUeS5WQg3Q3c1U3UrPG+frFE1UcKPcskZ2EJb6LKE+M8OBAipFITmBW+4HCygWN6vaDFTq8BJ/PJ+sMkxA70nbkf1LJg8KGQ9pSCPT10sxUCO+fOwLG8+9OUfRWh9CH+pm8ijVLKl+YHGTZ2uq3jBm9KYZ9LV3TyFq7SH5BwQfJ/shoCFMX3Smpwqq7k+eBnRz6xfFHRoml0ljaRysCpDrmu1m69jP9jejrNav6SvqtaIlmPTK4g70zYllEuxxcVcpa6Zfe5sUTuHRquxtGLi9ohLlyci7iiFGnFaHsFle6kqsVNuq2kn4RQbaOIf9lnRqW+FhMvrvQ3/AP/XQEXtoBEj74YD1Z9+xV5JJsaJWrMb/SewypahTpKTl2RTwLvjSlCfICSsGG64U5ujrGJnCOGlJ9PHV7FkA0GpWyOzhaQH1tKLrNzq9ahTpnTCpwC99m8+YHdeqlzKPDSBaYsP1Bmpd0ypymYnrYTkOQiQkwLFWqxiqtJrAfGk0CZj6MTPdPn8KiiCb0LABVnUuPwJ1Mv1zFwvsDNptV30++VL+4NY0rF6uLPLk4pyybMyes1oGW7qWIQU6f9jPiY6OmRsD1npR1X9LkQOS4pdRluA+Bd4ozCPepUXQ1Tht2fLR/c1aGAE6HCl2bJ2UoAQNBO5RA4seZUsil8yL7qet5sg0d/CeqYgYqPxgyxlSAoCZhd9qhfNdybZTvJBYnYWj0TNYzY2L6Cg6CWWp/SIZ6vS7XhfJzHL1L5FRNd0KeBg3ubs6M6TOrmzNwH87BTjT/Nn6czAbPXoqk8AQ+faWua7FGFkfFOgOqL9phHKMF0TwavICEdvoX2e8TYWYzcYkgp7QJRJSejveuGtnXeci3n2Llz8CWooOLEPBIWihQhrz13cSdOXXTGPOqlkf9xP09FtjnCYWth9362J+djO2VPHANPKmBACZbxk7q82gIGAG/D2CF/GwttAYCvVuHfObbL1Dmo7XFVX7+hpvvkf7FCPyV5zC8pGApnq+aeeKKfsu3X91euVvbh+wSo/hIXneXKmmECGUpm9aaffyB7jIa0S5exs4v+Ihv+Awb0lBTCqFQEnpI9V6i3zFMU10owZI9c1QEeWlExdIn19kKo8PoizON5sEHzIGArUOaFiLD3hkdeByGUur02ZrTseq3wDqgOFLo3AVLvXqZV3FuuH7Vhm+CiQwZsjRQgGQvdXxYSFS3BzJ4/1UaxZh1MZW7OV9KvzFgpih9EM+DWqshgXeGsnNlx05zZ+dpXaKt/vbBgCLsKYEPN7N+hrsPhsMrSoKKuyw8JDmgdjiClRtcjppw9yWuzwzseJBGAO9AzSFf9LIBzVpjkgg9MpZ+X0CIlOzIAorv3au68/oM/4hXu6RJh06lkEnKjm/akgRmZiwnA8Ab5Sfi7farFKck85TcB1uSS7gT8C/OWuN4NPLw9MpkyLECF8FvFUAs+h32fOVzJ3m+K1lpzyJ1n5sBXqdFLapdAV9jFdnKZtXUFxjCr2HEjPSMSH2ldoug92e8tQ2wjNSrmR3xBKOW8W3LX63ukzjR4+1Q0v/w3q3yXfFKHOl6J9PLROs9TcV6I9E13kwPRRY+GRjMD9Dy0N8whlwVhqvyKImC7OzVNCSAxaSbEmABjZRI/ld4wbpVwIU+Idrs0SYpTkf/OSNZsqsorPeNrpgkYuZEJ4LRhW582cE/eQMvPIsMx9fwX5kbcV9S/4xueg+mfJLQ58AvwUij5NpeQ4UADm1hoQtuMCap7qIdDYkyMYNgTiUfRsW3BHXqhkC+Rh0yfNV/SyWRZ9RVMyzQO1hAlQ4+sUyQebw9O3/jKIWeAWmAeSVHt1+54jsDNjqSrTxsvOg9T9eSCC4+Dvead8ZbUASQMEnnG7jZ2BGwGEzybRsEwKsKrbQFxrv4WFCI3tI/+/UQBoc+vONPBkUZu2Zt/vf0MJkAKnLq7qTwMM+ZJ2T/foyot1BhYvu3XrY9KcOU5xBs8suJ/6A4GIhpBz1HhgpH0uSyLnsYyaNQu3ifTYQWjxn+VLaqb1S4RAM7r+PqTJiColn3a63YswX3/wJVbUIZLJEZYC+0MLmW2h4CFIPwOFLbuZ0dhbXu/W2Z7oJMyWm3SeDAxPDA8s5kxLzHLAgwYVtcSljXbYU56XQC0f1zChxowK4thH7JDjT490qpNnyk6o9fSXvVernjbOaqbY7tzB/o5z13uKcXsOQFDI17/eTrpa2B86E6xd2rXdrrX8w4mAashGyt7kaUtuUA0khk4q6EBaDJ6+JOL2BwaypbogXBBkKef1Qsa4Eqp/R+9TR+nrctOOpxv10DW1Di6AbQ1q/AIiOz5IRY7VaZ9GoBf9vicPjdutl8hrUA5JWGWNTjpL9Nu1dLr0rt+Fxz3LSLLXzoQVYU9nMp0GBtIoJPDss32GpTwaGb9Qzl7bXyCXcnUqCdSPMzq3v3BBpipptfU/K1O3kLYS+68LnWoT9s6ml5Witt5QWhzDkpXLBUW8XowujRUOCmLgBt7mXt6E/+lqfwLN8BdOlGXgTUy+78KtjWAoJh3UmPsH3UGk5PziCBAbcrqIvH4mOtT8VTz2q8O5AV88QaEiVvHkyy8UjS+Mc5X0G5y4lr3uZBfZIeXzEj0v1nQkRVR5qwD0vO4rfq7NN3N006g2v8UenamzSfo2xB8VzWBmYJ+R0UruHmiFW3qMTB0erMavZQgHv1Zk1XLLbNl3gWF4/VXVPkH1q5/RC1DB7WCsky301t6y9yPtqbH5vQI96Pd1W9l00HPHE7qRh692Te+iqKwrZhRReVk5BeWYCywKhsZ81UBf4lzG/nKCc3BRDoD0UsAFQTf2diM6hEZqhKbq6iKuKAqYYhij01mL/mFt5yYvZ7UTJuOUU6IYl2LqsbI8B8Xi07qAtAs4Y5cbN7PM+Nkuzg5FMMWH3QyM7N+I5YWs4tnrE+Yz83KAH3LZF2FWAgseD4v6TQnCRc+NbzbTVWSvWiWQ8sLuL2tkn+YCaB+o2q3AOD97XwejvrXUWPVv4I7nMd1qqldZLVs/fWIev6UVvQksWjUHS6VaXyK/yhOEpkpIp/bzl20uYayhn+sdNa8jDF6vM+fQqpojq9VWNTkc6LDqQDxAs9yJBqtuSd42MDL2NNjJS35fPj6NuLoolbI5x9u+RcZUoWWGPHGaMpZoLE/nih+AYsRc/iMt0/toRSeK4uiyhAuXxzH0zvfljD6NDj4u5eqv3+bMdXCPOXq5TqSmRlDTUds/u7HVmksV1WH9AyasxiRqO/qLDSP5gFTYA4KGWUZ7nbF33qq292HxMlrU4ALo56nqIyD6ufulQ6HsL5LVEDjPf+6X1Kw4DOrU0co4LMSTJbNyncyIo7z0GgsMQlUu2nTxpWL3L2ZNrIN9E8L9Fft8OE5g1iRf6i+p5uguD+wOHiOObUqhNk6NmCwlrV5plnPOzzkXTwE1AZxXlk80smdRgbillVnEYJjbjSSTzyZcBMpO+Z0joKpFblTa4Ftz4vzSSTiH6qGtn3uVgD7G6JR1Lcw5BfhHQKsaauoah5vwTHRITVx7G18rr2fX5BZdqzc2ScLBEQQGQ+Bn2OhUlDH0rlEpiixL4BWfERwevad1YvOrN7zLsekpdKGEMfzA5rgA8MWJtY7A99Yh+Sq7wR+c6WKJ+tkBuyRhQGepO9ntmYY7jTWDPIlSqMDdkEQnCdmKiUsuQSPdzfF0GbX3JqonDIGZa7ywT3UG//c/FF1Q3XR2WLKZMYwS/dUNY4kvdMiuMvqszUJSo7EJaKqFXeA5F8mOaS04KFu9Wr1w+F0kcM0VuFOL9+Gme4MrGOOxhLfcYQD7KyyDmbwO5TRaN7ARkmE3xuA5Y+VUTYd1Y1qDUyctaOueF7JC912QQV/2kpP2o3gR1pqyr0AGdlwvIdMbCpKMVbIZxzEbHyvdX5YLA8aOrZ6FrtrzDHQ3EPzP5ZeNxAhgxuxIUh/d1A4SnrVDXrwKtsGvEissPWN0+AJa4kQTe0viQkSMsqrXuoRvigtpgmaH63m8SHA0/vmhjsvEWIvvPRyystks0ZjND7DRPd9Jx446ofTcK8T4cSuMnO9MWxk1xPg0TWpzd2iEeLBvc2ZqP/tdL06OxlWFdP/W/ATPm+EDx8rt+S20qztrFVzHomQWxMzm4aPKSN6ROb/Xp8HbmdIKSGpeDuB8mGc43fFj1EYUTxThnbIUn1JnGoPU0slHwLFblmT+PbbwZargUcO0PcHEAWAwmjS045viOndk5mDf3MUTRpsGXJyBi41X+2TfLZO0Wn1UeUpPT5rebOZD0Uo5xHkH/1wOJyeZnlZttQLE44owwtGKFVL3jvFvZ+3HwdBreg0EQ5qTFZd7Jm2H18O/LTBSJuaJAkUABYB/iJvUUJOY46sSMgS/PcUQU+aOjMdXdNnq4bIvqiYLA/YhtuQn4wA3iY3WmiyQOy9KO/Vpnd+WfZlBTUd6oLBHrcbE5xRoZcVa2VeHuuWkaycCXTYMAG55x4MxOdm/WjxbZMmGhJY5zHMweuJTCknudPm6o/Rf8vgEM8DsrQrKbXdY/xDpvuwbUFqE2jpE/iXZ/mRZFgP+rFq59G4P+ztSMwDkQk+kbEfSH6x4izZrRGfC2Xtja15jdvKPqZtWgJZv3OeniqmfUCDRP5MIIz4osGOAEmPJ8kSGqema5aJUiET6iriZop0740sWypNJTUou4As8H0t3jZQlJV1pG6+xEvvaRf+VwTTgwIpiEoFteh7tLaqoKjirYr08tmAGUp7DFbbfakmyesZzMZ62JtEihqn/wYOcEKVzdV7R6XO2ejhLha1FKbN4us4r4rJdj0Wy7FmsE08Cge/kfO/0OphMcApJMyhXmwLXne0ibp9z18gPVDh3YqNRhJzp38YEJk384dr3P3ytmU/h8l7+fwQJJ4LGPlnlIzuBXCMcK9OS0oQnPOsjL6o7tex8McQqMhuiD8af5AfTWIQ9FlABr8RjiJV8bYdaYlMhxvsy8XcNGyyaZ1Eyae7q9rVKKkj1OzYlOGYMPW4tdM024Wwvskl6z2X+4jtZvwHmz2HFJJv+l9Qtnh4k/VDLJyCkFcG3jhcbSP/cko27tzX3MSSHLE1AgnIHQOU5Y9WpaA47n8/urtnRZlch96mIIiauOi3xLLHRUxGMDELPRK8lG79gWHeyF1/gx+Gt2PNvdKOo7H9NrWicg/oA/raNKvB/75aXAhaDi+znax8foM4u1DXSQSljbkbKYFxKIbBLtja7W3m2pXkaZtpujYgPfgk5/U2s+2My4FXThVjI5UiENgUtU26TyLn5apnm/hQI4uvDYgFQXcQnZKEL3CqG22aAcYam4vKswncEMAvX8Y9RhHs1h05v+Be/Bq2mBWo5ZXcIaNHnSFQGezOO3rgnwF+l/QkZmpDMm6h3IHV1ghzZuu4koJGAkQcErgnEGCpP5KS5QFChpJhlykPKDoppbsBmauXcVnwLUiCusq8Lc2O283jpOllK+FXTyhDl++9lUEeHeudzZp4lRvKaItqsqAKyojxSq5ct0e3Bc52A3zk7r3ZBafQNDmnQs0MSaDVsL3JFZ9BL18Ma86znAPSWz/hXs4Srm8qPIeMInWWKAw1QYi8sh7Jh3SU0u1QEfoSkUpMOIlHlr17ur+ARfVEq4v2SxjbGzdwMA3ffST4E31y6cni7B8lAQZdfLC24VROsd7pem7vnrnlQjnHhCJjfbHAUCxDuLMOh1kvewN+4iZVI6TIZrn8Z7MvHdYkQRIEOAbwB6dRWWx1RLYwN9xCUr6F3y1fcs4FDYFnWhoxO9R7vhM5vbNEPBNwey01N/MPH8iY1VJEmiTL+0qstDZjxMnJafo2J1WG18cq5ZlItGSFOZiC9y7FldfdRpsdAAbIqiFbAHIhV7K7q2aRqlc+U1zv/wK71VY+Lo4hyWefoTOVy5K2TkTF7PGTSwSjS272cATggde40G9by/HWe4h2jIHLiRRlIcAicJczLcZr8nNIMNtO1ypKvthPioyWnf7HnnTUM53dyaQ0FvxxH9LJ9Zayv+dIPR9QCc7vIxDnP9C19by60OfL07U1F5YBE+/GhQl1U67oSogpvlkbPb1PGqJDQEj8ZGQxLl6PMOpqWEJw0wr8IXe8NVlCxEGPOf+/s1FKMq6zus4tFe/wGry332I9kg5tOAU1rUWzhvR/oD26xMhw3oUoe/lmIrOrxlNcxt0zVh7E7jLAbmq5hURwcAt/dugsBlXUDxGW+KyrhTCT38hSqZGEvT4wz0JhDhcGe+olYDc9D/mSSHFRTHw6UGj48ky9/FVqfgW+FAM4EpnlAVCK6PfC2VZnJy/lBWlufa8eJi03N+8hig9BUSgfKlG4Ja9MoOmAWvYqAD5zP+kCOYuCowQU+S8CTSts/CHDU+u+c7qo74ragxsWagdQA1bC6GbK+7RHEexz7Bp8JEavT1ZmUBD+y/q0EwFSJTtQRYKkPISUUTNcPIq0wSw7swsW/rZbSmEST7juHAEfbx6Ua7lFkrLKVsxSSvKCRnkDt7xx1OMoxJmsldt5CsDRFNcbJUpfpg4OYUZWWjA7MEujqyJwtRmWt9Dg6howAMtPh+h3r5sfnPI3irjiqxFXPa08LuE/P2A9Mviwj+mIapo4HGGXh31cF7LGMKpqlV+FRMXNpNFH7nSHVvSxPFFZTybDpiOQmq6PxdiKzsAxURhfk2SD9iqrQYBIT1nVDuwGVVvXArofSD2KPG8vkW7zz27VnDJwvsenGtarr406BqIC9A/ia32tZ5rkzpDIMcEo/2CXq2CDDxQmEfIN5iUOMCiPGot+Jpfes9e/u4toN3XVfxspH+gPByCBrBNBOnghINRTqQ3Da4yPrn7tTcTk1+uYwE5h2Ad7N34lZ6Y4amFa+tPFM2xNaKLH3cPytqxKAnjK7h1MZeg+Wj9aUw6hPRKNRAg9R5EiqsqpkAW6YhlpKWODc97CWOqxZb/EQFrwrSes0ogPicty9ZRqNJ90rkteDi9Qwu6VmwdZm1rktfuaPaWOUCB12LwA+Hi8A3JZPy2kdZX0ExNw3u1Pmo29FWDyL63g++OdmUTUuDv03LUo/nJ/aD9tmY5anTt3fq73nAng3UQVFaUWSVP7k2FFTzCbb+bKJcEExt+1rq/ADcukA9I9d0NauTda4nGcQi5HxT69a8Be/andQEB+Z6nSoAiWF8F5Qocf+SUmf8C8ew2euT+/9bozV0Svhe8bOu2oF5Pq4pweheyUtmA3gvd4TkDpPh8c20NInr28rUR1gu9LJ22zJYppb4eO1GxGnAoLAfML5kvoWgZexG/eOzqc3PFxdrg3NC1AngF9QXTzS7hcMxHjqQGT44O/mB1u2LG9t5+ZyKcDqwHHJFSei5vgPSFbFEB1kUIlhe0gt4ka0xlqxntClyEXfTrqLC4E52C0dmROOTU5+eo9n5ITHb39gua/25JXmy9jK98bwyxkKIKqDBcPYvv8Pszn8BCT0crbh/kef2JgF/+WVA3RfMOaW5c8mxjuIWxc5rtVUe7A6UCJyb5MpDf6xZtXj514vb70JbIr75P1ezLmuM9OOB1dKwRdAKDKK/Uktg8yJ1G+rgH7Ky0nNyZ5X6Te0o2qDnhMHlp/WCN4Gr8O5mw7BzdCrgguRpNBsC7HgEsA3VqQ1Kt+jheGYJQa+6+helLyMc75dJLoh9jorvl/0EgloCQXBL75LWmvV+sc/iAzkY6UCDhyQgCfW3u8bGlkx01cU9o2xSF48yE6QaHvFaQhwIkz6Q6MLMGaRv7sea3Qxwi2FKJAgAUuUH6g3C8Jrr90VCJWT0c5LdBoRgLlkRE9Hzs8rB8Qk8CF/IodULgEiHhlMmplPtmKG9mWLxtMdVogrdDLqDd9rTg7L9ZcJOXHUeoqzW1zOIyx732TyuFRjU2SKyiBWDvZKp2kHVtr3gTM7LrNc+s8d7T1QBcStAnF89wpsxEp188+Y8sso4D2JNUFbUOWRmFjmK/8Y6z5jBjwKnqbjhitaA0F969qoKTZH+xkPwtoYbzTQ8YqIxFt0fQ1G8mWT8Vt3xj/fWdXzgediw+A2kdUFkPXL0X5rxdy9vT/LjKFZ//INIg0nWu1Fxsb+yKGGS2nAfJHK4/9ZZPKcorM203N15bMtoB2wlXnnDQtP6jEnonLlMZ5vsbEr4PUqVrh77RWJe0MsSTPeqgFnXwLt3xc+0YzDmRb1b0Ixfyz4Oa3uRE0syOEvplMtqXciu+cXwEDnuQEodv0w/RH/k59U+vAib7VHOe8pKBs8CFSRr8RguDfNigL363A+WbWo7FCX0wWDKT5LYfon9CtwhkRPJ0NDL8gV4N7P5gdoUOAbPqoSYWWU5pQvc9n5xXXUcFHjH8N87V7zPc/hSOTUDPIh4WXv4kw1a+JAaKkndWufHKJXCK+SnGcsqInr4RjdvAbDD7mIJB2TyRMxirVuUtKemvKzWrwUsI51kQj7ch0vUu3bwOR9U3OaYPPI3v/NncJaS4h2/cEBu9RCj2kK22KAgdjYWoVANnsv7euKQx9VcWNAKRs23+sggjEkhpJg1TDfBqvBxcwjY5zjETW8YHhPCOdHtFQirL9dsFWdQLDitEC8kldqyMipFldzJNygqU+m6S8+v9X5ou0YLkvPd6EFCQYCm8QVPhdu5SsGch71EidjRDnyzyMh+2tySBv9HwmxXjxeHyftdH7sWnnTXlutZzXwAv9QVOvzC87yYjZNM/p+X6JtLMugSYxv3MUGnqN/BTb1QIUySxSYnP7dG1kCU5a54tHoyrxpKYxWyTmj//aIVyAFGCkQWW6ONRDueNgWkFRG1Al0NIJwVS9X/CFzac7Xu3x2uZt3WQZprynvZHNCcX8Hy20K4SLP7eWiSvyVbTzBnLSTPDtMGBZ7QuWL79JBVX+UvBeMdqRQtcljMG0obRSBLIvOp2oDWtqcN4cD6R8qLE1is29r+NzLylYlyAi7mZGN06EwIx27mSWJlniFPSzkGpBxtOMo6QU2+Jh1N0Lo22OljG7j3aIQfuztBre+HYnF67giSyR9uPw9ODk7JZKy1WwyEbuPJbekoTSAwEssVGXlYpB8V45LOq+ts5H7UIJM+MhEKIbhG5J3SuXo/FFKf1z5lBnpIe/eLcesfo/oLb/jM65jMiJCFXX5kTfvg5GCFRMln8D7+rcaLTEcqzh+3pTo/wsjZwj6RmaoQKbqbYSZLTsx9ZOE7YyMqFYTBu0LR/19HHkNqt3k7XEFP05CbhPZkcsp5QLjY2Pywu8aEF9EfjB5Z36xjtNswPWvuhc8SsCCAWzmKfWHJweblYZDhzpoKlEuUtKRVrs5QLWxOcEKKMB0pqqjK933wNDmbngJeqdoxrtcPp4LBG1coCC6Xr8zJpHH2LrvaeuVL3smuRDJrXGxgZorfxV7l8MTPKlRYib/Gg+Mjq1JydQncubsgsKBiCy0sVt2yrf6Fi5lsiyEeFdeLMdFmX96DqrTxIT2Us3hq5jF6iGyoo45ioMVkPtWbjwmGeB8FuQEnvfPFowv/BYg+BR25IcoKTp+5TiOJr0X4+WnpR4ED9pHVq+H/2cdXzvA7/j/IAWbEzAccfd73IpXZnHodHrAcl4qUlSsA+0ev+ZrIRGgvy4WF3B76Jwi9xtkCV2a2g5UfPliFxDqxWlCd3Cw0JEyG840FtPglyYnqGSXYt7n+YPUEI61H2DrSo9eWPemdlGu3AfQVuKZpeJGrVokxeyGk077cLmukrRFAJ2xB8GYTLYv9aDyv9tZZE7XEnAa7GljTh/EOEl3cgCBMHOjun3BIARamPD1Ot0smYddh8+DvkHa1zEkkF0BYGfwKF6NMZpFbT3cHRzneB34WRQpIQCxCVwfAN2jPjs/Wd1p6Em8kFcv29xr9xyhrHzjEHAxpiHBahBVQh1USIYRk57BZPaY/528tr9EtA4hYUHIxRiSGWeFau6wuHd/cgK9SEhtc/Ym+bfU3qE1AW6NgY9MexliACF+lKF8AimuvitgmQIXGZ6508ci8uZ1FX5olfB9nflw2R5oYBZFjLxX7/hJkvoDQmFQbY0YMPqZ+eJnjFZQN0BfY1Fkmfs6ECOKHdtRlnrcWDqRX5GZEtvjQPFjOlxIo+nd61TwPxYMGF16mTErJgxyTw2QDT+n1MvXDuHMcVm625/j/bNHi2iYNyNsCAj6BYOorgAAO/+eF052PfbNOkqHzDNcmUH58vwzO7FgsjMayCmWJpwNGe3ba3zPypI8lLJNOIgWxxQl75RJOU25OplsPuejaMOfMu70mzUazH0e6DQYHQk2Ky4v/j0sLQe2DNjmKwEhBSSk2dDKVSqNgo2ASQMivnK8Y/RO4MozmGf6u1JWBGnHnS5/+YzFJfNPgCfnic7Yu91sEk5Hn/uMFyFIk2rC9cVzlPeHkWE/cwQC/g/pOZlSwJsi+PAjBySM0fhKx8qjQYohfIbvNrVYy+5W6m5a8frXFh0Qx8qY01uyKBSpztWRN+PUQ4NlTesi15wAyrl48jF4XIsaKRimLkhIeqCVn1Hydw89vuozX0GyqaE28Zx37zknJuwaXrxjOh9t7alqw/rUC0Uonz69gUUmm68ZJcoryUj2QJiP0UaP1H1Nd0jfdx2lke3yZl8z5+CjraOoBuBkFnd8JGAzuGG2LOscck/zDVz1ByRgob0lQbPzHIdPlNLGwHNO9KkbT/t6io/JzywUO6LHmAwsb9DE0Niw1cjBD84pqy3+vQRfRk0EVXBGkR53WdWSPzb7QVwIGF4aCONgFOTBo665JGAu52H/qbsdA63Pe9e1uJ4FkhhdkvZlLP+zHhq8clYStRTAgm9fbxKwD4fk0uQaEvGn1jJzpMO7QA0G1JJnDy6JtNCl2QWOaRGF6fXIC4ese6EuDHcnKi6Fmib0Z1+4dtYcw+se+m9VYWKEGgFjvhP2NLpT7i+HVi95nb14Q6dKKID9KgBcEFNO+SZkjmd6E++uurz47iFeLRwOSMt2M+4WItCJgZslPjliu0WrM0extJ7MXbAML4tcRnlhVzbo+IMyxH9sLfHCjjkea67pZGMcOxbTkjNIwOeU9ujMz+0DmSLVM3w1A4iPV9FGH9ciK3lZk4cLzY81xNkWhXPVTjgeX8m30U6BwgKV40YsYKl+UqdcUCmihlztMKT/qm2neerlMLmWMfYQsZ7c8ZtXRDaWXdx5pI+5MJi2hN+enArvBL/IWx+xzp1ozSfesYLvwlrZ9fGUYwmqwRphysdEdgo3kXjc9HMfvGes67c21ATLqU409FxqfANR6ut6AMFj1yBbp5fb+bcqxoIa/PIIobUZXdEsHL/bzQ0s/Ak8SYkNzk0Mxc1p73964pHpkB2EVSmz8sT6N2Glx0waHRQJENuUkG28khvjXuOy0AOLXE6XVJYDWLkXJTnKJs6TXRJ0v8/ccCmuc9fetND7HqlzDHzBissetlGI+pr7gNMPMY9MM+yxDJl1gR/b4JHVsAvwCf5+iDg0uKbAsZrMfb6QYm1dMqTr+Tg9fH+AYtNd1QMpDwiL6/fbJumdnqvYsMsalpUFbGtnxrykgPXR/VRWD9sP69ZtAam5aBEo2VVGpWYJhn+/Wwt7XTRIs07rE9DHvcJJf9WSRO0dNsSh9pbzsJX6rMAqMg48GeSI1o6d3VFjM2pLb3DxjTWSKCJlvQTacAvNukwx7lq7o5oo7akCZ4h0T5CMBB9AyXsT3W2jwgbY6tiFl3RWNwclJNIdVw8mxxcdGvpg8TjiBuWf15taM6pH9IGca6PmegNCyjkRbZRc/Ozfz/vrWmR2ej01PSXtRiRIB4VQEgYVCH7YhL53BNMITJuNbz1ij2p8XtZp+LxY99csQ6vKK4m5dRGYWW06vtPUkNiWUQubnbUouJDzXf4Rl+N5LDCCE/r4jVwlS37uNGc7zrTai7UMhFW6FihGSgmE2FLQk347D1eXesYh5Xn82ByVmjOPh/Ct9H1Ekx/elKs1ujj1Iao0JmrVq+PTFeS7/1GsT3OKfqSBQLNOR1xMLRJWWIMXXOlUUA6kVe0udlpBLmlCXB2yifVxzwrNLr+2rTJ+dHiOtg2bTWE/mk7ZyeL+Npoc1zYDgZKB5zUUnIWYe+MPxUU5bz4YzRX+PqrN3S1SBejBtJHxsZI/4jAshhxakbfQrsh8BtKiGJYAiAXwPskkxors2pQR3lKHfnKVUywSanHDo3nJpfwK/y6gXM5tOUipi3Xbqoc3ALbK4vYfzSe8UNGDIK/d9S+48ldZdcI/B6tVnvatWUoe343QLMmBRMIauzZrePZp8/aU/Xb6gG5WC39+GrpK6qoi6T8mC2t3+zTMteGWrMvVruGdpFAQcmIj7k3v2IecC6Kzva3c1w8IyO+5jbTdrBtSqXg1SYY3A+pAmiXZBNSTSGTS2ZNPHZFJ7cnZpE/3FCu7dgDcoriDKVxARH/ISGhmuQXWGMKGJOZdDpcJ/Eky6bEOqJ2SF0roQRvAr4Ws+YLVRtjjr58gCaV7/tPEldNz0of31h6obXpbiySoYeSeZoRTpt2dE1wnpXsofmxQgV77839SZvmywh+jMV+6BOwtn02qs3rTqWNtbTxcduHAz89cAYs7GR7+euk457LInUdtE63vB8MRtq39S6QqflTLE1OpkEdLQsRpYO0QRGo16NwB3QZOBrxk0jQtIMBetdikPVZz8N/T2MeesaPW30saH09oKTO4QGhzAeCMGAiu1SwZVNuAWpdBcOG71z9mgKkIngz2mUyuoLi4djCuAl5sKoKGZzdJsHzbULjlgi581+PjUBULpC9W5hkLvwv14VLXoyQBkz0egBkangZSZ0DSN/qqofflx4MV2U+fBIxTleOyd17b2JFFVQ/f7AGo54aUNpiBQaJ72GStTSuDxCj83XQRQSdImX0KQtnm1TD7IbY6VYTXdaRWHk9p25DUTncwd1z1bzIggWZVBc6FiCkF9qiwHUOuVHqBhMdangudo+XRrug+Weljo7hCwtE5dmonL9V9b06z5RKsOUrIQ5SDQF2RBd9jD+z5aHJrmSh8b2Q2xLwvCqYYpPIW1W/I6wwohNhvtahhb6Uyd+MliDVTSU5cx/Ay4y127L5dSJ2RC1nmAYig0yvfJ7dYwii1QM2gEosUO8TkwPOPrPTNErtMWlDJEtEQoH7d+ykgY1HZ91T9VPlmU582H97hBAm41U7TWeXKwPk7UdzoXkmr7fTlqAnHkmM34pD0lHJL3SSt8UrBVgMj3ugCo+9UcvMiC7EgLMYPcpvnHqy2Vm5vXDVFcp99DWEwjVGlRUKCWuxMrZfnUtitBCl53T/kjSR51Ld6BEEovT61URdhEgy7bSNy+qVuRUH/42ZWH+i3BvNWgEP19lVPVwRHbLEwH0GoGtmevnwS7sT9Ee5FXXoShRM52N1sMXoOuyz/I7pS437treocH3OucpvXKqhu5XgRarMiX0yntZzdqtJCM6QPfMIRmXmUZngSOrbVi2DzGHCJbfNNrqrLMshuakz16ugXrI9V8hdgFsNF0dQzxP5v7Ffj8En0FYx4PrybjscESXA3JeuSRDzbd9+cZvdWSgvvqJxOd0ZCko5mhmPZiWcWtbQH0SMDUkKauXYsf6dDuIMaezSOUJCU6RzaIqB0Nxi/6ZEkgebraDOm8zctqefauLkKGOoOfHSUVx4SdqMnx5mgNIQ0olxv1LNcvHIAgZb+d+vhh7U/nTXEIlW4EX1KSxJNrvJ1FmLKs7Vnt0NocqKn61TkjPM8KbWnuCJ1DDqmcXOqZSo0rDCUka8g8w2w1R/w/NrvW1N/jkjxrE9vF3qDvWcipxdwqACQW1eJoVuXqnxsgMrFFreemIfu6owSyWY5lOTcg/aNjVyXRLLtaYFEkUbl9gdiGUlg8nlT7ZsC0lGazlxmtovx0ClIQFiltS1wpK1jmgpCsgujCtWddZoIm8J2FmEYYtCU7MdI80tGTgAU2XwWxIBPGOg+SDBM6RqFHumrKvUs/of703uxtbPqQw4zinpGZAJxk6Wbyly+7sKQj4bF/CPbbIHVJ4AKQbNx2dBR1yywOjDqaUX+EKy2ocwMPb/KJqyuAs6BijAft2TC3cmK/ICAPqsfa9mkeJpcScY7uGYGBIlejTUJxaFVuRFhaEBzFUmk3K41omODd62psYcAJ5VBBElvL5G6yo0d8ojIB2sqiDIov+oSVXGGFdI3zn6iPYTkD6WKUSSLAhDI8oE+8meHUPNZmgpjucHCbDpViRYPLvjn5BClwRQOM2Uw2cUKb8/0dKGSx2jC6cONXCBKM1LRlT3uzfJF/JOH7He9W7XyRBL3LtQKQiKfVznSIULoDXrYnBtPdWx5eiNkNyGvaN0hTK+GFpElC8UqaKnWl33eJmTG5x2PyNduTMjvPzQBcqZUycpRMnm9Cm7jqYEKtoG1Q5rdsfVQ1I51/HcnJb92Ta3uljKRDjB2tRW9hTPYM1lXd4OIHP0FnddtcPH6H6fXfmD55tZw+M1r+6sutLhLzpOlzID3dRZpXqQNUER4xTczJUhO1Nw0CdfamFQMgrWvk1J53PYfUQBnQ6lCCq3ZDZUrXzHDVEDKEt2lR3v5NfVxft24NPs+srGnDodGzN8KY50JNOpRdrWXAAYyf4k6QIwerSbQ4gUlTFavF/mRX/mDdaTItWV03kkR9NuIGlNENH2ER1PnanAEY9OIip/aCMkXKeqZwMyEn+gOgMk81ClQIzZaCvdQNt9cGTDdXeuT838TOhAbGVSUZX6XGYS0IurnDeYuPMr7BD/AnatabVjqUxgSmscda84SJsNcGJwTaHlHHLaeP4j6VbER/Fw3QESAfS4if4dEoixsOdawS5YqmI49H/lx47Kloel/csy4Qj4n5FXLdVDn68WvEUhtyWbnNqbO4W8H1qhJA0d+hHSNHBbuREmGsFY7wAWMymnRwEq10ZJKEEhrC/yFJsGYe0zXDC7Wb0tORbbXXziJp8iGvE4gKchp297czZYLN8vHGmUcV+3K4HlT/Xc1japqD7PeX9utLQ1kLta7EKC2EbmpUTw4NiyhNLJ3qSMN9JpdYQyidMljBhpQDW8OsVJ/qrE2tAMP+Kkh20ii/j2qoTNZra1MzthWhjt0TFBDq3U8b12oIKzI7KV7CuX9l775GPdNswxAcYVcLrBuZOrgj4+Irxt6riDc0HPoGzPJEsvkpVYGhYu+svUP7SJgqw/QtMhsGiUmrq/+BXLw/x2+1ExXxKqrOw142xapTH+KkJKJSPqOWKuSOdVpB6B0JGuIu/UBJa4B3oGcYfWFY1ecub7S5jeqG9KPU65ROsTPpMfBD8+rZq2BkpWWL7JRAOizaTShNZJJt4IMZPn8o2AZ/NkVc7iERuWBi1gua6ElQ5TR9Qg5kFNvjRDCQPWyofBQTqDGaJ2wTh9+uguyzUHUZq4pXPzMpr7Vuk6ZnZhvkZaiqzBPfPHVdDdnafwqYz8uAbcwNoebnKFeg7zdyW5aLRgSVnixldRCoGyipn6lL7AKABw+v5Z5cltO5B1EeoMoYcMkNyi1I3r4cOkeQ1GD4+vNOWXL9WPwMn9GnzjXgxs0Nx0blQLxjeUvLKij3ZnrANJKBk1EijAbaoIeAuLmGjqiAGmOxN/MIFwG3NIjnGUqrRTeOXEKlUYHayb99rz/bJpJflaVrKX6h9w0D5VcLhNM7Ax95qsYJfnYj4s9PnDBFtemQfs1/Ti+8NIznrsi7YuPWnMxQi9zND5bZ7qYmcX7z3YAu9DGsE/uHhiDmoxyT4Q8fk1MbqyFo8st/mqBCYazO5Y6st/jjHakFG41mnauFOrLgOI99ZZSyldZC7Kn659OI8y+EMQzvb6zmojCKNg7oznNAB07RVudUKTbfHNm8Lq/gD4Hpk4PorVPJCILPBgX0m6ZpHCzhPkD8kdfC28RBhC20xYD5TryJbEqsyjbqMVHJTU8FZDPo+kC107zRRSWQaiKdt7PoYj3eXB3K0cMM+Gfq90uO5UVtnxmmhgE7tAWze+1MSvcP7noNxWZOCLfmZqJID8UZxMmiHf94UHtwcP/mQbELjQC1WbIOuqHfRomxZDHhCYFcRuvpmuzhl14GllkjyKIQmNAOneauEvMHypBr/ihCuxM3m9V4Nz7SRXclfhiAo8hs1/KxGdmZF6/M3tpzsUhvwQ3s+vaUrrYFjmOoSJ4MNikNmGd954K6xhMEZma7yjEq30jzE8zDXLfCE1y1XVhGZ+xvTlIrT97rstdSBzDJ9Q2lEETlSxhFhSCoOYzKJKDV7F5KfOYGHYNiM0FJS+IqFPI7LcBNUVjmBh3vG3yC3MG/WY2Cx1zuc0M2xUcBZjJVuGB/hBfBNwF3IikYcuOKwjaq4AlTfdnD7Uh3AOqwb/lL6c4rP+f4q86NwMtNNo1JhzP1gCmL0pQxIAfGTvJLw5SkTHTr1YRLwY0vv8YGQOZlhFhuqAwDxIDDiSkLtnzpaAn6OlWJVcIQaPZosLYz711Z+BHu8+KJcdhEiacJ64+yUOFX9DZ6vXfUVjUYeqbWhgsSKzkG1LiIp/aHfQnLkQZ27bZoTkxgxipF03pdMdx8RrFpU8xUoMRpOcut/iNYDhaBUmF2pdTjp2QGU7T9JJG+6n2GOxWsHHJfqA5mkgAWg9FuJXZjI9c3Z8LDA9nxDqgDLUa/8ETZNgldOKHml50qxd6FE/MOAwCeZ3aHOjVeoWCrvv5BymOezgoeQPEorDlnPekkWKA0kzV84ZCgz6+KDoDcgoUuWC5eucCqbEeZa6vhY0QhADgIY9niUIeis+aHjSRSNCltMGwcuSMbUo+YoMvC/CZaTLGK/Qo6zULtToh8QuXGHwSGVlhKiEXfgeS5P/B42NUNHFqzFq/1OE7cup//kIZiVO9pxjVS2BvRqxEUD5RnhBxC/4/3EtBCTuV5ZEJpURWvBeePZ8Mu1D0Px0nfA8nloqY7Ll4nWPZ5w6ULUd05baWtxpHXNGm+ac5kk7pd2OuOMNVMwIv0qNYzg2k8ydoI3dP4lUhELwo5W0cyP0+y2FAT0ZK6cVUNYF44gcpNzespCA55lt2ssdKqeyAz9BEinYFC0yQtqHQbbf9jiaC8F4UIZfsE9scfAToAZh1yH7tAPibrmgAltYEp8apKmFMKCTvZ2T1hVkrtbotCTToRJq+TOsivlRLnJu6n75xd0w9bk7YmS7534A1gKg9bEkLqG/pgUTKOQQepu6wlo81lvssb4kADGQJjG89MSPUb6J/UMWnzLL5fcOH0HeMAUMExUQAEdwVSVeGRaYsqJ6Jb3arVrKEdbhcUiUY3rOdLAtRMZL/zotUOWO6vDpWFM1i26YyvDW247gMKPuI/6Ecsxqge+FjuRgZUDa4WgqtNlo2PwqmR5/hkzvV+X810tee4NILTbKeC6ikomTFre9JOXWIHoWWregHSagsRcw9KyCIHVc7dJUgK9dCdLf+lQm6uXIZNvhwyaZhUs00lFXP+pe6Jo2WbNGfw6fqJxzCmmzyymgASFEUfaX1qnVsKiPqUUiI/uwVPnR0QODtuPpWeBqcysEGjack2jPQLAcTqyAvUrOZfGtnIoeDuHiPITy6fGn1nOW3xahDUnf388HjWjpbMPU9nDUsNbvQzfm4+gMlU6CbatEZIqnBvJ5fUJdm6NTnyb17UvDlmoq3DIpoXFMYadvsKRAmAnsprcFR57AVpDa1LHRKPXSLvSjUtcU4MA8Tz8GQGqrKwUPegi2nMjs2lQsndIlO8CDuSLFp5ra/SCmBWOU16uUTz7MjKkgz9euddelZ8dbI6DctPv9MC43MZZ42cMB/CIqyrBBf1/A4Ec8esrLivD/6NuYHtz40MCa9NdYMsPqjSNTKHbyvyY5aQPgD91jN7Kjp8Th3BxhKuL4gjAwCOCK0cAAsZWtG8CaIaqXMkIRs70gxLU2nv8NGraCLVwRf75QRwWy/MZ0JhBkQXtmV4sAnCgFz4Y1OV/asa6/0FS/uY3+gxKOyho9V07B+I4sqf+e7N1VA9952xy/BBBh2wnlgOz+GNZR+b1k3I+EJio2D9PATcdhGtEqkF38iie3l3fvC41mDI3tBElB7oZc1EKKHqE9FoFHgMniQSn5jKFU2uU79uxwZjX7J4aMkUSwz47Ebv4E+7vg3wsv4L8u6WOJ56rBT0gxdezBUCtuVIypfauzKCv+bEH00xldUo22POlY7q1MJ9P6fkmw6m5fA3DlKTxKUKWr6W+rk1tswiW/fhTG7B3TlqvHgDo4wDLA29xM99J52waeF5hAdnAwh9cD/y9zdNdTHM/9QjJDhx+kRTsSuFDb5xqDBAGKu0DKvPgIgGdBkATURkCKAkk6FXGnMobuXPVOkATRMVge90cO6C6UhCIoN6362ntLHP7gY9bi25C565GtT8yfcvSqncJ/0N2bygn5hmuyYVZGNa7ajvP2aNOdVNQXOc8HBPGvJZhx81XLOqH7lZottyNBC7ieFW7+qwmHMyQ85drd+o+Y0VMX7FL92G5qTc5SBaacMGOg2HY7ow1FIxpsAKMQx1mwHoPEZdsfdOxa9moJS1Zj9ehXwncaSMzeMiJ6Si3pfozZASQ8T9PotdtVBFWsI/y18BIhVZuneimitr9p0qi9joC1jkxLY2ZvdrzdIS51rS8qTRRZKTzxWWg+y8NjsLnM4/7URgA5rRvEBAnVjOcK1tJv9wyWmtsHUa8Hd9leN5tpKIG0WQakHiKD+B9Z/nLp6rzNHms6qX2QFf84Wccd9s0V/LYodIguB3FmFfGmxBpOfEAdO1UQbU0JbOMJsnNH8tJKtQtV8EY24KGismED/QUrRgA9vvhRgALQR6Xl5TNZNgyCxgj8MMCKHVryx82hpKc+PTXx+PQOe52KUCR64Yvdi8Ly+NkJVhZ1/RcDjoDmWszdMgy7ouPF+Q4YB6oFAm2ROmZWdmhSNqp0Rs+4oZtMwy0BVVO8eXaPNflZLMnbx/jdTVmhh23dyKTL9RpkXT/jkAcXz525Zumgm0oQqmK11twuSvExxzaMhTtSdVO0uLISYYsQRAS+PnfopQxkYoajlacXbJViuHq2XrVv5AWqJziMmohyb93MKb7r84rZhP6AgfmaNA+fI/XL9zT2Cf9LXDArqKBzBnWKTVak5AIk8oYY539KBqqBo5zlYgZpmbjjbJJ0p8MS0y4x4xrklERHih2zfAlfOSDLonelnUzwdLNU+brZd7jRtwBwTbQpFjJzNnjaLPpDV2z2nL8hNVbiRUgIPTh682D5Ih9elSiPw1tTONcxG0zg3vsguJcqo2NoJinBOFya5iypC6b9ozIlzFC9a5JrMlh8vmDO7N26yPHW3c2T7m2Ff+67FANWFifElCOsSMcAx5LDwJkMeyqOnKJSsBHVEkzFrgqyQa8TeEo6YxpJKtIOZjs89Hw/XOyb0IT2+7QaMnQ5Y6hQXOAGLda0kE3TfaHZ9ztLySOlb6Fv9IlA6+lUWQ/d2owA4bLeaT8pQgNsTx8opcCoLYpQbeij9mSSeBN50RJ9zkZWNDiLf31RrE0Xy4lxvk1spe50qp7WhHKXZj37xpQRxkVALt+vx31dY9vjnj5j3b1q9eZcOUr0rj0GBjB8WSklDvjWY5WfTZfF6P6YiA+A7u2oIULXbsjIEoWZu8L2zr690ZoKG9DEVjDljKbGlo7Y1wSphcHb8uVjjKixT9OBYE2ABe7hI3Kj/AEAJAH/7ji59s8Ee5VhfcSYQzfIXTskDfAGVN9Kr8Ay4WcMSa8CvWrHPXpi+Ai5g1W7HP/QJ4bEVWstVKeP6iLC9ga8QJDBodc+TtqB+5bFpXKTMdIsk8eQz4NIDnTXpYtClR2sYTd6T4ogicIEN506az5NDcFwRjF2qM8khRSx4ZgdnfRWB+HVQzy2fWGpV0te8XekhTeR0uLVs2oRJBcoa1SVLzCkaua47V0OPOPaTIWls6SbDlz9YTYnJj9NWYnSESl+NM/Ej4EOaNe9oQnnSAHRgKGGQLbDLnSyGl6z0Jftm/dPJge97BCtNFA5y0ay4zeE4T+SDjFShrwiJxGUJFs0noTAuA+1fR45H9X/1oPtBg4+hV8tckgf+XbYM6dWa/cKvNDopOGkRREK1bKvLviG6rj+v8zKpF/jE70BPxqpTKdaNDoC5/FdZRw8TX1dLpYSbqFYSa9jGYAPLvTXAx087OrthpDy+4EyDB7gb4PdTJZFpuUKqfKktTUq6mculxhrQ7DwOd251WVX3j3pAvzGfwYHzErar5hVvu5AU8Kw3eILGi4F25EDlMYiKHa4BzEi51VkWFPXYABf4mKLRRnJS3itnZ6rC4uk0anbZoL+4WlbFOxb7upavwUGqIPEznEDh2a/bq1pBlmfln1bG1bK6qe12rthOZzoZch54mfLrzaPRpqdUboiCCVTB0POVisKRMNCN51Mre7Ob8X+E/sKnxuYPQLYy4FVtqkdeiAZ/w0GFpPpH50TpMhQXDeuFGik0DyZ6ceplzvO4IDj0Bj4G/PsqZNMc+drlquS3doDwyoGlijWiO6pRYNPmt4rrVrHrjM7711XkKWhfOYp+fndlX2oVHzoOhSt4RRgTfNpVCixL4qKyL9KE4w8kMGKCjZUy4H3DFY3OiP+DjscfD5/BA5lAuN/kuCxBMRSRCIv8YLWGVJwVEFG/Gm5YGTtrE2IsoZ+bf3GFB8n4C1WPpJGIXEdqYlthd9lZo19s5lV5MpzgrbJnkmW3CSKqJCneLyU5DfxoU9O6u78Yyc5Plx6ktQOLJO9UYunTDH5+i8L5kSoQacW17i0eAw86hd5Wk0QGd1O5jVubAkFm2prtaHeunwPU/FZdxZlLkjgqKEJrl84HTzC/R84FLqB1H297jaNyeW6QIW0KrOb4gAuj5utIK40c9zdgNieX3ImtKJxZFKkRx/xlC1RQv63eIeu9lkYIqEveV+pHuOsClrlDs/MGLwxhsX2hSnHRo1ngukEvWWZTQDAxoGZ7/m6qBPsBerCIUKCKQ07nDw+MR6kPj+TwP/ySPW/TM3rhgjjOLSGfZNc/e8nxU/lFkFK2FgpwGbO2+bg27PrjdT30+kkX6JUQQF1cihkxiMepFq9YI+ap1VNh6YFbszeG9wQCjW8WGIvCRb7kMy4QZ6dOdLC9cJUkeSMDYOtJgJg/nRyXz2ocVhABFQKs+C9UkHYPlGFPF876XJ3pdVFOvhwR4MtaoUP/IEP1eOhRTP6MyqU/Tgnpa2CxED1AlC3VQWbMN7ePq5hLzy9LrOLkvlWZIONUcjPGS+Q5VTic9mtrMi4CMdgKR2XoifjEyuXKvKb+x1Lxp2kzILABOlXWIeLuKvvuQrfkHe3Q7lKk1UPoR6OgzitJVslbLvKOtD6DP7wNEIxA9xtYxN4hxgaEw4k2TqjvgYWPPXpLNyEEXTq9bt9vGbYHgkP3ZxqBvS4+7ssyHfx6JfZkd2Nc49tgBMqmOJ4CEzKRONWJXMVdkXKPaXNOMOig1tR/1JerzPfTjVt4HQ1GcVK/w2cZvc6aMAdhl949efQxuKhW0WikaGFM2s/KWPVsHeRfn0cbh5cYEad2MTWbXU3O1NDET1B8syodi8xafKTJOJHr7dfYSBFJELWZEhX1GkPX08We0Kj60wbVmNFiDiqoe4tY7zuX8puXe8eau9/ZG4/5ThGpF8Ju6e46+yG73iRxVdx5XEi8fz6qn62CST1Hp/MWTUO8ydcFgpx0v+LZXQPCZqvOJ0vFeniIHOFAR3YOQKD4dAJdZCEox1V+hsmSdjBCJAFjwmNJvlQp6rF3oiG/BuUnzVLpu8VN1E24CNDTzNuYb9faxKPg2XbdbUnE2k22lKdNkXghCCbFaCdUNUbHQ0PGt+9Ffs+UdGif2SVZ9aMamcBDatY10UbNtU3d5VQ14qCUlJ9KXDF54meVwZARIx1f70uNpEBYZiQaUg3zfztNghWgzIZ1SIR5y2vFK+nZHSZYoZRpOyaX7ym2Rf6l6KMaXvqX4uhdhyfGiTJ1XS0bIjYUelp5SSlsOsfXZeyle7ro2Nwc/vRLjEle6PQ/eJ97zCy8B40tHxBw9SmjhY6AwOTmJKKHkzU5KYiXMKU14Dg7KcS+YlIr2B8PEDzeMlEARu7Tos9Uj5Ym04stlKmkfjaxmdbez5zC6sa+JdJSZrZzHCfXGcUzBIAVbODf66Ul9dk0HpAV8vUxN/71qPYnWGStcis7bllTs4enS0KDdyK5FlUL9y9ggx45UNmYX5h1pJ8DjjFMglV22r2uqoMVi41eKsFeu/ssO2CrxGZOAiXSilWrHipPAKKCZOFX0JkOPnBfU0bdCKZruKfGkayy5XQfciA5+U5ts4D7cLzgmJchTxt4EOl8qthQac5WDYspmsQG51I2lDkE8r+b9b/0SZE9DCTfGJTnfqAbpRt/OlABen3sd1hSxm8CRT2fTaC7e88aTkg8r1LNttrTxSNXObIXY/vke6/cVbfYvv4jQWPLKx/u0geYewzVnoowGtrpVkW2+GeSAHjd2YUBj2HC1UV/PWXHOKNooKiaKUcy92OocacvhB2yeJOY1uEC1/z2O++OyLOGRJ1AY6i+QM/GpKn9qBs6DussHWJVSqcxCcHbM1xdqWtgu0wzUoHDoOUDThhCmXhejHkGFaWPaU/Vufv9EewsJSFvMVxIjPsEi/dUSPc7WcOcI4L1SYrsGP2B2jcnMUJVLrpJ1HEVseXELNC0AhQuMo5LNTmh8zFYeNSY9p+K078Z+7xuckXwUIoA0jhGXFYaX2hS0wC6UT1vIN8XxyHO90Gkv6521iT/9pY1juz4q7OUoBIkmO9hBWjw5zndw7r0HSCG1SH+sND/nLjcMRFSH8Sine7JYScrxxFDl/BzsJ+pu3hdZfC3CjgYGNwuKah1/9jN0ogybwNNsajrGxmZlTmiP2/QgvcSrIvvNoeNnDfFfTwiUE7ajY4W2WkcnZX51JMxwCxoPAk7gHZKh9NimA8yCuDuN1ZIfBbhdwnc7csEfgS50Sb+l5A75eP20mEgTjnIPsSeNS1NG7LhJrrapwHOEXi3OMirU1bOARl4+UaNWPngDEXiRn5SKq1puD456jUseVkShcNHul2YJypDU/FA/smDMim3cHKkycGdNusBbYVH7CRIQcECda9v9M8GS1rYLP5CeKwdjb0SD51hBROwJC1wp7NmaOjy4EHxBkXwY6oLD+O2D6m/vD/fW/Btjrb1G5oMpU34IqLT4e2IWgcazANimjveTTJhspY4Zb1ug05o6cdKQDSklihJ1PfCsWmrSqZiHvVHRSGhIyvG59GW6Y7WCi5ANHwZnc4AhJPOMcHMjNACFh0fg7QLcWbvnufJjalpwqeZ7qbmYoLhpoWTZTnPMipTYLOH+RSvFPkzUMR7eLJ8+gFcZgvqdlSnChKrmquWCEFrDtzvOnlm/9/JBkA1mK0phl6Ve6NoAGsLkTGyxWjh9uh3pQVc1L2XUMm1l/CtgNIOy1dMMz9irDUGuRRz10Fgy6ypefj/W2Iz/QowO9AvjAgyZ9iLpfpalzrlsWteJ6vKrXgtP2O5NbQgeBj3PpOVJX+TETPCymXLUeQlKO1BIu2p0Y2L+gCxnbK3aJQeWeKUDNs5hVWH1WRt6WovI2RuooXBtw1Oh38/Uo697G/92qGlAcpJw5fJyPt1zYBgoSnsYVjxHu/COw5GYWkb3swJSfpaqFWAUUG4MnuNhOoPoQtu2H1IaqlNTGMRYJll4dcfQZFOGH/mbZW/DDMlDP8ejWcTKlwsjAoPxMCpTC1UaztxgprrmLpPZCQbLei4I8d7ZxioWbF1bqMYmu0JZwCljgXXOSHoBaSr/dDqkhgnaLBRFLOHgZ74JBy7Vyi8doclku9F0lhhbLsf8tjqPck9LwrQk8Sq2vjgkFUKeYFiLWXqYggxprb4PLDh2zfTVO6lJL6xL5NAf7KwAJWbnDWbsBabVjv/FjsmOCLv6+nmiXqR6WTKIMLZWxevq5/akOWitu9rSN+KGLy07OnPdUB9sS1IFpH1n1uoaoKz2qvCUMnPEIibSBZESMnn4U7ZDC29e6Ud+554Lzws2AluhLSnzKff5xOyz2EA2jxyg6nT1qAIO3rGVK+ntlkM0u+sQUQBNBBTRgg4ICkD8kVwDDmaxPcmVaFHxvm1lhgUExGmOCw1nSKDxCV/tbLAcopr3f6giUoMM1Uv9dKFWXdKLvTSfJTAXCnnHAFnsNkNTrm6KGv2dIOcoMukZ6eOO7/kxuHwjbbsftdMzG21bHcLhDPngQjAbSsUpVPIIVaVh/Cnru6O/iuw1eBhSAA/5h9MnjZxkVGxVAJum+PANmtSyHM+hFx4HGBeXLrW9Ii865TRNT8cChEew1poypCd8kRsGY6BoHWpXls+ity56T+1d1MZUgl7aKjSGsDXnj5sM1+wsVb7WO/ryMgYued1wb+4C/OvXxf2dHFzADKNMyCjlZcvChLVerk9IU+07ehDoUtXPNcwk/VdK01XSXN95sOmGFzhy2EQhtJhg9BkC3MexzjbJyPcgsNUj95Fng6YMgBGw2CCDq3dlACnqyixPX0BpVI8OAcT4Y3JPZiZMbAq2FQOX/javNGvnEpGyxRHdlwVNRYGI8keuI2ydKf2iwFfEOWNJd2o5hFavLhXfO+SQhF/7gE0YQ8W5Swp2ris9LoMCfJf5OYtMSzCZ1Zt9i9lIkLge5ZJmDxiz97MFeSHINGqMIanFJbjXuWdyWaAjtv1Ck1iTFtrfExKEPiTtUIsBFTm68/s6Crpfx1FKHILEXpiZCZK8vZH4cb5ky1Aylm8SJy4ssfkgl1ZIW8PT18PRqiT+LjUufmq8It7zQJe4rZH72Ppk76k8hHFEFIIMKoOWkfLQWusaUFxF6Y/3Ml4QjlnUMyQaXbph3jUqm6tN3T9w/3W+6b8Ek9C/Hzkx5m3vROjtcMSqc761vvXjUmyg8Q8fTM3LJR9KIYdXaNOKybQQVHaQ7pR0BLtGSW6EXe5QCvi/cXBQxLLFYEGhWFgE+n1JaHNAkdd4y2nakIjz+u0L3K+hVinhel7Sskzac9iBIznDJ8PKb1xOJd+Kn9NJEVRkNfYRFQGS2WmYwrVCm7SWloGSMZS9/bLgxjSntgec/YGxbEBdkKzqKyHCIIslK4nCwvgAak5QK1bWYTbDBQ7NMTI9cb6uPoZLN37uZOhKRwEado5r/5tA1byFD6UGKKi/AEJA6tYrSsfY9JJcJA0cpst5QtKGZuheVl1l871HOyEgoV7xuFQ9GeX7FDZ08uVMFoI/9Nlam4eoF+Wg56Ix/tJKCzlQN+Y3X1Ls/IH4M4+9rgjeDFLuhAkkg1THtjllzgnrQf2LJ6oARWwqXdx64kL43TzGVAmzOgWVklwsW6rRyI33tD+3FpFXLFR1j5b4BAzjkQMVsbMNtrp41fmi3zc6saQ9J634npRsY73NGsuCLYsgAVgU4gJ58jeHIfoHutaB/LPDM3FMEQvhobIh7Q5WNpPMUYkvCwL4Qtf72SGBgLlQw8zkxPZ8BWwUFJNKQJhPbhKx3sOVeaLpbciMqtd4I5WsT6MnNhJ8+OClptXaQqFBcW+EQXLVbZMbo76e605YOqStBiNYnPIMvJv0wgGQVIs6B5R3BbDbz71hK9lCGsmGLedaNHvjGoK2uzW2CJZNu8YcothzqWSRto6KRLQFO3IvuRHO9rP04kMXybciTWLD3vrJAh+JeU277kMTrAMvqNv4JqWC7ahJId86lV2QC2byayWwDjzqA7+sSssSeEbFcfZ/vk++jJMcqROhuf/CcQY76xwO10G5SlT6BkwBHMikjAAHCuD+sWrwj3hyAmT89fSRaEGogvVMJ2bhtQGOo3MG0SvUw1q8wxC6GnN0bX0B48l/PSNUPd+u7gt4oy7oTVYetnSk3a3Qw+nqpf62R98Jvw+3Eb58/vHIqANFD/52g7aZyki5fFtlyd73jynUIiAQ9RSFXM+kmOmU69sVT+yNl0+necgqJuync2Q7O3gUOkYHCC+6AL/P4c4BE6bvh4/Hmr20hKHSXgGrARGygrDKHK/JxyNn4baF2whJaJcJmZlIIJfukGzPlta4Jtko12U1CyZupqGORWCVE0QFqe3iIsySbD3MKRkjnWf7b9rnYEiyhSudLWhWnQY6L+EO4HUKY3Tz7XvNHDJZMN/J1fgcUkcBnZ/qL0wQ9AgZEw4WPzjF0ziSzUxdfEadHecL62Y6l0DuyyurctrIafzMtENOM7RtoZMPXxUK3bVyf37enKfUiTvgdoTtlnWBQL4Cy/9HBMytkIS7xwEUFT8CzLplBNzxTUYgWbraTuGasgtoFHY/dDM4QpO+eE5RV7NsVehU2JFZda8BmCP9OthvAFCEKHteEGI2solxZNWTT9RQDlcfCd/WFxFQ4+qL+6RdS9mlDBgIY8Dva/tRzc/a8O28zbQLTKY3yokfFXNIidCvj54lnX3y44NFxavzpl4EsGqWrTiv5ciycFeUmp3wzZsBpcAiVqMl0SWbpKpLxj+QxgPMBoZwgbE8gxAZGGVeVyJ0Zu4QDwSJ88UJ4szwYzuIn/Mg2z3ZtoHYq7EBfB5ndJimqmH0Z0LkcejTphAzDP136WosAxdKj58LcpN6Pf85sWvLkFmfecP8Tx0Pvp/b+Ya1K80hHMwFUGk19qkm2pMzWTYXAWkBMLjkCUnJUQIBAeZAfwiIPgHd7F63Wk0/p5IRF4UDueaU+L0K43pTGoa9zGYAgUUzGz3Dvu0Ai5X/OVn4iBD3ft2i2sFIv50i/A5nzD3afhER4LBDCrOHvtThKdMsweg77Fs/6GNprxaSZ70CVFciI9QaGWnERm/SA/mhDLfHgBC3uqtQvJK7P629LnQK+XaKSdf124qXFbYIXY0KGeyUDFD+YbKKpMiBNz71F+t/jgGVeQE1oKeM9zoyyLHJqW+6spLuXyaWJKRT55geTPfKaTrBHJUQQcKeLxCz/TN5XoV9nSup6lsG9JOcIbBJr7kMvKBGt4UvrVkERC6PtwnyvNQ4nY8Sn2ezf+IvSe3iCgYRjoNz+MGpCG8G0+W/+OjeMmpG3MJMTVNYbcEMWCvAcAgEA7ZlhPVG7JB9aWwbcckBfPJIt7eGgcOjqpE1paO4QxrFrzx/psXvwxgYjrc0LJ9Mv3sx1O+LhmXTUqTgt8u5lkU7LTpxj+xE6SLiWNLcxZ3Kfq+y3nR1AaTsom1X/Y8JlXZWubcEy10z6HmY/YoIIDQwaTTe7GvhkrJiSmu62YEcofBUGA73IEJ7fm0wfbi1H8ZLiIE4luc0HXjOJ0ldLY1lzcx7DlhGrfHXKHv+Bkid6Snrdt+DYvKVyqayAgkBlIk3Bj9q9wcJqUYHbx5W4i3IYfrJdD88Hx+rKto5jjW89Tl02Ri17kvL1m7NBFyiAu6B9EtQIW6y2MxzsMzCwfjQyXhxfXp0gHtHll5oSv+FgRVF0IjLeZ0x/a+88y6elw0V0siSQkgv+QLnc534sHASjFQpVd1OSv28cuLhyJGSdqv9SlCDmjCOY29FGTZ2Nvy6zQG8HkZeCjDXbcS9at8iasDwpsJ1CHDvLHeIdUmSwJH0m/Ez9eAzWPhMwpNmxsKYW9OpnVFgTKnRFXNAGyIrxkbjKVhawrr1wmmrizcNwu4QUwYq1MWRtU62wxioo2i4z99bZ30CBtFTcniSMt1h96PNre7Bops7fP4whJ0stDNeericxIvq3GnIT/wWZDy0BT/qPm52qxhlJ+Vv87ccA0e38xZeq59mk4I/hF/lvDKa1Brf57EhkZOnqdw8G3BqCKPYKJOLZAEbS09IL4mTdg/KPfEw+C24wX93cuaB+paE6mIJ8xkLo1ykko1h5b/AmqZR9GCGWvo7i73tzP+nWNhqaXRLBM0chKC5QlEDSNSvH4wBiETf1TnYu3kjhHdrwua0DYp9eGPqObZdDGsskDRs85cSnv72vUrzKgwJLGr9YmY1URTNEJZHW1vtCgH5x/9h0vnlADV9UI1Ync0FOJlid2T/8o205HxRue/V+s9Pex1RIlf5pz0xOkcrvYxUq1ISrwjh49Ex5sd44GAVqx4DQHwORGIJ7Z7nwhnQoTIA1pUX6H41IZiu+o1NDggUXxfWgMXrgr74ilBcHIIqwl+AoCxe8uyn0w/07q/pM4GjgJ5QoONJoWCKqguYnI4JamFw3vTDo8wsREc5JQ7eKao8jHIsV3GxVoBL4gLr6XoxYLChjmAY4ADBTDDoTe1UhK1o8ZebXFqcjFtZ45uk2nri29Rkg22jytN+J2piZ6xrck7L+S1sbt46jghQ4wrzljgi5N40+gSHE8VYe/NPDUR68n0MiJx28c2FqHJeL4hxZ004KVWcLNa/Jb5N3V4ewmfYy39quKytJxCqk3sY9mT2BcWtDgGGFi6AmwtN9PDM7Qjr/8AglT35ggJpyxJeN7kF0jp4QhDFHDG3zA2CEimfZqAYGdV9oSY31SlVSiYLt5gP57A/9bJllVlQnB1hVf2pVPXCpOvC/Vuyl+2mbRm+AyDWyZw+kR1VK1rcXpq8H6N5ilEn9qyEdxb8QJO7lP27AI/s2muaXwabKGqwomQqer+1Wg03Y/+FxyWdq5BER/jEebTaK0/nvI1VclcyZ7zNzkj8YAh7Ky+5KLHJeqkaad6/234hFOf4uhUIiFMpxQjDVhl+pWgoMfewSYoiQ4/TGBNVWnCF18uKvRobHaxrZ6qmDsfYeMdnKV0RMyFpcoaXschF7XmXWPZWON99WrfH80se5TnG0b1TsfJONrQccYX0vEkT/f88xdsicTg/mMHWp03V6x4mUvMbM1gi1gB23gl7R2izap/zwW4HzM+2ID+MmID6VzNyZ18gacdi3PYTCEPfNNDy1qZzQ0EqBk9m4Ytyv5VMC6aB2MzqtnmizsWQeFdah+dCbPlpC8j9nSiMp3fFfNFkv2sKhUjQz6AWqy/sjQP0wBBOLFZ+dkcP6fjDh3MCwmZk4N7FQ71bnlm4Kn3ibJQhoZNw+8NqdlHb+/slw5aE4sNP0IldxbxRrVtVtKRLm46IhA2px3bgzvgMhBptHWWUSWy/DC6HhNVxBp0GKFUU0T98Li6K4bO6ItxvWkQHZOqshT8gOeJ9uTdnrniYP7kKiZE5XlbHfeBGxnShMkyiDbVteLzrTD5OhoVkXlTKVTMSsJixaztvRoZ1ipxGTfKilWINENiOQv673V4CVe4jS/7XCEccgcxQ3tR60RoZV3IOuSb9BU7y6GRtHi8mu27A8bSGfttuBrMzrn+b7Eiw8xC8QTVFYp87CjQ0twemdX9asY3NApzcaxUdpF87MBsSnAxs3vRAz/RQ3DWx4PA0dIa450wJRcC0oT11FMin9hbaHAmWSrPmBSXJrhQPpVB3BRfCFMBOsjA58uY32/qtka71fcFjMAiLPSgCztW5v0XQlgtaVjFtii18M2e+O19Yym7/WkLcVCgsY70rzbn+PR4Ux6GQ38x4tbqxC+NZe0+Nrx/bdrrrg+8BUBCw6RfXPN0pdyURf93SY8vOUAm4N0gl26hbzrxd/BS3I3Aciefewwpy1Bl/8mBU74/Xtb28MgJuX+9Pz/KHmNHc1ifGJvB9rtuVpCefo/8FwQkeBdbpmfEODolCp152CssO+sl3dmE4S/znE24YcbyuvVTpfGxlGoTGRZ/M7nHNePYlwU4zPHiNVChm97aSnV7LLOBVn30JJzXz6/U5A5oo5xLkJI+zUkGXzPir3mwQYsUfVYm5nG/a0eVXRyghYEZX/Ee18J/PIF727bwFqTuyx87Paslz3n1csHbvm/+YvNPg/2lYHdP7n/y8QArRips3OUqNim8lianqGuBbE6Bw2MaSzIud1eW+qF/DEZN4vGW7tTyflpXokQgWc4oI1VLu/eAaDG4NHfS+H1MLH+QTiCe4N2WytsG0CZyvAXH/Jg293FfTdT7tt2v6hIgSBFDZGxi6UR1R7UQfr3b0dr/eWrSE1vZ/isF57hFRWhWhqIQi08ZHPSf2/Udu8O6WZkY+Ww8vkRStI5HzmcEPmmqBaLpiMuVv7DK+Y6KoGqignvlVN2nnpIqz9f7Ziqyh42ZsRv+S+ERfsC9uWiocVzmCEgt2DWStI0lO4n5SQsG4x1xIwcOfLfjXQI354vRvXq54xW8isdpKjeGqgB3mU5EDE6Pi8eqQ/IAyFEochl8Wi4P7mLkMI1uU3pZopBwukVmsI4LQB7pDglIxgfc4KcL9AtifHW7p4qOWujD0qyoKccx11Q4lZVm0tUuQRLxkZf6IcIR+Vw08Panocpi+MIzRfg2E9z+s9uyzz4WPD9MUBvHboJkl4iytmgxES6jiGdTudUTemU8q3d1tNikvwVDwWzFSpOe5FNx/95VKeDl8np57a3ue1D9/BJfvXRd5yI0uX3X9NNqhAOYE2MwwUxOgB4gu/c4yTgfeugV/AfSsovq2O/IHwlqEFuovjUqkETkd3Qg/B8P2D8zqO7pA4CrHl3sWAtfF+7oBEE7MzQXEsk63cbWuChOKnrN9RSDDJgqu7Biq0RBjiVfO5TLb6Ftn10eU98tGRqEJw2oya4woFjKLvbyOxaZ9BNaWU8siX6jzqnkZ0mMXwqaHvMjjs73Z2VdIsmhM+4wRMW/LnW8qvrL6xh5cdiZW9unsGYmbY311cQy0fIMnHubmj3jceQrv/nU8EZr9acqfZ3Zqr39MqE99gvqMualF3gBEcbHytqbyh5iw5x1juwC2BODCIVsPYbt9SVoAryrBzuAynCUYKmD3IDC4wFG1rxQ8P09IY6soB+WjdDUVO34gpCxg9JBb0OI8675DW1bRlo6XzHfmV1/wGEw/Kj/EUjMX/X5XD4kXxjpZd8Oqmzn5kgknGCAsBP9wuF4j4O5l78m00hCFoLQDedgmAtVzmlONfASCMNuBGwAop+FRn7sLlVc7qldDy03/BizMgPN/8W2PEmIiDzst7y8tAN6vcT8kB7tlpFkI8oyk0sj/OefxItmxo8R+gvcXn/Rluz4PbNfx+rJNrY6PciqcpGQa4JTFxa6IMwtreuzJFODYYHM465LnHsXXvvqKCL55zqNWd6nE+y3Mj2lDlFW+Tkkwg4WQwcujs+tz3y7MoL2D/wsIccaggcVjoNalCzHNMlO0PgZgf1AXOTzPRKhXxuZP5hWe3+LOAl6MAl35VqVXULEFfjJU81Ny0MUOGQhjornCtUHm/2fUTSlAfsMtiKTSAo/Pq3ANp7WtxFDxmZa0u9r2UKUNCiGRHv2rLmLg0v0tYN7ipErJhLY9c0q9TON0erdNaaJ3Cq1BNsRdVeJMYePvTxOjrtWunI0r7ic1WoYaADhcrwM79VtDFDzFqxMajDkOUxFTKemRecJ+SgozbUSverDFuO5kSk9efbWc3lB6VAiwxLKVi5yOn3MMtEkZ4yvjrDAcJteFbNvJzVCAPcQJnkUsDi4K6+mjwhXaFuA7q6ynspeJ/lWSK03oqPkARJFfZgMWCyCd7f91vybVc7YDRdE5b0WsFKvw8J0BRhM1OWSUm+kNT9lT+IWnhX1uojgAddqv9DuyE8hUj8sG7ndM9pMum74pgDxYeWpSYCWAo1hd8L59R2cI0fTHRCCxJNTTHDfoJJiXGx5HgsbqyVEJrKSl5CIiQni6Nq+4Cmc+xsTB+bv0A7xyVkxakWPUAnqbrV1V0lvus3uGUHx9jlXuV/KHVLeyFF7SjlYf7hyHtj9dS2ue+2d/fKNBKyVejPxx7rXL/H1htNQWZMsu/cGsU3mUj3CpIHYxr1cHPiKW6p+MCapU5onODItOk9W964CJXuR93piauUjhWSw/frTb/PXly4gU+1deN1UpAQSAg9nEMi2/wQgsdPMpbR7jJn5FEH+Rg5qhaO9lmi8S5B4TIe5gAI8qKL9VlM8QM70MrAVu+f23Ks3hW0DlUIKHNCwk12ABY3ZGfITb1neKHwKATELWaKweMgTheSqLUqIf18Ijgys6k65mrkvyoyL01ysKv/kzqGiXNQ1Ocl/PMHvzgcTZphYnZb3s/SXMqsGY/Lhxo30rJ2vLnvgkXRqIRBK8sOreJUtqO/MfcxEm0OAUaQRZljIW8xOTGF+Ll6UVCnrbhrEOhXdJFqY79rsHtBVuGib2ZbtqIP5p+12A4nwLwIhu+FJe4Mtj4GhXJ4tx0nAZsnzkgWc4J0lLEWnfsY/EONUnEdEJQwGXTKD50SXSfUixUylJu5Y8Cw4h0OySZg4TAzu52jmqxyX+W85Gom9N3kWc3QFJdVfREyLXJgzi9BtkYiatOyZYJzClKqG/rDk5qOKRlkjfmUe0CfcnQsQ5xIJvM4HaTjJHO84R1ynIfzbZlzmVoQA/EHARefH6SuUqKOfI8FL0SJd7bzhCRlknHlPld6PV9UPxfLH0F/Pc98hXAOAiFO8bR9f+SYdNxdh1cAQb52IFdPgC0tBHSmy1cKRwGqpCzxRJ26NoLxXB9OKCf2T3TbmX6RLtW+kjHmH93DYpwDKm09m1eMPkJL60Gk6aoNVDBK90/x42fKp5kISL9KHlZEyAwNC9iY67nV3iZnhXM6VMROjdwJx9fbMnlx0mP4M1UEId6Tdf3X9rtSd+nWeJy7uaYSIJNyIDjvXE6y2ymN01OXMIj//6/dKoBh1rVth8N0KyW3c70pVGueuBJsBEH0JEniPiXI7xCuTXFgaE73szKF3YOBEaEaev19hE48HgDFSu7CmoCA4ePwTXrytuYhYgAkqaXw/BogNZkjPKXdo3B+COJhZXLs2swCHDDHeG0heW7oH4FT2d3ByQQMXGm3ULa+FMsEZWB1q502I5npX0Xf9mvWT6WWpo3fa3LUkS2qlfpEWRYJAHsKU4RhJmtpDzfeqRh14jlzLegYMkBPfFA3M7Jfq+mSv3Yv+6iNUXdWMY4oimRjjshuJYOIayChfsCiX51wPbcWuGheLo8bZDAFTh3qA7YYX9gXMmHhD7Ciuz0lv3RoEYYwWAtosiiI0yroOvuD6VVXfyKkZkDXbnZYonNH2ExNU9aMP7Hb+HdyE7//U8FDbr6oPbqgYYkT8ndP8DfvimCGnxYldPoH+19iUNW4AdRjj97u7CcHtQphiJw5sn8ExJfKHxPXvtkyKHVvYDeyZ729OMWVe8MMQ+ey+rcyy76T4CvLi9YvG4JIV0TksAaEUqROa7RZfjnL1i9e4cOo3xpTrrnVs0nXP0mvSGW9y9isZkAc+qo6TCMxz9mH32BB8ShVDsY1V3pttj5Q7Os+qGNwFKID+I5c56tTw5joV9SLLX6KSKlAR1sgygyQh6Wc8rwiyGKCZz3gT+DQsqxQo2YKGw94esoGBJd1u+wSPKJsmuN4G9s4qFb6td+RSNmZS1h0LoVoSSK7LPUaV5kdEQ57pJ9S/KFmH7YunACyqFPnPOVzrd11ESA4gvSiYU5l7G8oE78plcA7ZR2A1jvmQTuM2weT7/Ncyti1hxZpboHuCoI4INkbaCO5z3J8syvUYlR6CDgoMVJ6U0piTANGEcf2IWfkfP4vp+e/DdND0jjsXH6qCcVp2sTN98R0felEV3x7G45pMFW4oJSxiTWwNpIIqX66OSO94R/n+xqBFHNwqDjCHLsOjC1S83KA57EOMcu9L5dNpWYHSkOPO2UuoNS9CeVngBWQqCXXedS38R9Bod6O53xThOFRS/LyV+oe3M4VhpCWCCTNTLRSTL0GUSOJZ1H2A0bYnYU3wG6U17NjCFPaL3Aw9EJ1MYww5effofipZa2GJfYHmRC9QQgBcjvRz7BFdhHB050YQ22X0TCe/0wpOcuFDhQmQhtaephrrBahteGNHYKDomdT1QGwPXstzr8GEXoCiKZuMd3EMKu4f3nMp95u9edpYYeheLGIGxAitqF8JnDj/Rjg5fKoy2z1gJFaxDkIbpFU6ZIBs57WBx0FD/sgJiDpSd8UXRSFDzcSU/bX/pamkVr+4vRZZEyIYJEF75DWGW3AG4LKoVUT2enMDYjVC96s6d+eRViiwRZPUDfrkDh8+u4PXbpSspmXIRDIiSU6URoDUpeMBj9//AyZfmIXLIaNZ/wfGzncnSJWP1WOewPVJ8SZZpjLjs8e8DMtLHTxhZsbCr7iUcoqntylb0GUM1unBD5M1yklUzt3cA9tjye/MnkNv5RE7DJFVe0ZZPht0mFHbXrt91Q1o2YrpcN6OFF2Uu8Qxf3vgsPiWg1BQCFgMp3pCgulqZxdCtrck+c3GFotDBnFF7qz3E4ppHxbThdI0Nejh9GLNxZxxtAr7jeyMnBMKZo1oFz7QiV6iWA2dtdvdtT8BBzLURfNUYMQYulSEyjWc3zu/KSfWau+f6jmeeJ5PZ1dSm+JOT4bSvKIEJ7ulaR4MBaBDFOWoJBlA44HmDSQGoyH76R2czt3eP7qvotUI7jdyDDxkO1IBbJR0XkmgfZZ1q8nyCZhXPZi7dVL/MwcI3l5bUvFZEnXU1cXMPfVfqkkMgMfyEvC9Qq3XihmuHqeXBLWTaGcfmCB0HChRdpp8nvjAkzgE2OPvGKg3IDFlOspVyfmW6t6ZBdg7WXCZCoqftL6ny36R37OkQnepyjyMTtZmDz5qaaSkbtrk1atC6hXON12VWEb3Tr5W63sY2H9WoOafMTbQVMtZ6r+8ZWFjmiNE2Y4qffXzcl928nXEYzFiTfftDqnNH6LvrMNhrz2P+bFw8T8003Mg2NSKla/jVQZVpiOr6Z1g0bfnousmMKwNUlOE03M+tYR9phmbB+Q4FYPD78q424AGkA0JMm6RkmfxL44Gt/aCvR4NW52PgcB4Jy/w57iJ8XndKxnUyX3DDgUsnnKC+bG0NRC6nkM369fqNfcHM+6c87z8MopWg1Xu+zP6PqJqUlQ9s7iBe5P6KGbv6Iq6C1R4FeVXETU7IETNXyVOHdurwJ7HpDXACLLTw998kHJHHHVonZr1sZc50+fF3NMYz/7f8P+tqQDXVOfzv1PDKjjFpVgsdJG51LmPAzSQzjb0r/TBKZigUUgi8H2oFjMqqqI7nHCks9oFYtVpWQ8cG64eXzwiimmFN7eXQBNnnAdflKUb1mgGGcfjijmVr/RtzyKFDl7/Lzqnk3nC2OtFwop5EJYve/BzBMr1DCS1LmQitC3I+y7DavmPc4q3WgStLf3gCqs+OqmP6fB61VBCRZsIwjgY5sPIvg5YFqlfRGHZ8GOJz1k5eMDDEWdVe5n8RUI7RKNFFA/BU7XebdRoQKZ/tTkh76kC3dpO9quPzPWi1P075nn/JjM/BIq9L2IuthdIWCwr+VIruraXufu+Rfev5k8k2mYb8yTGsNilk/D30PJwbHRf5ikc4Md2hDdc7e7z0UXgUe/DchrLFgMjGb99upMF+d2UVg89QKQFyGr7nmVcwSefxI8QDAcDv4urydlec54ZW0WvWL+PzmK2HiqclNGYCh5+ibjpX/5z3zksay2iIp8kf8ADsLIX3+s+3whMzQmdgb0XI+KtOI2UYR1G72EwdbP/VqdN6AuX1a0new1zN0Kidpwbt4nMFtIrJXsbY6NU2JBxuo6Cs1zQzRhnrWbSahEf18wJG/1kTMwO47F5fgcf0idKf+8h48V4U9eFn9HP0LnY0ZVAcP/zAV7Eqggjn4np3kweQnxSxUzw5PxlRQ9z4m+cqmSaKE8/sJFk42/dv0EeKEJCO/06tupSsG4uTCnG141RHlEQFTiFG+BA8PEXZO7HVJBQoIirgivp66WPrsQXNhn1YEgEUk+kEhe2jDlc8RLvNXQikCycTjl09PdVk6CvQjatSA2OaWdfooCKQceO+6qVb/R/DCjgvu3n8gQRqTDrUA5S4NHsoTj4gWRQA6fVqu2imXGCX4P351W7HerI+i4eS6H3mm+edb726jXPGHzTWt+l4DQ1PkH9FVurL+8m2+r/EB93sFfaeWDgSkAD7oboka+BzxqHS/iQECc+DECkwtu3GD+4KtgEXpWJpA3PGX1gG08W/MZ1Omk1LU0jClOCxiGVa7luP35mcDeGx7K9fympLKL2rsix1Ri7RmuphR42+n1CncqZy8sFtad8e5dOxseaXRgadDI9DsksdPi6Y7AMFchJkDAY1xlg+hIVkun8NCN91mjlJF5LvXcpoBfAg3VCygkj0yslLbnaHGpCD6n/6KAndKPBWY0cwnPLUuqXQBMfYhaPx0nIz1DFK+X2Kxzi25fbZEQCy2j8fvlKoCG22LqHaA3Bj2uDAYCPSwyV5lIfbnLN6hqN8Je8+C2O+Qo8wsoVczlfJWdVerFw9oUWEB2EQNbQwaq+0zl0npwZZVSHIJiID+09l9ds9jzhp3hamHza/S08FuSG25qBEepZm7+tL67gFQst9jWJLCwUEw3cCTYE5kq76Bv3ubsFCwa0B3QbLigj4HgRkEhghgOJcdoOtfwAL4nTiil0fdIxP4FCEaEOkcV4n7Mn/TSL7+Ask+VKBmoVg0zrq8ZrDkyOqRA163nJxzeMT/gWBsibQUeCi/jqAKakh1UsXiLf+99D7FE2VrtMXl+tavJbj6ySAcPQr3RVSJkva8vxODHfgNU/5PDFWlDmaKyeZzqMhQpHJTeQgHiSLeZgVWsbqjoHTnMRb1JhvUe0DqMb0MikG8q4CEGYBtvuIzyaoEmHoFktkX+dI8oHOEhK6EtNl/SeLyKB2tQvleIUA0QFKRq+4L7o3y/uKLrAipUW8mjICIyGHV6uHYwmN9r+oZNpKvIROjyttESnQ36Bz45C3a5/lBGUvBjwXImPUhQIEXG9Li9gt9tR8M6Yf/SvOk/vN+6DXFkogRKAsAxryT6sVo7z7LqbRLkQHZ9jfY/O2H3jzXUAqXj34Rg35QHDX4tvikIqvYBY4chTfasxEg9i0F8AyRjQtbu8JvrFcQGHC90URFrTTHGiVr/WpXGkQ0GXcb8bIta7wBrh9Pvt2hlAQEaCWcQWV9QHQbXu/votgkEq9yrUD3aoqXWWyCEvVZt5IWzIcvo3nB9xTlV9OkyJ7B3roiyC4RzO7ZJY7cfXxxHXoUVXzAJ5z/ef1eWMdBN3ZRj9I7ABPUDVDemNJsPyDX+oMJeOZqJ0NI/mbsCV+WNzrB97RniUazUEU0koxVsfX9byuPVjFa5ajhLCY0JlCkH8bmKTaeXzHsvFuzveyEqjDkqQvCB4HAXLklUrf/34SsHNFNabkBvZy3ORWGIaELoHv2Qf5Xu1BsACbZKGWgALhizBp2nSXnQsZyZVnJJHMr/wr+vPMEKfDDUrpdywhEoBQYEG9V4QwnFB1U1UbLPwLKpHNP9mSFMwgF5yIFiokB9UD3NoCC624lwi8IQAD+/DoV6jCRdgWKTzgtjtQ4+vSSjpeJATHTvUPKOYyrFBvOmGVHfI8zfZOhHT3eog4tzJuWfBTwWx5z+H8nysQxQG6uj+Hadxi34sDtHzMiKnSaEiT+sQ/2iILmnvPK71oOYcyuOZk/v3CQWHe1FKwd0tJZGyAW4SaRiaQppskSZXZPn9gDOuNBnxPSzdAcxfFLZpHjZBlps5M1EH1MMuzKL55FseTo9sIh6XvQusAN46AMqmYqGjrkYEzPft77W4sIV09YThURnyMR+ZVG4gRft7Y3LGDc2N+0bb0s/cpuGUC9lPB/zb9OlBzKPWg/HaZv7q7JQ7RuRCSFAsFjQod14eoAfUPtoEHuNlXyi2v8TFEJq2gkdz/ZP1BEnttyj+C6iNR/x6hZxGWo2kz4xNdEP+acf+SWA2SYcC5FvzEj2rjPBjSlHZFrwHQn/KIFvrLfke9EVNCMpG59UbBWYJPaYZjEnL4YQd5QGP+B6Z4RIOTcafYkKvDwrtLLf+pKiZv6iy4USLmwsN4htrij5cep1mBQVu3omNjkb5RmOUpeSZTuHHAIAQugud3ymaSMHdfQ47lU32o20Mzp8Qh2dQtarVtIK8N0xHxd4NcxgdfgYGsZTHmb2MsOO3eOjuI+MAxtaKGlca6svRyM+mGjwLnRQnolEX8l3Lb/gu8Vz46oKH81dFHHMtrmqz6Q6o4HIsRoO5lKlOu5pWjRCb9m1lYQqcQ1UvXNtqxOVj1ZuLCF2jE/F53hS2FhLHF4XHwByPQEPUoWc4aihAowXBSBEl2uuxoeX/rIzegksaPaxypc4g31Ge+N98BAxelKIff4MaFR5AhFE6kQxsQX9sxHNfwxflP1qs5bEmugYqJFcwC79wlGXobpi51Q4DmaP5j3XD9mYlhofJ5ApUTLF47QAMqRs0qbkCsHlbatbluDIR68FI2D9n8A/XTTW46TK/sk46/nJy0VK4pZ9oOYRkOz4KHIbO+s0d6+/bpdJJM5s9gbNR3ITW6tzPfj8XLbNJ7zLWV1Mds962UnvZ+rTi2rOkv3LDgk0dStFNKSsHgsAMAzCFGCelL2Uo/avfNZHCjL/24DzERryoOCWt2DxEbcezRLa1wiMFC6zv3zcoGuPwJw/PKSeAQG2IPdC0NanSpUpCxNl4peN3lWEdfXNQ2OByNl4lQq3bidAjHavZqkNySopaUXkVCXVvCQa4dzu0mMMmrn2Io7STBNZvtRRfwRbcMcf4UULOn1x1RJ7UuuJtYOzYkFDlpFCR1jhMQCwJ5A3zG3Fw1bkLWMZxmL/ULB9HiE7pI3AdIU4QMbkR+QyzJbMcPGBd4/60e4kXc49tMdHrvYyl1kKv3B6/SsTK+slltp2jR8+A5umCIEznrvcd4vzRU7G3L8eNu55+YKfFmUNdaPY1ziBBVNL021ltgoWxZGpks+KndWShWyYx2LtE4W9MlTzb60vbhRpLozL0AS9QI/0HdQ6YYkO6i1iZY40v2yrNTjTkSnxR49/bPNmfq3fo/7/QGt2W/7mQtLJqksTn/SEuzYYIUeDMCCasWaLQ7KZ5j0/bUPOJF2u7s3OqxR9cNWiVghdK8S27A3CfoMtbpYZ9tzbMILn4U3yjZqrywB7tNKazj+OSTmBnGBc9ZfPnRdWRFAx56FYsgcW/aPOG5LHES0uPkIXs8tEjvqpZw0jyH+TKkpJ37cUh3oljiBvPMxqynLr6s2kspSHbGSUF3tUeXrsJ4EZwAjL5jc/g0U4JiY1kBWNeYMos8PhbtaLvgtHxRssZlE8oOEtl1/EK95CCC2NiG6tsWWkmcVQmBhNpuw2ELAoxmVzmPrfHs5jLWnDzuz2j60Skf1xXaL/v0nlkMuDewLiJtSOD7BiCHB/WTiQ78GXStcGUIzjfEIk5ijSefx4teH73H7o0a5LHHK7i6NLat7TaIRE2SESq2SpAByHZjLOdha7zdZj3jn1a1XadtLxOLD6CaiZ0F5qha7VDpupkN216Tsz3eabwHS8UHWC0r+hDgtd6eOUAxFMxpmBqjhJoAT7xbPTcaIGdrn2zeA48wtAYjgkqoZzfTADyKJ35cge56r2oHvzd/LW3jryrav9IQv9QqiXUkZp6l6c6vuBpZro8WbGwbKoBFQypGXW0eAX8h/4NwDcS1IDh5PJpM9+yGQplrkyB9qOtycRr0oxYjvqwywHzVYNK87oe63n8iStHpvitQLeG21cePFeMhkLG6LEXnO1JYToKSYuH/T3suZ+nlqfD7ZONjxCaB8RIB6xeeKuF87jj00Im+j+YF+DYM4mXnFHkWa45jDVkzzseaNjHf6/Uqv9pzd14QKQsnFZLLCSvrppBSX8i6cyH9Kw/I2T4MtSL21jVbxxp1dTApXJu82nmLZR9fsD5FAZ6fVapWE820q3LpFbJA1HEm3jmEY9xOhjfcC/6TRUm90WG+Uh3EUltEepcTe7JDTCd0M+dwyEHxzYqh9hNrMVRspDekxQccuqYTC/BOgMwccRKc7AJKPWXHjqB5xZ58K+DfBTeKnV9g1XtITcEENarlSaWQJtlvLtn82iS+7LCrpipaaYQbCMqXWw85v9ob7gqkKEmfJmSk+osdkonhMVUuhGBRq41FOs6lslEnPRMAqnsDJSaHa+/0AHNsjO/ScGZaKXGYAxXRGbE3s2lWU8SErxsWD42Y0As3xC/C1RyiaZT6ewe0J99goczSWmXUNXhsdVowhgcDMuRwNCDBq5MsOQdkIDO3BY98rdldkFB0XzknV/m9IqIPCg5fuXAp127mMSX1uAANOXd4Pbiully+GPT7uksugbrWUkUzMYMBDUuXC68D8R2EA5AK4Oz2kKa//d4vCIHDRvuF7Ly0StEvAPJgmPkp9JaI78t2RwTG96lMRqPPQdxJRZOanPf2pSLoiFF3Ij4QHugeSz996zMYadyP8160iMIuSkdO9Bw00T8XOMGQ+lNgYnQK1RRlzuCvQFq5UpKYppW5UzI+2sbpTKjtXcRaPunMAjiIH+J08ptXlill/5LIOYo6XPBCrzXYJhRpRWDkxna0o1xHdTXE1ThTy9+rQ2hWVbiMo4LqzcaUp5LIa18GJ9o5ZnIt01whvcYpNxLiBJkzMjAmvbKzmbWGyBfkRJgkwsPQoJkxaZsA+uQSVaIMFznMFQH1uKBvee2qak/jjE7jjaCB8N7aETP3UpucT/E6qdrAPNgwhhWPSe5nwWbfl8DMOLNfE8vQfmHbrJmMMZhX2ZYscNEfG7d9POClxKNJ+luL1bhMRQu/2zlvAXBdH69AdEHkq+DiOy5jPqt4Focw83wdVnZQzkxuiiRJKLUJMoWXJKie7MJOsXLcegd4cf/qb898PYr6hkuwPC16xdZRmZBrhJh9v9IchV0dtV3g5cbGqsUIKcld0cbojOe0Soq7nNAWJuukWl6mU2tIPyTK8oexeEu87q15HpchXIOl/IBn71j7UyE85prucf5fw+IhH+Jl2iP6s9lhq21FNUES+K+2VucFAJmkY1hiZI5cynB+IrJweSV7EA2YEkmInZzF2kyTuChvCCCtod3sOMhwVA61XOSFerTEKkBPLHPtTti31T3JsBaiEqAwoMr6cNHAaDWOSHfp3TY4pbU24qqRQuOQgARUF2Bl57w2mQ1y3I5YNEQFed2/iWU7NBKme/WrNIp0oPBIbCIc0otXGEW3l3lY+irMoFDUx0YR5AkI5VUujcMDcsajUzO1HlyHOOpxw9ltVA10FmCPUoTWsk9M7fpRX8EsIMqDihqbjyApmrLWxHWCQO9AdOANP1V+p2GG81fvTKTR5BqsLKOAPMSP6JoNwsJwmyV8USbqUOj3o07aCO9vfH/9bhA3ngcE19TfNtjBWiloy0/YbNdGOp10WQAdw4ZNTalYEH5eyYbA6W0d59QIqmXOyJFnG/QkZ3D7neMNor3U4vDE828+M3dOhhyHyya/yCJMwbGWG/OdzQowubiLw4ul+e1VCJrQchGkz0E2VED2rY41gS/HDOEVSNdWgYmvdzuLWKQ6uo+Yrt1Ome2jdDk0BOGXNeE3+mQFHj9yhfLbVjMfIqiGz7dXytYYEjVUXyNR9rvB/onQPM1w+BBkL5lDfEmjqm7GiVPYxSJ4ZkJhqTyq0QZNXQqrbXeliU9EF+Mvd+EDe2/wxMYb7UjR8NdxKJ/HBF9VkdbAxS2ut4T6MyWLcUo+8xQo5qSa7D2zmvE20x28uPzAI4fLFwRz/W5g1F4KHejJdArH80XxU37qmDIsYc1/ea3t5iIjCxUMnr5uzRMn4Bmu9lpjRNrd4ZklhNbzIQujemYhX9O32to9gTouOLSxckbrCI6MgO1FRjHWd7HbsXwQbHtj7TXnlU4JYgnvBvoeVxcZQIcL41xCU3owsGFuFMF+PQCPIE20rOsYALD312b8mCi2IihA1RdGwp6Ot7GAtY0aPavWiRhd4/PaT7+j+TxdLjzHS20sZ/2119RiSlPxlvki23cOe01jCAhuX+QdbrNGwgmOR517BkUd89Vp88cQzbmMP60AAgBmhNWjsPAxTKI6h7lPNHYNn6V5lTnnCK9w2Nk7mIT9p1llMjnNIcKX0Tut1yChZ1zP0Wx10QerLKnUJ3+iSOyeogdE/HL7WPNIFfBS3n/tFV2wSuEUQrmKl4LsJC+4rdZKTCrc4hECg93fj/KcVmQH3RokpzaNSBDtcZnaNZvxtVIrHze9K3yu79CjL3rAKU3YVVPhR2TmaCAaKIxL0zZubu9OLZUX4apFuPSieVHze2rG7R8SxnJHnFPVQ74ASVt9BbFZjslxS1D4zfy59usVCxsdlv+cVX00M+mxu4resksF0IuunR8B/FXO04IfSc691sQvlneop+GXVlwnbK/u2Lxha4ZhCEHftx1ew+UqIBhhv9ry5ozk5urEb9ZaDWlJqv9E1p5TAelqIZYBKuXvD60mIPcFoMOxQBhaLoYhq96JpXaLIL5GIdClu1TN3pTMai2lyZE4DygowtfMgD8dXrUnAyjcQg9oD5yl/0Eulor6iMgMaBvitIPX27WllPgVNgdTOQY6/DTUYUE75uzEd9QN5xsOJ6+EhX1li0NPRixwndwsSQajABruHRz9ct/zMuYH9rhgjwX+QEUmU183DDjDK1pQT0dQu2uKRIAHcbEuVp+g5u5+O8zqxAAca8ZLsa0Lzrf9anXEi0/i4wgT0KmUbNHTUNu+ekuxy7vO0S7l1kdQq+B9oucnqBEX7vVWgEDix+qJcrAcxK09Ad58WS03bRY1I8g+F5z9xiYHyqwJ6sPdZUp+JBVMDSqSEGYaHmHX6hBxN3n/mNSvA+IxGonHPsM+3hS4+ozdaWp6X/ofv4b/PPVx+DS7WXpZJbJ/62ENi0MTlyZsBLeM2GsJdq0kCZ9xpEZtWmfJ5900VGcE0ty58WSRNdAwxPYHrMI8zX0P17+/pu8O7yP8t5MjoISA7TlYMvAtEsqR13MiLgY/gvZPC0zyS9q92Z22JNi5s9gGs+18TSEScouy5ZzFSa6FwWbTrAnYY6df8Yr4iXJ8KApYsJtFPHOdad9CnsvWdfELgqJ+y7Er1eLdzX+TP1sWyolz5K1fJauns3wvI0dSv+cNeOKtP23HWunaMS7IEA+mPGKVzOlV/Y3DxguptxdmkNKbLRnjTyPOYJqodnmpzySa4hmpcBHexCAXne23jO2tIpBbhaVUP0hw4AWhXLb3EJs/MLAjzsRjdw8bUX3pOhPtw9ZHPISJ9i2S424DfhsWHZMb+4PCUOGTEdHWxWzMYJBAO0lI8o47ZQh6SwEBSHCYzNbQFtFbAjAuTO4FDGVcyHRDhykQ6pPuIQotp6CpKkD7HnCqxZK+3e/EyZdpTJppn0w1Vh8wWp1tA2UHQoZ6gt7Z4k0jWPP38Rd87Vh7/c59VfeiGo79iPZZ0pZzJRaD0+te23BKDn/6Jz3txJPF5dM4ppYBf+z1nxt0m/a5r2il/HETNnJx3maNedZvtfnbaJtBO5nHIPCoeFK3m62hQi13TJ+GbEOaZts/5naVZwj0jHgZso4/oqQU3Q795zMk7RRVbOcsBR2i4NzPifiQNaZJUTiopql+r7G7cvY2USQyHwjoLEDjLGpYX/W1CMKRYmcSFOTXzScE8TknIdbZP8l6prlYcYxCH/j5CjABcJa6zhDlHRPOoHxSowjgn8eE9b2eXnXcVX+jWYg9nyllZiR/orl8T0aebk/NLntTqEbdCMkxZGJFyXAXOWn2ABy/YW72PXkspbRHV2zxmvBSQc6Qp4FYMKbS2rgX1LZG9nX/gc1MX/Be1NfG8aj9/re808AYD5Gak8Vj1j344tMd1w65xqtwHuI0PpjyXCgUWeQpwByC/qqjFRlKx2xkjHjNE0cQfYYRVWawE1Qsv4KlF15iyR7NaTNpjKusRNvo5sLob2e8rMaX3iYZOwGancrQuXwhkrmuK/Fsq+CYzbZSXF69jVI/KF/1rA+c7Veymce4TcmK4GHxqJZSZCC528BIn8t6OSxR8C9KiFoV+klcde6+ZClpO0CSTvKC4QSxakPSQWdYsAo477BUCH/9K5/oGh6ko6qKZ67y48ZKrx5tphfmAtJqA105VqwKPZ1pMrwBEjWd4337nsTi/BkzGMrCaTwrTxYsfTs6UiHgecFZwoIVT0P30FaWgGT5zKsw0SVMoJsA/mel5V8ez3v4wTz8y+xspqg8yR6u96K/9wUFNwV9S4QXiSEY8xVY3nQcR4Cp8whAe7dGviySChJwdo5ImHrSPwhQO1h1ClardNwFTmDl0MgXV++nhckJnyJu02rBUmDZuPDhZNfbxYIOP3J0qGenGaaMFFTtPQB5Il4yjUKuzs/htqWfkRopVTtN5j6liLZ+4U46s6sCIRv/wopFVgo69SyN6IXdwrRVYEnlKZq+9D9tExuYj2Mc8VlCFgFUFji/S+IXxbLRj+CKvGyKrGxpkt6jRBGov1wBqgcJoH45WXMdYf1PqUvJ/e4LA4XuZL4WPVNyn51WZUqqCnKYtTfYHJDO38DKfsBPmAoiwNX4NdU3XV6lKchNX9aKPMwDDXGJIN0Sq1EM9Y2JIM779e4QoQBvX0hUn92XDhN/WVlx6suHmbhXZ0ZsuA5b/02yd9/vavVyvL53bCmcelk51/a9FLb3/R25Yh9F4QERsPrpIlXnqywMxJS7gvFoM26EOU63GOxBFC4jLUfJzlB2hpaqYDYvmwok8RWTCPsMVN4n4Jraxh4aDOp9eWu33ek/hiFH42Tz5jtm+NQOa/RfglOpuEHqi7FzujmDOUONqmA5mAUhV3IsAVbji19Rp4HGbhe36f4+np0UXymnEp5J0jDIduZzL9M7400IakiXWjyHw9o4lP6bE5eu/aQbr/mOQrgF1FYt8lpECPLGEvQH84tdG7m4UZxiqWLlAocff4RKmHl2NDMSgkvcVzLlGXcX9TmDpN7ZWNI8WYd1G/WTaERfzJFGZVoT+TI0zSYGA83eXiOxKgzZFIrhYtY3V11wiIK2Z4bI/N336PSFV2JYSKsW0bEcq/CVQ60aRpyamxEN3qq8U+vvZbPemK0HavzkLiS7IY3cKmcf8PzbrS+aPDzub9ivSaA1WJ1nXPTYFUwxZ57DcVkHi3kSUKpFROWkL9+qxdZ7ZvWWSBA8cmvXoML90AQnghUOsRtPED7YWxFBggFimufkSlynS/fbntiC1FreUi4W+P806bKyJRkVtwCNBe9+Pe+3OeYLD8zaoWrsdhhTtMYpXh2K3ZMdrLBOkMNdd9LbqCjHKJRRzpIXMJN8HPZg4PhnJbOtBmIg8g/YibAJPXHJbv54oo1whl17H2mFYlyTPzc4c7tfO1X8bWn89FTnFxmqxAYaq6mEMgoQbURtFsJ541SGf+XzQALG2CzejBjiZcVILiH7GVLw6HTgZmnPyxO3JMCAhApWiQCpEfcshiYeNRPnIxwfIdVa1/f12NTUtvl4Kp9nAO/76dBBHj9TkI/guq1bnxyjrpkJFpTTRKV0Ps9eiUSCFHKBpwb2ht4sdB+I9t80a/BP4BtgjquLCkQeyppMasn1D+k6Rtk/Z1E+rm34spYyWPibASjEB9n/CJiPXw2O7xHJb/kcx8NQu550xPRzlop94WxmMy1XH+5PzLUUpbllxTREH0crMU+W2D08/wzB9mxqbgf+D1heWiQZ1ekO/KV4Cy31QaaD+jdXtvhcH8bwUNLRjD0ARiqhjHM80MXDTN+xGJYfEN19dFRqX9sUgXIP+wQWdw+G4fGzGYr7SsPizf40tcrBlBIRsc3+3YES7SP6qzvjng/wlDjgSCij269kxth7ik0x3iMuLILW+qD3Te+yyp4kkxUvv9HCE4bXgp5U/iGSaCpMk3b7aLK20WB4G3eQQEMgS8nf+RWR4AaHjySulOu6F5E0ZpE0JmeUs0yMkd8c+CsnWa9t+th8wv47xSjMWU9tq/Gv7O3bLnj55Ol00QO2duk4h3QhC+HIs/JUeD7x/Mo4T06te0c9iOmhqQ12/WlEZPu+DLd3HrY9rnCPmYhmCiOGYjIUXglCcX9qo7j6oAPvdh05MEn48YngMx4KcqV96nOPwbeP+2PkXsLEpZIyXHaDETLjlMetAkx+FI80x10Q6opdi8wYbKTGJg1yA2gFEot1ImNH737TotaefO3BsaubPBoBzYHCeg1Hne3MUhU6Eop+SJXLnyhMCYpGoroFbHkFURQ6L4dYU/Gd2aB4/dKyknZeqWvgDrdhefcJ5K/Tj9NblAU5z1HkRUINeeOsHhCHjTdXPFUhZjz/3CeLoDup9gjweOnqw3FDloes4Z9aNLuk2aumziZdQtSYxJirWny9Bc10ergYdhO/tbItXKb5++XSedspiGI8f66m/02oD89tOKCkzqFV3V16dpNmIx2snLvSyegQPJx2r85zkxlXBq2/cmBfW2olGQfg5R3Wb3+sYG4UWiddK8jJQ7PMj4KmtaAD5SeBbF/gH3rmtrwzXc85ANe6HEqpmIAUbeVbhJFvOZkjWlLTBNkUrB0TeWlb7dBeE8kXCchcdo9VbJWkkN25p60/j8c8KmwAXWKDI5nmULni7w1UV2HRxcFYNHoj4ukhCmGsjvTLwV6ytJxkH5cpHLVdUx2mh5QxjEEtf0B1J5I5qsaicXmfdgl8KqAzZdIPz3yXFQW6KLnK1k/HMyRPrwCImTK0vjGsKovUVnLxVbQ8R0b10wROtsc4atXGjYwpFeSxRRv2oDaymYuArRCma285unEuGPfeZHyQuNOwAvGW/uKvkJb7jB8+TEMRxLZyUsCf8Rs7369Lf8xCQiUfliQwIntv464pevUGC0AjuzfMTP6K00SQYEKLcQJmvDQv9QQ96vJL8hjlUZDk2mCzsZ5mXS9x8hd0A7+FROVqIEXor2EPuzkc3lA9dl7wsKUHq+JJU2Hp9j1BRe32Qc2mqTnd5DPokX4O6zSgFU1AzfnKay7zwxYMvgnPpc17vbwVbSYz5kcxw7OwFpSm3sPHShA8uRk0qB0N860rGCRh+tqTCEjf5x49vJKGA/go+D2HhZlIvVlgp+dAAddqOvRPHDMoVZJDWphgqGBgMqHgry2NK8FKchn/dnT8wQxZe0xjr5lcjNZlug5z80sWF35JihPzwSFSl7GlmrX2iiln0KawQuVIv2iDQ6WVpSCQpCnOX3Vt7UcBgYrdYe08a/5fLX86XhzrXfdK95e0bsPk1vxVxQ6/O50t/C/D4EXwBX8e2JRsD2ZehiOkRVI9WWxPeYiiLjVr9qUgP7aPlskMtVNHIJwkxCFCtTPiTP6jnQ8dLZDlM5QZvFyh5e37uNBTowb7C8lAskD2d7N7S/0yUBX80lhQP8ifpxebReH1FfXm9ndv5/pBNxZJ3y8FpBWn14HtrZGp+IpxvHeBUbDcq5GW1DqacLp6m/dYv9HwxZRnoo0q2YSZjUkmiK/OIJdMkVQG3LWAnb8lQ7lfOuSS6hUkphp1iu6VjmZK/JYu0WiU1rI5t6Xt5S/LjjMvprNaP1I8VxWJJPI4PGNDFCwDPyEsWW+ImVIlORf9WKe6PLGm0kckSAULJlDI1nuFJ4IaGyDPg4HcxHD28ZOBHzD8E5i+gjjr7v4zs6tRV77MW3gzRXUd/Yj0DtENCtfUg4ZpX/oynkkLzBFhfw9ekusXe3w7tV5kaRyT485/VCrkdzpO5rx2oSpLg7QlkdxnKiVg+Rnr2IWoiQhbzcnujL/+tm2eK0MK6d699qcnn/9/PyPteKzuh77dV94UfBAipDPx28s1s5ew8RgGQpSJqdVjfmKtF+5aIqbBGj/Ml/Th5YfQiKJT3E7OnmolMZGs1C/nJJDABqKVNuAzr6nRpVNqTay2/luVskVsCWaiSinUlnrUFFTNMEjpuhM4Aw/pSoUAj0+F/EAzBwoMs2CQu2MckvO1iINjvjxKbNrYto1O4nl5x4N8pYGrzuy5CKSoNdrA2Hym6eXECfda3dJOWgm5zgoixNFRJtNFt1+XITU/U/H4vfOMwNrVMvD4SQ3mHzZqqWx5lBNvptHPgYskxw2YArrJ/UFzgXk9pndPTjYl5SOXh6AMW1cClGh3yYnZGwis+XU2OPGsiMCLRQDBzjic+3UQf/LiLuv+u19RrvYTMn1ZCDss0ff3u7xKqro9gZIcXc99LCt+axvDhiye8oQAUyFHyd6X9OklxJhRkTohG8wCQq56+OX2FIF01my4MTXkIHifpkFBjIDrTIsdDZcvNwpz/eeqdffta1SfDijSkgmqg85Kj2NDto2P6F1u3s4t1lEoiAEICeTMKweWOGLvzBx5Qb7oU/wD+w4tjqWT5MH4yesrA8R9HFcatTF7jPQ0eh2wRE5WJqUyJ+gRbWJdIVzU469RkdIMEgVTfWnjBdAg0Ky/AXfY3flVwIEC7iSG+XdSNp3wFzW4WKtRwG8A0PYFTL3vl0oDlGmERWWuROlWcKfH2eY98j8LVhO71pQt0UtdHVKqA+cMJINh3Rl5CnMbQpokinD3YaFBA7OpXp+8kRqfNsf6CYJBoo5Q3OA2v8QhGfhV4egFkvJH7iYBJcHYVAmAqUgZa2/upXXMWEzNGdRFtyVI+JynX8s+Y8deNK+I2ycUTj9O0AwzsjrmyBeLZn11Jt0PI2kjF8/PnC+LUzF7Ym4ppncv6ubG015bPPdQRkQHcj3ZbGtGBvRq3nyfPH6Ot4/9iuOR3OAoI6Uv8ZNxoJAYmTiid7Sj0CgALA99oBhyR1OnPjO4GLOLc1jezBUyepdKe1pHivCn7cCpg19kHJslXU0YItdKKTPkGjuPBRaFkVA0V0/OL7Z1/erT5gxOg72sySb2rPSdYvJgjzTw+X5MSryFHDPUUERs9hCizAmPkrW8kV83eAwlp89a84R+ofYkDZFhhIybged1CY43DpvxMVdWjU/Ca/P8QBYe6yuB/d6Ne3ax7FCc93pn1JpkByJ0yqyeqjvekEEgOWu9MJD8uqyltpFHDHvjbtS4yfDtf41MMsQpvMHnLys7ESE51ID7Kyoa6Cu2OQ9sNXQAVb8p/xoORtipO8aBlDLuOl9+rZiG/lkLL2inxkBZJPdTiI1SwHdQZWLRxTqhv3ZzW16bWTbzl5N6qxkKXGyLZAPcChzHneXvQ+j6iKPRsyIsN/gkTxl+1kmRLmZJSUUndp++WPftHCzNsqNGA3E3UfiSuU+3II/jLizeCFJzoYb0Y2WzebQArMSKIhOZ2rkpjegJTSG3VxmcKXk63vn4jVWVjJKO/DnGaCd9V31BdW6+maLNgRzuWEROlQUPW51MR/pxgkZkkAbaAhSIVZM0vTPta1J5Su+p1y1gjWllIfaG9iAFhO2p79RtjRBgPZiZQYJVwAMJbnULahZQn4WMghI+svgw2Z5s6jcFBNqNdmVi2De1ecsArl1b/SClYkq28b+zNHT4KiL48AcZqSA1ujZtli5BO2co6DJjXDUNRXAGOZpWZn7Nmlakjz6CyNO3r/3vvpsn3RQvf5zI1Twvh2cgcxu39IHcNILF3gpmXD7dDSd3X2e9rB+Chxm/+NwwLkjpvYWjOucyA5vo/Qj07DtKbAi8tuWJXrM1skz3pEPJTW/Yvx8LArr/6DGkPhjCQO+QeoUIJZexVZnbRsFa+NSLOv9rpDUZd3J07eN6LSUUGW1R88G2tvwKrenQNefzUFOELYBPyvvHZQvoMM+4Ndb23I/Jnyfw9UBtCaxYhQl7QOWIQA2fP1O0tVyrdaFBln5t1+F8TsY/JiVAlBFLXgdbfOYwZeIzH8QTrGFwLE5+W/MPDsCG1NSSFqCb2bncLz3tUU6Ez8BN+18NOJdJPFDTjq+W1TBuPCt5c6ZzSt71ygYOy9ztypgcDZS95zCePUyhejPbpKmOuSZ0rlYiMp7HGENRkIv1sS6HeF+vdXwOpkpfbmgRR8f61z2nAJb2JZuPlH61rPZWsEnGKroHSt0r8514D80cE1y2SixKmHKIqLfMD3EGh456CY3zI4FNn1h7y4HPZAGNwlLpeXUs3mGjpMZ2XQPgEuFnUpPB5XJWelbOqvOYlpV153ZlVnobMxR/Ib+fNVN86KbOw+QyyqdeaT/VapPQUEaEZ/KdxQcxQwgMrJ55qwPj5KU4Z6+I2YZsSOZCgGjainVUZnUah2w1W8wNAJhDiyNb3EfNUHZ4yS6IhqU02Z0k4OZ15HdN8cv0oUmJUuCBImxcEa+a4exMbopu3w2g4xVoNMLOLPUDLDpM/nsPbJjU/s1CDMzn/DrfdQSPWokX5VmmMzv8jyEdlxQs/Yze28VFNi7/RvjhjCTzQ4Y++jWHWmRj2phesIuH/9MCcl6Pf/Qi7v2sjIbnG/l40ZS46/Wid9ZqLlHbGr2XgJmPXjjACIbvQWVC1rYpITSrdMB5twjK52jx85ZF8JSrvdezZLIvfAwWePRVRH3onl1U2hqjl2iGzC1InkZonOvyJBvZ2RypCcks4pK6r+AmN0KmsyUIaUq8D/ocCbRhNLpZv79uW3aa/iF6AMi6rBTjbhgF+wGJMawEhYNloYgsYSZDQixkhQdk0PFou2xE/hxg9Id9BzodtwKaEw4IErZUhU+W2u2iQEBjedX/ktve3cPD33ogvYsLDALnczUrSkEHgonZnyU/JcJ3pRnCAmpuVui8nn2g3e6y89y5d3S5fzebBtKqxP2D4Vdk14oTQ6bOZxf1kt02uTKoAiKn9h8G/Q2S1b00LOHL8OHKsnx6n0ADl+2jGmvCyhRR4Eswl0VKcipy/hmI04buP6ZGjY9a4ipRfvlzn2r4MDCwb+tCEKe/OhGSenKUuF+12FkfX3OBhK8wEmjVIbpFi/uEL2F4wRNL+ivlVsNA3MY12ImSL8gRigYbe1vR1rhO4qvoX35a/wcL8sFpiwvmiE9D9edqV3M5+jXfwF2XY2uc1kyZGB6HvQHtOq7i8NiixjFuAoCqPV7EZdRVZtxFVGruiW8gdGz8G/m6chB2M3goLPA7galcVz+sNJWAy/F2L6GXmNvNWhD3Zahq0SKd4l9PO9Y2PGLCLQJVrFowK/WKE8r/mEDP4AC2eFjKs+jCRzM5wjbqJBhj1MJIRHGloYR/JuRMEOO+2hrBAaVPE22E1/c7mjm2zHwNYbDjsIJR++dJoYONB0p8ekskgIHx54XGRq79kAfoc2zWMDn/JzHlsS2PZSFKegbZ83dSUfNb9iqZJrPlzNJaOcEQumz6UQvenJrNvdSbrvqZK+wLQqGTu2/tLnK7sw9R46PdEyp6oQ3Q51B6AmxFnpABrZBlv3QTVx3m6FT+ovVHxTBmU1v1+aEAfqoXHBPmsCog49rm+dAkL4D2Kz345RDfF1Ao+UY316DGJrOI2x3HCibmn2SP1z4j4g8ss9oDmqzHS02f5zic+UQarpJ5Bd8EtPnnzRtSFkjdnZglogjUeHrkDXzpNJ9KvLzlhXsulBl3pScPobFZph8aU/mkMoHK83VtDEjQB4YUJLz1/65Cwa2RWoDmHP9l17+ygdDrld/4Q5k889MCyFhgqRB3pk/PvlNbJ8a+PxIjE2oI30IrETzAi9Q9ZWS2T469nuNhPiRzdnuokhXU6pSJgLDpEnHh1lvfG0ZBIklrZiBdAonot2iJ04pyMD8JcPA1f+tHScs1AoOzeJGvv+V01q6BPSJM/knOQK0NyEwQ2et7QezOQtj/njun7W+x6OANbfq7tanXxZl48NyarpiAotezgXuYhIVL1XSAZjy5NMKuc4pAvMHnV26mST3dWaPkHaAfKlkdQ6EnSJGyuzZH6/3SfCQ7znjkriU0IXi4ZRFGGGIpPs/4dXgr23Wxmkdcnuvk57eVJv0zpgOvu4X2Gih9ym8p5vunsfhLT5sXbtfIfSTqoSSJ1yQflh6Hg0eK4HAB7M5yWM4cFrF3DvxsTdGPYfwDZI6QPq+in3T25Fcx9+ZRGN6ph+sMTCdtss8k3v4zVdt4Rwe5LlsIsGP4v9d6j1JFYHOvsd91wkwSSqUJ7QOkahr6A2Sp/67PmYiwXxqus5VwGdq+dUMJ0nTmM1PqvLzYK0fv4RRKfUWYASG0rSMNOPwP4twhz9UOgpuEJNZuwsB3FtRmY1sF7YB5C9YL9EMqEHmykn2i7iH8/6SfPhHZlX/ZgzWDkVzMbdd1PRoRPPu0H9sJe01nM1Yq0WHPZVZWq2cF+x/mXgdOjBlToVnyv3QwNe84UydfSZEIG0eHGZie70tY+pB8fuLyds5U2EvVNK/i6AbfRMzAvYZgMkM2JveKrTGOI/cIDmN4ahX6NvzBTgUnTZ+EE2DwRmLa5mUYgB9rYHGl09zoumwbZebZgE+TVYKsIzDYTcBrGZ1SAvflfAFd1W+BJx70crcGoAsvLotsuPs1FkGGz0zCYAq2FcK+FZQkADiT+qXJnFXczABviG6YtgUuLEprxZRPgCCTYdLHi0GA/jbWMd1oo/ms2AojM1Ct7yMDsma6wBGltypIIDZTp6Rv3XUIk8i35wBkc9NkmxwFYxvQ1E4LHsz2s7xbWbXrY3AcP/1KSPVei5Cq4TicyhphGQgwaQqQ2c/y71N+lMjjgWuvzUEJwztRpIxeMVF87P8xzb3uizj/i1agpKad6sBfcv6f4ucDpZhzs0G6vAcFEE+Tx1Vg9k+RVpJV5FE0igu8R/hVkSB9gSLkxzdtT7ZEiNIUM3t0bxYzs158w/OCL8IIbFdKK5fPcAf3kyi1Qv6kYhr4dc0P9LQJny/FVal6+DmRc/l1vNQoPbH1pViemRG+h8Uxeh2meVa8/RZ4eymbxa69EtyWufUsV8GuKpWyQ8xksoQTCGe9I9/bhjzFNC3n1cPnskEiCxHKbExEqoXmVShXXqGOBBBzsIT6cGhM1J/x+Henv5ZgA0OykJdgATtQp3FHq+hQdjt51z4xiI4sQlacROurlqO1EUBQjllYGWWzbluVOvJEPlf84KqElJTqsGB9Vc1R3f+jDRe+/IUXlG8uwgMNM6uYCp2+UFVLiYD+IdCgN/wRBEOCmMdAtMawk+Qh7ovN8rmKZX6o4lLj6vRbPXE2gMLGYlEao/HHF4lz43VlKg8BkQM5orIOBhEk31PHFzHOgkqDfdWPnpXBrLjtH+ug8qPfPkLmnRat3zTQMXh0LmKsgDNkleaOsbSixUwOyvWFrSQedaCd5qLavvhceGVkrJPJ1oG4uczZNzKIv94t8XQdZNhCPGZkZ8sb0KbR+3/75fcd5ug5kPxRfqLsfvtrewjs6nerDoMHx0lMl4bAnQhp1rDTEpUVMf7kixC9V/Ks+A8vXXp/fk/zBOe2PEZ2N+vvMraFvVwUUa+PXqra6lcWYMRK85edL2ZinLFwoGsjOdZRRiOI6s8HGlrd0DCQnT9PV4jLyV2ReeuHb6AniEqhtnwRqoEpxycnbTgbaUTg4SD3GA/hlDaNikJSSUhyETiVfd3uvEU5hDiQD1JwwJRmsT0iluPMN4gZ4WYHWH3VuqqF8iJuFojraR4UbzRSRF93jj2K9NysBTT6RsurU/9auKAiAMakFpd7b9qATDDBfC3dHUV5ATLj3KqZOWuuhoT66xe6PH8D8BNMRGAnSdBYMTY3WQ/cM6PGBafrAWQyrHAx2aTT2G36tzGnApCgI+5JDN21KvJc7Ew3QuFpZq+R51vn4Txg0IllN1rVMiDveehEs81175PhUUdSCnX2KhwIAz0s2+wemvKjQf+YawoO1auxuLDmwtfa/0lSMN3ASGUn0MoNsSycHoWUG8CRTR2Avv6GxvFenjV7M+KUmgxepZ/CUy0ijw8y58Hb5fhEK5XEcGl+EqbAdP1GF4/INt3sJo7qRXXEQm/GLWMh0yrUuRwY4j63F2PGEqwMh52IAGwam7LNzwOxCOOY1Bi0cYlDFtXQ20swog2yUoqPKOKldtEoqb8WYGIFah62/FzMvHilMBL1kSkieIqHxDtFhkAx2m+CPrM84rVzOyPB93Vql+OufV5fM6bK1RElamZwPfpkX3sGXqYjTKWDBAoRjPwLXtmfMcNPz8nCVb2EM8XKNzFTYbOlS+A8aNITD5QFfG2tAgrPGe0yFy4sJRV618Fn4/y3lx1h3Adstaz+8DtwkUol1AHUZXzpcRSEPzAGL5zzL7K1BbQbqpqwxjNwyyFvNNd/STC+eJMFBuNbZvo+2VxBRrywYoFiu/GSBnvZtiyhFfX9eKHuHO/CsmPaMNftxqNZFjBRjtUnJk0HxakMQhTnn6g/cSfsF47W5M6KtmX07JPxHwxNnuC6OGO0+Nz1kFCIZVb8OWRDdjLljTWWvWwSStHjHHZTsOrgDZCCA0Rdhs5StReZWWe8DcMLdETHFhbdvKiv1Q7j78GgQ0JLC1LluYPdWAP9RkBPG6435UWtVF/U4/QpAn9CYll6S126zLxMMu6mpMA0HvjiOks7R9apzm7qJzXLVq7+FuPHF9aXzCC/cxLxVQXZrBmYNmf40/ooElV57ddYbEP6cGm82MkM6PWfB3UI8ZVBYQ+07rTgbL+i5lZcW59R4gfiiQOqom4u8r93tYPvGaVc1oJeeacjt5V3OVErr/Dwiai5ss99pEpbo/UfrZYQ8SeVFIdgm7obu4LNfeArKhciSxIOPVsYrkWddbfhp5NCSnq8RGAaQ8gi/yqpteaQI8TI1gDzV+GoWNxaZLBOQq+rNxWy14HV7kOUN/NzkTAG3SDyhQc755xUtOPy+AwNa7fT5XVyCvtT2YMQ9VYWUWnXp7Gd9/lih+ie3J6BiuboKgSiQ3IfQyfOB4RxCzLYZrpuwaDe0YychEp77TckoAqiL5/RjfPnDI9FM9kkpCPR4PY/2sJfs2zWe24y077F+ArgSmwgjK7EmVoOgxqcGfdEg516KnIftRxDk717kuc57EEJsCOPJxBpoAciDQcwDFHO1FGVRFt91WpwMRBsPwgKWsV61OX1Wzi8Q78l3QqzA1X7Wg013vPoL+bxY2MZJWsdhXu+ttvwTx9fij+v/p2KQqrSNvWgMK/qWH3FyhrTLaTThXmuhJzErNL7JrsVi46jdIUAMeCie5hamoVW4edJNyqH/4yCFo0JjpiSKgNdoFUhoc+C2fpjg8FiBkyV5oLK3kAWJbOtD+L+trhXAh0TuFP1DO8oLw3FQGN1ZFmpl2BG/fAZpRA1j7Nf0OWISaZ2TPRxQRcvWfGZ+uYbyxrq/JxFPij+yTU4CcvyvwRyhSZNx0nvCRkMr4OjnYwvt6BHjZkN044/8VkRwvpJIZ8sGuk3HDhNut1BTRjv9CSDwXsSVKRLjuK7jVFbzRxn4nUSZvW0Ah3DetBdh2s6a+4EZ0mU+gJMIQ8kfAINOvDiVqTGElHcSwEbdgftAordK5X778dZp6+1CC4wbyECHmJLB5ma+A1eTZpXdWq1EzFlnIGh9DvTR6BGGHGmgvVHwpbCiK6d746k8wbgwtQB+ju2OFVEB/2PjeAt0VJ7sAI3Ts/xwPVHVTupt0zzGcmYHvbaoSa+IPZfrh5RqrI1YLebg4I3KLwdeuK8yBaOkYM0yKHUZ2Mzoa+PbQOfbG+Q0mv2DtFazwlAZ1dXmd5lBqSXr7HEOI3VQfiZYDW9zqxsnKJz33DIYWoOa0njOr0Dp8V7uyS9GEeSyleQNrE0+5ZHGq8dN9a6cyrzIMbIdOXMxjeVdKJdOudoh6noS9K8KwxO47vVJR4KieV3cA5QoG7OIbWKMzRVHQnl+F1M6fb93XQ4HptV1yA//jHzhnvmC+fPz/PCrQVC9BhIR4NAqjGqfyJQ6KZUqWtIAkTcnvlAgTTQmhbWMEyoEorLidiKoScuZqdTtP25lvsophEas4g5iidfxSLnJp/Le0eUKlOrgQk7bw+fwbX4gQnSrn6uLpFJ4S4Co+jnhh0w7PA6HpCpqaS1AaPmlGOpqnhF9938xIvX4x+wrTQ3d9hSaLZv5Ql47TvlhG9Icxfrm6VMtLSBgUpGASijsnOMr9zv0bMD5he9tFr568YHxnnAZQgY4Ad1Yey1vwYpHYlWjNjp1TNtdShdNeTKN5/xoJrpqpl6ZUifHx3dK0ZQgPDKNGk0Jr+XlwbqTIh2ajhX1kQYu0fZKUu6RDidxH8kjvIt1BV3B6YeB+6jsPDpIUvkHuc+QO9eWi1z0keAkjf081q1UUxg4jj69A02kRFCTaQboL9/YnF4aA1bAyDPbHLgXCiwT87X6nMqpvi0BwpUPzrV2VDc5BmvlNM6T2Ts9pHRdcxvL8PZK8IwLvaBruqaAmk4iAma4XX5fgsAGLsnKK4Di9JCTnoIKTMuZr4dZvBc0zoRzci2bz6dCLhBRfA0nmUFctcvuBS8rfLDmN5WfFDYdxhAEFRn3mNvreTGDr/9N1dlqsbCNrlOy9M3Nn3A5PwbyoPsYueZF3iirsKiTagxrFNyiIdgSpmgQIQz0IHuj2ng3R8+5qPBgxObdt/oQanBzq7ri3x2KfHuNEOOtgBIpEBiQVj/eRyLqeJqDuj3bHrYqY7ZDjDT4m/Q8UUFcRtSa54YVkZY9GZ3+aBDHk87MLdEydw02pWa2OoVYf9P2NP/ZYGzb3GsKxpic3pjDJSAInWb3gOhmrdEe6tWQzyM7zflpT0S2uxvYDIoJxdfwlRqkVynVtdKUMvt4JV+4EPiaJVgk95rPcrTUcq/eiFM1ayMK5ClW1V/NwrlVd5CJbJiCr4wMeph6LniNZHtquRVfctol61yPR1MG1VJL5fWL6/7PpMLmmLgWArSc+omB7NhhTUNqz7mDvruBcmZpMB70m+PWQ0Eu/t/1pmXgy+tjg374mbFohACmMOWPRhjHRIg0ZanoD1eSAW/hhfnXyFYXQ3+gtriYAvv88WV1LlCz+BORLC2bYWdTfwSoyWY4UPL72skBRcofkdagT2QZg1/g+sOW65YQHRAiVtPNSa8+nRNO/qBB3IAw9aAw2NDQ0kt1HYKea/C8fVcbTpOngo0XmexABcGy0Akz/h55kSrNohkfZkQu273Fu8yAd/oyRATKEyas92zZV5mNaAZ5n3b5dV5OE4P99Y87NToEKgoEOpKbVuYhTJdtIBKiVDfuhi6oNBfehYmtQVCjTmXLPDNGpP67mdsR8EKrH9Lrkyds+FEQbZ77lU2ZXyzndZYFs4h7px9p8GqAvyLEEIFIe9knBxddNJjMw5nUu0f58oO4CFgvEHwjM9EnMjASdfVovSNjHWhmK9m8VTfmM5l3t0A6hnsDbbqqzFUfK0drG2udU6LozbkhWnXORULcCI+mkc2KL63zmDh/Ogqw7h26ORJxHzbsM7Gxo3YOCPE30roklnDbEl2+mBK6Quu11RkZLRCNi01QAeh8g4cuhemoRCXZfgp3igfA5uS+lAEj0APaD8HsBoIlZVPnKgjjcg4yo1SduaniXzclOTz+GL2cap1ydivamos5hxdpT1p+jJrVzshJJcAUjGK3aVmu0R1FEWWZWwVImpw9gdhkP5j7BkFvkzfPGkCrM9uPntyw1BBOEJkvpsk99L72KKPZ+mUvt7Rt+Va2ozSCig6eQK+NA6Bl/cEpqStDvtCJ/QC/pMndm1I9xuVv1wv4arfYkprrmh8W31XRsI6Ad+pMOYJj271TPMGyARYATwEq0wPxRYl1oe9E1rpUQYRntNl8unP4ydfXd7I2gUzrPvzjZl+zx5swaymrCBCWojLIPBPzhxe79MhiOqEFOB1jm9P1F7lxdWRTRwRncR0nY9eTFv/oo3J4AGtp2rKB5sLAzKSmMDIwEUSJxmmWood2CedU5viZP2j+Iw0siDL0t0dC9JfxqIBq+IgO8t4WqRBFRqKTMhzrEbkiD7tUOAlkws7UQwdfY9nUmkP3epsX5kJIm8aNJkwhHyDOxrJT6NrHC3lYvVrzbNIafaHWFYR4VKChqU7BsykRm9yeINiTBuLloiGmrEWhOJyf+68rP2ZFGZTl5+Skov1lbXXFg0ZeEgVqKxrUirMFZsPITBB/khDE6IazGhxKLfZ+Qhe7FC97AuO7I4QCgYrcDi6Fg+7kJmUpIVFObFgmqPK9FBLuDzjrMMuZ+WQc2yEUAWRBaJkyeh4UvbkhUh/gxWWNL01s2CR7XX63yCx06aiEy8PvE/lkLltn0QJBwjSqFv/HRaxaZTJsNmKoZWIqMH7p/sgkzr4PuOwM3G5RDTqvH20aPtura0g4qxHU+zLjU6VsqmjOi+b86BF2r080UR8ncZGHmU8JB2vJlhA4u/TzEFOLsyCpWFCtWXMoDBHSRO9N1vxJAapCgHhNk08Hq9AuNgZNGfn4kI9pkHPFOR4xEEAJs+Lsn5cNBnFSWbQAuq6GlSsd9jeu0tq53NQ5Uw5ooZAQ0hWaub0uF1xO/MVRu+2yvsv+RhWNCd43vFrlnViWemoCeQAWQRo5jpAWuJsKIwxl0g6RyWq2/3PbJmSWPiTlPuz3+Aw67U+84jUbNLr0RPMV2GTcRsJ2bf2o5w/om3OgPT73N9oSwjwM7WVxkGJ5O6D5aMdZlEqEH0RH9am2fQc5ELopHkNUwcrp3Ek2gfEL6vB10RSsx0x81lI4Nm5g6STzxk1hXiODmMaCoUpvyre6uMBwyHu6dLUFeCC5JoBb3W5rs/p7l8FD2Znk10/dBwzXvZYFcjV2P85iU+3a7h//hLrfm1LIj5w1MJ00QH8YGZB8/RAfVt2SUJaCevE0tsF/b33z33b4pNEdoADhmG6+XBUbnDmFryjJOln8bv+OaP3H/6NPYJfMZNapR6NiTXvgwvpA1Wd+bsxWfj3y/nV6fq6Q0JNDVr05O0SpogYgz8LvNX5iBsC6JhIfM96WrShBAWvLTCTkdAEzBmzsXqNXy8oERPNObJ6gSy3EWUj4rB/IZvKJLe3HOQtAFYN/4GSDa+kZP6Hu/qvHTGS9YXg6vhl4l5Il0e4bkDjIqnj+vwAEPsGxBXnR7s3/kh8TzjohQKXAdvEbHXhhSQ1EMebRgkGXf3FXdij+eZakQePPiZasK3UbdhARUQr+BJE9LznXi0qJg8zFxyZtwAgC4fNeS3C4tH582Ut8kDe3MGOSJ/Z7JH7uSBYRJoemCExc2MsfNQYwfjOVoDZb7rkPieIoKfCk0Zd5zlVu6W9UXm9//D8s4rtbTsVVG5KPgLikmyw0lCUwhr+ylNYVNgk2ocv1MfNTGYynY7Rv5VOur4ufkJEEvPSrfNScud1atwql79KiO2dOYp92ioFnqFqLyMFQbu5zYMLFQt+eVOrLRtr+CtBt56hG/5qxr1QbzTNI4xM3cxM+9/R+7w9VYi6thGTp7GNhZBodDUzWt/cp1kv+mQMqfTRwSWnPRPvXY9HYl4MKvWB8uzPSmdYx3LZVZ018PJAJhS8m3xP5vG1LvvSnDlq6D8rQYYgt9iqU4WHYGkdSwna9HU84SC764Z9du7DzARshHiRRAthUf01qsIN9h2ZSZQWhT8d84ojog2AoYpYRolDI05FZ98tzCh9yzaO3yb+SWqbloVAk4cODCBairnyEexgvsvOR82Jjhd+IjSoZHfNatZwR2TZBDaYxbXxfkeZA+o7rpnIgzXa0kxzwcs5niSFDb10zSlFqWFNTK9BZFXhILpwzuKeFPLkc8HPILiQPI6yZSCkuwousqoCuO6Vd3o7XwgqvjJyOTHOkNiM4MHpKOC908xq1vDkqLzW6t2CrvZ8/xNOglFL7ERVrYMHeysbsvON2hqo4zDwTAYb5ZuXLX+7qs5pXgVPo0n1mVIduGaRKELPir33nM+NxT8GDJPfdNLKDYFkP4m58mBZGnl1SB9IIUrwQhEKKuCc5WLCzKyeifCUYJaZYAK7q6CsDs8nx69Dc7Jxmqas9hl77rOy0i3cTp1XIuqJN+Ea0gcrNk07kAI8lh/ax06ZtfLeNqSGbajC0MqL2b2n6auY01mG7pR/W5WwjEUiILE3vBKPV93vdQqvwi/fKvHJSxCVD5pBX/fZTT7zhtfaeJ+3I8OiWvXRdUI0Kxuxsp6SQaQglEKq826ABSbB9erwB58GyHKzrEGAg1okOYAZOtg+gC0n/F8iId3mlDdMJXAU8LGt+qakK9VSShuCXX+MxQb3hwIcqxEG8yREnCs9X7YJFxzDbUTRpllrFGizE+EO8uzX+zacUECc1ZYOJAY0l9JFitWZfa8xEI7XSk4Y59koHga+wdsjLzKqY27DFiCCDDQoKy3rT2iMbdRCS1PMa23AvIaFNpOeikXyP2w+73f1VbbQ+xxGNTfne8BgPFh/nNyPUMangBWN3SFxKgLv7yFYFtC9gVC5FOmf3VLAwPveX1Ks2+YyCL2buwlqRCxLTlhce4mzrVIz46id1eWsOYDNYPnHeD4PWtwniO//bxMgYfQQ7CaEv6ceFzASFqJnVUSiv+GydvQ3UMyQrpuVACfCjq4909pdhZPgqkjORZykSdGPbCHP15NMf6KCbprDECfQWxlhtYYf6++OjnCH8hfnwmC6EvCDh5RuCK0pgAQraZkpCEiEzFsOIu121mrhWZBcksfWc81C/3QT46TYr5BKjqcppff3ER/12ATD9q4Z7TFe3VmiJjLLXyfgTI02UU6caDo/raNKZQF9N1Hknom/9dV/j/dpiGVM382i43uhtUJw/nsjw1/UNNYK9dC5Ww/xmFhlFRFpWZsegSrOGM6Xg+iTnmRkJRv5uwWMHYwJTLtk71BCGpvBULTw+pYChUBubUH91FG4phbVMoVccnIRS35NMu5wBcD/eayr5f/ohwarn6nDbPBEbo8MnlZD0PH/U09ubjadxrLjQE2eSOI+b6xYz182kAutgOmSyVu3Xx7GBEDq1pxhLpoqXwQiBGtMx90K5Y1ucs6kbZuhL/tHGZgTmH7cSlpu0vJAFcgegEKU2SEimaau8GRUTaxRmADWAWkw6iXCEqEDOe42TOcJ4FOFbB95/jnkyAvs13PvHs1wWnuMrQdgfFE9QtwUh0oJnnmtDJTLD9Wn0Yn1KYdFuXr9guJo0sJeJrMPYdYm9zXDQ27xJmujsfsc9q9ycv7Ni5/ACuP42N3gE87qU9G9Fw4FX+7hSzyQRlLa5vyXu83FWltjGYd4rvxPRGqyxImgVzMNMHEag4GELs4r/dLsrsNXXR7O3oSg1CjZpLJ8HcHhnbM811XuFcYcTxhveNfoKwl1HVsSbQ8sjKtlJpVBre65eqqfgqfbn+MZl+W4Ez1QWzdKg+msaYG55eptur+3zdrA1RShd5ISant/elYVbuHeWOlLIx/0K5+vrSZrjq/bIcOTop6VHdg5DvrNd/39HZZzj7okRhLxL+TjBTiK7kxJLSA+ZxmXzQi7A294bMcQF3uPENmy/0H9swhCaOKIXBmCniELMY8xq9lHJk3w3DOflZQ4k6VCM5HVqWxWU6Ib5mEl6f3cGbZ3qUkPyqXe+bYKv4SL4iQlGJafNfcK60rvQVqys84H5Q6kpJV/vlpJCvMjiwFW9VYeaYAHfXUy6b7pjHkXOyn0xE8ZPcpZ6BHG/CAf7ShVTzfs/VVRoVzuEXnot7Xdnu8tNye8cQcEvBBgi7Lpnf8ljsU6Bzs/HcYRBX3vFVide5iG52/s6/+y5Hb7AWeSqvSSXTANrB1x8kpe++ofnn8gomU0aWaCbyVw4zejlKDWx4A2IOs+YrylqCRgjO/cdo50/SN1QHryfE55cFJKM2lqNbLaJmXLEt3Y/M0Z14JSRZZMOJx1crjHhELxsIyXFtMPI2RlHsB8MtNwgpK0pgXPwzuzAV6OnZnrCSHyQO+x1cKuRvECijsNeLw+J8xtO66ouX/vLvPt36WD6M+OEXMyZXY9i9p3iLJ1rJ9QrNJjb1GmNUWYSWrIVGNoD+LG+6NNq4nVYG/zMbeMFPiFHwOG5nONk04HkVhMC9+oi9+fJZke+8LZdv68/ZKLaC/uhjTzULRoSU6IM7g8UyC9PaTrZrJmAoiK4ZmNQwPPFezHFgui4YwsTC0jsl24dvp3pMYAga6eTiYjBWuw9W72mChAWimsLbDGAI9f9z4X7Uwujp/G4f8EApfXjvGLmizRBJMT5ka3xWKmrfnW5lC6qO8+t7VoBgMZelU4lLjuGj9u7H37QhnPWTC0W/SrvxmlhJ2BNwp/+OZj4v/sC3yzdV8ioH0c69cd+8R9jJPCafqOBodqZBebtM8BMPPnm6nQEmH9oBJ0pLo0lx2BqK5KehcPfvbsQKidQfs3nza/ZLYL1oJP1gPjWgBVLgRsNzJNBpG9l0zS7qvMWFxWY8CZAbmjMbwFPlxMi5nlJ9uuXOGfcir63rlawAfxeSCZBNgxcjjyPGVUs8bJbOGctNb+qLSwLLQcDaxGG20imFdY0BnV6ysES/2kXS7mZyfypJQjPmpZkjwi2Eql52X1/3icpK6Ewc1Xsi0esxt6PpXA+07Qb2d2G0BBekmxvdK1AveON8p0XLGSD83+jQm1BtSwZbJ9s6XhufTt6XeRoAljBshqF1taz39ru3/xrznOPPJshfTTITthvrvCEVkZ/GUbg3D9ps6iwuJsNfijxAxxEvq+vep9V1iF88SipiAJISSrIOxNC3P1NU10KJa/6H+8vOcaYe89Xa+MFFLesedsjS0JIPPkjN38f/zu6lUjnD3FuprUDWPdylIsUUMQh7Zs+pxkkbAJyeihj0q8PQOmvMVKqRIILiE9jKCgjX+GHLssydjf/PSImpaYpDnof1y71bPSgt30vaJJsS7yXi2KQ8laCVdTVfCUdC64y+7KLsE7LpkeD8igXF88ZYIrSWNFR7dF/3J/QhPJFhzHnKtAmpcQgr0KKHtWFeqWlJ+BzXqAj9YbjfKEaGVUEKL4lVpsAQdhy0namdNhevZVw5DU1d+A2MBwQX6jKIgSJyDfRRgxDvdaTJIC0ddDUm0V96gCN39kYfmvL4To9G3n+8UO6EhWjxsNw7VeV5LnbSkkPUQM2T5XNpYRZumK/ph4k4FidwE2cl7uqXU5EVkHXEWuUkx1fTpsPjMaNZ4gYRIrtrKXhZZXumBvDxUwAvF8bX++3ao0roVkoS7snN2wxYPLh6fNlRZGPK/sxpIPMNk14yDHmQQ3+QTpJ524pnyGGRWBzAMjQiv/pWl0ifOO+HElQ/JZzfY3ugp5XWfgjRAhYsafEedmXLHdZ2Enw2SUJ+UO0OlPqeOYT8X5addchEVSJoq/R/P9pt8XYbsLRUe4fIsH/+SxchumQ7Yx67G5esy4KFKxyg0Eh77Qic1uqiC16SyCsRzQ2JS7x7Xbv5WPEgeH65DKtmhXkZjYELrvuIqaHLnsK+6JSoLmIgOJ/zLxTnopjmbYT5x/bNS3bU7Lv4IJYno5H8LpAqtOSOArg4f6MYce7onnlwT9wyx+VXNqO07njboWY5+h9Y888ucLToO4kLguWWEBYz78VvhfQajIzeot0Q32hMyugbUaGD6xsj+/1M6HYodoy/ZegGma+BtH5Tg9EmqRV+mqb4mmWSETxx7XUVoy/oV0chIC13UK0RoQwvNklgQWh0HXvaGCD/iz0+m0bdNZghRGBfwAfV5CpKbxVkPikU+fc34ojyT6CVb4lAN9fUK5HpvTIW2VVJzJMN1k3AxBtNEhVUctRymDwevaw1ctKQ3rqCaPBkQaQ6P2dLZ6Gu/aMxVjtTl/tuNNjbhjlCoAlCFtspsdjlsn2WPASezXYji45NM9m7u05YKR/mMb4IdiM/DAT4Rh8I7c8wU9tQmvbvi6/LhkkNJNu+bWAaEi3tT7MDFHSJFcV08WQIk6HszOWkq2cK1kJTEpN08cUsfuLD7nhM9mVtxYKi9JAk3H32ZFKbvmZuDCflDzldLmNmhsF47xsFveB5ql6rq/MAO7DbB1eGOKxsX89zO3AMxCjdg1qk0RgZzonjOEytm5EB40ghL8JKoZ6CbFJU5ocHE7gbWN22ECywyaDaEodD/bQyQ2RuiS6+lpEPZNqJU2gnyfsf9suNhdkrrirTdOBTVC3Ex+CQiWdN77+pVGsCJGz9aqwer0hjUMnIX15fnXe7Q8Hdsk9rxoCYMPkAIi28xj49dZ9veb9Oz/GeDSgdGvzA6BkiUuolqV89OzG7qQKu+UZ5ziZ932RSubfQOiMmKMyl+TMKP9zU/CjOccmvpbs87VJD1ZoF1JaOleH+tGu0aRzOsbkHAgj688p1ZjnrAxPociV7gOyK8BTOWgjMDhEArawWfvQ8E1WQ8wtV5Ihe5Uf8fIqF+1KoLdzIm3Ca807Ooj1A11acVYRnIQbMbR+O7EhhDWU2CMm1vsdc5hfxZmVtcXimKVZCze3OcBScZgzuVlXbbp5UV8Hii+KJWpzpYGsllbGOQw8TPUW4HBHYCDrawlc8UOMRwM91PXJ2K658y7B60JAEVWcSlh3R6QEJlw1QgxtUn/599BtKqVTUrFibC3hkp357F65/pG570i3E1YAjRvyTJ61QFf06ln4ue0KC3zM8beCkpvxxWmZDatAbrWtBz7WtZeGr0os/mz/Tf/JK+3rtU9EnOSgy+qCs5ZiD4LL4+6P9wRxsX23rnoq43cNmaV7iXIFhxEkG26dmQeQW3dRV40LdgJ9HLNvAzuDI2UrgOrZbkplpf7Nb+D0UWjNl2C5jCEhuuYWpHZqr43eTgRuF/brEfxWF2e2GJlIyLKGiRBCYRwu0Vl4uTfxwWUo9L4VLxMzn2URes8P//0YJlgIthMNSMkTCNBLU6681oybd67zfTKfzB1pq7FMrXhJjYpzz1t4aZLLFJa7IwU446gsPZA7uQQWUQCYW1YtP/zee/+8B1F/gigyLIZpaKLlaaKHotdw3dMQTxiTjvfBveO5zYQ2BZOAc3pwxotgFAqh1e3v9YABmJeQeIKviVDND0QNqqV6E+e6fEX7XLZur2fNm7iGgv3U7bjNFPlo9Fo/w7+csXp6f1i6F0fxEsfaQHz/hxFUsoXjVJXOjItStUqjG4v6hqRbkIszWIhYSHnU6C1pl4WrvoyjHutM4tas+0XM/OGdlTb3JLlTwGQ9ZGbiCd9V29efxT8eQEFFmnBc1erZ0ieYevEPuNBoFOg9/K+NYvKt0EITXd2Rbi471jMjHs0OQGZHy6rsRTR6wArqbJ23Tfl78FCA6C9z4F6937b9xqzCNL/ImWft1yXob580DEztwJOHDoT7edNUvjSTqCKfpTn5H86KQ6HTQLfaYbJNTKW6qOqe+3umW2/ci6fAZgQQSs17vmjCLFJTtGKvbjRA1TFVywnIYOI7W6TXzk4Z0REQ4L7Qfa2aWUdUjuaZAMF/8ez8oFAr1GkyD8NKbphPlhnkITfHhgvvGemUVdWbR7g7Ec+GH/K+YsMhp+QFHRi3w1ppK+707kVDayUpdcl/ujRlV/dfLihxH5j8JPDop72evGArQsQxMYVI/p3kNhZ480fxLb/yyWTw8kz9/9+LusSpq7A510nOiX339exJm7XTTZ76PNTmrAXLkGemIgSnAZzo0vS4CcGAaYvYmea7JvsF7Y4Bf9xJqKj44zuIy6DTNTqOfVB/FQF4JM3zyBPoMDbdtaRERZLqLxVD3yGPlP7X5NgGyja2YDeF5TtTaDmVI/HnyE5jd+E13VS85kaHpGIDce3jJar6mHNbg+wTK/px8JQ8pcSZ0ETA858Ve6iw5Nn5hIMuuf8ciMFFoP4kOiTgkQ+mJDvssJd/DdqZ5hfGyNmKDtk++FAOmMOBKPh2+KyaqdTmkxTGkES2Q713Nwxfa+UjgLUYixokKL78bEjsl96lsiiXj+cZJJt50AKjcK6e5ER+LwHQ/DzwtOa9LtZfddW8jYZja4mHES3mU4YhXJzvSjS9bSmcNvwgf/Z27XS/o9HnCx2e8afMkBnne/evPZGMRqIvJZWE+r3I45GmVTCUYtwr5HuRA7M4WV+e8JAcyb2dwurhzWwpIfVfdXGI9ZEftTcxI2AOczp6pMcC6RDqQLfnzAXuKKggIwypHXuMV5oHA32EnhmPHqZjb3GelpXvv8ekfifl6lJTSZ1zEiTc6dVM50txPcxC/VMCMr7hNPX9eQRAJiEXVdQ0lD2zySCOFvCOVY0wlXVM/FC/3Rcq96RoajjhLrvFL0a475Dg+C4z6nqgJDDhXK1E+40Mn5Gb8nuEPzp9EerWk2xHNfKChCdy59SI8tVl0PuimerlLljeVcbj03U/wV6uigJ6keaXaflmAIx/RF9nKVxWS69/HWyNOMEvsxocSkd195GhUlIRshphaO2UnAeQj1dTE2vaqQWiSMpjjncms4U4OvCmsliLkSVTgchjWt1+Gk7uwg0gq97H/DCX+BsGzU1sOp8ZDJ63b/Rk2iyTx3cvawZMM6QONXBIQ4TY4i/j6IuzM7tHPyN+8GEcVeOJol+R+YaCrHwBLYVFJaKAxp88aLVuJze1ov8dyyoKmH7i0aVWZhzla078nKjm9rg2fnsidQhIKysVfq1ZSlDN65AzTnYltAfICQ0DdwL68ThgzcNQigQFkmMToi7xNWCCbJ18fnMYBnYEwsiIS155fpKTOtNnRu6Nqowc1Kn/MATgVvTmqhQEuXxqqLMvG5mX4Buj4yAzBzeU3gqa5ZPPP07pwHUBTa9EEiphl3X9KmX+n3bxNg8zZD3rZVSfugVD0l2eezpnbE8Qb4N2KG2oIjuehwwjDKbTExBA+OGrTxRnx2Hwfvi3Fw98FFi/sbOjnNpRnSDoxC88KUb3xFkhZx5X2LuBA0/ti2EcKi87Lh1YBURC6jvz/Re1qKjiGZZg/qqHCK1J+xIbqgwsWGMUJcHS7Z/SRPIewLRRAqpESqM5K3Yx5vdC6epzLl+1MKKYiX67fSuPDe5HIgeKGRIqcNS7j4a/OBmrhQlSVtgPjmeN28irb+QMJBKDjOfuZrR+uZRUmOmboYo+73bvdp6tFyhoaSTcBSW8Ei2+vYbjZwpFroVv48gUqaAlnLg9nj/jtzD7Mg4akdINUGqK37Woq1OEV4020AX1fPzqYJDWYTp9TA7gCHRd0EyYmCNMmxcItlwkswTqAPFa3bk6Spg2HlIpDTNLhdVgVgkafasZTZfXcwWJLUmURniPG0L8v2+U25TSCX4SKHv9d9GSehEVGwQ1tRnQq1AoyQ/s6jE8rjwe9OQ8hI88UGz4/PNQtezVpK8EJoN0/bOmXNWpZ24J6e5d3vdIn8P0zUcVSp1hV21jCNKtqc1hicxbEmnhwXL46Q2wy8WOxz/1dvn8JijGu5zufcs5abfYHFPHgxurAsIgHaLmaiJZ9Y4RjVXBgIkbAGAhPwiv6b8ByCzarrJxq13Igu05e44UheYFn2+7cZTZgRTawBPvedrJ8on1jqlPDG8WydK4EVsIsxk3se2PkaDsRuV1wcsNcpRG3oEy8jtM9W5Ih1uZOqQYJdtYVt+e46cbbs8GyRKLk/RGioHBM4CMA3IJSOQ4CTKbUDuRrp8MoawKc8QRwd/ukXSW65NwM3xkHDn2zHJ8kLJFGpscBmMLoiuldfrcGRGgZvTReena7NXA7QtY+6NpIXcxbICfIbL4QUCPTVcq5xV427sLaxwW6JftzN3JJjre+WGCi4P6AFrpLb2xkP136u7IIDWSOMeXcR1nTPFGM5CQEuQof6fEPNaM/yzmQpiKgI9CvCZa1hvyKwN4JoCJfZa1dZ3Pd/mwWVIgwKHhLMd2BtMqqJzuLHSNIj4HBr3WiHqn28Ognoub6E3/4p0FbxJML1UBZ/WEpn5r9JfmFz5UHGN/stX0W/pLdkZJyxhE5OirG8QWqKkqi26kyHq/qE7QCmzXL4ydDYdqL51LSdNJneLNzZ2q4o1AW+r2tfZxIi+pH2fu2F98Goztuqj+MJJKmgm0FmlRHg3aD+fA3jR1ZmelXe/sbZ/c2P5qLEN7fYhK+ubZL7B+n8Zy3o106IxeQiPELalbyG8NE7wcBOOj12BmdtIyJzqQQJcqoOw4WH6pHs7c9303M/1YdF6DO4MhB/ZTyxPJUP1QFtISF6CvVjLa5HCc4umLIr0UHgqUljchQpYqHyxDv3YskHUBRan8IbApgOeOn87k0qjqrjcw98FRto0hV0SXtqBzlAIdy9rzB5Cez35niMpLGJ7nm5FcToAXaTZ9Zvy1jfu6+P/z6mXDnRbR8rIm+ZsRDrVP4Xb+g1S8a8UhLxnixhd+wzlTYRu3tFqx94xtejvUcvpmCMTUaTLdeYElwoicoiH0+PIzfwdpT+tw2duYLLNyKbgsaAqCSxrzWm1X6qXX2aWSIg3tULsItIQw9dkFOFG0Q1tBycUYgPzCBEiFm4WjORWU6YyghnTBs9pzFG7ifHJqqoiOdRdZ+1l5zPVokJPdNzWng3BbhsBbPFL6tVQGcB3ZJw2cMg2UnEULrIZBGmq3YXGFPGt0+VYdEWyAUn+jGh5KE1Acrz1yqMriO33Y9elR6C++ny9FCCg4qkSkQWP960Kuz4XM/XD7FzkHTynlSw7oqwTDBy4P19ON1OnCXw730YdcSNosf8zYWYljZixOdwzuWn5poesa/SJ1OUKE1PukYNrzO+p5x5cu4dF/ktJcS1ot2OWU1ON8MybotmIWkyldKCxfpfCfdOPMfS9WrV8orJKPzSSIY0cSsIB8t3+h6/GFIMgBGq9zNr8kotTlM44fgn7mu2hfI8z+ODjeYzWFSdlRRYmUHWMGf1YMhTC67dImP6bhmYGQudBqGTWtlQdA9hx47J8HcnkC3okkDCztEGFdRb/VgEsb4aHNKIlE+LdtdNZCxZPEAggKHSWlE47J1NQBeiv3aDLurEMVl61g/dpO11HDOvSp0tiRKnh9qgf/Cwt67wBZlKwlrbWQESaYJqoXJ9dMFKbn0F6MPiAokegBWC9gNwSUwrucLvn9yESdYGOWrzmpzT/WLAt19rLwcvw6Gu3u0EnVOYmC0E7prj24T9c13aD/xTM7TKq+Fj513b9QvI402B2AoNJrPgiIM1DJcgZcxpq3YavvsjCqVGM+H78ENRmLX20HF+d2uO+oocAI+pOxvrey+/NGTePYcSC09y60504r+Hn5tzdplYq7ARLQK8Xn174QuK1B2afe0d5YBzVh8rO8OCVScILKu4nm9jxLyArX6Ys1hsgY5Vl7KwxHWZfevxlz7d/wSQRuogJpOoOKrJGGf6Xz2BNiTyLs45rYOlf/6Qa6um5szXd+IuKmNrkAhMGp6WEjcWDFRcwLZ4/4YKvAqu8NH73nR86npoSdiVf6JGYqQzTNNQd+Sm+rwId/a19RENZw5qOSgBRVymd9zKTfyCJ6qCOySWt+hfE2SLx/BtepSpC/NoiN8a5Rlm3lYPlTYB7ILmmGCr5/CGivIo6LsMkqa0hSlU5jWR6AqZXjti+EC/tYjLT7CW4iaA/HMY7OFwVqliT00SdKuP+ERflDQ4CSW2muPUpzx1xc+RLhEkAfEaC+6IOC0jPufmy3/P+2diaEwd8AoH/8RxCvFWWu/ep9IqfZpi7Ji85P0t2QhaMSm7MQkoUiuEeG3WzxMOTsctB0PM188ZwaCQQtY70VIGkll8lKjTQLogNIdUG9mef9ar4d/2TNH7oWp+YOLEThuyeFtqTULcVUGnzHqm9AxcImzXxZ+qht4hWLeGrZeUCXyenxnExxVTHNqMyNSdFdVpABF67RS2jgXJQJmSAfYlDWQeRiTDRWY0AKNJeKTblUoEkYul3CVVogKso5sAurqOFYpluXa42rKBVDgWI12BWIe0zusAQtsoEmcEJTJX6Yp5C6PibSqhF+KOMQ/ByZA9GU1u3BcjgvzVRnnDGE2KnKM75cqyfUtUTjw2sNGZaeM2D3EVjxNnQYsyBsm+zPtv27HEcafMME/r5m67//zDJ50PFk8MQzytaOQU7vn99i7dBMkHf6taEJDjJahVqqu/zbGIfYAq1W0ga7ydPNZMOvowtAE2u8jTfUVe+tMa+29JoM8tnkne4hIRQs6oihua9o7ZS7p9vdFHayJz6odjTWHZZ/h8QjXooLEwoyZY3lRdHNT0OaLhZVLYfI8QOETcyVAWSZBGviPAgLR6HfUt5pCELqlb4qWTQMaHEShvZrmuvnSxWrxXfcv0XZ1uuy0gpVPfAWGwKjwEOI+QuDpjJx+Ahi7AbVPvwHR5LkIvPmxw/UV04Sgq8yOgBr4kKcoprdgBmFzvEEKmF2d3iME6C2k/2Mzez2CH5N7/T7+dtSEL35vvv7sF7vv3RV8/wKo/TQlY1Xi2mypY9jY/feZ0QGonzxImrmQLIKEy0H1XeieCPeko/JChR6+XZxUqjIyYIGLL3sd/yhcbYAVjAxvSNIcjnFX7DLsAN41VJqBKRt8CBSFU8oxADQuwKgYuEemWYIrRvoY7MAvDxJC343SdtV6HzmsjsTAdfe9BdcGr8Uka4vffGIQZRPj39MhyTDKAJj/nlw7JgZJKFavXD+TfxA3dXjfld/ldI+dwC0c1k54HfLWZNK/ajr6Nd9G7hyqgow1FvmnIiEsPRO2b3hJoua3FHB3A//Aoa0LZglIkDY1oCR72GjJCj8cEwqftdqQMx3oUmQhFQc2jXrd8VDjlTfu6EPt6rHdojyHJS0l0FAaQt/16Rh4TxFfpJjLf1dM3Gk/VV91g6xnk1QxJ34zO5m+5Ipl4SfiKjPcCwBw+HQ+mDYp3Mpx+p+syPVw/TGj6YdvFuHSQbVPCg0oslTKpSJuHo+jVTQNt574xJx+kr8UhZyLRb9t0ExwYP/zW7JDqaI7yITzePzdf8evWlj0QK1bINigyfjOxGCOK1UL/6+dS6K2IZUogOQhZQ4Xl8Z5TZTI0VAeqRKp+clG+Y5TKQS9xXMJ+ov3liCZgcG+ujtB25nZidKkKnmjoy5EoqVYg3exnmzBgzWG+K93x63pjr/CCzWP1O9nVIMrBKRHgRCY/noagkAxfTrg+Ft+feWMHCT5wYgPxq49NPVJr2o1u8LBeGGG17LvveDdNv0CSGsUYtetX5EyvsASTgxHa8ggNteubqHS+EyHAiDcsgdDgibR85fOQNtLVKbENtwH2cnqhMT4FtT6nSMA6hV8l+li3uUXet5K0l31yk7qij/bw6Pof0/dW43aUDmq5E9UEAwLHa4LtKXX5cU+tRp+jaoJOR8XwvLALTN/S68ph+XIULk+AAGaF6UGzddG/XdBwZMTbJ/a5UmoI65PTOB8GCXT5t/SpviQ+q/qK9lsQJPNTSUZrJcsf0YowssOT3JoyMzt5j9tDG17fO8DflXEu+yOnkHS1P5Uvf/9Z08n4Otlepp1WshZqXPy6PSYT1l9m/AxXW6W3q28iPwVjYrLHTvsFnoJStWlmgBlobOKupkudAMJvFOs4rKsOP/mEgOnBSBE8CJe1Lf5eabwoNb+TUBj4M3Tbq93VkiuHBPQCTJGUUhOOqsrac85309ZG+920cBdlpOcmO1UvJ6+KUdh0yNXRPIcHS9jMYj3i6mWk/gR+g3WwQ/QGMubHJn+SXTsXDg0kKcMlLOmCK4Xoa+gI6GX991fZkn6OybFWapU8YZVNkk+p9DTPs2ZKXZlXOZzddlfe71UxxISzQpUN2AEPw5xFVvL2XB85FioQjJovPDWKPGw2Ik2TLJ6boWt4s135WzhPgTJ9BvUqYXiE8ZTeniX2Z8d6vJ5K3yq/5OvNOmSim6tWBTJahqa4lCh4SGHHdpr5rg+Ms39WoZuwpyLOMQCHSzStldNq7g8dTnQonGu3Z2AQP269/A5BqiiSrSzEpw4LENtobuEoBH/MBcmwbd+CeXhL1+bleBCih5bAivoBKh1OXMY6umD5iqn1zciYhkGVxiyQBXBKyuTYQw6IsLSeVQVtlaDROJVmmzPE2t7+xtnIPngUBi9Xjeo07hO5J4UlPmA0eOVQufjMbYyxgVxoLugtRqN/duXT40NapR/S1CU4QW6Ki9W8BbjvRifAwxjz3+a9l6fAFaPzMeOEwpIilwl9Zeih+xkgOndpuqs7FpTvW/8ZWwUK4HVarTyf4hY1boKgl2Ny9tagNs35LCIhOf498UIvaRc7hc0yFt1VZOxD3fO3M0KrDO3m11wcjjcs3r8Qg7fsUPdRkwrINBgDzB/gLiabJuk028oGiFguk3uS798tgMW0sqF/FncLUuR7Mo1LlUUbD6vFFaWNwX43X094UaAxtdqRLW4mRu+6Iczr9YOm5H6cy3CKc9beikmbNorn7LLUva3aH5XxRg0P44pGu3AP24drmXXEfGZru/tMrVSx1rM0DwtVl6BH9lglQ8LgNWWVC9kU7NHEye58taQqmjwmz+Z2hknm+vmzTF3QZIQlwzOUrt36SVjFmF8W+h+oVIdakgvYzlhYuEujnvC2riWxwwVUN7dtGzqebtCnm0EqDsNjJMlw59srchJnnQ3k0XKuKmT+HWDMHHkahGVPMD+aADm9goA4ThLCY8ZrI4U/nU4ll+pHWpHQ+yoG9AiR9qYZyWm3B05z/CjOMaGFCoJv/yL7VC4WZV4c3BhKHrqkt/rJmi+Scn6Hi3Iq+VOQkXWDCDBZIHAi6epDxTS+r//gTemdrzh195RpiodBa9NxUwl81RtldYpqgFfwx2pbqlLu8lu2G+0mXB0M2hA6Nqaqi3+uz6aLedoU0C8MvGQ3UcZ8c6FESGO+U3of4rskZ2hmXNBDvnvMQzSAr6QhHBAkAOcKiEWp7ziaucZS6mW+FEzgjkO3LI72nopAQEBTdS8njj2qFiZ9q8lN0Qd9YAHzbeiJxocNVRRL0gFk/oNB7tS2GqeJ8ZMyxh+b0IyzjTAs+I4VnTDlmAkOd4U85tbA/czM8t+Mmb1jX9JYekDGc3sg7kKr1jWaRhb0r2QWD1fvYi9S7djTQpMzcP2wuNvxiIx+cZzbDN4SC2UzcWkE/BJ83+BjvYmVBOrTdO1NOOfTRxEVUEffJMAyTDpidNrI1/dRWmJYlwMCM+RIBOJjhHCr5KgG/tXTq+jsbowBuQRBJhla8ac6URs4DQ3anpPNHTe99oxgZkZOzgHCpAAceOLi4V0nLWa37BV1OmJIZ/uGoflqlKCXIDWIgcJpSDFsKt6gOdDV8Uhc0fZHtLnTp981aNg7EcvB20QJ4BqN/Q8eOLzZZ9p7KXxoN/88z/mx60/3rC2vBuPC4ihGrSSLrP6cgcP8c0KeS/TUvG6K034F+2tXZMF/v+m634E5mpyF+vwJCyQQBhRIAtynUXmk22MqP6PpktOmnhtf1ysCL3y0GaAPOja5NXMZSyKVVX/ExWx2Do2QUxdbF1N6i7dq0DAYCvzqX0MV+oEHeDhvzQe0U6Uo5WbdAd01sbEtHuV8omlCD/0uR13QjkFPOO3TbLGROsjBaRbl/cERkduq9PnhoKifuKl4gfrs9F3qpclv5tV0L0yvlwUh3vsXDEsSSddzb7Dm0NTNFnrQVf6jH1JWRuUdUJcr1u2ryqryWA85SZ7qnhPiolAxit1ol7OKHjAEezZBIwSo7gKGcZOpYsv1dczunzPJPo+LjMLySZcLPL+OHi/bpT/pmwIJos3NjHMhU+LlbtyZTTYs8tKtIMNfDznn6yPU5s6NDce2E9fgS5MLDZoI3Sc+FcCLf2wNy2IArBv+blmYkEWsT3I/b2Zy57cjPOWQLbAxuRmfxmk/kZ4LRvrcZ60XO46qzQZDvikQG3En/n4mpYmm4W30BkmCPx9mB7kV+AYcMpNVcECJvToWualvhHRYwEubRmQFMcD9qB5cYgTCnDKwRxvphGWL00KbZY/8OVSHDb7TfJ1MHIM4LjJNrEXSZjtrG1WgRCXj/ufUopoTMPHMRRWEswL+spG9DZefJvw2so9wKNv+LYgV0yJCwx01fUJgRaUJ0arAhA1U1jnq9AIPhwCzGrAKvr4s9DOUGexoifviqwGaNlhwVXvNPD2qPPynnlnBw5t7JYK8hD8uYjl8d/K/2QMiU8L2tD4IG8qr76KOd74I6y9F8l9P41pPmVeTNHtASn5Zcu9k+mxgiHRdP6GDWPoWeJCwmxL+xfXcbSX7BCcC06EbQrYPmpHOP0KCz0GFD7ZS6OqYX97ls+D1TH3sXr5XrLaqNuvWexW2H8SNoZXJmz9MppgxyD2YhlFOYfcjAh6yXlQbDGz3RUn5Lw3/Ac3l2UwrCwZR4qhALc+vcQJeny/svzL/vWJWETMAi1Ktq7rxSSAKtkVrueyQo7V+dc595MlcwTxwIdu1HGNpv5Od/pBc2aIFZsXYX67R0LPDWoea+lJBe0gFd50idAy4QE+C6KENNSgnY6y9YVQ4H86ltf63WffN6V2Ia2uufwOYE+tQhfQJeuaOPIXk9cAW3QrknFeI373dWjjlfYqc3Y+hkmzIs7jDDjlMdWNy5gxZ04cRbAdlhPItYnfzevaCHOiVowfXlS26TgxWOWlRe6Is2+g5kBzpm4xgz/XdcwIFRxzpeG/dz301WfIcMCVMmnZ6KHHPVfSdzemh1URn+jxWqShGHzcsREkJnsis6q3C2fqfr57pgUweHkyFUdDNkIQhTIrFOtMKbwdGrwZA8wpLPI7Bc4OfllqVqCpWlVfg0DCAkNmxzhEwkWevihNzs4q//KsQHxEpJRq0a6o4QCNVwuoxMEbHQmt32abnFUBek1KWh3Rc4dr7avs9JSXiIzDPyKBxpD60BSZJGabyFU5YaEaqVbu9NCvFscoHwCM0rRpKR9ek4vV2EX51BA+psBghiCFwFnF8t77h0P+CiXOHuThe7AybcAxE0ezbqF5lL1klXtLxD6dt81uZYKRk8LgADAH4Y4Fl5oX/q7x6o4xRJXp7sFqy+AFDffEzmpUfAouXIz5uGdrL34jCUjFrwDGIB4hFAgdVDblOQ4Q0eCy8cz0Is2DoRJmfYCfMUCm/QtmqAqtC8qS9APAD4463wmeRKuc0nA1aQExKNPsBx5awWyWUyiNfUIMkEQKXdBpJGLfmg5pgci3/ck9sUAHMEq7rg4Ykdo0ybjG1661mxpgjhRF/nO/eCs0x35Yw/u+9Xhw2/qbd6lNOMIT+xlKStMYrUJVQGWrm+D+CBAj3tE7IJR9mkqiOmN+tE7sRFql7ZaD0AoHYc2DolCUkWst/j7YiKWpUKs49xaZaT6Z8crSSVawWMFxEYwyHOb/ltzqTprGSPLwWQ0nDyvgn2z77U/y5lmuSQqmI608rcgU2gxkw+UyUAh07T8tFSY60UBX5Xyw6NuWBl+AAWUvRhu+8dFeKjEWG4jAg/zlOH/j7VgFwYFZx8LCY31wioiawHoT24cHEpbrtlxG9BWIfKrBzsxiZrRWdUIhxzJysg6sWpUhaN3qjq/e9386Wv/LYRBYn9lnKgByqs0E+7iZqLrTfFUvKU2V9hN+ALwyKWdtADdv4MDtRNTVmxHwas30sl7h0APYvveMcu/qPBchx9f1qsTx/cl6TL0dKr/JfQ04tmQGebyjN4y+TAlEa9HgqgVUPnNeazpIPUcN4Gwep+rEefT+RqrH+FPcX/8Jh/bXjzP+mg5LvPX5R6C/srx6CvD1tkBEQro3ICJsL9LW8bztujNlmr7NdlkTk/rG7KIAREOgl5TNuANMV6VUm21g9C/OTnC98m0WuAzPwZJby1z7S84tPbQXMW041046D/uXsmJFY1iL0NPttEKnTquq8EILBZgNU018mZU+YxrAWRLv258aPeCeXlVD7j8CIqS2rq3E5+sYQvBcrbtzjyb5WEDwjMRGw7Ys41Zfs7LGlGtL9EeX8Nu8NDTZm9U06u7BWWO1IC17NovGc77DJjtn72A2irwlbfTR5l+ZOeBSeGwiFnUjH/o/9z9X3DVoJ0f4A6KkRrEp4/hzhWenG2xU1Md0656mjKW4vGNWuJCC3Omg0Ax5gPnLvuy8bdwUQ3TCrpCIbHiZkBGEA3P1DPIt6YEjzTircDrjk7TJ3k+n/mp/Bv7TbrU7AYgQflF+/mNiUhj+jPvZ1StPzCX2+jjn4yfAOo95l4Ti0QFu9PzTps2HJWmd1fYEN2Mx2H15PeK12h/S0ZzdXokpg3F7Brn9g7j05BrILvUltE/Ajl3oMSExuLUxJ/CPOS3sUj+hxAUlzVB8BTckerOcVE7kYu6mz8wseVrhB4/LW+QMyDDuZh4i3uqMtcFY9hvkGfVNYv6uBX2IzHXcWH0GDYrpcrukrZCXOTnuOvUeK55NrB6OJxHrDUxrNLJMYTRkM+hhwnsMnmoH/h7Rjq70nDW+70v1Lfs7DC/WZhfo7ou5uxTSe6tTH1C4MDtCwV6s8M/BJ0w4nsE9rGrbvhIq08Gm/MA2jUbSldRRVplCakua00fdmdd3LgRGP78BMp1R+mcH7JpNtwYjNZvI0dEAwbJTOgymxiYGEFm3VbX3s6gakvsNuK4Wzu9I7v7rIf8mRd1q9w/Ww2PiFa4f7gfIuV2loPP1LYzw56yDOE/vluOYnsGVQ5oHihKSxXcrfPE7Kfhxinrv33sYDSQDv5lX5U6K4OqO8+Oii2Et5KdB6vC+KSD2O63VD4oMRQ3TaCCq0XuAHBr3cvN9UHxxlqq7DRLa8r+Rc5cYFIk4N/XxSfb2BTLQLIMOM0Tsany0U8rtpAz0yn8eVGFMRFMF6jBc5lNM9RulGdWxuwn4wTY/oQzOKdrzlpd1G83wYsVWjgnAP+Z0GaeTjCXQ7OzHHBpTuoUFsISDdHADL+qQUzMCZxklJWEgF/brEy1UfjDavhCEfVmGx0meA4ucYOSUX7gXAaiqb9u6xhG0GcC+A1SkPWSOL3Qsx3mPqffIL7LScvuScb8esXhX9k7Hq06v26cQkn1RJxlSWFREeboRNp0QYeP/gptKk5YPbhKZ/RDMZxR6/J5qBPKwx2hjAi8AY8Qrhz74PvQVf6IeT91DiFruJMrJm7D1OQ+dmu9y2UJK7BQRso6O6CrNScPPvbYzy2qRgTVMVsgS2VRB/Qjj4X2KX5IJCWNzZhi+a/oA6ygRJOpbLLuD18MLcuJ2uKM34v/9INKnZ7GJ7QiwWFQsiRw8qswT5Itos5RXfAldnjrwF3kkvSc6fE1sX1AWz6imXaCWDDZZumgntS4TjJHTqROpPJXhsJN7qWACyiiP6RkH4iC9xfDSadw8AkRPJErKe+d6p3GO9IUErPQ/brhJOqnFA1UolRdAGRTCHR6OB7dB2epwyqYuU9peqEkHjNbzFKKDau7pjQOb0/c9Qp6sZPKjajFKLhYnox3+LmUujBQeF65Q3iZzpjd1+1h7v1oNQHEKZWk/zz0rLvp88nIBWFsCoc6LS7nl5DA0oAhuaKHmPsO++2MA1p/iJ8fQUa4F63+0Qm855RxliueYtteA8vmpSPcIfoQwhMAgPP+DYfi40dKe/5jmkLFREsUOemVhU8bjQRZs8SFQbRyTBcENNbfNGSEbxxdUfD7VNziXG8mn1PftYAOE0DO1EaizEknbKElYlviDsN3virr1pmtZXouPywaOcZ7739obbXr6ue0iSuOpAYpfCrP68aZYTCvlAjJIqn91yOYBNNBdMvx2Uzu0RUEprsagyNhAynzUVZ1us6LkG048ABUYL6mFpahOGwzHXOeVqy3o9rWJAGbWukkTSMoa9iZNMOcj8abd9s9v7PUrJYuhWlsaMRLB63wbvMx1XBWj0hOEZzKA1OCc2Bw0BVzLTip/GiOiMYh/FyAQXQjQg9LBsm4aTrGxvqCuZZrbe+3IZaVrF8fzvrtJJCLofau9am85BBink+oPu6aZzATtCPpa6eAvX3U4slaiSnlen1AWzFammxpojTej/bkFjPvsM2MUMY8dib6ii3tqGPe8gqhAk/pP27gE4FeTXGffVm3cfhUIw93DmoLrjWAj4hRvN9QKLX37hED7fBdAyL0czK3mDFUZOKKLK6/BurREdfEd4tv66MFF5S2JPu9TdCfCUUWJWvU/Ep43+0q5oCXJ/AoGT6s4UpqLCxj7qyK1vG4NDrKxWi0+x4fLY/NjLqJA8xU2DzRW1iVKeQYH2v00dcZ+/vMLkilzHYFSLhV25dkyLDY5X+TJ6rjICvJVuqGY5/PWy/lKOWPkN/jS41QsFZnxY3pakbZXv8Np6/pRo34FwYK2gAYDy2g1U1esnOEvJ8vsM/aLl10vyE8VkrW2EyY7WfGPbC2x2RfnPiUTRAg39HkqdzeZrFxK+Zso1sxjTAT3axR031Y649oYCXy3tjZeXtsPgcO1OMyxg7HDTmjA5Agl3rNGCOuo48OTAW48Y5bY0PMN7IDHxxgTPgz6NdPIRW8+9W8vxWnN/3kVrdeIS1Xy3gBPpzh/v7gsbXmmge+yCNO3ztwa5R/HG8McpmcOxg3QNj5sT9KDyFE6xz+26o/h6ygNBlQ+wWXr1+Jku38GiOcP+XDpj1erTyzr53pLjXuPnFVvJkJDDfD8+U+nVADg1Trj0DcaMzV4FQM+KSNtRri89wMEM+dQREp1B2IlyyNOsY8rWz2pZN9tHZWoAbt/ijf+uUP/qTPTo63M4M3gkkSG49sZY0WNeLMdI0BK4rXBPzYicBGTf2YMengqLFqqSUUKMhqYTFtPCBszGH6zs5Gqfb5yQWQdqN/Dl5F00QV3TKbaww2na2S0ZVF0CmFcdgsW2x2q0F5stFb+i5/F2griBwbs1iRlVTDfH+3o1YsDl9sQ1FU1+uz5QUj3O7WuXYVyg2dn8lqeD7xCoCpVgQ5xinzEOd76Licy5OfWuhjiR7J0ANBFrKykjTUt0XxYBKwT3YPB/NV2q4SJsQsdrzK4SDWrAJtwVN5WS1VMAqcSF3Ww9DEbXkAz+5W4FstiSmU/3DCdadlyOu1ZO2tj8ouJXTvHwvWxU67ZcJ13lmh8V/aYKTSxsUUq+g2xasEY/h4L/RPWzrg9SFjdHhUQVyRjuM/l8AMpA5wZGU8AKsV8lwq3pMJ9Wb4viJh+MK02hbx+9+cLdwB71bQzW7I/g2ygD+dP+49akSD3iibZqXsQCOtPgwcf8xxOs3XVm/P1kaYrfUpQnF4+pHi8w5QPt20A3v3Rx9c8u/rBlPj+5/acWlzpBQu18pdTS4WJSUczkqPn4kU/pDjnbgVf0TcW4knTgtbFXEOldBHc3vDkYCiHsgcNOTf8YvPK0L/6+2VTW1h3pvemCfM3i4ktcvD56OTLytVzSKVSaqW1qA/A3yIGV5gyxvvwn/GuwUM79sfQweox9vjnLAOizFo1yXz5nfAXB+/7w12nN1DPS2jZCf89NwOHTGfM5XhYQ7Tsc6m9k6qMWawbradyjTcp2YtevPMq79nWeBqDC3FfKHycdUWOjsMdipRzOvY2e54j4NOZlfKTBgL0fx+4ImfO5ftMwqYEwfPNO0oDg6R4e11Ic/0J+Muku45xyV5MOxEXtv+DL4twG5RpdtlzX9b6g3zBgUTeA105k00019ueBJEOATd8WwzNbNFt/NmnolSuJPt4SdP5JeMe1vDJrXMO3sfekACjEIoeMephoLebbEIckmpZOzc25kO3Xn1UWGGvQCMVuuL6T1qPLWkId0CPYUYqxW08hAR7d79lY8Qe7MbnUPhmyD6OrFi93yyNlQpK4Bbu/HwwGEEyAFP3WEx0LQ2DxG8Ph8FnyYg3JPXkskruvto3CxtyJkrMdjl1P7OrRGjn9pOod75Q6wcWEJCBEyK6tv9iMmWfGRCCJqqSyXBWbih26pnb13qC0gG1oiNGa1InxP4VARR652voWQ9OzKq3PwlDI1ZcnuZZ/xPZiWd7T/5cr+znx1WqPuuO39kKsBGsOXLDTu6A1/e6PVr6yLPLrIilSC9E1YMA0rS4BHlgV9tRSib0U/3AIMErqiR0Tp9VD4hYHIfiFyRTkH0+2BWDM//T1dZroCIHmOe6bglMHMfluuzNLoaVQv3I4aMrqVrQAoCz8E/YlM/yHtHh7lIA9oqyQCGcuaqCTcNpCUVqGusEY3wcc2Z7Rtu/1OacVySR+THpTGMq/uMJw1CEQmi8ZedOLh7RRHaJaWHrvO8Zuo9WRlpL117LHd3fCPTDCVX0DSMxTyw2imoWo1Vb4K+pBeNiYYSa0CwiqHHQqM3qoK7jKxAH9rjXFE170WT/3NZ6LU0zOyqPcj7Jt94npNBTF/y4cH1dT3XsIZ1K/9wr5AUIDwIGeZhRouPLVWu/9yb0/GtqcIOBjwuftg3bWLKqbNfzMm8gKlapAhoMuoKF2FmTzQzEA7VxZIuVqxZ7HGzWvx5JcomHvb5rsgXfBUyOgCtZWKTQQnYA+94JAOtiZpZT8mqWwhkvPwNpc8KhH4l6nkBh7G3MfLsoOsoFNiaCMF2RWJklHcxSot+ssM7hLXdkBORvOcOjrzVhWyvmLkKkOyHdreQhOkOLhpJb5UWmCp0NEeqU00e3lBIF+bx4rByOsgbrbq1eOC4b4u666vrFJbZ2GBiBz2jz1J4J4f9JRJkYPgHa5I9iQ+mGuiKJsIJHbtsZi37ENg7vQTrIzTLMbPyLXKEa5tE6kQfyKq92OcKXjqVqgUkZBD0nF/OGwmKhsWNi35C4VdLxbOGcGA3SoYlYpTxqp0OFqsKf5EkMnQbZVvYyVAT/gBeKPQ/WBIL98XxmBw5bwK/DaSQpGlgA+oXXqVpsi5XkBV1ehLrXsDXFTLrN1RZOYoXPofFHcaD5k3PwoMX9iIm0NihvI/lEb8SyQdEFnpF7KaHM6kjhmTX73AlXhO0ZSZb06vyU7Fl5+UmdJb3DLyHxjC3/TnRYbR6GAaA3r2/u1v7xsxHNzrMvEbn3SD5PRLeec6xO9H/5lNIFIwA26ZSO/pjbkA/nbnedEVRFr1POUBkpl0wxnTIwaFg6jwa5VoujLUEXMNXk21vK2xmG+aTX1RBJ7sACkjqzkTQvldvSImZadn5k5s0kfBrErbx0DJyi+VXP9ngqCIzQOX5LxB3PbmVhQ32VvoFZWLuYqoimPzX0s2xHoZOXQUvMlAIjyJyV+0qoVLdhSL6e+/3KOAKHXy60flxIgLXDKg/w+qDpHuLwWnelAnVOVXD29QgST0RLMW3RzSSlypUqlqHcHeVqDM7InfrhraYJOJOeqJU/6Mo7pX2DndgHfmTSUf/uhA1onD6VvIcGP1WVyKYCM7uXUdR0+50TR2wjgLMXAbwDM5x/PynXDR1NTAP4LdVMLTC3GfYofFEm7AZm5iP2b2Qt8XOwvdMuas0QjNudZsNo4DN+1Q3eWQ14YqZyM9sf43K5wE5Ubt8gTCSkCPpbozpMgKjiMY1p397FJ5eH5BMAP3DT5ayL0iFJ5fttxWWcvueBVSZHMdigPG5HJm950ZZUI+07GzyDuFa4fnzgoqrfX9Pv7jOye6dufHvG2AQb3hNwa5W7LVvXMHONsEviEtYcN6cId4Tau7SZAyohAYTHKwsT11EZd8vpurzHmizIaeSf29CDJxhFy9tDGO4Xu/IXoR+g5WRSunXNau+X0GFuSlGVrqZjVuBdvjgeBTWSa28lOFD1gAUvL+p17IajIlPX2ceimZ7tSZ63NVjEVkluxGxZN5tjZhSEK41D+VKk58uOfQAlUm7mwYdehHf7kcX9GMg6YZYRXtIxHc7xujVh0xr4j6uzHkiXjSAGqMjVWqIUeaMEnly1Xo4Et+PALX+YoV8Yn25uc+qVYmssXJ+ob2jdUM29ju+zdGVVN0PtOl/CuofCH3MvLWIrS1Nn1JtzJyxc/hQY5M8Ry7RUDljOqare6Fy7g3/aOCn0MY+O8dtCNVRoeWUDDskjlilEOnSQb1cBn7Up9rn+BegvY/NP9GhpWLZCbKiv7L0kAyk/E0/04TfBIHoeYuu0hmUMNmJZ/cT1E2LGddNGn5c7FbKrJEBBOU6GPHvzLdEQG1wLK9Zx/cI2uc42JKZoxwY3n9H/G09oF7oNfu/Ywuob3hAMjiKftOncMvcPpvXMIvAr5ln9pttl6XKuC1Yc0+8bIwxzKG1F7SrbRqEDzZ7vG9Y2bqfsDMyAMDDKPPMJMJz6uAG+OgO72teYQIOczyfZmSI+AQJbRXCtd6XWQtzXalhddC1sQd6I/ht7Zygd6+f+1WVW8KSVRWFujctSUaLD+6IbW6kUVWCEKl1xULk0JzjWHZTkFIx8M7nNOJKbtnMunsIujT+vBc3vns03Z6lAA/satbQmsGK6f27JdwJQ/oEMiO69avpcbJ1HTrKE2hGme9UNBjZVR8YOXwUY2G2/WM/EjVUQlYTCaWFhVw9+fYcxr8W55lUiLQzyqhP1lFCg5E6BUzJ2KcPjVac1FTVxmZjFRZV6mWh3eEVGwAogQ5fa9SZJUJDlfAV/ufZJfy6KJlbxQQW0da0PwPpIeznqvDszkny/haw8BGGz7dh1n9t647G5LiQTUt0mwMCnPCLu3Z7b6BnMIlE3/A3G6qhs1eKl3t2uJAfxoEzYkgUCEONrbgWd5pZRoQlw2qKLDZ8ys9eYYTZENnVp+hGNS+8KfNBMBuwm2PUqKzsKnDHB39qi8EVIEzVUBfu2mWci0XMlcNEap4OwbjAeKV/HDM2GVngecnHj0HGPoGGSHx4cnSR85CqhQWeLYuym9/AcTf757LGL4gqyarIHV2Dgi6pBPHla5yugFPtpO0nHQPERwhDaeVranmYQj5rZAHCAYd+w+kjwwCeNqvDTUIwbPdM5FW0hJqGOKVXQZvjhtIOyAIdj/0M4Ko7gab0Rzhi91/FzXFBaboKKciQ5iYFqIxaZVaRNLh5y9dLeuVnqwCf+YG94VuJTvbfi8GJY6hv2I8rZgP3KRUKrc1fUwuN9eZ/+JSLCctRwV4etkIuTb0bZyFDmr4wHEpxWPG5lvCsRs9IwKir3ZpADc6nEsjWUA5oGmsDYFIxXSdE2CTr0+UFJZlYTEmelNj5RrtiAP0nsB+yH86GM2mr3ugrHlnpu9jrkEhDhMdT5s5TAMdr3+CpUdffvOitjtGCVa4e6nOaG2it16bHGZ0qQOF6OY7TCd8zMLk3o3mK9K0sSxZKiMoRMmVzaHRcnb98bpD4Os81A84K5hD0oODt99QPvj69dSyETBYpSOhwh8PmNh9MiCLT8mhijRAC9TEIx7mzfqeAlts4FS+KkU3khYoF23Q7jS2Uhm60pGldB+WJ/aUQ4yaE57LhqDY/9uuB4mESGp1qIK3sPyUZKsNYDlSY1lwcTq4W1PvDQ6EeVoqnqheb/0ruzwiwlDi0BJ4H5PgV/jeqV18gyJPC+iZp9+ztQYkxWxfiRewn5y1nZPhtKd5BfWqcpQD4PmIX6UYKDYUEZ27ZC2Mlb34ir5+r/cREKLy/dEU+O81hp9F77tR1S5Nje1GSs+T32IFvh3e4eH4aDIopbFYIHS9q558A9uDkOpU2UZIO/5Ui95c1wEQZNU79EzUYdmSs1FGbz4+OHDISI8Dy9lv9Ij5WocZng1JSnku82YF5BhBXid4bmbPmzXOEZC8GNeGYDQqAUVJLpz4v8tD5qhKFGgf2mXIaOMGvLVaL/pfZpTbbVOBu2CTYd8WH9z2qBt0WnUPulKoQS7oSkosvh56Hxr8XdTKrP9EFxOOqPZ9tTDpP0eNacsS9LBfjoVEVLK3v2kOSjwAUt1KPdxgNJ7RKq/RtiJOa4zsuGW+PH2Zcrp4cD8QSXsWiq0UpRV5KZrcHGmSRefet8KuGMScTpTpMhN3aBHyoGZcA6Pzrh/TcKShOLVGmrU2sSh6/BOy1jOskLlNTqOEaD7ABvirPQwXXS+exA7FjkWjFSBd5slhlkxaX4i7aljDpwKLgX0TLpBPKEniqsBxT2JWD1+Mu1JDCq7Wsa20oUoBOR6j95H6aXAkEeEx8s3WaD2mmND2w8aDddmBpB2LJQJDNFZOyD0AE1K28BseEH1qtfHfknbkztXI6h4E/wbHkkyP+BRffznNVyzl3cxcxULlHd7J1dTiL4GkhDfw0zEPP72EmmjZLEVtLnwo0B+/9RbZq+SPxGyTdZYRrQw8n2EyRhMQvwD81A/5B3E3RaRhYBi8xHlfaN8+ixCZVRM/ZP/E/n/qm8hhfQjvrRLjABDdRpHtEZ/HFGUw7Gtw5fsdaZpZnz9HP8eEWkfR7WKufCIoz/jY33nrGO/cIzW3fxWgkqq4psbDQ7ycnx+UplBtKS00SQcoZH4FzPUjceqRrqdEXmgh3+RlEoZ8cyB6GaYq2rV6laNRzmM1qpX4UOZKFC5tukd1wOupbtY3jqBbCeeANtAg93YRho23d3kg5b2WW99PgHk7c1ZmNedqlX6ZQyGnti7KMRmUMZcbmQrWFbzZ9XYs4fZfk0ZSq75i0U47nswkvrkT9OjQjWuSrTH7+jsu+Vw0bzZHvwUcVDFfKjw1/2P/v6izwq37Hk1vmadpWTOzEwRxb/H5chewJAnn6DBwKyqMDsJIG4CYRYy3NmFuKMVqwToukKTkXF5BXo2Ck7bp+6I2OGe4mIvKXg/rmpJ9htqEWnCEX29oyNl+BJBLNsb2PrLqb9UmE/0g9zsYVKvJ4nL9vO5jzk0BrdiBcuKrs2YoKtBlR2mH4L5XVHf+JnDJ/6L1s7eUGJe9Fytkwgao0AMfx9VXh++EwFOVAOq1ozS3taoyJi46fT2FGb14hHX724QCd1PZEIITFaDCL5DQrWfhoWnEEtEzhexezZQSQ7PeErnMPzbGDGyn9dVCWAP8mrXiq/tzmhDXp79lDLmfFDaF9jJcNGXwsTazppWgxmRh4hPcHRAjvczcEeclSN0zoVLZKAlForhyfay44S7AoRo0XM+oUESIabVZ+JWxef3+unf06S89isAl18Va85ZwwGON8h/oag+XEMszFoHBuL9t0cPJwRS1BHQ4UldOXB1YLvc//RY2GHTQmdfXpAz19FpyqY9ZkKBa2CTpwWRze5SF7el2ecVtMXeqoliUBoELH6tNL8TACeVHcLn+0SbVlH+c7ItLWP9JDqpIC22kvlXVu4tsjVfjJr3hyZO1/uCGERBOH/7Q+n0iVpUmHqhO8RpOJHHboWlSkiTxraIgmO8NX2AXV+cQPgP8VPjUIGwtm5gxSBqeWdnszB2rT+/MneQer4rxfV3QiizoVGIBNOQx2ChAATs2xfqSYkUaQt7xSr5pmmV7nk03VXfdMpJFILL0AWgOcsp+n0OU6NQGdmTbSx8bgNAscdWASzQI8PLpnyaIUG0PZ+3OA9WTRbpIEtc1UX1bhwC+4PymvyqCFe/fH8YXtEFzLILS3SNYgvdXupRGzssZJdzrZuQhz2NmZhd3tzpgO5gNtOwgyapD2N23n20IXvVXqZg7Q/3msMXvLq0sqicP57Wm5sBVd9LVdzHVNHYlLVjgq84HHkcEAluA/sIsy/JlPTcNCSzefIVmSRyXjUGaWKp5QCJKYtaFV43zDd2yG8OkUu15DAquwH5jQGaasyta39DduI7vlRvv4orM3bitn67lCU+vvI3l+b5vLazpbnyUn8BBqC3jjpA93VqmMGCeh9D5japxPBlqT1E42lktGh2We/8DTYwlXE3JIuDTgQTlfqn4fXVeH4qSnUP/9U9NYp1xV3EtKatZ2YVf4WYo0mR1UH47QE3p6hTRkETBHnmlP0vw3InL7L9Ev8dB6KNlf2z30V4j+Xl/VG4Nl7+l7JCLQOjBL6tJwjlw77yB190kwN9aoA+5vwJCpJuCHRt0oGnEJEuk4RoRLUk473bz79qZMTimBd3Pd9DqFnVF2mJ++LFaQzVkz7NvGybsZVs5qQAz/DFTOmzPeSHzlu0AmXPEPMNQCSK6akw3k7AGB9tbIQ9H4IrajqioH0gwrisF1ShhCcspKmQOX32oCvmSZQlq2Ee1SZ9Kik3mfM/FmqoEAdOuuEGU8hmRfgW22nht3CyNTvS7Yd1W/ihrSQk8zFQQDwmDLkh2evQAmqLzoCy27vz3t8e6y85l4a4PuWjvx5U+RjkMdUMC4fGhj4w1jSJN+H/Z6TM7KEMMhUq8bG57+KYXAy/NhO1uR12347B1ZjdFG2FhaYPYV7rmfqBSmVB0FJVYmZXoMd9CByoP0hkKplxn6IOZLQUQltOGdYlYEOgi9li5RDH/hU/7EQElRGcrqAZ1nH2eJDV12/nz/r/HMfATfAEIPUBdPDl9BL+hYw8hjY1DgVSkpUvayKGf24YMKPnlRQj16lOEYVZRiRtdG80Tatsqid7c2sV39+LtRwG4wwFPmO7mWtsRQQeldTA2sE6Lndl9A8WseKsYugHHutlOgXt3tCj6lo8Sbmqq7Gd2150zt4JWrvusjIexQg2fzwcvu04lSmpgIDf77XZtEpLm2yHt5uaPIHAJ8WpIeDQYrDoVSsH3X5SgyvwomWkZqh1+izcWtfDKP7PhFwVbnKRjz/imGa8Mk+jVXz1G4A1MxKXov1crV2BRGhCLJ4GvjZpZO6Hy1PwdUQThiUaaffs/eqEOppBb6P86vRQ8Fj2cV4Ui7JKbl4BS7go01v1WFuA1+HeSxTMdNmeDNeVXa7rdh/R+0pGOZ8V+hZGdMt/KsEE+xmT/WqamzFT4nvDxjdoE8I4zMiSnRybrgqG79q95PYlYIcS2QmwPRxMYVBQpbXOvhqZ6xZMtiCz1qzR0TX809MQpEb7/utC+ST6ju0GzgfjIkG/+1I5qS5QPUxmbVLo/Tw5Nrb18VkJzX95+WNJ039emOAQ05WSC/GCgxkpkCcPnK1ZaN2FsAG/hrN/bZZxOlMuBynOS82P+5zIFXk6WDrkesatXG8UBced8JrgqQrMdmWcr597p8yHwrXTPrgPL8mJsgwPa/pfgxLsCmHEC86RKkqY1jgq2bt9SZ2ZZrG0hbnvY4IipcPxDauOkXptZiD3nYBq6oES1+HxsI3uMWCVjMcHqygURDUD/MsMugQ+Am+op3wN0TJLqzJEXBXj8bVd0EYweLO5zs56w81aH9NAlnMDHh/ka6LquciavfBmfYH2rgtkUiPCFkyh6yi44VBLzoVU5bCCZv29qut5IH9aglcb3f9V9W7wJxGkbBzBZ0iox6Br2Ypa8+yyyP59zCE/KXW7DTxxOklrAtkkQumgzmLouqfNuyvrGOyhEigBT7+HUJ6JljjezCbIWwx+8uayybSO7eB5I1XbW22tbVA7VI9qj71/C+6p/NgloNlp/76g+RtJLJoi9sBbCIeIPgyWwZWaVyUyPXdqf3rYpP4PCT907Xj7fJYXhlMprl6xAx5+7DDt9XWVK9xzxUajrjbmG1uBf/SWKk7SCTYKySPgq5F3kAbDGGjVpg6tt2QNiTPltWZrS8Lt1b/i+DANxUos3r4bjNNeVz1NeTHFUaxUY4mYFScwnoj1pCTd9ONXmcMJunFimUXK9epFnSJCarDKQjYlhQ3SgcsHC89drtEWglxnHkKZRPc/Bi9IxugY5tMYN1ZAgEarAZ1aetMNgSP6DOz6XcsKx887dKWdRehShMvFLMioDA7YVcAUYUO7nilwOHRFaBg+WUElbGkOJkY58Pgr/ELlwqicmbSKhEMYniHyhomUAAP3/WnhhVG3GCpuA92d0HxSI1wiwnqjNshsr242aJu2v+SZszdVeq+zw2Nhe6X1AvqCeep7855NdnXSZv/o4UgJYmyT9FmqvkJTOFUAWAYF4QdsZkJbB/l0RLAAuxMkFZ0N2nDtPCmqHXK6uybmOE4AWygbHR9m4I3sWBXcgqbA6fANx2IKn4J6eEXkJhFAq+mCAgNduLwKFFXQqEOL4OTEiSJ4cLOKRer7jHTQSjF3yCAVTCEImxSmkm7LOtr7ndNwvJWEV5FPFs3uH/Uxku8RFLKVw//xL4kR+MdnZpiiCcwovSTD/pz32/jB12lMiow8AH+FmboUsTC6GQB8nF3e5pmAvoTcCfQ1SQ0JJH0pJwWYcAkL2egEZbFZ9EslMg78An/aI62fNMuXFYv1VnXbgc7rxX4lblCCDOhcjuhMoA9yxDFRKnTrc4jcaNl7KAhbiUtFWxDUWXECBKjU41aETqjDDBpiRz3F5WqugAkxfz4rfUTQy67mvoWnFxgFvveu6ttqP51XHK0LsdvK11CT4Qx5z8tQakDnMlNHBv1TIGKBWTQRXp3NiWBqo3Hb0/wvEvXYOIlMZF+C3vbbDkXVg9xBiwAPU7p+G16OjWAEEb7AyxPigMCYpjUvc2g4hFgWc0SiINkvtDmqHxoyazmYFVlxSnxJSHG8ZVeWRGAcgHafG1CoG3DgCfLysWwA4Ei96QHi1IOydJU+Cqq+XE1KSU8SYymRmq0+0JYMICNbjwh+AAddF6nWtT7S94EHXr2wmIgsFRHuZsiLM1xtksJbi57b1iuG4lEnxDlIzDz4rsWJLr8xFeiZ9RrDXBf2uMjhrVcaedR4qTexpflhavC2yeju9/UVBJ6Py9uGFXl1UfzKhZinPQizL7c/ZJbFuBYJicK0NXyPkgcSZUwaRU5WH6EB4c+7mtxS+WP4v5Z+PSXq+zpGD8xYpqbk9iB3ND3zrfm8oIHvr1sRKuH/3xI0n7t4ferKOmDNabbsvL8cbeJiGIVnUI29FKeQl/Dn2Xk5ulXBGAwVjdPNYaAbt1oij0HEJhipEXwOxFWxshwbB//9pJVeDBElHXDiPir8EIDqjY6N2346jnkNXMt5WPWzpVyZLFUGImGrzHNT2u4TJf4NOXBYoba6g31fCmZbTq4MIUHiXjt/ddNsJsE4e3GUcIdNtcfa1VeGKAbu2TADHrjem+XfImttCtEfb2cXF1HAyQPC9cjsPLLGqYlOuxNhS6GLed35gGKMR5TEt12gWoKlvOQYaueCoMH/ZSORc8L06h72Y7cIK5uCunjQdipnCH1y+dcLFr58gGKQ2pUOUFY9VjNo2IKQN2DozhiGuKSCmNVy4+NJst9OIALU4z9A9P7nktq4RyvKtCt3XG6Qh5JwpKcI6qYV0j+4K4UtBYXQFKzS0k2mSatqqvaxdYpIx2sqww1JspUzDssos9gERPTYauxckooJk5LbVYOZSGHzl729WK52pmdTD8nxRWiNigVubciSGYaWg+ptChmW3ag5H4LUMIl+VoEO+UjxBCrIme0AI1wNtuHvjtTtGjPD1k3/60w3YH5BQBDR0IR8gLdZ/mHacFJZkWcFoIAtDxx3vzvbVn5Z1ndxuT+SqWUoZhUWCL+hUu25q0dphQVZLb40prrYK7ucVHGEx7TiEImCGixiuEmy7ZxFGhJC1ilwzMpfT3/G1hgS+j8tP+KlFCPNt5bWcynMvzM9YmQgJzAHv356wqx/fSno5nL581zH93ctJLBhCAN9e/ZAG4+44X9TbDsR+fUZGyaYDijXKkjC7uIvTLdD8Tad9m3GW6aX0HO0tlAnT8UM7j/RI+hk7QvKbBSNRrrrxaGsIAAIVKwxp9af5FKt/8ecz6KUk4lXGJGL0kyxGqNmfUq913tD1sLfxoZg/ryBHK95I2J9bO03BbEs9pBthGl2df+RHi9Jrq9AlkW2ko6dBbslXW3cBD5idbPtpMPuKB8M41fWod+OKjHFPkwHxToGIoDAfRMjWIruVZH4DXYoTnv5Qn/CrFxl+q58XWyNpkgIus8zWb0XlTVfAIP0ZpSoaut3ZQV99akbceMlfD02zhRRag0KGxAJba/wMGSE7O8tRWD6zoTYl430FKclxru4NujcPBrIXz3eMTnP2HPDeBrY4PZgQ1PVotzonf647EeMP4WGvRMHb4/dPIT30IGF53x4gbag6mSnzzlSFWYy72h2FgVpjAOILkZX7+pLC+96WTXT8L7Bc4WFrVsvllWJy/j0BJm15E50NCWIv/L5pfJ/6oBfCAs5SEXh1vftBDgXcdlJMyc9FS2xTl6+0U8i0G1ePgGlswV+PWy3H0poJ28Y/GYa4QfAdc6bY/woG1E+OaO9myYfEnpYku6Sok1nk21nQPnbul9skuay/Q7U4WBkQEoCp2RPSmdnK7GA+9pdXjepvxCflV2lVzZJ0L8Y/PWvrxlhhWt9YTby7tV8qUbW5+Gt7hQLnceCDPzFCHrLh40tWcHmjuEgkGMKfMEMBP9BNp0NNxQ2G6P+v/SL+9oRolKAFNMRSw5OdqOCUral21veENs53uGuKdYcR127aC92ydUwee1hGDfn7ERu4igQak3c875epZcq/Fg7Do1PRpDPkLeEftSCmqcQmAkWE3OIQE2+2j74lm2kDJLP+6CPZjeGuFk5vCELHjBVPuy+W5w+J6Pdo1obz+e43XPoz5tfF8uKTAOlhZIR5vsF9nqgfPI7A+yvO4Oi8LhBtnKdY1mHmwo6go4jzJ//PndBG58jkqdBFhm3aQB1LDCnRXKn57DW1yf0bYeXfCsU6dhD/3DrxTpIgaQ9uwR4AeN6MckeVoalxnmCFzaQGKmITQQqdoCrOl2D8F32kM0KJfanmDc5qhhGHjkX001lZW5OsxJye1qZCSjvaWyOan12yfGAP9X5RYoocf/C6wDBrAzjPaH1XGlVKIomQWakPNB6Ttv4jBqJl+xy7O+guOvj+Qyj39NS013yyTD7yvv53MxnivNubj4mi9KMeTXqrJma41oEVblPjQihKE3fhkIR6qNSHU+a5uunaXmqf0eI1M7Rrm19hBXQBeHAfLHiOjiQvqPXfClSz0t+l2EYRk+2Kv/rqBzkg1Shw1iH1iJsW5knGcnSJrnrlbY+Nd10MBJzrjWueLv4eYatSh8bTRS3NGwlgxmg5g46CjCdJmhbgvsKeH75up2Ba8U2NfJQPDX7PblU6/WgRucWxZcJpOjG3P/j+MY2FRNp9OkIk+G7Hpejinxpp3AoOpvIp7+Z3Haa0rS2WD2r71KrcTIzmAOiZe7PmKIKugzUlxKI8f4vWs46V8A4ZbTccbO3fZLd83R1jwHPJ/w/jxdCxiUc+CZaPquaEJY+zBCCNtzBrMeOUxlmhuoiKjR6uzPtkYVyMAYr1kdIdKIIcJYwJSd34KWGxeF/Mctz0o3hG1D0Y5oM6ZA7QqBEQ8y+xYJihJGiNOEtfmWRTBwrAg7aKZKTk67+QuItTLqZXnaScfctAFhgjuhqV2E/xPR2DgnJ9GahqhRjIYB4S1JPl1tT2mm2/kcqy1S6/Z0nX/ZxVtk4wswfQwtqmoOvtrqHgXn3bQEhZbyYWI/wZMxcxeIkAdsBMPEFTKfALXIwtdY0PnjpHRtdcT6W6dOquG1Aiqn6uLu6ErsNcSovdorpBL5RkEdT9QqJp0EN/C5U0+2+umLiZOzgHEnQUwSmK/4zhVdsB8zyWSqJnJiOOfDpUK80znAtfxStdVGZ0A+JaZffhaYo37D1pbdkKTabeUH9ZsCuZE8QJGsN1Y/FE4uB/PXMBQnTk8zSuAAuI1GuPaBC8EvU2rqzlgygOJMcUhDZFv/3uq9EZiRmG1uQZpFKLMKdDajt59Heh+5OtPsNkzyTQqM+OGcAKEHF9uuQ5DK2b/pC4D3x2aF1ny6A3ipjJewAJOiKOJqif+ZtRdYrfx9yOwNPFHsLobSEEsPNHHbI1BQyHlZoxKRGvXROkXsEQz5OsYtMn6kaf0h0jxhw/GfNrksHkrue/uIxDrhn7y0CX0JhWtLpeGJ/EC09gLZa1w/hhi55twb97ine1xSRzRe00WA2o6BC3oawZmaMuykYyWqPwAy0fSWB8e638VuTmc1jm4rL69GUuMCQBbwCdnnVklE8emg+vwA3y7Cv/ZnIS0VDu+t5XW3ac11D/bNfryFho+rMwqHwu5BKVjRbTDtQl7N0UJNDyGE0J+ec2+UEL01zhkglZndkU9S8w890sT9PAt37VFhw/ttaCLklPua3hnS6DVtvf2pC4fpD+yh4PRR/b64dJn41Jjr1+meHah15aQwUsbOBKY0LjzzjVvIc6Er4ebvrXMBqo0jBwy31b94aTFCtvpNOvHJnbu7D3TtAQPn9NZ4x+t13bW8Y+03rWrIs3gHWAXlbsArhmgDtthRM8sxeuIEmKI5Yj8ZLUwicjO26hgiHShYsCeroKRCMk2B1KjcN2ko274Q3bATOBMzChp0m+66AXbFcVjb0GMpovQNpJRqhO9Ydk/UB1FqnZlrhvpoFncTNn98Yvof3zmr0LKtzAm7afCUYBy0tAGNhTVwsN8D7I0KR8DQxlx/ddjU2exO98uHIqKM6cMlOF+I378QHgRL4foysAj3tCxRokXYX5OXvvkdoCKnFs1SwLRWM4AsYK0SU72yDZGe0enM0/BxSbELbVrudY1/0v49w1o2+GvviAP1KSCGsip5h8+g7I04E+0WITtMUYpI0yr65+AdDqkWRkMcnqJCOQzWz2Nngrj18+bt2Ze39OVo1VxSfF8qxQD0dGWihhZ/ocA/Pz+H8kWAAmJ5/gQPdpmllwSZBdikNKb9jsLFXeDUvnuHdyjtsVUwI8frXL4g9A614I6//jysD2/E0OIkX8SvE6oFKSiapqlQzZ4NO4RZgTAKjQpJJh+COSRMUd/l10N9gj9snk/lX8dCz0iKZjqDXxRuc5b5jTPTVHlvOJasVP4Ha+h1JDV+In/kJg25LGUNqSV8y7o0/yyNjwI0bComTr/9YjEqu06v+Z+MH5DkXHDFOniNR3/WmOn2xfrpp6XPvvyi3JuBZYG3qE3EMrJLd1Ob6YN/HwqLBOsjtvrD4hSfc0EZCJ9G32hKbIMLpyaxTwUPl1YIDvLeXkm/ZYfzv2xG5k6uoQnVAyMGnZcCqUoz3xVy87HAzCfq+wZ5qhRGIt3VeMDWsB/lwsrMJb4ZmfN5PlvcqZv5bXrlfh80V8aDC3BBFwQnt/QbbG9z6ZVqlsPjgLW0yLZCWjAeKrcGpN27BVBG+t9AnlqFFAW0cP/ZDhGRJv9s588g0PfxvR2zh8/2qEpGfdJ0JsGY1Qo90rU9iLKtCshsdVVtaEinygwt18ruta2FRpd9nlaBIOx8EKpGhqwGL9bxAVyFv/GOCWsuoLEz54wxBcqTwbdvsb7cYAuTkHxlMDVBFMh6kmQ+X4kzLlD1O5zb1Bi+cempG/S4mtB3lkd9hE7AYLfMYPQuw3Kktkc4Cm8U9lbrVTIfjMdxx34tpweUouRZBBq1w7LJwFJZLxFE0saX9SJoaCTT0fFRJl6dDr40F+DGgd68QvoG70h1P0Y507nz9RKGJJOfcAZFUYSsarbjGpcHWp4/iIJBCx5XfDrG5WW519Pv726+d8hzlAUPShMARljjzn49TSk50MtTr1Sdy/MGIWRLpqTDPRIZvNC2QNQ4tn75iM0Wan67zxBGPVqk/oIfbRT4BobragH4tL4LqfczgAD4GFaGxj6C5zPX0+cS4A/FYuD+zNhf0kBFYkBH2dbo7FaLzfg7R58m6vwDhECUH5v2woejriLX4KwCgheLOQCZjtvo7Frk8stRdaiScD5IKMzRibuz+OF7Y/nf/gzTOURle0jFtrB4ekbCHXsnd8ZmztSuRcIzfZmmh9jqjhtGqJ48AnG4+UziKV2xoiEfK9QYEQKEhL6Pt5bFv8n1+es+7Nj4JWHzfZG8JClUwSgAznVe2jbBApR0w3de/ZsHo//SS5IC/rNHPXuSZhC12Sq+N1m6GSxH6WCzxGOvrKYYbDTk5aj5ZWtPBvaUmgO/Op0SzNsX3KaFg3MDlF64hH0gnqK8W7scCYHXDHSRg6fzigZqVg4hX4XcUhdxvH6K4s89+tUyQywk0p1cHw/gI7vqtFsZEGTMAeySuMXuWLuA72KgWNDliFpPje2BwkWrFp9F0Q8N5LQ3A8PlD7BjRprDV0gE20Uls4uP+mxOFH+4v9btRSb9SPJ00MtEiaAQjpl0auh9HTsNBsLg8qeDcLZz5ap8gmU2mcPHOZgOuDpxJyrjxQRovONfzT38c8XAlfTQV0CxhG4KxUQHbaDoStsvh8tPeyr2MmqT9vs813T1KUWxc+g9qe8ueudh1ylk+0/gtHrbYmyrCsIaoGPXlGpr90TN+0+4ogweb/DnE39L4nedEyjbiqzF8EtN/fD4BEFl7BX80Ux/lSgFjQqJsq1xZxV+r4mQfmeCdNxChXdwFCBnimiSV/IAY/3sEgmyUl8vrpwZ142lKc3vvXZYrudHQS1tzzz8zkNyxEMyTZlgWKcDhv2jIVep9HOCrYeVoEcq0X4YcUwP026XWf42z6JdpWORtAZhIhB9U5y6G9JPLXlXEgIy6d0PN7u60jfn3H4ubsMqvuJKil5rVHgh9MUdBczLJZZ/bBZGm4RnHjf0asHCLCQ12+OLSPGaB/4C/rv/oMUrekPZbkdguS/DUoM5h8OdPdtEBWawW5EbkO4wZr8zHI3utXqOJ/hggCBHI3/Gb5zH8sChagz6z2ee30VjMBzZg1xGJbzdyOeL/3GEYU7oGIR7LzdT+WzP/WUzGCo4OqmY7C8SQ/+VKY2lBtimhY45ORfh4jknCgDkhiHh4ZvxPCzNy21kIyea//cT92lyUFx2XbOPQ+qEUVgDCeZjSF3dt5SfCnUK/N600HF1+7krE4wM3a6k/hqnzHrxxfNbOX9yRzijtP/IF6PXLG2yyrV4xe5rrMI2tWd6Cmggd6OdtRroPqYUdP9dE392FERcJDQ/J9n9CR9507PcuGxv3Qp0WF1pVUg51lbnJ21JHPuQo3ma6WS5NTlQUQr/Ch5S9eFlKbtVUocFX+/LThOjyFHcJWzD4j1XtWiB8IOMnLUCYq6oAPo/w8jpX+cboWNxPFzWmsEQVHmF+fwKopEmhRWNs+/6pJqHb7YkWiHCfoCaLyAfLLBqqlHLAQ3AkFC3EgH7hCDvXOEUD3LjCSylova+o55GaQMIvBofP3UxwBF9QEI4Ozz/eF/vHilAJLMfEHo2wTAsJUvgi8Z61bSvokmgk1q/tFsbEZpE1tR5x2LwN0k01i4vB3EwVesc382j0P5veb8n5kR5L3gGq8eSnabwBALTBVlWBA+67RhjzvU55gnt6k0Te5USxT3VptN+m5297L6yBDmOOxNb5zgbgukWC61OJbvGV2HN0NZ8HXU/JCT9DSwl6NbmURGlG6g6HUeO5on9I1b1s8nyN/8TRHe1NVH+hQ++/5axHXr0zJdIpV4ie7CcS0sVde3t1CFMT3Yy/l8XSmbNhrOsehBcmOzODWbsvcnZWNxu+mvuUZjUmLowR1zc5MrAX3ypDN/QNkOJURsUBNbdMaiaZQQFmjgbFsga+Kq3ukdB0+ulgd294+o4GzN1B8YcFfpwyQfjmOtAQCXO7Jo9Mq8wsfEWikPf0crCvQ4lhC65ZuLh1W/b1vE6UFe9LB7wmLGhEQtcgM513+nm/c41bpS8RPRMB8cn1d0RdqDSZIgJOc8vVnMJmEKNdsH0uhgnCOAoeToG9ghh4cGl2sMe0QR9xIhG7VTRcERI0WyauvAHvclruviuCzst1CNbwh58Ujfd9bd23lolxYM+1wiqEU8a7tKY0lZomc6TC+opr/Hf9Ryt2XU5e54Snum5Oip0II1w2B65ONmQXQuiiDRTD1xIvHqEpYAyXMAN2OlzO/uiMgTIFfGfsqskj2YHe3Q6e9wTqlkDhbafIwxeUjTfBTZZxBHMh7TzXEDWFANDKYq842StCtijuEWBrGYUsAchKUkKq/PbORIP8HL38BgcByWaivCW1soRhl6GJyTgw9TKs21WLFw/JE/vKikWeulC4+/mcfPCDiomk//FiiZU+RM9+aUkhT4hZNDnwyGUY1V7WIZqEpg297NxQRcktorzcRomNwAUAKeOBgoPkUU9zJXF4XqnnlruRQsLNL3wg3GT/Xu31r/ErMp0U+q5LEVVBtSuWovtNgKjg8XOGUojN++lB7MY2+Mv4zBmkytSy4i2v84z7PQiCPw11+vUiFIAq9s6vkoxushhhV1PHvGk5jJcvmHeKY6BY7dfkf1BT/ZolXn0JaSj4zoqCi2M0tWdVStTXbiLjRLQDcG1V/KgF6Jh/PkaidgwqcB/B7MXBbobq+iRRhomasVLkJTwokx6RokUaBrK6DF27ruyn54/PSTr3gYbsUzetTBucLnsrXldLzOqtNO5k3sUmBkuaX5/f3ghsQW0B148GPvLHWxWNThyzy4ZDcb15G65HdNOye8rLTgL3aW0RF5wwcU9djhwwA6wpTBJIITow81dassYoSTazHipDit76KSvcK2ItGo/vqppwPs0ZSMklpKNFs2GRyJ5nsZVkn5QN9hROeY7W4/mKyma0SaM5MG71wGtC3tQQ6Vz6lXiW84D7/2un3DIF0K3oIoj246QOQRP5bPUxNsvDrmliWtww6VzlsmqVzEcuEypIab7o7XW8DTpFIr5r6hDp69FmSzktyNTspSqWwgJGzqhmFDcpCVTwtbCR4zp+OXeLBhCZGT5jf6Q3b0v2q72IMtgwhi2ElZES8l0VtLfZFh7y78PGb1GmQWWz4mIDn9BMJslwqWutXTeqjAm+5fjyUa4FMTCud8o6LYFtJFYMcxjVDmasjNZMbXBh1ng2aierK/bZPb8c9ppN/WYldmdXfbjgZ++2DN3soRnKqOLqq0gp/e9k0cOm+ImtO/mTYAKBm2LGoRAuS+ELWYP0p++ajxquIc+DnEDmmX9zTJ+DozNSdb9oeT6IUOnC5Aj+sYnYWKc1ZTIdPL0tBY+JxHurll8yrDzy/OjZQzjlM3GoRvJ57mQf4eQ9Acw3cPnN2q0rpuBn9g8chm6FQjl81WrdcTPe5u4ENmS5q1ENQFhsBAPb65BVC4KVWfxml1I5LjRnpJaJZ39y5OsSyxTZJT/g2kqFaNoNRFkUHXPQOr6FdD5hgpzc5BtctaELntTYlG7HggJ33qC3WvZIx01PFCszz+XWIJ5Ey7iQjbAo83kxyuJ2CDcgo2BpwVDX0Ez5VZPJA9XCgdIwIkruJ4MxF0PBbTlEoeFRgo+UrflQGB+jTkOLEhhvQoUO4U/zTszuFAUMSrGrYxWdaI7BBl8om4Fbte3hqXzRQkiOCD5G/Uqp+utsaqMRR3jLAwHXDlZosIBTxOjIr5Dslbx/T6LfhmlGYXZQB3LN8BE8ATu0uoF6VSz0OIeQBIVjWhWpDba3WR0y3xI04mhV6NTie9FlJpace5rYNJMGhIVBqDjRrtfD98CweCYLlgrpOoeoge/dAEZYiGSHQeeeXR/n80QuWcLxmPsry07rjnQV9D10sYGLGnNY949KvXOJnH5lA6HubbbQokoYdaLcWzAKOtbKnWwYa+fBYYO1EQJU6RWmw9P9XQBDxc0U4pBifp01U3zRZZwja4S4kOvOzoPcyBTdRRpU4hWm39/UYgIgP+APUM7qGgAqf28pb69/vZmJAWk27HOHgnmGx5pOYSTdpsbXbKw/oOQtMpKWrsDlrweiN1pZcGRfqzYjElPSk8qD9m7puiDN0D9JkU0/lN5ez0hD6zpyio9SJEOG7BEaqsPS44wra6d9eytwtDgeOEJovNta+RXQm3xuysXDgkNSbj85D7i1Um+QyJ+1DhB8D7EN6SYiCms4ARq3zrrAzLtVX6WKTJLvSl1RMe0ruzx1ml8W3sVksdoHp5JDSAj85BtCdGm7qyP7gQCnj2SfaRZ1hF/ZWyfziTG9KfFhBfZVhlyAUKsnBdbkvXSuCfGa1hLYHShuv58+4yYNo9B60m+T/1MFnrrNdYyA76pcW+lfDujII9dS52MIgbZRJjmewRQdKRPSJgmG9uS2oC9BYdXmlG3t7Cx9659F7ca78vUVDRhInATw0N5UA1A2XbmbTclDQ2H7ZEY8xk9p/ZBBcDkgXA/DwH1yrzwdw7+t7ynA2bsJVtSJUFv68Asd5IZY1mqjjJptyIYV1cNPybN85QFhhmHh+Bghrn37xcY+D+Rpm6OwoPn+dqJlLr8ugj+1bYeupT6S6tXT3bVdQn9NRsouREDVQvSzvoX+WurkkuB2fuQgyCKaw5fz+mesb8egcrsC1hYpUoHzKiVEdyZ1grHn6uflVUgH9xbluY9p1O8md1HoMMYC1ijfLJ8n3ohau7NFvXBrQzwNO9Aglr6YStlcCTlq1aH4cxu2ZUGBVRGIRXEiQd9Ow2q4dp+P8S45YxciJqe3OSe8IT1O++PUD+nkF0GOsqakf6vDjNzfH62EyHL+FlVyrhENI4S1whwkANHWmg8vDkP2X1p/YlEQxAlpDml4Ls52lS5R3QBpF+92InbFR4tvzQhLZraUQziW/iTy0CJVxdzCRvp+8Lv8CLi/ozPTBCDg381X40VbEUGyTmjP4JRDES+TkiGkGwIu4mtHT3P6ruKfeqoHNaHxA9+gO8Z6BWbKkVBYxjfqnhwjkEarBjFgdktgnnZHCLNn4T8+Uhb09dt8eEnAg23jgXyNUGn+HBEItwcj9LEr9VFgDERn+XqzUpnk0XDtzGy99B99BvjsBbrGvyyTmz58QdL4rnvgNrYrWjeqUbTpoMGBKB3RNw6DFnHWniF7vHObQ7hYjUh5yUGfXlrcSnQi1mWXOU+k3oFI0Fos5m7ldf81XGeuIn9z5Wj2lZaOE7ws3VWyoffmtXie1r4/5noIJwf1dwzyehzh4iQ+2ne2MymE8t1rxNzS0ZP1go33q0Y4MMeXDLaYA8kpCY9iMTd8di9c8aU0LUGES5+2SYLpcIwRs9r1o93wK7Ue225QjzEUfF0cZMyU6PO7n30n5fyUo8tdfa9TSacI30ibjlrt0uUDibq1O9Gbq6L/6myQx9PROLfWfKMG9rFqLjXVTW2t5SsoYfT48WOoN6DyfkDM/1i43OexGe3lwUL7ctD9jAiCJNDQHRc7AhiWgOL0saw52SR7CSo9CbLqX7cyzxDqJ5JOvki5pZTsuBXHKxSPSycTmr/b6axj+4TTnSYN3hd2Mf0fzHl5iRIUU67phqpEAKHjL0lbBJVAy3+yG780MorujKA+Ik9MIYp1eclSDRj6L0aC9P1BdhrpS+KVQcdUuCBQVkdhC7JnXvwWv0nzIk5kyI/AE9c4c+EZwPhKNXLtgpCr3uk8qX6neOzOogCID8XDazy1K468WfXVlJJiQE7izp5RLaURLM0aGzoq/QIzrLKwJRBrnJFJXXd4isX0w9V/0PHIdLCdhkSdM22n1hUINH1vhGb7vLrB9LNsT3xqGw0pNkxJT1FWMjOm5A9gSGscuFJKGYNsh5kr+un1XTnWYySpF/vbW0yIhLvaOtrCyLltVmRtEa3ymhouANEzhRtIHDBlZjLjH7uPX0+ROu+bDXBazK8BMsdIqHvaj5JQVDeZgLWK9F7X5v16zKUcCwcTNBbdf6/1WRrHsuqbxE+uwUNQ5WR/V3i+YmH2VMTHZx2S5VIwTgkm3UX50vqTqq2bXLeqPLP3UtmNwoB5EmrUZGrPeeXytS020NWlB7oLMMpQpryxq/4sml62qTeb27flOUFLX1XW9SmvF+jzqQ+LbPq0vQMX/R0Uu8Py9Es/QMJsXWwf38m9/Xl5kAWDRdhE72byPC/JkCbtQtsAdsfrcrFNuDh1LfkCBngsNUqjvO+GxDiVhWldQa9uZvv6guI5thDFUFC/c8LjqQuw+im3qzXznLDRWpF+whn8LF0EtxHrYQ2ferxtg8gOWTtHrQGhXwHq5k+EXTG5OHriJjHSuyemnUHCLIMlxY8wtCkZAxN+1Z8rXqn8acZ1CResk2SNWt/lRQXuCRfdKC7orWtV/QKtlSOrwEwW1A/Kg9z1uwuyyPPZXDrBlVLw3XUPOBktMtAn1rzUFAwj3tuiSldkh6xtZZCl3xqWS3HvsMXYx4jlSYj4/l5kOovSrX2BUUXn2aulr+k4GkdiL/fj/Vkm+CqksMMtxCiBQlGakFbdT8UvRlZIGni5N88DrvXzUb6mhhGd1RcvKtce6xbFkRqAzqRe93IHy5iWjQKD5cNAh4hfh8PFtDY6OVj4o/prRL+MuYthFFl9ysrSwRxk559UVI5mOcSsFpSJVf9r3fuVxniyLJOI2saPCSBELXRVTaha5xu7KpnyWB+O8Nwr91RJOIXflfC74kzb17hlXuj03iXGn9YsI8QvS5CL3abTzj868uZCg4My3DgMWG81HehyiYRlCI5bOhgKVIe1DApA5NWW2pewldZl1voWAeOfP4gcQBy4w1Nts2czwMyGnEyNdbJwzcTBx1cizWeC4WLFZOXzdATJd9GBuwfuWVsxy0nXP2H9UVuiiW/41NVebFcdF6o1e+SaFVsvYZi5U8WAgtozWAl5ehxRyjuk1KCYE0PN1TuBekweaivsvq1vRj2tk4sdW/RepjKR235GDYTRRrS4xNXn1BuLNMNjFCyxM0b1nqEtMogHsDlwWBFBQ2+9j8kWQLld/2ePEPjlWo1AVmH9J4yYU5zaL/ThdeTeBPmCFbXH3WFUB8KApbA7kKwEkhD9r37TI8egs5nvTaDmbaxAYVjak7C9p1OXDXyuMVm8X9vYFEXNvXDqz4gC8LLvwCJ9ZzFW6rlqLg8t18gI6XMhDpIDl4AV3FOk/9fW/NaU/hddCWJXrAA1A601YuxpMlJhHI0cxNzrTwX3e2QJawHeXDYoV6HOBhH7KkJcM9rwphVVmKlVFwz6cLkMwVSsTmbnQGEHE5z0waqTNKrSB6v2t54/qv+z1Qlh8BhH1McsSkZoarkojinXUzdmbcaQ9zaM4oPWywAtV8Rxi0El94ju4W1DFoXmzjqa43BEbXQjjIhHI3W0s8+B7mQAPs9bbtGJSs3rbYbNQUeTpe5Kt4ODS+5PGUehpjiUfjL2cH0t+duMYfBmZm/2B9fjUu94mjEa/olxdNi9uJCZmvLEYrFrGawafrKEUA8PfeqTsuxHJAta1U4Kj3GeeenAIsTRUmjEvEQkZAHQzgsyKPkFlxe3taZqQ7xZMVMbJhllcFnfLs/p2uI93G77uPE1qbaKymIhMhAKjy3o1F0kbO0hs1yN7HVoBUc5WFjaitYG8tMOuHPDmqPMp5bZB/Mwh3HByFlA7wyXvNClxPO2abfFet0eOm72iDF/rX/p29NzTeAC4HJ6eHY8uBquShu339mj3Q8WDqyfvMCegKo1VsV4Xs6UobMrWFAmaX0OlyvHay+xmUSxjez6HohoPx8BiNrxNLZXqzncICbvQZ2CPu3iOFxxZ5D5FigRaQrmrjsDV+9+17WdxNXBa/WMZTuuUEhvWeBcxlUWLd2jczB5IRUXPuUF4756yGvApse1TSUHZpzbIRQop4fDcoRQcni+x9uuoDYd+19xmkj7glFUG9zPrpYta6sipIPiDZZLZjoAMEzQsog8lRMkX1Qpbd9UBbjczGeYFMGbuN96zm2zKKI1yNPMmglWL3J6jeymIxixLSr7HZajIZzW5u/Y8yyt6YaXjJum1LL3qwKsf7/Y+raRJ+ZawG5LF624yAGM8XreKXV0uE6q6pP4FXc7lAvRiXmhE7FghFRbEF3FEb8twKxYhv45FQLsUTkkAU7HHu5mb2CFUdhvL8qtNTROP4eLzty/YcMsfDUv35s0AA6Km9a1QlQtquD9sMbLJlvZ5rGQ+AmWSmZo12rFl0WykK9JSFeqqEaDz9vZwEgMGyMo77xOuOjfe+oM69fbhJIrYZYyMAIUi34+d3Q6qPM7pxV9R3w/2LUj565q9tpvsMmMEa/CL8h3B+6AYe+EdF1Jssnn74NuZPfC2RSGRvTs7uRWVfhIfj15N1ofuT47+mirnx0Gt89SR4s4gEY0FTqUTPgpQDCiY6MmZpDU+RRSEALoa32OQBIQnCJpJchz7k47CHbZ5rQeKkqBKGE6G6LNyYMmkND21X2Rbo/D7vkhWEHRb1wwnD0Q/idx511857GB6zFPeFWGSUpECan2/YO9psvRYgIEY/PKeeVhzhqQCGpEQhtHpbH6UgiSPOwICRclEIW/rIdfPanjyHqfZtB02s1I+eIMXH36V2z5uVdItO6lg2lvMdkBEl4YR/fhvT+mg4XSrhokIMgWbTeHJx2iKXJdSFWQUUJ9FrtNoUZTq0ADGpz6E1e7Bo3pctqwH449BNezpBmLaWoUBJIGp3Pf+hH5S4YwxgUMFRwmvDjA7CQT5uhRNULU1OM073Ay14zWbmpTUkXPyMVL1LiHMhxZ/jvO4xTGm2qj8Cz8BSoml+TNx+NagpSed8GIc/xn7tH9+WwlTAwrpun3rQBO5NsYyMGfTnjvPlZl8uiOShckYiJP5lp08zlnc2Vp4Uy+N4BL8tTs/3p/0S4gVHuJl+AbqGpVVRlbB5z+zhN3P64NSWJV9zpdZOAxHNtyriP1yTpnPZfTEw5ReblOnJD8l+uWHFIwQi2pO44KQwR3I72VlRbiiCqMx1r3sYe4DAgxughg8+/GKsNfW/dEhsKmw/CYV7RKVCBjpMP5iaS6Q/YOPSvC50pBy4nOEPvH31qHoajrhEbgmOhIT/9dkSSZNHf1/kavsAOwzSrnjnorBl/Ad5S658Yl7hJQUi1JuaPCuvah7CWy/7tJDKUxGoR8i0tXZj0gpiJ4jrOeg3vYw7t5x1AmSukUAo+uaJFxj5Y/vnAKdfol7sj95GI3U1m7ZG1b69RDFYD8vqd8g/jrsS1av2fm4W1cLHB1HxaqBo2y7A56+fhzoI2/k+0ISge+E/ub5tZGo9csVOPx8CSDD8LJDvuM7Ekoxjw9g8gJ+NxnkBxUa1Mle0XPjWBclkfbhEWipzpvQC89AmxkweW4iKSwAhnW2Z6w1WJis3aLryHZiCzzlHgmnnPW1azDYigObjy6szgBtpIKAmXIhiAh3zw/YrdVxTfagL0xoP7b59R/3VLGXXAw9vTwKrCES/olNWDymekMAcvZZLXobiMVMfnjMLVUUsgE9bm8AWlg8aEHIUveyAcmw9Ydz0Rusdt2pyP5G04bUfA2P0xJ04SjtHLNnajd0OzcnCDzx/yTwcjVT9AJ6FsdlkQINjG9pdwCydAq0ULdSUvs4wEqZfYK7VBT4uQ6CHAQJvvwEkFF7fAJ19prMXLt10QJ0QPXh8YSG/laXjf3J5CU2qmCWCLPFf8K4a9aPJo3trOqtaXM8QHPN24/33kTP96eNZ8YVbILDqnCrhmaRTchADblpK7OKKWIOgoFlvuwdEnkOH6Nud4UVVV0kgkHAihIqU9yZS8y+aCETj3n5v7Q1K5Pu4xs32PbPr3tIYreK7Pli3+1UU0nJAzDiOoCOEFp/ywfBzmDyg82U07qN1FLZpH3n8Gs7DZsJEerNSAurN1Y6VwyzfG8MYUAlyJEUZvjY29u4ag4SbzbiwfXwv0PuXOQvcDLvddk6LHWT2W0JD0lXwpwDk+UzJvm5wnnqtwPu+0erxbxyCFbtA+ZGH6Tn+Ug0vpuhTbl6yGPX76N7dm56dj40tclI6oCrQS63keIbmDfWns83G5khJIWlconFov6RcVXXbjqvr3HmcnoOYakcEp5CbF5qypQNccpD/zazyPZkzit0kGPGOHASfq6F6GGx1wl5or3buz0e9zWe+Xhv71xa6lPMhnlZSPI7QmZ3amLOScmNgQyfgyRcG2l0i8jiROHQ+6sC+Q6xjLLETfxNV3WrqY2Th/3MhTCiSaM+8VrNogU+PGb35gCwcSwnIEq6VhAEjpl7X6DKKtPMxqmpWG/oTGjrTn5w+Ef0jY7Jfauhfo0N1nUoBN69KH5zb/ZoYUfcAmAjdvMVhP6f8SEq0eANBYMtHbuvA2E03XSpv4XEZsk6CK5/5ys2yFUC98enNbMSq9U4pqS8Gv8vFV9Es0BqnTm+ZnVHgqY8/ROBwCx7seBJpCJMC3fGZsV3SON9J9eTnyQT52Fo8YTBcN3oOyXuFUxPnFwKdHAosl05yxozpqq49XG2DAO3Bq+NInlSJvufrHg5FrFPqWwMxrrrwVLk4PVwSgCzB3FkLpgW8Dt6Z6TDKMIxty3PIUPvSQnkHayrA4BiJ2bS5SvrzGDTXwGs5A8x9ppSeq4xLHmx+p89FBRiptteBMpw/U4krjX3u8sRcjm/9X8nF5XXwS0oDT0ckBLLWCEuMOHvTnHAKgRlldH23e8tISN5Ymq47FOG9tr7bp/yTPCzblVcm2InpbGNqFVEgBqDecJLBjefclkXRC4U05RqhvONE0wGoBzTYZvpy/XOvWtogE5YoRwGImQCYIBj9VYeT3jE2RPLpGDGGvsPw5G2SDlf/YmkJ6qVi2Ev2+8mdjZq75563TQpZr7C8YOcIwfNVWcUdam6pF47ezLu+AtYXYuz1IvipiMA54NNtIcgoJSWzULw6cWqS5PcJPGpFF0Bx+m7teJhxEUDnLyJxK83m1lK8HIlMu2s/9UeT7cMeDB+C8kC9x2ct/iUp1POjRqqFVj46HXOry4wacq3fdo8T3R4q+UkfN7rL3P5WDNWJlWCxw6mjaH/D9TyTd8xCxBF8d0bOvTNuHnxuG8pF4Co7DR0hma8J2ZV4/9GxJOc1Zh9ipQ0/+pQFquPG4Ppj2RnJDlTsQ1E5HX9y5pAxpPL1fO7KzfGNx30O3VwbcyQjsW4V7/ABMJEWkjkU8r1/Vey2nVOOZcBplX3UDaVpZhN9eYBWUucTSZW14YjnPs+spJOvVhqy93ffbqGHA1JGfJX65vfkJ/cctVlhaZlWFwq8G1xr75+O058a2X4bCvUN5L9qIpl9Xx/y7Q+ISkZQDANFKLL6fTz1ZdQ3Z1kVW/U9Z7HQuVUar8UIwvthwCMurTTpx+/Nz4tVjZNuFBkUnnlHMsL/Fyg3I0pDNJWpS1o28xEQfBR+anJISIM4fvZtES2a6A0jjPqN9CGgTH8GNZ1O8rqzSZCphOg2/m7MA3ct0dIFNHrpus3gx1fcxNP36u+cXb/jNAsQu/pVE8eBXG74d93SbRvezFIBjTMDaW8jcq/NOOX5e8DqEi7Vkg9NpQSlRO/d1FP0KVCTBa1gxx5aIIgWGoKNQxbuxHFBrAUTkdolq5RujEMqX13gUOu8FTUkOq2OUJIypuJ4JnYTJVQXe0Zvvm3yqBifv9XPwIO8MovOCtK/zy9rWd8Nz+D6a+O9cJmNR5rGMKhldOUta6yA2ROIJ9AFMc4S7oHy8B6I4Tl9Uy+6xNjHbXiNdUC9wD53n3AoWIKbPSs7C1zIgahp4SHfb2z9EuQWLPnRzyQZ74CDfqnvSDBw2L2xTEnr3iqfBoqw1YVg6dPhl8KArzQxPV8lIOPA/KFD1fItgQu+k6JBsO3FlersU5PvvUue/9HnIapjlmZ6Hw0AVZW2fxmofKEE9Z124DZ7P2alCCd87Gc76Tx34rUqXfQPeOocutsfmHzzv510ku4DKqg5KOo5HOlswbPUX9TIBpOEWc3hY6Co2EHXT/9sw5NC7zr3XLyp3VfIwjbe7NurI//OITpCyEdrD83uE99vV4WPXEVIPZcgKf1zvi08C4n2UbmOMB/ahXGq6811q7tQu4uQN1nL+DLXYBywMfyrOWTXcmwOBVeD3nm5YnGa51zJfYcxquoNxcnwliBHc3OdOfsSrUIl0poGJjvTqnnPDRbZ1JbTStnbtHPjZ4A0FuG+s6CjjPvn7y8zOwWpBYcBlNjeoT+klw8xVKxxcB7ieGFfu8p4eZU24LTdZ/n+9YG3OlA2PedGQK3QUCOXytsbYHRonKeNNeVHalZutisYY1yAKRbfDvJ1tw+9cBr3RSoW9IQTf2n6Qko3YjRy/x1RaCTVP9rnl231y8GysNQHLfrzFdblTkS8VwmhaVw4Yb2X+WhWH7eOSU8Ckzhhg5TZoUSHb0xWjxnt5aEcNfcSGPPdX0UkkHLaGwNZf2KZb97rf1BL0wxukD0U2jOkQshGNI2HU8ZZt7t72KIwRvngLn92pPE+DXurnoXZ+xJ2W4hXwTwJMh74aDrLmb3Xkx2s7Zc4hcElf9lZ0dNCuJhDsTRZr7WZDHIgLZUK1oXHpe4/ak71MrtQZqW/jQisRwzDl/kcOjKAQ8hzYdsZcJJzOIdfhd/JSSZb7sQyrkZH3QfePmjnbHwuP9ngqMNN7uBFnezPXIDHqT15n/+rrvux2sReyrN4vAIzJdKdHPpiBZLXGy9MWnpdCztqIjbVFtS7OhxKc/gJmwvr4jbIa8O8Or7vAR5ig42c0LDEw3Qurn+B5050A8W5o2WR8IWPYGATj1b0OpVuLb44gAsBLbO2TpJLkYT3nqppA/74e6k8kgZUsE1fpzyS3g0oNhgKLg1Mdt+Qq5opcqAyHuJCQkAk7laKleTvoJDtAjBHouJiAVjTFbVJUoPPlrgDFAFTbFWhYXgDPqMZuf1G9xn5WSJvPBeF5o9en6YAvFi7iG0NF1+wd5Ik6IhDLXT1fC2Dizuj5EMaZE1smFb2cuBRN/LwaS+Zybi3hO5IxCNTWguLWCHlQyFxJ6UPg/+5E98jeDnBuhQ3imz+oYr9VaALGS2r3KdiSpoQC/MQq7ASyLl/W5qJTDnF9296gEu6j/YEhFge2AK4eI+2R1ugPFRk+Tsdtu099XKVRMr4byekw7ybJYpZCrP5XsZNZ+p4zvRJBoSqv5sDnvujir79fy74xNIZnu2lvfWH7idyCzh1x7iwImQG3o6go7VmKYAvQz2L7yUneKtDwSmeH6MQ+qcE4IIjPuvWGrHSQUOgANt6K7fGST3P/dyXPZLRWaKXcibSA4OZ22NEJXuE3iC1PKQg1pJLmm90G6EXdkkIkwIChGi+ybhXydaCj8lAPqGovUjnR5OyZBgRgEUAYhhhP0AFuwZ4gVXDnVysiXW2cRCfWm5XG3Q88C5SNkllkcFRCYc3z8/a0PH/x+79WlX9UrtF1QBKVgpG/Z/SZzUMe3NTVnHGrV1L3osj5oXztpgvJjzOIDYfGRDFlPZ5GkWi0Cm83us3c4bWL1gLSYmJGMsH8TE1QcERYZs7W12fGt1oB5Y0A0/n5ztcP6X4d//kbvjmfCCDREtIdPKKPpWXccJfrNV9WgVRf2MJcDuvzzomgqY97THCyN680PrUckAh9urY3nrORztTbZvRIWIwgrKbyldFCUtBu74ijnWF/3qPfhrB1Nz1Dun2EyjsukY4X2EFrgZ4UWHMpp3eSQ5qhgluUFKZJJrAiUrzFRtyc53kYF9+01ZzgsyW58HZxpTfXtbAPWgxjhm1EBLvC1pB/h5OFe0zruH/wbBUYq5YJSw0ciUs1JShmQ3XtUKXiIB243uZK9Ve5WljBqsnO6mudCRk23kp6iF0RpagXojhuMxZ7V6BmybZjgWUkpDPGbB516cXawG8smMKFtkwujH+3wYk7uw1PszJfPpseQ0JSmJaaX5jnk9kn50S6o1Of0jlXUpDdeFvH4aMe85vEe4/7L5EpHEPZ7lm9KvD8Z+/cpjSXYT0E6gHNKCM7y/ckgsL9R/tKqpfsgJnMNnZwbiJN9HjxNXWYkdlthTyqpv41ZvP3BviaNKqUXItNxemcLg5PkrbqTMfbud91XPpj9jamXH+w+nQgWfC7lgn9VHfBWBpjDY6pkTNCW3K0ySUwuTXcJKAOuCrtC13B41UjKB+DhPDOKYNRIkvgP7tZe0i7z6WQfKnG7R0hxdVwt/rd3N1b5oeF6F6grR0ZSd4ERy+gvcC8YMHSnhnDjlVw1Zon8b953gjELbGE1VIIerQPlKCnd/ftLZKRYHLIatN+KNTRG/NqZOsP5ZVDpy4X0MTDzII9O9KfQIMJ7MG8d33ukKMj57ba9mX14P8skPEuQqDVEe5AX9G9nTT/QpuyquB9Llksi2OYUY/Fkuz17AnOxIn8bvHSTpf6v+cfMb1T7oYxtMnFkLbCDEcbm1buuA7nOMmg0sJjZAWrlPPpF87hVhJYeIUJY3WLvlaldke2kSCi61gLt6tQVFRMU3tsDMnm9N3ESUvVutnhoeb0eMIF5qlLW1p0n5alzpTzkBP1FA5zozH2s6D701ntgDHSQXxQHTvLMTKdgpPZsgxRtKZocizk/hfVSycTNFKKJZ6+L7Lw3m3cQd8+VzkF8Y9Q83TzLQBInRUYiDp+VQWLDfCemaF43MreojgRbWO3jpRgaz7MtJ3I7bN8va46QPFXFnIW1UkDlV1SV71v8DQ6QuwehNyUote2j4XNUFPyfB9NKfSbes6bWOj22bhhqzqVgjYdPUjUkQSHEgr5j6VDS5EYHhWF+HrRgWEzdGPVZLoeDfm7PmKmrHYYy4+Sa3g+grbQZ2F6WgeeJ17CRSaxTF1YiVbef6bHXb+ygoPdo+JedfXGWwSZrQEyyRndOjZKRkGIB+1ViqnCZbFWblBq9gl7GZueBlBdkhfW4Hl+oO2Q/j0qm4Iy7ibiKX9H3b5sezZf5c91Q8klVC+4+dCK6wcY+rbsakHPTnR1nevQhCnB9bxJdZvZg+wcZUNNcmgUVySqo3ITWehLC2dIfdrgfhPA9C3LkyuVN4VWnKsR5SXrMYXVtL8IAoByvjjmJL4KYLEqx5tUZGN5UIrGm7OriTsM3uCOdYO+b8BKQkiJZrf94qViklbhkPooBavf5Iqq9k72BsWSjJpcze4WA69NWtwhdj44NhWgwtx+Rtu6SsQDSi5cHn02t1T6ltJSXuLxKHK634MWxiggIxQR6t8dhDpTWjOGOF9xgkRs0q7quz5qOzmiJ2wlBt/c5hSF3/B56pwGq4445i4ccXSOYtPoxh/H8pOBE6bPVpEfh0hgnIPQZgoFEeI2Zt0IRyelDvgJ/f0CmsqOKPhB4Xqu3iAatzk2T/5NpXHk/N+luT+87MQlaHjdYyU2OOsKideJPOyuvLLOp0wW88qh0xyq/gxVkhwNzE217Ez2zX1/BW/R04vpoWpj2mhMHdL+TK2gNf24hAy12Bk1DQWXoO824XzK9uLI/5KOjNfu+NudgNsitWRzXnY7eyT+frIcw+inzR0fKIAOUVXyIzbJ9rIX4gPgzxK90qe3bjojqAH7SgRtxCotyK3dqXbfCnuYxhfcmc4VuT9apH8f7AAAYER/DUTMflR9D9DklEal8JSfHe3KfuqAkOTLdtOoyURb7ujKpTs3eEDZN8mqjRdsgQnskCILVczsnSwexlwvl4G7ojzHu/Bt592ifJH/fJDyCKteSo7W3O3qXqj/qP3O6pVdY4bZfG48SSgsHGg/QAh20TjOrMzt31JfVx/DoRJsrw2Le2w36Eczu95RvGO7wstbCh2pBKazuO0r86BBaVvhX0yeKI28rw5zpztjldKM2WzKLxPvUsHE5ydIQ3wANzYQhZjRrMA1K5YfwzKYdBMCsO0JZNjY2MJq/Lc0qkWh3KUtgFjGRPnGyOvwtDNsLfWC+61BRGeatuuXb9Y+roERbC4w14QCvz4UQGNu0pBmRj/m8AJ9HXDP5PK1puCVnlYOZOgWtCTb4+8QzU5hz8FO72D9kQee17efaF/F2Ol3VdB/jGY4QBKKYPLzKSt1PCL2Vicc1JRPqCoIxGYnLoB/+/jbVq83XNPqb/1gmDggijn6rUxjkLFHql5LLyYQfLB0faLlf4YxfVxT+/ewQ1HMW91ktZ3Ey9BL4p9KkjQNOkaz+Qx8IKavRyY6mrM1MVcAP0ynEIzwl0kbJtBT9jSpuW3o1ptX4w9ETb6Pjf3JypLrRhFFVrfb4DnFUpRZyJCr7Abmz0r1swnjo09R7fOtatUbRngf5S0esg+U13EMEnWwFsi5SOG87pxHH/fAmjNh8mOTb0AVIBSTt3VTThOsVdNqKIdxHsPmVEqKoycYJrLFc4BDA49p2JNADJFjlUjagoCWs+WN/3hi+d0UmBgRa/GojzYa/jL/e/IkpYxC42EOVWPzZUiKKht5DUbJB8S2Pn/Il1+EqwSWfx023lqJJuwQddGdgvXPAetVRsk6bxuKa+Rqha95j+hmqQNGxRosHcpFbpfUQPUhaqdkVZMCf3BGf1nSuD8LH6jl1UR8SR4JL3Lx/Pq8Y5rRVAhb3cp/xWoHBnk3SVsOd4N+ZSlzFOOT+1ajYx6iZHKJheXAkyLxCqdGFIng/JuinK72jt3EGQiZpELbZxoFr5czTvePHxsbcG3lM56h7IO2S4WFweeY8nt7FARMPnGAlGqCqWBu+nuHYiIGbP8XUWROd/DYYhUqQVrs8oWub0tKvKk8rhj+nkQN3JgwEnulBOByopGPNqOdSLmzJg2iiivyARawVRwvI7Prf+lAesYIqXP0wAid6nOVj/7rKZc7UH50ftuTRgLsDVg4RgsgSgNwCTqr2FzsfnBxNN1gNoJoja4Bcekbnk1qlUWw+TVNa9HIYqfYnwwgLkgW2QKW5oAWK0z1r93o9Qn3whb9H/upMXyY5qeCGByT0Wi4byAlTnGErND6FwlY7N7deR7N2zAK74cc8NaZ0BEKtuaBpRZWmTzQBpJ+46ReCh/vtXmsm1G5G6YbNqAnzVbm2sWnK5qaXFzs/IOhYJk/XD1sQNpiCTWwcdTMqVznrQw5KYOAGLh6qhaazrV9wq5fq34SA3eWKJnPmxvaW+DKlkgNC45tgJWgamGg1XwJH7QZ4YD5vBmHoyaP/0yrdklBjLbYvjlyrpUDwIb4CKON/G/s5yP8FraCgXxBDUWaXWya41cYGwLUsKMqypEhXkO4zlB93zUo64kpGoFH8SGneqZmqm8JcJAYtDgXnlsVNn+u4VLhsEYBeu3nAeGf29YRD2pEgdIw3qJ8jit36OWzkWtl9lKYrdtH687rAChc3X9AjSE7FfdQN5gko+R5GKd0tNqcGz3jIPM6QuQSDZxxTnOwLkNJ4jvi5Yci5ZidkvikfBbXLfGScF47xk78BCNgdSbSzl+JpZfue4WCdZMwBYpySV8NyFOJmBoqhKWjqMQ81WxhSuHk4o7/iqN6OdJMdq64i8hahlU9L8yRnB/bX0VzZSw4Q5JknRCE3W+jW7Zsm3pPRblE6Be6zstHrDj5uyRJu8t5iChkdGjOf3nQ++UntrlrlBtj9XJhmhMtwCPlbCJAnWG7Bpg1kziQ0SWhj1zeikTvVizhKMZhmAFDwNzYVvpKmwFwP3MCam3GDjN3Y+5F3sOXPfPpoakW7aOwMRyyIvo7M4jkBX6okm1ZXGH+S3Oq6hYCRSnSUIQqHGFewWd9XW+AlgXVjUSBALqZ1bI9wt+tvq5bIfI49Ln3chxRQPrYz8nq1uQ4MBL1s0S/scxIiNXPgz2qkC2zITXqde2wO47bYuTINxqc/xzoxEHgaRP7yS9LnaaLH6VVHZ5wCIbFGb4Z52vTNySWF0eR/TRmD9F3NxhbZMsjACh3DQYgF6K2DOtRhI15oRaaluEAmkyxb9n2Q2X8qvAhwUxpEu3R1D8Z52RoEnycn7T4z+tlqEsh/qQipu95B+xf59b6amNzUuCxWmZgLgNvl0HxZrYYOG0ZdWUtjDJvVF6b+iZXIebP4wRG9rVoCdYsGZuVQ0vZMVJU7leHipMmxIj6yJxU1+yZrCbdmbfEQm/YSRovEGH3twinUeHaYncvpTukZCddJ+/HTA2aOW2Mtjs2wKo6CkqeQBQJ1/lWLfjNFBeZc4XuHVrgQAdX7zqg+/EtoLvqLyEtuz0VLnQH/kkEvDHNIJXPIaAP9Mwh6pW04AB86qh3v526hmDoSPl+kmeGjKomMQmMrOqAJ3C4CBFSC3KYKA4UHfY2YA/6prb6klGvE6/dfRH9mVzYPTkK1LNlPLWxAqDDL+kKz7TiXd+4jcsrJ7TnNFwD+iw893i1vwkWssbBQlssNT8pNy6HaxmnQDIwSD8t+3G7ZcRk50z+rXyXLAfAGsnOROMTql01hUoUBMfH7vEKp4OC6GpYOYwLA7yhSu7cyO3tuyo6qljxM4Goij8BH69/SjL5UNxaFCLQJkiAUrx2c5xtfFuBloNpbZkg1kXaJ3vMKBqCm7N3qQpbabsQD/mP2aAdZpP+Uzf7mBMelFosT8XT8giJVZOIqtC8t6MM1ruzm4crKZtoT1dEqR4V0wglWQ8HDSdnzU0l/EZImEiU656PGRAv445ynSFWmxT7zsdhqDKahh5q8zmdSbK0R9PeYMcZW/DswB0qv08/Whs9JPnJ+V/og0ALbtklAm+soYAsOufGj+7d6mEmDiRXMPrJL+23Sby0AxGJdgrpKr1DyVIxwgk7MH31Sr8aC2gn95M/G4MKbtIBhXiBAcYvfLO/YJuOATE15JDpG2ka8MnpxaFp/tPuXhTQy+BdoJURF5kaFgRk04dDsTrjsAD5JWQi0gIVyM1ynVPbeknvZuQsfatUl19xBN5cd5a9WVhNu1M953plpySN66FwOg71mCkvduHvEdhFlEd8LR+Ta1oKuNtBGyiajdBHICfIYIyWjZ6YIy9mltA8R7AiTHOmkVQOGlJw58tbdTzS4VMpLPU96zpb8A3LDKVHFX8VUwSqwSlx4YnYEIq7N6BynLuH1yDHfDsA2+o36INt8FXqFACu3iDkkHr4dLopp01KICYPdwgBCuvlf278krvVNQmrNPPTb2YWVh+6Mo8rXOuzBT/izzEGu8XPTCCaIIJ74xgbcMtfYDlqyJg14XZ8qLtrvjDXXnU6GCe4x72iarYoU0daxe3Ltt6wZhHRJ0CscM4crnFmdAkrRNEkslOA5CEBr4nyOfQ0Tj68G3xR+mQB3Pbse0zI9NvJxTjx9BlrJZyCYUlSYCOAofIGcdGp5otbuUZFzH1PYncGd0FIwNNWUvzHPfFGpR1hOi68uQ1U7m91x9M/5NENrOtwA7tm7BgKdUc9r9eysnmJObhpoeWnDwkvoumqshmby0Ak21M6g0rzjn8EfU15XB0j+LZ3f4UUjl1mEgSG9nUHl4g0XvsdjWK1WYsKdZD6HsboPH9kgROgDmzwdPxR9tAvFunQhE7Y8JJ7W+OcMzODW7+7TDhk/b5ltJsyNFGGHBTcbtjLEr0Nt3cnXq+l1eoJcfKQim6Y2PPK3q8LvgZv+n/LuuqCG+HsE0Dd4PAcDwpFvRqZTsttgAyelb7IPyY6nzghsRFQJnm59/E3yrvOHsd7gPrDwAsDq36bJW3aQ2l17WgFR/ZbMRFybKAVsdYzUPvWe3hwRHB34vuPpNRdG3bFUeKZxd5o2WtdDySROnbdNovpY4sFhwpVRxveHZPAaenQCN+xwQvk7qq25VngjNVuvpy2ByPSim0taH0XL2vrzR0y4in83r+NwFC3jcjU4j0Tg4Zu5q7zu39YdgiDma5XfJogPxbkqHrUV+z89O+dCDCYeBzE4QgJjr5SRnUPjLgS7qp2C9A5gF5X6vq9KrAmhhPHChG7OcicN/18WFRSG93BR777M20gKxC5tOosLcnm0iOi6MNxFB0SBnUoS3D/ps6wKxBBscRRBzwWw2DtdYGPc1AcuK22GIrkj8scNEYgA5ppq+teMpU7BLz2tcugeKp6+pF5LBgpkbFHaRQHtA3fSdB/OKE48MzkD1e9aYiZN0LQKzhIkjNajScaTUS8Q6UEIq41LDaqCM6tjqoDWOgGjOVX2NavhpFev8LT7l5JyLaA0Uw4wOnCqcKfMUtwbOqDsfPYUWrn5XXmUp6+uYS6+o8joI54RzNuorLimpNVJ2PqxuG3PyNmzlOJ0nORuAr9f8e0VRnD/qXVqB6utIcBu7n2PSsH8cw7J68jnFRbn9nIcXAlQu3Ej3bXRFdhw477hdX5cPVUSbx0WUYbnVE9VmTrqtQ9NNdutaHppjnFt4HdwrYOTWMOdjXUae4FRE5OfUmjrj5txM+BoUhTJoimBgKsei8PPxiHHglMUBHJQZI+9LK5MbnIlo+J5/bT6OpHBCYSDdbcE6ZBPHPffUwlMqqPAa7hmf7bCmYqg0dCy5g85GMDCza5KGs212pjxACjGXSq6O7b3w5ziM03gjiAOD+Z5CM/DeJktW9eSz1mzgqFQoO3hhLAuOiEEZVPC3u0trwHkfxDCG/V2wO93APebTORGEp+IZ5TGLZlDtFVHyyg/zMUCC2w3PWKbsUH4ifSgHV4e2VxD74kDJXlE3nInLWwFSTWHMZkmCoelzYCvxVZyq8zWbJq81O4M7ebywmeu0Kc9cmNPzlbtz93V8e5oc+oYi6Eil61KIW3FoUzaDjgJ7JGOOE8hJt9CynxW3tDyEKEcA22MMcu6313yvMlzswUsHBRc05wzzCi84fDK8BfLn4CQiY1hY8iXF+IFNzVVuYd2OwaAVzhNY12Z/j39Y1J5NKL8U6tBGiUteVO3/EupCz9pV7fGxDyja3MW2zUaPHkSZe4ppNkaRDMWrTES1tcUgTm/KDW068amw/V2+NOcHzejzQJvtdP8ESr17e7CrXHQ1lUxhBYQaht84y1dTVNSSC6pXp+LqFPxpa9G9ee4bDE7rAdAgqzePcKz4ownoXIWhi7Ak97cVgEQEMimS7KjdJ6hyOtLRSOgXwNgaTkQF31jQ/i7rLc4H5NuwYf8Cb1PlwnDCRzcZLvdDNGYsQ7z/7en4x7svtt+Yx6QIw28waSxcoAPjwLFVlGh4ingqbxrCfgO2nIdh+dJ1g15kT8Prmkr2b0ylSwAVrv7MSsqDYSWGxQIy1abfX43ZFpC8u+lCj1/bevAfcoOv56aBrYLVv3o7AxqKjNetuvE+uyTKVgTm22FKZZbaK+Lb9DymBgk61XG3c6ft+PhbADktNFG4k4B3JaJzr/iLPnhz7o1MBHosfBiYnhIcbIQbwPoQycwojJ/l4wdq+uTuzCncuYwK4V0TjBxQwb4juuKI4PnRsS9ADSZbNpsEF4fMZBaBbYqKJDngSPi9lHhgSxq/jfzdASUe8x+ZSHgCjJM8I+V1q4mdFQico11jnwvV3k8r9eUSgCf86NZrDlIw6Tllfe+dwOtCo/g4lyoVrvf3jfjB7ty0oLXtjufk46CIzB12fFiTmaW/chYfnh+lRB2sEYHfaEdjYHHUPnnaiKyHcKMhQ9tIe9hlbW6zYTySasljrj2QC017hmuEOpC7DPq1l0Z8EGTKzHyir1rT6shkCXnz6nE2vxKIGmeFg7lC7KwdLhLB1nbVjCi0FzZf7Px97VhYoJrKN+i+m2oSSyIt+y1INUzG2efkC7GVRvN++SDoYha+MYPB10z14pun0XiBhD1Rb+qdg12PnoLRFYKPHBUv5SvZAg9LUt3Q8S8RIFm/sgLdkcwY/RvxBYV+IutzeIf33wd9ts9DlAmplMtoEsO/OTG7YJI9Y6t4TViTFQ5RL/OJnYefUY9D4QgrkFKH73knj0E2ZsIdQQbNFnP7t9pCfSyqmExtIqsZub218V/djAMvnKT/rrBKDWLSu7kV4DAYSh2eYnmJgKoq3DyvHbrM25wAVr8QGDWOBBNS224oOR/GFD4pdesV81EjN1pI0fQ2gu+W1yWecpXDoch7oL79DZtdYwOxwj+xQg5cipBqO5mUK7fDtXV+uMFxV1EaiJyknfXbocxq7FJPS6wGFevYennLse9HpKzGPNXGXLfpTEBIU2ancePeg2noJjhQ88bYEhmyuLC0JFFP/4OyOXerOZE1m3mPmz3urPDH3CrG7ElCE7sYy2ly9SbxCNWCgGH+QK9xy4iMv/IjSfDMzYzL40nSb3h5Pslvo4EwrDSb/o0D6aeGETvNcPZBrpJNiWp05iKLcgtdO2bRJYQYkdOEh1Hi0bLKQMxwJOV1t7/OchRKk31pPCCW0invguwAJwgWSVldTewzyQBclkowMPWcmUfHwV4CBMqI29qmjZ+QnlEg5BI0UFrS9V6Qvv31wKicuhp+vd17o7AqIpMY4UFBiArgc1IPEE2walAKEoO/e2gx44WiY6eLXkljGNWv7DFY43cAGxl4oSBLyovy7slHbCq7tzS+mpbOJe/sZk1COvROdal8ryaUEEGlII2fJEuxVIY0y5sJz5XGtmXmhcRaHKHcfco+SHjKHRqkGoZVicfKl3ONZzPVkBUKt2sQcAstaJ5Afm2RHomgRXGwWkIFizS6P7yT69uycjeaFztrqHSBqR31EHl8PvyWFai7y3/pGZPoL2FdxQ7LCr0YUaVYNHGLbq8TT05Rn2ktTtyWgFRWj0xiYg8V16LzKsu+0+JzHV7qN4KM0syYVclW4OL+SfX1m6MtL6p9SsngIA4jXE9l133MCYdlJ12ZAyYIKxPiYvvr9BHSRzk6rfE2L7/hOXtau7vh/3gZpoJXk01cH1sVe2qXZIgb4Q3OZs5zzRezZA3OU/HM82supA7nhd+yrVwk2Nx0sJg/Cqfp1phphYk2afQ+65nuDVHMMATXghWvucMK9mtajrd8+e6M//YNXJXGe7sLtob2fi/B1NSYIViZ/e7jgT8Bahqp4BiqVT/Ts5N29cmLTq6n0YIipayrrioGkO0b+KN6PtjSzOxuZTdDnaNjwSvrmxOQjqvsJ4pYiQM/2HOAaOHNxuoRzXhP/0OnX1jKS90RKRN3DD0Wf8TpUcoBgOPpwXld60IDXPi8oIczcJLK7hCcCsNRWmVQDj3A7n1ebUYUoKadyP3/7fWxCDl3LbxQHdok+wExJXIt9J69q4Oloiof3j/octWbmPCQdKZfyT0ZSr/GVtFbcilPtNgtVyqj65l3Cdk5ybIl1Xqy37CQFJJSJ37zVkLaYT4FGWkA0cGJx1LZ9ORjwQVxpOVpvxMB8NOylY6fKCvwAETjNb46UYDlvxIb2w0vZ4ug9Vgxq8Y+QqD6Ycttqc7U19j1VdU7OTDbaMovwkUR1Oazw03V7mQGaRZj9pPpJFqydFBQK3XWYERlANT48XeDs18dTU2CbsUe0JJ9smkV3MCzOG21vz48UXbEXeq8HSQXb6MGAB5W9XHAUmPiC48dmcuPDNmpSU/0UgFpnJArGYtVsRT36gM/kwhZf6PkvRpw2CX51x7oHN1ezMhVzEmMFKJIJeJ3FTq8ZuQQiPMPfJPghF0THGgDdj1qaxzobNdPl10TdlJFuXSiPXvyC8I9hI7pZW4Mf+BwqYsBn73WC2EQ9M/iXF6S89RdpZA4+brJiaI6mwsm4FO6ht5ZrNntV+1mYCpf2gsKJgh/JS/nVCb2vG3WMB/IjsSmU88jJoUCorYqQ2YZpV2IypLbTqE3mxAM6wSHu337zcWjiMFZNe8JlWkSOn/e0DpelFgNahHky/ldGhLjjoBEKQB0R0F5RIP173/R7Pkmnlb8B7QPW1V4u5A/RrYP8PzANbGI0BQY4fmIk7KYM+IH6Ug8F0O8hJvUTATKJvBfcE/pVr8rXqUfKSOwOXIg6Lb2aBSEnGz1lrZJ1NPz/ykhC2ZMyG5/Ml77TNez+KcVOTEbkpeedMJ/fLjEkDdIku6QuX00SFRDQYjE5YR7JpNcuvpk8jLsWeokTp663H4sTKwABcdEq4q7K9HWYA/oZzaBYss6ZHGc+Tdl+XtGu5vY3NxmNmnmCGnuVU+2MYxjH6fedrXCn/cRzUaQirUckBqEHVDpGABgaB/s1uN316oyRvKHXq38Mux82iKu+eqnbLxcYz3WXkCX7+VP92erUhb4IJhmkeLPgcxiQbOw6Bx6RK53ODYtL+kMWRAtpcXba3Rza8psuh6qNuVzdTaRpx47GJokNhd35sABjyKkLFxR6ScXlX7CeZmMYDljUEirBcRJbOTs+iSCXZH6yiRQDS2ATlpmiQh2BUI+90W7sy62PTiyNCs9MvXVEt2boplcIqNGEWNk9NGoVYa13EIr4/8bEppTMZUg+fZ6Rj/vSckpF5tGk5Ijx0cxDduNXGNamOhLX1G8B/KK0IHmhclLtVLhNAeb6LL35w+zTP6oW6VMxP7D5Ww3j6IGeqy2UYbuxp7ih1eh7pEaZgDKmgrYbkDaKVtbzz+PT1jkrrto1EQdpoE6wLL0dgNtAVd4Qf2oa68WA/OnO1IlhQaFzKj/WaSpdDT05yTsxDbglPzj2c542z/W8VxVJHGaRin5Lj+3bgZZYAzOMG0NuzAtaX3d4uJqSzxP70A5wM+F4fHYrq7jZUazTYNMXJnmTQxCiwvq4aUVbSi5Fo4MyMsD7yH2sqaUechnutYtI9nV9JkkSCAWQi/7SdFIZnXHFpvvXt1p0abVYDMgJ6QzkFSBu2pTy8ytHkO6Nkh60KZHPrOx4ZLcctI5zO2Zsnp5A2udNNyr2/jnvYTBovPmIUjcJmaiG11EbpLq26k3WSLMukAbjjQp+dylGaBsZ5rHQKUCRclV7LHe9xiO0ZYwXl/7MzL4tV/xyWxR6c2h56IAz12JPqJmykr7QHQypjHz0e8DY4upPfi5URyH9waqPjSJ9/sl+3WAyeTtvYmjuBrd52Hy6jUfliCnBx0njCzo5OTqHwjHGWpoqNk2y7Lz/vr5Ss7SgKLfhnj4Rzp0EbpvwfCfwTKMseFFWKzzHPjK/H/Qifj6zMfeYtZM9WIWvDZkHxuhKiisOm4eTwufDWQGrW7KOn4a/0pG5sn8BWk03sONkaRbYJJ6n2Z/2IUn/soZ9maiJa2oN3x0mz3Fe3kDUQXO9VwamoOExRJ8nFmU1ecg8pPsMQMcr3hOMpYHxcYlg/8UwKGRC9dmlSpT0WF0BcGlGj4Dg1fsn5VSi9zIiQyM6WZSUe93jMFZB8GaGg7zA3pIjQ4F2NjOr0DvlIeHZZbyOIqDY1j5GjVD2I2hu/i4dPlpBJ/QjvaOHsdmoMUgf2F6S63Uh1Y9h5m7Yf0lu9iefNYHOOzR1Wvz7abYFUQI0MZ//ppP5LZT3ZMIuT12r9NmmmcB2l0Sbp6sURzVTRFvIaXDuvUtXJVMatFocjp6GLGc2MSRXpPLnN8ekZuIzcywrbxy54uOXm0C/qVEIWSyRjA01XHvz8mh90ZuSRFjXgjKaOHxiINeuPBwrJs/dr5g4onAmR0xhiAkgMFdr7v+gaJcdufdbsmf4JVVWfF4SgrzfV6SnO6Fm+aEFjLdLRv0uwMCC58zQuNHEGAT/+etpYwlL2aKBgduSLNO8AIJH6P2b6+1CduLb7bxKUClMuimY/quK6B4g5zXt3qPbqAAvEJFc7h5coXkZxI637VYqW0shFJZ9+omLCRty5iriinE7zlG9Buc49tOkBBb6D86qHiU0/cCLJGTUSHiuTj0T0plwYBPsV9PAPQfS56dOMVOX++xzQqciBzjeWrT8hqJOqxIZiHsAfC2cp2YWkV2/9fxFaR4UFzVaopWRLAAwuNbcNWe3ny6CWK+0g9gFgT7pAN9KkBUyg3zfSrnYYJYJrU284IN1LQ7cVYeGlvV6+zZ6HTgU6066VKt4eN07SkRsQi8sPWT9fiqnjhy6Psk1UaRHZqs2XtgEHbfSGR9MeIO8vYt8B3SC63NpYcJQpyLMvRU0MvkAoi0nzWOXCcLvATs3t7HsHxp1es7MjS20qAe8WDkQ7pwk2OwvkNSXpT8jKojIdOKqyGiDtwBUoXDcjVK4RlhUf9oklqSC7u25gtNxyEsTP8cSnpPgwmszxqJXOE2V8jPKKJU6uLqOhEjnSNgyveqMH99cEzjSt0o7YqV+0gPNqVZss0USmCZMZaUm2XhIY1fEjIOQ+a9c+9XVzvunwqNWsu41Kqxvy+FT466+T28A5SeOsGaXbenSGrDo3FJOAH1Hn1mMWs0l5C2mV1E+FCYOTeGywgR0aPHH9HJxkb1EXexGAV9jjy7r1lhsMVIlEwJxg7BtCDZgyYXEmFEm8bbaGbMkvrjxuT5XCsFf3MQ0EFEEpN3Rk7hHLGdlWMg+BDT6jxUAayg8XI+rNmzGf6RDOZaa1y4Y5dZkEt4AnNpQpmFeXg+UD2NqwaymbB1GKRx+v4FOmA7S3VPCMRTVBn+ekKqkCr3SAJavCGDCPhkMq35pKq9fBA73pL1EIhdF9phIQiSLS9P7xLMUY84UE8NRz9iCXMTu4JY9xlCATvKTgD4HpV84D0tgVZyZBjbqmdpP4XGQscb/J4AWsCbTUKX92s55ljIwCtJIYz/K2NYLK1pa3DtMwXkV4ghs1q/wodOJ4bglmWIWjBODMvh69wjSS2YMIWOQ8T9ZeapOxdlAGMq2eN2gEhGhelIhWBV73UQQYk5p0PlTXi18z03VuhHCQzw3sbEw/bwKV5bGIrhDbcz/1MZMvwqYfZ8JB/ipDKW/tWYJzHsHC5duzOYkorEafugMipwgJjnkRfXbqg6aW2x3VwOgaHqcLZSdQ+cNwkTES17bLfe3ZpC9Poe9nyljdGXvwaer+aCJ/NgkFWXAVaFIoFU+yJ/b40MBNukAUjQaFpfaQesJD6nknd6/atyIZBHiz9Ohf1p/1DLTCBfuYfJmcnBqmrRlX1DWRhpCJPnPkuKfv+qjQThXmofWdhVnlxxV2Tmd4XZgZnbD/yevViF+LtDG7gSrarKMhLIt7g0UgpRpb8m9SXZsp8VbzXMCySXvbcONd6MnX/RXzoFA3U8NQFSx1kgI8OpSjbNM+R7peBknOStpLLrbkGYPbQnvOAJmEAHFsANK79UproXAEVDnmxpeko2ydHhenAgAtFMD072cUQVLGGcn4qdosoVtFwlO3futSGkGEBRR+luDecOiOryD8jGd4Wa/99WFdB+p2nv4hanuyryaFgp76/Fuapy57NiyMOQ/6VLU0ny3q4D4vUOW+V1qBrZ7t3PCohIPtV2zilp9CE3Y8XHPzAPsb5cRwNFfvOfkbPHra1IRVoUK/W710ri+T75PBlOuV66Hd3L8fxI4DUkhIHndx2QsnqRhsf/VIZSxnKn28NTP2ued8yXVMYFTuUZLmyOqK42D8qP0xBxam2YkhQsn8SYhxfZVwVPbNbepFQROeQQiVqxrMopO5GF++oZElvQbHzmtuuNf+A4D9+vrRPO3EeIdsr043VM/h3SX2X3AkU9RWLXSC+3aCCOIJf1bIz58aYRyjHxwp13H5zj1Uazvl+5gQnoGDAbQakpiJAMadqauFUpC6iO3z4hnIH/24nHCccniolexjHs0c27ge6fx6AoYlQtbkQMSNpCeIkaeAfyu+Iww4zMzCb3+ZttM8jZlolyGU77XtGxYwYRogFG3qM2c7jCQDMNTDKakldXAxJKK9JDGLpAJMDm4rrhS+bWHXc+3LSxzQEPSxHtFqm+L2qe0iKMytrs7O+nuH1r8sa7CNrxcL/XG9SMSd9jCq9YYCpaZqD9yT8y5J5WP3fHaZsdOXjlskcJXd30zvCqH55wn5jv9l0Xbnc0uQF95vGPeR9o9lJCJpF4wiA9ns+9vhuvPCTt9QZGFnHZyCJ+8XmgBLiKsu13hzuF+dKagNa1MQOwqU26I4rXeNv4aHjsPzH+5+ZV1Lv7aElFi+MmR749wT/rc9rKed8cuDNdtmbAC9u13ioggcpHFIqkPCDDMejbV5d4+XFEB4Y4d7PgYhV4ZXxopMIEA78Rs3o4TKfR8aT7wjytP97Mg/JLSu/EAjtvcrPX5b6v5+7HU1WYsb7Uv1b3trnowgaiCdSsMXzbUrj8krV2eIILO+o3+5MPs1AxcikKQ1SqBuZrpWrha5y+Dn2unLalBzwWXLq2hrXsvssujlFeyzF4s8FHXz00feGamRZcyfKfzvG/kJ8J+dFyxltNTJwcxdU2zeS8DTXR5gLbvBPzEQlhqs976CkyUV+mn77SAY0+6Sm2+itXjPcsS0mLgERfdYbFi7k3NbEPf56z6XwXELL2YwZD99zbtfyhxYUcKXRALwDXw+MY1v/r/7na3mQr/YzSuDmbG0DSi/mU2mrI1FT/EP9hUQadzVfmZZSmuaGBdM+UwADwjREvx+yXrsxSsZ6ac9InB+9sZfaevHUiP225nsfQyLWzD9S0fLgXYVj7JSZ2BzJ+3zmO9555+HJG1HPmA0Ql1QcR41firPJ3DYohHDde6UxFAHwpXMU7bLsMh4LXJ95pjBydFfvVt+eNB0D+1HkFtS3jenT4kxpY0KHUp8agRz99R4nGxCPeAeb365c8GvWYDEEF8GeO2SLDCXLJsKPEOr8k1Wjf9+oEPpXiQe3BDv0tIMbCPmvxTArN/d1WZWnqX88UfSlPDdZKOIk71qNx6yKL4cNpwVGuJzka+k8/CZ41ub4VtDo9uA6JhY0KkmfJ9nTPpvWQ2HNaK1nQFHQONOSt7hJguAMFWOLqxHp5k6JIaMio1wfCuf8O/AQr1waF3t066hXh/3/UHkq23cYiKDLt3H4u+pCwg/qztvg+D2llrjleV+NJOHVcSEIt+KNak92eHrmJKMJOC2zezlavIyDGUCY5wLgSQhnBfWSQXUzAf5Mk+TNvpV8ZOJPT1jz3JRk1CAsissIwftjd2LAvXzoWtBF89oh74Alm8atIx05brEeKrh9MoHgmRKx1IdqizoFw5NgQ1WNxduQwk5ViDXx754DAkREaLOvevR460nVY9OmGt0bR51Y+rj+Br0oKB4tew+lEtBcR3IYRh81BZxZ+EjkWXR4bbs7Ddsj0eT+zPqIR5rNvSkY3b90FG2M75En5oor34/EhkAV1oT4Ux7e+quiQr9A+AsOYNexuCDD8b82AiBsPpiMtkUQRpcZhmIT8F2j32RHI5m5J/kA0FKAK9RGChcVJ3FFf6DAELbyu4IFm0jNJotz26j+97upitC3US5EF7SrHi2y0hChZQ5eSBZmc/ENPaJ2wK8PEADZ/30GyU1ATxE+VQqvpT1sxWuidISrEKWCqELqc9vWjwSebMIDt5Px1Y6D7y0luSkGUbNXHpdYomedetrOspK46/8+ZPjUzWuIdUuBQLsXhEzbFAlDty9xHBAZ6iK/ePUA1weYuautHpgHx+yfbP33/j+IJXAbigvZcoVqYwpdkdvZBBoz8YTUnwK6rM4i/vjixGTCS2t4KeszI5+LZf7FHbkrDB1qneqEvA9CjbTgGxsC3UjrZwwS2DgWEqroXTVKc0F+kOqrr4q+ly8Jvoq6uUnGfnVUG6B5zAQVRSLua1LfXZzv8PutRl3jm1QMfBF9NW3Pkwey6oFRgGCnXR16oWeMY5+fEIXUTPrAhGS71eN6yT1H2jQQkF1fSA8/F7bYUaGKgFv6hXqGQwiu4DUF7fSfzmwKAmmgkgO2+z2FK5/tCl+bIlt0uaD86UkLSQBS8Az8nq5nYhE2mx3JOg/UzsifDWPwWktvxZb1UA6WBVmvJNFFpGXjEm9UPu1U11BCZ+xF3H3JSoegYWoLP7dpzE7hefafnlTguo1v056tqDnQaRp3v9ptNbW1MSg6oNi/ODQKkQWrqdV57+AgKnRMqCGPSRMEV7l+xD+LuV2pAx+bnlSIcmCspdf8CX/SuUgOq6A4v/dBAA9rNO8HAJOWyTQ4bht/ggC/gzskaVMo/cptxYyVPe1U7XGzQvfotJ0WSj4/9U4jWe3m3ZBe5t23U4PJm3cszV4mUVdUcNtS4uixbBiHzR1lHEVrLppOKEnTSKgqxYU+cdFce1QHx6wvEISnnzscKv9uyf11EarcDWX5kSZmmRSqfSNeTFr+8wmn9KlrtEx4B4Xd3NecyXin6Z7d3Ue/KRFfLplGciJ1gkV/lKMFWShcoF3OZeoa27f7wHGzXn7PG6yq0sycy1Y8g12HxaCfYMSv/Qu7P6AZTd0VkKLgi09l0vr+2G5rRYkm8u2LulmnOTsZ/pwq01+PIX304iFn5XAgu5+xY3vxSXvwcjv7ZMDIt2mpzlKeffDPCFg4BDGOczqj2gbarNBdxxstBl0DF9sqKTm52PtKwGOy3HLyP6SKX/ELeKN+2TTU+Vs3g2YHRq5odsCbNTSJIO/0D9OqUbH7B+Ks1I7X8IG2sxF2nS9pqIJ043fzxo7lS2wpwOIaYrH46WqEAvpWSLCZS6yXgnv0AP1zzIz+QIQK4+U7nuVR11ogiVbArDDGRupy4RS0sCdAEJQ14gYrW1f+/BTs3iEQzzP+CXSgCzzl54+C3FhMVHP6gAy4+2hulVJvSmcQoYUQxsbH3cyz7EhcbZ/BZs5WhfCSVKLSu43mzAXPuH7JJtogTW4KcPfkDrGPnRjlJgYkxPJq5umRPk9s4xQ6e0cxRlkfGVP0SPCWniIBhAOmcSo1N1zDbQleyBYIN4qrzV5FxpmOAl84NiE50gyNIASl1M/r1zSeGjABrCtg8X9c1N6MJ+PQYMI4zYB0OexO1aljxSl3WjNy+W6niKlWYcOcSB/ozj/c3rRUp0rDNt5M8pBDob+vwUVtUyEoXqJY9znx/ssV4KWSQoxTOR7QOaHNgh/uyJpUg6V6fTZR7zEFbDEfD8HCbP9jpc0/LgEsfagb2P2jweYP3XxaZ8sIsOU+E+ZPaV0xLMkdi06mmxSop6nPFVVmqzvDevLBr487b1F8DmwknqOXscrPs3KVUFFk/714nhhZ3kXMjMlmDUJCO+UpLArxCvfnzKitTHg75NFZpstXo7Erz+Or0ZZhtvGt7ymjnGPIeYXGvw5S9CMxdwUvv84bD8yWNWN32aTK813CmY02uRnJwPwswBI3r6McUo6PfxMOxB7R0fA8aEJWBKBERGHGEFwmAvPGMd0GV/oTZmfWVwecrwj2JBaZYMGIo/TT3xlqY0L4yfYCKvKGIJIZAw+lxh/qzVCaWkUuPQlum7FaGGfGXgMNVZZDRQhb8Wr3tpM5p5HHP3Kyldq4ySf52QJPc5S0OBX3tMcqow7QVwl2J0Sf4+4xDLraW5BsP97xL+aDQup2S9s4dCZ7BI8webHZKIwo7AfAcYjswlBJ1gNnqfcGbk1utSp3g6S1fOhgQFyxIIlPm6ldY85bSWIPkHW5sk8FS2GEY83anUkRWXaEDZWrIMd9aXNOuIIQ3xmhkNzY5HWVez1f4+xfQBzUw2vAh22oexRf4Nr/woH5g4wPQYpoA2AC0cOYMLkYkP3d5B7msjrptJZ+vf8RWyOTS0sjBn7hpAs54pk7Bc+5wxJQap2TsQr03Ke4SHiJFIc4clEvHHNReU1Q21e4PqnLwKWNyM2v7fqWcxLoQhcZ+JwWp3r/PX5mH5tSY3egE4NGFborsM6Hgj4Dnk8zj9NcdAelqhbmUi2taYg2egCIdJ2TT2YxujhJRehnTd9venTxt+Sn3usVZkQwAFi3Yw40NQdsMDAA6+6evsHG+0UcdZsDPFBSUDY7433cRDb9cVkPfk+s6YyuYvofqSOLaBiEpDlOxNc53izy1ByT7+JIKNQbJdTDcKdAV47BSKZgMk+DDJztXQftqMWXs9xZ2TeQWNn/7EyZkt1iZTB2tbduMh1D987CdTtspFwA6lgMPEc/GxQ761bEITQ0Z9NCTgVhbeHaQkRfHUhlsRTTc9yJT8PHQ2ujVcR/6mlAUakbKhABym+NbFlLHh6YRCMSNUztMqSmlFLWghU8uqgwxYoik4ODs5xSIXP/XX1W4MllaqjWqQjF7/mCVQvbjcQOv52ntBqwpY3bssfZ1yQ3vruUcI7x/mNPxqRFKzhw9Wfr4BkqmdYaq1TlNx+Fu+BtcmPN0EnbKXHOaL0EOGxjXY0IH8n3thQwXinnYuwIo5Sy54TLAZCPyNagWTzxhIJxs7z4Lz/551IIDYRA8GyqXiZBeQnvgc2Xbxt4bErG7OjSnBxlV14CuZOjJ5fToTH3UtKi9lKvgJ1CuXKo6wSS0cEBSlMKiqviRH7jI5p2VMb1c4Oo02zBnucjcpC6c6/x7Fi4J2OBrD89XYa0ATazq119sXFfie7wNE0EzfPmqw3cas2JKoaUkeGQ5DC5m6Ib3o+NkZSlQEEc1dNiaXNuN6RZLXdufMKGJAkeadKKQKLgxxna5/6Bblan8aMu5oExHi30JT3YjcjxeBB358a49YYY01beUAPHmPANpyGAHhKCpZCFvcJMV2UzXMfd8qqqfAU+dFt/Ndf8cUXTckmeL9ZhKcKHyHWUP54Jh6F9O3MpI/atvNStTaiC+oO+UKEDNisbO9y8TuZc5WaeUCiwGCmiHiktKxSZP6UxAXBdYIYcFEP4Ci/sUE9moFHQ1tUKcNbXRMPYqFEh4Za+tjEso6UGG7vy+cJtvBLPmJcn98EDdeftn8z4piRbamHwJrYiuxw3SZMCQ962W7jNPTD53YdUfqXbS5ZFbHn1kxx7zdSo+lcxP7B6JfWnPzRTMpJdrzkVhg3f1sga4F3zokHjXUHtUBATsHAO5uOQQ06Y2rxoDa8zsL/Vb3QqvDoZ0kGS7HCuf/D77BlnBg9WvW9IL2eaAgicZUmRIAlWx6q5MpUAoyKA0Dh1+2J4p7GQi3KExWhY9dtgHr4SdGZiTtJKAwbFVtH5NSt4DHHXmvkx8fFEBkevOqOERDZKzM3MzAq9yKoKScb0uG0ORV6ySgGU3TkB6nEz/kg63gS8hxlIZat0YEAU3JikARjCZ3lMbMcVch3v2xbACwVuoX4JAd01Tm/Xqa/ac5Vmwkkb5YmbE7UI1tmclFGOuKrSuPA8md8wdIp72eMOQCNygtyrAAitw9HJ22irlUISQgGiYwHvXhGhBSQvqZNJKIUTzaHWW7645XCiZkvOsYnT2h5MZvbNcQtXyF8b1VTS0DU3047sabToalfk2aUCOU2m/1/gxEAh0H/ntH2WQ7+FU0Bq9IdcdfDASQBnILye+0OCHXyKIt/g3EAnJb/2ezFnmzV7NEAbhT4JloM0UVS+Gv1kyd1ySnqdMYXsIzhFYAJHFd60RKF6R0hwZ0F3h3UJgY4s9v25SjRfYIeMtI0Yby8C2pEVFa7LJpffA4TsdgWzI2wGWwrjSbDcSlEQgdlUY1lxPd6qIeNt2dYCzj27rv3ROzoMj2ejL47FIiIjbHqv3L1E1gNtTnjRw37iErKyIbLhNinHfKWvA32xtS47vFfy57/At6+IiIcuDknFB79bSaCExqRtrKxlD3UauWZZe3di1cDjKvF1oXHlqcPZaGRvy6XL7I3NdMa5jJSYK4Jf2Dm2sViCtrDnOdD9z9Qm2Bb+anuHULc2hkJJq+AzHNr+ZCe3aZJGMwisVFdokfUhMb5fUq+UTrmaRBJm3sY15EaCcxNByjJlsKYRiV17/l1t1EADUEnpk9nCCH2OmeS9F1wJNO5jTLZz2Zp3FuI61lx1+BQcPMnEpiXYxM8YPGUICDhUi3m4k4WoVuauazpWqF/Y0eSRzWt610DScqMI9Y176oRjQ38TvvT4IokG4A9NVUdjOSW1jdfhCPTZGX0uSQH/6WhOvr/ToGuGg2pUWFc2KP+cvt5nBTXGhZHYSav4Wg6qq0IvnUCGWv7ooQhzI6EkdzFuDXFkORgUl16p6qOzBkw1TZ3m1EJ/Dsw+A0oXgir5K3sB454KOuc1kNYdTQLOjjt3m3u3as1jw15aYfvCgf7+sZpVfPI+EcGiRR0lPRfnfn/ZuvIW19NoTmr8QFv9/rTgyNALqOsRIT2WvL87aMIZ7WLqEyYzSauyI/yFnVUVPH+naHBRIDiHEhwOORwagvr7C+BGragN42IjWloVWcSoII8gze+46I4B7dZrNAwYPsMHt7dnP7Ge4ZXbdofQaVto0pnPTgATYCOydia3XK6+sI6/RNQtpqIGFZReGHqNURiNTxwGGWiOO0dds3mfOy9o7ZRox4uQfQ0XADzdEnzXcy5k/juo/rye56csmNhF0M+BZVqrv0OrH9P+gNipl2hQH8frdsH33WVdWu0GoCBgzoroRu/m+zONXlZsL32FiZyr2VRX0J4c43m06uaIBH4569vZRrsW9LI6Vv3N5RFtgmDcEJJiqUKcw3h4pJfQjC9XjKsEJ4saiq4AaukPKb59BTsX9mK0RBDQwu01uAOHbuFKn1fl+bvhjl/8uDAeyYGuYKww/viYztq2ZtvZMCVuqwG2f26uGlsSV8pnWTL1vGKXwttIsyZCq8X/dbC/HZw0dv0RGgbTaoNdPh3Axiq0SIXMMiK6wOJTKQr3WR8tf6rKDvh/4l0jiU8LcYcotzZ6gNtWIkpOR3eTE1SGUeWz4T63DsUzxnCb/c026Q/4befnXrXscRjGFS4tWuAVcuAdZxgVrBHyTt+c75DMO0Xpr/NrRbb6Wv3f/DEEdC2lt5/RUSFGv3zQkXUi6sb/inkHuKcwhQ++ApIRcndjG36wj3QI+TEBvN7zt4Ozhxidm5yk4pIHvr1ysdC+SMHiwVkEN7lFz5DZHn1NDk4jZBBO2PggM5pOJT17ociNSSP1XjaabHXqmHIzwsIWTatxYwBAzRE/aCVhPVvxxwOdpEDo2+6+cu1HbKb5jdYqGkbrctiFFdjKSkItiBrsozkEntxA598Rf7J0fWqebKfsTJomnAysOE5VHcA/YoFGaKUkuTvsoR2AyqdIWEDFP4FJi1Zv/S2sQD8dFWbCEsuRLIsxY8BV2mCuWZgLMrgeutFrl/N24rP2aJoV48iewJLSqIpRGSSHokmT+kXH2NrF7jhusKE9bvsdjyx7+1wyqjHP7nUlBfhZWcF4F+HUmhyR9Zw9Tj0M/nx8TwmPBYrtjA58j98PePohveZFvh+u3qOF/W01uKSPLtPee7DzCc+qkuaoqGtxbYTG1LvQDumnxC78zOB2pwhDQCbSoIMOs9WirN8t+xyTwtWhBiCONFcnj5033J4+IV914QQCSCMIdkwh5AaKbluD0GTU53lhp69YI7aEQqKnFj1rGRWqNKb0TrWmoljMSO0HseCI6NUyJbT594Lyft671h32ei1RaUV7cisU+pCvZGqP1bqeEKIltTtfbT9ZSi5K4arbr8H9T6mHfYrtl3hsZ555PPSqGInPIEnyWTTSxXrdf6DUTzJPmZjBzBfVAR66Ewo/gFgI347H4yDX8hCJe84Qf2XN40pNKGw1ot23aWPzOahm6xypqUFb87Y851bR/d8iH7TzaoZhoo5NlswYzM7AYgogc4Bvz3TLH15zh/JxJwhe/uqoo7QmIp2oP77wzUaq6s9y3ntwMYcB/wXZLywseZzgK0Blq3EA54Vq1IuXzjQLEkRIi80jy3X71b2cHSasDJSCYEYOBSCVk5r7Y69l2sYzmFKliRNvfYu7gmLgsw4XDcPlL4MvgzcaEBWqWZ8bEUe3Re4wb6p7BipZ5RFABwnTesWGlMjMGJ9/CYUGH4doQQ8OldHUWjmQ25qZUjnbRplj3NFs4Wj6qGqY8YI2zRN6BvPiDY5w2ZYtYoCpxhB5bXDM7TtfzZFmkee9B/7AL8vR9PViwbNp84vmidXioTDzrmj73Cs73RAaENtjVeeHuWdakpzkcAn94Nm4H1aCEqUlf0bJrhWSIoH3KotZuNTuPhQtH/TyoXY52+3pkwqaPd8gna3jL/QxbJcaN3R7DXZ2V6aXVTwm2hO6QikprajsjgrWiP9S2J83OuE75hNCzW3kKPbfM9QsH3nfbhLBoPJe1RUgB7zX9Y/kXgopwtjA4qyqGYGa91M6IgvjfpqvE9VwS5QH0k2v1GSFCmTssp/QMt6mxnlpivlkcW++lrMa5YHaeAX8dfE5NswdVDfsyHTpSSGm9QF9jbsIy1k4XWa3IN0Y9At9emx3aP2hIlJcvElY7RSHWGIW2w18YxvGbyw651sYY/Fne9rxaf1aln66ZE7bD+H0mAgmrxL4Yt8udtMr622nP9gCaE7nTwZ1QiYTHnk1llvlS3a8kS5XhP6Q949jOL0Ak8a6f0dPehz8gv6f5IVpIkV/5Bf0I+h8M+jAxooW/rCqEYEs618PzsYZwD8Bio55xe47kyQtjj9nSwc9/QBHrLiWcfrq3bB+oJFm1G9HvcGJggXiMUne7HYdKj8F6/wX0MC4PH3+slc6pBNDcVRXMN9aNiF8jJ+PFL4SRLZqOtu3y4xOfqH9P4TSyEypE/d7RA7BRZfxCcGOg5Az4qe1Bh1SG4ljZS6kudAXbZMqjmdMVY+1XoJTjsIH4+SrLhRq1pWP2iX4b+KasxE0rg115RoTkSNsR8t4KnvcDmWsiHr98fQ4cVRgQZhWnTTnzRJBx1hki9tNMlCoinSqumKGXnMwAoPzHWaZ3Ut3bWZZpTBqWAb1XtZ6VimGSklOJMXKDicSALMhHpsC4YRrH8jhseOTWV5Qh0mOg3f19W4J4DtjI+nkI72m/zFWEcCtMd1BVa8i8+bcf2pJ9TPM2ZE34SRewm1mucTxJ4NZDR2kaagboqjVyjK+EiGfiQHl/Wu8dW4f0uheKcfdPPSuqF58XS9tUqLjxsgnY6SpRjbYjReM1ibyUNXDrFBX/lDLuUk3whAZ7gO+zi2k3QNJIkzfGBoMhMb7gow+If6sj+Y7J/6vTSuacpmztBZoIyVvjuG3xDbqPGjJQEmSOyvC6TQjSLOR9ceGuDT1rLNqHs6rcw1b5r//zh97VnwmU/OSzAG+m8a/tfZQQbcZWW5gdbdmn+JDUu+brraSqvKMCXXSfB7c5EVbIGOQqoERNN5cLgd1g60HE9hzjcbvdAve/X55vN8weLN/dY+F+RlHs4BB/2BC0q0tyYJfuzSpdvpISsJ0FujUg06tC2+z01wcxrejSYJJhofqLYNusRjwbXrU2CX3TpeKlMFTScG17uYdwoFr1CZEY612/zulYaGX+uJ0AAm/9ns4LTFEht06T5uC82aZhafcleiX9Wg/Av/kKhOvsbF4shVn30AdWCNfY2B54CCDrJJKayUTfSVI5RffvxZ1S3CLduZCmVBmgp58dqjDJTv9nPO1Y2yUUXmVkOnl5haWt2iUaNpOGUfTWlTIjKjO2y258ZB++LVqhljLFA6Dg89O6EWMl/DE+v24DohfikYBVaM874lb46wJK0oYvNxY/uIW8KDf1PNnijrCzUBetwxqmyxjiTXsBzdaPmnJW0n0dxhK6AgwL/BoDpIo1p+7bWkR+ZznAv3NuUZAjqdNjFqJnW24ZUeI1BoaSdwJZ5ZSZlnu0eGRKS4W7SkopRzNXHqrzez41CPUJNUhlzUXwh49wnaEgxJEHLhSCZi8sX25DmiRxZa0eup9kR93QZSjuMRStk6W2ooxoVZr4e/9xmTuUq4MqVl8hPJCPZ6Uah3GeP5Zny3m2nLJf39UOvPhU+y3x7+YDHtPKa1Xp0XCdGbJAh1X0IZEW+k06Qm+N3AdXnmOpQGtv/vNh88dkSv12eKUtnX9YM4fQ597pLR2yUQnLmCMmo+WI2MS2zdnNm6RZ/UXblWO4BOONAv2KqmVnEtoDeGSlLN0sS8ldAKieoG3JdkkGO8PJFUCQuQkJkvF5tHcXDC9UtIeEg9myOy9Fb2oofNZc3BVTc98Bhum+2DO1UAJu+0nUdecqXTuS8PcCSEX4Zd6N6xGrKKPFtxAm/xNcbjZefMykPnpQuV3Vf4PbnbcM+sTGU9u4t+Hjmw6tDwlJHkDFm1ZfXp0VGGklaMUU/hnL5tiKUrnOVWmEHSgo67gdcXNlEURmkY/28zPUcKi+UwdHcgJvPXhPJoP6BWQSr9ailWQFAoudtaLQu9JOlClpcKCPHB/P0KIC0V1MdxWnAzxvWf+kpBs1eQUGpCg74CizXOy7cUyuXpqYsDZ+6SdCDAa5ssVFrHxLFKUv8Uq0Xk2VHZhiNNKphmfgRW8kKCSDiqG+3wVMcEcohfILGSi7xDs1hK3j38t32jGSu4ycX6yLrCljcKu3giM9k/ZUXcWr05Mfn7DeJKWUv0kSLHXotAV/c5QBl7WKm/pCTrLDOpXj77CUJt60WYNQfE0m8dJyxtLIpQv2A6IHHphD4gz+zITw/f1SOwxcbjpAkYLzw+tteATwbnbteCUwWjb0dalDLlmw2f7OFJ9rkzOivdXm5AkrfVMu2fdcJCQIEdMyewyTUON6AwsJqcluydgahmCY2v473s1/UZRA912KxFzHcc1PZ9Tp9CZzzRYopoFEFknBayRscjfvwlX+XRbQ6/hovbNKfOaCXSFFeI8AomNxCbZg3moCakf26vEaT/6MierrL6pCFJnxjsX5Y1MGAxWzjnhCdXL7R11zGzbrRPGLu/vgtTv8sgFiomKD0oXK1l0kZBhcYPAR1m2JBegz5W4g76TFgM16RYFtV/RiphBZLoKK7cDEwztiH71JVwkMFfjMdoS5ZzGQpK+fn7XGCGBPaGtCAamZMxFYMv1lhEWcdIhK+6IiOyFu7sPNW8vUnxKxip6QkV7xxum1Ylp9iIEeV5Nq+0SbWoh9a/ZWAdROvbcHHR0O0TM50ttRhaQA9wiWU2YqOshPiWYNOAAHu+o1MCYvCI7E0p2tnuAwsvb2C4LHkfWxgX2aiCXFoyJNUnRh7Xp9/jSuO7vyXYAbyjI6hyH1AKrsYCGcdMqYuBJS4KXWN7CEPec8sz4w6vnYDt7uQdHN53x1l78kyDqJBhOZOL2Q5tX4lpJQCzsYKRwh+1xWkEe0yq38VcYRqg1rarSU/GaulIjHzDCc+UVEIqCLkvFzPlZPolvVvkzEBmngoPlNvlkiD2W4Vd43NEYCHlCx2EGVlhEq4QgSbu8GhaAK1iIUb3PUeH+RpSxaSXUsIgemXeXQNHekqyruJu1MUDpG+9jCQ2rgWG350D/g53N+8oaU6KDvAGE8H8LU8pXsGQudrMI+U4ohaRT8jlNPIhylHmaNe+hqm0wzheqKuc04WV0CcdapLEPh0az19iPRx8cT+ZgyRIKFjI1TiIyA0wRPk4r/7TN46Erp9c+td0icJkpFX2NZJgzgR2oWWcaAc3Aek+eu89g6X7oUX2P0nD814j1OjTJqQzMfbl02RdrryfmpxUs5ea9bXddJVi0a92kYRQdZpWA3NsiFg4f+eYUsE+/LCQWs7DzD8eS4IFnRyYFtSlkuBF1qkk/cZsWCIzCYpZ2VwugWk58bEc+EK70rj7idbZcU8BuSm5rA4K61J2VyS18+9Bx/5Ck8kwap0d1Y8ojItvueL5cQWNMTJqjXOKRm5vkq/2rWXBfeYGTy0yKyfWUwWXhgLskZu1WG0jyPTWTKCeHf8owKQgny6ek2bR/fxbxzlVDu6JUKnIqPjtftjkVmpQ/1aI9F0mAOPDGtdM+D2R6kuX2HU+4UXIo8mfP5RGXpLFhJzuqLIAWI5++zRPWyKgC0YBLfTDH/KPxkSHo+tCq8lc+EcVQNrAtz5HjRq6JBMGcOUNnNGqBerVV46j9jB/s1fR9YV4sDT0nCSoIBoFLY8hnZoFc2EtSHnL6uCEJ14mT6XU2GsTYWQ6Ve8Ns7rUhZZv2yDN1ZwwiMslhoJQqW2SqNBfVZ62KjE6ifJseqgia2INUaq3qIypEvyJwr5q9Iyzw/x/cZoQdyUXNKfj1PdjDkDNOl0/uDGp+xeahYqE1d/Wm6O0pXsJyWsEtHaUXighXCQ3gQx68tQhsahGGXNcBe6gRJFiL5MIn/eVE2sncmAtPdfjVVZzApznD77a6dIXXuLGn6KCufdL6Px2HNvl7mlzhfhi45N5tcO0AjHipBOMUzWltTBWGC9BAzgeu8WS3HXOvbHwV/8pjvYW3IgDEntl54/OHEDUT6+RWDJdHSf2qo2iNmJr8C7WU4PTc/HWPs1gnqXj2N8d/KTBaeLHayrFl/PJYP5f+f77q5lYBV3dAFP9GobijsP20OZ5AVL8NyCin1fssyTap+ZTm69y0Y508iOosANiLlNlBg9boz/OJAj8Xt2R258BKl4fZS9vuWKv6lXTDqSwVtsj4RPCYvGAhnXrjTDIJBVc10Ya0iowJFMwjfSUsZAN3kzCJr3qYM9addFiQgzlECgd6bR9fM0Kju5jLYekmXQcKQSWTUZjXql/DZkZrnWZE80uutJqVFrMpAoQRY7vdrdX4Fdb8b/RcLKaQdW6sov2sMzXk5qnEckhBsnO2Ij3qLu2hzVtWcE2snMFKH1Xw2YlsjVE6fSApfS5FMbjz0ycyzcnowTo0gRFHVdjgJjntJyj4U5VkmrKDPV8KGg7VbGQnbpxByG8gouHLWrEKd3xl6HCoUy/ZN75zTOMI5VZaQmDJMT5m5wLzVA2HArqQSk45ygV2laB3uoeMz9y3Yaa8mwJMEEP2McM75/bzrTnwQKaSzLSFkkmH1SQ4VOW18wnEyPkc9lQETIcNyDqaIqPNLFnCgi9S2nPfz/8m0q+neLSQDoei7FNckzWvUUv4qBB7Un9agN5L1Xpx/rLMzl/V5x76683l+R0j8OF8SwoH/6+jF2E/Ood/hhcvuXzeun/oa0gncaoJ0mgXwivs+l7tSbyWo3HYKOVBqa2/isNjeqeguKxBIxla0b4qsoKWqcY69sYHrAK+S07JQhwu0CQny8PL6hAfPM7JWNFoOobwy+fSDJaFEFcFJcVZdiM5eH7MMecTqwnVdAiXZTDZjRCtrLvUhGTkqgZptGgZD4QC343SmvU/i0aNoUBoCPRH0x5wkzZeVU102bCTo/0n97xgun52WrLDPRp2hV/AsZqPCodNQW8j8P+45jRR+0bv9taSoGKHQmbhT6yZ7vaaZIRJIQCNmW6kEAc/9vmOuktDjaAP4V0Q64Vg7FxZ0ERGS5VfcInioBQNerKiOGwsBPzE2saJl1U65nz6aLHjagvQgj83rFRUpgRX7q9+asvA0gZ40e1Kp+DOIeM9VJ8rL+d4PXyKu+JnB4AsDJbIY6D2qbM8gk4KDlWc1ZLpfiC5EdjyCgfYqKIXoC+eX1poZO1MQiKUrnmUkr2bdBiAruH2AwQ+k0OOzIM1yY/gNPpLpHQOVPMJbtUhLKNGNITk+UsKgOiOIeFj7P0v+tf9TwESgpIPD3K/hTRrRCUyDDkRwUA246zMV3ERNj6e+7ddBwK7Ue4tB3v1gA4zr+pxtexIITjzUiIvet0Z/v+irC74bN4MRJwySzzdnxDPF1xU3proAxdET5uttDBvtQZcAHVK7Tx8Vy9ETnRxwWqBY+7xk+2GVrGsq+8hnx4mEkPYqQ9jurJm/BrL9tndjQ28GNRU1kdEevtrTeD1LGky181xqEqR30fRGd34pJlcTcwnXc0OS0mqESLHsa3nUHM1FeWMgwFaEyLT6a2EpxL+PUh8kG6apKpA0nnHN7TKz+M+74qjHeeUsxSSoCm8zdLuWQ5mB1sR1p6EHxjzo09UVufPapZg5GN7OedMLIaeVYuCRB1A/Qqo89V0m7HfDyaP833UBP7isYINvnarBAh5a7jDCCcJshN9DmEfjjnhcYd4TlZ1vQY6zwPfNnlY1oJvRaxqQzp7hFw6CTft52gdv9M9hS2KZZI3Q08ONAh8r0SpIQxpGFVaRot0wz1m7+R3phEnmcbtgSxiDEpYuIaStRj5Zy1wEG4wy7xTWyKkjMwn/nNtVeRNd/K2pTmOQUPzdIJxyKRiRoPlHkCwlbOiWlEFbwfy95enkPtCe/CiFInzopapGiUykkhTlqX/WZiNNkIOhqeD4qTsk/098INJGgajgR7i7SqmShoM/0LHrdcXU1oU+p+bvLDWzw06T47reBO/yWxIfVpNl8VGNr0czKYL9SgM3TFFL4XyzHSs8roxM8PoCFS0lSfQAndsG6BnLN3hlVS4Ko/FXsTvGGaLc1MhkASWAmpChireczT3Wpi8hbF+tosxqNHjVjrhUbXbnGrO+aFbKs41TWj5WAs2QNZfT/0EJj1eqL5lUVjiJshiv9+qQFkgYsnYX25ZHwAJTZK7mHEGVJUSZuzx1s+L2blooooEm8XXmmEtjEpSbZffRteWubbyuC4t5VpQuDT4tJB16xyeVNuN2LVGFCWbX0EcW5a58flUnQICWWUppIvoStvL4LPa63ZAEhtptJTQzRy+lIPGiIb+gtU/m1spFjYpRjyTiRHO3FlIXsrLot1ZuTXWcjNpjEsy8Z4Vd30Bkvm6H6/Jvdj6hRwwfRdA63Qz+vMxmZ0gkSjWDdcOzMaNrtFY6z+Su8skSvWzY5r5JaIq/G1S7+JS6eAUwFzb4SqLJElT7rZHLOXKzVVuJggOJPm/aqI8m1jf62d+AuUmH5kBRzf2E7vhIS7u2trZw6yljlGYaKMERsevJeFA4Ekn5Kgza7r69mYmfcS3CSI/EGu63ZIbxUhtIg/5G3/7GKdBZ4RTk2OgzQKCzoJcqrBIj5FjduW5bze1un/6TamNXoxv1ZsKlAZDYcZMx8eZlyxPh9WYpvuDPuHC6hyCIs8T989APdTUN0EdTs/GnjIpjLFeoTLvbXyiSK2ypuF66hBzRB53Hmt5l7N0HggO7uigVoratSkDADP9QIryhDdJ5ubngPCbHCKR22IDfyBmleC8J6uehtBNEoLqgzSMS0j++fqu806uZ2WOejXXr0yrCJVyrEoDVWiRM3Fw7mch30qmpAxE8r7dtd9nAJV6MsK8T3+BOMFu64MOJ3qImAgU31BsX1xs6YSVp7vEmJI8haB/rmuq4Ppt8FR8p6FuI7Kn7H9uTn+wVjcC5VgBSLQ7BgIdQyBLtHgcRe3MXmZXFNdyuz8Jb2Rb/eTPq2xp4PfwO4Fk52NdeKRhQlKsEcswh/6W2Yh4++OLtSu7VOyNvbEgCfOku6hbH6J6wG2VkMV+rDgTr3ygjRV7K1Kckie2bM/BauzS9821jR44gycPvv7RYCP9S2XyNejB1rQZFhMyHJPsLzqdwt5TVTgUMFy7aL198VJ7D4qEwDdigZcPNx+78TgLBdlJvSBKQxDhXR5Cg0MOEsu1fEdNWfyVmVufcW8SMtaT/Kuq2dUIkaJYXVTFv/sWFCMZfIx5kV0ptXdRIAeLzhBt9avPh0EmGjmSXenup9Hb41o0w5bgda8DoKoJ3OYraUwix4wrzF5xYTdoTaoUMcTmz069tkwjFYh+NPneX0GbQWR0uOLWWfI+L7qIFjDoxC9L5HLCiXHIDcMPNJx1PzVbWVYZ1herP0B5t37Z0QYf86ZnXaIoz4n2Oc9ioLh/UZLiwVzgnsKK28iuN2mkB1+zQp+DTsAmqlSHqElIt0B98pNmfCNXGmt+ocQ04Bl8C428ZOGMxstyGU/Abt5MZ3RJSJHd1vu2EQHPp2WC3RmbnVQFf8uo0qekqNL5+p+7nLSCWtgfHvC/htksT4DDE5dGG9oAWgEY/PzJsnqjkhv+lDT5cfF4XYCzIiwwQRY5fCB9O2djUSmH9kLbrk/IsLufDsZ+ozonH844YDkrsKH2nnszufEUnLJmN/6KySLht4ebiz6vgH07XsVgnxVq/vXl2IOKPqfD1pz5yKlgTsgsLTtrAyAxgofboZhzmoJt9y2MbC7iZOjgu7lHTkdCpwLUdpKXdJ/2XMMG0op4clrmj6Ou7PP6BFTn59VjBt+vHUo6mWR1IdzyMQ7XX+XxyPU7Q4FdjofvSu6GKHfZVrbNNtv4wb4j5SDwiJv4fq8rFtkrY1zM/iQh4mHlxgQ3fAo3Ruc9IhExCL+frfkD56V9PlWFkOpXPqwhtuGvAtMRl5ynf13NRsxTrdWHN/ZnHUegssNg+e1zpzF2jFJ5iqlma4Mcsc9o+x1xlf/ouw+If8eS8x9AGvXnxnatwAUVb1bZ6mJ4XdtCScYn1H80q9eXmmEdUz7+Kqc+MIHfxR8tdQzPibxy5wOuJ9PZ0TT6nnKx3nfWEd8GFayaQdWrLjWqYDen/gMN709MYnPvlURSHHBE7eHLMgTzHWB3Qr14El6hYGHajZJQXI/mWHUyjSpBuSyxuFAkc/glMJ46m8Y70kmYbhtOQLfvqg1gJcTNb7QpRCPMbW4KFx09H5f7rjHwQ/WGSE4tpUvO39d/vBFOjqep0vOpRlTrV1KZt3v14y/c5agqG17YMNZfqwuKXbv5kMQmeijzbGp0t7/E2bBet7kIsGdGo/OQxhVEkF9N7XAv+onCsQk0kFi++pXy2X2p7tu/rSzo17G4DRJrBW+pl4kHOuLS809a9+CMiXUKBE+FDgzRMsjb762uJLwrsKSeGALpThJ1ItM46CRj/jtTVqtzm6X78cVZaD1dFamB4FowaFnK4Oz7Scs55G9I6VW1l+RGObR/qkWVlVa/Q0akO3d9o4evjC+ejKXoeYnOijd1k5v3wwkoRFbJ3M4QC1fMkXPTH0NRVTYlUF6sqT7lqoiBSKJ4RXKSWcs3GH9sUyFBNXPpJB7lvg02b++6n5PVxu69lYrSeOG1cwe/bmIl92HsDV8caTTNDtyGsdcBx9EmNqJR+Mk7Y+TW/JQb5KhRBn0sdT8mUNp97LMrpmFQjjDgzbpznPDeCJCfjpJ2A4fajkG4JZZ/jpJaA7pujPQnyRtafVWvZJplARmcjYxTeWjXZqk4Z5U7GVw13SSvKiCQFrND6CiS8DZV1rISJrBMhLYH2UttJm3bBkKbDtxPtQg/5/kSHVi9pX86P//ubOHU2g5WEJLlhRmurR3cJi+rI7Pfv/3LTGwtdwkI+DF/7db7F3Vn1MTCvIVrq66PUVWLamSyCMIuwHrzbweJWF3oY/zeKNaSLk9OS0CRS2NKBgXuawAeXTlk6rfNCZm4bVZ5TOW5A4e5ai1A/tToVhJ1mu59v0nRi4Gfkj0iFcnDk8sjj7RWvodGHrnMsBXx7Ng9gQnm8cdUySdrCC4gTzhwssOY4Ix2sLc2AgOccnvWHo2B5P8UhFc05z3lIBr/exLgY4ZPiueJwlDfmt++aNjFtu4XZmqN1ZqZiR/XSWqVBeenGNe2bT2H97eKHYs4klJry61mOFJnW7POtYR29m/kl3egXQ6OWgDQ1s9kOOhFYi1WhE5QhQPtKwqzCvS1sqXG4SwzGUVxdqLr5zWlzdLBrO5PZedEJGqlmdZLJwVFBCjTBa4rZMmEE/6pZ6HLjJCW23dULreie60qV1hykHxBZudOhkpYYh/mGDSQCaE7i1oS01YPEMzUMsQmNQMgqdQvzLotSFacFl7X0GuqC5MJLTLwbtd009gJjY/zTv9LkurRu+WdQnOrCXtvHPY3cZ8FmEvq2nlJj3RBhltJUgMbCwFZiDL1rQLXiFrkr74NniaHBAji8p/9Cmt7i2t7l6cjG25p3ZmNzjYEoOZ1RTHbZurw4JbmlchocgK4Kmz/hXeUyEAxTBgqCJjp8aucTMyEr+Rp7ScDbuPqaI7F95nzGIVtLONoVoHjPBLecLKQZMUiyRKkKPU2os9CIGiyx1CevfqJEivSipJfFBr526SWQi96VTcJ+nVgOYtphjeY9j0voVZ5VHdYcRHEo8Va8DyBZppIuf6b7esJyQJoEdoElSJmFnPlO+Bft7BFMF4oY8trqkUJ0vhLU2krkbA6Ca+Ip/XgnVFBIYlLh/2OPu3VF3+s9LEmJ8NOvWrJmVHsRzjHcTM5RcWcX67HDDtyb1dU9rr+gC/ntA3XQKLGkVIVk7vDiF8dOfY9XyZgv5pIg/JwR6HBwmJJrUUdqVD7HtiZWl7hqN4T20FqX/4WLaXAjpTq+q5Dax8htwpqVeswR9U+P7nvnaps2Q89OR2ZiR+t4Z4nheuxPTB+748+yJyzhPZ+WJM6uRlt++u3NgVDmDL7d08MM7lTAzHVeeb38H1zwPnGsgcjD3dGx4MKeUj4ID4t7wEdGyfg9z6B7QtwKxJCtPM1GW/rZBWeLQQlypwEZKmt3P3wlUXUng+0QppgXvwHvvt5n9/3t0BhCcN5wzOI1NCOFa4cCBpEfigcyDa0eLyUbHlYSznXq5/1KENI+L7MENlu2p+6HBfvm/mIgm7KXLGQLEdaFJfmJzjzhaYOk4H+xJVvMw88cXcq+kCP+rhmb1rl9ZpF4NqRudys945C+bBzaHD9jqPQttsH/hJhCUeScInwJOS/XT03nu2ZBZ5loIQGYIFrVlpSrNCU/YgV9BO4+lDKHlYVunRmzRP8xNAlkw7ilP861wcmHtwRw/4EabJpHAqu8k8BlGv0zYbaDqlir5b5TLkVPFlkfi/DT5OFpO4/PVb2KixkRN0ZNEF5RoKa4/bgGgAUsNcUo6LZahPmmCbubJbGz4qgrRc846DFwdicJuvBKbsR4H2DB2cKRqte6OuAhzssSPOsWqT9kEZf+nLun+EAayTMUsmtaZwj3NJUXWltvxu6DSW/aujqKcQS1ITeSI/LOSg4KYjwIC69z1dzcgtpxyLyLywqEFBk0DvCq5kb/1fwcglMOjY5IKv+Mn0qNEDH5y7R3H1xXrVTt35r4YiqqCJS/o5jk6ryvgJye+MS0Kh5hFJhC1YXq0hCxSd/fUmrY6UotYd6I8aulomrhif/oWEGLV4oQfP4LXgpdxFIVCL0UW/L9hbf72hKAMn6SUmny3zxEHMHqDHQo8EC0WbYqBExkt+LWxfFeS93c4i+vaOrdekaOaoxyC0TL7o+RE20ix+XWZlGBf6uJGUwWMEWLZMqJnv8jGr0XvrAeZlJL0wc9lQR2pC/sKrIsU7kvgjj+RofQ6Q50Viq3TBWCawx+1i79+tIMX/Y6E5XtZNSoIYtKuUZWPCJnnFn4qkyFld8pVGq9S0rVWS2Q2d8sexIBtlSKPUJsBeRwdCj7g+CZQbTAawE8bKTNrKzpO+U0Ejn9ES/35bMJMmxZ2F28chKsRfXOlEyL9pFgtHBJ+xmNlxLuPtSp+gN65/vjIXq7y3lmuU8z2/yNTkuDPCTUNV+n7QtF1gouC77/BSYJqCi60twYd/F6h8qGLswPtUhfwrKKqRyALlbvTSY8k67W1/MVZ1pbmchEX29BEgyN/J4YjTskDTTFF/86DeB76kJLhmZwyjCyXhIuc65KymbY8aWcvIgNhLxuUUdNRcG1tefnMWIQ+nS7N4i0LrJQIZl25lF96QkA5ez51T0f/pL67kDft01Zb3shlMYG20jORzAlRWpOXrh9pS4by2L0wtcpZvj6z57fdLwG92yolyGwkKdPbjXaJPjudWtaR+V3Af1j68wvopFGRZRAK8T9jH4aOTsSJs12IyV5V+QaKogoFG4OfpDAKbt1WXeeF6KdbYwuxzt5OFk7+l4Gw5dVaptRNwGb02/LRrdfh9h5+cfbeh/NrW4U3Iq8fpiS3xbOvU4Afb8NWrYDFDZ5Jw/99ypzfih02fdgQmpQRfvrEyWDzO6AXKErDHd8VfA8ZZPhBJMyOgyrnloRg/7n9Hkd/JsByGCRyn1WfLqVLzp6RL0Ysn/5KNU9VIoblk+i+it5dpH8JUD7rMC4UuFf1w6L9/0MJHrIqVF1N3G/PC+e5Cd+1Uuny2e1xQ5dvveyRYmUuNFIUC0oHPDbKypZmyN1SOJ42CMljdnZ9X7AIBewNHTJh95XwjiI1zLumiZX/dGlZMm8+q2NncDw8EdRv+yZ9hrydacn0KRmPpODnx5j/BsUhr39bW8CsAx2GUlfwDs1ocWxAk5NkEhqfgMZ1Vl2oOUYse/A5LCx50OgBVBqbXFkmDR9ElBve33jT6G5dKZiUu7aC9Q5LIVaPi/jFGxkhPuhH9xl2sS2f/0NZNLV4VUZJ8fDfmImt/7ZVuMsgBAfmFm9XxfX5+0BDOZHKG4OTUN84Y1svMIAyuaSsU5kg2pV3LYidskJ8h6k86Ani6kK2FkHo4EKDnguE8PUHR661vZIDAbwc2RscZsvV/TuTOPXoUlTX8Cf0sNivDhuRu78WU2CW10qrWNdV3zRMTzK0dVDeJ+jTmxDuJR0EFf1YcFGsOUPLoYxDJt+OcL5SBqej1X6jtG6MddJluvzYj6xUz+r3ijjsnWtyJUdae9ul/j9h+HhpFGUkSVKrJQpz46NHXHpF4Vp0cCBOMKDUDnaXMbXgwjx0eaEdAnCaW4aIpp5e46m95fLSPAQsAiCxdRswBNCMJ0XRCg2uCcclkvHRXwF7CvS7Nxj2K6Fxvc7cOfaj/NU+np/YPFLU0rm2tnETooDE9MBvDkZPVdauzkr+WPdjjtFvEzZ1loCjd3SN/hsdfzrmiRRrBHmaRzaY0Zv/6xKUMOVfyb/ESxUWoujvK1BBfWrF+kufmEUU57TwHfPNKOkaAjsXbqwwSptt8Jdqo6BbpCEksQdiQBqu357IccMStTZUQWzLbKgCn8AJbph2P4ghhHOtjJQJIsyMNbOsCOHDR/CybNquzFCFn/tyuo/51d1ZHH77WbTSrWVVYOl7inL64z9Khvq5TbIQgfDM6PoyFmpnb8nyKT1T8DH4PxhdfkNpOJFAGcOFqjDu0adQGvjd0SmJTSOOtecOtpmOxLDMSYa+y9dmjKXXYBkCnVX6PeztGXgZmnQcPTEFr0PJD8woG/vcq9yVUpSFqPiuaxqB3irGeaqW4mDCcj+X79CkJvg4Yz51MZlCE7UdaKcYdgh3zBd2Q2habN6+J9NLl0A9SckEV4/lXFiyTIl7dvllyRRR1NM7Hmkd+0sI2KMbqfeOQMyLKFnNSJJCO8Bvc5tQy2FYipLdudOt+VX9VX8dyGxYwTrNS6A+VtW/GUPYlyv42Sfpk8B6AnMQWqTMq4VZiPURc12QKJ9kKIG264yAGBxnQCO5Vp/laXryAuO6XzXes3srp5/Tk6KmRvaRcBix4QdYZ4nvpT89wxNcNTyELxEW7UFsv+fG6Oj90NoscE8LVcFkHf4L+DqI3w8r3HNhYZtxTVr9Y1KNjyoqbA1tnQM2wNWSYGHZ9NvIXzpP/j73mbYCv4b76bF0R4LcNAc/eUJfNy7CBuEAsuqI1SkjElCrKZQRHlOYw5ok3Bkd9TsmS4FmU0s9ZYYQvrv40s79tIrmYOvSZEQlcpF52nRFkFO7tMNvGMLoDgSDMhOLCa7AtOP1bh0fxPL101+lBUcFVvnSvlnVAc+W1dkbp/l3iFka65TPDH6KWlCye/O6JHOMV0VurDIERzhLdP3m+VbcMZ8szlF+SiBMDRMY+rdkra+2Ds7tT+Y4JLcgYw4BOcTanqruNPTKn3tJ+9lDxmn/LrUeQnEYlY9yzgsGa75W6XLk4ILQ+PV2dBKU1mD8p7mmUfDV/4rVf9ySZiDwuN5AQSLcoB+1vy4PM3CHPR78mj/RYBV/ZEfhRFB1iG350X4aIneUjQB9aNUs/iqNZD7l9HS7eGRi1Kommzc4akDF4lpFVoRVBn/TthPqVEhvMXWds9XYj3IpCzDmqrKEFwYbuGr6E0cr2v6xhSrLiQE9AHJ02yB/e4UDR2s6wozQlGkxsuLjqFYB8EWSaAkaNB+Gs/1Ba5okvBSVau9i4zUUmS6mBexdrjt4nP6tjuhmWvymYeVPB9bu0WymhVRMKMoxPWdjZaG/AR5vRVid8w4WFxMJkhfNXk0N5ZinDXrDvw9dI6keL9n+0EtKzLkDllTotqEywHlPd2a2Zp2YPzZroTL2a6fLv8B3zZcxAMgkcIR5vSp4Xv3SfgxtClr8LOGip4nhE/ML7eEE00akDuvLF8/o6EV6actehi0kHWQZrLjSZ/bZDqVSU54ffyy73hfzivQ6NKteDtJ588ug+hH3/Zc6wF/mF4MZlPb+P8BE5PoCnxUiwkGQB/m6i4EC0Em4CW64IAlDfPGBwmtbeKlQwFwEzRLk0WN/OgVdAe5TGgwQVhBCx3ZFVcL9p/MkEn9m48FMh2NmA8gTApgZ36oaOz/MH5sAFi8JZKE0ZiGdXmIBiwtZbrXf006IQjBNxpKBQcf9VHIliF7EFli6o/kjzTpxrOMDB5hqp6YYNE9jw8ctM5VfbTtypgdMiiefyBxSJZwuLrrtAU50GhHTMpsfdUX87GCyAeywYx4fLs59LsLJzEUO8w/9K83IJpdUev5sr0om6YeqVOJISa2oBV00O2Y9Iffi55q6buAdZ1IpwqQcdWfUrtKVuD08s4MSenO82Qxth4q7LBgcYZ4dwMKVNdTsdL2gPt1iIHEGYO/TpjLjPoj3iK06pbQOOYEczBpqorXcdus8kKrSZu3t0mrvA+Pcw0HKG4yuvklHgwRRBtuMa9263n/yMXxtpdmCVD/ib/OlBlUjujEUAh2dm9LfB8RGV5+vSGqS1yJpBfiHm/YX+E7dXK4z8UxLuHbBt5QeFCRUf36VvXbegnbLVwjUSzzy099cTnWA7ApX7TVbqJ5+4FBD5f6vogno3mg6UxnGM0josSD4UWLVT33TOp+0SndbVslkI3K/8XHCSiPdWs/7e9BN+B/1XgGUWcss27orKz/JBIP6J94+BqikLq8drcuiiB/UMsE5g6B6L1sXxwNYzlu7Bx8NO5S/xm/UaCAmK2K+MWq3w3cXUll1E8jedToxs5DHCI++j3mMLYzVguIWvowN4zR+nPE7vA92+zWRQs+77edMgsXiqMLa7M0NG9al0fmZfDK2xNTVDQPn7SGIkOCSFpOGdwuDpY/c6EPLE8L1b4LXYYiIHZ7XSdin1sEV6+kSM8PcJD7+4QQTKVv5G0E7tfkqEoeLzFaKGVHPcBzfF8C1sch4MRfZXX2hg6RyZ7RBtF2JdGmT9krrAInjej/+fV1RoIH2yZgXtLggKbYPhLwLNjT5V8ToP0Feqoy0C6GkQCM3e5B6+f7iwnD9D2m528jmJvdLyN7nYyIGAg8px2frC8PVGRHlIbkA+/o4BSo2xGnklxOXTOeEu6IE0XtTNuxisAn7dGwLE03+wm9uCFZlMpzuEHfz+tDENpdA3o9KkZ4IDznXUT/tJ7HaMPE5mPbCfNYGVfDGzndtkOSH9ci6MfioaRhcxoOpOCf3ljDXJRr/Zvz1FfujxN251u/u6ELnkBHEhGORJIKt4Xt/isFQ3Jh6FCWKk3zMDKtqSUr+shfkqBzCOvFhwnycWLmpw1r1CmzGR5BJHu/C9tMDSsTwZnIgSWo8I5erg6ilj64DbOGNgchi0lthrPwktPIXS1bHnSChc1i+7Zj0Q4GTHBe+bK+x50MWxpnVBq2UyFui5KC8GNVCapjWpFIjWe70OofPDNrKOQ1I6BjdbjDFUWjmXBbPL1BCXUuzuJn2zKg1tCq3ZW9PoHdyFIDMr45hcdiABdjaZQDF22Djx62qJ6mA1EbFpG1Zp7GQZNbUdcBjR+kfycP1xfLywiTPJxx+96BG7jnSLdnxRBM/nFN2MXGWM5tnbQThYbWtYPmykfDvhGTlvJ0SdFn1a0fyF8UuJ2NftlDsOtrSMIKHlL2+Gxt7S7iuZHKFJzcOVaFfsBttYcm/M+AQ6qRehyEFSUh+M7IeeaiqTkyFIRhF9z/QwQ7RtVqd4V322ca8ZU9Pqj6tySqZq0cOEUtj5NCyz88ZcvbtvtJVIO7QOMDdlkrDTkUfR5Fp24u9Hyagl1+zqs28VgUgKz+CP53kYxsWd8MXDd7IUgnMYBiJQZXR8k2DjExTWIL5TUs9ADAmqxrL/9unSCWzb5h3mcY+v+eWw8CAGfblZL7q6yZqQDniwb+EKnlOAeGym6VUZBw7efq6zIE/yx331UIvGEn85I+hBGKPPxUc5/lQ8kbxzv9TRVv81g6o0iZZUXMlY4v7Y5guenG/550MSoZ3RTgwlDJsbcsjeNThwcj2NjjaMnRIROql/+CHKMfff50XIZyEpXS+mv5wBWHUCfyhEAB/JDwqDxMGA45yEE+UeFN+eT7kBunCykAnK3vGZzShKI5qIM2RR9v0vsbz8pqnVB1FQEwwsUJWJuFJnGKGB1QUYOQGtWnrI02dy4aKzRj3LsBh9U69vWqbx21GvQ1/DtvNT0Y+QHgTgjcOdUK/c7jUJ4E/AGdr1G0XW2MpRm98C2Kmu4Wx4jIfaduqKPw2srUqUk4EFRgwwR5Wox28JAANtML4yueA1utL34QIJDn9iuTk+YBw2x/Nt33b0f/T3qiIdsGVXx9UTPTQBRSL5+8GJeKhkqzMXXfpygP6lB/DIKh2iZv5ry9VQn8QhjzycObe2/ZWlN3j+fsWSK9oC/Jc/OTndM6G4srElfkq2ZbUPSsDIagb9dVJ4WHRAYMlCIZrJ51ZFBDvZA5t2ZFjZV5O+CFGSTo55+hSBnBMX4gcqTDXT0IJK3Q52o9tJnegJP+1yArmtae32tAtTE+Y5/O7lQw2tLJosN4hs3OVQ5RgCG4BmyqwVG6FoxhGQ5yvIPOCOrJcGSrpGRxa+I2LjbdhI8sJYpKEq1o42dDlGl5XbaNdopn2AwMoiU8XQInkoxd1JlNOVS7mELQBJkvRd+t6WqM1oUZx87V80BlwWkwhzmJ7eNyZevYQ8xMczVlLvDhv4DK5gyzZDCW1PRVF+U4dGPnyJ9dMvNElUlnstiNfMGCWmlRsk40Xc76OlbVs2506eZirydbbqtKkiZrGptsW3AmDoMtCpqtU3yy3wH491c6oaX72D5TnloKHtwU+740ce+/VN2q0fQsuiDDF5xf3JCDnK+/i2+7lcwc6+ep8Q5nU5h/Q91cAMczH9dzCmC9UJppKY6urAKptMBtMLtJ9PDxCeyxnd2yBSoaEl2JstMOg1vb6Z7VITKz6oSnZyXuOx7onLD4LqhVs0s6C5Ce1DsWv8nzX/SYndhT/g4Q3cswY/gSwjK/Jt/emXzPIY0kQFK2VbNGQ7DThdFonwuNpe/ji8XcafvsmHhj0eB8Pfr1VwbwDu8eNGc7ktpYBvkt4KhO/TyNROVNfOx2bdGo9/7npZ/bjz/J6L3XA8vD31cuOY6/QQGi4we2LWSeUPJ0hs/wp2BBRCyPRurUz1huLRhYeu9vxCKUwIka1Nl2nDnVAtnDy6IVJ6n37tf7bVg4xPy/gI2pxznQmKz4vrMd205oujP2fMqvkEQ7HJnrwPzEOmkhy8rf1SdrMha46Mhv8t3XLsBRuVuPfgVp+Qb61j3HQqdBtsFuIcD6MMCNXxoMu9J+YOgL3opnVIlo1buTPKnI2XLhVDCa3YD9ZPM6Xjk0RYSkYIMW+jd2M9DG6/bq9qij+rpDAocIrhvzkr8iTYuMr5CH1FGS4vmA1FvpDe2NDsoUT9kMnK0gVwBUcUkAWpFumOYcCdFGn1kNtbKa6MS1ppCfGsI/GAH9ji+3QuhPf8XLXqGnNQZYO5fPZyfOZEEFJ02f1Y7OXsbYn6rlIT0/PW9j8mNiAyaFIYDWm+/KRNCBAqVB0lvkDag1t8gbcKecJAWVs4p7c2jN1ELaVnvB1FmmZEy4b3K5MND5pp816JyHddZNgVJnYZBd1TxIXP5q/y6Y3pWARhqVNbGlz2nhCVlMqm3oLTCpgCDnVlhZsyeLejVgNocYIBjYkMHbkqsEh5gIRIZNvwY7EOuDIv48xNsmqYxtfstnaPHw84g4Mrt9urEQZw8XpJarUrRkF+xbGDOuh4vY10mhbW9xQNGx3W5xNvpHuj8sOuyqqTckKtzjr7dMClYnjeJ3D7coTeeCWpPZulN3MK2ULhA/lL9t208mwwwDp/otKx9snjN+QuZhRswdkWD7blDo1c3QxKy61hAz7M9Dg9MPVHKnhYmLvvIIElEZ8AztVsOFiTaFG5gPbJHiMhNk4n9L1XSbxUYS8y1thWm7thzK8l6LpSaadlkRtTzs+2V7KnLBlBnX0V8PkgDsxAEtf8gKCwMS/LqZJMVMyCGEmMcnZOHclad3OAdaOjZOxFC3huE/0J/79y1SBI3BBl1DxTNEsrwmNfCvMkWjl0yR0AeNjt3bOK7f0RnpPC9QzctzPGrIBA+ZeWAorolbbv+fk2XHbglizhshpCGvurptV+viiLAtO4QI1t7GlxmX2ThTQa/4xeNuwyPrClcDJ6VUzicxFwCDbJjFxoq8OY8RE/8R7AqzLsaWJ2tELPn7+YfCxwcYJ52/xT76F5ZnL9XpdbuVrTA0yN2OpMZYZeY3h2dQILPv3PLD6TJUDBy5b5Zg7vS1NU3QD6FYHakp1a/gcjnQJFkHk6PFk+Vp1aql1iWubN9KRW/s7d13AB70UasPCW/Vr3sew4XMKtpg5NXbG/eVzbuRoNbuR21nmRXyjg4s6qOGRjzchhOPrT3tPYjgqcBufkFut1TwmTTAW06w8c+11QSH40Ha6YfiMVC4Bmf8EjsqRN6oQESbQfoq3tslXGm3WtZwY6zaCliC2ty+00zW2js3ecG/CAADKo9/68k7TvkOpjzd2e6P3xOeoctPmN03F+2IntwXfmuLZuVScmlB0RbpfFgztPOIyeekge+A4cSewGkr0t0VHI+YHM3i2mrnrxbd1nUujZvm6cMQcQLY1xcqKgn56uqqB6sJZYdEbXa6PnKOMGsYmmKfabYkU0acl/CMUaqYdkng9ZCJtbPnAhe2JHW2WOZjKbiQFO2s11Eds2Fs2LcwKgaX2bn3yWwKzL8dUck+lf7DAXR94HTaU8U+hwu6ueMizaWP8UXLspPVOc1snamR3frA5c/SRw7fS3XVJVbpHuKQ9doXrf1eMIp0DC90dSXNugGwE9Ip/ybsut7/Gtmx5QjjGYa6veg8xP4KEpHePMmCqPEy7VV+IOfTQKQoYHMaiBd8MWNPi+5JRFH2we74mg4via5Sw9WzGYICIv8P5U9R/GUy/mS/ZnzSqIwngm3R9Y0OcUL0163/r5eNKDpJLnwN+WXiz64yXgtt4TFy7OReixKVlMfML0ghqISh8PjQCaU2LaRpSZxZNRL8bkDUgDATDW3Vvv3JPfDfIxLLKeB5hja1i/qnkgCNNtPyawz1l9FabAc0N08nJsvS96EH/a0ebgMlAn/VUVt5h67ShgDYxqbWfOmr4hhp6GzJigPvqd/z9H1AoszAvSi/fZL+ehzPx+ZnIIQzHS4sMfawzIQyfeB3gmNpWAf2MIfboeUHyqFCxOaddUgIYe+X9H9GFIofvHLiw/lDgJv71l2Ym1YtpIJ/2qiK0lU2VcCPppDjJnrWTarX7deaYOuJrsHR8C7emguLeZqxjlrda/HK35m9G7/gJgqu+f/URGYW4yMXj0XLQ4ODBcol/RlJccRsLTJ7TbdDi/yqx6hIQESXYM+ZuIJyROe1/flC64NaaOtcEg7RncbmbJN01a6+89+6B3Mwcmes4XKbx+LwN0JE4+NquNJr99E4jODirDkxzK4m1m1/wufL9mCDSp51rt4zuph+DPCz2mjIpthQ0fIiddLFYdyeIZ+oi7htDcF3O4zyjpjhq9XKspzXEAEHUCK3F6WfI3xEPhwaqSBLm/wdh+sSZm5zTRGUZafAVQnwOIXbZosfv40FtP/CDbF18O9qaVjumHPqoYDXJNAdgPpo4avC0bBpL/WS8KuMMLIj/XDSazcrKbFVhj55GSCpMpl3h2W3BMg6kt4KWyF8N//AEO6hOoDoAbaTwRn5oifYeh+D/exjCJgssAChltO1We4P08FuTWoVxeZ0MHZj9ccRR+fcd0Lc5/55gPnNYpTb+QX6tL3AMHFtSP0dXO2K1l43ncA0D/g+oe/rIC1V5rPRKVpF0MwJJqNLskoFH6lS7D4KHF418RbVK+nDeeXZJaaXl4x13w+Sgm6M+9gyZijfLevAgAC6Hm6iavQgGl3gXMRSHidlpr5rUEAEZIMACw1ANLID2FkiSfyzYKSjpru8hD2GJEGcOQ8pPgztHJPm40+0xARY6r3/rKmeQxzw987PcD6dQZs94rKo1zGqRlgPxSJg/ASpg96bx5q/3FDiuM735BSJ3XvO590gXQFqFQvoUqIQnSuqywS2oo7WbObdJYMPhO/3UrymIUAiN6GBM5DVdGRsQCl0KB5f+IpzOWrDqKjThK5YBMPDvYsSIaR2wBWv/dDvrqfy1THgRRdFSdKabxqf5OCu5axHozueq6F0B2ANrUOG6Ax0llm/zcGG2iB+EpSy5M+Bt5WmN96GTVv9x5cU+6wzibcVAdSLzyzHhVJEW3j3gmGSd2Wo1V41u5HHz/aNyxX72Yf0iWHvsAQ7UoIIWd7PJhUxQkyH8jYSpXii/j6TTbX11opKFc7mf7/3vgB71YTWFx1wyNEvPSu/QkHAER6Xdf6zSQ3SMU8vVkgXJybYzEPSRAUDQWvOkyoOYxHLbISu6iAWf7HEVeS72+K96+i6WiOXmo2cmBromMpAFAmryKw7uMvTHPFu2j2qhGYHGdONvsroNRbl9Opu5LIhDwWfznxgCAhLc97VlhfWpzdou4aa3t/zL9j0EL2C6YBnCRJVxrSSY7txAbtdLrOOwYOOyfY1Rzv3mXdWpeHXEjKKJy+4v5HYe7mcnO79SI3/ybhzwFzdDvkyA2wIdmVjO/S3DGamWh4SJ5XSXRcz3lyXS+8uFwMfLoogcnaUPzwrduhMdz6/1qRx350Ewh3LLz2NHOcQclGd9yedF6Oqey9H4pyhN8NT6qai4P2nSEtG3hou3QDT34mYNTeDWf/B4oY2OyLEADhQfoTq0sKbj29PyFJYZBDykOe58Wwjb5CBD4dPI0jX+x6dseH94Kvxmy2TkklcKiVscGiYMAixF3GoxyuZC+9Txu3mFVln18Co0RlvHFL6zH8rPJAwsalTdQE7ritDembPLseONp9vN5xZDv6cvO9NyG/Pnm2FEd+XMz/9rvms/oCA/SlyknYMIPjVG3QqxWSIS+SkR5AS7CUWxhFVJb/Pf2FBTz7aCUeswUw3Gg5iexb2jIUWJhadImtYQmI8S4SXROlismWgk0sQiI/JQj9eq1Bp8ElqcikNEeqQWJJMR13e26oFcLSKlsbXkheACIqTpx3e6NkN1MeT4o5xYvsYtYnJR+qZFKpsB2aPOOUvYtk8NnFgnM9ChmokL/BenoagGIpjIbnZEIDAszxTKdlE+zSIcdBwcj9eV3w0JR7ItgnTETerAh4V8CELYoT3M0YiA3y0B4ggqIcexeohEqSinHYIkdKAlTpgwLK2UQRFrlJWBt2qV4smwgyB9qWtTOxOQavCZQdthkXTcTw9nRjZ7o3Qh8rjB1lZ9lVq5u7ECPQC8s+Vnunn4PVyYrB6elp+RLVvLo0dDJb4/CBrq3KaEca+q0VFIHYH2By5fcgbxumofv10lmHaYiTg3h9HzUBtj/qqANsnSRdn19aFFjJZZD+yC5zGzdcMHT+dNQzv5ab90jq4FDLiDxirVdatY5rhu7HqRgeRRwNPNw5b0ZJ/IF+LAi4oCRRs7h4+ghCt9EDmzzLuOJW3X/TV8KiaRPWWEjTtSvljO+va8a4YMOh3F/RnqO/WXxsDuUiqzs0FxiEz6BgLKFRRyf4e4bPtvIH+FLRSBAA+x4kN8HKde1AVjIKFz/ehVmyNGtqBC6o9qUEyQt/tgqpLnU8+o9P5QucX86DL13T6pwV8L9J/YK9gW5t6ZsBO8OTjsx2HfYUdZcADjG86alusRL+L2ukz4u46NjVl52J6nRfWxjk82kznbuXa+pZQ1OIrBo3xuBygWMoT8wqEYiHI7LVXvMRk8B9O/YS6jP/23lVJaiKCknsXeRldsRuTvifdD8Cbd3cOMpMTkCkfXj3i8BO+13jC78VNWUHmcc6T96FdAhcXRobvDMMEPMwSLrWyy+1H6X4D7BuvuBrnhUZkRfNtrNA+YpiI2v4KU1LZZQbf5TIBbho4XZy+dvw8Ii83drp46uoC/R2ZY2C4Xo992++9KpsVPDuryI6cnotUO9kAJOZqFsR94pZtR8upa82Z96bm4YsdzOlZeagab01Ve3K+Q0oltS61rM/dYqUQcpPUfgUPcRHSU7luypLNGhs0760shM26lZFBW/OXtSxJpskyS5fhBcHHodVag4Dyv7KyWelF9/a1XKE5zNTOVNOfUWBslqzWnCJCL+XrA2jo6jkWpnVPXRsN7RvPZ/EjoR2J3vy+IA4xz03JezczyHvRy5u24VL6DDyedPG7ULp5Ct0OssA41yX39+pN6vUXCKXfcPWXqIYmYO5w/jtW1/pAGwjYZhHnwGc+yp85jE8XQMpmdsfxTrBpZnNXuFieKgJ6G3eBi7A7UdcnOLaJgLhTo2ULAO3g6b5l3FHILyELBHY3d4YPNGl+y6htANvCtXaa20ENu/R9kdgrXGXUoyDAjNmXH1PFUv/9G5jiVkNVzpXM83zsGRl/HJT2kUdt9yQ778C5ikc3n5nrh82czNCFCZ+0jivOME9k9E1EFRRC8JwUe+fMZJ4gT/bFW6QwmeVxFSJx1ArtSJm9EWkIleLSPdYp5/Yp1gsIFlgL0oDluh4PJ++sZHwPOc5PHa7MpJHnyw2wfl22KJ/eIvdmv3rD2Mub+879w4oHKrjruyhhPCkvRsJwPyJ85UFMPxqAYm8leuXQag39H5SrKh/rK1wZxviIe+FqG3OOq+1uyU496id9EBu9xPmgnh935XgT2VvViPlV8DTPxXwvEjqZu7Xq+qqN2++diATc62tyD6PY3p2MK8wzFm2d1pq4uknihVPVSIoVOQyUAPlpikslBlLaZbvXP87X/p2sU+qD6b1KafO0Lb9QMkC3d43piLwRsOZM5rRwm1a4oOXin9jj3Yi1Avtm+ZlXHOhyrtEYGB2RN64n14VC+xdnpTBd7zsx6G/MHChw22Ql0FP+ilcCy8gtYPQ4y0fmXq0Td4SajXJeQbEvQxSHG02rGfOPOu32F/lfzWuJ3eblPuWIxJcMrvGo2vxEaGENzUrQWUIL2bszHVxtwivSsHfBUyxHXx7nidEni0XzhcK7flLI9Q3ivF8QhVjk04ytl78ywTAyRnrquOHueJmjfPOqy2OTIfEXEUJmKjSTyttwhCSErO4cYbFmDk7ZYGpLw814nQxlgDhXg2d0Rl7ezva4DnihNyZMVpEyL0y0oCuVU5OrdpWETpVQQOob73GY2WV04KYVcDDakeWyNdYBDU6rMipVOrcwNUpZ8jo6+HPWdPqQyTu+rokkjW0yRS1iw2DnogUNAf2QmwLh+O2kI6rrmsd43pDMPiPrbdwlpSl/AswKADfHMt8rnl26Umy/8aaBWkvuA0e3imm6b3oRBcWtKM1ZthbtTJ23RL/8HVzE6oK3/PVKXPsqLFB/X8d/l/ev/FE8I01KF1SyG4UiW4kwukHbxIBjkN4xsu1fuIGTDhZbUAkZLeQCkuLj3vjj2laDbKi7LyQBZzYgvPhaxdudG4ORlK/KJ9j0bkmVapUiwWkRMQivJ9Zyc8Xb+PHfesAlD/2QJPnir9N7O5YU6JifbvKdAv4A3c7rgaT8Xs5hgWUSpm918BN6s1aMtLbbXbPqrOsJ2VvPfC2jRkxc0NRGbev6OWq+/iMc0JdWWjTPfrOYg/aNCA2BGKIbAISlpKHTqNsJqMCqnbu66jeBb2fs9pyOfxtghy+IeTwBxsrQHNwwN2Y8F5DXI1GoW2LGsGBSQpjhfJ67lpcnzdR5tw7rvOks+sTL6oMGoYO1fMV6rrNBuBx/nfL0h1AGfgf29f2/FTA3QOWHpSilSXdHjmi2WkLRS5BB8rVbBQVx1d8H3+abm5lMplqiDQtAYFzit8l9OcwP0MwmBl22K2753GjYovM7eYw1cLzwTZMIiW8iYSf2tjvsSborLK9VdegLpBD0q6L48PgtF8+o+QfWLAsgFhKtOuOfw8B5HfbYJt/YH7GpGFMmQoRR8u/24r7i8HE46+XF1DAh+AkJYmfui+25+gV2ljijGQ+49ncP32sDzRa1zzoj/W6gq/RKqn/DapDV95JzCBBvdryOxbv0aarD0i60NQ1EvMGhI8TiPUaorI+q8uxBYEPrp09DsofJVQbpG6DfI5obbHYRdPjxMEabaVB1OD0bzds9JXRUFaj5cB0RH7x2qPbcwRI3dNZk7z5g9vZMu5K0PGae9b4GQyjlpvD50qaWpsQysD3nV2+zcEF5HLkId/117IcxQrB52NZ5oo/qSbT6lTYhvO7WkjTUf1W+pzjx8NEmZczONSSITtpegHkigRYVrxWqRXLJy1GOF0+eD2FJhgLeUo4NQ+1Ptwd03vVyiTOWqvu17xEnaSIrcH4qZrgVL2Q46hwR/94YzL1c7289zJTd7RIs98iBaYLFmrrzP+s0rnMSC8gjXRMkbHlfHlZCxwmPmDIsSqRN82Ut+ktZIRQ8o1CF/ZhZzDM8LB/XR7bOvbegy42UweuZVG9PWdZUgEibmmIGyUSxkQLnc0MkYSwrYrONss+RNPI904svGbh9jgCh75Mu3Si/YbZ8tx8mLXSxLVWymv28/XUwXmyRet08RC2kUI+GyfCeuaGizfa21EEz+ExpxC7D4jkVuExiOtldnl0R0nFKM+7xsaYPhiVK4i0OnH8zuKzziyFJCmkAS79XzmMZVhUbyTb4+PjOracDLiAUBE0w84vjOglgnQc52LJzHV2YUvVL6ZD63dLWL8EJRwxX7KNYrTJLYNKm5o5eVWTPk+KxW3VF1GceAYulAVOk7bXeu22OBNsfKEQRrGU+CdqmVkMQNE7xWfbkzLMMH+JSSkMju10yvpnDWd2WjIRLY+QsQx+kTuOyNvlsgp/Ulo3wzB7CMS8TmEdE1MrbLor6NpOQoBQNS/GgDhfa6D0IQ6ib8I34mZ1fvEe/80rIqzuI8P8G/XBJ6xua95zIuoih/cuSRXv7GjIlfL6X/rXJmjbSZjQwBhDWGNgV8CDCP/bj9nvQ+NPg0Kg9P1T9Wo/102M2ZGua+w8finsNaweN0yJO5za3lon2PKiZkAr43kto21TMt5PEbHJkMooVSCxAxUgCQjZjITiR10UTN16Qnmb5um+6dlM+ZGssYNTCTQpHpbIba46yVo8MlZ8D3MMWp4O4aMSW+TYFnmF6SZtXok0M4U3fuImGjsbFx1mveDGZik72dZi2d786OfoKNUnY6cZswhwINMa4/zO0khEtsmWc+YUvZC130FgET7UQyErwHT+6H5YYmz+bqy3wkdbJs3ZZLAk+1frwZKCNb2x0eQFyUhTmKFAlFgSoxmGGtXMtcZ+2+zdJ0ccM28b99ELVZniA/v55/aaf3DHsUH94c7+uHsRN/1ZXC3j7oyUhuwgaoDfk67gAChBGGuZmZba0ZJceQHr9Szy2TUX8DxNuDssQtWzkufKuR79hKkNPbYM6SddLdKs1L3dwsWPAY+NkFpOVCfz5Nxz/iY4QwtWIPs2WRYlVVLHUHRGEVz6mnUtX0m+4xr5zZfHjFqRLpI183VlF7hPGnA/xnqz1kKaL2uk2mMT+CO5MXHWlYNS81xmTrxHJ93TIcR2A0LhG4nIAmxetX4EybKrLZ/E3Vr/OxsOr0sA788B37C4Ejy3teYrZfAADRBVV+bTYdfz/kCLWCnB/wYZOF7L+wL2nGMdqy3oENEB+2o8TXwW/00TJzWL3sHcIhz2vX/zq4a2UtDv1iq5C/H00oo1IDklHowRGQsd/llINQf3ze0WMzZOuq6RM8/zVo/q56AzHuVGIPp3inIGUGRl2kDQkzrYrnuDdPe488Lwt9y6u5r7RYH8DnP7lFgqzluUiYCdk4+HWK16NEDqQAzZG80fVr7L7H+Pmzo9tVeecRXv7IDfaBAisfhFdwfqYNcXn3cZOpm6HNSYFHs3Pld+M87TUBbcxt+iAPQPnsDitUQFTXMExkqLR1YFhZbFX+KT1dICw4/ovXJLkHLM/JnoxVccf8W5/M17KD7LAzbz+28IGHoTyzUmbHlhQG5XyQjU03ltwSnxV3ji9EIcKu9Z3bJ/xoxpqw0Wmu4j33Z86TDUtz2P3EBh4tPPv0JL2dt279w3vpXsO4xbWGgIaoJBy50HO35XBLAox/D9j+RNG8rxDMP+B8W3gQZg1zX6mmYE0QwPXvgXA3jh/ENi70UdmCdw+E6fO4dJDg4m/HUQyXhv8dExFP3YhlbCJvcs2US+km6P+bdKTNeTAmQodbQ9oRSQbtzV4LTeeuS9JCw3HEVdwuU3vxDFnzd79oz8oyXD8kf66NOc5Yc5mt+f+JTdGi0zbRYtqNwzEmo6vYCMZxzeeXUMTouylIqbDp2tj3sMdGtNFtsW9KJRdi3VhWBIgoaUdHAh19R1c+5KUd5BSQ8jRy9rqbpqRnFCdcFO3FXvibjWUs2N9fLAoB1n8O3qdRxEt/cpi2Hv5lzknS5ye1ziOvVi5/FhPmwugSbC1YDVjeFA4ztm9zZzEKwwdnI+McPxDf6A085v6I2qKkZ5CzuoG96n6HhVCdSXFHPUAIr7VzMeeFt4pK099aP5AWCWBYvgV3qKiMFtodv5vn8DXx0G7EM29q21whaO3lMjs8ttFtJpvd7gKykTsHM6pT3/GaHrnYahfiKe2yWFvgFSAjf9G+Ayy+7lV2LtrAnT7WTQtbeXZT9Ik23fGeFmWq6fhR7M+lbmHR3LMZLrrqIc/Gaa3RAHm1OBQIvE4ewxnkK0kn6tHXXD6U3CnMP7sr6jGI0bC5YuXzL/TXuZBMSptgxHeYY/2V+FlWkaAgf4uOORwW/AXCrzxjvkQqPTdjnrC0Uv+V0BQeZE7lgJO65suwSZbGSNzQKs8Qp2q2WxK+vs2O25LJFeFrnwodkRuIUWSz1+RSAOmlaUFmBZjPdtTb4i6aeJ3FrCHArQnk2rQo/kKJfcUYn8qi9EcEjZYxIqBr41dNeGZ0aJcUI4eQP0wlVGqFKLAy+WST+y/0k8opFWfOFdoaXORD776OMCtcQylHqgK1cIwaPnxYlDhZ4PSkX+UxvZLyjlIhxaAXf+OCmY4zzL/27/LvT4fMSL7keW1Ua9q5fQSIntdG3oOPt/kwml2wbwgjg3fTrVLajCgRa2jThjbPQAaAiqOTGC67Kxl3/tZiGsP3SfLYc6JOUEf4OuoHnBvYAaXqYnzGnxQ9DwFthM7lUNq2NRnWrEAxmuXrcaCjJExGVWiBOWoEdq8VkV3oRGIVzRvqw6O/Wgal3UjhPCfL2BnRdafmrDeZ9ar+K2/5P71xowgymjrFsHtm93tUjf5kw8EKtyb6h7SCJTCRmuIGe8hzZKaSgDOKnLNMlTHK/OcDcvZpLDdtyBf0BE0Vj25oE12lSNJWCnOGaLcMe1HatflPDFhR36gd28eWJVTRTev9o2daPLu3Z0vRN0KoNav9FIu9fdyltaH7QIYuW8hKOSlh1jTzgFpVaIXMnFHdPXhNPdDaIluXxplhy3UvS0n2U2xSzu0c1YYsHUTPl1NuX8/OOhXmIAQWZ+7nBa/vReZzgy9QTtuVpb+JWCuaKDFfnud/dt1lY0Q2/ItS9MYDvhc2tP9PqnVjwLeOiDBPupf9P34ezgrvfXzfJu3FpJOKuHW5lYLXKC/98gwZ409pqEBMG/hBpbVGOKhE1TeDZDJBH5JtUC/NDVWThVnM24PglS0iq6TuabSIgmFPrUIJRirD8pA4fE+HhjD572gl720Pw7qc8hkcdgVVbZq2CNi3Qtsp3r589jN4YHpIN0a48alCjoIZ083TIbrB0AzHFB/UU6f1QN6qoyAo7BNpUAqt4K1sAXevC/5XavXxE+TkJ/hRIss1XYgRFBve8xyGZ8wmdsU/2QWafPD+bR83dxeg9Q1FazNDGQDT1pQJXbeQd+RinM2CjzPi6xo7F7EHlU7rgXfZxpLEVgkSsBFZz5v4B92HLTkKxZhN3eg6wX8d9+FbfGrPn6TjqExPy4YyXpq6FpX1A4OQOQ+5sIDBqcWnO1zmE58NMErqaawiVNBHTQEU2Y1q4XAbHbQck2N++H0HXsjA2B4WbLx2O4PV0R7y839NVLF0HzDOBcWPRn0vGs7lu9d+54C//HdtmqUbsYOTQVHm4coTK4t/4xl0aLXStxvULwVfhl1Pj4aerTzkUYj9LixizAq2AFGM3C0UQQBwlKBk9sodK8GCoqnJ3Q23gNXatnlNi84LBQXFRIW7NVmVtIfU0KZ5Bw38CKp9gaF4qulDqyZ6x8TiY6ynrlVqv2mtAPD+56Vhq+L8MSqhQX0byl3UTyf29BmVDr6wKCH0xiGa/I6YJ0aRiSznEswsZ9wb+0wyOTwuRfCNoTvwlcXO6e5QVU3xGrHzDWEL0bz5yraDM4l8VVN+43m2lTT6uC38cj3Q/qq/288E/HLHTdQbfKQwSyc7jpylE2X5RVtYQg/IAovz/VtxgJASn7XedJW4VM23qC92Wbgk/gTO+sRP58oZtDRyBdoYNscyQtH5p2SDlisx14BZUT8or+6CE+YrX8ph0L3wHxPzBVJ2H8QrSOxuvYME2Fjy9BOFtdQMP3HPMalGI0d9UAp8UBTcIc2wmgaoZqvWEB7bypgKMS1RaNS7eV616SMA47TLRglbB2o5KqC4r5zoI44ND/QExIDB1A1tAVd3k+iXeuIGQoew4wgpf2ei15o17ltAQ7MxKTrJWzGR73fH6eCgiGXvCMLgJgWAKOOKDs/8qHIg6QffXNERG3Dw77WHLSZs9skvhv7giHMANetCx9ri59sGZvd1ubKAHIsu02ohnelThXfHeBca1FPMU+pHUjGWZRww1r018o4jKa6biYgmNwD85unuSuqDdM7GXkL7Xpu31tb/YH3dvHqG/McdP3ZuiRNWyO6ILdBuuS01MUL/9gI5EqoemDLugSofmld+rtPDHHp+d1/EuLM7ZW6l3Y0DS0KszACz963HFFTjXgMdgyXYLLXPU+MH2KHos8l79U4o8z/Q9SMUIMFbwyeO8fLAJdjs/Pq41UvjBHazt/+I1vqb7rb0IxLC0gYQ0SIf/4zEpFC0kvm816nQkNeAP75exBY525aIMzffqAZti5PA5TGLRxUWDGf5zOmhUa0WfDku8DHB9o5C3PAmzI5wcguYNaAls+LDmpSh/RKOk9JNaBt558fxT+ODTEPErFseKX2Xgw5b3xWbgbisMNaAhjKv4gyXE/tW5WHc9RtddjHk3b6TI0I8pLtSZoJ5DGBXbF0FISWf0tWYGVObwP66PAcKYYG1D49D4lV7VQVRdoN+JuD9yUVTMr21RL9XDMmdibqHPdQ52uU292NW2e7z1jQ/FcotPKqWOJio1TTILngwT0fdL/w2To+XWYXfas64/4I6auMmVLH/DzI6grTkcd28X4XhrvtTcj/gMfH0DHoPh49p+NvjHmYoRCUtrtFRfw5xUkryFKbgUfceNvh5uiZtrP1+oO7H7FOyIYD996F9YkwZ3KDU/sg+K6xQu2Y3sFGwo2YoObo2IRoUDj1CivXuADp2maXqZ2WL7zhAJfR/bIp3QY5Rr/lMrlhQ3ApDf98n6WEdjcHx1oOUtEGMb67TZR8uJQaLF29phbkLvC5+2IKMfDoAGMuiZUx3zKfWfFaUi3Lqu7uInZTdCQSVRu+/wVt7U+EoTf+Iwb+PHzsyDfLcPS1cfmn/mvMuebi11wxMbweicolrkB507D1GM/V/lS7qjWKib+vBN2F+7Ew9J4nuZAfBFXq931NE7ABsQQPFkxy4c8K3iVGYneKwcvJ9X6Mpi3XdEpUrKurBsP9Owt1nMPeOjVlbaYp3bdH7MrOg4A61amfFY36Ho1jvGdLMGwJLbLYBSdu5zKWeMJRS9BjXmCv6M+TEVWCVdH+IIywi/qPk4xQIb2FBQ491exuHL1xxKUN6BP6O8i8SXxGYKFJ42Z6d7TPjHigy//xrzOS8E+oi3kno+qtjUzqKK9H0ChjmVmozc0r0mGld5n1abdbqgn4JYfuLsnO5lRLcEEXbgSppVmh53DL85ByGcAHG2CWMK4V0Rki+o6i7rPC46yMSWTkR5SBhDB094TejRmpHda5b9bEOJQGREwr+j+UjSC7wY+2VUHsNH3dtppt3HiEqRNf2Rg/vKqLgVsFkXF52BkCzSD6LodYaMOH+iUbCsKlzTnnUnu9RbIVfb5yg4Ikjg5s7koig/OQy8o+KGfEFWBUlYBHC1Iil2okHyQBYeqLHCGr/0zCkRPDo++gP9zaVbQBjYKWBrOmprZ5VAn5ynsjwo0K/05VuVJSZ0/ezaTSRKJY2q2rodtA2tWVPHeRLLiwuW9BKB/KDPAQIWUA0aHlO6NOFCOuX2T00ALVZaeQutO3pZFnuu55gSmsVHZQjFRZCMipKKBOuaYoiufxFNKhvTXfELCaOlNIjh0vVkRAFOerw+6oTxvDD3nGikX9NXvV1ZMcnC2BE9GzI/eXqUAKZuIKDHD8hSOKkMwAkvrNxF2yXAZCqjSWd9METCYz6sWBSQjIpL7OxhlMKYJqa8RzfP1Hogt1W55rPo6iDjJym3dGd5yl1odtGGl6FxARwLcWBGw4xJt2XSiY4Kx5cgMrBf0T+hW3TsA3iA7q/muQ5d4G5Smiv/Ea1vvNspQJPKsySiZRIQNLPVZ8lXI+iVX8oiCAU93yv+n5e/4h9tyEjQ1UVH7E412PjPcuZPjuwR2lyuW6r5uYs6MRvyS60l8H9HMR3xFITo74m0BEYFvIEvA6Gb0xZtQFmxwKz0THo8/7LcJKqy/vqTu/ivh+ZPJkdm13TSOP5LzyM63bCU2MObG+9+IaaQsYCm/r1ACrkMNoKqkrD5XXUwxOIkJkXTKlrH+xQC+ZarVI1jXFLr5x2sPpJyGK6/6B7pOB/cWSpNNm7sYl0LVCMU4RXEfjiPdNOvKpIsK+cWwx0BhohfYgHdLry9vuEg+dOuJ3Z+dNkWXq8IspOzbBsVCrl1Wr36v/kUZvt7zkRXEL0kQ1be8yA4JCXTRHi6TJU3Iz2COsNZ+84qsg4bZBZiXy4WvrkOyQxa3O186Cfc9K6KxxLVQh8lH8+UFVxwNBoTiaJ98YsrB76O6HahiwjuoCBx5ItzNw7dVQu50nkppMqBmo0ZwEF18XNveDiVGFfJr7+EA+FHkk/uayPMtmlFmMPIE63KrF0s3R49uoA472Nwgb/TWhirrA1i0od7lMS7uHOShoBJMdnyfddMZxoWmutdzNBOAqE9xRc3K1cSpHBaqYScMr/2WoTioxlnV/tsmIf2Bba7xPQihiq7B4QKE19iw6xAowfEvl1hdaX0F2g6n7DZeb2wVHxWyCq0+/+TSN2lLEK+uBf+XORhQWvX4WL5fjlluBADS8eGBhfq55Y5e76MErRkgqM8zk1E5V3EjgrMGZKg207JjJl49NVkCUGYoxIqucpYlASkEFWmAz5ajJgVKL+n5VAPW+kHhasf7/xS+fkSmlMdNJx2gw2jx7E0ux7g7+7/Emlc0oM/jmbn4ToxCLpGVzjAkGslSL3QQ/0pXIqozluIAI0QFVTkzqZqXXPtvv2J6cG5oSlqk+tr8KiQ/BelZKPtbzZuGhA5hrwF4MEJG903axDSDG1nvW36GtDud0YsuQZawZgpu0v8eKB6Kx4/aAGZ28ZdfMz7az977PpjFfGr7M3/QEvWQ9u9GXZgh30ULLn58pUdQ8BpOBztELG22112gZVL7Dc1s4AAPNqhZWC2uFAhMCqammFQBgaU5xvgOxUOo+mE46Bh9bdf2h60sbcyf6JTdD5AFu0UV1GshQ2Ol4UmGace+VjCttwYQD7RJYsiNUqe+Xp15TbhDLciIejs6dF1X7S/KjvTo75r18954u7OFTbiV5yI/0o3fd/5BNOYHUioBrPTL5s7PAX/k4tyzWgMKjbzVI70rX9JIiZy9VXH6yiukDjr+gmHodwCMvCO3ARO8YT5LEelQuPLkT0yvCFfb68QCBcKEdjSlTL4d0sKnSCMCCEn2a4A6PT/HIeO0JXoAX6HMNTH5f8xZ13vEcsIl5tmrYV+HRn7B/ZOpjKjBPnu8JhZKXe38qw9P7Zrze7x8frGdrKlkcJjeAeg3iu/ttiw+YeYy64dx0AOfpr3LoRVn5OHP7OjquutLj+oextJYg8m8hyHkQPul25piiOQxpBxto94q903d+xwkOfMbSPoQxCi5uaEgmpMOz3ioZ4ct+Df24kg9riafTflhzZKtwrI96ytWRUjbvC/RkqiKpVOPOB4nTSTqYw9T50BpdUAUn3vdHMlxDtYL4D3Xat1nafneXKi7p0kfomzvJckA+DnyMCEmU4x1WxmP82pO4DGEe6t9TuvUekZeUb5z0lT4MIDRq/Ld+b+M754lQoc1yxnMdwsEGhUUD/RCb+oNffSv2/Iox8d1FRhF4iZ5u03R7C4Sjiti9sMA8GP3mbS2Yxf2C5FcbYlbr+rMV4VMsQBbuqOayK1+TO0+KF6/yCsCMg5Z5GdwUepkBbYIX9SEQtcDquN6YpmgOWC5d2U12It2dPEuL6HTrP8JL7UM8tt3KrU8jnYCC7oUIgimScf0kTFJNsVLE8cTQ8NtP35/iSmjkbVGG0qVHNnYJBw7Wk1KrknNaJlSYMCEQ+VVboJcyoOHGQninu0bFKMiXta/VRjL2vrE0UB9LefQn3SFFhNXn7mvV+47pY2B215kwQQ6guwVXjHNp+U3Ke+ei7OK9vVm8CSUfriadOqerGNnMIlkjVhjaPx4sTBYiJUQzuGsxul+nSr9nxjgozb0MGh+V3LUSZp4Xv9u9L6+bZPCqpXDeR5oVy7hTtAEKIQeti8V/CA7m7AtVje9BtDAaBbixpOcSjUUtvbDCyfUqX6+KxZ4/aZGpwiSYNBuIMPxI949FJe/pn+wq62ww/oMCOboc7eXXmRffxdu9naCEXaLvx7o49yXKqL0jLu+r+REgJf3nNIR/iT6ugTKSbdhoWRJD1hHkO0q4e0PiDiWMftJLBKRnWtS36xbWPTteeL4FpUDbC5tF9+vXH4tfDJiyOdYW7ApEjK5YpTPCyw/dgbL3AHqaWkOvOYsSWEVJulaP2h8m5IPHXWb66bnxqY0AgpEyLqsp4RJEXuqxlsVslQLuI68HXPm7fYYOShZoO1xqKG21ci/BAY9+DUK7WPWnFOVwLW24a1k5cUPD4Fg+gUUN3PecUrG3ckxRlIwbCYA3UntgiXyO0dbYRJa2YKl1/snd0TO9z26B+w6/OG0CsgdpHX0uI8aAKj1Bs9xMpR0g4f0ouhJOl+f5JayRzYRSwD3z2egQkMgQzvrMpTf+UquhxJf7s3ac+H5fQGHXDH0ugeUpPbecKKzkLdyLoImBkiuXCQoGV8luNPsrJT55IVEylCDZgqmD36ra4lLXa7qAt5icn0OYbGhTvfHnEzqfkIcNroYF2hIwHnBGKQsokneWY3i2CTU0eZGywzv/ERZxa20skkiA6JQhc1dYdeRaPaebmGCP89LlWNPp/5qzBjF1OlIulST2SPem+cK1rSrl4uhDx8rILRy8ggt+u6M3yrcGZmytFjj38pzk9nSZO6NAGygVnkveFxfbP9wWMZ+B6DPaQnNxa7GV3btLvctevidMvA9r+cMUpSFhiR6lUU1L6izvPOprRicbcyqJXbDGlcN33gAgZB/4WmVa8UpdOjbXp9Se0gCdnPdHszu/cCFOrZsi0xdOVEbixA6AS0EaQ90FZZ7Izyta+oYKOupj6r6R5on9091ea9JQO65y5a9fIfdEd9ExRwYYNtJsAw6FCO6gzlyXxWVsIzWPEoNg31wbGXHD+6jRJkmLQwGK1uF/bfW/HOErh4sG711kidDuzuwOuLTziaOFm6im4TNnEioYL1D9H5hQBltQ9LKeVr4mWWKaj7j/OJJfGoMU/DrwUgPz6KAfzILRguX50OHFZmvXLOLtjiARpj7U5upYLyLWAi51f/Gz9+Th1Qb/OIW5+HHCCFNOaa2fHMyCfFtnvn/lBVQV52F5sLEYPL55ynLj4rtQv4M6ekAunpdrOGqBHb7q63qDhYPap7RVoKqg5I6i6t5Q2sAcePcmiJRwQh9eT+c/8XJiWwRj1QtmaBStMfjRpB4AGy68Pxz+xV0H4lI8/iv3g/GJgqaQqUJ8O51OPvg0cTqDOLoy2p+sixqR8RobEn7AJVBWrWqSGO7oKUBx6a3/H3VfjpeYjaBhGxzfKmYeLE7mQb8HsUIoQe42HG+b2flruIYxDCQk92D+9dZlACE84ldT8pr5/VpFk9/zNRhEo9Mtk66Lrmw+NcBxCQkWep7dJcWEJDFtIezATdAWHy98jA5jOL0m/AeBNvl3pyQ2hO7YHK7arzOwudDvtLhz6aPOS/pyYPWfUwtAXXycvUttpzLGcQNys1GkUkcGNiAu+wQdAwJE0Si87C12Odlcu7npvZNkVOj/BOneK3JkVKbyD4jHq64jIKpoH7CLmzABbYi50iNpNXuYysKeQY+w8BVaHbVFiOf7Z07LlHKxzLeTDtA4kpC0mzTUCOSD0TavLDX1KSDNle7to4leIO+OvZSpArLY1EHboUeB78jkfxYw0Mn1Ve+nKvrGUlVbohIRe4GAX5BaU2ar/UWoCvzlwbQR+dvo293YSjAeDOlRWKZizz+V+nwlerKJlGOiT6P4P6ydV/biJ3h9B1jFondxolx5ClhUaW0J2rEun/4ZzP2Sp8k7NxjrciSxCLNZd9iBB5xd2Ql/NCIys7OpMB7mx5SZMGut7iwm9iSyWZ8gKzidDzSpKE8DdVAHxTKHCErXgusnlSFtCWqo0SAl3Kn+rz49WBR/b62s2ke3tGde9X6FcY/YbaNCvE4b78nOSnXRwd6cPov+IRi710p16Ra2mccItlSCMk+0Jai6PHInYKOLYSyDA/N1r0c4v5wdGPMgmfdNr93Z/OU21T9aRxo/BwJtzDXflSKhzbQnYQHfhryywtoZ7CDEPoE/wu+HTdm1SNfjdHBDAsQq3PFuDu3VF2vCL0kH+HSGAA+9OHunGT11iloSlOGGuXxrZkAicAWzEnE2iCaCyHg1g5lYOl5n4nfOJQ5UrqmMstCcnX66NwRxRYiIiAve+yVEkB9a+NvEIXmjT8L/SqnlBRxpc1rPRS9c7vbp/ywZYPpcc+tr1Th8EqdDfzD/LxOEwShFkE0+sYKXOcTvTUbdNXY13Nq1oLLrTmOAMj8bdhaT4js1MfIcb8YQaO/qRtzl1W0uDOmr+LarsZu2gTYub3Lq54PHrrSuSrrDxqYNiohCgx0oMBgokr+W+VKMDGDUYsZFafxxKnMC5ARo+hzy5XRs/p/Cz7Kxngvl61jKtSsi/OePhl9mC4PBeWAC7PHJb4dNA9OCPmc13r++lIPEmbPhKEErk6p1A9YhriIAh2aiarcsflaGkghTJHRR8+pXhHKrRs4FQiLxKhIhrCd9ank6doBzxS4v/BO4+yN15H0pH5pNxY1pxFGY+IsTMhTbHoBtvnRKecUZ2Foq0IolD4cM67xGiDG25cgTmNggnymkKbwEUd4HwZL8bcmFi4mlSkvsfvdZmNCVStqkEQ2xYtq3b8qOnD6vuSRhVwUOzB2rplMxq7wmMzDk9pZDmbanjtOkLObCujU/yOqFKUcZOfxO8/e1H3M2AlhSEM5Akr8fZnNxBGiQAfp3WSegXUrcrvf8bAoNmVHl614vNnufQ3+SbAMKXtiTFBgfKN+tv95NlN3iTOKhwfgiKVh7nXA0pFCty3tzfuPZtjnhvSP8kc2CKjLiOFontO6QZuFnuedHt+qd/T1zndJRKfHsyWevbpwUvikWdphTIZcTeFNUr60rJNBLeyjgT/kc/WNGGNicgt+T5hkhZiVS7nzEU22hu0yRmXMDOp/ptqXwYRWxNwPSE/Tg056xxBJBxN74OZh2AiaPCsxhZkuXXtxScZPzHCC7QirstFj394iPZE16X0TSUowo29/G3I1YaHOPpvXdHO8RlW4RnSQm8fj+uxN2iKYDIXtzDZyOC1JEvYnKIZnm4BmpiRjFsgigevyAjByqgcY5rXMJrczWA53nEMhv8E+Msz2BrRvqPOuRsdVMRWAaYGEScqq+SAIen8mZFnnVVk7gcxOtT5Noy0nXe2WUF5ChCXfeH3PQHjI8X8l1Zh715VfSuwlShg5eprmg70XDv6aggQsrLFDKL8f+QE5NRk5oFN99KSx8rkcq25g8W1y5KOZORWpPYFTrgQhMSa2Y+kBg2vizZXVsEUFR+A5EkopAjNyLCGsM7u69KQ6SQndH0WPB96YU4t3jUjDnKo+FqWFF1KOpmWaMq1DH3KykRdYtcyfxjSAxn7R8OkU9VMi+mugGg7ROAcekvOS1kzLhRgcTJZbk1ruINFhOrLR6fWEzY2Tpg1TtogzV3ghFMrs+v3TKkgghPoswqoLHrR/R4H/oF68m6x60Fw2N+i4bWUHonnw1DVI2gLrWVl+I6FAnTWDepJCWWIdFXeJvtccccL6WJqTBpQ+s2qrWvmzLaRUoP6p+LaxA6GdmcJ6b9PsIAdHvOuC4krpihfi3lphH6DslsmVGkXSfPIwL8YzpFoWTBGqZ5afJ5F5dLfBdcZNNxT3WzBRnMYp3O86rXSrg1E2qaVUI1wW2oCY+Yt52m+9MgAZ0UL+nrYRc83i2uf/qxE5h8Feb0TAHAp7yDCEYc7ZKr6VNFV4Nht8TJPX75QbNIJ5U/c2qwFfNEbxnBXBPBxVfnWjLtWwun7gzG4TBeIKyPsGO43Xt2fCfd16zXGFEbdoWXEx0YDnB/spmS7CbcK6Tto29Ekz48HZMiYP+2J57t9tTmaXF3oVWUYr5cAkt8URPoXd91eMPyJAJBiAmKCQ+efF+w+WF5Al5iQfe8oDURy5pLKo3L1WshcHVkxhe/AZi+TIyQgo05c3USR4UumMdCvXJpZCyTbs9rpitFeVUHmUT6AmfIzI/9xHIi7xYzSxpM8l5FM5Muwvagv50GqnOfl5UIgIgBidKbzEi8XGnTWq2drRkbNFFNJEbHFTCDpybb/SxWkaQ31R75MVYWGbIGwsLZV6elinYQhQWTKDmd/jRRu6pr4QrveELPQAWxjHUcoYK0pJ+pfmK3N/LCvafzSOFjr49MN6+wVqyY4f7Jt1ijfH1qEdccje24YBghjtpWQZv0DvNCcFdyRo8+mzCnRX7zYpD8WbDkg/OdRbzCRCsOMfffKV3fj3JexY7cDZrY6ppS9WLJ9k8ZNJo1Qb234zo4ixfopHhoi/MYNMWjoz723K+Ct9lO2SaMUU8H+GC/A5WNuKxcJfd0cuKEn/LH4YKZdB8evLGSzjPN8fTLrRpI2lNvDnBOn/cGEZ+l+StN0unQ1+nnccBeCFQUpK0RihQiUHTAZl/uYyzzh8HEOb7c5LTQ0VH4fQjp1gFvGUezZT4GYe95lBUPPf29AdZO4rf0M4etiZd7sdrq6gHdgpc98BTL4NcYQGzjR/lm5kIAlWlCRD77wLoYL8Qejh2ov48K+Ji6Gl+TFSFnLN54ICWnqjcRY2C1nYt0bMp9eYwpIxyT8qm6fOcaON9ZVdjwfWVpCS/DYQfzy0ErLku15Mqs7XVhwP9TrhftsiE8ojljxfb0mTzUjtdyr8ezSseoWwC5IZB/BXrfqUPjWBqXi85mUBeV0s3/XbqQ/gW+ErjuQWSsKE+M+WIMSPCGSYXJdqvmy6bYUMd6yLdsAq79SML7jU1+zY8fALz/BTsB0d/ggwkSOnRkqz6kLNhr9iEsx0OY79mBQb9CokTvBcUX27KYFgmJAj4n8RLDYvhREarf+6EA79Ghbb4RLA4rvsv9iq/thW+/QrryzWOmVKDVMkAs0VN6VdyboTRvp51G6ApjN1SKyAyeMTEID6euSKvLSXdPb5Kr2fEFiAozW9EPMmVwI+unpEOG973bpJ3T62ZhDK2k+4+7iDs133x6fh0wqavzJ9LY4Kumxsme3fZpbRCT6AEdjNQZf9S7IEm2MJYRqitUyThVvP/FPlpLQwemH2Ke19+Y30t8eKYoZFcJhuBdmD0FE+9Tjyb3DNTk7zQfIdEUZCZSXfntnmS4WTPJhExaRi9hAopk1X1AkeAmnEVzXipdl5fb7FmBzgld+BUS8gKDPMlGWlNUSY8TZcQGcTNLf1GTYAy46ZlqrY/m8vxmJXkWzPDqmWpNXe387/K+AskxBHED5czqyzsJmnMGNERBeDJGvKIg4lKM4ieLPTb/UeDsR/vGbw/AfWDw8udTxgJz/myqoZl0lWQ7xD9Gd40KWy0I6jc5Y2wbzTTa8MT9LbsIvstkabX0FrWKuXcgMUoLm/r0ioT8pmzSKyfDLq+U+GdMWtfeP7g77NvG8qndnCwwAQWdg9USqW0Uvc5OL+7+nWOvdOEbaO6W/3L9mMGs/ibDcCGR0UQcffT7/4BuIOwqhk2S1MOjcofqjihGv0zwN04Kyod6ic0Mac2dBU2/SZTvTN15LQg48SEcqUb0hffsb0T1C7KWCllLaetdVLDMKLg0M3D1fByeh9T/vpYyBTb6kYMeTA6yy+WmC29Igl+bw6aY3Kuc55PhU1Hb8E2mcGvfx2pHwhgRx6lzFV9NGA0ok6qA8HgWy/bG6WzptG2zi/jjsjsHeEgTh85UGVoIhvK5PLEWaXUmPX1JG4GKVwRfvDWoIW/GXBDRmsLMWqPGXudOvCHSJJp6gpXUX/JhaMg9dYpvn1iuhtRSLB3zgcPzedx9F3cmXdYxtM8uWPN/QvUvXnvhOokVrHahAJdHmu8usdkxUjrA0Tw4adeobx10/ihvzdQVlty3McbeFC+C0/tWPg440wj6LskkimQwECryWPOrxsZ2TKA9hLPYL5lzUXv8Hjd3ZZyj2B1za4uocFbj73aGPkCj2knnfSiD9GahHtc/+ulwzG8zmdpvyHTACMevyAefL0GsxDLePttrEilLgAtwXxNlItvy7kH4QH5/kj16hPJcLl2UfKcz+1hNkf7XJP117nv6oK4Cap2jAzPtco8zc8AMCJkNyPwKgCOE3l6wtab+Dvaks8wg85sehGxVZShdYFGOoJRcYyjjIl+/hBoN5dqJTMp3gVk2Wt1lUchW/7jgbCcr5sxDGtgpLWolxXxztfUM284tckczM/CyH/JDgNZ5Nz1ixbAEy1QrvhGypBidtZ1r/7bDrDc/Kmc3TvGUR1BSa+KzcNW2zFqxd+UjrX9G2A5IpDB7fHCtp4PdVfgVDeTK8CzquCeSBfgQDtY9Hk4v2wDQJ8tltZrxd8tDUcGIkdSsEmWVMiwrwW9PaMVl68Yq0QChwBXHOTDQv9/PrEPsfV6yusKUjUu1aFdT/OfdA9MO5MXIGVY1Um8RiMiSjbxA0fQuKd9EPHDdJGEPcPbvN3ccf7Z+2H+tR4NmSmLlCPlGodoyoi3Co43ptnsadOkCf59kTNHbu5ju1+etbMfU7iBoAfnDspkx/5ThhlFajrAr7a5vRyXMOTYbwP9Dlkm22NcomYSj7WOvKNHp9TLX25BDBlplKumjJOXhhYz5ekegMi01gvajlm89T+8Siha3bGkoV5LgU8WgBn5RMGO8od5GIUEvZ5C949/YQzDEuTe/q50G4eh5qrkTV/Ns7sZG8g1n3mRLEvjTE4vOwyMoqze+oozpwxa7CEtEKeKssdXPW+w0aYRrsSvx5K7chYAlKMZxdP8+KJDiOXnoUfLt5VrarKGRPj4QoTuYdM0lmFrT1Q+8bLZtNrZVWpqqONq9OO6aF4lVBMD5k4Y5kVW+MzojZw+WakFseVRsjG4RcyMp/uRYn235YAc6cFaZ3JkUzV+GP63rSl9yj78u9oOtERbgh64fnYZvmNP+nJDwqv8L30Q4H4vT4C+PNUg8M5zxSoklEq5husSxHuOm+LatuAbhaipi8ovwgKtJ3ZyRghdFIcChoFTXH7gF2m6DACtI4OOWIMB6BI2jH2XkTb+9xDeH51yl1bN/+d+TXeT5+dNnqf9/pTOPhXTubBMUT4dj4y6wdGUv8txf1xsLMKdxmrobToBzYc6+aBPYX0tlosLl1D+h+rikDVO/Xv+mwnZbDu9to32c2IIbCnZQie4kqI1QZQxOo4aW1Yo46ZcGoEV1diycVAbpdlXZRNJ23o8nLcsVK6AE/k09fTBG0znLpMzjkP7LkPSazaikTQKaKcML7Rd5DDXBTFDIQOg7piViV2KY5TTASq8Vmfew0Cf9asZr0xnSGdl1BwhYCC65JOG9M+ptyvjJlG4xYIObSrmYcubDwBtzCWSxEozlP5VOMavke/SSUkAGZfMxOtqBfKcj6OrDP12muTw3HN50dNKukpgheYc5wfL9oBgqho28SEbY/eWdddbYQwY9+c/Nu7T4kbpRaSj4JBp150yTPsZOMFyxtWLJaG8fdT698ktUggPETETrHQFft5mjNNkI1qQOeP/OPyvPSDEzxcY/Xp2ZrIa3ryYmLpDX51OB4Ccc8jbx6gGpZN/barhBFCRQzyqnYJcTqfDAAx85zJ/jTiOrLF9AyAqEMvGeGXApSSGgpeqTZI4hT19NzxJU2JEAftl3TLm7Wo4vwkbvc5JpjtLParbmV8BWXtnUPOAa1Y/Q3CE7WiipdDElSz3yobnqAOdBck3Ci3jhD4NWlx1UH6DsK5vtM2cLEc52z6Mu+FRbFF6iEWdYRQW8BZ6KAgapRBk3sjX7pc2pjXW4puL4MWWzu+x63mfCsPiiVNvg26bw1cfn5pNmtF8GY3hZGLrrwPykwMgzlrA1Ip6M3MezKO+cbwiTTSTcX6tsH32lNdR0aQGzJ/spbpOlg7jV99/wcgxejtap6/nsyYVtu6SMiRTX9fMqJAZGtj0DJUxWxFPyJTY4HQUxNf3VacuN1nmSrOpeE8kp1zM+TmIxbp3JHvAweBDzErfrzQ4HI0vOoa/bIAleLCwxeKH+Gs7hAHk7D3EhM2hOeNhl1UyTCktlFvzAp6n20fQ2bGIeaZl67ryc+ABziFBUiCz+nB4Ehuj1Gbt8kgJNd7UyT2eG8cZwgbWJFzq5PXY2t3BL9rnzm9I1TzYc+bxWUG+OWiS6TWnJi8J8fk+hDCdDMpJhVw87St7aSCwpX0k4r49tXN/iPWOYye8Z576gO/91iBMEl4bo8fUR1fIRE8OKBnEWD3HRl50Qbl8aYTAM+UMzis0HfAgCUW/KxGGOxQjumexD09CqNnFy+C4nWtLYlSWj1s+AlyXlCm24t9kA+DfJ4iR5m4z2PR4Zr5323N0lPVGToAgLIYgMoxAhyTtiFxd8kB5b4dWpj9I0omySH84lyAqyY1ah1BIC5xO7wueXbaLwqOniHCYPRFazEfFfd92YEqyTFXqmkR/bYn13L/vOB8fwc1WUItiMyuQpASlKz7HctCOlupAoKc0TBCDUT+/M2KZezNoOYDeofIi26mAp0HlJURv/NXPSJ9tMNBhBSZA6QDagZAgk/8NOGvlhlXqfuHwKXtPS164gfbubii3qGDQ6Mm36iY6y43R9QwJyjgd1/4wZci/Gdyjj67pvMSMDmbXZEYkaYTdZEqrsDH55LGbY03qBZ7uVm3wVybhPtXjmibLeF7h532BrQLK0YPrB4F8Cm1ZelITTX6n9NNfsYC6J8NTgZXHdFJQSJj2PjJNvnrS693M7gw07wCr0jnsFhnUqHmP4AEECu/AgvCEqM65sW1l7mptWdDSfL0D0URb2BoIghly8sAv9Thn6b0W+PzPSMm+UdXn7Hd2pu97Es5HfvyQqzhE2SV5QyEoMQzOguaFmcVEhqgQJ6m4xkETv9mp1ZatlJTE0dLRADTmU9u3ZoZ+CbhaOwKERXnZs5oGjwqhLMVSuHmDY4DyLEpF1TAo64fqqpfFpMUQcJvSJloq4C8B5uthPYPb52YpgQGJ8AlAyOLyW3sikVAyQve38pcF7ZQeKWDeDP3aFHYwjB8rQNKk0g159QbmPCUhQAeKndl2MrbjT0fvS9QB1GTEVbzGJsjNnVhpTDlcZHEj9KF5emgS3k6TgHfAbB8WBwsOXM5/eisDISxYmVe3oI1jj9eY+Xy/+X7L5aDWM1wrgSkRPza9qJj5lkFpLiy04TBvZx/kVzbbB7MtkfJ6XtsUB9RHR3Re5cGuxBjL+4nF1+IXqDC32a8rLFuLuA1mYSJOxCFGTh38lRkHH2txoL1U/rxEbU6YOCIfRjS1lyTmVk2SRwqy9c/SXmpfsnfOatzCU+rXGLajEjIrq9cmAxaceitW84PAgWRl434yYS80dJgkqfwGx8AYwBSUJ0/f7Cd2dGhtyXz+QWXMWiegofqISQ8qYrrO3FMRBS2St5py6huSIDkfYi6RhDkPPnn5ma8MRMQ6Se+VJN8inbVrq0MCHawGGPO23ZFd22MsVnJWfkVa6T54jNtdDdw1GYGM0DOWSSW1HFiXPiahT674eOrgaxZKTIDbLP3gUN6Au119SDlR6SfBT5ieddnNJiwKNvb6gzrhsOYDugGTGhZylLZ128HN2kDU5i6pZ/GobgRDrQ1sdhqkzYhfzg+o7lwtRulqIjYwtc/N2glNuX7fHsIJdH0Eaq/cVhoz98pcxvmzB6Nuxaaow9568OelgAN5zs3ZdjwGdaEIzW5DRhwQvdNacPuLjeGx1U0rDaf9f32+E5PU5ZFkaNuPW0Rk52UiSh4+2vQeXtS8owtoKXyWiO9r+WVczJVDwTiUhJSydgOqCtVfnBLlq/FRR4ga4g71jNhWxPEym+qukSk/J3k2nS3pFYpZ94odWCD7jqmRinwH2c53NtIKxijtZOSM/i5cEGAjkgwkuamPeUbxRLNRMkP6hr2ZvqH1M5Hw/9aD2jfAhwQVxL7CSh05WeyNr0dlJEwDVjUyG/CWs+6MWyqXEliH/56KRFcKYBQvt8Egl511lJYTkaYVlgiXtyz/K3IycBgtfIEjTYAWpq7fRKt/Z/ZGp74Jna6Za2HjmP+/xHk3HlBgiSAWm/x/6W0fvGnucyZiqd8zZqdZ8ctPqeIylw47a7Ef8XnnvGMEGOir0OUNw0CddCbFZ5lICXj3/QUZuRvUsBmwFPSB5k7LU9OVDCv2vVa4MRP3zQ3XB2rI9ZvnC9ivDUt62U5MX//RD17OfEZ2svlbeUmJqBYZ6+2d32jbS2yPMe5gESRZyZWti3rgRCNiw60ThsstIyTeThoUJJF3szCKkYxKwv4v3IsXejztj+m40KQVQdybPOprmP1riuL0YY7FQDr2LHa31paBAGZtVrYhcA26dfXRTSGSqdnJ4mBEITpy3k1AhvKu1XLS0NrGguHnTEPyi6HZ1JySzwC5vsLV10fzpI1UtjDvuXvlkcRkKMrUFFykLKAwWIdmXZksQlpGIYPTljuoZTY/44iqtf14bA0rwwZTLo7cPsC8EDC1oG9OG1UszYoK+cEA1pG0dDaPdcc1a5/C5xvyTINvcSA6aC1ZGY7HuUXzkphG23Cz41/bYCq94jylmakRo6dUP1lj2M3L1YgyxbR8VxLGPQ0yje+pabZnNqxV4u7QJC/P21r8e4KTDuMmU8kFjI4L6MkaBVDJfRSAkXRWeimPr3fofVv7si1YF354hlxcaMh/UtNyOU4kcnTLSAxdJTErItsGFkwtYHcNwjZjL4z7rF09VvpZm9W+0Ods2V+bLmrgh1UdKTzQRbD8duaQYobtmFk5695pd/Qr4PBjN7aAjaginHcdXNGoEGQYYiriGrLyE4K18Yl1rxCioE5S85Zu0hnVVrW+qZ6XORd5jlrBCTUOH6IxlOj6TKij/JiEnRVivjOiMMncqv9RPV18E8JK0kOc7pPJkuKlBnyEnKbf1NCufD3b7ogSzoYyAajYAXOsXa0Vxg9KKXU5sUgkMLxJAiLNXO+DkUt9kUeDOzkgvEWGo9ldb1to8OoMwaLNwnnuh2yquqpV5MSglwwbppo+R3udYeJsOW5iew/9oLpSfIi4p0HEsfHeGMzh+NiE7Jt3RyNrSgWiKwJq1OSD0rOvHUC4CxQ5EeWZ2sqWBE++Y5uYdR2C1HtPLHZMvP8EA/qBSiI0TfbAVomgGzVixXDtaI7/zZGgSwYIkjgfUw8eNfg1AQ7f89C6N35qcfnBbj3JZxkbX9u92lxyuTBTrubHkmCQMjN9DnhnwLwxGm8ih3WGzcsCjhTK2dx/onFw5pLXo3LcWOJxOVg6AT2gcOCFHZeYoMKzaiFjhRQwUC5TtI90DlHgaz51/jM0eMG4/HNuajcGVMADUJ3wzbAncBlKDH1B6SO/kcoJHD6U2rhlEqfnteObdVcR/0WHNZDD5M6SgOFA8berIG+87THQkohZSARibGNirWsDqlDxk5I+d/bQSs/QazJ4AaGv9YaAjBscTJzH+f836CNiQ0EmxKrA37XU21y/0TfzW1WwQ71dTUkQoBCZFAL5CSj11rCCfiA6sMKE3zW81DX0CxTXnc2bmNC72NXfA0rlmeNdt0WwTeGlDlRyHRX0wKSRJw6tMhm1eJpuHuFqPfOMTC4fAo/fnkJHAdioxKzcLFz0JwOpi5dbDJ98H+X2z+1V5zXtKdmpb0YNiox73UZhoGLuKMfXmUDaMJemUuvVZ96Gfrt+D/fVpOUBU4z8tbP9RW5fq6jYxScZhsxLGcVjHni0+7q4Wol5o7kTvknFKx0RZba1P3mExkCGXHnB8YPTZ70NgRb0uAou99GvKfJZDtmlXTnRvNtt3b1lOhDwaTWRXZadjPiUhEUoSRvpXM0DKS9X0Wxsk0yvwlpppa6C6ZIQDXqHu1OQ9WJqjFa8zfHLlI8EK1e2NuhJNLLagtrJUQ7comr/bs8JgeUva1KlSXvKBvSqUeXJPPkLH3c5yv6LBVcg5GxHo/5Z0XdifFjDuJXtEUYgfEt8tufRdlwVYWMMRowmyQhY2eya31Y+EHgl0vFYnelbHXSaX3EnSQCXnOu6E1AWvZ+In8Ob1C2SPWFvgEJePzqAi2AfHGKAbVEpCKeSbU/s334fKTQWLJMXUtg2eoFntyutSz5TFmhtmUQEw2wqUaUsaP4j55qPyQFSC0L48uR7omAN0td1UXbRqHPrfidvijRj/wrIEAs8fjquB7whHlkAeGqdV1Vxkl3sxSj6gxNj3JKrjCkHaV8XNfi43PRiLEUWSUoWjA3NCHul1IYBkKTUssYYRw86pipmRS5iKCkywBOXXggQ7S0mTjUNceVPX+XsG/k3Jdzf7/lCOmI1dYAM0cqsIkwNLHiD8ESZ/1gSnXlERBIZCPb8germgIjQkC7+JDtxeyYwfoZzcz4ha6DKsOk8QTNkVYEaBx28tgQM75Wrztk0vhb7K6NO3mI2bhYvmgGsS1gD3m8qWQrnNn/KU7t1ibmvMl63S7SuRGlH+qfqSCSRdpB4UY514kKK5qR2sKOo5WY3OoWfXGj8sssGlCbH2Z0GJ+cGdK/T51ETj+LBgk03p+piN5gJ48+sSZS9U7NBCHmNTN6f7fTMKvAPz95IuMIbXYmpRpUEgQWyln6BxsawM7BF4kan07oQ/Jq93+1m96XNg9CgQw91rpw2moieR1glcecsC8bkJmjUdVuFYfDzJ2d2MxFiwrDz7F0denhWBY0dlaFYzOpaWdPMrLu/ytojfjooQM/qKn5l4T1BZu8EZjjh3vLynlf7wwnnkK5PaB6N3gk+fIyGCYQ7OiTVmPIw6FKBq8XzWy27VKJxb0HJqN5cDzoKwUfU9IDqqaoPP29RbLLoPrz0mi5ZHrQv4V+GgDgcG8rciRoIhNGeBPzTCLta01UCmSnMtqz3SBoOXVYXqRchDK7gnK+gA0jVdYoMu2YAb0WRwoNbSgivI1Db54T4mf73g1pCJ2Q5MZErJyzS+KRNxYTpWA6aqmV1ZWZ++vZml9I2W4W9y2qtpYH9BYSxOXXiVPq+FZbxy3nn7w5GN8m7E3f/kJaYmqtGDDguMxKxKPOY/pAoHQmqSE1ewZ+Jmh2nLPn/kewCSmOfHvUhqsuHkCFwGhrBVLh19EdCB0bjpA+OrAWL4EvEzQW3adKW5ybW/uACbRhJy20h8YHP2cUpG4JuAxhxlL4bVU1UtOsWzgKNKGpah7aUZG6h8wbi6aOLL549+m+BHrQ6ZVeZa0sdZyJguV3ibA7X+meyPbsGt0vElrjj6hO72kwZgJDYeyczLHFRtSx0oOQvzB6WzJWV8ypjcFXj0IAz3InVMHdrCWkTqOsw39Vadiqfv0tYKu/OPfS/iFrffuQavJmdR0W4dGpKxHRYegGATQwv5aWVHZOiRtds2AXZoh964f0nX9cI77m+DaDAmhobwry3O7gZREv1gGbaSfP7qGtTUh+hxDKfpr16vXmc2E9GTDqxY72RyAwLU1NEuU+Pdmwggm7PRrCEwhzpgvJD/FeEdk2AdJeebqLlCZJl+V1h2aUvqybxGKauEzyItJrHO1TsaIkVo3NUPeYEH8UFE20Oi63GsRUThQGAAh0K6ZhLnQzMkNJylcZoKsI1AblLPDGZcPK/0Y9DNZGkiFulwM0RB/dTCaCsP/nswX9o4Hyw96OaySX+i7vVAuQosS/iVnZWCt/orRovR44XDp6zI/fQ8EVRcjZIw5cvErVrG90wBsmnUVG6R6ejDHA2vpKqxJOK5AhKAQ+czj1BpMfkE+P6SYf9XBQAYlMHjs2mtogM30k3JXF4K7VVqB+K+aPKhlZ/EZVHYX3NLa0pzGfo1A8rCS5UP5EFagRyU+wsm6E4n+uHEde6OX4Gs1hw3hLLRFRuLvTggsgt4iQRlvQi7wETdAYvEHgCEPDvUoWImX8Om3ROjOgu0Cl9Ab+7ei+1x1d83Z450bpRpfavFziMakKag4vK5oQaln9XDgJQPQwDeXoOBUqvACVvwjiDtAcf6EpZiOruqZ9tmgINnohbVm/+yZVUxbfxgl97eGJ7Z2FpxvLmNHxS6WFSqvupjcopOqVGn0Clf+apnhB/ogfo6heGY42PmXv4Cbnv/C378EJfuv3JCghb97je/sdWYroaj8LEud4JS8Eh/2Apg6zysWanvk2Gphj3udLJ2n0QQkFEcyL6fklkDmZhsmr3pdGTS1+VCIfueliwx2RWK6u19pqWHm+tW3sgh8qyqwMr/bzneXqWMzZoSZKZX4RMh4R3HWBQDUsQihedDttE5l/EAGhcnJPgJWi/UVKV0on7HfZqXjf9h35FJ7oc3MSXUaMPFlUZKPPRxCeqOtDQeI21yB/3q7eqelVNh6wW2NqNeyxQVjMYLrwjlwCcLPB53CPLi4to/sUJ5WIhQjSk/ghvXAxn1t2rU6oEB98BYA1IjS880W4z/1WS1N9a0wrXj3r1XloGa+XTnFBh/cD+uZmV6KCcSJMwzwZFfz830B8gaMqQrFC9JNdG6GGYUlHoJItRlzBhwsvNgmJ6DggcuYI15r/qRN2ZPjGz+y0b7Wd32ZP79PkKZuGZldW9o2Y6JZNKmK8RBSDJlRnpQPOJ78dMb1HXiQkUUCSvO+D+ik1eIvp7S+Y6V03uAL3RMb1zRXQPptrzBrIWN6G7X+9wW5yV+8Yn490+7S95ArkDn6nUl05hGcjBdMyfZI4+zNen21McgshOSp8K+/aYET13vZjhU/WnHbHDkcr+7qx9lnCWCamztR/kQopkzx5eW4UsN7BouWKad5mALPoWho6nLl+rOiYzxoQD+UK17v141ghWlWDudfqNP2lSfrysgkpmfl2gU973wyfHU0soE08QqFtrSc/WaF2Fc41jHpxvyD8AKgN5Xl8omQM3o04Q5Np0gO1P7Og37hwyPiMegAVmy7+dsVhD3Kihy2IQi54TUakf8JJj+TOReZmSa/cc07dzNmgClUoxXmnbD0unXlBdydV2USHQkHKI+D9lt2kwyaAdhVZNDzDPczC33qODVliH1lvf3ms6/I43ujxes3hzRA9O4Yllh1u+gemzAFxZm8O/UUjiHTje729phwUiCtelNflP8mdWvRs6vmV8sbQEhr47iaarERIkhmm/1YCIGUqurrjLJIiFEa3apTpNUf+WwQ2RpMwpi06keTCZnX5OXd7fLWmhEdlhf0uF0BXiZR/E3qlSW+o0YyJDDpgUw3+YPs251FKEvhCJBfwH+EsoK0U9zuVwxUZ20liMipxg+NOvmNIWtrnxs8LX/8GGPPoXGocJb8gPFAtSN4mP+Rvd8+NNATjgfNkvKsyp2d18Ylzp+skK15lo2PdsoBCWRZp/axoxS3xOmPEKgiBfjatGMnUyOAvShTf+qmSSEhFgwqM2uMJpUgvNKhgBIMDdpRH9W9ZB7nRKooq3q1jpzkx4i75QvuIG2+6rE6jZPHXl4AwabBV/Fc8+0MiKCwmiZb3qpa0Atke7IGrYp0yytaEUvqiu+OPAXALx0+2rKNoFywOnM7lylbwrUv7c5S+p2BjazBUnRcJAQ36xwzWHPIGtxdNYWi1xgPJtSa9V9fC0+1dAzqnFZxg2rG7GIzDhG2GuRQ+HqpwhhiIGlzhMYKmEIGT2WcE8gwo+tZMzmy38W9YcfN+C2L636fJpHiAa3xEQeLbPpbtykOq2QYeN2kkvdwJ6dsBHB7nXYZcgGh4AEaKSVn6+rbZEIlbSDJFm551sTBaxUr5h+6YA9llZqWn4S41GRjRsOfw0Df+YANTpRnHwoMyDgCCo3o+4ozUeDt3Bfzr6LcKh5SAD1wWORNbCP3ppoZQccKKBpTghV8n1Cn9obCYYgZrAZlIMXGgcVmhxh5yLjNLBqr/HUpGlxuiTuTbOlel84kHO3+pXCmGzSpOhUIJooCNeK0kZr8Q1JD418ZSVTFrgreeUDarBMOiXHZYJcyadrtHdXI7CW8DqdOjOUeBbq4/LLMg2t5xQpu5lE6EbqqRm8vUX4zmHiTV5YKlfaYrfvmd0CNkgZwoxKpuCHrDAJSzcV0NXEEfo3+ahBvdnURRWjDYbMqaxowSNnrz0dJjBqrkGwCTc+9koZyE6pnu6a/RyMNjtEwL6qejT9ekIolSJgeQ/R8sU3uPbsDBqvbp2yCM8f+ugfUKdt0Y9wTzlx3eLfMKh5gMrj+0ak3ZOo4R7o7vEPK8O4tTMU7z2C7uwIxYXJ5cjqz6hUS9CgTJEhR85ld6FekvWfU8JFVZBp5qCuTaZNvQ1WB6SrX3MN8mdVJU2f7uMd8FI0FSd4Fa1ndji2JtnbNMGhkLEDamDepU/sqzTfv7BdM1Ijg63EJWzVBN18ib0Y/3sMS9q2NaLaASnP4gnUeK+atWP58aqKtCo4cMc5bKsG6r1GMZkQD2bDmGruvWMfEhiluJXoNyu/ctPg+9NtC/EJtbTc8nhSsy/QUM5iy8967a1dJk0DCEf2vKwhrzTwUx98hT/UDYnqCknIVou5IKN60fXCklQZnts/eDOWqSbwTUHeJOfSVl0Y1JBcEkgAdgshtVDtnpQTGsUgwSrV4YAzEgzt1ZcoRrcID3y0dib0XX3reynYYn0EnR8xeWi1kVnIVNBV7mj5K96YrppBa55kgY5g91/Xs8GJ/aR7yExMvg1mfqUUIkA36pYcUIkvAQwVV00Q15xIo7TQRvBpGVxYOodn7O8zqJyUGcQ/jNO1JUdcK7IlHWU6qAcbFfMtEcHv6hfoaswd6TeAHIxfHiOGSzMQZHxKr9cYOjG3KKb2Utzbr5Cyl0Asg3x/UYQjAwkZjeNaq+ViAK0d80SoI1FKU+Agd7BiKcShXjkU47eQcCeiCM/LUcXmU9NMQzb1YpHspIyLpD7Ne34VotmAPVpV4VVpTd0ewr1Jyx/6zRYQc+4P9KjHCmjg/haR+XF7sQG88CqLF3WjlGev0l9eyG5MSjpdGSmGLjcVr1WK2QTLt66azS50LSO6V3Qo74PZbit7J2iE9TMpiqZ8u2GPkOKY8XhryYjlfyIqh5QKFZ6o5g/xo8VCVdloGsJi12btF1CtCdNDB3Cis8iQaf20xCDLQ/MAFZfKAcW9OQkkaOJnaPKsdIdWBcGniAlaW4w/CHos7cR3pfbiCBOkOpLAymYFuGri7lWuEJIRfb0x2ZjmWRsjzCUmrSg2LeeADcldrfIx3cpQY3XnMeGkeFlftq8I9HJfxWhd0P4tW+tGKNuVChsOc76BLEmPQFVuforD0SqlrtCAlvSrpgvSQvOkbFpR+qFpK06ijoJrdWUiRbOLchUhMVy7A64g9Tqmrzxl0kWx+X8zs0ZY8ak9Bd7eY2zKfO447ZozkoWJx2HQ8OEUR/q1QS0+1ztQDuhSNb6bgKhxz41TBYno4VixhAFuPOAERwtoRbfZDoThPu1eoP+8PmZ43gfTGofZXAYJSji+chPhXJi/o/TirYygGo+QOdlBx6X10X3JfhDu8jK9Qx9yRhHDEm2vZ4yXWVhjfSyUP7sepAm94OVOHV64WZunjd+PxGoJ1teLoGKr84C9q23NAoPCG5o2eQsRtqPm1FhGwTJetGo7jr186EONEXggdFydZ4ngWMQc8dS9YAvibozriYwIp9rCSf/kvM0Mkop/TGZrgpU4tumgh2jFk4EXjMy+J//fvKqrWF+VQmnXwGMRQvySIzYkr1QlJC1K/ANO4b903xJXj84SHaHpJ9JlH4fI/aQAMEucAWo3lBnoVcJ6NKnXLet9GeED8AkEGNMXb44mjDIf580qHeH6aWpBtzMOFnD0G19P07ZH33vhDIxYcMOoavk4u7XgkAKKE7nf2q2JgULBiUdAirfIHv6g3PCeMasQf+YMXyJLVCrxBEH99BnMGyna0qYUVr4PRB3N6dWFP3SkLyg/gy61aBh6+oMINSS1nhCXepvOZ+EFY3y8ftb5WNr8XoJN56LcrIM2caqrRYOnVUkXqJ9zZOVQfvucci+1SMh6nsS6J4USq+At1RvVJxfEKkjOxZ63J+OLU8mFh6Rwk1+AHuzifnLHgCgIRvXEp2Rm/t4Q8sUAisyR0icly31Ijpl4sInM8FVABUtMUDByj5tp1cgtXK0caH5q09qvkZOdTv+Mg+xE9ewMUrp7xS+mZitJNJ/xF2watnn2Ce/Gp7yv/t7VFoHYITaLWCjlIZ9HTrK7mLnQlsn05XLNXLfKebteRZIaPa31JKKVjZBSvC4F5pm1XG8kGlCyXvAVMynmnKVj+zBCQd9gIodyvVpJn3eVWETVRj6WpqZD5gKZ/BcS+MLQiSjcB0TIM2OeATb347v62PspPT6hPAU2QI9EO/FdbKPi+rMeTGVndt/G/ukSF4y3s3NLsA1uyEfnUVYTT5i+QqD+dGAyPiBHcyZzhpmfajDw+ZEoUJ4ksF2oDNebLY0ATIyVwhS60ZswVcpLOCWCUwWPqMJQ1WoSDYt9/MutNX495e+cdTSk/xqGiRPywFUCzGYe4u4nCG2BOa6XyyZs4dxPIFAzPP8JizUV2SHGX34Ild4Ikqd6mFRpbRrPve+zG4xXRcpnHujwCRAvjTVQvy2VTPhFT1ojNBawkfJ9YxYq2SaKfJwZvwnGK8e23iYfecBm3vp5wWZ11Sv0mmmhWVuGLL1REyy0uOvZVJC0yMchhtdqAOPKEisSrz+ns0zMAx8CAKpbIzkpqZPOpTPCiDddwy567FU6FLkVtvSWm/Uh5Fj1f2DDXRQxoo3iSEHlpRY01lbzM3f0EtWbmGPXi5Dze/JYEQhN1d55ro1wRTuBn/UzC9i1F6AZos73Nc0PxmtedVXcFgypTMUa1DHRlWusBwY1hCz7+2Zf0Zkz2AvZ+IZ7TSzJ/n7XBx9o+BBaloQEIa9rqDDRykyYnCvLjhWapiDXGI5MA/i4guhg7G1zQHo9GhcN+0Rkcsbbam/8AgeoXyUOqYQohTC2++2M77Iuxu7Jkhp8vwAZ0SoUjCZVip17v4L5TkXJkssjOtHFi9PLDQAJkYADueHH2nnMWqsSNFwAEDV+YnXAgJFS+/iSA5CHO34t2NJ+C3ITishV7Slcesk1K5zlUlgCMfTjPslhZtuzNfzWS5jm9MwuASICREDa4O9eXrrB3qRtHNhzyAMxZxFoWMdJ+DBztNIvh9irio/Sc7VNqeFVPV1C2mt13O4N2KtVfs6QOvwB1Vn+HfUS4a+3mWOPDM7tWqNVI/BWSNz6nNthHy+jZ0OgqgM/Aok/3Rxyy7fyf7lYgfWtKE34bUU/Q5moclvCtJYRH565j9hZI8r6QKWlNKiBmMwWbViW0LKY5+Oqz+/0kMkJtRpRdKyv7oXQvVVh767rA/QaxWzn/9EWYmSR131dFugz750qNOB9jAe4RPODRQtlYJ11SusZHREnUWV9+Vm3QQNCTxKQD2ekSGTdjjUbiSV8joPbZvDrjiOGFG57L86mTcYpUVC9SqDCtSoKWVOoaoiGrjMg2VZHNMx/gYpkReKMidMQIfdVUENrCDbLiNf9m5EXmjW+qSnGptVfDK7Ul82ca1Xb7zBYMIlSOjEhIKqsltDbZj0C9ybDqxzBbOni73itojeDOk2116EDhk9UUWU3kxfGz97pZOQy08QvcOa25PQ3o4wpgiCezeC4pXrsIjZovhAppiqVu+ns3Rfv6LzpLGYH+zF5KjSssRjolJH93o9fElat/4TWKgqKhhX3BXAyNIO8N03NoaKuv18KkZWpfH8IUuDBgCHzvAESRpw+XZV2qCxURgixP2sJmO0duT1+EVm3MdwEgyZu4RMxgTV8XR+sWQLl6udXLNauwgNpl1Z0ZWhR/TQUBR7gi+XVPdDbyeec0zzQz57wWPaYwWUSVy9/MNTUWpNXQi3P+3u8KK2AE3lkTr5PA79yp6r8RrDLJdsvu9ut4BZyP+TnHf+5fs9d9tbRnjLf/+4q5LOXFLrCeTWJMM0YZ7N0JRaUtuRy38PU23C7c3T2ou5Q3kxRNzmtu2ysHL6Z+nckhAALYo/dtGtD/5cxCJXm++rCCIWSs10eEp2LvmWrYQg8ms7r7HgeQwG7+H909TsY3DRhEjxSNIU2ZWTKQ0tkkowsQRMcLQ+T56qj1fVL1FHORJfcvosZSEOs9ojBQvn6w1SE/lcel1bJMo/95cwHw1Mw00Lw/gR5tBdQdl6go4Lz02M0AluIwi3BLroAUBcL1XZt1Vu/oiqY6YvORheaJ/Zbi/uy2bDwOPBpMo04UTbV3otvcRMIWvi4GbMm05+Q5KWXj3HFNy5CmptaX/TdYqD8tA+FPyJXxo+4RnWd93pBrr1vuGyomUrDacK7Lr2oEScVR9hxnKg5r+g+uSHe8StG4BOhIHX+RPTFbLsEGcMSZJzzCBEDOdJmgoVyiX88hJwZOCkW++fDsNa68XoUpLNHLjL2X5Eluq+YIIa9NM+095e3qkmDcDBIZlQcEoubQ3x9Yc2QiCzxriE1xPBcgItiont6BXuKerGVW9M9qSbvxSPJyYdxJchRFZywjmVqz2AEqLgAMO2cd2pYgWjsBvmfY6A4Ii2KLovrOb5gpErElEx1m8ckB+LINJlrBGhQv0JvmvbpSVmIR4YbRecytjIB/AG285mfR6hU7Re6Zd4go6iJ4FxxvEFFPc9sKVXcvutKpTMgGwhh0yjC9a1LcBMwsCTfcHnb+ACeRJfGopIwSPpbsLXEHpcEhIEbVT0/1yTT45+hhWCI2rxkqAlwVWcrXTI6PYKppPy6b2iIO3dWP1uHs9iN6kGq8SNbYzOqQlKvMQ6ScGeKqRTh2gz/LvHyYngeGiVH29yGq3foGxT3bO5VEiGMDpKwONsxpNQNiBELhPU5tg2ngrJEWvnSuimikDWJI+Ne/0aG+sR5yDbypfZ2Af6ThcvEfhksj8kNoPLRRecRYcIhhHraEg75gLvUt8xPmWyUXSpgkPBpmkh4c7SrqZ+bGPNNGgCO55KnfDC6j5BaLO7kedRIwWY/QWXsu4SvuHH84s58BQxkaSCIpmNOkcURhBZz/TYezbUBwLC8F1ai96JWQFTB0ZT3m9IlMTiHkx5CHa+hrBC4jFOM1JuOo4EApzL+O2Z3Z2HQaLK9qAUTmEOpTqGLMbyf3l20hGB9jiLyDV4Lh5TMkb8TL/0KVhHYRw2HbJD20vIIlqKxxsWcW6gCaHhaH8GbUdysHRuJ/A3Pzw6VTS3tJJqCGc8QzoSsumrEs949dYPJtz9MqTpCqudrL/P09RuIfQlisxH6/6mMIFE+9hVxIJS0wCzb9WsKLEiQQB+PZQzak5FfDIyaw1u651+D39GnCwxlsuuXGPOTVdqdfuY8zZaIiUg221fazdcy5zopG47FvngUl5BA2gNpud4ESk66j2hKSotKvQNOBp1tTB07UI3cktizBxVUvKS+LNsPH3rbUeJpOYc8atYxPRe5bmJN0CII7qlMyIZYdY8N/HLvFw7+b7k28uJ2RttnPisKXDI5/ApuwuQN0/Cy1lERrP6TOljUbDnPPvoppmJNcSDpjevJ3dhXjAXyOKEfVDpNgsF1F26PjaCcOe6o7DAPL951uQxjCRzyRmD+Y6nhXPVEYUmbmDIjIJNcS3GSHDlmWzbvi7nJnYKYyCl++D4hCobl4bxx45lmctTHrDPmYb5U/oMxXP26l8sm19Is6+ZQ+dS2SzNbSDI5wNJhwdnPjvXbjmu5dUArWVPbczj1dsYIZe1X1xR9AO5x6+0sD63SfLmxE7yCiKOQNT5arrDf3iQqBs07KQsbbG4pk57zvRcrXupY6GPG+E0E/sHfDRvpNJuVuWxCMShlDq70Mri5PbAvwVbJMeTots1xjbffDp0t5No/bPeicVNuAJuwCuafrkhENVqR4dKto0h1jCENRz+pBlEe7HkPADutzHzTg0b1gYnmctKAHOS5ZXoWiMRHNCMwTxp2unexzkBnjyTmM0qBpz3HvfT7baeBfBbv5JGVg43wUjiHx1+2H9BFhWVZegN29oktrr13pRpje3pCbruNuwe9Bp9fbO2lJxYU8lbJso5L14ri4DcDSryuNbBCosFckcfOeygHexXfb9lRYU9eSwTBMIVTSaSbqpFGoVwOZfp+dZisk27gSuItYmqMvwwRBmq0wwOmhja30Q4DqFCHZmcmujxtjwewvRblxy0QpOZcKpQqffBeyL2licFL7INb7d0adkZNvYkFw/kgG5eq/4mXN8trwTrEpTehpc3H+v7gstzLdvJsJME7wKVH8MJ80N9PXDS65gdAoxxcY3XXpJe3djzHQ7be8exa+Yw4s1S1gmH8cY5m/EQT7F9vyeLKWMDRhbnnz/rw5PVppQjmjYfGPRZqfcNY1SP7tRXthl6NhTgJFioFAhVLIibJR557Vu9HRrTLlGKnsWovNrSI4ZRqxvXBRg7sYJIpjWzDw0m/fqWf+j6JiL757QvoEQFIMY1HMmItVk1vv7JkLVwlba+oJXyMV2aIoTqyLutmUAbiOK1yeV/SEYdm2CYG+7a1J+U1SOUjZPKumueaKh6gL/y0T2iegqTD0LyyBWL6Y96/UcDwjLjEuECck7oTNtOc1AO/+5HInOoJ+ybNovoWgYPSoJywdAObpREifu26EGPR68sRSZYiV/KmkHDFhvL/AV+5aiqnvOCo2U0MgANp6VOU/I2EWT6A9o6YcvdOBfuwdQ/1ZMTry9WaAZpDVgUN4+oMVuLOEWLdYxfy5MMZiS1qEk9TYeIaDLsVbWLwTmrg4QkNNRxjJAGy+7UfYzjIFMoxHw4GiSierxwXQohJCtZjdJMcvZsLT2GnxXr0V4FB54uIMUZGdmy05srLppYeDBCCQLu5CF2CL+z8AXNKAHUH1eeFKC+Ox0PXbptRSVeUHiBDRIqi8jaBWtUj6AtbaSjWSBk4wVpLwn7BcPu/OkTl/XlztI2rr3zCscSNo0FPxoJrIf6qQhHM+up4UHAdeu6Y8wBKhdXsPppy9/m5LMzB7ILASLLvwbt+Y3wIswbEygEG0JnVR6+LSEVCzPF6TiIhUjJ9vowH04Rwvc0nL7Hn2lOcG7y1DwlXVAu+cng7QtxU9DH5e6KPTN5PYGpBK/9lwMUfTdpjEgg0VW0yi+ZPG60Mf1+Y7t6noiwwpqbS34GjA3KpBp5ev3B9C3TJbHEMoyUQPDRRmW41pNxgWMgSsfyoL8YvnVaX27ZTUSOs4ag4BEOycGbw0cu4U4flAIheba/hFL6b7mwU17vFW1EmZhJXSHDSZvl1c0j5rMMCaHb7xCEwEMgTPFqkftyti1oh13UBimXWWBmWC1Nk7oBtoHWeYZ+6rxQlZrWHjK50lSDNy06DR43tR+zt40q4MS7ClFZTekEnsYscTtoOxaC9SlJcEQnsM6dASj9htJgx3UqquVlQ9F3QkHsD+FaVD5rgpMX+ffEXqiQPXmUoDOQ+5yC1h/QSUON501FwYnYx3OitRTih8cmI9Mre4MHL243emZXHZKsKGT343gv15bMAOg1elZH0JVnU8M7fvAUL0DsmEBQgKHRcAOZoHHT3qcvBol3zb0Vs70uOnRm6Wd5fGQV1bOjCMrIck25tIdXFfjwrda/bHplODg2E+0b9SHds5anu8pE36qD1J7vbbRs/7DbOx6tu/31uw+48flRhzISuZdQtA6IiQjqbxJ0WEjAW9VBq3fMT3RwEy1IQ7kialBlv85sMVYq6FTqd8zBxzlYW6dMp5HVavEW61TFwItiPhV4EZfXDmmIVa6oSQ2tAbJ6HrCnDGTzldkjDyLP7YW8gmnDfPFGa7xkOX5i5mrvWm9LoZKBDUOFbbyFapiagvzGfTNDfNmulwsnyVv7Aq1wc+9vDubTj5gFkzpnw6RSQqI6K40v6QtYZWNzZvIiSSPT7L5PM5bXew65oASa495vA+sS93Ab06WVsasO17txqOQGJrWwHs6WKHxbaOezXx60LZ/HRnooFQGnZOOd89AvLAXBEajkG9AkgI42eI4rlyR6yW+hL1nE2TfCFiPTEtUkRdZ0UVQPIqbOqZ0B58iKiRuDqX0FD6xY87KX5z/ULZZu3k1N9bJX3Tl7GDqSB5VUqa76AvFeDNrURIQfE1Q3x1PG7cUmclAzPX4oEpWsF6ZzV94rH2o4+k+vMt3YfboKPygfu3HoqmLdUbRnmfsLqsFhzSe0vNQh+YGcXdHwFnGJRDLKpyni3JVFV94hTvAmUYPcRSlV5LH8HslPY3Xyud2Jdd0t4rZUJmTQqVqEyVbegZwouXYrT1MQXJkEt0VS5rBeHKIsQgOcOuiLbG/ulPZ0jOQ0+jWFNV+T62EWtuJ39MkB9F/ZElswrcBuU2sCEUtub4/JVBe8f6RMMzY/QPoqe1Q3AiP4zU+or0U4uS2PAWrj1NB1H3nd+VWYd+008Vyy3qvBrpUwR32hjQpolCtB1vYWZBN+naBaCs3A+ERUrWzEIXHl0BGtzE4WGJeMcOzs2AriXhlDFdUAIUKGNRRIekXrMpACwBjIoEzvv+MfYaJyZw5FmzEnOWlVqmEnKkPokWzRGzs4ooFVsN0WCrJ0JrT/IA40pq4bdYyjs1iDRVu7dPm4vHedg1zK752V/m0TGbnm09lNQdFWnaKMkZmhdwPan64GMoLk0Tznp2yE3Sg63gwPk2PLSLE6YTXX7JnKYtTEH1idFnG7hV1mDZAyHQFB5dTlEWN9NI7VatwpTuAI5+wqmCp1+JEzjZoLZlsrs71tYefgIuK73jO/7496WGrs4+ima5hHmGCyOVFfHTIpAmgsejtWY2xbmaYSEpeZ9lc3oDszfKb39GSio0nijzCmsIpCLl9GWVUh0kgt0DtbFXIf63ZDQO3/BwHnYgZyBchbOfjUSwSbRvm529mcXx/F8gxVzum7asVSNqpC95kn6IS+uhIqT4kVrqqcFuGCDnkEDu/P7TzrhKhMSm1cvNKwBxaaBVNWD6UzHNvTCG1fV9YhHml8ZQfPP/QSbLVOBmTORcyUTBjYK1sG4vXQ5qWQkpiVrMqiDxIE/APt934mrqrZAWTSlHU+Al2j5TFyKDg/pYjvJLBc+JlzGoy08Ndm4rFXD498eSdGCZsHXxrQGraecKfuj27/08rCh2PGe13twWACjOoWFjAtiFuC2kjLSeci9PIm8mIL605VI3QBqLOx3WpjzfPlCMvi8T52oFU+rgP7eHEjvPgbbEy3xlyzItBz3mqDg2N/AvJPBJZD9US0q9lLnswQwyBmavsk1kZTIodY/o1DF9BYIKa2pYGGO8fKElSyfNUH10Gsr0GR+4s3nwSEr4elvwEsEhP7Da6nCZWhMNNdGme79GY/PK2f8OBM5pOoyW4kAdO+hIDTc4P5S04SuCdAweMY0aPfdploTvXWTzf1RnYNtsFDRco0NM1FfMZPZuReWwHeXa22bzf+tMn+bA/vF+CcRNhBtR7MZLuUj2iu2fdswmAmIZYO0gowkelJ0TlpcYNx1VtB0z1BovGBbibHPFTPAnCHO0v5aPt6Tx5cTl1jDUxTXLl7J4X9gx//RNHg0ia8BlWrAy/lVnq9hFCpwlL+GpvCsdmpp0GUc6V1rJHbq/PNqvx88LXd40bb2TKC+dRZqmWO0XibJJ823zY6bnUAN6n1icGP/4y9FBdLXXZWdUNcg4dE7ngo1+qY+snxJs7X/IuuCFbywgsn6/w4wpAHOPlipVZv0CHd+au7ep3YeKsLJcQDaM2zmunk5s/pmlTNmhnMAQuIHvoRCQSwY9CtZtnFYv9oZt37Dm4tEQ5heJ45BivcoW/g9p8/r5VEOBK8CqjwANCaWhOwfrofAgAHOY2BOa0eDwpgUjD8hgcQTJPeCXlANiEDkeizoojkYeevjr7i/twbPGrOEjYmIgC/7FWQtSrAKu+BbzWIRrv/3wnvNAJty3bHb9SsU15cs8kSpGR9PzzrjCLLBf9EEaQeOaeOuXXt1G89jAC1ixr+tf/rNQ1oHo2EnMQ6O+/nXTPlPhIxjBR7V9TRRvsOkiuedLaP65t0VdbSzHZdYytvxMyY4l4RNW4mt196lBedhAxY0IycrH/6XXHeCYceUR2Hw0C4mpkg0ZTo6tvM7gXA0wOga+wzp2U8VxXOM+MX4aHi7etv+zatFBb7Hwxo/mlbTfpBN+RGowYc2ivsP4lEuZZEJgbus2W3x70LVLO+s3Zcje+Rr4w4vLv3oeL9eLDKXOARefXBC3gbJzl5VeyPVC/j7vwNebJYAAAA==';
function director11(KQ){
/* Le chien de la carte 34. Les appuis, le dos, la tête, les oreilles et le
   foulard ont leurs propres articulations. Coordonnées locales en unités de dessin. */
function molosseV11(c,pose) {
 const {t,leap,run,settle,cloth,shout}=pose;
 const {PI,sin,cos}=Math, pulse=sin(t*.006),step=t*.024, K='#171321',gold='#ffd164',caramel='#d47b30';
 const save=(x=0,y=0,r=0,sx=1,sy=sx)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(sx,sy)}, end=()=>c.restore();
 const g=(a,b,h=100,y=-50)=>{let v=c.createLinearGradient(0,y,0,y+h);v.addColorStop(0,a);v.addColorStop(1,b);return v};
 const draw=(d,f,z=3,k=K)=>{let p=typeof d==='string'?new Path2D(d):d;if(f){c.fillStyle=f;c.fill(p)}if(z){c.strokeStyle=k;c.lineWidth=z;c.stroke(p)}return p};
 const O=(x,y,a,b,f,z=0,k,r=0)=>{let p=new Path2D();p.ellipse(x,y,a,b,r,0,PI*2);draw(p,f,z,k)};
 const ink=(d,col=K,n=2)=>draw(d,null,n,col);
 const fur=g('#373643','#101420',120,-60),honey=g('#ffbf57','#a64a1f',68,-8);
 c.lineJoin=c.lineCap='round';
 const long=leap, crouch=settle, bob=2.3*pulse-5.5*run*Math.cos(2*step)+crouch*22;
 // Appuis avant et arrière. Le pied pivote après la poussée et se replie en l'air.
 function leg(x,y,i,front,back){
  const ph=step+PI*i,angle=(front?-1:1)*long*(i?.90:1.28)+run*.85*cos(ph)+(front?-1:1)*(crouch*.18+.07);
  save(x,y,angle);
  const delta=run*Math.max(0,sin(ph))*23+15*long+crouch*18;
  const foot=103-delta-bob*(1-run)*.5;
  const shape=back?'#1a1721':fur;
  const low=back?'#9c4920':caramel;
  if(!front){
   draw('M-25 -22 Q-50 -1 -26 39 L-29 55 L-8 71 Q13 50 21 29 Q39 -20 11 -33Z',shape,4);
   ink('M-27 4 Q-36 25 -21 44','#483d46',3);
  }
  save(front?0:-11,0,(front?1:-1)*run*.33*sin(ph));
  const ankle=front?0:-6;
  draw('M-21 -12 Q-24 13 -17 40 L'+(ankle-16)+' '+foot+' L'+(ankle+14)+' '+foot+' Q12 46 20 24 L25 -12',shape,3.8);
  draw('M'+(ankle-15)+' '+foot+' L-15 '+(foot-42)+' l8 10 3 -8 6 8 10 -12 L'+(ankle+13)+' '+foot+'Z',low,0);
  save(ankle,foot-8,front?long*.59:long*-.68,back?.89:1);
  draw('M-15 -13 Q-17 -3 -20 5 Q-26 20 -10 23 L20 23 Q34 21 30 10 Q28 0 15 -2 L13 -14',low,3.6);
  draw('M-15 2 Q-13 -6 15 -2 Q27 0 28 8 Q15 1 11 7 Q0 3 -15 12Z',back?'#c16c2b':'#f6a84b',0);
  ink('M-7 21 Q-10 14 -5 10 M9 22 Q6 11 11 9 M21 21 Q21 14 18 11',K,2.4);
  ink('M-16 -5 L-19 6',gold,2.4);end();end();end();
 }
 save(0,-122+bob,-.13*long+.025*run*sin(step));
 // Queue en contretemps.
 save(-86,-10,-.1+.45*Math.sin(.023*t)+long*-.85);
 draw('M0 19 C-39 9 -67 -20 -53 -64 Q-46 -76 -44 -58 C-46 -29 -16 -12 7 -9Z',fur,4);
 ink('M-51 -58 Q-56 -27 -36 -14',gold,3);end();
 leg(-40,3,1,false,true);leg(87,0,1,true,true);
 save(0,0,0,1+long*.13,1-crouch*.08);
 draw('M-100 -23 Q-76 -55 -13 -50 Q51 -88 97 -48 Q122 -30 104 18 Q83 63 23 43 Q-6 28 -55 40 Q-105 48 -110 5Z',fur,5);
 draw('M-92 -28 Q-58 -56 -6 -46 L-23 -37 Q30 -56 54 -39 Q-21 -25 -92 -28','#504651',0);
 ink('M-103 -15 Q-89 -47 -24 -48 M-20 -47 L-14 -47','#ffca62',3.3);
 draw('M24 -15 Q46 2 65 1 Q99 0 111 -18 Q110 17 89 31 L86 24 Q67 42 57 42 L61 35 Q31 34 24 -15',honey,2.2);
 end();
 leg(-79,1,0,false,false);leg(31,2,0,true,false);
 draw('M-9 -12 Q3 -63 47 -65 L60 -25 Q62 7 39 15 L38 9 L23 17 Q2 14 -9 -12',fur,0);
 ink('M-14 -14 Q-5 5 14 11 L9 3 L22 9','#554555',2.2);
 // Collier, anneau et médaille en laiton.
 save(49,-53+bob*.15,.1+.08*long);
 draw('M-65 -15 Q-4 19 74 -11 L69 13 Q-5 42 -69 8Z',g('#10b79b','#075860',27,-4),4);
 ink('M-62 -10 Q-6 21 70 -6','#77f6cd',2);
 for(let i=0;i<6;i++)O(-53+i*21,14-(i-3)**2*1.35,3.5,3.5,gold,1.3);
 save(30,18,.2*sin(t*.01)-.74*leap+.2*run);
 O(0,6,5,8,null,3,'#211624');O(0,6,5,8,null,1.4,gold);
 O(0,27,17,18,'#ae5124',3);O(0,24,16,16,g('#fff290','#f19817',26,10),2);
 ink('M-11 24 A11 11 0 0 1 3 12','#fff8c6',2);
 draw('M0 15 L3 21 10 22 5 27 6 33 0 30 -6 33 -5 27 -10 22 -3 21Z','#bc5d23',1,'#ffe896');
 end();end();
 // Grand plan de la tête, regard et sourcils mobiles.
 const nod=.058*sin(t*.005)-leap*.22+.10*settle+.07*run*cos(step)+.08*cloth;
 save(56+long*19,-99+6*sin(t*.006)+run*6*cos(step)+settle*12,nod,1.05);
 const earWave=.24*run*cos(step-.79)+.58*long+.15*crouch-.07*sin(.013*t);
 function ear(side){
  save(48*side,-36,earWave*side,side,1);
  draw('M-21 -15 Q9 -34 39 -5 Q49 3 35 18 L14 55 Q7 66 0 49 Q-14 3 -21 -15Z',g('#49404a','#141724',70,-20),4);
  draw('M0 -10 Q11 -8 28 6 Q15 20 9 37Z','#19151d',0);
  ink('M-9 -17 Q10 -24 33 -5',gold,2.5);
  end();
 }
 ear(1);
 draw('M-71 3 Q-70 -72 -17 -77 C41 -90 70 -56 72 -16 L79 24 Q75 65 28 67 L-29 60 Q-79 51 -71 3Z',g('#373c49','#12131b',115,-76),4.4);
 ink('M-63 -34 Q-40 -91 24 -72',gold,3.2);
 draw('M-47 -50 Q-20 -78 19 -68 L9 -61 Q33 -62 49 -46 Q12 -54 -4 -43 Q-27 -50 -47 -39Z','#504852',0);
 ear(-1);
 const blink=Math.min(1,Math.max(0,(Math.abs(t-2750)-12)/49));
 for(const side of [-1,1]){
  save(17+side*(30-5*leap),-12+side*2,side*.13);
  save(0,0,0,side>0?.89:1,blink*.93+.07);
  O(0,0,14,18,'#120f1c',2);O(1,1,12,15,'#fff2cd');
  O(4+leap*2,1,10.5,14,'#77401e',1.7);
  O(5+leap*2,0,8.5,11,'#1b1522');
  O(1,-6,4.7,5,'#fff');O(9,4,2,2,'#ffecb3');
  end();
  save(0,-25-3*sin(.008*t)+4*leap,side*(.10-.51*leap));
  O(0,0,12,7,'#e89438',2);O(-1,-2,9,3,'#ffbc5e');end();end();
 }
 const jaw=shout*17+2*Math.cos(.009*t);
 save(24,22);
 draw('M-40 1 Q-30 '+(63+jaw)+' 12 '+(45+jaw)+' Q40 '+(42+jaw)+' 36 -2Z',honey,4);
 draw('M-36 4 Q-20 '+(51+jaw)+' 9 '+(38+jaw)+' Q32 '+(34+jaw)+' 35 3Z','#501c24',3);
 draw('M-28 15 L-20 27 L-17 13 M26 12 L20 26 L14 14','#fff5d5',1.4);
 if(!cloth){save(-1,18+jaw*.45,.09);draw('M-11 0 Q-6 -5 12 0 C19 35 -17 41 -11 0Z','#f27776',2.6);ink('M1 3 L0 13','#b53945',2);end()}
 if(cloth){
  save(2,15,-.1+.32*sin(t*.014)*Math.exp(-Math.max(0,t-1700)*.0015)-.45*long);
  const hem=new Path2D('M-28 0 Q-49 14 -61 52 L-47 49 L-45 60 L-34 51 L-22 60 L-11 53 L-6 59 L4 54 L20 62 L30 55 L40 58 Q56 18 23 0Z');
  c.save();c.clip(hem);c.fillStyle='#ffddb5';c.fillRect(-65,-3,122,72);
  c.fillStyle='#b4222aaa';for(let j=-5;j<6;j++){c.fillRect(j*16,-4,8,74);c.fillRect(-65,j*15,120,7)}
  draw('M-24 1 Q-15 13 -36 66 L-22 66 L-10 4 M7 4 Q24 19 17 66 L36 62 Q38 25 7 4','#7b1d284d',0);c.restore();
  draw(hem,null,3);ink('M-16 9 L-23 32 M22 11 Q30 21 30 38','#81202e',2.5);
  end()
 }
 end();
 // Museau double et reflets du nez.
 draw('M-35 22 C-38 -1 3 -2 23 4 C42 -4 77 5 76 25 Q74 49 43 41 L26 34 Q12 46 -15 43 Q-35 39 -35 22Z',honey,3.5);
 ink('M26 18 L26 34 M-20 34 Q-23 39 -16 43',K,2.6);
 for(let s of [-1,1])for(let [x,y] of [[22,24],[34,21],[29,30]])O(26+s*x,y,1.7,1.9,'#5d271c');
 save(27,8,-.04,1+.06*sin(t*.017),1);
 draw('M-20 -5 Q-17 -17 0 -16 Q21 -16 22 -6 Q22 7 3 15 Q-12 17 -20 -5Z',g('#444655','#100f16',26,-12),3);
 O(-7,-8,8,3.2,'#a1a1a0',0,0,-.2);O(-10,-8,3,2,'#fff1c8');
 O(-10,3,4,3,'#0b0b13');O(13,2,4,3,'#0b0b13');
 end();end();end()
}

/* La ferme et le coup de filet. La lumière, le crochet, les appuis et les
   poussières dépendent du même temps de scène. Le bilan reste celui du moteur. */
function recolteV11(c,w,h,t,data) {
 const {farm,side}=data, {sin,cos,min,max,PI}=Math;
 const right=side===1,both=side==='both',a=right?data.entry.b:data.entry.a;
 const names=[data.player||'Joueur 1',data.rival||'Joueur 2'];
 const owner=both?names.join('  ·  '):names[+right];
 const face=a.faces?.[3]||0,high=face>0&&face===Math.max(...a.faces);
 const stolen=!!a.loss,dog=a.danger&&!stolen&&(a.id===34||a.extra===34),shield=!!a.shield&&a.danger>0;
 const empty=!stolen&&!dog&&!shield&&!high;
 const scale=min(w/505,h/554),W=w/scale,H=h/scale,U=W/2,V=H/2;
 const ground=max(132,min(188,H*.212)),K='#19182a',honey='#ffc24e',cream='#fff0c1';
 const clamp=x=>max(0,min(1,x)),P=(a,b)=>clamp((t-a)/(b-a)),Q=(a,b)=>{let v=P(a,b);return v*v*(3-2*v)};
 const out=(a,b)=>1-(1-P(a,b))**3;
 const pop=(a,b)=>{let n=P(a,b)-1;return 1+3*n**3+2*n**2};
 const n=i=>{const x=sin(i*17.134+47)*7121;return x-Math.floor(x)};
 const start=(x=0,y=0,r=0,sx=1,sy=sx)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(sx,sy)},end=()=>c.restore();
 const fade=alpha=>c.globalAlpha*=clamp(alpha);
 const grad=(x,y,j,k,...colors)=>{let l=c.createLinearGradient(x,y,j,k);colors.forEach((v,i)=>l.addColorStop(i/(colors.length-1),v));return l};
 const draw=(d,f,z=0,k=K)=>{let p=typeof d==='string'?new Path2D(d):d;if(f){c.fillStyle=f;c.fill(p)}if(z){c.strokeStyle=k;c.lineWidth=z;c.stroke(p)}return p};
 const ring=(x,y,r,s,f,z=0,k)=>{let p=new Path2D();p.ellipse(x,y,r,s,0,0,PI*2);draw(p,f,z,k)};
 const ink=(d,col=K,z=2)=>draw(d,null,z,col);
 function light(x,y,r,center,color='#ffe07400'){
  const l=c.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,center);l.addColorStop(1,color);
  c.fillStyle=l;c.fillRect(x-r,y-r,2*r,2*r);
 }
 const label=(txt,sz,x,y,col,sw=5,limit=W-22)=>{
  c.textAlign='center';c.textBaseline='middle';c.font='800 '+sz+'px Baloo,system-ui,sans-serif';
  c.strokeStyle=K;c.lineWidth=sw+3;c.strokeText(txt,x,y+3,limit);
  c.lineWidth=sw;c.strokeText(txt,x,y,limit);c.fillStyle=col;c.fillText(txt,x,y,limit);
 };
 const stamp=(str,sub,title)=>{
  start(0,ground+min(86,(V-ground)*.45),-.038,pop(1890,2220));
  const size=max(135,min(184,str.length*14.3));
  for(const s of [-1,1]){
   start(s*(size-12),9,0,s,1);
   draw('M-16 -21 L53 -15 L34 9 L53 38 L-14 32Z','#d26724',4);
   draw('M0 26 L-8 39 L21 32 L20 19','#753224',3);end()
  }
  start(0,0,0,size/170,1);
  draw('M-172 -37 Q0 -53 172 -37 L165 32 Q0 25 -165 32Z',grad(0,-42,0,35,'#fff093','#ffc342','#efa12e'),5);
  ink('M-164 -31 Q0 -45 164 -31','#fff9bd',4);
  ink('M-161 26 Q0 18 161 26','#bd561b',2.4);
  end();c.fillStyle='#192323';c.font='800 44px Baloo,system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
  c.fillText(str,0,-1,size*1.85);
  if(sub)label(sub,24,0,54,cream,4);end();
  const headY=-min(V*.72,236,V-108);
  start(0,headY,-.053+.008*sin(.005*t),dog?pop(1840,2120):pop(1750,2060));
  label(title,66,0,-3,grad(0,-32,0,18,'#fffdf2','#ffe998','#ffb33a'),9,W-40);end();
 };
 function sparks(x,y,at,count,length,loose=false){
  const u=P(at,at+650);
  if(!u||u===1)return;
  for(let i=0;i<count;i++){
   let ang=n(i)*2*PI,speed=(.3+.8*n(i+9))*length;
   let d=speed*(1-(1-u)**2),r=n(i*3+13);
   start(x+cos(ang)*d,y+sin(ang)*d+(loose?170:85)*u*u,ang+u*(loose?12:1),.6+r);
   fade((1-u)*2);
   if(loose)draw('M-10 0 Q-6 -9 12 -5 Q8 6 -10 0',[honey,'#7ec564','#e59235','#147b5e'][i%4],1.2);
   else draw('M-22 0 L6 -3 L14 0 L4 3Z',i%3?'#fff5b4':'#ffb229');end()
  }
 }
 function dust(x,y,at,direction=0){
  const v=P(at,at+620);if(!v||v===1)return;
  for(let i=0;i<18;i++){
   const k=n(i+4),z=18+15*k;
   start(x+(direction||Math.sign(n(i+11)-.5))*(12+146*n(i))*Math.sqrt(v),y-v*(20+48*k));
   fade((1-v)*.68);ring(0,0,z*Math.sqrt(v),z*.7*Math.sqrt(v),'#edaa53',1.8,'#a85629');
   ring(-3,-6,z*.8*Math.sqrt(v),z*.45*Math.sqrt(v),'#ffdf95');end()
  }
 }
 function sack(){
  draw('M-36 -149 L-49 -186 Q-28 -191 -17 -180 L-6 -201 L14 -188 L41 -195 L43 -182 L54 -179 L30 -148 C79 -112 101 -20 56 -6 Q5 8 -56 -6 C-96 -20 -84 -104 -36 -149Z',
   grad(-77,-100,84,-58,'#b56325','#f5b354','#ffcf70','#c97629','#88441f'),5);
  ink('M-68 -72 Q-61 -126 -30 -148 M-29 -156 L-41 -183','#ffed95',4.2);
  draw('M-47 -20 Q33 -9 62 -51 Q84 -38 55 -12 Q35 -5 -36 -9Z','#8d401b85');
  ink('M-21 -180 L-10 -149 M18 -177 L12 -149 M39 -178 L26 -159 M-37 -115 L-12 -144 M36 -123 L24 -146 M-59 -25 L-50 -40 M48 -19 L42 -31','#8b441e',3.3);
  for(let i=0;i<47;i++) {
   let x=114*(n(i+9)-.5),y=-100+78*n(i+1);
   ink('M'+x+' '+y+'l5 -3m-5 -2l4 6','#72381e43',1.1)
  }
  for(let i=0;i<2;i++){
   start(0,-151+i*9,.045);
   draw('M-41 -6 Q-55 0 -41 7 L36 4 Q50 1 36 -7Z','#136351',3);
   for(let j=-38;j<=36;j+=8)ink('M'+j+' -4l5 8','#77bd81',2);
   end()
  }
  if(dog||stolen){
   const loop='M24 -156 C36 -181 68 -177 60 -151 Q51 -137 27 -143';
   ink(loop,K,12);ink(loop,'#136351',7);ink(loop,'#8bd29b',2);
  }
  start(-3,-74,.06);ring(0,0,43,43,'#155343',3);ring(0,0,38,38,null,2,'#ffd57d');
  draw('M0 23 Q-6 -7 -28 -7 Q-24 13 -4 15 Q-8 -16 17 -24 Q24 3 2 7 L3 23Z','#ffe79a',1.6);
  ink('M1 7 L12 -11 M-2 15 L-18 2','#b18231');end();
 }

 // L'œil du crochet ancre le dernier brin. La corde se détend après
 // une parade, mais reste en tension pendant toute la montée du sac.
 function hook(x,y,ang,slack){
  const ox=x+7*cos(ang)+101*sin(ang),oy=y+7*sin(ang)-101*cos(ang);
  const sx=slack*(36*sin(.011*t)+13),tx=stolen?78:dog?111:84;
  const rope=new Path2D();rope.moveTo(ox,oy);
  const diff=-V-184-oy;
  rope.bezierCurveTo(ox+(tx-ox)*.27+sx,oy+diff*.27,ox+(tx-ox)*.62-sx*1.6,oy+diff*.62,tx,oy+diff);
  draw(rope,null,21,K);draw(rope,null,15,'#85502c');c.setLineDash([6,7]);draw(rope,null,13,'#e1a653');c.setLineDash([]);
  draw(rope,null,3,'#ffecae8c');
  start(x,y,ang);
  draw('M-8 -94 L23 -94 L22 -72 C66 -15 21 21 -22 3 Q-53 -8 -44 -56 L-17 -31 L-28 -30 C-26 1 32 -14 7 -52 L-8 -60Z',grad(-37,-67,44,-30,'#647786','#dceadf','#678397','#b5c8c0','#3b525a'),5);
  ink('M17 -70 Q55 -11 0 -6 M-41 -47 Q-42 -16 -22 -7','#fff5d5',3);
  ring(7,-101,21,21,'#7896a4',4);ring(7,-101,10,10,'#69401d',3);
  draw('M-11 -83 L24 -83 L24 -68 L-12 -68Z','#e7b553',4);

  ink('M-8 -78 L20 -78','#fff4ba',3);ring(5,-73,3,3,'#89603b');
  end()
 }
 function armor(x,y,theta,size,glow){
  start(x,y,theta,size);
  light(0,0,214,'#b3ffad');
  draw('M0 -105 Q54 -66 103 -76 Q104 66 0 116 Q-98 72 -103 -76 Q-53 -69 0 -105Z',grad(0,-96,0,105,'#fff49b','#fca92a','#bb6023','#ffcf4c'),6);
  draw('M0 -84 Q51 -55 83 -58 Q79 48 0 92 Q-76 48 -83 -58 Q-43 -55 0 -84Z',grad(0,-80,0,74,'#4ef5bb','#079782','#12445a'),4);
  draw('M0 -77 L0 82 Q-64 45 -76 -52Z','#d1ffdd42');

  for(let k of [-1,1]){
   start(0,0,0,k,1);
   ink('M5 -95 Q51 -65 95 -69 Q92 -7 75 28','#fff7a4',3);
   for(const [x,y] of [[85,-61],[67,33],[33,80]]){
    ring(x,y,5.4,5.4,'#a64928',1.8);ring(x,y-2,4.2,4.2,'#ffffbe')
   }
   end()
  }
  ink('M-41 0 L-8 31 L48 -28','#093f46',23);ink('M-41 -6 L-8 25 L48 -34','#fff5ac',16);
  if(glow>0){
   start();fade(glow);
   draw('M0 -105 Q54 -66 103 -76 Q104 66 0 116 Q-98 72 -103 -76 Q-53 -69 0 -105Z','#ffffae5e',6,'#ebffd1');
   end()
  }
  end()
 }
 function die(x,y,ang,sz,press){
  start(x,y,ang,sz*(1+press*.11),sz*(1-press*.1));
  light(0,0,134,'#ffdf67b8');
  draw('M-55 -54 L-39 -66 Q-31 -72 -17 -72 L49 -72 Q67 -72 67 -52 L67 25 Q67 38 59 44 L43 55Z',grad(-53,-52,65,41,'#ffe7a6','#f5a13e','#ae5923'),5);
  ink('M42 -49 L59 -64','#6b3422',4);
  draw('M-44 -56 H30 Q51 -56 51 -35 V39 Q51 59 31 59 H-44 Q-64 59 -64 39 V-36 Q-64 -56 -44 -56Z',grad(-24,-49,7,67,'#fffcd6','#ffe391','#e79229'),4);
  ink('M-57 37 V-35 Q-57 -49 -43 -49 H29 Q39 -49 41 -43','#ffffdc',4);
  ink('M-45 51 H27 Q41 51 41 36','#bf6726',3);
  const dots=face===6?[[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]]:
    [...(face%2?[[0,0]]:[]),...(face>=2?[[-1,-1],[1,1]]:[]),...(face>=4?[[1,-1],[-1,1]]:[])];
  for(const [u,v] of dots){
   const a=-6+u*29,b=v*30+2;
   ring(a,b+2,11,11,'#fff0a8');ring(a,b,10.5,10.5,'#12182b');ring(a,b+2,8,7.5,'#20403b');ring(a+2,b-2,3,2,'#7f9180');
  }
  end()
 }
 // Le sac parti laisse la place au débit exact de rendement de ce tour.
 function losses(){
  const p=pop(1830,2220);if(!p)return;
  const left=a.total[3]*5,lost=a.loss*5,initial=left+lost;
  start(0,ground-145,.033*(1-Q(2070,2340)),p);
  ring(0,20,129,97,'#43301d54');
  draw('M-135 -57 Q-135 -74 -115 -74 L115 -74 Q135 -74 135 -57 V62 Q135 80 114 80 H-114 Q-135 80 -135 62Z',
   grad(0,-72,0,76,'#175653','#082830'),5);
  ink('M-127 55 V-52 Q-127 -66 -111 -66 H112 Q127 -66 127 -50 V57 Q127 72 112 72 H-111 Q-127 72 -127 55','#ffdc80',3);
  label('Rendement',29,0,-36,cream,3,207);
  label(initial+' g',33,-67,6,'#ffbc99',3,104);
  ink('M-15 6 H11 M3 -2 L13 6 3 14',cream,4);
  start(69,6,0,.92+.15*pop(2210,2450));label(left+' g',35,0,0,'#ffef9f',3,109);end();
  const cut=lost/initial;
  ink('M-98 43 H98','#000d1d',17);ink('M-98 43 H98','#e57545',11);
  const remaining=1-cut*Q(2190,2690);
  if(remaining>0)ink('M-98 43 H'+(-98+196*remaining),'#55e1aa',11);
  if(t>2190&&t<2690)light(-98+196*remaining,43,20,'#ffffb3');
  end()
 }
 const decay=(at,speed,k)=>{let z=max(0,t-at)*.001;return sin(speed*z)*Math.exp(-k*z)};
 start(w*.5,h*.5,0,scale);
 c.lineJoin=c.lineCap='round';
 const beat=dog?1340:stolen?1000:1040,blow=P(beat,beat+340),easeOut=Q(1080,1350)-Q(1470,1920);
 const rebound=(dog?.088:.05)*easeOut;
 const rattle=t>=beat?(1-blow)**3*(dog?12:6):0;
 const pan=Q(300,1440),sweep=Q(1670,2300);
 const zoom=.99+.06*out(0,730)+rebound+.044*sweep;
 const cover=max(H*.985,W/1.49);
 start(rattle*sin(.091*t),rattle*cos(.063*t),-.023*easeOut,.97*zoom+.09);
 // Décor avec déplacement de caméra et lumière en contre-jour.
 const iw=cover*1.5, bgX=-iw/2+min((iw-W)*.38,95)*(1-pan),bgY=min(-V,(ground-cover*.78));
 if(farm?.naturalWidth){
  c.drawImage(farm,bgX,bgY,iw,cover);
  if(bgY+cover<V+10){c.save();c.translate(0,bgY+cover-1);c.scale(1,-1);c.drawImage(farm,bgX,-cover,iw,cover);c.restore()}
 } else {c.fillStyle=grad(0,-V,0,V,'#196076','#ffba45','#624231');c.fillRect(-W,-H,2*W,2*H)}
 light(bgX+iw*.37,bgY+cover*.37,240+sin(t*.004)*22,'#fff3b274');
 for(let i=0;i<43;i++){
  const x=(n(2*i+8)-.5)*W+60*sin(.001*t+n(i)*9),y=(n(i+21)-.5)*H-0.032*t;
  ring(x,y,1.1+n(i)*1.8,.9+n(i)*1.8,'#ffec91ae')
 }
 c.fillStyle=grad(0,-V,0,V,'#1d224988','#29163300','#29163300','#42232a00','#0a1e2bd9');c.fillRect(-W,-H,2*W,2*H);
 end();
 // Mise en place, prise du lien, poussée du sac et retombée.
 const launch=1-(1-P(815,1320))**2,land=P(1410,1910)**2,jump=launch-land;
 const travel=out(530,1150),preload=Q(670,796)-Q(796,910);
 const groundHit=Q(1860,1960)-Q(1960,2140);
 const dgX=-(min(420,U)+160)*(1-travel)-119+70*Q(815,1540)+6*land;
 const dgY=ground-102*jump;
 const dgScale=.63+.14*launch+.18*land;
 const run=Q(415,580)*(1-Q(690,880));
 const landSquash=.9*groundHit+.56*preload;
 const dogTilt=-.08*jump+.07*sin(t*.022)*run+.035*decay(1360,16,6);
 // La prise est calculée par le même pivot que la poignée cousue au col.
 const guarded=shield||(!dog&&!stolen);
 const attach=dog||stolen,drop=P(190,attach?792:beat);
 const settle=Q(790,1000),snag=dog?Q(1000,1330)-P(1380,1665)**2:0;
 const wind=stolen?P(1100,2110):0;
 const tug=decay(1000,19,4.6)*(attach?1:0);
 const knock=dog?decay(1665,21,6):0;
 const up=(V+ground+270)*wind**1.64+snag*61-(dog?min(0,knock)*46:0);
 const angle=stolen?.32*Q(1010,1330)+.16*decay(1200,9,2.4):dog?.21*snag-.17*knock:0;
 const sx=(dog?.88:1)*(1-.055*tug+.12*knock);
 const sy=(dog?.88:1)*(1+.067*tug-.16*knock);
 const pivotX=dog?63+80*Q(1210,1980):stolen?34+36*Q(1000,1810)+9*decay(1440,9,2.8):47;
 const pivotY=ground-(dog?.88:1)*154-up-8*tug+8*knock;
 const bx=pivotX-47*sx*cos(angle)-154*sy*sin(angle);
 const by=pivotY-47*sx*sin(angle)+154*sy*cos(angle);
 const stopY=ground-(shield?282:253);
 const push=decay(beat,18,6),bounce=P(beat,beat+710);
 const hx=guarded?15+121*(1-drop)+sin(PI*drop)*34+335*bounce:
  pivotX+4+93*(1-drop)+28*(drop-settle)+(dog?265*Q(1350,1840):0);
 const hy=guarded?stopY-(V+130)*(1-drop**1.65)-487*bounce+38*push:
  pivotY+16-(V+170)*(1-drop**1.63)+25*(drop-settle)-(dog?(V+ground+250)*P(1350,1970)**1.39:0);
 const rot=.34*sin(.009*t)*(1-Q(450,900))+(guarded?1.34*Q(beat,beat+440)-.45*push:dog?1.1*Q(1350,1820):angle*.36);
 start(rattle*sin(.091*t),rattle*cos(.063*t),-.035*easeOut,zoom);
 const floor=clamp(1-up/(V+118));
 if(floor>0){
  start(bx,ground+3,0,.79+.21*floor);fade(floor*.9);
  ring(0,0,96,16,'#36192366');ring(-5,-4,71,11,'#3a190f66');end()
 }
 if(dog)ring(dgX,ground+1,146*dgScale,16*(1-jump*.6),'#2d10226e');
 if(dog&&t>1310&&t<1740){
  start(12,ground-250);fade(min(out(1310,1350),1-P(1440,1740)));
  for(let i=0;i<27;i++){start(0,0,i*PI*2/27+t*.00023);draw('M78 -1 L1400 -89 L1400 50Z',i%2?'#ffcd4495':'#fff4a993');end()}
  light(0,0,212,'#fff7c0');end()
 }
 start(bx,by,angle,sx,sy);sack();end();
 if(!empty&&hy>-V-45){
  hook(hx,hy,rot,1-Q(716,1000)+(stolen?0:Q(beat,beat+240)));
  if(attach&&t>710&&(!dog||t<=1385)){
   // Le devant de la boucle vient recouvrir le crochet.
   start(bx,by,angle,sx,sy);fade(Q(800,968)*(dog?1-Q(1340,1385):1));
   ink('M58 -166 Q68 -135 25 -142',K,11);ink('M58 -166 Q68 -135 25 -142','#16705b',7);
   ink('M55 -154 L62 -152 M53 -149 L58 -144 M45 -148 L47 -141','#7fd98b',2);end()
  }
 }
 if(attach){
  sparks(dog?60:34,ground-147,998,8,66);
  dust(dog?19:-13,ground,1120,1);
 }
 if(stolen){
  // Fuite avec un sillage de quelques brins arrachés, plus lents que le sac.
  for(let j=0;j<12;j++){
   const age=t-1365-j*28;
   if(age>0&&age<755){
    const u=age/755;
    start(10+(n(j)-.5)*(94+105*u),ground-160-j*18-128*u+221*u*u,.5*j+u*6,1+n(j)*.4);
    fade(1-Q(1890+j*28,2120+j*28));
    draw('M-8 0 Q-3 -8 12 -5 Q6 7 -8 0',j%3?'#ffc677':'#9ed05d',1.8);
    ink('M-9 0 L6 -3','#87531a',1.2);end()
   }
  }
  losses()
 }else if(dog){
  const cloth=t<beat?0:.001+.999*Q(beat,beat+92),bark=Q(825,1160)-Q(1230,beat+41);
  // Le bout du foulard est entraîné par le crochet, puis attrapé par le chien.
  if(t<beat+126){
   const b=-.13*jump+.025*run*sin(.024*t),r=.058*sin(t*.005)-.22*jump+.1*landSquash+.07*run*cos(.024*t);
   const ex=56+jump*19+1.05*(26*cos(r)-37*sin(r)),ey=-99+6*sin(.006*t)+run*6*cos(.024*t)+12*landSquash+1.05*(26*sin(r)+37*cos(r));
   const dx=dgScale*(ex*cos(b)-ey*sin(b)),dy=dgScale*(-122+2.3*sin(.006*t)-5.5*run*cos(.048*t)+22*landSquash+ex*sin(b)+ey*cos(b));
   const mx=dgX+dx*cos(dogTilt)-dy*sin(dogTilt),my=dgY+dx*sin(dogTilt)+dy*cos(dogTilt);
   const cx=hx+80*sin(rot),cy=hy-80*cos(rot),rho=Q(1090,beat);
   const X=cx-48+rho*(mx-cx+48),Y=cy+rho*(my-cy);
   const snap=out(beat,beat+126);
   const tip='M'+X+' '+Y+' Q'+(X+(cx-X)*.42)+' '+(Y+8-42*snap)+' '+(cx+(X-cx)*snap)+' '+(cy+(Y-cy)*snap);
   start();fade(1-snap);ink(tip,K,20);ink(tip,'#ffeabd',14);c.setLineDash([6,8]);ink(tip,'#d4463b',14);c.setLineDash([]);
   ring(cx,cy,11,11,'#e34131',3);end();
   if(t<beat){
   start(X,Y,(.49+.32*sin(.011*t))*(1-rho)+rho*(dogTilt+b+r-.1-.45*jump+.32*sin(.014*t)),.71+rho*(dgScale*1.05-.71));
   const hem=draw('M-28 0 Q-49 14 -61 52 L-47 49 L-45 60 L-34 51 L-22 60 L-11 53 L-6 59 L4 54 L20 62 L30 55 L40 58 Q56 18 23 0Z','#ffddb5',3);
   c.clip(hem);c.fillStyle='#b4222aaa';
   for(let j=-5;j<6;j++){c.fillRect(j*16,-4,8,74);c.fillRect(-65,j*15,120,7)}
   draw('M-24 1 Q-15 13 -36 66 L-22 66 L-10 4 M7 4 Q24 19 17 66 L36 62 Q38 25 7 4','#7b1d284d',0);
   end()
   }
  }
  dust(-152,ground,818,-1);dust(91,ground,1670,1);dust(-15,ground,1902);
  start(dgX,dgY,dogTilt,dgScale);
  molosseV11(c,{t,leap:jump,run,settle:landSquash,cloth,shout:bark});end()
 }else if(shield){
  const deflect=Q(beat,beat+350),p=pop(535,1000);
  const x=8-23*deflect-13*push+3*sin(.004*t),y=ground-174+22*push+44*Q(1390,1870);
  if(p>0)armor(x,y,.014+.19*push-.035*deflect+.022*sin(t*.008),p*(1-.07*push-.26*Q(1390,1870)),(1-blow)*min(1,9*blow));
  if(t>beat&&t<beat+650){
   // La vague défensive se propage à partir du bord en laiton.
   const wave=P(beat,beat+610);
   start(x,y);fade(.95*(1-wave));
   for(let j=0;j<20;j++){
    const u=P(beat+16*j,beat+16*j+270);
    if(u<=0||u>=1)continue;
    const r=(j%2?1:-1)*PI*j/20;
    start((122+29*u)*sin(r),-(128+26*u)*cos(r),r,1+u);
    fade(1-u);
    draw('M-6 -4 L0 -8 L6 -4 L6 4 L0 8 L-6 4Z','#baffff54',1.8,'#ceffef');
    end()
   }
   end();
   for(let j=0;j<2;j++){
    const u=P(beat+j*100,beat+550+j*100);
    start(x,y,.12);fade(.73*(1-u));ring(0,0,110+u*130,119+u*151,null,6-4*u,'#8affec');end()
   }
  }
 }else if(high){
  // Une détente depuis le côté, un choc franc, une seconde chute plus courte.
  const approach=P(443,beat),down=P(beat,1490),late=P(1490,1820);
  const x=9-330*(1-approach)**2-14*down;
  const y=ground-182+164*(1-approach)**2+104*down*down-22*4*late*(1-late)+3*decay(1820,23,11);
  const theta=-(1-approach)*5.32-.39*push+.11*decay(1490,18,6)-.048*down;
  const pressure=push+.8*decay(1490,27,11)+.4*decay(1820,26,10);
  if(approach>0&&approach<.91){
   start(x,y,-.4);fade(1-Q(713,970));
   for(let j=-1;j<2;j++)draw('M-42 '+(j*21)+' l-94 19 94 -12Z',j===0?'#fff5a4':'#ffb73a');
   end()
  }
  if(approach>0)die(x,y,theta,.42+.58*approach-.21*down,pressure)
  sparks(-8,ground-45,1490,12,93);
 }else{
  start(0,ground-109,-.06,pop(670,1080));light(0,-18,172,'#ffc347');ring(0,0,58,58,'#156d57',5);
  ring(0,0,50,50,null,4,'#ffe390');label('0 g',36,0,2,cream,3,80);end()
 }
 if(!stolen&&!empty){
  const x=dog?9:15,y=dog?ground-256:stopY;
  if(blow>0&&blow<1){
   start(x,y,t*.0009,.4+blow*1.4);fade(1-blow);
   ring(0,0,84,84,null,(1-blow)*12,shield?'#72ffea':'#ffe17b');
   for(let i=0;i<9;i++){start(0,0,PI*2*i/9);draw('M46 0 L97 -7 L154 0 L96 4Z',i%2?'#fffac9':shield?'#4ef5bb':'#ffb229');end()}
   end()
  }
  sparks(x,y,beat,21,198);
  if(dog)sparks(55,ground-255,beat+24,8,95);
  if(dog)sparks(62,ground-4,1880,18,168,true)
 }
 end();
 // Rythme du plan. La lecture des grammes attend la fin de l'interception.
 if(t<950){
  start(0,-min(.56*V,224),-.045,.85+out(0,390)*.15);fade(out(0,255)*(1-P(653,950)));
  label(empty?'Récolte à vide':'Tentative de vol !',51,0,0,cream,8,min(498,W-57));end()
 }
 if(t>=1750){
  const loss=5*(a.loss||a.danger);
  const event=stolen?'−'+loss+' g volés':a.danger?loss+' g sauvés':'Aucun vol';
  const reason=shield?'+3 en rendement':high?'Dé de '+face+' en rendement':'';
  const tie=both?(a.danger?'Par joueur':empty?'':'Deux récoltes protégées'):'';
  stamp(event,[tie,reason].filter(Boolean).join('  ·  '),dog?'Gros molosse':shield?'Bouclier !':stolen?'Vol réussi !':high?'À l’abri !':'Rien à voler');
  if(!stolen)for(let i=0;i<24;i++){
   const glow=max(0,sin(t*.011+30*n(i)));
   if(!glow)continue;
   start((n(i+1)-.5)*W*.89,(n(i+77)-.5)*min(H,680),.25*i+t*.001,(4+12*n(i+8))*glow);
   fade(.92*Q(1740,2110));draw('M0 -1.2 Q.05 -.08 .69 0 Q.06 .06 0 1.2 Q-.06 .06 -.69 0 Q-.05 -.1 0 -1.2','#fff7ad');end()
  }
 }
 // Le cartouche reste attaché à l'écran durant le travelling et l'impact.
 const band=both?172:106;
 const tint=both?'#173842':right?'#8a3225':'#065348';
 const reveal=out(0,245);
 start(0,-V+41-52*(1-reveal),0,1);
 fade(reveal);
 start(0,0,0,band/110,1);
 draw('M-110 0 L-99 -23 H99 L110 0 L99 23 H-99 Z',grad(0,-22,0,28,tint,'#09242a'),5,'#182725');
 ink('M-107 0 L-97 -20 H97 L107 0 L97 20 H-97 Z',both?honey:right?'#ffb970':'#5affcb',2.4);
 end();
 label(owner,25,0,2,cream,2.4,2*band-30);
 end();
 end()
}

/* Double attaque de floraison. Le chronomètre appartient à la Table.
   Les deux impacts relisent le journal, même pendant un ralenti. */
function floraisonV11(ctx,w,h,t,data) {
  const c=ctx, tau=2*Math.PI, {entry:e}=data;
  const wide=w>h, ink='#071f24',milk='#fff8d5',gold='#ffd454';
  const unit=Math.min(w/(wide?7.25:4.57),h/(wide?3.76:6.42),w>1200?245:192);
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ramp=(a,b)=>clamp((t-a)/(b-a)), ease=x=>1-(1-x)**3;
  const pop=x=>1+2.55*(x-1)**3+1.55*(x-1)**2;
  const rnd=i=>{const a=Math.sin(i*72.127+91.77)*8934.731;return a-Math.floor(a)};
  const axes=['Terpènes','Cannabinoïdes','Visuel'];
  const look=(s,m,ax,pic,name,hit)=>({
    s,m,ax,pic,name,hit,
    x:w*.5+(wide?-2.48:1.04)*s*unit,y:h*.5+(wide?0:Math.min(2.28,1.66+.29*(h/unit-6.42)))*s*unit+(wide ? -.24:.006)*unit,
    bright:s>0?'#62ffcb':'#ffb438', shade:s>0?'#087364':'#ae3f20', pale:s>0?'#e1fff6':'#fff2b7',
    bolt:s>0?'#00ffda':'#ff7123'
  });
  // Cup.match conserve le dé d'origine. Le seul bouclier qui rapporte
  // des crans est celui qui intercepte une perte effective dans ce duel.
  const resolved=m=>({...m,shield:!!m.shield && m.shieldGain>0});
  const a=look(1,resolved(e.a),e.a.target??data.incoming,data.buddy,data.player||'Joueur 1',1540);
  const b=look(-1,resolved(e.b),e.b.target??data.target,data.opponent,data.rival||'Joueur 2',806);
  for(const z of [a,b]) {
    z.dx=z.x+z.s*(wide ? 1.47:-2.08)*unit;
    z.dy=z.y+(wide ? .738:-.066*z.s)*unit;
  }
  function at(x,y,r=1,angle=0){c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r)}
  function done(){c.restore()}
  function paint(fill,line,stroke) {
    if(fill){c.fillStyle=fill;c.fill()}
    if(line){c.lineWidth=line;c.strokeStyle=stroke||ink;c.stroke()}
  }
  function poly(p,...style) {
    c.beginPath();c.moveTo(p[0],p[1]);for(let k=2;k<p.length;k+=2)c.lineTo(p[k],p[k+1]);c.closePath();paint(...style)
  }
  function circle(x,y,r,...style){c.beginPath();c.arc(x,y,r,0,tau);paint(...style)}
  function box(x,y,l,h,r,...style) {
    c.beginPath();c.moveTo(x+r,y);
    c.arcTo(x+l,y,x+l,y+h,r);c.arcTo(x+l,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+l,y,r);
    c.closePath();paint(...style)
  }
  function grad(g,colors){colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
  const enamel=(y1,y2,...colors)=>grad(c.createLinearGradient(0,y1,0,y2),colors);
  const gilt=()=>enamel(-1.04,1.04,'#fff7b2','#ffb22b','#a34217','#ffed78','#fa9e1d');
  function glow(x,y,r,color){
    const g=grad(c.createRadialGradient(x,y,0,x,y,r),[color,color+'00']);
    circle(x,y,r,g);
  }
  function text(str,x,y,size,color,outline=0,max=8){
    c.font='800 '+(size*120)+'px Baloo,system-ui,sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    at(x,y,1/120);
    if(outline){c.lineWidth=outline*120;c.strokeStyle=ink;c.strokeText(str,0,0,max*120)}
    c.fillStyle=color;c.fillText(str,0,0,max*120);done()
  }
  function star(x,y,r,n,col,alt=.37,angle=0,edge=0) {
    const p=[];for(let i=0;i<2*n;i++){
      const len=i%2?r*alt:r;
      p.push(x+Math.sin(angle+tau*i/(2*n))*len,y-Math.cos(angle+tau*i/(2*n))*len)
    }poly(p,col,edge)
  }
  function field(z) {
    const s=z.s,side=(x,y)=>wide?[w/2+x+s*y*.21,h/2+s*y]:[w/2+s*y,h/2+x-s*y*.12];
    const l=wide?h:w,m=Math.max(w,h)*1.5;
    const seam=(wide?-1:1)*s*.035*unit;
    const g=grad(c.createRadialGradient(z.x,z.y,unit*.4,z.x,z.y,m*.54),[z.shade+'ef',s>0?'#063e3cd0':'#661e18d0','#06161bf6']);
    poly([...side(seam,-l),...side(seam-(wide?1:-1)*s*m,-l),...side(seam-(wide?1:-1)*s*m,l),...side(seam,l)],g);
    at(z.x,z.y,unit);
    // Calculer une seule fois les distances à la diagonale évite de
    // redécouper des centaines de points de trame au bord des deux camps.
    const u=s*(wide?-1:.12),v=s*(wide ? .21:1);
    const dist=((z.x-w/2)*u+(z.y-h/2)*v)/unit-.1;
    const action=ramp(z.hit-350,z.hit)*(1-ramp(z.hit,z.hit+260));
    for(let i=0;i<36;i++){
      const angle=(i+.38*rnd(i))*tau/36+t*.000034*s;
      const limit=Math.min(m/unit,dist/Math.max(.01,-u*Math.cos(angle)-v*Math.sin(angle)+.05));
      at(0,0,1,angle);
      const near=.63+rnd(i*2)*.75;
      poly([near,0,limit,-.048*limit,limit,.03*limit],i%3?'#ffe87e12':'#190e120e');
      const d=1.2+((rnd(i+100)*1.75-t*.00046+2)-.45*action)%1.75;
      if(d<limit)poly([d,0,Math.min(d+.67,limit),-.013,Math.min(d+.45,limit),.006],z.pale+(action>.5?'a0':'57'));
      done()
    }
    c.beginPath();
    for(let i=-11;i<=11;i++)for(let j=-11;j<=11;j++){
      const x=i*.199+(j%2)*.0995,y=j*.199;
      if(dist+u*x+v*y<0||x*x+y*y<1)continue;
      const r=.052*clamp((x*x+y*y-.98)*.41);
      c.moveTo(x-r,y);c.lineTo(x-r*.5,y-r*.87);c.lineTo(x+r*.5,y-r*.87);
      c.lineTo(x+r,y);c.lineTo(x+r*.5,y+r*.87);c.lineTo(x-r*.5,y+r*.87);c.closePath()
    }
    paint('#080e1f36');
    for(let i=0;i<12;i++){
      const x=4*(rnd(i+301)-.5),y=2.8-((rnd(i)*4.5+t*.0003)%4.5);
      if(dist+u*x+v*y>0)star(x,y,.021+.032*rnd(i+5),4,z.pale+'b0',.22,t*.001)
    }
    done()
  }
  // Médaillon et feuilles d’émail.
  const smooth=(a,b)=>{const u=ramp(a,b);return u*u*(3-2*u)};
  function badge(z){
    const {pic,s}=z,lag=t-z.hit;
    const force=lag>0?Math.exp(-lag/118):0;
    const start=ease(ramp(0,330));
    const jolt=Math.sin(lag*.041)*force*(z.m.shield?.045:z.m.hit*.063);
    const attack=(z===a?b:a).hit;
    const wind=smooth(attack-686,attack-410)*(1-smooth(attack-410,attack-334));
    const pulse=smooth(attack-406,attack-318)*(1-smooth(attack-318,attack-80));
    at(z.x+(wide?-s:0)*(2.2*(1-start)+jolt+.1*wind-.17*pulse)*unit,
      z.y+(!wide?s:0)*(2.4*(1-start)+jolt+.1*wind-.17*pulse)*unit,
      unit*(wide?.794:.825)*(1+.055*pulse+.012*Math.sin(3*t/540)),s*jolt*.48);
    circle(0,.067,1.066,'#060e1e91');
    circle(0,0,1.055,gilt(),.061);
    circle(0,0,.982,ink,.024,'#7d381d');
    circle(0,0,.93,z.shade,.025,z.bright);
    at(0,0);circle(0,0,.906);c.clip();
    if(pic?.naturalWidth){
      const size=Math.min(pic.naturalWidth,pic.naturalHeight)*(.87+.087*start-.084*wind-.075*pulse);
      c.drawImage(pic,(pic.naturalWidth-size)/2,(pic.naturalHeight-size)*(!wide&&z.s>0 ? .012 : .215),size,size,-.92,-.92,1.84,1.84)
    }else{
      star(0,0,.58,8,z.bright);star(0,0,.34,4,milk)
    }
    const shade=grad(c.createRadialGradient(0,-.08,.56,0,0,.93),['#07101c00','#061a26a5']);
    circle(0,0,.92,shade);
    poly([-1,-1,.49,-1,-1,.23],'#fffcc826');
    done();
    for(let i=0;i<14;i++){
      const angle=t*.00058*s+i*tau/14;
      circle(Math.cos(angle)*1.008,Math.sin(angle)*1.008,.022,milk,.012,'#8e4117')
    }
    for(const sign of [-1,1]){
      at(0,0);c.scale(sign,1);
      const f=pop(ramp(180,530));
      for(let i=0;i<6;i++){
        at(0,0,1,1.035-i*.231);
        at(1.043,0,Math.max(.001,f),-.71+.06*Math.sin(t*.004+i));
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.04,-.155,.296,-.106);c.quadraticCurveTo(.197,.065,0,0);
        paint(i%2?z.bright:gold,.024);
        poly([.028,-.004,.225,-.084,.092,-.005],z.shade);done();done()
      }
      done()
    }
    const glint=-.82+s*t*.001;
    star(Math.sin(glint),-Math.cos(glint),.11+.045*Math.sin(t*.013),4,milk,.2,.08);
    // Cartouche serti, fixé au bord extérieur.
    const top=!wide&&s<0;
    at(wide?-.068*s:0,top?-.97:(wide?1.098:.97),wide?.928:1,-.04*s);
    const width=Math.max(.56,Math.min(1.02,.37+z.name.length*.069));
    for(const sign of [-1,1]){
      at(0,0);c.scale(sign,1);
      poly([width-.18,-.07,width+.26,-.04,width+.135,.074,width+.23,.23,width-.24,.17],z.shade,.047);
      poly([width-.16,.045,width,.15,width-.24,.17],ink);done()
    }
    poly([-width+.08,-.174,width-.075,-.174,width,-.084,width,.115,width-.06,.172,-width+.058,.172,-width,.11,-width,-.1],
      enamel(-.17,.17,'#ffffb3','#ffc54c','#e88022'),.042);
    text(z.name,0,.026,.267,ink,0,width*2-.18);
    done();done()
  }
  // La face publiée reste identique avant et après le calcul de la paire.
  const face=z=>z.m.faces?.[z.ax]??0;
  const empty=z=>!face(z)&&!z.m.shield&&!z.m.hit;
  const marks=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
  function die(z){
    const {hit,m,s}=z,age=t-hit,damage=m.hit||0;
    const value=face(z);
    const recoil=age>0&&damage?Math.exp(-age/157)*Math.sin(age*.031):0;
    const force=(damage===2?.459:.248)*recoil;
    const gape=empty(z)?smooth(hit-196,hit-50)*(1-smooth(hit+95,hit+434)):0;
    const scale=.483*pop(ramp(85,365));if(scale<=0)return;
    // La mire se resserre sur la seule case attaquée avant l'impact.
    const focus=smooth(hit-497,hit-318)*(1-smooth(hit-57,hit+29));
    if(focus>.001&&!m.shield){
      const lock=smooth(hit-437,hit-81);
      at(z.dx,z.dy,unit, s*(1-lock)*.584+.03);
      c.globalAlpha*=focus;
      for(let j=0;j<4;j++){
        at(.737+.203*(1-lock),0);
        const color=s>0?'#ffb74c':'#80fff0';
        poly([-.068,0,.066,.084,.027,0,.066,-.084],color,.021);
        c.beginPath();c.arc(-.737-.203*(1-lock),0,.727+.203*(1-lock),.169,.398);
        paint(null,.018,color);
        c.beginPath();c.arc(-.737-.203*(1-lock),0,.727+.203*(1-lock),-.398,-.169);
        paint(null,.018,color);
        done();
        c.rotate(tau/4)
      }
      done()
    }
    const x=z.dx-(wide?1:0)*s*force*unit,y=z.dy+(!wide?1:0)*s*force*unit;
    at(x,y,unit*scale,(wide?-.094:.086)*s+recoil*(damage===2?.71:.36));
    const k=damage*.091*smooth(hit-8,hit+29)*(1-smooth(hit+29,hit+130));
    c.scale((wide?1-k:1+k)*(1+gape*.29),(wide?1+k:1-k)*(1+gape*.29));
    box(-1,-.82,2,2,.36,'#07152296',.18);
    box(-1,-.96,2,2.1,.36,value?'#ad5226':'#081e26',.12);
    if(value){
      box(-1,-1,2,2,.36,enamel(-1,1,'#fffdec','#fff5c3','#f9c672'),.065);
      box(-.882,-.882,1.764,1.764,.27,null,.046,'#ffffe9');
      poly([-.79,-.67,-.66,-.81,.417,-.81,-.807,.262],'#ffffff82');
      for(const id of marks[value]||[]){
        const px=(id%3-1)*.52,py=(Math.floor(id/3)-1)*.52;
        circle(px,py+.048,.19,'#fffbee');circle(px,py,.18,value===1?'#ba361c':ink);
        circle(px-.05,py-.06,.044,'#ffffff6b')
      }
      if(value===1&&age>0&&age<385){
        const q=ramp(hit,hit+385);
        c.globalAlpha=1-q;circle(0,0,.24+.426*q,null,.086*(1-q),'#f2702a')
      }
    }else{
      // La flèche traverse une ouverture qui s'élargit sous son souffle.
      circle(0,0,.737+gape*.04,'#05161d',.051,z.shade);
      c.setLineDash([.173,.115]);c.lineDashOffset=-t*.001;
      box(-.908,-.908,1.816,1.816,.323,null,.07,z.bright);c.setLineDash([]);
      c.globalAlpha*=1-gape;text('Vide',0,.088,.737,milk)
    }
    done()
  }
  function ribbon(z){
    const f=pop(ramp(65,332));if(f<=0)return;
    at(z.dx,wide?h/2+unit*1.374:z.dy+z.s*.995*unit,unit*f,-.025);
    const str=axes[z.ax]||'Floraison',size=Math.max(.744,Math.min(.983,str.length*.073+.213));
    poly([-size-.055,0,-size+.076,-.206,size-.066,-.206,size+.055,0,size-.07,.206,-size+.076,.206],ink,.032,z.bright);
    text(str,0,.037,.302,milk,0,size*2-.092);done()
  }
  // Blason en quatre pans, avec reflet mobile.
  function shield(z) {
    if(!z.m.shield)return;
    const f=pop(ramp(z.hit-265,z.hit-70))*(1-ramp(z.hit+154,z.hit+354));
    if(f<=0)return;
    const lag=t-z.hit,shock=Math.exp(-Math.max(0,lag)/133)*Math.sin(Math.max(0,lag)*.044);
    at(z.dx-(wide?1:0)*unit*.137*z.s*shock,z.dy+(wide?0:1)*unit*.167*z.s*shock,unit*f*.785,z.s*(.095*Math.sin(lag*.016)-.231*shock));
    const path=(scale,fill,outline,width)=>{
      at(0,0,scale);
      c.beginPath();c.moveTo(0,-.986);c.quadraticCurveTo(.43,-.75,.91,-.738);
      c.bezierCurveTo(.93,.09,.75,.66,0,1.029);c.bezierCurveTo(-.75,.66,-.93,.09,-.91,-.738);
      c.quadraticCurveTo(-.43,-.75,0,-.986);paint(fill,width,outline);
      done()
    };
    path(1.015,gilt(),ink,.093);path(.845,enamel(-.75,.9,'#41f1d8','#146998','#043655'),ink,.043);
    poly([0,-.79,.705,-.576,0,-.072,-.645,.135,-.724,-.562],'#9cfff94a');
    poly([0,-.79,0,.75,-.463,.31,-.654,-.095,-.71,-.566],'#a2fff541');
    star(0,-.045,.58,4,gold,.384,0,.052);star(0,-.045,.388,4,milk,.31);
    star(.52,-.53,.174,4,milk,.19,t*.002);
    done()
  }
  // Repère de tir commun à l'arc, au carreau et au premier contact.
  function pathFor(src,dest){
    const dx=dest.dx-src.x,dy=dest.dy-src.y;
    const L=Math.hypot(dx,dy)/unit,angle=Math.atan2(dy,dx);
    const stop=L-(dest.m.shield?.702:empty(dest)?0:.488);
    const start=1.281,span=stop-start;
    const curve=wide?-1.382*src.s:-1.264;
    const p=q=>{
      if(q>1){
        const d=q-1;
        if(dest.m.shield)return [stop-2.24*d,-2.71*d+1.114*d*d];
        return [stop+(span+.54)*d,-curve*1.306*d+.26*d*d]
      }
      const u=q*(.694+.306*q);
      return [start+span*u,curve*u*(1-u)]
    };
    return {angle,p,start,stop,span,curve}
  }
  function line(x1,y1,x2,y2,width,color){
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);paint(null,width,color)
  }
  // Petit arc de laurier. Au lâcher, les deux branches fléchissent en sens inverse.
  function bow(z,force,kick){
    const nock=.549-.33*force+.182*kick;
    const bend=.694-.195*force+.076*kick;
    const height=.617-.091*force;
    for(const dir of [-1,1]){
      at(0,0);c.scale(1,dir);
      line(nock,0,bend,height,.043,ink);line(nock,0,bend,height,.017,'#fff2b6');
      c.beginPath();c.moveTo(.823,-.033);
      c.bezierCurveTo(.867,.22,bend+.109,.421,bend,height);
      c.quadraticCurveTo(bend-.021,height-.05,bend-.107,height-.022);
      c.quadraticCurveTo(.711,.215,.669,.015);c.closePath();
      paint(enamel(.044,.54,'#fff6b8','#ffa518','#af4814','#ffe88f'),.032);
      c.beginPath();c.moveTo(.789,.079);c.quadraticCurveTo(.807,.231,bend-.018,height-.041);paint(null,.02,milk);
      // Encoche en feuille et ligature.
      at(bend,height,.92,force*.225-.35);
      poly([-.083,.005,-.154,.136,.026,.067,.046,-.034],z.bright,.028);
      poly([-.134,.112,-.017,.017,-.068,.083],z.shade);
      circle(0,0,.053,gold,.024);circle(-.005,0,.025,milk);
      done();done()
    }
    box(.647,-.128,.223,.256,.039,z.shade,.031);
    circle(.775,0,.132,gold,.027);circle(.775,0,.091,z.bright,.019);
    star(.775,0,.08,4,milk,.36,t*.007);
    return nock
  }
  function bolt(z){
    glow(-.252,0,.464,z.bolt);
    line(-.711,0,-.139,0,.092,ink);
    line(-.692,-.009,-.157,-.009,.053,gold);
    line(-.691,-.026,-.197,-.026,.018,milk);
    for(const s of [-1,1]){
      at(0,0);c.scale(1,s);
      poly([-.415,.026,-.572,.143,-.819,.152,-.712,.016],z.bright,.026);
      poly([-.666,.041,-.762,.122,-.534,.04],z.shade);
      line(-.661,.098,-.603,.044,.014,milk);done()
    }
    // Pointe d'émail dans une monture dorée.
    poly([0,0,-.356,-.174,-.305,0,-.356,.174],gold,.031);
    poly([-.018,0,-.292,-.116,-.239,0,-.292,.116],milk);
    poly([0,0,-.239,0,-.356,.174],z.bright,.01);
    circle(-.281,0,.083,ink);circle(-.281,0,.057,z.bolt);
    star(-.291,-.021,.067,4,milk,.28)
  }
  function shot(z,foe) {
    const {angle,p,start,span,curve}=pathFor(z,foe);
    const release=foe.hit-366,age=t-foe.hit;
    if(t<release-318||age>428)return;
    const u=(t-release)/366;
    const wind=smooth(release-258,release-56)*(1-smooth(release-56,release));
    const kick=Math.sin(Math.max(t-release,0)*.055)*Math.exp(-Math.max(t-release,0)/92);
    const aim=Math.atan2(curve,span);
    at(z.x,z.y,unit,angle);
    const ready=pop(ramp(release-318,release-122))*(1-smooth(release+77,release+291));
    if(ready>.001){
      // La main tire la corde, la relâche, puis l'arc absorbe le recul.
      at(start-.480*Math.cos(aim)-.097*wind-.089*kick,-.480*Math.sin(aim)-.065*Math.sin(aim)*wind,ready,aim-.042*kick+.126*(1-ready));
      c.translate(-.801,0);
      const nock=bow(z,wind,kick);
      if(u<=0){
        glow(nock,0,.281+.284*wind,z.bolt);
        at(nock+.732,0);bolt(z);done();
        for(let i=0;i<6;i++){
          const f=(t*.003+i/6)%1;
          const ang=i*2.39+t*.003;
          star(nock+Math.cos(ang)*.71*(1-f),Math.sin(ang)*.64*(1-f),.041*wind*f,4,milk,.22,ang)
        }
      }
      done()
    }
    if(u<=0){done();return}
    if(u<.473){
      const f=u/.473;
      at(start-.386*Math.cos(aim)+.43*f,-.386*Math.sin(aim),1,aim);c.scale(.441,1);
      c.globalAlpha*=(1-f*f)*.9;
      circle(0,0,.108+.624*ease(f),null,.075*(1-f)+.011,milk);
      circle(.293,0,.063+.449*ease(f),null,.042*(1-f)+.008,z.bright);
      done()
    }
    const blocked=foe.m.shield,miss=empty(foe),stop=!blocked&&!miss;
    const end=stop?Math.min(u,1):u,tail=Math.max(0,u-.621);
    const fade=1-clamp(age/(stop?139:blocked?384:360));
    if(tail<end&&fade>0){
      c.globalAlpha*=fade;
      const tip=p(end);
      // Les deux rubans suivent le même arc. Ils se resserrent au rebond.
      for(let j=0;j<4;j++){
        const upper=[],lower=[];
        for(let i=0;i<=24;i++){
          const f=i/24,q=tail+(end-tail)*f;
          const [x,y]=p(q),[nx,ny]=p(q+.001);
          const ang=Math.atan2(ny-y,nx-x),l=[.194,.119,.052,.025][j]*Math.sin(f*2.92);
          const wiggle=j===3?Math.sin(18*q+t*.01)*.141*Math.sin(f*Math.PI):0;
          upper.push(x+l*Math.sin(ang),y-l*Math.cos(ang)+wiggle);
          lower.unshift(x-l*Math.sin(ang),y+l*Math.cos(ang)+wiggle)
        }
        poly(upper.concat(lower),[z.bolt+'74',z.bolt,z.bright,milk][j])
      }
      // De minuscules étincelles dérivent après le passage des plumes.
      for(let k=0;k<14;k++){
        const lag=.463*rnd(k+78);if(lag>u)continue;
        const [px,py]=p(Math.min(end,u-lag));
        circle(px,py+lag*(rnd(k)-.5)*1.44,.012+.019*rnd(k+11),k%2?milk:z.bright)
      }
      if(u<=1||!stop){
        const before=p(end-.001);
        at(tip[0],tip[1],1,Math.atan2(tip[1]-before[1],tip[0]-before[0]));
        if(blocked&&age>0){
          // Un quart de tour derrière la gerbe de l'impact, puis une vrille résiduelle.
          const visible=smooth(foe.hit+17,foe.hit+67);
          c.globalAlpha*=visible;c.rotate((1-visible)*1.22+.087*Math.sin(age*.064))
        }
        bolt(z);done()
      }
    }
    done()
  }
  function impact(z,src){
    const age=t-z.hit,block=z.m.shield,damage=z.m.hit||0;
    if(age<0||age>=608)return;
    const {angle,stop}=pathFor(src,z);
    at(src.x,src.y,unit,angle);c.translate(stop,0);
    if(empty(z)){
      // Le souffle après une esquive se dissipe sans éclat d'impact.
      for(let j=0;j<3;j++){
        const f=clamp((age-j*58)/296);if(!f||f===1)continue;
        at(f*.932,0);c.scale(.408,1);c.globalAlpha*=(1-f);
        circle(0,0,.186+.492*f,null,.048*(1-f)+.008,j===1?milk:z.bright);done()
      }
      done();return
    }
    const k=block?1.125:damage===2?1:.684;
    const outer=block?'#57e7ff':damage?'#ff8b27':gold;
    const f=clamp(age/224),u=age/608;
    const radius=(.227+.687*ease(f))*k;
    if(f<1){
      at(0,0);c.globalAlpha*=1-f*f;
      star(0,0,radius,10,outer,.408,f*.159,.034);
      star(0,0,radius*.768,10,milk,.354,f*.142);
      circle(0,0,radius*1.117,null,.064*(1-f)+.001,milk);
      done()
    }
    for(let i=0;i<(block?21:damage===2?17:9);i++){
      const v=rnd(i+120)*tau,dist=(.43+.786*rnd(i+55))*ease(u)*k+.088;
      const s=.049+.063*rnd(i+81);
      at(Math.cos(v)*dist,Math.sin(v)*dist,s,v+u*(rnd(i+66)-.5)*17);
      c.globalAlpha*=1-u*u;
      if(i%3===0)star(0,0,1.22,4,milk,.224);
      else poly([0,-.39,1.423,0,.26,.56,-.44,.38],i%2?outer:gold,.13);
      done()
    }
    done();
    if(block){
      // Trois étincelles d'énergie remontent du blason avant la lecture du bonus.
      for(let j=0;j<3;j++){
        const f=clamp((age-84-j*45)/292);
        if(f===0||f===1)continue;
        const xx=(j-1)*.52+Math.sin(f*Math.PI)*.035;
        const yy=(wide?-1:-z.s)*(.121+.888*f);
        at(z.dx,z.dy,unit);
        star(xx,yy,.118*Math.sin(f*Math.PI),4,milk,.34,f*.883,.012);done()
      }
    }
    // Les crans perdus s'éjectent à l'impact, sans retirer de points du dé.
    for(let j=0;j<damage;j++){
      const q=clamp((age-j*37)/476);
      if(q<=0||q===1)continue;
      at(z.dx,z.dy,unit);c.globalAlpha*=1-q*q;
      const dir=j?1:-1;
      const px=dir*(.143+.906*q),py=-2.14*q+3.281*q*q;
      line(px-dir*.181,py+.161-.508*q,px,py,.043,gold);
      circle(px,py,.115-.04*q,ink,.024,gold);
      circle(px-.02,py-.028,.031,milk);done()
    }
  }
  function verdict(z){
    const lag=z.m.shield?91:0;
    const f=pop(ramp(z.hit+136+lag,z.hit+383+lag));if(f<=0)return;
    const {hit,shield}=z.m;
    const phrase=empty(z)?'Esquive !':'Dé à 1';
    const delta=shield?'+'+z.m.shieldGain:hit?'−'+hit:'';
    const hue=shield?'#78fff4':hit?'#ffca4e':'#a2ffe4';
    const yy=wide?h/2-1.024*unit:z.dy-z.s*.972*unit;
    at(z.dx+(wide?z.s*.086:-z.s*.041)*unit,yy,unit*f*(wide?.94:1),-.035*z.s);
    // Le dé garde sa face. Le cartouche sépare la frappe du bonus de score.
    const ww=delta?.916:.839;
    const H=delta?.315:.252;
    for(const dir of [1,-1]){
      at(0,0);c.scale(dir,1);
      poly([ww-.23,-H*.814,ww+.146,-H*.699,ww+.061,.012,ww+.151,H*.871,ww-.242,H*.718],z.shade,.034);
      poly([ww-.129,H*.71,ww+.151,H*.871,ww-.081,H*.09],ink);done()
    }
    box(-ww,-H,ww*2,H*2,.128,ink,.039,hue);
    if(hit){
      box(-ww+.053,-H+.052,.694,H*2-.104,.078,enamel(-.25,.25,'#fff7b2',hue,'#ee8d35'));
      text(delta,-ww+.393,.049,.401,ink,.004,.603);
      // Variation du cumul de la qualité, crans de Botte compris.
      const n=z.m.total[z.ax];
      text(String(n+hit),-.015,.049,.304,milk,0,.316);
      line(.187,-.004,.419,-.004,.04,hue);
      line(.337,-.073,.419,-.004,.04,hue);
      line(.337,.065,.419,-.004,.04,hue);
      text(String(n),.663,.046,.334,hue,0,.353);
    }else if(shield){
      text(delta,-.574,.045,.354,hue);
      text('Bouclier',.292,.038,.251,milk,0,1.04);
    }else text(phrase,0,.045,.3,hue,.016,1.476);
    done()
  }
  function center(){
    const initial=pop(ramp(20,265))*(1-ramp(321,503));
    const win=pop(ramp(1770,2080));
    if(initial>0){
      at(w/2,wide?h/2-.397*unit:h/2,unit*initial*(wide?.781:1),-.12);
      star(0,0,.825,14,ink,.53,t*.003,.027);
      star(0,0,.654,9,'#ffd44e',.43,-t*.003,.032);
      text('VS',0,.113,.716,ink,.16);text('VS',0,.077,.716,milk,.096);
      done()
    }
    if(win>0){
      at(w/2,h/2,unit*win,-.1);
      const title='Riposte !';
      if(wide) c.scale(.744,.744);else c.scale(.784,.744);
      poly([-1.28,.27,-.78,.008,-1.05,-.092,-.46,-.162,-.91,-.365,.355,-.162,1.17,-.265,.804,-.019,1.19,.079,.53,.154,.922,.333,-.373,.161],ink,.032,gold);
      text(title,0,.089,.42,'#9b4620',.096,1.72);
      text(title,0,.035,.42,gold,.041,1.72);
      star(.836,-.145,.121,4,milk,.21,t*.002);
      star(-.844,.13,.083,4,milk,.21,t*.002);
      done()
    }
  }
  c.save();
  c.lineCap=c.lineJoin='round';
  field(a);field(b);
  const x=w*.5,y=h*.5;
  c.beginPath();
  if(wide){c.moveTo(x-.105*h,0);c.lineTo(x+.105*h,h)}
  else{c.moveTo(0,y+.06*w);c.lineTo(w,y-.06*w)}
  paint(null,unit*.087,ink);paint(null,unit*.018,'#f8cb6c');
  for(const z of [a,b]){badge(z);ribbon(z);die(z);shield(z)}
  shot(a,b);shot(b,a);
  impact(b,a);impact(a,b);
  verdict(b);verdict(a);center();
  c.restore();
}

/* Le jury lit les quatre comparaisons du moteur. Tous les temps sont absolus,
   pour qu'un écran à 30 Hz et un écran à 120 Hz racontent le même verdict. */
function juryV11(ctx,w,h,t,data) {
  const c=ctx,e=data.entry,decided=e.winner!==0,redWins=e.winner<0,tied=!e.verdict&&decided;
  const rivals=[data.player||'Joueur 1',data.rival||'Joueur 2'];
  // L'édition 8 arrêtait la comparaison à la note la plus basse.
  const legacy=data.edition===8||(!decided&&!e.verdict&&e.sorted[0].some((n,i)=>n!==e.sorted[1][i]));
  const pi=Math.PI, sin=Math.sin, cos=Math.cos, ink='#071f24', cream='#fff5c8', gold='#ffc44b';
  const unit=Math.min(w/403,h/445), W=w/unit,H=h/unit, extra=Math.min(115,(H-445)/2);
  const clamp=x=>Math.min(1,Math.max(0,x)), p=(a,d)=>clamp((t-a)/d), out=x=>1-(1-x)**3;
  const ease=x=>x*x*(3-2*x), spring=x=>1+(x-1)**2*(3.25*x-1);
  const seed=n=>{const x=sin(n*263.327+33.116)*9141.91;return x-Math.floor(x)};
  const mix=(a,b,k)=>a+(b-a)*k;
  const look=(x,y,r,s=1,sy=s)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(s,sy)};
  const done=()=>c.restore();
  function hue(g,colors){colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
  const grad=(x,y,X,Y,...colors)=>hue(c.createLinearGradient(x,y,X,Y),colors);
  const glow=(x,y,d,...colors)=>hue(c.createRadialGradient(x,y,0,x,y,d),colors);
  function paint(path,fill,stroke,width=2){
    if(fill){c.fillStyle=fill;c.fill(path)}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(path)}
  }
  const shape=(d,...args)=>paint(new Path2D(d),...args);
  function oval(x,y,rx,ry,...args){const b=new Path2D();b.ellipse(x,y,rx,ry,0,0,pi*2);paint(b,...args)}
  const coin=(x,y,r,...args)=>oval(x,y,r,r,...args);
  function label(msg,x,y,sz,fill=cream,stroke=ink,weight=4,max=340){
    c.font='800 '+sz+'px Baloo, system-ui, sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    if(stroke){c.lineWidth=weight;c.strokeStyle=stroke;c.strokeText(msg,x,y+sz*.052,max)}
    c.fillStyle=fill;c.fillText(msg,x,y+sz*.052,max)
  }
  function star(x,y,r,n=5,fill=gold,stroke=ink,thick=1.6){
    const b=new Path2D();
    for(let i=0;i<2*n;i++){
      const a=i*pi/n-pi*.5,d=i%2?r*(n===4 ? .23 : .49):r;b.lineTo(x+d*cos(a),y+d*sin(a))
    }b.closePath();paint(b,fill,stroke,thick);
  }
  function glint(x,y,r,rot=0){
    look(x,y,rot,.75,1);
    star(0,0,r*1.6,4,'#ffe77b66',null);
    star(0,0,r,4,'#fffde9',null);
    done()
  }
  const check=!e.verdict,finish=check?2050:1480;
  const finals=p(finish,check?330:440), cy=-79-extra*.31;
  const metal=(x=-70,X=70)=>grad(x,0,X,0,'#a24e16','#ffa72d','#ffec7e','#fffacf','#ffce46','#ee8720','#ffdc5e','#853412');
  const cool=(x=-70,X=70)=>grad(x,0,X,0,'#41596e','#a6c8c0','#f0f3db','#fffdf5','#a2c6c6','#628694','#c6dfd0','#456873');
  const foil=decided?metal:cool;
  const field=redWins?'#813023':decided?'#265f42':'#2e556b';
  const accent=decided?'#ffcd56':'#c3eeed';
  const sealY=140+extra*.34;
  c.save();
  c.translate(w*.5,h*.5);c.scale(unit,unit);c.lineJoin='round';c.lineCap='round';
  // Lumière de la salle et rayons qui s'ouvrent derrière la récompense.
  c.save();
  c.globalAlpha*=out(p(0,170));
  c.fillStyle=glow(0,-30,Math.max(300,.55*H),'#142b2b55','#071e23b0','#071a20d8');
  c.fillRect(-W/2,-H/2,W,H);done();
  if(finals>0){
    const r=Math.hypot(W,H)*.75;
    look(0,cy,0);c.globalAlpha*=finals;
    const bright=redWins?'#ffd790':decided?'#fff39c':'#e5ffff';
    c.fillStyle=glow(0,0,r,bright+'db',field+'bb','#081e2610','#06151d00');
    c.fillRect(-r,-r,2*r,2*r);
    const rays=glow(0,0,r*.8,bright+'f8',bright+'48',bright+'00');
    for(let i=0;i<32;i++){
      const a=i*pi/16+t*.000118,b=a+.03+.084*seed(i);
      c.beginPath();c.moveTo(0,0);c.lineTo(cos(a)*r,sin(a)*r);c.lineTo(cos(b)*r,sin(b)*r);
      c.fillStyle=rays;c.fill();
    }
    for(let i=0;i<2;i++){
      const u=p(finish+215+i*205,685);
      if(u>0&&u<1)coin(0,0,49+out(u)*235,null,bright+Math.round(185*(1-u)**2).toString(16).padStart(2,'0'),8*(1-u)+.6);
    }
    done();
  }
  const arrivals=[40,317,594,871];
  const points=[0,0],beats=[0,0];
  e.signs.forEach((v,i)=>{
    const side=v>0?0:1, at=arrivals[i]+389;
    if(v&&t>=at){points[side]++;beats[side]=Math.max(beats[side],sin(pi*p(at,215))*(1-p(at,225)))}
  });
  const names=['Terpènes','Cannabinoïdes','Visuel','Rendement'];
  const scoreY=-112-extra*.62;
  function trim(x,y,dir,r){
    look(x,y,0,dir*r,r);
    shape('M2 0 Q33 -2 50 -11 Q38 1 4 3 Z',gold);
    shape('M14 4 L36 3 L29 6 L5 5Z',cream);
    star(55,-11,5,4,cream,null);
    done();
  }
  function stud(x,y,r=3){
    coin(x,y,r,'#c87326',ink,1);coin(x-.2*r,y-.32*r,.6*r,'#fff695');
  }
  // Deux fanions émaillés gardent les mêmes côtés du début à la fin.
  function score(y,travel){
    const slide=out(p(10,265)), after=out(p(1890,330));
    const a=travel?after:slide;
    if(a<=0)return;
    for(let j=0;j<2;j++){
      const side=j?1:-1, beat=beats[j];
      look(side*(86+265*(1-a)),y-6*beat,side*(1-a)*.32,1+.045*beat);
      if(beat>0){
        c.save();c.globalAlpha*=beat;coin(-side*48,-1,33+12*beat,null,gold,2.1);done();
      }
      shape('M-80 -25 L-69 -33 H66 L80 -21 V26 L65 35 H-66 L-80 25Z','#3c2616',ink,4);
      shape('M-80 -25 L-69 -33 H66 L80 -21 V20 L65 30 H-66 L-80 20Z',metal(-80,80),ink,2.4);
      const f=j?['#c45730','#943425','#61192b']:['#159e83','#047265','#02443f'];
      shape('M-75 -23 L-67 -28 H64 L75 -19 V18 L63 25 H-64 L-75 17Z',grad(0,-23,0,25,...f),ink,2);
      shape('M-72 -21 L-64 -25 H62 L69 -21 Q35 -23 -71 -14Z','#ffffff42');
      stud(side*68,-15,2.3);stud(side*68,14,2.3);
      const center=-side*48;
      coin(center,-1,22.4,'#052b30','#d49c57',2.2);coin(center,-1,19.5,'#08272d','#557277',1);
      const n=travel?e.points[j]:points[j];
      label(rivals[j],side*18,0,22,cream,ink,2.6,82);
      label(n,center,-1,39+10*beat,beat?gold:'#fff5cc',ink,3.8,36);
      if(beat>0){
        c.save();c.globalAlpha*=Math.min(1,beat*2.7);label('+1',center+side*22,-32-12*(1-beat),17,gold,ink,3.1,38);done();
      }
      if(beat>.01)glint(center-side*14,-18,18*beat);
      done()
    }
    look(0,y,-.15*(1-a),a);
    shape('M0 -23 L21 -1 L0 22 L-21 -1Z',metal(-20,20),ink,2.7);
    shape('M0 -17 L15 -1 L0 16 L-15 -1Z','#163d36',ink,1);
    star(0,-1,9,4,cream,null);
    done();
  }
  // Un point voyage seulement si le jury a donné l'avantage à cette ligne.
  // Les deux colonnes conservent leur propriétaire pendant le tri des notes.
  const rowY=i=>-40+i*(56+extra*.11)-extra*.17;
  const note=(j,i)=>[e.a,e.b][j].total[i];
  const sortRanks=[0,1].map(j=>{
    const order=[0,1,2,3].sort((a,b)=>note(j,a)-note(j,b)||a-b);
    return order.map((_,i)=>order.indexOf(i))
  });
  const sort=check?ease(p(1340,312)):0,fade=ease(p(finish,229));
  const axis=['La plus faible','Deuxième','Troisième','La plus forte'];
  const reached=i=>legacy?i===0:!tied||i<=e.tieIndex;
  const inspect=i=>check&&reached(i)?ease(p(1595+90*i,112)):0;
  if(fade<1){
    const titleY=-180-extra*.73,appear=out(p(0,245)), info=check?ease(p(1290,206)):0;
    look(0,titleY-(1-appear)*55-fade*90,-.025);
    c.globalAlpha*=appear*(1-fade);
    const heading=info<.5?'Le jury':'Départage',sz=info<.5?44:38;
    look(0,0,0,1,Math.max(.01,Math.abs(1-info*2)));
    for(const d of [-1,1])trim(d*(76+info*35),1,d,.87);
    label(heading,0,3,sz,'#895318',ink,8);
    label(heading,0,-1,sz,grad(0,-16,0,22,'#fffbd7','#ffe391','#f8af38'),ink,4);
    done();done();
    c.save();c.globalAlpha*=1-fade;score(scoreY-180*fade,false);done();
    const edge='M-155 -22 L-92 -23 L-32 -22 L44 -23 L154 -22 L167 -8 L164 1 L169 10 L155 22 L93 23 L-6 22 L-150 23 L-168 11 L-164 1 L-168 -11Z';
    function row(i){
      const start=arrivals[i],q=p(start,197),dir=i%2?1:-1,stamp=p(start+153,152);
      const nudge=sin(pi*stamp)*.018*(1-sort),crown=inspect(i)*(i===e.tieIndex?1:0);
      look(dir*(1-spring(q))*292+dir*fade*fade*364,rowY(i)+fade*fade*42,dir*((1-q)**2*.36+.006*(1-sort)+.19*fade),1+nudge+.026*crown);
      c.globalAlpha*=clamp(q*3.1)*(1-fade);
      return stamp;
    }
    for(let i=0;i<4;i++){
      const press=row(i),cursor=inspect(i),current=cursor*(i===e.tieIndex?1:0),dim=check&&!reached(i);
      if(dim)c.globalAlpha*=1-.54*sort;
      if(current){
        c.save();c.globalAlpha*=current;
        shape(edge,'#ffe479','#ffd458',8+3*sin(pi*current));
        done()
      }
      look(0,3,0);shape(edge,'#925531',ink,3.4);done();
      shape(edge,grad(0,-23,0,23,current?'#fffbd9':'#fffae0',current?'#ffdc72':'#fff0c1',current?'#f68d33':'#e9ba76'),ink,2.5);
      shape('M-146 -18 H150 M-146 18 H150',null,'#b67d3e',1);
      for(let j=0;j<20;j++){
        const u=(seed(i*20+j)-.5)*299,v=(seed(j*4+i)-.5)*32;
        c.fillStyle='#ab5b181d';c.fillRect(u,v,.3+seed(j*7)*2,1.1)
      }
      for(const d of [-1,1])stud(d*155,0,2.5);
      const axisTurn=ease(p(1310+i*26,269))*(check?1:0);
      look(0,0,0,1,Math.max(.012,Math.abs(1-2*axisTurn)));
      label(axisTurn<.5?names[i]:axis[i],0,0,22,dim&&axisTurn>.5?'#694321':'#102d2b',null,0,154);
      done();
      if(e.signs[i]===0&&press>0&&sort<1){
        c.save();c.globalAlpha*=1-sort;
        for(const d of [-1,1])label('=',d*91,0,18,'#8a4920',null);
        done()
      }
      if(cursor&&!current)for(const d of [-1,1])label('=',d*86,0,21*cursor,'#176153',null);
      if(current){
        // Marque le côté gagnant sans intercaler un signe entre le rang et sa note.
        look(-e.winner*72,0,0,-current*e.winner,current);
        shape('M-5 -7 L4 0 L-5 7 Z','#804215','#6d340b',1.2);done()
      }
      done();
    }
    // Pendant le classement, chaque note se place dans son couloir.
    // Les doublons restent dans leur ordre d'origine.
    for(let i=0;i<4;i++){
      const press=row(i);
      for(let j=0;j<2;j++){
        const d=j?1:-1,v=e.signs[i],rank=sortRanks[j][i],dy=rowY(rank)-rowY(i);
        const lane=dy>0?1:-1;
        const arc=dy===0?0:sin(pi*sort)*lane*29;
        const early=v===-d&&press>0, late=tied&&rank===e.tieIndex&&e.winner===-d;
        const wgt=(early?1-sort:0)+(late?inspect(rank):0);
        const stamp=sin(pi*press)*(early?1:0)*(1-sort)+sin(pi*inspect(rank))*(late?1:0);
        const scale=1+.13*stamp-.16*sin(pi*sort);
        look(d*(119+arc),dy*sort,.04*d*stamp,scale);
        if(rank>e.tieIndex&&tied)c.globalAlpha*=1-.48*sort;
        c.save();c.globalAlpha*=Math.max(wgt,sin(pi*sort));
        shape('M-26 -21 L29 -20 L34 -14 L32 17 L24 21 L-31 20 L-35 11 L-33 -14Z',wgt>.5?(j?'#a53824':'#057d5e'):'#ffe3a1',ink,2);
        if(wgt>.5)star(d*29,-13,9,5,gold,ink,1);
        done();
        label(note(j,i),0,0,29,wgt>.5?cream:'#523821',wgt>.5?ink:null,2);
        done()
      }
      done()
    }
    // La trajectoire reste à l'extérieur des chiffres avant de plonger
    // exactement dans la pastille de score, à l'instant de l'incrément.
    for(let i=0;i<4;i++){
      const v=e.signs[i],a=arrivals[i]+163,duration=226;
      if(!v||t<a||t>=a+duration)continue;
      const pos=u=>{
        const q=u*u*(2-u),k=1-q;
        return [-v*(k*k*119+2*q*k*(196+i*12)+38*q*q),mix(rowY(i),scoreY-1,q*(2-q))-32*sin(pi*q)]
      };
      const f=p(a,duration),[x,y]=pos(f);
      for(let j=7;j>0;j--){
        const [u,z]=pos(Math.max(0,f-j*.036));
        coin(u,z,9-j, j>3?'#ffc73584':'#ffed86bf')
      }
      coin(x,y,28,glow(x,y,28,'#fff483de','#ffc53d00'));
      look(x,y,-v*(f*1.257-.12),1+.2*sin(pi*f));
      star(0,0,15,5,'#ffb62e',ink,2);star(0,-1,11,5,'#fff592',null);done()
    }
    if(check&&sort){
      c.save();c.globalAlpha*=sort*(1-fade);
      const msg=tied&&inspect(e.tieIndex)>.6?'Première différence  ·  '+e.sorted[0][e.tieIndex]+' contre '+e.sorted[1][e.tieIndex]:
        (legacy?'Seule la plus faible note compte':!tied&&inspect(3)>.4?'Quatre notes identiques':'De la plus faible à la plus forte');
      label(msg,0,rowY(3)+48,20,gold,ink,4,363);done()
    }
  }
  if(t<=finish){done();return}
  // L'horloge de la récompense commence à la fin de la comparaison.
  t=1560+(t-finish)*(check?1.32:1);
  // Deux jets de confettis. Les morceaux de papier basculent sur leurs
  // tranches, ralentissent horizontalement, puis retombent sous leur poids.
  function stream(front){
    const colors=decided?['#fffbd3','#ffbc28','#40d69b','#ff754b','#ffe456']:['#adcfbf','#ebefc7','#719d95'];
    for(let i=front?1:0;i<(decided?114:30);i+=2){
      const k=seed(100+i),u=(t-1760-seed(16+i)*420)/1000;
      if(u<0)continue;
      const j=seed(i+4),z=seed(i+58),s=i%4<2?1:-1;
      const x=s*(73+(27+z*W*.38)*(1-Math.exp(-u*2.7)))+sin(7*u+i)*14;
      const y=cy+75-u*(175+320*k+extra*1.6)+u*u*333;
      if(y>H/2+15||Math.abs(x)>W/2+18)continue;
      look(x,y,i+u*(6+4*z),(.2+Math.abs(cos(u*7+i)))*(front?1.12:.9),front?1.12:.9);
      c.fillStyle=colors[i%colors.length];c.globalAlpha*=front ? .97 : .72;
      if(i%5===0)star(0,0,5+j*3,4,c.fillStyle,null);
      else c.fillRect(-2.2,-4-j,4.4,8+j*4);
      done();
    }
  }
  if(decided)stream(false);
  // Quelques étincelles demeurent sur les bords après le bouquet initial.
  if(decided&&t>2130){
    for(let i=0;i<18;i++){
      const u=p(2140+i*48,440);
      if(u<=0||u>=1)continue;
      const a=i*2.40+t*.000095,r=160+seed(i*13)*50+out(u)*35;
      glint(cos(a)*r,cy+sin(a)*r,13*sin(u*pi),u*.8);
    }
  }
  // Couronne de feuilles martelées, une feuille après l'autre.
  if(decided)for(const s of [-1,1]){
    look(0,cy,0,s,1);
    const growth=out(p(1790,520));
    if(growth>0){
      const a=.5-growth*1.25;
      c.beginPath();c.ellipse(0,13,137,123,0,a,.74);
      c.strokeStyle=ink;c.lineWidth=6;c.stroke();c.strokeStyle=accent;c.lineWidth=2;c.stroke();
    }
    for(let i=0;i<10;i++){
      const a=.62-i*.136, k=spring(p(1770+i*36,183));
      if(k<=0)continue;
      look(137*cos(a),13+123*sin(a),a+.029*sin(.006*t+i),k);
      for(const d of [-1,1]){
        look(0,0,d*.79,d*(1-i*.022),1-i*.022);
        shape('M0 0 Q-12 -17 3 -36 Q13 -16 0 0Z',foil(-6,7),ink,1.9);
        shape('M0 -3 L3 -30 Q9 -17 0 -3Z','#a05119');
        done()
      }done()
    }done()
  }
  // Médaillon commun. Les reflets restent sous le bord serti.
  function portrait(pic,x,y,r,sweep,tone=field){
    look(x,y,0,r/52);
    coin(0,0,52,'#572a18',ink,3.6);
    coin(0,-2,51,foil(-51,50),ink,2.3);
    coin(0,-2,45,tone,ink,2.5);
    coin(0,-2,40,'#134737',cream,1.2);
    if(pic&&pic.naturalWidth&&pic.naturalHeight){
      c.save();c.beginPath();c.arc(0,-2,39,0,2*pi);c.clip();
      const m=Math.min(pic.naturalWidth,pic.naturalHeight)*.87;
      c.drawImage(pic,(pic.naturalWidth-m)/2,(pic.naturalHeight-m)*.22,m,m,-40,-42,80,80);
      done()
    }else star(0,-1,33,5,foil(-32,32),ink,3);
    for(let j=0;j<12;j++){
      const a=pi*j/6;
      coin(cos(a)*47.7,sin(a)*47.7-2,1.65,'#593722');
      coin(cos(a)*47.7,sin(a)*47.7-2.7,1.1,'#fffee0')
    }
    const shine=p(sweep,630);
    if(shine>0&&shine<1){
      c.save();c.beginPath();c.arc(0,-2,51,0,2*pi);c.clip();
      c.translate(-95+190*shine,0);c.rotate(.42);
      c.fillStyle='#fffee76a';c.fillRect(0,-92,9,184);c.fillRect(15,-92,3,184);done()
    }
    done()
  }
  if(decided){
    // L'élan porte la coupe au-dessus de son socle. Le pied s'immobilise
    // avant les anses, qui ont leur propre petite vibration après l'impact.
    const rise=out(p(1620,282)),landing=p(1902,141),landed=2043;
    const ring=Math.max(0,t-landed),flex=Math.exp(-ring*.007)*sin(ring*.032);
    const k=rise*(1+.055*(1-landing)*rise);
    const height=156*(1-rise)-23*rise*(1-landing*landing);
    if(k>0){
      look(0,cy+108+height,.23*(1-rise)-.022*flex,k*(1+flex*.025),k*(1-.055*flex));c.translate(0,-108);
      for(const d of [-1,1]){
        look(0,0,0,d,1);
        c.translate(73,-75);c.rotate(-.05*flex);c.translate(-73,75);
        const handle='M70 -74 C128 -112 146 -34 86 -14 Q62 -7 54 14';
        shape(handle,null,ink,19);shape(handle,null,metal(55,125),13);
        shape('M77 -77 C118 -98 136 -44 90 -21',null,'#fff394',3);
        stud(83,-76,7);done();
      }
      shape('M-11 38 Q-7 75 -27 80 L-51 88 V102 H51 V88 L27 80 Q7 75 11 38Z',metal(-45,45),ink,4);
      oval(0,60,19,7,metal(-19,19),ink,2.7);
      shape('M-60 92 Q0 83 60 92 L69 108 L-69 108Z',metal(),ink,3.5);
      shape('M-81 -89 L81 -89 Q79 48 0 52 Q-79 48 -81 -89Z',metal(-96,85),ink,4);
      shape('M-74 -82 Q-68 20 -12 39 Q-69 12 -51 -82 Z','#fff4ad88');
      shape('M70 -82 Q69 19 9 44 Q54 15 54 -82Z','#b44d1d99');
      shape('M-89 -93 Q0 -78 89 -93 L86 -72 Q0 -58 -86 -72Z',metal(-95,87),ink,3);
      oval(0,-93,89,10,metal(-96,87),ink,3.6);
      oval(0,-94,77,5.9,grad(-76,0,76,0,'#ffde6e','#aa4b18','#752810','#ed9335'));
      shape('M-80 -84 Q-43 -77 6 -79',null,'#fff9c9',3.3);
      for(const d of [-1,1]){
        look(0,0,0,d,1);
        shape('M48 -43 Q76 -32 51 3 Q60 -17 49 -20 Q62 -35 48 -43Z',metal(42,65),'#8f5729',1.8);
        for(let i=0;i<5;i++)stud(54+i*5,-69-1.6*i,1.9);
        done()
      }
      portrait(redWins?data.opponent:data.buddy,0,-9,52,2240);
      done();
      for(const d of [-1,1]){
        const u=p(2020,560);
        glint(d*82,cy-90+height,23*sin(pi*u),.6*u);
        for(let n=0;n<4;n++){
          const q=sin(pi*p(1850+n*233+d*43,460));
          if(q>0)glint(d*(104+seed(n)*71),cy+25-n*41,(10+6*seed(n+22))*q,.22);
        }
      }
    }
  }else{
    // Équilibre. Deux plateaux suspendus partagent l'axe du balancier.
    // Les points d'attache suivent le fléau pendant tout le mouvement.
    const arrive=out(p(1600,275)),u=Math.max(0,t-1800);
    const tilt=.17*(1-arrive)+.23*Math.exp(-u*.0037)*cos(.013*u);
    if(arrive>0){
      look(0,cy+66*(1-arrive),0,arrive);
      shape('M-17 73 L-7 -74 H7 L17 73 39 85 48 103 H-48 L-39 85Z',cool(-22,22),ink,4);
      shape('M-7 61 H7 M-8 71 H8 M-33 86 H33',null,ink,2.5);
      look(0,-73,tilt);
      shape('M-117 -11 Q-88 3 0 -15 Q88 3 117 -11 L112 5 Q76 12 0 0 Q-76 12 -112 5Z',cool(-115,115),ink,4);
      for(const d of [-1,1])stud(107*d,-3,6);
      done();
      coin(0,-73,19,cool(-18,18),ink,3);
      star(0,-73,12,5,gold,ink,2);
      for(const d of [-1,1]){
        const bx=107*d*cos(tilt)+3*sin(tilt),by=-73+107*d*sin(tilt)-3*cos(tilt);
        const swing=.082*Math.exp(-u*.0038)*sin(u*.018-1.3);
        look(bx,by,swing);
        for(const z of [-1,1]){
          look(0,0,0,z,1);
          shape('M0 0 L59 128',null,ink,6);
          shape('M0 0 L59 128',null,'#fce8a9',3);
          for(let j=1;j<8;j++)stud(j*7.37,j*16,2.3);
          done()
        }
        portrait(d<0?data.buddy:data.opponent,0,79,51,2170+(d+1)*124,d<0?'#006854':'#943425');
        shape('M-65 124 Q0 134 65 124 Q55 144 0 146 Q-55 144 -65 124Z',cool(-65,65),ink,3.5);
        shape('M-52 132 Q0 140 52 132',null,'#638484',2.2);done()
      }
      look(0,0,0,spring(p(2230,350)));
      coin(0,0,30,cool(-29,29),ink,3);coin(0,0,24,'#135856',ink,2);
      shape('M-11 -6 H11 M-11 6 H11',null,cream,6);done();
      done()
    }
  }
  if(decided)stream(true);
  score(sealY+(1-out(p(1890,330)))*80,true);
  // Le ruban se déroule avec un léger retard sur le trophée.
  const roll=spring(p(1900,361)), tail=out(p(1980,310));
  if(roll>0){
    look(0,51+extra*.05+(1-roll)*58,-.045+(1-roll)*.28,roll,Math.sqrt(roll));
    const color=redWins?['#d26b3e','#993c30','#711d2b']:decided?['#1fac83','#00705e','#02443c']:['#478e98','#1a626c','#10394c'];
    for(const d of [-1,1]){
      // Le bout libre du tissu tarde à s'immobiliser.
      const lag=Math.max(0,t-2080-d*42);
      look(d*111,0,d*.153*Math.exp(-lag*.0048)*sin(lag*.019),d*tail,1);
      shape('M0 -18 L81 -26 L64 3 L81 34 L20 48 L2 39Z',grad(0,-20,0,44,...color),ink,4);
      shape('M24 -8 L71 -17 M22 41 L71 30',null,accent,2);
      shape('M20 48 L43 30 L2 12Z',ink,ink,2);done()
    }
    const band='M-154 -36 Q0 -55 154 -36 L154 29 Q0 10 -154 29Z';
    look(0,5,0);shape(band,'#422a1a',ink,4);done();
    shape(band,grad(0,-42,0,24,...color),ink,4);
    shape('M-148 -30 Q0 -48 148 -30 M-148 23 Q0 4 148 23',null,accent,2.6);
    shape('M-144 -25 Q0 -43 144 -25',null,'#fff3b187',1);
    for(const d of [-1,1])star(134*d,-5,10,5,accent,ink,1.8);
    const title=decided?(rivals[redWins?1:0]==='Toi'?'Tu gagnes !':rivals[redWins?1:0]+' gagne !'):'Match nul';
    const sz=decided?42:55;
    label(title,0,-6,sz,'#6b3517',ink,7,239);
    label(title,0,-10,sz,grad(0,-28,0,15,'#fffdea','#fff3bd',accent),ink,3.8,239);
    done();
  }
  if(check){
    const pair=tied?[e.sorted[0][e.tieIndex],e.sorted[1][e.tieIndex]]:null;
    const msg=tied?'Départage  ·  '+pair[0]+(redWins?' < ':' > ')+pair[1]:legacy?'Même note la plus faible':'Mêmes notes après le tri';
    c.save();c.globalAlpha*=p(2110,180);
    label(msg,0,sealY+56,21,cream,ink,5,365);done();
    // L'écran haut garde la preuve du départage sous chaque score.
    if(H/2-sealY>104){
      for(let j=0;j<2;j++)for(let i=0;i<4;i++){
        const a=p(2240+i*50,215);
        if(!a)continue;
        const chosen=tied&&i===e.tieIndex,equal=legacy?i===0:!tied||i<e.tieIndex;
        const earned=chosen&&e.winner===(j?-1:1);
        look((j?86:-86)+(i-1.5)*37,sealY+84+(1-out(a))*12,0,1,1);
        c.globalAlpha*=a*(equal||chosen?1:.63);
        shape('M-16 -9 L-12 -13 H12 L16 -9 V9 L12 13 H-12 L-16 9Z',earned?gold:chosen?'#fce5b1':equal?'#143f43':'#062024',chosen?ink:'#5c9594',1.8);
        label(e.sorted[j][i],0,0,18,chosen?ink:cream,null,0,28);
        done()
      }
    }
  }
  done();
}

/* Les 24 Bottes · Arène V11.3. Dessin par temps, sans état partagé. */
const KqBottes11=(()=>{
/* Huit petites scènes dessinées dans le repère du médaillon. Temps en secondes. */
function vignette1(c,id,t){
 const {PI,sin,cos,min,max,sqrt}=Math,ink='#102529',ivory='#fff4bc',rim='#ffd55d',dark='#0b5550';
 const sat=v=>min(1,max(0,v)),mix=(a,b,u)=>a+(b-a)*u;
 const ease=v=>(v=sat(v),v*v*(3-2*v)),p=(a,b)=>ease((t-a)/(b-a));
 const spring=(a,d)=>{let v=sat((t-a)/d)-1;return 1+v*v*(3*v+2)};
 const rnd=i=>{const z=sin(i*23.417+1.23)*7629.383;return z-Math.floor(z)};
 const at=(x=0,y=0,a=0,w=1,h=w)=>{c.save();c.translate(x,y);c.rotate(a);c.scale(w,h)},back=()=>c.restore();
 const linear=(x,y,X,Y,...colors)=>{let g=c.createLinearGradient(x,y,X,Y);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g};
 const teal=(a,b)=>linear(a,-5,b,8,'#0e5554','#19c5ab','#078e83','#075158');
 const orange=(a,b)=>linear(a,0,b,0,'#a24e27','#ef9342','#ffc266','#dd7130','#a34a24');
 const metal=(a,b)=>linear(a,0,b,0,'#55727a','#fff2c9','#adbec1','#536775');
 const gold=()=>linear(-14,-22,13,28,'#fff8a8','#ffc243','#e57721');
 const glaze=()=>linear(-15,-20,12,17,'#ffffef','#fff0cb','#e2b27a');
 function path(v,f,z=2.8,k=ink){
  let s=typeof v==='string'?new Path2D(v):v;
  if(f){c.fillStyle=f;c.fill(s)}
  if(z){c.strokeStyle=k;c.lineWidth=z;c.stroke(s)}return s
 }
 const stroke=(d,col=ink,w=1.8)=>path(d,null,w,col);
 const oval=(x,y,w,h,f,z=0,k,r=0)=>{let a=new Path2D();a.ellipse(x,y,w,h,r,0,PI*2);return path(a,f,z,k)};
 const box=(x,y,w,h,r,f,z=2.8,k)=>{let a=new Path2D();a.roundRect(x,y,w,h,r);return path(a,f,z,k)};
 const shine=(x,y,r,s=1)=>{if(s<.01)return;at(x,y,.23,r*s);path('M0 -1.3 Q.07 -.1 .85 0 Q.07 .12 0 1.3 Q-.08 .11 -.85 0 Q-.08 -.1 0 -1.3',ivory,0);back()};
 function glow(x,y,r,col='#ffd448a2'){
  let a=c.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,col);a.addColorStop(1,'#ffb13700');
  c.fillStyle=a;c.fillRect(x-r,y-r,2*r,2*r)
 }
 // Le liseré des perles reprend le ciel, le point de lumière reste décentré.
 function bead(x,y,r){
  if(r<.06)return;
  oval(x+.28*r,y+.45*r,r*1.1,r*.82,'#11273968');
  oval(x,y,r,r*.93,linear(x-r,y-r,x+r,y+r,'#fcfff2','#72fff3','#028abf','#76ebfb'),.48,ink);
  oval(x-r*.35,y-r*.38,.35*r,.23*r,'#fff',0,ink,-.52)
 }
 function rivet(x,y,r=2.2){
  oval(x,y+.9,r,r,ink,.6);oval(x,y,r,r,metal(x-r,x+r),.8);
  stroke('M'+(x-r*.55)+' '+(y+r*.4)+'l'+r+' '+(-r*.8),ink,.65)
 }
 function wake(x,y,rx,ry,z,tone='#8ffdf5'){
  if(z<=0||z>=1)return;
  at(x,y);c.globalAlpha*=sin(z*PI)**1.35;
  oval(0,0,rx*z,ry*z,null,1.9-z,tone);back()
 }
 function splash(x,y,start,span,count){
  for(let i=0;i<count;i++){
   let k=(t-start-i*span)/.49;
   if(k<=0||k>=1)continue;
   let a=i%2?1:-1;
   wake(x,y,18,3,k);
   for(let j of [-1,1])bead(x+j*k*(10+14*rnd(i+j)),y-k*(1-k)*(23+39*rnd(i+a*j)),(1.2+1.6*rnd(i+j))*sin(k*PI)**.56)
  }
 }
 function mote(x,y,w,h,amount,n=12){
  for(let i=0;i<n;i++){
   let u=(rnd(i)+t*(.22+.1*rnd(i+5)))%1;
   let X=x+w*(rnd(i-3)-.5)+5*sin(t*2.7+i),Y=y-h*u;
   let a=sin(u*PI)*amount;
   if(a<.03)continue;
   glow(X,Y,7*a,'#ffd53d81');oval(X,Y,1.6*a,1.6*a,i%2?ivory:rim)
  }
 }
 function ladybug(x,y,a,s){
  if(s<.01)return;
  at(x,y,a,s);
  oval(1,2,7,3,'#062d3866');
  for(let j=-1;j<2;j++)stroke('M'+(j*3)+' 0l'+(1.8*sin(t*14+j))+' 3',ink,1.1);
  oval(5,-1,3.8,3.7,ink);oval(6,-2,1.4,1.6,'#fff');
  oval(0,-2,6,5,linear(-3,-8,3,3,'#ffb06a','#fa3a25','#912429'),1.2);
  for(let j=-1;j<2;j++)oval(j*3,-1-3*(j===0),1.25,1.3,ink);
  oval(-2.8,-5,1.6,.7,ivory);back()
 }
 function drop(x,y,r,rot=0){
  if(r<.1)return;at(x,y,rot,r/10);
  path('M0 -16 C-3 -10 -10 -4 -10 3 A10 10 0 0 0 10 3 Q11 -2 0 -16Z',linear(-8,-9,11,7,'#cffff0','#55edff','#1688d9'),1.8);
  stroke('M-2 -7 Q-8 1 -5 5','#fffce7',2.2);oval(3,8,2,1.3,'#a8feff');back()
 }
 function leaf(x,y,ang,w,col=false){
  if(w<.03)return;at(x,y,ang,w);
  path('M0 0 Q-10 -25 -4 -38 L-3 -32 L0 -53 L4 -30 L6 -36 Q13 -16 0 0Z',col?'#69b443':'#19a761');
  path('M0 -2 L0 -44 Q-4 -31 -3 -20 L-5 -26 Q-8 -15 0 -2',col?'#d7f859':'#98eb77',0);
  stroke('M0 -2 L0 -32 M0 -14 L4 -21 M0 -20 L-3 -26','#255833',1.45);back()
 }
 // Réponses locales après effort ou butée. Le temps est évalué sans historique.
 const recoil=(start,rate=17,damp=5)=>{const u=max(0,t-start);return sin(u*rate)*Math.exp(-u*damp)};
 const peak=(when,width)=>Math.exp(-(((t-when)/width)**2));
 const arch=u=>4*sat(u)*(1-sat(u));
 function sprout(x,y,w,q=.95,sway=0,fold=0){
  if(w<.01)return;at(x,y,sway+.057*sin(t*3.1)+.024*sin(t*6),w*(1+.024*sin(t*4)),w*(1+.04*cos(t*4)));
  stroke('M0 1 Q2 -19 -3 -30',ink,6);stroke('M0 0 Q2 -19 -3 -30','#95d740',3);
  for(let n of [-1,1]){
   at(-2,-24,n*(fold+.15*sin(t*3+n)+(id===5?-.22:.48)*(1-q)+.05*cos(t*5.7+n)),n*(.5+.5*q),.79+.2*q);
   path('M-1 0 Q3 -25 36 -20 Q29 3 -1 0Z',linear(8,-21,25,-5,'#ebfd50','#8fe63b','#319646'),2.6);
   stroke('M1 -2 Q13 -11 24 -14 M11 -8 L14 -14 M16 -11 L22 -9 M20 -13L21 -17 M8 -6L13 -4','#266137',1.35);
   stroke('M8 -14 Q14 -20 26 -19','#ffffa9',1.1);
   const dew=18+3*sin(t*2+n);bead(dew,-12-.4*(dew-18),q*(n===1?3.5:2.4));
   bead(29,-17,1.35*q);shine(dew-2,-14,3,q*(.5+.5*cos(t*4+n)));
   back()
  }
  leaf(-2,-25,.06*sin(t*3.1),q*.48,true);back()
 }
 function soil(x,y,w,h){
  c.save();let s=oval(x,y,w,h,linear(x,y-h,x,y+h,'#381e23','#8b492a','#512b22'),2.3);c.clip(s);
  for(let i=0;i<30;i++)oval(x-w+2*w*rnd(i),y-h+2*h*rnd(i+49),1+3*rnd(i+4),1.6,i%2?'#371e18':'#b77133');
  c.restore()
 }
 function pot(x,y,f){
  at(x,y,0,f);
  path('M-32 1 L-26 37 Q-3 49 26 37 L32 1Z',orange(-31,32),3.3);
  path('M-29 10 L28 9 L28 19 Q7 24 -29 17Z','#80351476',0);
  box(-36,-6,72,18,5,orange(-35,35),3);
  stroke('M-23 16 L-21 32 M-31 0 L-29 7',rim,3);
  stroke('M-25 34Q0 42 23 34 M-30 7 Q0 11 30 7','#873d28',1.2);
  for(let j=-3;j<=3;j++)oval(6*j,35-.1*j*j,1.1,1.1,'#ffcf6a');
  at(0,25,.07,.87);path('M0 8Q-12 1 -11 -7Q0 -7 0 8 M0 8Q12 1 11 -7Q0 -7 0 8',gold(),1.4,'#89401f');
  stroke('M-6 -3L0 6L6 -3','#a6532d',1.2);back();
  soil(0,-3,31,6);back()
 }
 function chips(x,y,trigger){
  for(let i=0;i<16;i++){
   let q=sat((t-trigger-rnd(i)*.27)/.56);
   if(q>0&&q<1){at();c.globalAlpha*=min(1,q*9,(1-q)*12);oval(x+(rnd(i+23)-.5)*(38+56*q),y-23*sin(PI*q)*(1+rnd(i)),(1-q)*4,(1-q)*3,i%2?'#e49545':'#7a4324',1.2);back()}
  }
 }
 c.save();c.lineJoin=c.lineCap='round';const boundary=new Path2D();boundary.arc(0,0,id===5?102:99.5,0,PI*2);c.clip(boundary);
 if(id===17){
  const gather=p(.08,.5),cast=p(.47,.86),rest=p(.93,1.54);
  const m=1-.7*gather+.7*cast+.15*recoil(.86),h=.73*p(1.29,2.35)+.31*p(2.42,3.42)+.18*p(4,5.15);
  const wave=p(3.21,3.79)-p(3.86,4.52)+.62*(p(5.18,5.7)-p(5.83,6.51));
  glow(-11,0,77,'#f8e73d99');
  for(let j=0;j<16;j++){at(-11,16,j*PI/8+t*.12);let b=sin(t*3+j)*10;path('M-1 -8 L-3 -29 L0 -'+(49+b)+' L3 -29 L1 -8','#ffed8160',0);back()}
  soil(-2,34,60,10);sprout(-10,30,.1+1.18*h,min(1,h),-.19*wave+.15*recoil(2.25),.28*recoil(2.37)-.13*wave);
  mote(-20,25,78,94,h,16);
  for(let i=0;i<3;i++){
   let r=sat((t-.65-i*.087)/(.64+.043*i));
   at(14+4*i-(35-3*i)*r,-39+66*r*r-9*arch(r),r*5+i);
   c.globalAlpha*=min(1,r*9,(1-r)*12);glow(0,0,16);oval(0,0,4,6,orange(-4,4),1.6);stroke('M-1 -4 Q2 -1 -1 4',rim,1.3);back()
  }
  for(let i=0;i<3;i++){
   const launch=1.31+i*.144, air=.66+.05*i,land=launch+air;
   let k=sat((t-launch)/air),r=t-land;
   const jump=(38+4*i)*arch(k)+8*arch(r/.255)+2.4*arch((r-.255)/.141);
   const squish=1-.12*peak(launch-.061,.08)-.15*peak(land+.039,.057)+.07*recoil(land+.068);
   const bx=-42+i*42+(i-1)*7*arch(k),floor=73+3*cos(i*3);
   oval(bx,floor,20-jump*.19,5,'#08212477');
   at(bx,floor-jump-21*squish,.085*(1-i)+2*PI*ease(k)+.19*recoil(land)*(i===0?1:-1),1/squish,squish);
   box(-18,-16,36,37,8,'#cd6320',2.6);box(-18,-20,36,36,8,gold(),2.6);
   stroke('M-11 -15 L6 -15',ivory,2);
   const pips=i===0?[[-8,-8],[8,-8],[-8,8],[8,8]]:i===1?[[-8,-10],[8,-10],[-8,0],[8,0],[-8,10],[8,10]]:[[-9,-9],[9,9]];
   for(let [x,y] of pips){
    oval(x,y-1,4,4,'#ffeda1');oval(x,y-2,3.7,3.7,ink);
    oval(x-1,y-3,1.4,1.1,'#597b77')
   }
   shine(-14,-16,5,.5+.48*sin(t*4+i*3));back()
  }
  // Poignet en caoutchouc, doigts qui s'ouvrent l'un après l'autre.
  at(32+8*gather-22*cast+18*rest-8*wave,-37+9*gather-19*cast+8*rest+6*wave+1.5*sin(t*3),
    -.66+.38*gather-.85*cast+.48*rest-.26*wave-.15*recoil(.86),.83);
  glow(0,-11,48);
  box(-10,11,27,46,9,orange(-10,17),3);
  for(let j=0;j<4;j++){
   let w=(j-1.5)*.24*(1-.8*gather+.8*p(.5+j*.05,.79+j*.05))+.15*recoil(.79+j*.05)+.076*sin(t*4+j)*m;
   at(-14+j*10,-7,w,1,.65+.35*m);
   box(-7,-27-8*(j%3!==0),14,40+8*(j%3!==0),7,glaze(),2.6);stroke('M-3 -16h6 M-3 -11h4','#bc854c',.85);back()
  }
  path('M-20 -8 Q-26 -21 -33 -16 Q-39 -12 -32 0 Q-24 13 -15 16 Q-3 28 14 16 Q25 8 21 -10',glaze(),3);
  stroke('M-24 -5 Q-8 -3 -9 9 M1 0 L4 -8 M8 0 L12 -8','#945938',1.8);
  box(-15,13,33,12,5,glaze(),2.6);stroke('M-6 28v22',rim,1.7);rivet(10,32,3);back();
  for(let i=0;i<9;i++)shine(-12+54*cos(i*3.79),-10+39*sin(i*3.79),6+i%3,h*max(0,sin(t*4+i)))
 }
 if(id===24){
  const q=-.085*p(.12,.39)+1.085*p(.39,.91)+.12*recoil(.91)-p(3.48,3.87)-.13*recoil(3.87);
  // Même calendrier pour la chute, le niveau du verre et la vague de chaque impact.
  const draws=Array.from({length:13},(_,i)=>i===12?5.55:1.28+i*.228);
  let fill=0,slosh=0;
  draws.forEach((time,i)=>{fill+=p(time,time+.145)/13;slosh+=recoil(time,18,4)*(i===12?1.8:1)});
  const drain=p(.84,3.63);
  oval(-18,50,53,11,'#061b1e6b');oval(39,70,30,7,'#07161680');
  at(-20,-8);
  stroke('M0 -33 L7 -58 Q10 -63 19 -61 L37 -57 Q49 -54 39 -24',ink,14);
  stroke('M0 -33 L7 -58 Q10 -63 19 -61 L37 -57 Q49 -54 39 -24','#0b9f8c',8.4);
  stroke('M10 -59 L32 -56','#b2f6cc',2.5);
  box(-34,-63,26,19,3,teal(-34,-8));
  for(let j=-29;j<=-11;j+=5)stroke('M'+j+' -61v10','#113c38',1.6);
  path('M-43 42 L-43 -38 Q-42 -47 -32 -49 L-8 -49 L36 -35 Q44 -32 44 -21 L44 42 Q44 55 31 55 L-30 55 Q-43 54 -43 42Z',teal(-45,40),4);
  box(-35,-29,66,73,9,null,2.4,'#00675c');stroke('M-35 22 L-35 -22 Q-35 -28 -29 -28 L8 -28','#96f4d0',2.4);
  for(let y of [-20,34])rivet(-28,y,2.5);
  oval(-7,10,21,22,'#004541');oval(-7,7,20,22,gold(),2.4);drop(-7,7,11);
  box(18,-23,10,62,5,'#133742',1.9);box(20,-19+39*drain,6,56-39*drain,3,'#64edf5',0);
  for(let j=0;j<4;j++){
   let u=(.45*t+j*.25)%1;
   bead(23,36-(54-39*drain)*u,1.75*sin(u*PI))
  }
  for(let k=0;k<6;k++)stroke('M19 '+(-15+k*9)+'l4 0',ivory,1.3);
  stroke('M39 4 L58 4 Q70 4 70 17',ink,15);
  stroke('M39 4 L58 4 Q70 4 70 17',rim,8);
  box(44,-5,9,16,3,gold());at(48,-11,q*PI*.85);box(-14,-5,28,10,4,'#f04c34',2);stroke('M-10 -2H9','#ffa088',1.2);rivet(0,0,2.75);back();
  box(61,14,18,7,2,metal(61,79),2.3);back();
  draws.forEach((time,i)=>{
   const y=66-i*1.52,fall=.413-.008*i,v=sat((t-time+fall)/fall);
   const size=i===12?p(3.72,5.1):p(time-fall-.14,time-fall);
   const squash=1+.22*v-.43*p(time-.037,time+.018);
   at(50,14+4*size+(y-18)*v*v,0,1/squash,squash);
   drop(0,0,size*(i===12?4.7:5.25)*(1-p(time-.033,time+.034)));back();
   splash(50,y,time,.1,1);
  });
  at(48,49,-.04,.87);path('M-23 -4 L-18 25 L18 25 L23 -4Z','#b5ffff58',2.6);
  const y=21-23*fill,b=2.1*slosh,w=17+3*fill;
  path('M-17 23 L17 23 L'+w+' '+(y+b)+' L'+(-w)+' '+(y-b)+'Z','#36c6e7',0);
  oval(0,y,w,2.75,'#97fff8',1,'#8bddef',Math.atan2(b,w));
  for(let i=0;i<7;i++){
   let u=(t*.63+rnd(i))%1;
   bead((rnd(5+i)-.5)*29,22-20*u*fill,fill*2*sin(PI*u))
  }
  stroke('M-15 20Q0 25 15 20','#affdfa',1.1);
  oval(0,-4,23,4,'#6bf2ec52',2.3);stroke('M-15 2 L-13 17',ivory,2.4);back();
  mote(45,42,30,31,fill*.65);shine(55,40,9,fill*max(0,sin(t*6)));shine(-41,-39,6,.55+.45*sin(t*4))
 }
 if(id===13){
  const down=p(.55,1.51),cool=p(1.09,2.53)+.11*recoil(2.53,10,4);
  const billow=.75*peak(3.47,.36)+peak(5.35,.49);
  const cloth=down+.12*recoil(1.51)-.082*billow;
  const heal=p(1.54,2.94)+.2*p(3.55,5.34);
  glow(12,-54,73);at(12,-36-20*down,.15*t);
  for(let j=0;j<14;j++){at(0,0,PI*j/7);path('M-4 -25 L0 -38 L4 -25',rim,1.4);back()}
  oval(0,0,25,25,gold(),3);stroke('M-19 -5Q-16 -17 -4 -19',ivory,2.4);back();
  at(12,-36-20*down,0,.91);
  for(let j of [-1,1]){
   at(j*10,1,0,1,1-.94*peak(.67,.081));oval(0,0,2.8,4,ink);oval(-.5,-1,1.3,1.65,ivory);back();
   oval(j*16,6,3,2,'#ee6b3f')
  }
  stroke('M-5 6Q0 11 5 6',ink,2);back();
  for(let j=-2;j<=2;j++){
   at(10,-18-31*down,j*.24);let d=86-62*down;path('M-2 0 L-10 '+d+' L6 '+d+' L2 0','#ffe89549',0);back()
  }
  oval(-7,80,31,5,'#001c2875');pot(-9,46,.86);
  sprout(-9,43,.55+.335*heal,.24+.63*heal,.19*(peak(3.67,.31)+peak(5.58,.4)),.26*recoil(2.54));
  mote(-12,39,73,53,heal);
  // Les petites vagues de chaleur se dispersent dès que la toile est tendue.
  for(let j=0;j<4;j++){
   let k=(t*.76+j*.21)%1;
   at(-45+21*j,28-39*k,.1*sin(6*t+j));
   c.globalAlpha*=(1-down)*sin(k*PI);
   stroke('M0 0q-6 -5 0 -12t0 -12','#ffce62',2.2);back()
  }
  for(let i=0;i<3;i++){
   let k=(t*.53+i*.31)%1;
   at(-68+104*k,-2+i*11+5*sin(5*k+i));
   c.globalAlpha*=down*.67*sin(PI*k)**2;
   stroke('M-18 2Q-4 -1 13 0C26 1 25 -11 17 -8Q14 -6 17 -5 M-12 5Q-4 3 6 4','#a3f6eb',1.45);back()
  }
  // Curseur de température.
  at(49,31,.08);
  box(-7,-27,14,47,7,glaze(),2);
  oval(0,17,10,10,glaze(),2.4);
  stroke('M0 -21V14','#887864',5.5);
  for(let i=-20;i<=5;i+=6)stroke('M3 '+i+'h2',ink,.8);
  let fluid='rgb('+Math.round(244-191*cool)+','+Math.round(75+122*cool)+','+Math.round(48+136*cool)+')';
  stroke('M0 '+(-19+22*cool+.65*cos(4*t))+'V17',fluid,4.2);oval(0,17,6.65,6.65,fluid);
  oval(-2,15,2,1.2,ivory);back();
  const a=-51-6*p(.13,.5)+11*down+1.5*recoil(1.51)-1.9*billow;
  for(let e of [-1,1]){stroke('M'+(e*51)+' -74 L'+(e*63)+' '+a,'#53382b',4);stroke('M'+(e*51)+' -74 L'+(e*63)+' '+a,rim,1.6)}
  at(0,a,.023*sin(t*4.2)*down+.067*recoil(1.53)+.045*billow);
  if(down>.001){
   at(0,0,0,1,cloth);
   path('M-53 -30 L51 -30 L75 21 L-74 21Z',linear(0,-30,0,21,'#456656','#9b9c68','#4a665a'),3.2);
   for(let j=-8;j<=8;j++)stroke('M'+(j*6)+' -27 L'+(j*8.6)+' 18','#d8cc838c',1.25);
   for(let j=-26;j<20;j+=5)stroke('M'+(-51-(j+26)*.45)+' '+j+'h'+(102+(j+26)*.9),'#152f33bb',1.3);
   path('M-70 24 L68 24 L44 74 L-53 74Z','#08333e33',0);
   stroke('M-50 -26H50 M-68 15H68','#e8d68b',1.8);
   for(let j=-5;j<=5;j++){
    at(j*12.3,21,.11*sin(t*4+j*.48)-.43*billow+.38*recoil(1.55+.012*j),1,1+.12*sin(5*t+j*.53));
    path('M-6 0v9q6 8 12 0V0Z',j%2?teal(-6,6):glaze(),1.7);back()
   }
   back()
  }
  at(0,19*cloth);box(-77,-6,154,12,6,linear(0,-6,0,6,'#ffe097','#b58040','#624631'),2.6);
  for(let e of [-1,1]){
   box(e*68-5,-8,10,16,4,teal(e*68-5,e*68+5),2.4);rivet(e*68,0,2.75)
  }
  stroke('M-56 -3H55','#ffea99',1.4);back();back();
  for(let i=0;i<4;i++)shine(-42+26*i,26+7*sin(t*4+i),8,heal*max(0,sin(t*5+i*4)))
 }
 if(id===30){
  const brace=p(.09,.48),down=sat((t-.48)/.7)**2;
  const scan=p(3.12,3.72)-p(3.91,4.36)+.74*(p(5.05,5.51)-p(5.64,6.32));
  const needle=.39*p(1.23,1.55)+.61*p(1.66,2.13)+.18*recoil(2.13,18,4)-.29*scan+.07*recoil(4.36)+.05*recoil(6.32);
  path('M-80 17 Q0 5 80 17 L64 65 Q0 83 -64 65Z',linear(0,14,0,72,'#b97135','#69392b','#392625'),3.2);
  soil(0,16,79,12);
  for(let i=0;i<56;i++)oval((rnd(i+13)-.5)*121,26+rnd(i-6)*37,2+rnd(i),1.2,i%2?'#341e16':'#ba6e3a');
  stroke('M0 17 Q4 27 -3 39 Q-8 47 0 64 M0 30 Q12 34 14 48 M-4 39 Q-16 40 -17 50','#ffc783',2.4);
  for(let e of [-1,1]){
   const q=(max(0,t-.86-.04*e)*.93)%1;
   const satSoil=p(1.45,3.3);
   glow(e*33,44,37*satSoil+.01,'#33bedb6b');
   for(let i=0;i<5;i++){
    let k=(t*.44+rnd(i))%1;
    let x=e*(45-35*k),y=43+5*i-15*k+3*sin(i+k*7);
    bead(x,y,3.15*sin(PI*k)*satSoil)
   }
   at(e*48,27);c.globalAlpha*=down*sin(PI*q);
   oval(0,0,24*q,9*q,null,2.4,'#69dbed');back();
   drop(e*38,46+sin(t*3+e)*4,8*needle,.11*sin(t*4));
   at();c.globalAlpha*=down;wake(e*48,20,30,7,(q+.46)%1,'#b3fffb');back()
  }
  // Les sondes restent ancrées pendant que le boîtier encaisse la butée.
  const bodyY=-52-5*brace+28*down+4.4*recoil(1.18,19,6);
  at(0,bodyY,.031*cos(t*4)*(1-down));
  for(let e of [-1,1]){
   at(e*48,-4.4*recoil(1.18,19,6));
   path('M-4 13 L4 13 L4 68 L0 76 L-4 68Z',metal(-4,4),2);
   for(let k=0;k<6;k++)stroke('M-3 '+(34+k*6)+'h'+(k%2?2:4),'#385466',.8);
   box(-8,8,16,21,5,orange(-8,8));back();
   stroke('M'+(e*21)+' 6 Q'+e*40+' -8 '+e*48+' 12',ink,12);
   stroke('M'+(e*21)+' 6 Q'+e*40+' -8 '+e*48+' 12','#8dce44',7);
   at(e*46,14);oval(0,0,12,10,glaze(),2.6);stroke('M-5 4v4 M1 5v4','#9d6943',1.8);back()
  }
  c.translate(0,2.8*scan);
  box(-34,-37,68,71,22,linear(-25,-36,38,43,'#fced58','#9dce32','#3c8827'),3.6);
  path('M-26 -5 Q-23 -37 0 -33 Q27 -33 27 -5Z',glaze(),2.4);
  for(let j=0;j<3;j++){
   let k=new Path2D();k.arc(0,-5,20,PI+.18+j*.92,PI+1.02+j*.92);path(k,null,5,['#f04c30','#f6b529','#27b86c'][j])
  }
  for(let i=-5;i<=5;i++){
   at(0,-5,i*.264);stroke('M0 -18v'+(i%2?2:4),'#4a4433',1);back()
  }
  at(0,-6,-1.06+1.97*needle+.07*sin(8*t));path('M-3 0L0 -22L3 0',ink,1.4);oval(0,0,4,4,'#e7402f',1.5);back();
  for(let e of [-1,1]){
   rivet(e*27,-1);oval(e*23,17,4.4,2.6,'#eb9054');
   const blink=1-.94*(Math.exp(-(((t-1.18)*12)**2))+Math.exp(-(((t-4.77)*13)**2)));
   at(e*14,8,0,1,blink);
   oval(0,0,6,9,ivory,2);
   const gaze=-1.52*p(1.26,1.61)+3.18*p(1.7,2.28)-2.86*scan;
   oval(gaze,2-needle*4,4.2,5.5,ink);
   oval(gaze-1,-1.2-needle*4,1.8,1.8,'#fff');back()
  }
  path('M-8 17 Q-1 20 8 17 Q0 '+(33+4*needle)+' -8 17Z','#e75743',2.3);
  stroke('M-19 -14Q-14 -26 -4 -27','#fffce799',2.8);
  back();
  for(let e of [-1,1])for(let i=0;i<3;i++){
   let k=(t*.61+i*.25)%1;
   at(e*44,-41,-.24*e,e,1);c.globalAlpha*=p(1.48,2.54)*sin(k*PI);
   let X=3+23*k;
   stroke('M'+X+' -10q8 8 0 20','#a8f9b9',2.6-1.4*k);back()
  }
  shine(29,-55,9,needle*max(0,sin(5*t)))
 }
 if(id===37){
  const lift=p(.11,.54),fall=sat((t-.54)/1.01)**1.85;
  const letgo=p(1.89,3.16)+.09*p(4,5.36);
  const contact=recoil(1.55,16,5.6);
  oval(0,76,45,11,'#061b1e6b');pot(0,29,1.27);
  const y=-29-6*lift+58*fall+4.1*contact;
  const offset=-5*(1-fall)+5*arch(fall);
  at(offset,y,-.13+.13*fall);
  sprout(0,-1,.86+.61*letgo-.13*contact,.35+.65*fall,
   -.21*arch(fall)+.21*recoil(1.6)+.115*peak(5.36,.41),.41*recoil(1.67,15,4));
  for(let i=0;i<4;i++){
   let u=(rnd(i)+t*1.45)%1;
   if(y+40<27)oval((rnd(i+4)-.5)*39,27-(27-y-40)*(1-u),1.55*sin(PI*u)*(1-p(.76,1.09)),2*sin(PI*u)*(1-p(.76,1.09)),'#a95333')
  }
  c.save();
  c.clip(new Path2D('M-32 -6 H32 V'+(29-y)+' H-32Z'));
  path('M-26 0 L-21 45 Q-3 56 21 45 L26 0Z',linear(-27,0,26,0,'#5e3120','#b06035','#562819'),2.6);
  for(let j=0;j<43;j++)oval(41*(rnd(j)-.5),39*rnd(j+1),1.8,1,j%2?'#3b1a13':'#d68337');
  for(let j=-1;j<2;j++)stroke('M'+(j*10)+' 0 q-6 10 2 20 t-5 32m9 -41q-2 17 10 16','#ffd483',1.8);back();
  soil(0,0,27,6);back();
  for(let s of [-1,1]){
   let open=letgo*sin(t*4+s);
   const release=p(1.84+.08*s,2.97+.16*s);
   at(offset+(38-3*lift+25*release+2*open)*s,y+12-34*release+3*open-6*arch(release),
      (.14+.83*release+.12*open+.12*recoil(1.59))*s,s*.84,.84);
   box(14,-17,27,27,5,orange(14,41));box(11,-19,10,31,5,glaze(),2);
   rivet(27,3,3);stroke('M27 -12h9',rim,1.6);
   for(let j=-1;j<3;j++)stroke('M14 '+(j*5-2)+'h4','#ad8043',1);
   at(0,0,.09*open,1+.11*letgo,1-.09*letgo);
   path('M13 -14 Q-10 -25 -21 -15 L-32 -7 Q-36 1 -25 1 L-19 -1 L-30 3 Q-37 11 -27 13 Q-27 21 -17 19 Q-11 25 0 18 L14 9Z',glaze(),2.9);
   stroke('M-27 13L-14 8 M-19 19L-10 14 M-20 -1Q-9 -6 -3 -12','#845133',1.9);back();back()
  }
  chips(0,27,1.55);mote(0,19,84,86,letgo,15);
  for(let i=0;i<3;i++)wake(0,24,46,12,((t-1.6)*.61-i*.24),'#f8bc6d');
  // Un papillon entre dans le cadre et plane au-dessus des feuilles.
  let flight=p(2.68,5.64)-.13*p(5.67,6.43);
  at(-53+79*flight,-38-16*flight-19*arch(flight)+5*sin(6*t),.27*cos(4*t)+.18*arch(flight),.84*p(2.65,3.57)+.001);
  for(let e of [-1,1]){
   at(0,0,0,e*(.63+.36*sin(t*21)),1);
   path('M0 3Q8 -21 19 -11Q27 -3 11 4Q17 14 8 14Q3 14 0 3',gold(),2);
   oval(13,-6,3,3,ink);oval(8,7,2,2,ivory);stroke('M1 0Q2 -9 5 -10',ink,1.3);back()
  }
  oval(0,1,2.45,8,ink);back();
  for(let j=-1;j<2;j+=2)shine(j*30,-18+6*j,7,letgo*(.5+.5*sin(t*6+j)))
 }
 if(id===39){
  const q=p(.6,3.75),h=.67*p(1.89,2.82)+.33*p(3.66,4.53);
  const feed=.7*peak(3.45,.29)+peak(5.48,.46);
  path('M-72 -38 Q-87 10 -61 65 Q0 84 61 65 Q87 10 72 -38Z',orange(-76,79),3.7);
  path('M-60 -34 Q-72 0 -51 57 Q0 74 51 57 Q72 0 60 -34Z',linear(0,-37,0,66,'#42211f','#8a492b','#352824'),3.2);
  for(let i=0;i<105;i++)oval((rnd(i+4)-.5)*105,-26+rnd(i+3)*79,1+2*rnd(i),1+i%3,i%2?'#361f1ab0':'#b9764388');
  stroke('M-67 -29Q-74 7 -58 51 M64 -29 Q67 -14 65 -4','#ffe88c',2.3);
  soil(0,-38,75,12);sprout(0,-36,.68+h*.4+.05*feed,.57+.4*h,.13*recoil(2.7)+.09*feed,-.15*feed);
  ladybug(19+14*p(.63,1.72)+9*p(2.42,3.58)+12*p(4.72,6.35),-44+.86*sin(8*t)-4*arch((t-2.42)/1.16),-.14+.28*recoil(3.58),.94);
  mote(-4,-37,93,42,h);
  for(let i=0;i<9;i++){
   let x=(i%2?1:-1)*(29+18*rnd(i)),y=-25+73*rnd(i+3);
   bead(x,y,(2+2*rnd(i))*(1-.39*q+.18*sin(3*t+i)))
  }
  at(0,-37);
  // Les ramifications poussent à partir de la pointe et se divisent en arcs.
  function root(x,y,dx,dy,v,w,phase){
   if(v<=0)return;const u=sat(v);at();c.globalAlpha*=ease(u*12);
   const X=z=>x+dx*Math.pow(z,.8)+2*sin(z*9+phase)*z;
   const Y=z=>y+dy*z+1.5*sin(7*z+phase)*z;
   let a=new Path2D();a.moveTo(x,y);
   for(let j=1;j<=14;j++)a.lineTo(X(u*j/14),Y(u*j/14));
   path(a,null,w+.6,'#603421');path(a,null,w,'#ffe7a4');
   let front=ease(u*7)*(1-ease((v-.86)*2.5));
   if(front>.01){glow(X(u),Y(u),9*front);oval(X(u),Y(u),2*front,2*front,ivory)}
   if(w>1.3){
    let pulse=(max(0,t-1.99-.11*Math.abs(phase))*.57)%1;
    let tip=u*(1-pulse),r=sin(pulse*PI)*ease(u);
    if(r>.02){glow(X(tip),Y(tip),9*r,'#6fedf5bc');bead(X(tip),Y(tip),3.18*r)}
    for(let i=0;i<10;i++){
     let z=.18+i*.08,d=ease((v-z)*4),side=i%2?1:-1;
     at();c.globalAlpha*=d;if(d>.03)stroke('M'+X(z)+' '+Y(z)+'q'+(d*side*6)+' 0 '+(d*side*6.5)+' '+(5*d),'#ffdf95',.85);back()
    }
   }
   if(w>1.3)for(let k=0;k<4;k++){
    const f=.23+k*.16;
    if(u>f) root(X(f),Y(f),(k%2?7:-7)+dx*.28,12+9*rnd(phase+k),(v-f)*1.8,1.14,k+3)
   }back()
  }
  // Le pivot s’allonge avant les deux éventails latéraux.
  for(let j=-3;j<=3;j++){
   const start=.23+.38*Math.abs(j)+(j<0?.19:0),dur=1.69+.22*Math.abs(j);
   const v=(t-start)/dur;
   root(0,0,16*j,90-17*Math.abs(j),ease(v)+max(0,v-1),3.9-.5*Math.abs(j),j*3)
  }
  back();
  for(let j=0;j<8;j++){
   let v=(t*.37+j*.33)%1;
   const x=(j-4)*12*(1-v);
   let a=q*sin(v*PI);
   if(a>.01){glow(x,45-74*v,9*a,'#ffd659b5');shine(x,45-74*v,4,a)}
  }
 }
 if(id===20){
  // L'arc de balayage suit les deux appuis du manche.
  const sweep=s=>-.105*ease((s-.07)/.36)+1.105*ease((s-.43)/.94)-ease((s-1.52)/.73)+ease((s-2.36)/.93);
  const sh=sweep(t),speed=(sh-sweep(t-.075))/.13,done=p(2.65,3.7);
  const recover=p(1.42,1.85)-p(1.86,2.34);
  const tap=recoil(1.37,19,7)+recoil(3.29,19,7);
  box(-59,-60,118,121,5,orange(-59,59),3.3);
  box(-51,-52,102,108,4,linear(-48,-54,55,47,'#153540','#16665d','#146057','#153a41'),2.8);
  for(let x=-35;x<48;x+=19)stroke('M'+x+' -48v96','#0f4142',2);
  for(let j=0;j<20;j++){
   let x=-47+88*rnd(j),y=-47+70*rnd(j+2);
   stroke('M'+x+' '+y+'q-2 7 0 14','#83d89733',.8)
  }
  for(let j=0;j<2;j++){box(-50,-45+j*42,9,17,2,metal(-50,-40));oval(-45,-37+j*42,2,2,ink)}
  path('M-53 34 L49 34 L81 55 L54 73 L-54 73 L-80 54Z',linear(-30,33,48,62,'#794527','#d78b41','#8c4f26'),2.7);
  for(let j=-2;j<3;j++)stroke('M'+j*19+' 35 l'+j*6+' 36','#633820',1.6);
  // La lumière se reflète dans les lames du placard au dernier passage.
  at();c.clip(new Path2D('M-46 -49H48V34H-46Z'));
  let band=-130+215*p(3.14,5.88);
  c.globalAlpha*=.8*sin(PI*p(3.14,5.88));at(band,-7,.41);
  box(-19,-77,28,150,0,'#b7ffe033',0);
  box(14,-77,5,150,0,'#e3ffea55',0);back();back();
  for(let i=-2;i<=2;i++)rivet(i*20,42,1.8);
  oval(38,35,27,7,'#08182277');
  const bag=.09*recoil(4.52,18,5)+.08*recoil(5.32);
  at(38,35,.015*sin(5*t)-bag,1+bag,1-bag);
  c.translate(-38,-35);
  path('M29 -22 L36 -28 L26 -39 Q39 -47 51 -39 L43 -27 Q58 -15 64 12 Q66 39 38 37 Q9 40 14 16Z',linear(15,0,52,-7,'#142933','#456571','#0b1c29'),2.6);
  const closing=p(4.84,5.32)+.11*recoil(5.32);
  oval(39,-38,12-7*closing,4.2-closing*3.1,ink,1.7,'#597b77');
  at();c.globalAlpha*=closing;
  stroke('M31 -26L44 -26',rim,4);back();stroke('M36 -20Q23 -2 23 17 M44 -16L50 -5','#65818b',2.6);
  at();c.globalAlpha*=closing;
  stroke('M43 -25 Q59 -30 51 -17 M39 -26Q31 -35 29 -29',rim,1.8);back();
  stroke('M59 13Q63 30 47 31 M22 23Q24 29 30 29','#819caa',1.6);back();
  // La pelle pivote et déverse les derniers débris dans le sac.
  const scoop=p(3.31,4.29)-p(4.84,5.91),tip=p(4.19,4.58)-p(4.67,5.65);
  const panX=56-3*scoop+8*arch(scoop),panY=48-102*scoop+3*recoil(5.91);
  function shovel(){
   at(panX,panY,-.08+.14*scoop-.98*tip+.09*recoil(4.58),.87);
  }
  shovel();
  path('M-16 -3 L14 -9L21 6 L-18 9Z',metal(-16,21),2.15);
  stroke('M14 -7L23 -25',ink,8);stroke('M14 -7L23 -25',rim,4.2);back();
  for(let i=0;i<27;i++){
   const X=-48+85*rnd(i),Y=48+12*rnd(3*i);
   const pass=i%3===0?2.36:.43;
   const start=pass+.13+.52*sat((X+45)/89);
   const k=p(start,pass+.87+.055*rnd(i));
   const fade=sat((t-4.29-rnd(i)*.16)/.27);
   const xx=panX+13*(rnd(i)-.6),yy=panY+7*(rnd(3*i)-.65);
   at(mix(X,mix(xx,39,fade),k),mix(Y,mix(yy,-37,fade*fade),k)-8*arch(k),i+k*7+fade*3);
   c.globalAlpha*=(1-ease((fade-.67)*3.1))*(1-.45*k);
   if(i%3===0)path('M-5 0Q-1 -5 5 0Q-1 6 -5 0','#9cd552',1.1);
   else oval(0,0,3.8,2.45,i%2?'#ffe77c':'#cb7241',1.2);back()
  }
  shovel();path('M-19 4 Q0 5 21 -3 L22 9 L-19 10Z',teal(-20,21),2);
  stroke('M-15 7L13 3','#78ead3',1.2);back();
  const lift=p(3.3,4.27);
  const x=-33+60*sh+1.7*tap-48*lift+2*lift*sin(t*4);
  let flex=sh-.45*lift;
  oval(x,54,31-lift*8,6,'#16182955');
  for(let j=0;j<10;j++){
   let u=(t*1.03+rnd(j))%1;
   at(x+20+u*30,54-23*u+4*cos(j+t));
   c.globalAlpha*=sin(u*PI)*max(0,speed)*(1-done)*.52;
   oval(0,0,3+u*6,2+u*5,'#ffecb4');back()
  }
  at(x,38-13*lift-13*recover-4*arch(lift),-.07+.12*sh+lift*.16*cos(t*4)+.17*recover);
  at(0,-11,.66-.88*flex+.17*speed-.12*tap,1,1-.09*lift);
  box(-5,-103,10,105,4,teal(-5,5),2.6);oval(0,-96,2,3,ivory);stroke('M-2 -86v62','#6ef5d2',1.5);
  box(-7,-80,14,24,4,orange(-7,7),2);
  for(let j=0;j<4;j++)stroke('M-6 '+(-76+j*5)+'l12 -2','#713c28',1.2);back();
  let bend=(-8*speed+5*tap)*(1-.8*lift);
  path('M-24 -7 L23 -7 L'+(30+bend)+' 13 Q12 21 '+(-33+bend)+' 14Z',gold(),2.8);
  for(let j=-4;j<=4;j++)stroke('M'+j*5+' -5l'+(j+bend)+' 17','#b65e20',1.5);
  box(-28,-15,56,12,5,teal(-25,25),2.7);stroke('M-20 -11 H16','#89ffe0',2);
  rivet(-21,-9);rivet(21,-9);
  for(let j=-3;j<=3;j++)stroke('M'+j*5+' 8l'+(.37*bend+.38*j)+' 6',ivory,1);
  back();mote(-6,37,96,82,done*.76);
  for(let i=0;i<9;i++)shine(-48+i*9,37+23*rnd(i),7,done*max(0,sin(t*4+i)))
 }
 c.restore()
}

/* Vignettes des huit Bottes de croissance et de floraison.
   Temps en secondes. Pas d'état partagé entre les images. */
function vignette2(c,id,t){
  const {PI,sin,cos,min,max,sqrt}=Math,T=2*PI,D='#102529',W='#fff7cc',Y='#ffcf53',G='#70d23f',A='#19ddbc',M='#0e978b',R='#ff713b';
  function move(x=0,y=0,r=0,s=1,z=s){c.save();c.translate(x,y);c.rotate(r);c.scale(s,z)}
  function done(){c.restore()}
  function shade(x,y,X,Z,...cols){const v=c.createLinearGradient(x,y,X,Z);cols.forEach((v1,i)=>v.addColorStop(i/(cols.length-1),v1));return v}
  function draw(p,f,l=2.8,k=D){if(typeof p==='string')p=new Path2D(p);if(f){c.fillStyle=f;c.fill(p)}if(l){c.lineWidth=l;c.strokeStyle=k;c.stroke(p)}return p}
  const ink=(p,f=D,l=2)=>draw(p,0,l,f);
  function oval(x,y,r,z,f,l=0,k){let p=new Path2D();p.ellipse(x,y,r,z,0,0,T);draw(p,f,l,k)}
  function disk(x,y,r,f,l=0,k){oval(x,y,r,r,f,l,k)}
  function box(x,y,w,h,r,f,l=2.5,k){const p=new Path2D();p.moveTo(x+r,y);p.arcTo(x+w,y,x+w,y+h,r);p.arcTo(x+w,y+h,x,y+h,r);p.arcTo(x,y+h,x,y,r);p.arcTo(x,y,x+w,y,r);p.closePath();draw(p,f,l,k)}
  function alpha(v){c.globalAlpha*=max(0,min(1,v))}
  const u=(b,d)=>max(0,min(1,(t-b)/d)), ease=(b,d)=>{let v=u(b,d);return v*v*(3-2*v)}, pulse=(b,d)=>sin(PI*u(b,d)),mod=z=>z-Math.floor(z);
  function star(x,y,r,f=W){if(r<.01)return;move(x,y,0,r);draw('M0 -1.3Q.1 -.13 .93 0 Q.1 .1 0 1.3 Q-.1 .1 -.93 0 Q-.1 -.13 0 -1.3',f,0);done()}
  function glint(x,y,i=0,r=8){star(x,y,r*Math.pow(max(0,sin(4.5*t+i)),3))}

  const S=v=>{v=max(0,min(1,v));return v*v*(3-2*v)};
  // Réponse amortie après le passage d'une butée ou la libération d'une charge.
  function recoilAt(hit,hz,drag){
    let elapsed=max(0,t-hit);
    return sin(T*hz*elapsed)*Math.exp(-drag*elapsed)
  }
  function halo(x,y,r,col,p=1){
    if(p<.001)return;
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');
    move();alpha(p);disk(x,y,r,g);done()
  }
  function arc(x,y,r,a,b,f,l){const p=new Path2D();p.arc(x,y,r,a,b);ink(p,f,l)}
  function screw(x,y,a,r=4){
    move(x,y,a,r/4);disk(0,1.3,4,D);disk(0,0,4,shade(-3,-3,2,4,W,'#bc813a'),1.2);
    ink('M-2.5 0H2.5',D,1.4);ink('M-2 -2H0',W,.8);done()
  }
  function shine(x,y,w,h,r,phase){
    move(x,y,r);let v=mod(.35*t+phase);alpha(.64*sin(PI*v));
    move((v-.5)*w,0,-.22);
    box(-1,-h/2,2,h,1,'#ffffffcd',0);box(2,-h/2,4,h,1,'#fff9de82',0);done();done()
  }
  function pollen(x,y,q,d,col){
    move(x,y);alpha(sin(PI*q));disk(0,0,d*.95,col,1,D);disk(-d*.26,-d*.32,d*.34,W);done()
  }
  // Foliole vue de profil. La nervure suit l'orientation de chaque branche.
  function leaf(x,y,a,s=1,b=1,color=0){
    move(x,y,a+.045*sin(5*t+x*.17+y*.44+a*4),s*(1+.036*sin(t*4+a*7)),s*b);
    let dark=['#288a38','#0b9a67','#b57409','#9853a9'][color],bright=['#bce140','#81db4b','#ffcf3d','#ea8be4'][color];
    draw('M0 0Q-11 -7 -12 -18L-8 -16L-10 -25L-6 -23L-6 -32L-4 -29L0 -47 L6 -29L4 -31L7 -22L11 -25L9 -16L13 -19Q13 -6 0 0Z',shade(-10,-19,8,-24,bright,dark),2.3);
    draw('M0 -44L1 -3Q9 -9 10 -15L6 -12L7 -20L4 -17Z',dark,0);
    ink('M-10 -14Q-9 -8 -4 -6M-7 -22L-5 -19M-3 -30L0 -42','#ffffb1ab',1.45);
    ink('M1 -9L8 -14M1 -24L5 -28M-1 -16L-6 -20','#29452985',1);
    disk(-3,-12,1.25,'#f8ffbd96');disk(-4,-15,.65,W);
    ink('M0 -2L0 -35 M-1 -11L-6 -16M1 -16L7 -22M-1 -21L-5 -26','#f5e369',1.45);
    done()
  }
  function sprig(x,y,r,size,color=0){
    move(x,y,r+.036*sin(t*4+x),size);for(let i=-2;i<=2;i++)leaf(0,0,i*.53,1-.16*Math.abs(i),.84,color);done()
  }
  function drop(x,y,r,a=0){
    move(x,y,a,r);
    draw('M0 -1.76 C.15 -.92 1.02 -.52 .98 .18 C.97 1.38 -.97 1.38 -.98 .18 C-1.04 -.49 -.17 -.95 0 -1.76Z',shade(-.8,-1,.55,.88,'#90ffee','#147881','#02ceb9','#bffed8'),.12);
    oval(-.36,-.22,.21,.35,'#fff');disk(-.56,.23,.09,W);ink('M.27 .63 Q.6 .54 .64 .15','#d8ffdf',.13);done()
  }
  function wheel(angle,r,color,light,n=5){
    move(0,0,angle,r/50);
    for(let i=0;i<n;i++){
      move(0,0,T*i/n,1,1);
      draw('M-3 -5C-3 -25 3 -48 25 -40 Q36 -34 39 -23 Q41 -16 28 -19 Q13 -19 5 -4Z',shade(0,-39,8,-9,light,color),2.5);
      draw('M4 -7Q13 -21 29 -21 Q35 -20 37 -23 Q33 -29 23 -27 Q8 -25 4 -7','#042c3d6c',0);
      ink('M6 -26Q15 -41 26 -36 M9 -26Q16 -34 22 -33',W,1.6);done()
    }
    done()
  }
  const j=sin(3.2*t),k=cos(t*3.2),bronze=shade(0,-38,0,55,'#fff192','#ed9733','#9d4e21'),ice=shade(0,-45,0,45,'#a4fff2','#12a99b','#09546a');
  move(0,0,0,[3,26,18].includes(id) ? .936 : .985);c.lineCap=c.lineJoin='round';
  if(id===15){
    // Deux crans décalés. La corde se tend avant de déplacer le manchon.
    function train(d){
      const start=d<0?.28:.65, lock=start+.68;
      const wind=ease(start-.15,.23),grip=ease(start,.68),echo=recoilAt(lock,2.4,4.6);
      const reset=ease(3.12+start,.48)-ease(4.05+start,.47);
      const pull=.1-.05*wind+.86*grip+.15*echo-.18*reset+.025*sin(4*t+d);
      return {x:d*(6+39*pull),y:-38+32*pull,angle:d*(.14+.6*pull+.215*recoilAt(lock+.07,2.5,4)),
        wind,pull,turn:wind*.22+grip-.22*reset}
    }
    const open=(train(-1).pull+train(1).pull)/2,flourish=ease(1.04,.74)+.13*recoilAt(1.78,2.5,4);
    const topX=3.8*sin(3.65*t)*flourish,topY=-4-15*flourish+1.6*j;
    for(let i=0;i<8;i++){let q=mod(i*.34+t*.46);move();alpha(open);pollen((i-3.5)*15+5*sin(q*8),8-70*q,q,2,Y);done()}
    oval(0,80,40,7,'#061b2299');
    for(let d of [-1,1]){
      move(d*65,2,0,d,1);
      box(-5,-52,10,101,4,shade(-5,0,5,0,'#2dafa3','#196369'));
      ink('M-2 -46V42','#9ffbde',1.4);
      for(let y of [-40,0,35])box(-7,y,14,7,3,Y,1.8);
      done()
    }
    box(-73,35,146,11,5,ice);
    for(let d of [-1,1]){
      const {x,y,angle,pull,wind,turn}=train(d);
      screw(65*d,-36,d*turn*7,7);
      ink('M0 37Q'+(7*d)+' 33 '+(12*d)+' 27',D,6);ink('M0 37Q'+(7*d)+' 33 '+(12*d)+' 27',G,3);
      leaf(12*d,27,d*(.63+.12*j),.28+.58*flourish,1.05,1);
      let p=new Path2D();p.moveTo(0,49);p.bezierCurveTo(0,14,x*.75,12,x,y);
      ink(p,D,10);ink(p,G,5.6);sprig(x,y,angle,.87,1);
      leaf(x*.6,14,d*.93,.65,1,0);
      // Tendeur et manchon manœuvrés de chaque côté.
      p=new Path2D();p.moveTo(x,y+5);p.quadraticCurveTo(d*(38+18*pull),(y-29)/2+28*(1-wind)+4*(1-pull),d*65,-34);
      ink(p,D,6.6);ink(p,'#ffc540',3.6);
      move(x,y+5,angle);box(-8,-4,16,10,4,bronze,2.2);screw(0,1,angle*4,3.5);done()
    }
    const stalk=new Path2D();stalk.moveTo(0,42);stalk.quadraticCurveTo(-topX*.37,7,topX,topY);
    ink(stalk,D,9);ink(stalk,'#94ca39',4);
    move(topX,topY,0,.25+.75*open);sprig(0,0,.07*j,1.05);done();
    draw('M-42 41 L-31 76Q0 90 31 76 L42 41Z',shade(-38,49,41,68,'#ffc759','#b44820','#732722'),3);
    box(-47,34,94,17,5,shade(-40,44,42,45,'#ffd577','#e68033','#b84029'),3);ink('M-35 39H-4',W,2.4);
    ink('M-34 53Q-5 60 35 53','#703421',2);
    ink('M-32 58L-28 71','#ffd681',3);disk(0,65,11,bronze,2);sprig(0,70,.06,.32,1);
    for(let i=-1;i<=1;i++){
      const bloom=i===0?1.32:i<0?1.66:1.93;
      const g=ease(bloom,.59),unfold=ease(bloom+.18,.42)+.22*recoilAt(bloom+.6,2.9,5);
      const {x,y}=i?train(i):{x:topX,y:topY};
      const xx=x+g*(i*6+4*sin(3.6*t-i*.65)),yy=y-g*((i?26:33)+2.5*sin(4*t-i));
      let stem=new Path2D();stem.moveTo(x,y);stem.quadraticCurveTo(x-3*j,(y+yy)/2,xx,yy);
      ink(stem,D,4);ink(stem,G,2.1);
      move(xx,yy,.12*j,unfold);
      for(let h=0;h<5;h++){move(0,0,h*T/5+.1*k+.58*(1-unfold));oval(0,-6,4,6,W,1.5);done()}
      disk(0,0,4.5,Y,1.5);done();
      star(i*33,-74+15*Math.abs(i),open*(5+4*sin(5*t+i*2)))
    }
  }else if(id===38){
    // Goutte qui enfle au bord du limbe, chute accélérée et train d'ondes.
    const cycle=2.21,phase=mod((t+.21)/cycle)*cycle;
    const swell=S(phase/1.12),fall=max(0,min(1,(phase-1.12)/.41)),hit=phase-1.53,impact=max(0,hit/.68);
    const spring=max(0,phase-1.12),kick=sin(14*spring)*Math.exp(-4.4*spring);
    const blade=.035*sin(4*t)+.079*swell*(1-S(fall*2))-.205*kick;
    oval(0,58,68,17,'#095864',3);oval(0,53,66,14,shade(0,39,0,68,'#286378','#03c2c3','#a0f1d0'),2.3);
    ink('M-53 65Q-23 74 9 72M17 72L26 71','#59bbbe',1.8);
    for(let i=0;i<3;i++){
      const r=min(1,mod((hit-i*.125)/cycle)*cycle/1.07);
      move(0,53);alpha(.88*(1-r)*S(r*12));oval(0,0,61*r,12*r,null,2.3,'#bffff0');done()
    }
    for(let i=0;i<6;i++){let q=mod(t*.51+i*.38);pollen(81*cos(i*4.85)*.88,52-26*q,q,2.6,A)}
    move(-23,-53,blade);
    for(let i=-2;i<=2;i++)leaf(0,0,2.72+i*.65,1.36-.19*Math.abs(i),1.1,i%2?1:0);
    ink('M0 0 L-29 -17',D,6);ink('M0 0 L-29 -17','#91c623',3);
    drop(28,16,6,-.65);drop(-8,24,7,.25);drop(37,6,3,-.25);drop(-16,14,3);glint(-10,22,1,6);done();
    // Ancrer la goutte au limbe, puis libérer les deux au même instant.
    const squeeze=S(hit/.115),size=14.5*swell*(1-squeeze),bob=sin(PI*fall);
    const end=1-S(fall*2.7),dx=(-23+26*cos(blade)-59*sin(blade))*end+1.7*(1-end);
    oval(1.7,53,(10+8*fall)*swell*(1-squeeze),3*swell*(1-squeeze),'#07435a65');
    const film=swell*end;
    move(dx,4,0,film,film);
    draw('M-6 -5Q0 6 6 -5Q2 4 5 14Q0 18 -5 14Q-2 4 -6 -5',A,1.2);
    ink('M-2 1L0 8',W,1);done();
    if(size>.04){
      move(dx,5+11*swell+22*fall*fall+15*squeeze,0,1-.16*bob+1.45*squeeze,1+.17*bob-.7*squeeze);
      drop(0,0,size);star(-size*.56,-size*.48,(.27+.11*k)*size);done()
    }
    if(impact>0){
      const h=S(hit/.15)*(1-S((hit-.15)/.33));
      move(1.7,53,0,sqrt(h),h);
      draw('M-16 2Q-22 -8 -24 -20Q-11 0 -7 -12Q-2 -3 2 -24Q10 -2 23 -18L14 3Q0 9 -16 2',shade(0,-16,0,4,W,A,'#1499af'),1.6);
      ink('M-14 -7Q-12 0 -5 -1 M5 -2L9 -4',W,1.5);done();
      for(let i=0;i<9;i++){
        const d=(i-4)/4;
        const f=min(1,hit/(.51+.105*cos(i*2)+.04*Math.abs(d)));
        move(1.7+d*f*59,52-(31+13*cos(i*2))*4*f*(1-f),1.2*d+f*PI,sin(PI*f)**.55);
        drop(0,0,4.6);done()
      }
      star(0,50,17*sin(PI*S(impact*4)))
    }
    for(let i=0;i<5;i++){
      const q=mod(t*.56+i*.24),x=-46+i*23;
      move(x,56-8*q);alpha(.8*sin(PI*q));disk(0,0,1.9+q,'#22c9aa',.7,W);disk(-1,-.8,.7,W);done()
    }
    glint(51,48,1);glint(-47,56,3)
  }else if(id===19){
    // Mouvement du mécanisme, remise à midi et signal de déclenchement.
    // Armement, course du ressort, enclenchement. La sonnerie suit la butée.
    const arm=ease(.08,.24),turn=ease(.34,1.49);
    const reset=ease(3.08,.54)-ease(3.64,.52)+.62*(ease(4.84,.49)-ease(5.33,.42));
    const hits=[1.83,4.16,5.75],sum=fn=>hits.reduce((s,b)=>s+fn(b),0);
    const ring=sum(b=>ease(b,.09)-ease(b+.28,.5)),kick=sum(b=>recoilAt(b,4.4,4.4));
    const angle=-.116-.067*arm+.11*turn+.13*kick-.073*reset;
    const signal=sum(b=>ease(b,.065))-ease(3.08,.11)-ease(4.84,.12);
    const hand=-4.58-.4*arm+4.98*turn-2.17*reset+.35*sum(b=>recoilAt(b,3.8,6));
    for(let i=0;i<3;i++){
      move(0,0);let q=mod(t*1.25+i/3);alpha(ring*sin(PI*q)*.8);
      for(let d of [0,PI])arc(-3,-8,69+24*q,d-.28,d+.28,'#ffe161',2.2);
      done()
    }
    move(0,1,angle,.94);
    box(-49,-78,119,164,22,shade(11,-67,62,69,'#fffddf','#b18a60','#f6be69'),3.6);
    box(-59,-79,115,163,22,shade(-43,-60,50,70,'#fffdee','#fff1d2','#cca878'),3.7);
    ink('M62 -50V46','#98724e',3);box(59,-40+13*signal,9,27,3,M);ink('M-50 -54Q-50 -70 -34 -71H18','#fff',3);
    for(let d of [-1,1])screw(40*d,-64,.7*d,3.2);
    for(let i=0;i<4;i++)ink('M58 '+(19+6*i)+'l6 -2',D,1.8);
    move(-2,-20);
    disk(0,0,48,ice,3);disk(0,0,38,'#fff6d0',3);disk(0,0,34,null,1.4,'#d79948');
    for(let i=0;i<32;i++){move(0,0,i*T/32);ink(i%4?'M0 -35v3':'M0 -35v7',D,i%4?1.2:2.7);done()}
    arc(0,0,42,-PI*.5,-PI*.5+.03+(turn-.42*reset)*5.87,Y,4.4);
    for(let i=0;i<12;i++){let a=i*T/12;disk(41.8*cos(a),41.8*sin(a),1.35,D)}
    const tick=Math.floor(t*4)+S(mod(t*4)*2.5);move(0,0,.7854*tick);ink('M0 6V-26','#168877',1.25);disk(0,-25,2,A,1);done();
    shine(0,-3,40,44,.68,.12);
    move(0,0,hand);draw('M-5 8L0 -30L5 8Z',R,2);done();
    disk(0,0,6,Y,2);disk(-1,-2,2,W);done();
    disk(-9,54,24,'#ac8c68',3);disk(-9,55,19,'#ebd3a6',2);
    for(let i of [-1,1])oval(-9+8*i,54,3.8,5,D);
    disk(32,53,10,'#9b412f',2.6);
    move();alpha(signal);halo(32,53,25,A,.72+.26*j);disk(32,53,9,'#19e69e',2);done();disk(30,49,3,W);
    for(let i=0;i<3;i++){move();alpha(.4+.6*S(sin(t*6-i)));box(21+8*i,32,5,4,2,M,1);done()}
    done();
    for(let d of [-1,1])for(let i=0;i<2;i++){move(64*d+i*8*d,-31+i*30,0,d*ring,ring);draw('M0 0 L12 -11 L20 -6 L5 3Z',Y,2);done()}
    glint(-40,-61,2);glint(40,52,4,7)
  }else if(id===29){
    // Fermer au ras du nœud. La tige revient seule, le limbe tombe librement.
    const sec=mod(t/3.2)*3.2,hit=sec-1.11,drift=max(0,min(1,hit/1.53));
    const recoil=sin(20*max(0,hit))*Math.exp(-4.5*max(0,hit)),flutter=sin(drift*9);
    const press=S((sec-.65)/.4)*(1-S(hit/.11));
    oval(-25,78,25,5,'#00132177');
    move(-29,77,.027*j-.041*press+.113*recoil);move(29,-77);
    ink('M-29 77Q-35 7 -31 -39',D,11);ink('M-29 77Q-35 7 -31 -39','#9ccd4e',5);
    ink('M-31 70Q-34 34 -33 17','#f5e381',1.8);
    sprig(-31,-31,.05*j,1.15);leaf(-31,43,-.93+.09*j,.93,1.1,1);
    leaf(-29,55,.93-.04*j,.9,1,0);leaf(-31,17,-1.34+.1*k,.74,1,1);
    disk(-31,2,4.7,bronze,1.6);disk(-32,-.3,1.4,W);
    const growth=S((hit-.33)/1.44);
    move(-27,0,0,growth);sprig(0,0,1.06,1.2,0);done();
    done();done();
    const theta=.027*sin(3.2*(t-max(0,hit)))-.041*(hit<0?press:1);
    move(-29,77,theta);move(29,-77);
    if(drift<.96){
      move(-27+drift*67+flutter*12,95*drift*drift-32*drift,2.52*drift-.55*flutter,1-.34*drift+.04*flutter);
      alpha(1-S((drift-.55)/.41));sprig(0,0,1.06,1.2,0);
      move();alpha(S(drift*4));sprig(0,0,1.06,1.2,2);done();done()
    }
    done();done();
    for(let i=0;i<8;i++){
      const q=S(drift*2.35),a=i*2.43;
      pollen(-26+cos(a)*(20+i*3)*q,sin(a)*33*q+46*q*q,q,2+i%2,i%2?Y:G)
    }
    const cut=S((sec-.2)/.72)-S((sec-1.23)/.77),snap=S((sec-.955)/.155);
    const opening=.27+.102*S((sec-.34)/.5)-.38*snap+.278*S((sec-1.35)/.48);
    const retreat=S((sec-1.24)/.54)-S((sec-2.14)/.83);
    move(29-cut*20+1.6*k,18-cut*8-32*retreat+2*j,.26+.1*(1-cut)-.51*retreat+.08*recoil,.84);
    for(let d of [-1,1]){
      move(0,0,d*opening,1,d);
      draw('M10 1 Q2 -10 -49 -2 Q-34 7 -2 5 L26 19 L32 9Z',shade(-12,-7,-13,15,'#99adb5','#fff5d5','#5f7a7c'),2.8);
      draw('M-45 -2Q-22 4 -8 1L0 -3Q-23 -4 -45 -2Z','#fcffff',0);
      ink('M-32 1L-14 3','#4f7a7c',1.1);shine(-23,-1,22,4,.02,.1);
      oval(42,19,21,13,'#be4d21',3);oval(42,18,21,12,d>0?R:Y,2.6);oval(42,18,12,5,'#08504b',2.1);
      ink('M32 11Q43 5 54 11',W,2);ink('M34 27Q47 31 56 24','#852816',1.4);
      for(let h=0;h<3;h++)ink('M'+(21+h*2)+' 14l2 -5',D,1);
      done()
    }
    disk(0,0,7,Y,2.5);screw(0,0,opening*2,4.8);done();
    star(-27,0,15*sin(PI*min(1,drift*7)));glint(49,39,1)
  }else if(id===26){
    // Le débit dérive de la vitesse angulaire intégrée du rotor.
    function ramp(start,d){
      const q=u(start,d);return d*q*q*q*(1-.5*q)+max(0,t-start-d)
    }
    const boost=ease(.33,1.04)-.69*ease(2.7,.73)+.64*ease(3.65,1.02)-.31*ease(5.33,.79);
    const rot=.45*t+8.8*(ramp(.33,1.04)-.69*ramp(2.7,.73)+.64*ramp(3.65,1.02)-.31*ramp(5.33,.79));
    const wink=1-.93*pulse(.34,.21)-.93*pulse(2.28,.21)-.93*pulse(4.05,.2)-.95*pulse(5.58,.2);
    const gaze=-1+2*ease(.24,.23)-1.9*ease(2.12,.28)+1.85*ease(3.74,.34)-.9*ease(5.41,.2);
    const torque=.08*pulse(.33,1.04)-.05*pulse(2.7,.73)+.06*pulse(3.65,1.02);
    move(0,1,torque+.007*boost*sin(21*t),.94);
    box(-71,-65,144,144,17,'#6a411c',4);
    box(-72,-72,144,144,17,shade(-72,-72,60,78,'#fff596','#c9a13b','#7b6f35'),4);
    ink('M-68 -53Q-66 -67 -52 -67H34',W,2.5);
    for(let i of [-59,59])for(let b of [-59,59])screw(i,b,(i+b)*.1,5.5)
    disk(0,0,67,'#62765e',3.5);disk(0,0,62,'#14292a',3);wheel(-rot,60,'#2c6e60','#ffeb88',6);
    for(let i=0;i<6;i++){
      const a=i*T/6-rot;arc(0,0,55,a+.46,a+.83,'#d7f0ddaa',2)
    }
    arc(0,0,64,-2.4,-1.2,'#ede399',1.6);
    for(let i=0;i<5;i++)disk(0,0,30+i*7,null,1.45,'#fdf2d995');
    for(let i=0;i<10;i++){move(0,0,i*T/10);ink('M0 -24V-62','#121e21',2.1);done()}
    for(let i=0;i<10;i++){let a=i*T/10;disk(64*cos(a),64*sin(a),1.65,Y,1)}
    disk(0,0,25,bronze,3);arc(0,0,22,-2.2,-1.15,W,2);
    for(let d of [-1,1]){
      move(10*d,-5,0,1,wink);
      oval(0,0,9,13,W,2);oval(2.7*gaze,2-3*boost,5,8,D);disk(2.7*gaze-1, -1-3*boost,2.1,'#fff');done()
    }
    move(0,14,0,1.16-.42*boost,.51+.79*boost);
    draw('M-11 -3Q0 2 11 -3Q0 15 -11 -3Z',D,2);oval(0,2.4,4,1.6,R);done();
    for(let d of [-1,1])oval(d*16,9,4,2,'#eb523a94')
    done();
    for(let i=0;i<4;i++){
      const v=mod(.1*t+.066*rot+i*.25),r=91-v*53,a=PI*i/2-3*v;
      const p=new Path2D();
      for(let h=0;h<=12;h++){
        const w=a+h*.045,z=r+h*.38,x=z*cos(w),y=z*sin(w);
        if(h)p.lineTo(x,y);else p.moveTo(x,y)
      }
      move();alpha(sin(v*PI)*.78);ink(p,'#76e9cd',2.8);ink(p,W,1.15);done()
    }
    for(let i=0;i<10;i++){
      let v=mod(i*.24+t*.084+rot*.066),r=90-64*v,a=i*2.4-v*3.55;
      move(r*cos(a),r*sin(a));alpha(sin(v*PI));
      if(i%3===0){move(0,0,a+v*5);leaf(0,4,.2,.31-.1*v,1,i%2);done()}
      else{disk(0,0,9-6*v,'#3fe8dbb8',1.4,W);disk(-2,-3,1.8,W);arc(0,0,7-6*v,.22,1.5,A,1.3)}
      const p=new Path2D();p.arc(-r*cos(a),-r*sin(a),r,a+.16,a+.40);ink(p,'#fff5cd9f',2);done()
    }
    move(-14,68);box(-5,-5,40,11,4,D,1.7);
    for(let i=0;i<6;i++){move();alpha(.24+.76*S((boost+.12*j)*6-i));box(i*5.9-2,-2.7,4,6,1,i>4?Y:A,0);done()}done();
    glint(-57,-56,2);glint(59,54,3);
  }else if(id===18){
    // Cinq prises de mesure. Le cadran suit la cible avec un retard mécanique.
    function scan(delay){
      const s=t-delay;
      return S((s-.28)/.57)-.84*S((s-1.48)/.59)+.76*S((s-2.63)/.72)-.87*S((s-4)/.6)+.75*S((s-5.01)/.62)
    }
    const marks=[.85,2.07,3.35,4.6,5.63],sum=fn=>marks.reduce((v,s,i)=>v+fn(s,i),0);
    const focus=sum(s=>pulse(s,.36)),shot=sum(s=>recoilAt(s,3.9,6));
    const m=2*scan(0)-1,sweep=PI*m*.5,a=.16+.18*m-.057*shot;
    const gauge=1.27*(2*scan(.125)-1)+sum((s,i)=>(i%2?-1:1)*.49*recoilAt(s+.125,2.7,4.9));
    oval(45,64,28,5,'#001a2972');
    move(46,60,.072*k);move(10,-38);sprig(0,0,.17,1.28,1);
    ink('M0 0L-10 38',D,7);ink('M0 0L-10 38',G,4);leaf(-5,21,-1.03,.72);
    leaf(-9,33,.93,.84,1,1);done();done();
    // Thermomètre à visée, balayage et rebond de l'aiguille.
    move(-35,3,a);
    box(-27,-2,26,63,10,'#0d5350',3);
    draw('M-38 -31Q-41 -52 -20 -51L32 -48 L40 -20 L1 -4 L-4 60 Q-23 74 -37 59L-24 -4 Q-41 -5 -38 -31Z',ice,3.8);
    box(-37,-46,35,42,10,bronze,3);box(-31,-39,21,27,6,'#193d42',2.3);
    for(let i=0;i<5;i++)ink('M'+(-28+i*3.4)+' -16v-'+(4+(i+1)*1.48*(1+.69*sin(sweep-i*.29))),i===4?Y:A,2.15);
    ink('M-28 -35H-21',W,1.4);ink('M-25 46L-18 2','#6affde',4);
    move(-4*focus,0);draw('M-2 -6L8 -10Q15 -4 5 6L-2 7Z',R,2);done();
    for(let i=0;i<6;i++)ink('M'+(-18-i*.81)+' '+(10+i*6)+'l9 1',D,1.8);
    screw(-22,54,1);
    ink('M2 -40L14 -40M2 -35L14 -35M2 -30L14 -30',D,1.6);
    box(20,-47,16,38,5,Y,3);box(30,-43,12,29,4,'#9b2c20',2.3);disk(39,-29,5,'#ffbd3e',2);
    const tx=54+4*m+3*k,ty=8+20*m;
    const x=(tx+35)*cos(a)+(ty-3)*sin(a),y=-(tx+35)*sin(a)+(ty-3)*cos(a);
    const beam=new Path2D();beam.moveTo(40,-29);beam.lineTo(x,y);
    ink(beam,'#f14c3244',11);ink(beam,'#ff4e29',3);ink(beam,'#fff89d',1.2);
    halo(40,-29,10,'#ff6020',.87);disk(40,-29,2.5,W);
    for(let i=0;i<3;i++){let q=mod(t*1.9+i*.33);disk(40+(x-40)*q,-29+(y+29)*q,2.3*sin(q*PI),W)}
    halo(x,y,15+12*focus,'#fd641c');disk(x,y,6,'#ff6a30',1.8,'#ffe986');star(x,y,5+2*k);
    for(let i=0;i<4;i++){let h=i*PI/2+t*.94;arc(x,y,13-5*focus,h,h+.76,W,1.5)}
    done();
    move(32,-55,0,.79);
    disk(1,4,36,bronze,3.5);
    disk(0,0,36,Y,3.5);disk(0,0,30,W,2.5);
    ['#14b69b','#fcc62e','#e7512b'].forEach((col,i)=>{const a=PI*.84+.44*PI*i,p=new Path2D();p.arc(0,0,23,a,a+PI*.38);ink(p,col,6)});
    for(let i=0;i<13;i++){move(0,0,-1.9+i*.315);ink('M0 -16v3',D,1.25);done()}
    arc(0,0,33,3.8,5,W,2);shine(0,-5,34,32,.48,.6);
    move(0,0,gauge);draw('M-3 6L0 -23L3 6Z',R,1.7);done();disk(0,0,5,D);done();glint(-67,-25)
  }else if(id===35){
    function basket(x,y,i,impact,delay){
      const col=[Y,A,'#ee82e5'][i];
      oval(x,y+34,30,4.5,'#001a299f');
      move(x,y+34,.041*delay*(i===0?-1:1),.83+.057*impact,.83-.112*impact);move(0,-41);
      ink('M-29 0 Q-24 -67 0 -63 Q24 -67 30 0',D,10);ink('M-29 0 Q-24 -67 0 -63 Q24 -67 30 0','#e39942',5);
      ink('M-25 -27Q-20 -61 0 -62',W,1.6);
      for(let h=0;h<6;h++)ink('M'+(h*4-12)+' '+(-62+Math.pow(h-3,2)*.53)+'l-1 5','#6d441c',1.35);
      oval(0,0,44,14,'#5e3b24',3);
      for(let j=0;j<4;j++)leaf(-24+j*16,3,(j-1.5)*(.24+.19*delay),.61+.12*sin(j*4),1.7,[2,0,3][i]);
      for(let h=-2;h<=2;h++){
        let zz=-7+3*sin(3*t+h+i)-delay*(7+5*cos(2*h));
        disk(h*13,zz,8,col,1.8);disk(h*13-2,zz-3,2,W)
      }
      draw('M-44 0 L-34 34 Q0 50 34 34 L44 0 Q0 16 -44 0Z',bronze,3.5);
      for(let j=-3;j<=3;j++)ink('M'+j*11+' 8l'+(-2*j)+' 26','#884623',2);
      ink('M-38 15 Q0 26 38 15 M-35 26Q0 35 35 26','#91511e',2.4);
      ink('M-43 1 Q0 21 43 1',D,11);ink('M-43 1 Q0 21 43 1',col,6);
      for(let h=-3;h<=3;h++)ink('M'+(h*10.4-3)+' '+(24-.6*h*h)+'l5 1','#ffdf89',1.6);
      disk(1,24,12,D,1.6);disk(1,23,11,col,2);arc(1,23,8,3.27,5.31,W,1.4);
      if(i===2)star(1,23,6);
      else if(i===1)drop(1,24,4.4);
      else {disk(1,23,4,'#e9622d',1);disk(0,22,1,W)}
      done();done()
    }
    // Chute tangentielle. Le point d'appui du panier reste fixe à la réception.
    const coords=[[-49,9],[49,9],[0,49]],colors=[Y,A,'#ee82e5'];
    const times=[.74,1.66,2.65,3.78,4.89,6.03];
    function toss(index){
      const b=index%3,[x,y]=coords[b],hit=times[index],start=hit-(b===2?.94:.81);
      if(t<start||t>hit+.23)return;
      const wind=ease(start,.21),q=u(start+.21,hit-start-.21),sink=ease(hit,.21);
      const path=f=>[x*f-6*Math.sign(x)*wind*(1-f),-48+5*wind-5*f+(y+48)*f*f];
      for(let i=1;i<=5;i++){
        const [px,py]=path(max(0,q-i*.048));
        pollen(px,py,q,3.5-.46*i,colors[b])
      }
      const [px,py]=path(q),s=.88*ease(start,.15)*(1-sink);
      move(px,py+13*sink,-Math.sign(x)*.53*sin(PI*q)+.17*wind,s*(1+.13*pulse(start,.21)),s*(1+.17*q));
      sprig(0,0,0,.83,[2,0,3][b]);done();
    }
    for(let i=0;i<3;i++){
      const [x,y]=coords[i],hit=times[i+(t>times[i]+1.5?3:0)];
      const impact=ease(hit,.095)-ease(hit+.095,.22)-.22*pulse(hit+.315,.22);
      const delay=pulse(hit+.065,.37)-.21*pulse(hit+.435,.23);
      basket(x,y,i,impact,delay);
      if(delay>0){for(let d of [-1,1])star(x+29*d,y-25,delay*9)}
      const q=u(hit+.025,.485);
      if(q>0&&q<1)for(let h=0;h<6;h++){let a=h*T/6;pollen(x+29*cos(a)*q,y-14-(15+4*h)*4*q*(1-q),q,2.4,colors[i])}
    }
    times.forEach((v,i)=>toss(i));
    glint(-68,21);glint(69,19,2);glint(13,69,4)
  }
  done()
}

function vignette3(c,id,t){
 const {sin,cos,abs,min,max,PI,exp}=Math, tau=2*PI,ink='#102529',white='#fff7d1',yellow='#ffcf48';
 const smooth=(a,b)=>{let k=min(1,max(0,(t-a)/(b-a)));return k*k*(3-2*k)};
 const bump=(a,b)=>sin(PI*smooth(a,b));
 // La réaction amortie commence à la butée. Impulsions et durées en secondes.
 const ring=(at,w,k)=>{let u=max(0,t-at);return sin(u*w)*exp(-k*u)};
 const ramp=(a,b)=>min(1,max(0,(t-a)/(b-a)));
 const save=(x=0,y=0,r=0,k=1,l=k)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(k,l)},end=()=>c.restore();
 function draw(path,f,width=3,s=ink){
  const p=typeof path==='string'?new Path2D(path):path;
  if(f){c.fillStyle=f;c.fill(p)} if(width){c.strokeStyle=s;c.lineWidth=width;c.stroke(p)}
  return p
 }
 const stroke=(path,f=ink,n=2)=>draw(path,null,n,f);
 function dot(x,y,r,f,n=0,k=ink,h=r){let p=new Path2D();p.ellipse(x,y,r,h,0,0,tau);return draw(p,f,n,k)}
 function gradient(x,y,x1,y1,...colors){let g=c.createLinearGradient(x,y,x1,y1);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
 const jade=(a,b)=>gradient(a,0,b,0,'#004d50','#17b999','#087774','#054a52');
 const brass=(a,b)=>gradient(a,0,b,0,'#bc5417','#ffd557','#fff5b4','#ffc843','#b84a15');
 const steel=(a,b)=>gradient(a,0,b,0,'#576369','#f8f6cd','#9bab96','#617077');
 function bolt(x,y,r=5){
  save(x,y,.23*sin(x+y),r/5);
  dot(0,1.3,5,'#722719',1.7);dot(0,0,5,brass(-4,5),1.2);
  stroke('M-3 2L3 -2',ink,1.55);stroke('M-3 -2L-1 -3.4',white,1.2);end()
 }
 function sweep(p,x,y,w,h,phase=0){
  save();c.clip(p);c.translate(x+w*.8*sin(2.6*t+phase),y);c.rotate(.35);
  c.fillStyle=gradient(-w*.27,0,w*.27,0,'#fffacd00','#fffde959','#fffacd00');c.fillRect(-w*.28,-h,w*.56,h*2);
  c.fillStyle='#fffee948';c.fillRect(w*.32,-h,w*.048,h*2);end()
 }
 function halo(x,y,r,col,a){
  save(x,y);c.globalAlpha*=a;
  let g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');dot(0,0,r,g);end()
 }
 function burst(x,y,a,b,hue){
  let k=smooth(a,b);
  if(k<=0||k>=1)return;
  save(x,y);c.globalAlpha*=sin(k*PI);
  for(let n=0;n<12;n++){
   let l=11+Math.sqrt(k)*(15+9*sin(n*71)),z=tau*n/12+.3*k;
   save(l*sin(z),-l*cos(z)+14*k*k,z+k*1.6);
   draw('M0 -5Q5 0 0 5Q-4 0 0 -5Z',n%2?hue:white,.7,'#ad6320');end()
  }end()
 }
 function sparkle(x,y,r,phase=0){
  let p=.5+.5*sin(t*5+phase);save(x,y,t*.32+phase,r*(.27+.73*p));
  draw('M0 -1Q.08 -.08 .7 0 Q.08 .08 0 1 Q-.08 .08 -.7 0 Q-.08 -.08 0 -1',white,.085,'#ffc035');end()
 }
 function sprig(x,y,k,r,hue=0){
  save(x,y,r,k);
  let dark=hue?'#806310':'#126744', mid=hue?'#cea332':'#71b63c',tip=hue?'#ffd66c':'#d0ec57';
  stroke('M0 10V-60',ink,5);stroke('M0 10V-60','#91a245',2);
  for(let j=0;j<4;j++)for(let d of [-1,1]){
    save(0,-j*13,.16*d*sin(t*2+j),d*(1-.15*j),1-.12*j);
    draw('M0 0 Q5 -21 27 -21 L22 -15 L25 -15 L20 -10 L22 -10 Q13 1 0 0Z',gradient(3,-1,22,-21,dark,mid,tip),2);
    stroke('M0 0 19 -15 M8 -6 L10 -12 M14 -11L20 -11',dark,1.2);
    stroke('M4 -7Q9 -16 21 -19',tip,1);end()
  }
  for(const [a,b,r] of [[0,-52,10],[-5,-42,10],[4,-34,11],[-4,-27,9],[3,-20,9],[0,-9,7]]){
   save(a,b,.12*sin(2*t+b));
   dot(0,1,r+1,dark);dot(0,0,r,gradient(-5,-8,2,11,tip,mid,dark),1,dark);
   for(let j=0;j<5;j++){
    save(0,0,tau*j/5,.85);
    draw('M0 0Q-8 -3 -3 -11Q4 -9 0 0Z',j%2?mid:tip,1,dark);
    stroke('M0 -3Q1 -10 3 -8','#ff922b',1.48);
    dot(-3,-8,1.26,white);end()
   }dot(-1,-1,2.4,tip);dot(2,-3,1.1,white);end()
  }
  end()
 }
 function gauge(x,y,k,needle,green){
  save(x,y,0,k);
  dot(0,5,60,green?'#06464a':'#a84e1e',3.3);
  dot(0,0,60,green?jade(-60,60):brass(-60,60),3.7);
  dot(0,0,52,'#f4af39',2.2);dot(0,0,48,gradient(0,-48,0,48,'#ffe89a','#fff3c7','#f5b047'),2);
  for(let [a,b,col] of [[-2.15,-.76,'#ec822c'],[-.75,.74,'#53b572'],[.75,2.15,'#d95130']]){
   const arc=new Path2D();arc.arc(0,0,36,a-PI/2,b-PI/2);stroke(arc,col,12);
   for(let w=a+.1;w<b;w+=.42)dot(26*sin(w),-26*cos(w),1.3,col);
  }
  for(let i=0;i<4;i++){let theta=PI/4+i*PI/2;bolt(55.8*cos(theta),55.8*sin(theta),3.1)}
  draw('M0 11 C-18 29 18 29 0 11Z','#1e9aac',1.35);dot(-2,20,1.4,white);
  save(2,3,needle);stroke('M0 -34V7','#43200e67',5);end();
  for(let j=-10;j<=10;j++){
   save(0,0,j*.212);stroke(j%2?'M0 -43V-39':'M0 -43V-35',ink,j%2?1.2:2.4);end()
  }
  save(0,0,needle);draw('M0 -37L4 2 L2 10H-2L-4 2Z','#db461b',2.3);end();
  dot(0,0,6,ink);dot(-1,-1,2,yellow);
  stroke('M-54 -5 A54 54 0 0 1 -13 -53','#fff8c597',2.8);
  draw('M-44 -9 Q-32 -49 4 -45 L-35 22 Q-44 13 -44 -9','#fff9ed50',0);
  sweep(dot(0,0,47,null),0,0,62,70,1);
  stroke('M-16 28H16 M-10 31H10','#97592a',2.3);end()
 }
 function gust(x,y,s){
  save(x,y,0,s);c.globalAlpha*=.78;
  stroke('M-44 -3Q-23 -21 2 -9 T40 -8 Q49 -17 40 -22 Q33 -25 32 -17','#85ffed',3.8);
  stroke('M-34 7Q-12 -1 3 6 T36 7','#d8fff1',2.2);end()
 }
 save();c.lineCap=c.lineJoin='round';
 if(id===34){
  const bite=1.35,take=.80,ground=1.95,u=ramp(take,ground);
  const coil=smooth(.19,.62)-smooth(.62,take),rise=4*u*(1-u);
  const leap=smooth(.64,1.21)-smooth(1.48,ground),run=.64*bump(.45,1.12);
  const land=smooth(ground,2.06)-smooth(2.06,2.4),proud=bump(2.35,3.54)+.74*bump(4.5,5.93);
  const tug=.69*bump(3.41,3.95)+.43*bump(3.96,4.32)+.37*bump(5.83,6.42);
  const x=-11-3*coil+18*smooth(.59,1.91)-9*smooth(2,2.58),y=66-30*rise+3*land+3*coil;
  dot(x*.5,66,57-23*rise,'#011e2599',0,ink,8-4*rise);
  for(let n=0;n<9;n++){
   let p=smooth(1.94+n*.025,2.8+n*.035);
   save((n%2?1:-1)*(24+29*p),65-(6+n*1.6)*sin(PI*p));c.globalAlpha*=.85*sin(PI*p);
   dot(0,0,3+p*6,gradient(0,-6,0,9,'#ffecaa','#d67928'));end()
  }
  let k=.426-.055*rise+.026*proud,settle=.94*land+.81*coil+tug;
  const sy=k+.014*proud-.031*land-.018*coil-.014*tug;
  const tilt=-.073*leap+.065*ring(bite,17,5)+.043*tug;
  const cloth=smooth(bite,bite+.09),shout=1.11*(smooth(.88,1.26)-smooth(bite,1.45));
  save(x,y,tilt,k+.023*land+.013*coil,sy);
  molosseV11(c,{t:t*1000,leap,run,settle,cloth,shout});end();
  // Reprendre les trois pivots de molosseV11 pour que l'ourlet rejoigne exactement la gueule.
  const a=-.13*leap+.025*run*sin(24*t),b=.058*sin(t*5)-.22*leap+.1*settle+.07*run*cos(24*t)+.08*cloth;
  const hx=56+leap*19+1.05*(26*cos(b)-37*sin(b)),hy=-99+6*sin(6*t)+run*6*cos(24*t)+12*settle+1.05*(26*sin(b)+37*cos(b));
  const dx=k*(hx*cos(a)-hy*sin(a)),dy=sy*(-122+2.3*sin(6*t)-5.5*run*cos(48*t)+22*settle+hx*sin(a)+hy*cos(a));
  const mx=x+dx*cos(tilt)-dy*sin(tilt),my=y+dx*sin(tilt)+dy*cos(tilt);
  if(t<=bite){
   const p=smooth(.32,bite),q=smooth(1.01,bite),v=sin(t*9)*5*(1-q);
   save((60-5*p)*(1-q)+mx*q,(-26-18*p-12*sin(PI*p))*(1-q)+my*q,(.12+.26*sin(t*7))*(1-q)+q*(tilt+a+b-.1-.45*leap+.32*sin(14*t)),.36*(1-q)+k*1.05*q);
   const fabric=draw('M-28 0 Q-49 14 -61 52 L-47 49 L-45 60 L-34 51 L-22 60 L-11 53 L-6 59 L4 54 L20 62 L30 55 L40 58 Q56 18 23 0Z','#ffddb5',3);
   c.clip(fabric);c.fillStyle='#b4222aaa';
   for(let j=-5;j<6;j++){c.fillRect(j*16+v,-4,8,74);c.fillRect(-65,j*15,120,7)}
   draw('M-24 1 Q-15 13 -36 66 L-22 66 L-10 4 M7 4 Q24 19 17 66 L36 62 Q38 25 7 4','#7b1d284d',0);
   stroke('M-16 9 L-23 32 M22 11 Q30 21 30 38','#81202e',2.5);
   end()
  }
  burst(30,-39,bite,1.88,yellow);
  save();c.globalAlpha*=smooth(1.54,2.15);sparkle(-57,-38,11);sparkle(48,-45,10,3);sparkle(-23,-77,9,2);end()
 }
 if(id===32){
  const scan=smooth(.37,1.28)-.65*smooth(1.82,2.31)+.65*smooth(3.25,4.35)-.85*smooth(4.81,5.92);
  const zoom=smooth(1.24,1.65)+.17*ring(1.65,14,4)-.73*smooth(3.05,3.66)+.71*smooth(4.1,4.62)-.52*smooth(5.55,6.13);
  const x=-19+39*scan+2*sin(3*t),y=-16-12*sin(PI*scan)-2*zoom;
  for(let i=-2;i<3;i++)sprig(3*i,68,.78,i*.48+.07*ring(1.03+.09*i,9,2)+.052*ring(4+.08*i,8,2));
  save(x,y,.49+.36*scan+.08*sin(t*3),.73+.134*zoom);
  dot(1,14,54,'#09242a6c');
  draw('M-11 38 L12 38 L14 100 C10 120 -13 120 -14 100Z',brass(-14,14),3.8);
  draw('M-11 67 L11 67 L12 99 Q0 120 -12 99Z',jade(-12,12),2.3);
  for(let i=70;i<90;i+=5)stroke('M-9 '+i+'q9 3 18 0','#032e3b',1.5);
  bolt(0,98);dot(0,2,53,'#984516',3.6);dot(0,0,51,brass(-44,44),3.5);
  for(let j=0;j<6;j++)bolt(47*cos(j*PI/3),47*sin(j*PI/3),2.6);
  save();c.clip(dot(0,0,44,gradient(0,-43,0,42,'#196768','#4d831f','#244e19'),2));
  c.rotate(-(.49+.36*scan+.08*sin(t*3)));c.translate(-x*.89,-(y+22)*.9);c.scale(.79+.49*zoom,.79+.49*zoom);
  for(let j=-1;j<4;j++)for(let i=-6;i<=6;i++){
   let bx=i*16-7*(j%2)+2*sin(t*2+i+j),by=-26+j*22+5*sin(2*i+1.4*j)+4*cos(2*t+i*.4+j);
   let path='M'+bx+' '+by+' q-6 28 8 43';stroke(path,'#2c5122',7);stroke(path,'#c7dc71',4.4);
   dot(bx,by,7.4,gradient(bx,by-7,bx,by+7,'#ffffcd','#ffdd59','#c16b12'),1.8,'#68522c');
   dot(bx-2,by-2,2.75,'#fffcd4');dot(bx+2,by-4,1.3,'#ffffff');
   save(bx,by);stroke('M-4 3 Q0 7 4 3','#ed9628',1.3);end()
  }
  end();stroke('M-40 -5 A40 40 0 0 1 -6 -40','#fffaddcd',3.6);
  draw('M-40 7 Q-37 -29 -14 -35L-16 25Q-31 16 -40 7','#f8faf14c',0);
  sweep(dot(0,0,43,null),0,0,51,60);halo(17,-26,24,'#fffde1',.28);
  sparkle(23,-32,13);sparkle(-19,15,12,2);end();
 }
 if(id===41){
  // Deux récoltants déposent leur récolte dans le même bac.
  const hit=2.52, wave=sin(t*3.1),tap=ring(hit,16,6);
  dot(0,72,59,'#06212a68',0,ink,9);
  for(const d of [1,-1]){
   const off=d>0?0:.43,pass=smooth(.25+off,1.04+off),s=sin(PI*pass),release=1.04+off;
   const five=smooth(1.86+off*.4,hit)-smooth(2.62+off*.19,3.37+off*.5);
   const laugh=bump(3.19+off*.43,4.15+off*.43)+.55*bump(5.16-off*.42,6.36-off*.42);
   const bounce=ring(release+.33,13,6),look=bump(4.2+off*.3,5.51+off*.35);
   save(-d*(44-5*s-3*five-4*look),-22+(wave*d*1.6+d*3)*(1-five)-5*laugh+3*bounce+4*look,.09*d*s+.1*d*look,d,1);
   draw('M-25 43 L-26 8 Q-9 -9 12 2 Q26 6 25 55 L-25 56Z',d===1?'#e09545':'#ffe49a',3);
   draw('M-16 5H-8 L-7 16 11 15 10 1 17 5 24 52 -21 52Z',jade(-15,15),2.5);
   for(let j of [-1,1])bolt(12*j,12,2.6);
   save(0,-11,.14-.23*s-.32*five+.18*laugh+.17*look+.05*sin(3*t+d));

   dot(0,-4,25,gradient(-19,0,14,-5,'#dc7643','#ffbd75','#ffdfa1'),3);dot(-20,0,7,'#ffc17b',2.3);
   draw('M-22 -13L-23 4Q-4 -1 -4 -21Z','#522830',2);
   draw('M-26 -13 Q-27 -40 -3 -39 Q18 -40 23 -20 L34 -19 Q36 -12 27 -11Z',d>0?'#047d74':'#da5a2a',3);
   draw('M-18 -15 Q-16 -34 0 -38 Q-9 -29 -8 -15Z',yellow,0);
   draw('M-26 -13Q-7 -17 32 -17L29 -9Q8 -12 -26 -10Z','#261b3566',0);
   stroke('M-20 -24 Q-18 -33 -7 -35',white,1.9);dot(-1,-39,3,yellow,1.3);
   for(let j of [2,17]){
    const eyelid=1-.95*bump(.76+d*.16,.95+d*.16)-.94*bump(2.56+d*.04,2.78+d*.04)-.94*bump(5.33+d*.11,5.55+d*.11);
    save(j,-3.6+.7*sin(4*t),0,1,eyelid);
    dot(0,0,3.9,'#fffada',1.2,ink,5.9);dot(.83,-.5*five,3,ink,0,ink,4.8);dot(.16,-1.7,1.2,'#fffaf1');end()
   }
   for(let n=0;n<3;n++)dot(-8+3*n,1+sin(2*n),.82,'#a64928');
   dot(-5,5,4,'#ea8d5a',0,ink,2.1);save(9,5,0,1,1+.42*laugh-.21*five);
   draw('M-5 1 Q2 4 9 -1 Q4 15 -5 1Z','#a83428',1.8);stroke('M-2 2L5 2',white,1.6);end();end();
   // Les gants se touchent au centre à 2,52 s puis les coudes amortissent.
   const back=smooth(release,release+.47),prep=bump(1.64+.5*off,2.23);
   const xx=21+14*pass-15*back+12*five-6*tap-5*prep+5*look;
   const yy=41-14*pass-30*s+8*back-70*five+4*tap+4*prep-15*laugh-8*look;
   const arm='M-14 17 Q'+(-16+35*five)+' '+(49-21*five)+' '+xx+' '+yy;
   stroke(arm,ink,18);stroke(arm,'#df914d',12);stroke(arm,'#f9b36b',4);

   // Une fois lâchée la tige poursuit sa trajectoire indépendamment de la main.
   if(t<release)sprig(xx,yy,.53,.26-.25*pass);
   save(xx,yy,.66-five*.87-.2*tap-.32*back*(1-five));
   draw('M-10 5Q-16 -3 -12 -8Q-9 -10 -7 -5L-7 -14Q-5 -19 -2 -16L0 -14Q7 -18 8 -11Q15 7 3 10H-6Z',gradient(-8,8,2,-13,'#c48136','#ffdc7f',white),2.5);
   stroke('M-2 -15L-1 -8M4 -13L5 -8M-8 -6Q-3 -7 -3 -2','#b96c2d',1.4);
   draw('M-11 7H6V14H-12Z',jade(-9,8),2);end();end()
  }
  burst(0,-56,hit,3.08,yellow);
  for(let i of [-2,0,2]){
   const sway=ring(1.38+.05*i,12,4)+ring(1.83-.05*i,12,4);
   sprig(i*15,43,.43+.085*smooth(1.37,1.69)+.08*smooth(1.8,2.2)+.055*sway,.23*i+.04*sin(t*2+i)+.1*sway);
  }
  for(const d of [1,-1]){
   const release=d>0?1.04:1.47,p=ramp(release,release+.33);
   if(t<release)continue;
   const shock=ring(release+.33,15,6);
   sprig(-d*(9+6*p),5+d*(3+1.6*sin(release*3.1))+38*p*p-6*p*(1-p)+6*shock,.53+.11*p,-d*(.01+.28*p+.15*shock));
  }

  draw('M-65 33 L-49 70 Q0 79 49 70 L65 33Z',jade(-58,61),3.4);
  draw('M-66 29 H66 L64 41 H-64Z','#34d79d',3);
  for(let i=-3;i<=3;i++)stroke('M'+(12*i)+' 49v14','#07433f',5);
  for(let i of [-1,1])bolt(55*i,35,3.8);
  stroke('M-59 32H59','#9effcf',1.9);
  save();c.globalAlpha*=smooth(1.95,2.53);sparkle(-48,37,11);sparkle(45,28,12,2);end()
 }
 if(id===16){
  stroke('M-67 -54H67',ink,10);stroke('M-67 -54H67','#d8843c',6);stroke('M-62 -56H62','#ffe794',2);
  for(let j=-1;j<2;j++){
   save(48*j,-53,PI+.096*sin(2.6*t+j*.73)+.35*ring(.61+.09*j,6+j*.4,1.48)-.22*ring(1.38+j*.11,5.9,1.1)+.14*ring(4.72+.1*j,5.4,1.04),j?.93:.74);
   sprig(0,-12,1.16,.045*sin(3*t+j),1);
   stroke('M-7 0 L7 -4 M-6 -4 L6 -8',ink,5);stroke('M-7 0 L7 -4 M-6 -4 L6 -8',yellow,3);
   draw('M-4 -1C-25 9 -20 -10 -4 -6C15 -11 18 5 -4 -1Z',null,2.4,'#eca932');bolt(-4,-3,3.2);end();
  }
  for(let j=0;j<13;j++){
   const k=(t*.33+j*.31)%1;
   save(51*sin(27*j)+9*sin(6*k+j),-12+78*k*k,k*4,.51);
   c.globalAlpha*=sin(k*PI);
   draw('M-2 2Q-8 -11 4 -11Q8 -3 -2 2Z',j%2?white:yellow,1.4);end()
  }
  // Même repère pour les deux ampoules avant et après le retournement.
  const flip=smooth(.41,1.19),z=ramp(1.25,5.71),pour=smooth(1.16,1.44)*(1-smooth(5.62,5.87));
  const land=ring(1.36,19,6),lift=bump(.29,1.53);
  save(-7*sin(tau*flip),34-23*lift+3*land,PI*(flip-1)-.2*bump(.05,.5)+.185*ring(1.19,15,4.7),.94);
  for(let d of [-1,1]){
   save(28*d,0);
   draw('M-4 -41H4V40H-4Z',brass(-4,4),2);
   for(let j of [-1,1]){
    save(0,j*26);draw('M-6 -4H6V4H-6Z',jade(-6,6),2);end()
   }end()
   save(0,40*d);draw('M-32 -5 Q-39 1 -32 7H32 Q39 1 32 -5Z',brass(-32,32),3.5);
   stroke('M-24 0H24','#ffffd7cc',2.2);bolt(-29,0,3);bolt(29,0,3);end()
  }
  save();
  const glass=draw('M-23 -34 H23 Q26 -16 4 0 Q26 19 23 34 H-23 Q-26 19 -4 0 Q-26 -19 -23 -34Z',gradient(-25,0,25,0,'#30889b','#a6f1dc','#59c4c0','#1b7686'),3);
  c.clip(glass);
  const level=(1-z)*(1+.63*z),a=-32*level,b=34-29*z;
  const sand=gradient(-20,0,20,0,'#ca5115','#ffce46','#ff9419','#d95018');
  let top='M-26 '+a+'q26 '+(7*pour*(1-z)+9*sin(flip*PI))+' 52 0V0H-26Z',bottom='M-26 '+b+' Q0 '+(b-10*pour*(1-z))+' 26 '+b+' V41H-26Z';
  draw(top,sand,.9,'#ffec82');draw(bottom,sand,.9,'#ffe284');
  for(let j=0;j<39;j++){
   const x=22*sin(j*27), y=29*(.5+.5*cos(j*71));
   if(j%2?z<1:z>0)dot(x,j%2?a+y*level:b+y*z,.85,j%3?'#fff39c':'#d36220');
  }
  save();c.globalAlpha*=pour;stroke('M0 -1V'+(b-5*pour*(1-z)),yellow,1.7);
  for(let j=0;j<12;j++){
   const k=(t*2.2+j/12)%1;
   dot(1.4*sin(j+9*t),k*(b-5*pour*(1-z)),1.2,white);
   dot(k*(j%2?6:-6),b-5*pour*(1-z)-4*sin(k*PI),.9,white);
  }end();
  stroke('M-18 -29 Q-17 -18 -11 -14 M-12 14 L-17 24','#fffdec',3.2);end();
  sweep(glass,0,0,22,44);end();sparkle(25,4,10,2)
 }
 if(id===14){
  const u=smooth(.53,1.58),v=smooth(2.17,2.45),read=smooth(1.78,2.22);
  const needle=-1.87-.17*bump(.19,.62)+3.19*u+.55*ring(1.58,15,5)-.99*read-.45*ring(2.22,15,5)
    -.69*bump(3.43,4.73)+.18*ring(4.73,12,4)+.24*bump(5.4,6.51);
  const swing=.127*ring(.46,6,1.35)-.092*ring(1.61,6.5,1.28)+.055*ring(3.59,6,1.07)+.018*sin(t*3);

  for(let j=-4;j<=4;j++){
   let k=(.38*t+.31*(j+5))%1,y=-81+139*k*k,x=18*j+3*sin(6*k+1.6*j);
   save(x,y,.06*sin(t*3),.81-.13*k,.67+.33*k);
   // Les gouttes apparaissent à la lisière du cadran et fondent en bas de leur course.
   c.globalAlpha*=min(1,sin(k*PI)*3,max(0,(86-Math.hypot(x,y))*.1));
   draw('M0 -14Q20 9 0 11Q-19 9 0 -14Z',gradient(-3,-8,2,11,'#cbf3fa','#44cee5','#1376ba'),2.4);
   dot(-3,1,2.5,'#fcfff8');stroke('M0 8Q5 7 6 3','#94edff',1.8);end()
  }
  save(0,-70,swing,1.09);c.translate(0,72);
  dot(0,-72,14,null,6,ink);dot(0,-72,14,null,3,yellow);
  draw('M-8 -57V-66H8V-57Z',brass(-8,8),2.5);
  gauge(0,0,1,needle,true);
  save(0,-30,0,1+.28*ring(2.45,16,6));
  c.globalAlpha*=v;
  halo(0,0,22,'#cdff36',.65);
  draw('M-6 -1L-2 4L6 -6',null,3.7,'#004833');
  draw('M-6 -1L-2 4L6 -6',null,1.9,'#eaff93');end();
  sparkle(-46,-32,10,2);end()
 }
 if(id===42){
  // Intégrale de chaque accélération, aussi pour le déplacement de l’air.
  const wind=(a,b)=>{let p=ramp(a,b);return (b-a)*p**3*(1-.5*p)+max(0,t-b)};
  const power=smooth(.33,1.63)-.38*smooth(3.22,3.87)+.38*smooth(4.26,4.99);
  const spin=wind(.33,1.63)-.38*wind(3.22,3.87)+.38*wind(4.26,4.99);

  for(let d of [-1,1]){
   const pipe='M'+(d*39)+' 20 v-40 q0 -15 '+(-d*19)+' -15H0';
   stroke(pipe,ink,19);stroke(pipe,'#16988b',13);stroke(pipe,'#72dec5',3);
  }
  save(0,-34+.39*power*sin(19*t),-.046*ring(.4,14,4)+.035*ring(1.64,14,4));
  dot(0,0,52,jade(-54,53),3.7);dot(0,0,45,'#0e333f',2.8);
  for(let i=0;i<8;i++)bolt(48*cos(i*PI/4),48*sin(i*PI/4),3.1);
  // Démarrage progressif du rotor puis régime stable.
  const angle=.29*t-.13*bump(.05,.42)+8.16*spin;
  save(0,0,angle);
  for(let j=0;j<5;j++){
   save(0,0,tau*j/5);draw('M-6 1 Q-29 -31 -7 -41 Q7 -44 8 -34 Q8 -15 5 0Z',steel(-22,12),2.1);
   draw('M-2 -3Q-23 -35 -3 -40Q-11 -30 -2 -3Z','#fcffdfa1',0);
   stroke('M-5 -39Q5 -40 5 -32',yellow,2.2);end()
  }end();
  for(let i of [25,38])dot(0,0,i,null,1.8,'#10323b99');
  for(let i=0;i<4;i++){save(0,0,(i+.5)*PI/2);stroke('M0 -11V-45','#16343d',2.4);end()}
  dot(0,0,11,'#eb9e1d',3);bolt(0,0,6);end();
  for(let j of [-1,1]){
   const lock=1.86+.25*j;
   const response=smooth(.82+.21*j,lock)+.33*ring(lock,13,4)-.21*bump(3.44+.11*j,4.9+.11*j);
   save(j*43,33);gauge(0,0,.62,.17+1.46*j*(1-response)+.082*sin(7*t+2*j),false);end();
   for(let n=0;n<2;n++){
    let p=(t*.2+.87*spin+.5*n+.15*j)%1;
    save(j*(24+34*p),-16+4*sin(5*t+j)+10*p,.19*j,j,1);
    c.globalAlpha*=sin(p*PI)*(.11+.89*power);
    gust(0,0,.46+.28*p);end();
   }
  }
  save(0,78);
  draw('M-17 -8H17Q28 0 17 8H-17Q-28 0 -17 -8Z',jade(-23,23),2.6);
  for(let j=-1;j<=1;j++){
   save(12*j,0);let q=smooth(2.07+j*.36,2.27+j*.36);
   dot(0,0,4.7,yellow,1.95);
   save();c.globalAlpha*=q;dot(0,0,4,'#9df942');halo(0,0,11,'#b4ff51',.63+.32*sin(5*t-j));end();
   dot(-1,-1.7,1.55,white);end()
  }end()
 }
 if(id===40){
  const alarm=smooth(.16,.54),pull=smooth(.82,1.36),shake=ring(1.36,23,5.8);
  const relief=smooth(2.63,3.23),sweepAngle=t*7.7-3.98*(max(0,t-2.63)-.3*relief);
  const flash=.5+.5*cos(sweepAngle);
  save(2+2.7*shake,-2+2*shake,.064*shake-.022*bump(.56,1.07));
  draw('M-43 -34Q-55 -34 -55 -21V61Q-55 71 -43 71H41Q53 71 53 59V-21 Q53 -34 41 -34Z','#052832',4);
  draw('M-43 -38Q-55 -38 -55 -26V55Q-55 65 -43 65H41Q53 65 53 53V-26 Q53 -38 41 -38Z',jade(-53,54),4);
  stroke('M-51 -12V-27Q-51 -34 -43 -34H36','#8af1c6',1.8);
  for(let n=0;n<6;n++){
   save(-42,2+n*6);
   stroke('M-6 2H5','#47ce99',3);stroke('M-6 0H5',ink,3);end()
  }
  for(let n=0;n<4;n++){
   save(41,36-n*12);
   let level=smooth(1.39+n*.33,1.64+n*.33);
   dot(0,0,5,'#282638',2);
   save();c.globalAlpha*=level;halo(0,0,12,'#a1ed3e',.6);dot(0,0,4,'#a3ff6a');dot(-1,-1,1.6,white);end();end()
  }
  for(let x of [-43,41])for(let y of [-26,53])bolt(x,y,4.8);
  save(2,-45);
  save();c.globalAlpha*=alarm*(1-.63*relief);
  halo(0,-13,36,'#ffb942',.35+.53*flash);
  for(let j=-2;j<=2;j++){
   save(0,-7,j*.71);
   stroke('M0 -26v-'+(4+5*flash),yellow,3.7);end()
  }end()
  let cap=draw('M-23 2Q-22 -32 0 -32Q23 -32 23 2Z',gradient(0,-29,0,0,'#ff681f','#aa1612'),3.1);
  save();c.clip(cap);c.globalAlpha*=alarm;
  dot(0,-6,26,gradient(0,-24,0,-1,'#ff5a14','#ffc435'));
  save();c.globalAlpha*=relief;dot(0,-6,26,gradient(0,-28,0,4,'#008763','#8ada5f'));end()
  save(15*sin(sweepAngle),-9,.14*cos(sweepAngle));
  halo(0,0,18,'#fffada',.9);
  draw('M-6 8V-10Q0 -13 6 -10V8Z',gradient(-6,0,6,0,'#ffcd42','#ffffe6','#ffcd42'),1.5,'#be4d1f');end();end();
  sweep(cap,0,-14,23,45);
  stroke('M-15 -13Q-13 -21 -7 -22',white,4);draw('M-27 4V-3H27V4Z',brass(-27,27),3);end();
  draw('M-29 -24H29V49H-29Z','#ce341d',3.2);
  draw('M-17 -14H17V39H-17Z','#7e2819',2.4);
  for(let n=-2;n<=2;n++){
   save(0,12*n+12);
   stroke('M-15 0H-9 M9 0H15','#ed852c',2);end()
  }
  draw('M-17 57L-11 51H-4L-10 57ZM-3 57L3 51H10L4 57ZM11 57L17 51H24L18 57Z',yellow,1.1);
  save(0,10,-.91-.23*bump(.29,.93)+2.03*pull+.29*shake-.14*bump(1.68,2.14)+.053*ring(2.14,17,5));
  stroke('M-4 0 L-4 -57','#39132380',20);

  draw('M-10 0L-7 -61H7L10 0Z',gradient(-9,0,9,0,'#b22323','#ff9e38','#f13c1d'),3);
  for(let n=0;n<3;n++)stroke('M-6 '+(-22-4*n)+'h12','#76232b',1.5);
  const knob=dot(0,-62,19,gradient(0,-80,0,-45,'#ffad38','#f02c1d','#9f271b'),3.5);
  sweep(knob,0,-62,22,25);
  stroke('M-12 -67Q-9 -74 -3 -75',white,4);end();
  dot(0,10,15,'#ed5a21',3.4);bolt(0,10,7);
  save();c.globalAlpha*=relief;sparkle(49,-4,10);sparkle(-33,34,8,2);end();
  end()
 }
 end()
}

function eau(c,id,t){
 const {PI,sin,cos,min,max}=Math,ink='#102529',ivory='#fff4bc',rim='#ffd55d';
 const sat=v=>min(1,max(0,v)),mix=(a,b,u)=>a+(b-a)*u;
 const ease=v=>(v=sat(v),v*v*(3-2*v)),p=(a,b)=>ease((t-a)/(b-a));
 const rnd=i=>{const z=sin(i*23.417+1.23)*7629.383;return z-Math.floor(z)};
 const at=(x=0,y=0,a=0,w=1,h=w)=>{c.save();c.translate(x,y);c.rotate(a);c.scale(w,h)},back=()=>c.restore();
 const linear=(x,y,X,Y,...colors)=>{let g=c.createLinearGradient(x,y,X,Y);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g};
 const teal=(a,b)=>linear(a,-5,b,8,'#0e5554','#19c5ab','#078e83','#075158');
 const orange=(a,b)=>linear(a,0,b,0,'#a24e27','#ef9342','#ffc266','#dd7130','#a34a24');
 const metal=(a,b)=>linear(a,0,b,0,'#55727a','#fff2c9','#adbec1','#536775');
 const gold=()=>linear(-14,-22,13,28,'#fff8a8','#ffc243','#e57721');
 function path(v,f,z=2.8,k=ink){
  let s=typeof v==='string'?new Path2D(v):v;
  if(f){c.fillStyle=f;c.fill(s)}
  if(z){c.strokeStyle=k;c.lineWidth=z;c.stroke(s)}return s
 }
 const stroke=(d,col=ink,w=1.8)=>path(d,null,w,col);
 const oval=(x,y,w,h,f,z=0,k,r=0)=>{let a=new Path2D();a.ellipse(x,y,w,h,r,0,PI*2);return path(a,f,z,k)};
 const box=(x,y,w,h,r,f,z=2.8,k)=>{let a=new Path2D();a.roundRect(x,y,w,h,r);return path(a,f,z,k)};
 const shine=(x,y,r,s=1)=>{if(s<.01)return;at(x,y,.23,r*s);path('M0 -1.3 Q.07 -.1 .85 0 Q.07 .12 0 1.3 Q-.08 .11 -.85 0 Q-.08 -.1 0 -1.3',ivory,0);back()};
 function glow(x,y,r,col='#ffd448a2'){
  let a=c.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,col);a.addColorStop(1,'#ffb13700');
  c.fillStyle=a;c.fillRect(x-r,y-r,2*r,2*r)
 }
 // Le liseré des perles reprend le ciel, le point de lumière reste décentré.
 function bead(x,y,r){
  if(r<.06)return;
  oval(x+.28*r,y+.45*r,r*1.1,r*.82,'#11273968');
  oval(x,y,r,r*.93,linear(x-r,y-r,x+r,y+r,'#fcfff2','#72fff3','#028abf','#76ebfb'),.48,ink);
  oval(x-r*.35,y-r*.38,.35*r,.23*r,'#fff',0,ink,-.52)
 }
 function rivet(x,y,r=2.2){
  oval(x,y+.9,r,r,ink,.6);oval(x,y,r,r,metal(x-r,x+r),.8);
  stroke('M'+(x-r*.55)+' '+(y+r*.4)+'l'+r+' '+(-r*.8),ink,.65)
 }
 function wake(x,y,rx,ry,z,tone='#8ffdf5'){
  if(z<=0||z>=1)return;
  at(x,y);c.globalAlpha*=sin(z*PI)**1.35;
  oval(0,0,rx*z,ry*z,null,1.9-z,tone);back()
 }
 function mote(x,y,w,h,amount,n=12){
  for(let i=0;i<n;i++){
   let u=(rnd(i)+t*(.22+.1*rnd(i+5)))%1;
   let X=x+w*(rnd(i-3)-.5)+5*sin(t*2.7+i),Y=y-h*u;
   let a=sin(u*PI)*amount;
   if(a<.03)continue;
   glow(X,Y,7*a,'#ffd53d81');oval(X,Y,1.6*a,1.6*a,i%2?ivory:rim)
  }
 }
 function ladybug(x,y,a,s){
  if(s<.01)return;
  at(x,y,a,s);
  oval(1,2,7,3,'#062d3866');
  for(let j=-1;j<2;j++)stroke('M'+(j*3)+' 0l'+(1.8*sin(walk*2.7+j))+' 3',ink,1.1);
  oval(5,-1,3.8,3.7,ink);oval(6,-2,1.4,1.6,'#fff');
  oval(0,-2,6,5,linear(-3,-8,3,3,'#ffb06a','#fa3a25','#912429'),1.2);
  for(let j=-1;j<2;j++)oval(j*3,-1-3*(j===0),1.25,1.3,ink);
  oval(-2.8,-5,1.6,.7,ivory);back()
 }
 function drop(x,y,r,rot=0){
  if(r<.1)return;at(x,y,rot,r/10);
  path('M0 -16 C-3 -10 -10 -4 -10 3 A10 10 0 0 0 10 3 Q11 -2 0 -16Z',linear(-8,-9,11,7,'#cffff0','#55edff','#1688d9'),1.8);
  stroke('M-2 -7 Q-8 1 -5 5','#fffce7',2.2);oval(3,8,2,1.3,'#a8feff');back()
 }
 function leaf(x,y,ang,w,col=false){
  if(w<.03)return;at(x,y,ang,w);
  path('M0 0 Q-10 -25 -4 -38 L-3 -32 L0 -53 L4 -30 L6 -36 Q13 -16 0 0Z',col?'#69b443':'#19a761');
  path('M0 -2 L0 -44 Q-4 -31 -3 -20 L-5 -26 Q-8 -15 0 -2',col?'#d7f859':'#98eb77',0);
  stroke('M0 -2 L0 -32 M0 -14 L4 -21 M0 -20 L-3 -26','#255833',1.45);back()
 }
 function soil(x,y,w,h){
  c.save();let s=oval(x,y,w,h,linear(x,y-h,x,y+h,'#381e23','#8b492a','#512b22'),2.3);c.clip(s);
  for(let i=0;i<30;i++)oval(x-w+2*w*rnd(i),y-h+2*h*rnd(i+49),1+3*rnd(i+4),1.6,i%2?'#371e18':'#b77133');
  c.restore()
 }
 function pot(x,y,f){
  at(x,y,0,f);
  path('M-32 1 L-26 37 Q-3 49 26 37 L32 1Z',orange(-31,32),3.3);
  path('M-29 10 L28 9 L28 19 Q7 24 -29 17Z','#80351476',0);
  box(-36,-6,72,18,5,orange(-35,35),3);
  stroke('M-23 16 L-21 32 M-31 0 L-29 7',rim,3);
  stroke('M-25 34Q0 42 23 34 M-30 7 Q0 11 30 7','#873d28',1.2);
  for(let j=-3;j<=3;j++)oval(6*j,35-.1*j*j,1.1,1.1,'#ffcf6a');
  at(0,25,.07,.87);path('M0 8Q-12 1 -11 -7Q0 -7 0 8 M0 8Q12 1 11 -7Q0 -7 0 8',gold(),1.4,'#89401f');
  stroke('M-6 -3L0 6L6 -3','#a6532d',1.2);back();
  soil(0,-3,31,6);back()
 }
 if(id!==5)return;
 c.save();c.lineJoin=c.lineCap='round';const boundary=new Path2D();boundary.arc(0,0,100,0,PI*2);c.clip(boundary);
 // Recul du poignet, bascule sous le poids, retenue puis retour du bec.
 const step=(s,a,b)=>ease((s-a)/(b-a));
 function can(s){
  const k=(a,b)=>step(s,a,b), prep=k(.05,.4), lean=k(.4,1.19),
   sweep=k(1.38,2.77), pull=k(2.94,3.8), brake=k(3.8,4.23), rest=k(4.78,6.32);
  const a=.12-.145*prep+.813*lean-.097*k(1.19,1.61)+.068*sweep-.741*pull+.113*brake-.025*rest;
  const x=-27-3*prep+6*k(.32,1.14)-4*sweep+1*pull-2*rest;
  const y=-32+4*prep-4.5*k(.32,.85)+4*k(.85,1.34)-1.4*sweep-10*k(2.98,3.65)+1.9*k(3.65,4.23)-.4*rest;
  return {x,y,a};
 }
 function hole(s,i){
  const {x,y,a}=can(s);
  return [x+65*cos(a)+33*sin(a)+5*i*cos(a+.68),y+65*sin(a)-33*cos(a)+5*i*sin(a+.68)];
 }
 const release=4.68, hit=5.20, age=t-hit;
 const swing=(lag,f,d)=>{let r=max(0,age-lag);return sin(f*r)*Math.exp(-d*r)};
 const walk=14*p(3.37,4.73)+13*p(5.62,6.38);
 const growth=.21*p(1.63,2.59)+.79*p(2.95,4.13);
 const wet=p(1.53,1.82)*.36+.64*p(1.89,3.38);
 glow(30,18,55,'#8ff5d635');
 oval(25,77,32,8,'#071e2699');pot(28,47,.74);
 oval(35-7*wet,44,20*wet+.02,3*wet+.02,'#1c2a2eb0');
 // Chaque petit jet part d'un trou réel. Le point d'arrivée commande l'onde et les éclats.
 for(let i=0;i<22;i++){
  const launch=1+i*.096+.016*sin(3*i),travel=.53-.065*sin(PI*i/21)+.014*sin(i*2);
  const q=(t-launch)/travel, landing=launch+travel;
  if(q<0||t>landing+.36)continue;
  const [x,y]=hole(launch,2-i%3),end= i===0 ? 35 : 16+28*rnd(i+5), h=44+.8*sin(i);
  const r=i===0?4.3:2.45+1.55*rnd(i+7);
  if(q<1){
   const H=h-y-r*1.35,dx=end-x;
   const X=x+dx*q+12*q*(1-q),Y=y+H*q*(.21+.79*q);
   const a=-Math.atan2(dx+12-24*q,H*(.21+1.58*q));
   at(X,Y,a,1-.10*q,.85+.3*q);drop(0,0,r*ease(q*7));back();
   bead(X+4+3*q,Y-6,1.4*sin(q*PI));
  } else {
   const k=(t-landing)/.35;
   if(k>=1)continue;
   oval(end,h-.9,1.6*r*(1-k)**2,r*.46*(1-k)**3,'#70ecfa');
   if(i%2===0)wake(end,h,12,2.8,k);
   for(let j of [-1,1])bead(end+j*k*(8+9*rnd(i+j)),h-k*(1-k)*(7+9*r+6*j),.49*r*sin(k*PI)**.56);
  }
 }
 mote(28,45,73,65,.75*(p(2.96,3.91)-p(4.07,4.85)),8);
 // Les feuilles s'ouvrent après la poussée de la tige. La feuille touchée entraîne l'autre.
 const w=.265+.855*growth+.067*(p(3.74,4.13)-p(4.13,4.51));
 const lean=-.075*(p(1.65,2.1)-p(2.1,2.58))+.09*(p(3,3.88)-p(3.88,4.53))+.093*swing(.045,12,5);
 at(28,44,lean,w);
  stroke('M0 1 Q2 -19 -3 -30',ink,6);stroke('M0 0 Q2 -19 -3 -30','#95d740',3);
  for(let n of [-1,1]){
   const lag=n===1?.095:0;
   const q=.25*step(t-lag,1.75,2.73)+.75*step(t-lag,3.18,4.22);
   const open=step(t-lag,3.35,4.23)-step(t-lag,4.23,4.7);
   const ang=n*(-.35*(1-q)+.155*open)+(n===1?.56*swing(0,16,5.3):.18*swing(.09,13,5));
   at(-2,-24,ang,n*(.61+.39*q),.79+.21*q);
   path('M-1 0 Q3 -25 36 -20 Q29 3 -1 0Z',linear(8,-21,25,-5,'#ebfd50','#8fe63b','#319646'),2.6);
   stroke('M1 -2 Q13 -11 24 -14 M11 -8 L14 -14 M16 -11 L22 -9 M20 -13L21 -17 M8 -6L13 -4','#266137',1.35);
   stroke('M8 -14 Q14 -20 26 -19','#ffffa9',1.1);
   bead(29,-17,1.35*q);
   if(n<0)bead(17,-12,2.4*q);
   if(n>0&&age>=0){
    // Transfert du volume sur le limbe, puis glissement vers la nervure.
    const roll=p(hit+.09,hit+.62),flatten=p(hit,hit+.058)-p(hit+.058,hit+.18);
    at(23-8*roll,-24+14*roll+3*p(hit,hit+.09)+2.1*flatten,0,1+.54*flatten,1-.54*flatten);
    bead(0,0,4.1-.48*roll);shine(-2,-3,6,p(5.58,5.83)-p(5.83,6.25));back()
   }
   back()
  }
  leaf(-2,-25,-.08*(p(3.8,4.23)-p(4.23,4.63))+.16*swing(.075,15,5.4),.48*growth,true);back();
  ladybug(10+walk,50+.36*sin(walk*2.7),-.07-.24*(p(4.6,4.93)-p(5.29,5.68)),.75*p(3.26,3.61));
  const vessel=can(t);
  at(vessel.x,vessel.y,vessel.a);
  stroke('M-22 -15 C-58 -20 -55 18 -26 16',ink,10);
  stroke('M-22 -15 C-58 -20 -55 18 -26 16','#22a795',5);
  path('M15 5 Q42 -1 53 -28 L62 -21 Q56 6 14 26Z',teal(23,54));
  stroke('M27 5 Q42 1 54 -19','#9dffe2',2);
  path('M50 -25 L53 -42 L76 -23 L60 -19Z',gold());
  at(65,-33,.68);oval(0,0,16,5.5,'#ffc752',2.2);
  for(let i=-2;i<3;i++)oval(i*5,0,1.7,1.7,ink);back();
  box(-28,-20,54,49,10,teal(-31,26),3.3);
  oval(-1,-18,27,7,'#27c3a5',2.6);oval(-1,-18,20,4,'#0c504d');
  stroke('M-19 -5 L-19 18 M-11 23 L7 23','#77e8c2',2.4);
  stroke('M-22 19Q-20 26 19 23 M-23 -9Q0 -2 23 -10','#075055',1.45);
  rivet(-24,2);rivet(21,3);rivet(21,15);
  oval(2,8,13,13,'#0e4049');oval(2,7,12,12,gold(),1.8);drop(2,7,6);
  bead(13,17,2);bead(16,12,1.1);shine(-12,-19,5,.5+.44*sin(5*t));
  back();
  // La pointe de la perle reste accrochée au dernier trou jusqu'au détachement.
  if(t>3.44&&age<0){
   const [x,y]=hole(min(t,release),2),r=4.65*p(3.44,4.61);
   const q=sat((t-release)/(hit-release));
   const stretch=1+.22*(p(4.38,release)-p(release,4.89))+.12*q*q;
   const Y=y+1.54*r*1.22;
   const target=44+1.12*(-24-20.69)-1.3*r*1.12;
   at(mix(x,28+21*1.12,q*q),q===0?y+1.54*r*stretch:mix(Y,target,q*q),0,1/stretch,stretch);
   drop(0,0,r);back()
  }
  if(age>=0&&age<.39){
   const u=age/.39;
   for(let j of [-1,1])bead(51.52+j*u*(18+3*j),-6-u*(1-u)*(49+10*j)+11*u*u,2.1*sin(u*PI)**.55)
  }
 c.restore()
}

/* Brassage ajusté. Le souffle se propage de la grille à la jeune pousse. */
function vent(c,id,t){
  const {PI,sin,cos,min,max,sqrt}=Math,T=2*PI,D='#102529',W='#fff7cc',Y='#ffcf53',G='#70d23f',A='#19ddbc',M='#0e978b',R='#ff713b';
  function move(x=0,y=0,r=0,s=1,z=s){c.save();c.translate(x,y);c.rotate(r);c.scale(s,z)}
  function done(){c.restore()}
  function shade(x,y,X,Z,...cols){const v=c.createLinearGradient(x,y,X,Z);cols.forEach((v1,i)=>v.addColorStop(i/(cols.length-1),v1));return v}
  function draw(p,f,l=2.8,k=D){if(typeof p==='string')p=new Path2D(p);if(f){c.fillStyle=f;c.fill(p)}if(l){c.lineWidth=l;c.strokeStyle=k;c.stroke(p)}return p}
  const ink=(p,f=D,l=2)=>draw(p,0,l,f);
  function oval(x,y,r,z,f,l=0,k){let p=new Path2D();p.ellipse(x,y,r,z,0,0,T);draw(p,f,l,k)}
  function disk(x,y,r,f,l=0,k){oval(x,y,r,r,f,l,k)}
  function box(x,y,w,h,r,f,l=2.5,k){const p=new Path2D();p.moveTo(x+r,y);p.arcTo(x+w,y,x+w,y+h,r);p.arcTo(x+w,y+h,x,y+h,r);p.arcTo(x,y+h,x,y,r);p.arcTo(x,y,x+w,y,r);p.closePath();draw(p,f,l,k)}
  function alpha(v){c.globalAlpha*=max(0,min(1,v))}
  function star(x,y,r,f=W){if(r<.01)return;move(x,y,0,r);draw('M0 -1.3Q.1 -.13 .93 0 Q.1 .1 0 1.3 Q-.1 .1 -.93 0 Q-.1 -.13 0 -1.3',f,0);done()}
  const S=v=>{v=max(0,min(1,v));return v*v*(3-2*v)};
  function halo(x,y,r,col,p=1){
    if(p<.001)return;
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');
    move();alpha(p);disk(x,y,r,g);done()
  }
  function arc(x,y,r,a,b,f,l){const p=new Path2D();p.arc(x,y,r,a,b);ink(p,f,l)}
  function screw(x,y,a,r=4){
    move(x,y,a,r/4);disk(0,1.3,4,D);disk(0,0,4,shade(-3,-3,2,4,W,'#bc813a'),1.2);
    ink('M-2.5 0H2.5',D,1.4);ink('M-2 -2H0',W,.8);done()
  }
  function pollen(x,y,q,d,col){
    move(x,y);alpha(sin(PI*q));disk(0,0,d*.95,col,1,D);disk(-d*.26,-d*.32,d*.34,W);done()
  }
  // Foliole vue de profil. La nervure suit l'orientation de chaque branche.
  function leaf(x,y,a,s=1,b=1,color=0){
    move(x,y,a,s,s*b);
    let dark=['#288a38','#0b9a67','#b57409','#9853a9'][color],bright=['#bce140','#81db4b','#ffcf3d','#ea8be4'][color];
    draw('M0 0Q-11 -7 -12 -18L-8 -16L-10 -25L-6 -23L-6 -32L-4 -29L0 -47 L6 -29L4 -31L7 -22L11 -25L9 -16L13 -19Q13 -6 0 0Z',shade(-10,-19,8,-24,bright,dark),2.3);
    draw('M0 -44L1 -3Q9 -9 10 -15L6 -12L7 -20L4 -17Z',dark,0);
    ink('M-10 -14Q-9 -8 -4 -6M-7 -22L-5 -19M-3 -30L0 -42','#ffffb1ab',1.45);
    ink('M1 -9L8 -14M1 -24L5 -28M-1 -16L-6 -20','#29452985',1);
    disk(-3,-12,1.25,'#f8ffbd96');disk(-4,-15,.65,W);
    ink('M0 -2L0 -35 M-1 -11L-6 -16M1 -16L7 -22M-1 -21L-5 -26','#f5e369',1.45);
    done()
  }
  function wheel(angle,r,color,light,n=5){
    move(0,0,angle,r/50);
    for(let i=0;i<n;i++){
      move(0,0,T*i/n,1,1);
      draw('M-3 -5C-3 -25 3 -48 25 -40 Q36 -34 39 -23 Q41 -16 28 -19 Q13 -19 5 -4Z',shade(0,-39,8,-9,light,color),2.5);
      draw('M4 -7Q13 -21 29 -21 Q35 -20 37 -23 Q33 -29 23 -27 Q8 -25 4 -7','#042c3d6c',0);
      ink('M6 -26Q15 -41 26 -36 M9 -26Q16 -34 22 -33',W,1.6);done()
    }
    done()
  }
  if(id!==3)return;
  const bronze=shade(0,-38,0,55,'#fff192','#ed9733','#9d4e21'),ice=shade(0,-45,0,45,'#a4fff2','#12a99b','#09546a');
  const step=(v,b,d)=>S((v-b)/d),rise=(b,d)=>step(t,b,d);
  // Intégrale d'une rampe de vitesse. L'angle reste continu à chaque changement de régime.
  function travel(v,start,d){
    const a=max(0,(v-start)/d);
    return d*(a>=1?a-.5:a*a*a*(1-.5*a))
  }
  const rotor=v=>11.8*travel(v,.45,.58)-4.5*travel(v,1.43,.68)+2.4*travel(v,2.77,.5)-2.3*travel(v,3.54,.8);
  const spin=rotor(t),power=(rotor(t+.002)-rotor(t-.002))/.0472;
  const tilt=v=>-.09-.075*step(v,.28,.2)+.37*step(v,.48,.42)-.39*step(v,1.52,.62)
      +.345*step(v,2.67,.59)-.278*step(v,3.62,.75)+.176*step(v,4.87,.69)-.068*step(v,5.64,.63);
  const pitch=tilt(t), face=.68-.25*pitch+.052*rise(.7,.57);
  const press=rise(.28,.155)-.81*rise(.46,.22),light=rise(.42,.075);
  move(0,0,0,.936);c.lineCap=c.lineJoin='round';
    oval(-36,64,37,8,'#061b22a6');
    // Socle émaillé, moteur et turbine inclinée.
    move(-42,2);
    draw('M-13 48Q-5 40 -10 -2L9 -2 Q3 36 13 48Z',ice);
    oval(0,50,29,11,M,3);oval(0,46,26,10,A,2);oval(-9,43,9,3,'#cef7d0');
    disk(11,45,5,'#bc4c26',1.6);
    move(11,41+3.3*press,0,1,.91-.22*press);
    disk(0,0,4.6,R,1);move();alpha(light);halo(0,0,14,Y,.5+.48*(1-power));disk(0,0,4.4,Y,1);done();
    oval(-1,-1.7,1.7,.85,W);done();
    star(-1,43,5*sin(PI*rise(.32,.33))**2);
    ink('M-22 49Q0 56 23 48','#fff9c9b8',1.3);ink('M-6 34L-6 27',W,1.6);
    move(1,-17,pitch);
    box(-48,-24,38,47,14,ice);
    for(let i=0;i<3;i++)ink('M'+(-42+i*5)+' -11v19',D,2);
    move(0,0,0,face,1);
    disk(0,0,52,'#077e7d',3);disk(0,0,47,'#143542',2);
    if(power>.01){move();alpha(.16*power);wheel(spin-.22*power,45,'#058176','#96fddc',4);done()}
    wheel(spin,45,'#058176','#96fddc',4);
    move();alpha(power);
    for(let i=0;i<4;i++){let a=spin+PI*i/2;arc(0,0,43,a-.89*power,a,'#e3fffea5',1.65);arc(0,0,37,a-.72*power,a,'#e3fffe85',1)}
    done();
    for(let i=0;i<8;i++){move(0,0,i*PI/8);ink('M-48 0H48','#f6d893b5',1.3);done()}
    for(let r of [29,41])disk(0,0,r,null,1.6,'#ffe9bca1');
    disk(0,0,50,null,4,Y);disk(0,0,14,bronze,2);disk(0,0,8,'#ffec9a',1.7);disk(-2,-3,3,W);screw(0,0,spin,4.2);
    arc(0,0,50,3.9,5.1,W,2.4);arc(0,0,50,1,2.1,'#a96118',2);
    done();done();done();
  // Chaque volute se déroule depuis la grille. Le bout s'enroule, puis la queue se détache.
  const gusts=[[.71,1],[1.56,.75],[2.65,.86],[3.57,.82],[4.56,.68],[5.41,.7],[6.26,.66]];
  for(const [j,[start,force]] of gusts.entries()){
    for(let row=0;row<3;row++){
      const delay=[.19,0,.085][row],a=(t-start-delay)*(.83+.17*force);
      if(a<=0||a>=1.12)continue;
      const h=[-25,-4,17][row],len=[63,78,59][row]-3*(j%2);
      const head=len*(1-(1-min(1,a/.83))**1.72),tail=len*S((a-.52)/.62);
      const angle=tilt(start+delay+.12+.26*a),curl=step(a,.38,.35)*(1-.24*step(a,.84,.25));
      const slope=angle+.045*(row-1), x=-41+sqrt(49*49-h*h)*(.72-.25*angle);
      const point=s=>[x+s,-15+h+(33+s)*slope+3.7*sin(s*.088-6*a+row*2)-2*sin(s*.045+row)];
      const p=new Path2D();p.moveTo(...point(tail));
      for(let i=1;i<=21;i++)p.lineTo(...point(tail+(head-tail)*i/21));
      const [X,y]=point(head),k=curl*(row===1?1:.87);
      p.bezierCurveTo(X+16*k,y-2*k,X+11*k,y-20*k,X+2*k,y-14*k);
      p.bezierCurveTo(X-2*k,y-11*k,X+1*k,y-7*k,X+4*k,y-8*k);
      const width=(row===1?5.3:4.4)*(.6+.4*force);
      move();alpha(force*step(a,0,.145)*(1-step(a,.68,.44))*(row===2?.8:1));
      ink(p,'#08dcbf44',width+3);ink(p,'#1ad9bf',width);ink(p,'#edfff1',width*.47);done();
    }
    for(let i=0;i<6;i++){
      const v=(t-start-.09*i)/(.74+.04*(i%3));
      if(v<=0||v>=1)continue;
      const h=([1,4,0,3,2,5][i]-2.5)*12;
      const y=-15+h+tilt(start+.1*i)*(35+77*v)+4*sin(8*v+i);
      pollen(-7+(90-.56*Math.abs(h))*v,y,v,(i%3===0?2.45:1.75)*force,i%2?Y:A)
    }
  }
  // Les feuilles libres montent dans le courant et se retournent sur leur nervure.
  for(const [s,d,y,roll,color] of [[.86,.99,-26,1,2],[1.55,1.16,-5,-1,1],[2.81,1.03,-30,-1,0],[3.63,1.21,-10,1,2],[4.95,1.36,-23,-1,1],[5.75,1.23,-4,1,2]]){
    const q=(t-s)/d;if(q<=0||q>=1)continue;
    const v=q+.35*q*(1-q),angle=tilt(s+.14);
    move(3+68*v,y+angle*(34+60*v)-17*sin(PI*v)+3.6*sin(T*v),1.7+roll*(3.74*v+.55*sin(6*v)),.49,.49);
    alpha(step(q,0,.2)*(1-step(q,.7,.3)));
    const fold=.49+.51*Math.abs(cos(6*v));move(0,19);leaf(0,0,0,fold,1/fold,color);done();done()
  }
  // Tige articulée à longueur fixe. La racine reste dans le pot et la cime suit le pli avec retard.
  const pulses=[[1.09,.92,.35,.37],[2.00,.20,.27,.25],[3.12,.73,.4,.45],[4.12,.23,.32,.28],[5.10,.47,.46,.39],[5.97,.30,.39,.45]];
  function bend(v){
    let b=.026*sin(3*v);
    for(const [start,f,r,h] of pulses){
      const a=v-start;
      if(a<=0)continue;
      b+=f*(S(a/r)-.24*S((a-r)/.21)-.93*S((a-r-h)/.46)+.17*S((a-r-h-.46)/.34))
    }
    return b
  }
  move(42,57);oval(0,11,26,4,'#001a2696');
  const stem=new Path2D(),nodes=[[0,-5]];
  let x=0,y=-5;stem.moveTo(x,y);
  for(let i=0;i<12;i++){
    const u=(i+.5)/12,theta=-.31+.64*u+(.34+1.03*u)*bend(t-.085*u);
    x+=3.12*sin(theta);y-=3.12*cos(theta);stem.lineTo(x,y);nodes.push([x,y])
  }
  ink(stem,D,6);ink(stem,G,3);
  for(let i=-2;i<=2;i++){
    const lag=.11+.026*(i+2),b=bend(t-lag),flutter=.094*b*sin(17*t-i*1.6);
    const a=.15+i*(.53-.10*b)+1.22*b+flutter;
    leaf(x,y,a,.64*(1-.16*Math.abs(i))*(1-.17*b),.91/(1-.17*b),1)
  }
  const left=bend(t-.075),right=bend(t-.14);
  leaf(...nodes[4],-1.11+1.02*left,.51,1);leaf(...nodes[5],1.27+.82*right,.53,1);
    draw('M-16 -7H16L11 10H-11Z',bronze,2);box(-18,-10,36,7,3,Y,2);ink('M-12 -7H-3',W,1.6);done();
  star(-62,-54,8.5*(sin(PI*rise(.58,.42))**2+.65*sin(PI*rise(2.84,.5))**2));
  done()
}

function coupe(c,id,t){
 if(id!==36)return;
 if(t===6.4)t=0;
 const {sin,cos,abs,min,max,PI,exp}=Math, tau=2*PI,ink='#102529',white='#fff7d1',yellow='#ffcf48';
 const smooth=(a,b)=>{let k=min(1,max(0,(t-a)/(b-a)));return k*k*(3-2*k)};
 const bump=(a,b)=>sin(PI*smooth(a,b));
 const save=(x=0,y=0,r=0,k=1,l=k)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(k,l)},end=()=>c.restore();
 function draw(path,f,width=3,s=ink){
  const p=typeof path==='string'?new Path2D(path):path;
  if(f){c.fillStyle=f;c.fill(p)} if(width){c.strokeStyle=s;c.lineWidth=width;c.stroke(p)}
  return p
 }
 const stroke=(path,f=ink,n=2)=>draw(path,null,n,f);
 function dot(x,y,r,f,n=0,k=ink,h=r){let p=new Path2D();p.ellipse(x,y,r,h,0,0,tau);return draw(p,f,n,k)}
 function gradient(x,y,x1,y1,...colors){let g=c.createLinearGradient(x,y,x1,y1);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
 const jade=(a,b)=>gradient(a,0,b,0,'#004d50','#17b999','#087774','#054a52');
 const brass=(a,b)=>gradient(a,0,b,0,'#bc5417','#ffd557','#fff5b4','#ffc843','#b84a15');
 const steel=(a,b)=>gradient(a,0,b,0,'#576369','#f8f6cd','#9bab96','#617077');
 function bolt(x,y,r=5){
  save(x,y,.23*sin(x+y),r/5);
  dot(0,1.3,5,'#722719',1.7);dot(0,0,5,brass(-4,5),1.2);
  stroke('M-3 2L3 -2',ink,1.55);stroke('M-3 -2L-1 -3.4',white,1.2);end()
 }
 function sparkle(x,y,r,phase=0){
  let p=.5+.5*sin(t*5+phase);save(x,y,t*.32+phase,r*(.27+.73*p));
  draw('M0 -1Q.08 -.08 .7 0 Q.08 .08 0 1 Q-.08 .08 -.7 0 Q-.08 -.08 0 -1',white,.085,'#ffc035');end()
 }
 function sprig(x,y,k,r,hue=0){
  save(x,y,r,k);
  let dark=hue?'#806310':'#126744', mid=hue?'#cea332':'#71b63c',tip=hue?'#ffd66c':'#d0ec57';
  stroke('M0 10V-60',ink,5);stroke('M0 10V-60','#91a245',2);
  for(let j=0;j<4;j++)for(let d of [-1,1]){
    save(0,-j*13,.068*d*sin(phase*2+j)+d*flutter(.017*j),d*(1-.15*j),1-.12*j);
    draw('M0 0 Q5 -21 27 -21 L22 -15 L25 -15 L20 -10 L22 -10 Q13 1 0 0Z',gradient(3,-1,22,-21,dark,mid,tip),2);
    stroke('M0 0 19 -15 M8 -6 L10 -12 M14 -11L20 -11',dark,1.2);
    stroke('M4 -7Q9 -16 21 -19',tip,1);end()
  }
  for(const [a,b,r] of [[0,-52,10],[-5,-42,10],[4,-34,11],[-4,-27,9],[3,-20,9],[0,-9,7]]){
   save(a,b,.055*sin(2*phase+b)+.16*flutter(-b*.001));
   dot(0,1,r+1,dark);dot(0,0,r,gradient(-5,-8,2,11,tip,mid,dark),1,dark);
   for(let j=0;j<5;j++){
    save(0,0,tau*j/5,.85);
    draw('M0 0Q-8 -3 -3 -11Q4 -9 0 0Z',j%2?mid:tip,1,dark);
    stroke('M0 -3Q1 -10 3 -8','#ff922b',1.48);
    dot(-3,-8,1.26,white);end()
   }dot(-1,-1,2.4,tip);dot(2,-3,1.1,white);end()
  }
  end()
 }

 // Le geste est calé sur la section de la tige, puis sur l'arrivée au panier.
 const cut=90/60, land=131/60, phase=t*tau/6.4;
 const q=max(0,t-cut), s=max(0,t-land), u=min(q/(land-cut),1);
 const ring=(x,w,k)=>sin(max(0,x)*w)*exp(-k*max(0,x));
 const flutter=lag=>.19*ring(q-lag,22,5)+.28*ring(s-lag,26,6)
    +.09*ring(t-5.73-lag,16,5)*(1-smooth(6,6.38));
 const drawBack=bump(.04,.79), reach=smooth(.41,1.15), lift=smooth(1.63,2.77);
 const release=smooth(4.25,6.4),hold=1-release;
 const brace=smooth(1.18,1.44),pressure=smooth(1.34,1.5);
 const swing=bump(2.56,4.52), kick=ring(q,21,6);
 const open=.194+.29*smooth(.25,1.13)-.038*drawBack
    -.355*smooth(1.17,1.385)-.196*smooth(1.409,1.535)
    +.027*smooth(1.54,1.64)+.331*smooth(1.79,2.31)
    +.054*ring(q-.81,17,5)-.092*swing-.097*release;
 const angle=.018+(.075*drawBack-.988*reach-.058*bump(.46,1.07)
    -.117*kick+.12*bump(1.57,2.28)+.71*lift+.23*swing-.075*bump(4.22,5.55))*hold;
 const px=23+(2*drawBack-17*reach-2.8*pressure+4.4*kick+7*bump(1.54,2.38)+26*lift-6*swing)*hold;
 const py=14+(4*drawBack-3*reach-4*bump(.36,1.06)-1.4*pressure
     -2.6*kick-12*lift-4*swing+4*bump(4.14,5.91))*hold;
 const bladeScale=.8,cutX=3.2+33*sin(-.97),cutY=9.6-33*cos(-.97);
 const tipX=cutX+(2.8*(1-pressure)+2.4*sin(phase*2)*(1-brace)
    -12*smooth(cut,1.91)+5.7*ring(q,16,4.9))*hold+2.8*release+2.4*sin(phase*2)*release;
 const tipY=cutY+1.4*(1-pressure*hold)-4*smooth(cut,1.92)*hold+1.25*ring(q,16,5);
 const tilt=.42+.048*sin(phase*2)*(1-brace*hold)-.085*brace*hold;
 const catchAngle=.063*ring(s,24,6.7), dy=2.8*ring(s,24,7);
 const bucket=()=>save(-45,46+dy,catchAngle,.8,.8*(1-dy/29));
 const bounce=7.6*max(0,1-((s-.095)/.095)**2)+1.55*max(0,1-((s-.24)/.05)**2);
 const grow=smooth(3.43,5.97),sink=smooth(4.4,5.66);
 // La base du bouquet est son point de coupe. Les feuilles suivent la chute.
 function bud(x,y,r,k,compression=0){
   if(k<=0)return;
   save(x,y,r,.819*k*(1+compression*.5),.819*k*(1-compression));
   sprig(0,-10,1,0);end()
 }
 save();c.lineCap=c.lineJoin='round';
 bucket();dot(0,-8,40,'#713e21',3,ink,11);end();
 // Les poignées entraînent les lames. Le ressort suit leur écartement.
 const tool=()=>save(px,py,angle,bladeScale);
 tool();
 const gap=13*cos(open)+32*sin(open),depth=32*cos(open)-13*sin(open);
 let spring=new Path2D();spring.moveTo(-gap,depth);
 for(let i=1;i<6;i++)spring.lineTo(gap*(i/3-1),depth+(i%2?-1:1)*(4-1.6*open));
 spring.lineTo(gap,depth);
 stroke(spring,ink,4.9);stroke(spring,'#cfb474',2.45);end();
 function jaw(d){
    tool();save(0,0,-open*d,d,1);
    let blade=draw('M-12 0 C-35 -22 -12 -61 0 -72 Q-8 -33 12 -8 L9 26 L-6 23Z',steel(-25,13),3.2);
    draw('M0 -72Q-8 -33 12 -8Q-15 -28 0 -72Z','#ffffea',.9);
    const shine=smooth(2.78,3.54);
    if(shine>0&&shine<1){
      save();c.clip(blade);c.translate(0,8-98*shine);c.rotate(-.27);
      c.fillStyle=gradient(0,-12,0,12,'#fffacd00','#fffff3e8','#fffacd00');c.fillRect(-42,-12,80,24);
      c.fillStyle=white;c.fillRect(-42,14,80,1.2);end()
    }
    stroke('M-16 -23Q-18 -38 -6 -56','#fff6bd',2.3);
    draw('M4 13 Q24 18 21 35 T30 70 Q23 82 12 77 Q4 49 4 38 L-10 23Z',jade(4,26),3.5);
    for(let n=0;n<6;n++){
     save(13+max(0,n-2)*1.8,36+6*n,-.28);
     stroke('M-6 2H6','#003343',2.3);stroke('M-5 3.2H6','#43bb95',.9);end()
    }
    bolt(11,26,3);
    stroke('M9 22 Q16 25 14 42 M16 52 L21 69','#74daa9',2);end()
    end()
 }
 jaw(-1);
 const stem=new Path2D();stem.moveTo(-51,45);stem.quadraticCurveTo(-43,21,tipX,tipY);
 stroke(stem,ink,7);stroke(stem,'#a3cc4b',3.3);
 if(t>=cut){
   if(t<4)dot(tipX,tipY,2.35*(1-smooth(3.43,4.0)),'#fff7b2',1,ink,1.65);
   bud(tipX,tipY,tilt+.14*ring(t-5.7,14,5)*(1-smooth(6,6.38)),grow);
   const roll=.335-.84*(u*u*(3-2*u))-.26*ring(s,16,5.1);
   const fallX=cutX-(cutX+40)*u-3.85*sin(PI*u)+1.9*ring(s,17,6);
   const fallY=cutY+(45-cutY)*u*u-9*u*(1-u)+dy-bounce;
   bud(fallX,fallY+18*sink,roll-.15*sink,1-sink,.17*bump(land,land+.115));
 }else bud(tipX,tipY,tilt,1);
 bucket();
  const tub=draw('M-39 -8 Q0 5 39 -8 L28 26 Q0 36 -28 26Z',brass(-39,39),3.7);
  save();c.clip(tub);
  for(let n=-4;n<=4;n++){
   save(9*n,0,.065*n);stroke('M0 0V39','#863318',1.8);
   stroke('M2 5V35','#ffe48a',1.4);bolt(5,16,2.2);end()
  }end();
  draw('M-41 -11 Q0 1 41 -11 L40 -2 Q0 10 -40 -2Z',jade(-37,37),2.6);
  stroke('M-31 21Q0 29 31 21',ink,4);stroke('M-31 21Q0 29 31 21','#178b74',2);end();

 jaw(1);
 tool();dot(0,0,13,brass(-11,11),3);bolt(0,0,7);end();
 // Trois accents brefs marquent la coupe. La réception soulève quelques grains.
 if(q>0&&q<.25)for(let i=0;i<3;i++){
   const k=q/.25,drift=12+19*(1-(1-k)**2);
   save(cutX,cutY,-1.7+.48*i);
   c.globalAlpha*=sin(PI*Math.sqrt(k));
   stroke('M0 '+(-drift)+'v-'+(10*(1-k)),i===1?white:yellow,2.6);end()
 }
 if(s>0&&s<.56)for(let n=0;n<6;n++){
   const k=min(1,s/(.36+.035*n)),d=n%2?1:-1;
   save(-45+d*(19+13*k),39-(13+n*2)*4*k*(1-k),k*4+n,1-k*.63);
   c.globalAlpha*=sin(PI*Math.sqrt(k));
   draw('M0 -3Q4 0 0 3Q-4 0 0 -3Z',n%3?yellow:white,.7,'#ad6320');end()
 }
 const flash=bump(3.16,3.7);
 if(flash>0){tool();c.rotate(-open);sparkle(0,-72,16*flash,3.3);end()}
 end()
}

function botteAnimee(c,id,s){
 const scene=({5:eau,3:vent,36:coupe})[id]||
 ([17,24,13,30,37,39,20].includes(id)?vignette1:
 [15,38,19,29,26,18,35].includes(id)?vignette2:vignette3);
 c.save();c.lineCap=c.lineJoin='round';
 scene(c,id,Math.min(6.399,Math.max(0,s)));c.restore();
}

/* Horloge décorative. Aucun accès au tirage, au stockage ou à la résolution de la partie. */
function jouerBotte11(c,w,h,t,data){
 const {entry:e,card,botteId,side}=data;
 const right=side===1,both=side==='both',move=right?e.b:e.a;
 const names=[data.player||'Joueur 1',data.rival||'Joueur 2'];
 const owner=both?names.join('  ·  '):names[+right];
 const {PI,sin,cos,min,max}=Math;
 const played=[move.id,move.extra].filter(Boolean);
 const ids=botteId?[botteId]:played;
 if(!ids.length)return;
 const wide=w>h*1.27, unit=min(w/(wide?686:372),h/(wide?323:560));
 const sat=n=>min(1,max(0,n)),enter=sat(t/310),pop=1-(1-enter)**3;
 const dark='#052927',paper='#fff6d8',gold='#ffd46b';
 const center=wide?153:186,cy=wide?164:246;
 const cap=wide?480:186,span=wide?351:345;
 const time=min(4.1,t*.00147);
 const accent=['#227764','#994824','#136080','#802244','#ba630f','#274789'][e.at];
 const heading=ids.map(id=>KQ.C[id][0]).join(' + ');
 const draw=(text,x,y,sz,width,fg=paper,font='Baloo')=>{
  c.font='800 '+sz+'px '+font+',system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
  c.lineWidth=4;c.strokeStyle='#052023';c.strokeText(text,x,y+1,width);
  c.fillStyle=fg;c.fillText(text,x,y,width)
 };
 const lines=(value,x,y,width,sz,fg)=>{
  c.font='700 '+sz+'px S,system-ui,sans-serif';const list=[];let s='';
  for(const word of value.split(' ')){const k=s?s+' '+word:word;if(s&&c.measureText(k).width>width-12){list.push(s);s=word}else s=k}
  if(s)list.push(s);
  for(let i=0;i<list.length;i++)draw(list[i],x,y+(i-(list.length-1)/2)*(sz+5),sz,width,fg,'S')
 };
 const circle=(r,color,stroke='',lw=1)=>{c.beginPath();c.arc(0,0,r,0,2*PI);
  if(color){c.fillStyle=color;c.fill()}if(stroke){c.lineWidth=lw;c.strokeStyle=stroke;c.stroke()}};
 c.save();
 const bg=c.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#032729d6');bg.addColorStop(.4,'#031d21a6');bg.addColorStop(1,'#021e23f7');
 c.fillStyle=bg;c.fillRect(0,0,w,h);
 c.translate((w-(wide?686:372)*unit)/2,(h-(wide?323:560)*unit)/2);c.scale(unit,unit);
 const sub=wide?65:20;
 const sign=both?gold:right?'#ffba85':'#72f3c9';
 const stage=KQ.stages[e.at][0].toUpperCase();
 draw(stage+'  ·  '+owner,cap,sub,15,span,sign,'S');
 draw(heading,cap,wide?103:61,ids.length>1?24:31,span);
 for(const [index,id] of ids.entries()){
   const rad=ids.length===2?(wide?77:89):(wide?139:154);
   const cx=center+(ids.length===2?(index?1:-1)*(rad-2):0);
   c.save();c.translate(cx,cy+(1-pop)*31+((ids.length===2&&wide)?(index?43:-43):0));
   c.scale(rad/109*(.84+.16*pop),rad/109*(.84+.16*pop));
   const border=c.createLinearGradient(-74,-80,70,89);['#ffe9a1','#c77934','#fff7a4','#db8a34','#ffde79'].forEach((col,i)=>border.addColorStop(i/4,col));
   circle(109,border,dark,2);circle(105,dark,'#ffe89a',.65);
   c.save();circle(101,accent,gold,1.3);c.clip();
   if(ids.length===1&&card?.naturalWidth){
     const side=Math.min(card.naturalWidth,card.naturalHeight);c.globalAlpha=.16;
     c.drawImage(card,(card.naturalWidth-side)/2,(card.naturalHeight-side)/2,side,side,-102,-102,204,204);c.globalAlpha=1;
   }
   const glow=c.createRadialGradient(0,-8,2,0,0,102);
   glow.addColorStop(0,'#ffec912d');glow.addColorStop(.77,'#062b3755');glow.addColorStop(1,'#00131dda');circle(102,glow);
   c.save();c.rotate(t*.000078);
   for(let q=0;q<22;q++){c.rotate(PI/11);c.beginPath();c.moveTo(0,0);c.lineTo(108,-6);c.lineTo(108,5);c.fillStyle='#ffefa00d';c.fill()}
   c.restore();c.restore();
   for(let q=0;q<24;q++){
    c.rotate(PI/12);c.beginPath();c.arc(0,105,q%6===5?3:1.04,0,PI*2);c.fillStyle=q%6===5?'#5effd9':gold;c.fill()
   }
   botteAnimee(c,id,Math.max(0,time-index*.09));
   c.restore();
 }
 // Un Bouclier ajoute des crans au total, jamais à la Botte présentée.
 const isolated=botteId && played.length>1;
 const special=isolated&&typeof KQ.C[botteId]?.[2]==='function'?KQ.C[botteId][2](move.faces):null;
 const gain=move.shield?(e.at===3?move.shieldGain||0:e.at===4&&move.danger?3:0):0;
 const axis=e.at===3?move.target:3;
 const bonuses=data.botteBonus||special||move.bonus.map((v,i)=>v-(i===axis?gain:0));
 const parts=bonuses.map((v,i)=>v?(v>0?'+':'−')+Math.abs(v)+' '+KQ.axes[i]:'').filter(Boolean);
 if(ids.includes(34)&&move.danger&&!move.loss)parts.push((move.danger*5)+' g sauvés');
 const note=both?'Pour chaque joueur':isolated&&!data.botteBonus&&!special?'Cumul des Bottes':'';
 const a=sat((t-920)/320);c.save();c.globalAlpha=a;c.translate(0,17*(1-a)**2);
 lines(parts.join('  ·  ')||data.powerLabel||'Botte jouée',cap,wide?190:459,span,20,gold);
 if(note)draw(note,cap,wide?268:522,19,span,paper);
 c.restore()
 c.restore()
}

return Object.assign(jouerBotte11,{dessiner:botteAnimee});
})();

// Ce lecteur ne possède pas de générateur de dés. Cup.match fournit les deux
// séries, les corrections de floraison et le verdict dans leur édition originale.
const ties=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const movesOf=e=>[e.a,e.b];
const cardsOf=move=>[move.id,move.extra].filter(Boolean);
const {star117}=(()=>{
/* Deux marionnettes vectorielles de l'arène. Horloge en secondes, poses
   recalculées depuis les articulations, y compris les points de prise des mains. */
function star117(c,id,t,mood='idle',age=0,still=false){
 const R=+id===13;if(!R&&+id!==5)return;
 const {PI,sin,cos,min,max,exp,abs,atan2}=Math;
 const ink='#150f0e',white='#fff8dc';
 const sat=x=>min(1,max(0,x));
 const S=x=>(x=sat(x),x*x*(3-2*x)),step=(a,b,x)=>S((x-a)/(b-a));
 const spring=(x,f=18,d=5)=>x>0?sin(f*x)*exp(-d*x):0;
 const save=(x=0,y=0,a=0,w=1,h=w)=>{c.save();c.translate(x,y);c.rotate(a);c.scale(w,h)},back=()=>c.restore();
 const G=(x,y,X,Y,...cs)=>{const a=c.createLinearGradient(x,y,X,Y);cs.forEach((v,i)=>a.addColorStop(i/(cs.length-1),v));return a};
 const P=(d,f,z=4,k=ink)=>{const p=typeof d==='string'?new Path2D(d):d;if(f){c.fillStyle=f;c.fill(p)}if(z){c.strokeStyle=k;c.lineWidth=z;c.stroke(p)}return p};
 const L=(d,k=ink,z=3)=>P(d,null,z,k);
 const O=(x,y,w,h,f,z=0,k=ink,a=0)=>{const d=new Path2D();d.ellipse(x,y,w,h,a,0,PI*2);return P(d,f,z,k)};
 const box=(x,y,w,h,r,f,z=3,k)=>{const d=new Path2D();d.roundRect(x,y,w,h,r);return P(d,f,z,k)};
 const cut=d=>{c.save();c.clip(d)};
 const glint=(x,y,r,k=white)=>{if(r<.1)return;save(x,y,.2,r);P('M0 -1Q.1 -.13 .73 0Q.1 .1 0 1.15Q-.1 .1 -.73 0Q-.1 -.13 0 -1',k,0);back()};
 const metal=(x,y,X,Y)=>G(x,y,X,Y,'#64452a','#e4bc62','#fffddb','#bd8741','#fadd93');
 const ivory=(x,y,X,Y)=>G(x,y,X,Y,'#fffef1','#fff4d1','#f3d9ae','#c39872');
 const fabric=(x,y,X,Y)=>G(x,y,X,Y,'#fffceb','#fff1c8','#fbe5b0','#dfb67c');
 const leather=(x,y,X,Y)=>G(x,y,X,Y,'#211315','#945229','#502915','#2a1716','#170f14');
 const bolt=(x,y,r=4)=>{O(x,y,r,r,metal(x-r,y-r,x+r,y+r),1.9);O(x-r*.28,y-r*.28,r*.33,r*.29,white)};
 const intro=mood==='intro',play=mood==='play',win=mood==='win',cheer=mood==='cheer'||win;
 const loss=mood==='lose',hit=mood==='hit',tense=mood==='tense',draw=mood==='draw';
 if(still){t=R?.23:.7;age=hit?.26:play?.87:1.75}
 const dir=R?1:-1;
 const beat=R?3.7:5.2,u=t*beat+(R?.28:1.85);
 const breath=sin(u),nod=sin(u-.84),sway=sin(u*.52);
 const a=age,prep=step(.02,.17,a)*(1-step(.17,.3,a));
 const power=step(.14,.37,a)*(1-step(.85,1.56,a));
 const recoil=hit?(step(.015,.17,a)*(1-step(.29,.83,a))+.12*spring(a-.62)):0;
 const flinch=hit?spring(a,20,4):0;
 const sag=loss?(step(.14,.75,a)+.16*spring(a-.66)):0;
 const bright=cheer?step(.18,.48,a)*(win?1:1-step(1.05,1.81,a)):intro?.65*power:0;
 const stage=play?power:0,show=cheer||play||intro;
 const launch=cheer?.24:intro?.14:.195,duration=win?.59:.425;
 const phase=sat((a-launch)/duration),arc=phase*(1-phase)*4;
 const after=a-(launch+duration),thud=show?spring(after,20,7):0;
 const leap=show?arc*(win?48:cheer?33:intro?23:9):0;
 const bow=show?(prep*(intro?6:15)+thud*16):0;
 const strain=tense?step(0,.35,a):0;
 const shake=flinch*5+strain*sin(30*t)*.85;
 const dx=(R?4:6)*sway+dir*(stage*8-recoil*19+shake-6*sag+4*strain+5*bright);
 const dy=(R?3:4)*breath+bow+10*sag-6*recoil+6*strain-3*bright;
 const twist=dir*(.022*nod-.101*recoil+.046*stage+.061*sag+.03*strain-.036*bright);
 const feet=R?624:565,mid=R?258:260,bodyY=R?324:306,bodyX=R?253:225;
 const scale=R?.412:.463;
 save(0,249-leap*scale,0,scale);c.translate(-mid,-feet);
 c.lineJoin=c.lineCap='round';
 function boot(x,y,sign,size,tilt){
   save(x,y,tilt,size*sign,size);
   // Sol en cuir et semelle cousue
   P('M-29 -22Q-42 -6 -11 -4Q14 2 52 -1Q106 -4 96 -29L75 -37L-24 -35Z',G(-30,0,95,0,'#614224','#e2ac5d','#b2752e','#5b381d'),4.6);
   L('M2 -9Q55 3 82 -14','#ffe288',2);
   P('M-22 -62C-43 -28 -32 -12 7 -12C55 -5 102 -11 92 -44C87 -67 55 -80 27 -63L19 -71Z',G(53,-74,43,-7,'#ffde72','#e9b23e','#c88a2a','#996027'),5.1);
   P('M88 -32C80 -12 47 -14 27 -18Q-28 -21 -26 -44Q-41 -11 25 -11Q84 -6 88 -32','#77442064',0);
   P('M24 -64Q39 -64 45 -48Q40 -57 29 -58Z',ink,0);
   L('M48 -64Q72 -67 82 -48','#ffec98',2.1);
   O(66,-56,10,5.6,'#ffec9e',0,ink,.47);
   O(80,-45,3,2,'#fff3af',0,ink,.35);
   O(0,-64,30,17,G(-20,-79,19,-49,'#ffda78','#de9e36','#9a6124'),4.7);
   L('M-25 -65Q-23 -54 -6 -53','#fff1b1',2.7);
   O(0,-70,18,8,'#25160e');back();
 }
 function leg(j){
   const sign=j?1:-1,ix=R?(j?306:234):(j?289:180),iy=R?427:396;
   const lift=leap*(j?.15:.37),x=(R?(j?294:211):(j?385:159))+sign*leap*.28;
   const y=feet-lift-(j?0:4),heel=R?.929:(j?1:.94);
   const p=ix+dx-twist*(iy-bodyY),q=iy+dy;
   const kx=(p+x)*.5+dir*(5+dy*.57+leap*.33)+sign*(R?-1:12);
   const ky=(q+y-68)*.5;
   boot(x,y,sign,heel,sign*(-.035*leap/10+.012*nod));
   const stroke=(shift,bias)=>'M'+(p+shift)+' '+q+' Q'+(kx+shift)+' '+ky+' '+(x+shift)+' '+(y-68*heel+bias);
   L(stroke(0,0),ink,29);L(stroke(0,0),'#0a1112',21);
   L(stroke(-7,-3),'#614836',3.3);
   O(x,y-68*heel,13,5,'#0a1112')
 }
 leg(1);leg(0);
 save(bodyX+dx,bodyY+dy,twist);
 c.translate(-bodyX,-bodyY);
 // Accents dessinés à la main. Aucun point ou bonus n'en dépend.
 if(show&&!still){
   const times=win?[.28,1.19,2.1,3.01]:play?[.17,.92,1.68]:[.16];
   for(const base of times){
     for(let i=0;i<3;i++){
       const z=sat((a-base-i*.072)/.62);
       if(z<=0||z>=1)continue;
       const s=sin(PI*z)**.72,drift=1-(1-z)**2;
       const x=R?[383,419,357][i]:[99,363,132][i];
       const y=R?[167,225,129][i]:[200,144,133][i];
       const q=R?1:i===1?1:-1;
       save(x+q*drift*(i===0?36:24),y-drift*(i===1?55:33),q*(.15+.09*sin(u+i)),s*(i===0?1:.73));
       if(R){
         const glow=c.createRadialGradient(0,0,1,0,0,44);
         glow.addColorStop(0,'#ffec8e90');glow.addColorStop(1,'#ffe97b00');
         O(0,0,44,44,glow);
         P('M-6 -19H6V-6H19V6H6V19H-6V6H-19V-6H-6Z',G(-8,-20,13,16,'#fff6b8','#66f7cb','#1ccaa0'),3.6,'#174637');
         L('M-3 -14V-2H-13','#fffdeb',2.4);
         glint(12,5,8)
       }else{
         save(0,0,0,q,1);
         P('M2 -35L-17 1H-3L-10 33L17 -10H3L18 -35Z',G(-6,-34,11,26,'#fff7b5','#ffd146','#f48c28'),3.9);
         L('M5 -30L-8 -5H0','#fffddb',2.6);
         back()
       }
       back()
     }
   }
 }
 function leaf(x,y,angle,n,brown=false){
   save(x,y,angle,n);
   P('M-6 7Q-16 -4 -21 -19L-12 -14Q-20 -34 -3 -59Q5 -45 8 -30L15 -38Q14 -20 9 -13L19 -17Q13 1 -2 6Z',
   brown?G(-13,0,9,-35,'#9b5426','#eab54d','#ffe492'):G(-14,-10,11,-45,'#344720','#608022','#99ad26','#c3cb39'),3.7);
   P('M2 5Q-4 -21 -2 -47L1 -24L7 -30L2 -20L2 -9L10 -14Z','#16190e',0);
   L('M-3 -17L-8 -27M1 -5L-9 -12','#313718',1.8);
   L('M-8 -31L-5 -43',brown?'#ffeb99':'#d7e647',2);back()
 }
 // Pousse asymétrique, les feuilles retardent légèrement le mouvement du corps.
 const flutter=.053*sin(u-.91)+.17*thud+flinch*.17;
 const fan=R?[[155,182,-.93,1.04],[157,225,-1.15,.99],[162,273,-1.31,1.07],[171,326,-1.93,.93],[194,410,-2.62,.82],[344,405,2.1,.71],[327,341,1.95,.79],[325,268,1.41,.84],[328,215,1.21,.84],[313,156,.72,.72],[278,123,.63,.66]]:
 [[222,104,-.25,.86],[177,157,-.75,.92],[154,226,-1.12,.84],[148,265,-1.84,.85],[156,373,-2.53,.91],[194,410,-2.91,.73],[235,418,2.84,.86],[277,400,2.64,.88],[314,382,2.06,.96],[309,264,1.54,.8],[308,220,1.11,.8],[292,153,1.04,.89],[270,121,.95,.58]];
 fan.forEach(([x,y,r,b],i)=>leaf(x,y,r+flutter*sin(3*i+.2),b));
 O(R?251:224,R?313:338,R?93:108,R?135:96,G(140,310,321,389,'#4e601b','#9caa2d','#656f1e'),5.4);
 function face(){
   const delayed=dir*(-.035*nod-.067*flinch-.092*recoil+.051*sag+.042*strain-.042*bright+.023*stage);
   const px=R?246:229,py=R?303:286;
   save(px,py-2*nod,delayed);c.translate(-px,-py);
   if(!R){c.translate(224,202);c.rotate(.126);c.translate(-252,-220)}
   const head=R?
   'M157 159Q142 143 161 133 Q167 113 184 121Q196 103 218 113Q241 86 258 104Q283 89 298 110Q320 106 323 132Q344 138 335 158Q349 161 345 180Q361 197 345 213Q363 235 345 251Q354 273 333 284Q332 307 303 311Q291 333 260 327Q226 348 197 323Q174 329 168 311Q143 310 144 281Q119 268 138 241Q126 224 139 209Q124 181 146 181Q139 166 157 159Z':
   'M151 176Q134 158 153 145Q146 124 169 118Q173 96 197 102Q202 80 218 83Q223 68 241 74Q252 57 268 65Q297 43 306 74Q327 74 320 97Q341 99 330 123Q345 129 339 151Q359 160 350 180Q368 196 350 215Q364 230 347 245Q360 261 337 277Q338 298 314 305Q306 329 281 322Q243 350 216 329Q197 331 183 309Q161 312 153 290Q127 282 139 263Q122 247 137 226Q117 210 137 196Q127 178 151 176Z';
   const shell=P(head,G(126,262,347,158,'#465919','#8e9b20','#b8bd31','#c5c631','#a1b429'),5.7);
   cut(shell);
   P('M179 106Q148 166 178 178Q141 215 174 233Q145 276 185 273Q177 297 218 292Q233 322 272 314Q318 313 353 257L335 367H119V106Z','#4554178d',0);
   // Points de gravure en deux tailles dans les ombres.
   for(let j=0;j<13;j++){
     let x=135+j*5;
     for(let i=0;i<8;i++){
       const y=196+i*16-j*2;
       O(x+(i%2)*2,y,1.7-j*.105,2.3-j*.17,'#24341155',0,ink,.41)
     }
   }
   back();
   P('M161 159Q141 179 158 188Q136 189 149 212Q129 192 147 184Q138 169 161 159M159 217Q145 246 167 250Q151 258 161 273Q143 265 154 251Q138 237 159 217M177 271Q159 287 181 294Q166 305 183 309Q176 295 192 296Q166 293 177 271M197 158Q201 141 222 147Q203 135 197 158M261 136Q273 121 286 134Q276 115 261 136M331 153Q344 164 330 177Q338 161 331 153M335 248Q349 255 332 268Q341 255 335 248',ink,0);
   P('M153 169Q174 155 180 179Q170 164 153 169M162 210Q160 200 179 198Q165 197 162 210M178 244Q164 237 174 220Q155 236 178 244M213 121Q218 109 236 116Q224 104 213 121M250 134Q233 128 232 144Q237 134 250 134M298 129Q297 111 313 122Q301 106 298 129','#fbef89',0);
   if(!R){
     L('M172 124Q175 98 197 105Q199 85 220 86Q220 66 242 78Q250 59 269 68Q288 52 299 71','#fdec83',4);
     P('M218 111Q216 91 233 97Q237 77 259 89Q235 82 236 103Q224 95 218 111M294 105Q279 91 277 109Q280 96 294 105',ink,0);
   }
   for(const [x,y,r,s] of [[169,197,-.68,.54],[179,267,-.7,.49],[201,158,-.72,.47],[308,146,.37,.45],[344,180,1.03,.47]]){
     leaf(x,y,r+.04*breath,s,true)
   }
   if(R){
     P('M165 131C132 87 219 12 267 55L247 101Z',ivory(159,72,189,107),5);
     P('M143 111Q208 29 291 65L281 112Q236 89 179 146Z',fabric(185,65,215,140),5.2);
     P('M150 111L177 90L191 131L179 143Z','#a67b4847',0);
     L('M166 93Q224 45 280 66','#fffdf0',4);
     L('M280 73L275 102M155 112L178 134','#b79369',1.65)
   }

   if(!R){c.translate(506,0);c.scale(-1,1);c.translate(-9,-5)}
   const blink=(time)=>{
     const v=(time%5.317+5.317)%5.317;
     return max(1-abs(v-1.42)/.108,1-abs(v-4.188)/.106,1-abs(v-4.455)/.088,0)
   };
   const eyeClose=(still?0:blink(t+(R?.62:2.683)));
   const pinch=max(0,show?.34*prep:0,hit?(step(.01,.07,a)*(1-step(.155,.245,a))):0,win?(step(.32,.435,a)*(1-step(.679,.88,a))):0);
   const squint=max(pinch,eyeClose);
   const lookDown=step(.24,.56,a)*(1-step(.76,1.05,a))*(play?1:intro?.6:0);
   const frown=max(recoil,sag),alert=stage+strain*.69;
   const look=(R?.74:.63)+sin(u*.9)*.095+.11*bright+.12*strain;
   function eye(j){
     const x=j?304:229,y=(j?210:225)+frown*7-bright*2+alert;
     const r=j?21:25,sh=1+.12*recoil-.18*alert-.25*sag;
     const s=max(.001,1-S(squint));
     save(x,y,(j?-.115:-.17)+(j?1:-1)*.132*alert);
     if(s>.12){
       save(0,2*(1-s),0,1,s*sh);
       const outer=O(0,0,r,33,G(3,-34,3,33,'#f1deb2','#fff8dc','#fffdf1'),4.5);
       cut(outer);
       const ox=look*r*.68-recoil*4-2*sag,oy=3+sin(u*.57)*1.25+lookDown*9+7*sag-6*recoil;
       save(ox,oy,0,(j?.89:1)*(1-.26*recoil),1-.19*recoil);
       P('M-16 -5C-14 -39 18 -34 18 2C18 40 -16 41 -16 8L-5 2Z','#09100f',0);
       O(7,-14,2.4,3.8,'#fffada',0,ink,-.4);
       back();back();back()
     }else{
       L(hit?'M-19 -9L9 0L-18 10':sag?'M-17 1Q0 14 16 0':'M-18 4Q0 -17 19 3',ink,5.3)
     }
     const browY=-44+10*alert+8*pinch+7*sag-9*recoil-6*bright;
     save(0,browY,(j?.12:-.14)+(j?-1:1)*(.46*alert-.38*frown)+.05*nod,j?-.86:1,1);
     P('M-28 10C-22 -13 8 -19 20 -8C24 -2 20 1 11 0Q-16 -3 -28 10',ink,0);
     back();back()
   }
   eye(0);eye(1);
   // Joues relevées sous les yeux et reflets du nez.
   save(0,-4*bright+4*sag);
   P('M200 266Q218 231 255 256L255 278L205 281Z',G(217,244,221,274,'#d7d947','#bdc730','#b8c32e'),0);
   P('M201 265Q220 239 254 259Q229 233 201 265',ink,0);
   P('M288 246Q307 215 335 237L327 258L292 261Z',G(308,222,308,250,'#d8dc57','#c5cb33','#bac12c'),0);
   P('M288 247Q307 220 335 237Q310 214 288 247',ink,0);
   for(const [x,y] of [[216,264],[318,244]]){
     O(x,y,14,5.9,'#ee79334c',0,ink,-.26);
     for(let i=0;i<3;i++)L('M'+(x-8+i*6)+' '+(y+3)+'l3 -7','#b6672e91',1.8)
   }
   save(269,276+4*frown-4*bright,-.095);
   if(recoil>.44){
     save(0,7,0,1,.92+.16*abs(flinch));
     const lips=O(0,0,14.4,18,'#3e1415',4.4);
     cut(lips);O(0,16,14,7,'#ed5c4c');back();back()
   }else if(sag>.33||strain>.2||draw){
     if(strain>.2){
       P('M-28 0Q-6 -6 22 -2Q29 5 18 12Q-8 9 -23 13Q-30 9 -28 0Z',white,3.8);
       L('M-24 5Q-4 3 19 5M-12 0V7M-2 0V7M9 0V7','#725840',1.6)
     }else if(draw){
       L('M-26 -4Q-4 6 13 1Q22 -2 26 -6',ink,4.7);
       L('M-25 -9L-29 1',ink,3.2)
     }else{
       L('M-22 8Q1 -9 24 6',ink,5.2);
       L('M-21 6L-25 12',ink,2.8)
     }
   }else{
     save(0,-8,0,1.01+.08*bright,(R?.88:1.04)+.27*bright+.14*nod+.25*stage);
     const lips=P('M-33 -6C-11 5 20 5 36 -7Q22 27 -3 25Q-23 23 -33 -6Z',G(0,-2,0,23,'#200f11','#611e20'),4.3);
     cut(lips);
     P('M-25 20Q-19 6 -4 13Q13 7 22 22L5 30L-25 24Z',G(0,12,0,24,'#fc7560','#bf3238'),2);
     L('M-6 13Q1 14 4 20','#971b24',2.1);
     L('M-12 15Q-10 14 -8 16','#ff9e7b',1.7);
     back();
     P('M-41 0Q-39 -12 -27 -11L-34 -6Z M30 -7Q36 -9 41 -15Q41 -3 34 -3Z',ink,0);
     L('M-11 31Q4 38 16 29',ink,2.4);back()
   }
   back();back();
   save(282,244-4*bright+3*frown);
   P('M-10 -10Q-4 -1 -4 0Q-5 -3 4 -4Q17 -4 13 7Q10 15 -7 12Q15 20 17 4Q18 -8 2 -8Q-12 -17 -10 -10Z',ink,0);
   P('M-10 -3Q2 -9 10 -3Q14 2 12 6Q10 12 -5 11Z',G(-8,-5,6,9,'#cdd23f','#dcd54e','#a6ae26'),0);
   L('M-1 -2Q5 -5 9 -1','#f8f299',2.1);back();
   if(hit||tense||loss){
     const sweat=hit?recoil:tense?strain:sag*.7;
     const drop=hit?step(.1,.75,a):(.5+.5*sin(u*.79));
     save(179-8*drop,209+38*drop,-.1,sweat);
     P('M0 -15C7 -2 11 7 0 10C-13 9 -7 -4 0 -15Z',G(-4,-8,5,7,'#fafffa','#63daf1','#2386a8'),2.7);
     O(-2,2,2,3.4,'#fff');back()
   }
   back()
 }
 face();
 // Vêtements
 if(R){
   save(181,363,-.25+.06*sway+.17*thud);
   P('M17 3Q-23 -22 -23 -6Q-30 14 -18 15Q-7 12 13 9Q-25 20 -41 44L-33 42L-27 56Q4 23 23 15Z',fabric(-21,0,18,24),4.3);
   L('M-17 -4L13 5M-14 8L5 6M-23 38L8 16','#876a45',2.2);back();
   P('M188 321Q192 286 221 301L238 317Q289 322 327 307Q334 291 348 294L340 320C326 378 356 383 365 449Q341 473 279 474Q224 475 194 452C207 403 210 386 212 353Z',
     fabric(230,318,341,477),5.2);
   P('M218 343L237 343Q225 371 222 408Q217 430 206 453L197 448Z','#ab795743',0);
   P('M293 318L335 308C321 368 354 395 361 445Q357 414 319 382Z','#b9895340',0);
   P('M244 385Q285 390 323 382L326 420Q324 443 280 444Q238 447 241 417Z',G(259,385,262,442,'#efd5a2','#f9e3b2','#fff3c8'),2.7,'#714729');
   P('M246 387Q262 398 284 389L265 392L244 419Z','#c49765',0);
   save();c.setLineDash([6,7]);L('M234 328Q286 330 325 319M242 336Q223 371 205 443Q248 477 352 442Q344 414 337 407M250 396L249 422Q249 442 288 436Q317 433 319 421L316 394','#a67342',1.8);back();
   O(208,329,21,30,'#384319',4,ink,-.48)
 }else{
   // Blouson court en cuir à double revers
   P('M148 259Q176 259 224 327Q272 304 307 252L332 291L318 322L354 377Q318 392 286 368L176 402L140 345Z',leather(155,284,273,398),5.6);
   P('M158 260L194 275L219 315L181 292L180 309L157 299Z',leather(153,260,197,311),3);
   P('M178 293L171 312L220 334L210 312Z',leather(184,299,191,329),3);
   P('M311 252L336 277L313 277L322 302L290 325L273 319Z',leather(283,251,313,302),4.4);
   L('M307 268L317 297L286 320M175 306L205 321M164 272L192 284','#e19f5d',2.1);
   L('M297 331L312 365L347 375','#ffce76',3.3);
   for(let j=0;j<7;j++)L('M'+(312+j*5)+' '+(363+j*1.68)+'l-2 7','#efe1bc',1.8);
   bolt(164,281,4.9);bolt(183,307);bolt(307,298);bolt(313,270)
 }

 // Les poignets sont des points fixes de l'instrument, les coudes suivent.
 function arm(x,y,e,f,X,Y,jacket){
   const d=(q,r)=>'M'+(x+q)+' '+(y+r)+'Q'+(e+q)+' '+(f+r)+' '+(X+q)+' '+(Y+r);
   const v=atan2(Y-f,X-e);
   L(d(0,0),ink,jacket?52:24);
   L(d(0,0),jacket?leather(x-27,y,x+25,y+27):'#0b1011',jacket?43:16);
   if(jacket){
     const stripe=(u,v)=>'M'+(x+u)+' '+(y+v)+'Q'+((x+e)*.5+u)+' '+((y+f)*.5+v)+' '+((x+2*e+X)*.25+u)+' '+((y+2*f+Y)*.25+v);
     L(stripe(-6,-5),'#d6843f50',13.5);
     L(stripe(-8,-7),'#f8aa67',3.7);
     L(d(-11,-9),'#bc7a3d',3.3);
     L(d(-8,-5),'#d69953',1.8);
     save((x+2*e+X)*.25,(y+2*f+Y)*.25,atan2(Y-y,X-x));
     P('M-29 -16Q-15 -11 -6 3L-12 -11L1 -8L-11 -15L-15 -8Z','#180f11',0);
     L('M-26 -13Q-18 -9 -12 2M0 5Q-4 9 -14 11','#ca8953',1.8);
     back();
     save(X,Y,v);
     P('M-25 -22L-7 -26Q4 -1 -10 26L-29 24Q-17 -2 -25 -22Z',leather(0,-26,0,22),3.7);
     L('M-21 -15Q-15 -1 -24 20','#d28748',2.4);
     L('M-31 -21Q-25 -5 -33 17M-37 -18Q-35 -7 -41 7','#211115',3.3);
     bolt(-15,12,3);
     O(-4,0,12,20,'#170f11',3);
     back()
   }else L(d(-6,-3),'#9858368c',2.6);
 }
 const glove=(x,y)=>ivory(x-15,y-20,x+14,y+38);
 function cuff(){
   O(-20,5,16,24,glove(-20,1),4.1,ink,-.22);
   L('M-27 -10Q-33 4 -24 13','#fffdf2',3.1)
 }
 if(R){
   // Le thermomètre est saisi par deux mains. Le mercure monte pendant l'action.
   const angle=.448+.07*nod+.063*stage-.32*bright+.26*recoil+.25*sag-.1*strain+.18*thud;
   const motion=play?sin(a*16)*power:0;
   const X=325+3*breath+stage*16-14*recoil+41*bright-10*sag+4*motion;
   const Y=331+3*nod-29*stage-50*bright+19*sag-9*recoil+motion*9;
   const grip=(n,x=0)=>[X+n*sin(angle)+x*cos(angle),Y-n*cos(angle)+x*sin(angle)];
   const [px,py]=grip(73+7*stage,33);
   arm(337,312,379+15*stage,400+2*dy-28*bright,px,py+18,false);
   arm(207,326,222+8*sway,389+11*stage, X-30,Y+10,false);
   save(px,py,.4+angle*.65,-1,1);cuff();back();
   save(px,py,angle-.23);
   P('M-27 -8Q-28 -27 -12 -30C3 -37 22 -21 19 3Q19 37 2 40Q-20 38 -20 20L-35 3Z',glove(0,0),4.5);back();
   save(X,Y,angle);
   // Verre, graduations et colonne rouge.
   P('M-7 11L-8 -137Q-7 -144 -4 -146V-161Q0 -171 4 -161V-146Q9 -142 8 -138L8 10Q0 22 -7 11Z',G(-8,0,8,0,'#2c6270','#d3ffef','#fffbed','#c9ddcd','#498795'),3.7);
   L('M-5 -136V-52M-1 -160V-149','#fffefd',1.7);
   L('M0 -140V-4','#577783',2.3);
   for(let j=0;j<20;j++)L('M6 '+(-137+j*6)+'h'+(j%3===0?-5:-3),'#28424b',1.29);
   const mercury=-91-29*stage-15*bright-4*nod;
   L('M0 '+mercury+'V-4','#cb3227',3.6);O(0,-7,4.7,6,'#eb372b',1.6);
   glint(-5,-149,.7+7*max(0,sin(u*1.52))**12+power*7);back();
   save(px,py,angle-.32);
   P('M7 28Q-4 42 -14 33Q-23 27 -17 22Q-27 21 -31 14Q-41 5 -33 -1Q-43 -5 -34 -14Q-38 -22 -31 -27C-21 -34 -4 -28 0 -12Q-10 -25 -23 -25Q-26 -21 -25 -18Q-10 -19 -5 -7Q-16 -14 -25 -12Q-30 -9 -27 -5Q-14 -7 -8 3Q-15 -1 -25 -1Q-29 3 -25 6L-14 11Q-19 18 -13 21Z',glove(-19,-8),0);
   P('M7 26Q-1 35 -11 32Q-21 26 -18 19Q-30 20 -30 11Q-42 5 -33 -3Q-42 -9 -33 -17Q-36 -29 -26 -30Q-9 -32 -3 -12Q-13 -21 -26 -18Q-33 -16 -33 -13Q-18 -16 -10 -4Q-26 -8 -32 -3Q-34 2 -29 5L-17 8Q-20 13 -15 16Q-14 24 7 26Z',glove(0,0),0);
   L('M9 29Q-4 46 -20 31Q-25 23 -19 17M-17 21Q-30 21 -30 11Q-42 8 -34 -4Q-41 -11 -33 -17Q-34 -32 -21 -32Q-3 -32 7 -12M-33 -17Q-20 -24 -8 -12M-34 -4Q-23 -10 -11 -1M-29 10Q-23 8 -17 12',ink,3.8);
   L('M15 0Q15 12 9 17',ink,2.4);back();
   save(X-10,Y+2,-.12+angle*.4);
   cuff();
   P('M-23 15Q-26 -13 -10 -20Q10 -42 21 -36Q26 -30 21 -23L35 -32Q47 -39 46 -25Q45 -18 38 -13Q48 -13 44 2Q42 8 38 11Q45 21 29 28Q13 37 -7 33Q-20 29 -23 15Z',glove(0,-3),4.5);
   L('M21 -22L11 -17Q26 -20 34 -30M40 -14L27 -7M39 10L27 15M-4 16L8 13M-3 21L9 20',ink,3.3);
   L('M-19 -1Q-18 -10 -7 -15','#fffef5',3);
   back()
 }else{
   // Manche, frettes, épaules et médiator partagent le même repère.
   const tone=show?power:0;
   const cycle=sin((play||cheer?13.6:8.7)*t);
   const accent=(show?sin(15*a)*tone:0);
   const strum=cycle*(.43+.5*tone+.21*bright-.28*sag);
   const gx=210+sway*3-5*recoil+6*stage,gy=375+nod*4+10*sag-9*bright;
   const tilt=-.554+.043*breath-.145*stage-.27*bright+.156*sag-.16*recoil+.062*accent+.084*thud;
   const bridge=(x,y)=>[gx+x*cos(tilt)-y*sin(tilt),gy+x*sin(tilt)+y*cos(tilt)];
   const fret=204+12*nod+12*accent-8*stage-15*sag;
   const [bx,by]=bridge(fret-8,20);
   arm(303,285,361,401+10*dy,bx,by,true);
   const pickX=12+8*strum,pickY=1+31*strum;
   const [wx,wy]=bridge(pickX-31,pickY-19);
   save(gx,gy,tilt);
   // Sa guitare rouge, avec table bombée et éclisse.
   const shell='M-81 19C-96 -43 -74 -84 -17 -71C22 -61 11 -39 49 -52Q93 -65 107 -35Q65 -40 84 -13L91 12Q70 46 108 38Q99 61 46 51C9 42 13 79 -36 66Q-76 60 -81 19Z';
   save(0,7);P(shell,'#5b1812',5.1);back();
   const top=P(shell,G(2,-66,-16,67,'#e94124','#872219','#d5361d','#b42618','#74181a'),4.6);
   cut(top);
   for(let i=0;i<32;i++){
     const y=-71+i*4.64;
     L('M-97 '+y+'q44 -7 97 0t117 0',i%3===0?'#5c160e74':'#ffa65621',1.48)
   }
   back();
   L('M-75 -29Q-66 -80 -24 -65C17 -54 10 -31 53 -46Q84 -54 96 -42M96 45Q79 55 54 48','#ffaf66',2.7);
   O(-47,-51,12,4,'#ffb566',0,ink,-.35);
   P('M-11 -55C25 -17 35 -46 78 -36Q63 -21 77 -9L77 14Q62 26 79 36Q52 32 28 36Q11 36 2 44Q0 32 -8 26Z',
    G(0,-27,62,14,'#483430','#151314','#0a1114'),3.7,'#fce4a8');
   box(65,-13,197,26,2,G(0,-12,0,12,'#603421','#34231c','#1d1415'),3.1);
   L('M66 -12H257M67 12H257','#f4c27a',1.65);
   for(let i=0,x=72;i<14;i++){
     L('M'+x+' -12v24','#ecddbe',1.4);
     if(i%2!==0)box(x+2,-8,6+i*.24,16,.5,ivory(0,-8,0,9),1.1);
     x+=8+i*.72
   }
   for(let j=0;j<3;j++)for(const d of [-1,1]){
     const x=259+j*14;
     L('M'+x+' '+12*d+'v'+d*10,ink,5);
     O(x,d*24,5.6,6.1,metal(x-4,17*d,x+4,29*d),2.1)
   }
   P('M242 -12L253 -16H297L300 -8L296 0L300 8L296 16H253L242 12Z',G(254,-14,280,14,'#3b251f','#151112','#49291c'),3.2);
   for(let i=0;i<6;i++)bolt(258+14*(i%3),i>2?-9:9,3);
   for(let j=0;j<4;j++)bolt(-51+(j%2)*18+10*(j>1),j>1?44:26,6.9);
   for(let x of [-21,7,52]){box(x-7,-23,14,46,2,metal(x-7,0,x+6,-3),2.6);for(let j=0;j<6;j++)O(x-4,j*6-15,1.3,1.3,ink)}
   for(let i=0;i<6;i++){
     const y=(i-2.5)*3.35;
     L('M-24 '+y+'H244L'+(258+i%3*14)+' '+(i<3?-9:9),i%2?'#ddd7c2':'#fbda91',.94)
   }
   glint(51,-21,6*max(0,nod)**7+8*tone);
   save(fret,0,.25);
   save(7,8,-.81);cuff();back();
   const squeeze=4*strum;
   save(0,squeeze);
   P('M-27 23Q-42 17 -31 3L-23 0Q-31 -9 -22 -16Q-23 -27 -12 -28Q-8 -35 5 -30C22 -25 25 -11 19 4Q13 26 -2 31Q-21 40 -27 23Z',glove(2,0),4.6);
   L('M-11 -29Q0 -24 3 -11M-22 -16Q-15 -18 -8 -8M-23 0Q-18 -2 -15 7M-19 19Q-11 20 -3 13M-11 24Q-3 24 3 19',ink,3.5);
   back();back();back();
   arm(150,300,98,354+10*strum,wx,wy,true);
   save(gx,gy,tilt);save(pickX,pickY,.94+.15*strum);
   cuff();
   P('M-23 11Q-34 -7 -15 -25C-7 -30 8 -33 22 -25Q34 -19 35 -12Q36 -6 28 -3Q41 4 33 16Q28 22 22 20Q18 32 6 30C4 40 -19 34 -23 11Z',glove(5,-9),4.7);
   L('M28 -3Q17 -4 13 -9M22 20Q13 19 8 12M6 30Q-3 27 -7 19M-10 -12L1 -8M-14 -5L-2 0M-14 4L-6 10',ink,3.1);
   L('M-16 -19Q-6 -26 3 -25','#fffdf2',3.4);back();
   if(show&&tone>.03){
     save();c.globalAlpha*=tone*(.4+.42*strum);
     L('M28 -40Q46 -7 25 36M39 -28Q52 -11 38 19','#ffeb94',3.1);
     glint(37,-34,6*(.68+strum*.37));back()
   }
   back()
 }
 back();back()
}

return {star117};
})();
const {magie117,temps117}=(()=>{
/* Les 24 Bottes · Arène V11.7
   Horloge locale et effets superposés au dessin de chaque outil. Toutes les valeurs
   dérivent de la position de lecture. Aucune intervention sur les effets de jeu. */
function temps117(id,u){
  // Conserver les chutes tardives, arrêter la coupe d'effeuillage avant son
  // second cycle et laisser le temps à la lame du sécateur de se rouvrir.
  const length=({3:5.92,5:6.155,13:5.96,14:4.15,15:5.75,16:6.19,17:5.98,
    18:6.23,19:6.298,20:6.23,24:6.24,26:5.875,29:3.115,30:6.295,32:5.43,
    34:5.02,35:6.38,36:4.475,37:5.98,38:4.333,39:5.996,40:4.75,41:4.09,42:5.83})[id]||5.98;
  return length*Math.min(1,Math.max(0,u));
}
function magie117(c,id,u,layer,still=false){
  const t=temps117(id,still ? .79 : u);
  const {sin,cos,PI,max,min,exp,abs,sqrt}=Math,T=2*PI;
  const front=layer==='front',dark='#072931',cream='#fff9d8',lemon='#fff58e',gold='#ffc257',mint='#99ffd2',ice='#89faff';
  const unit=v=>max(0,min(1,v)),smooth=v=>(v=unit(v),v*v*(3-2*v)),p=(a,b)=>smooth((t-a)/(b-a)),wave=v=>sin(PI*unit(v)),f=v=>v-Math.floor(v),rand=n=>f(4423.21*sin(n*14.37+id));
  const xy=(r,a)=>[r*cos(a),r*sin(a)];
  const put=(x=0,y=0,a=0,w=1,h=w)=>{c.save();c.translate(x,y);c.rotate(a);c.scale(w,h)},pop=()=>c.restore(),alpha=b=>{c.globalAlpha*=unit(b)};
  function path(d,col,w=0,z=dark){
    let o=typeof d==='string'?new Path2D(d):d;
    if(col){c.fillStyle=col;c.fill(o)}
    if(w>0){c.strokeStyle=z;c.lineWidth=w;c.stroke(o)}
    return o;
  }
  const pen=(d,z,w=1.5)=>path(d,null,w,z);
  const dot=(x,y,r,z,s=0,b=dark,ry=r)=>{if(r>.001&&ry>.001){let d=new Path2D();d.ellipse(x,y,r,ry,0,0,T);return path(d,z,s,b)}};
  const arc=(r,a,b,z,w=1.5,x=0,y=0)=>{if(r>0&&b>a+.0001){let d=new Path2D();d.arc(x,y,r,a,b);pen(d,z,w)}};
  function glow(x,y,r,z,op=.5){
    if(op<.01||r<.01)return;
    put(x,y);alpha(op);
    const g=c.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,z);g.addColorStop(1,z+'00');dot(0,0,r,g);pop()
  }
  const line=(x,y,X,Y,z,w)=>pen('M'+x+' '+y+'L'+X+' '+Y,z,w);
  const gleam=(x,y,r,z=lemon,a=0)=>{
    if(r<.1)return;
    put(x,y,a,r);glow(0,0,1.9,z,.54);
    path('M0 -1.32Q.09 -.13 .86 0Q.09 .12 0 1.32Q-.09 .12 -.86 0Q-.09 -.12 0 -1.32',z);dot(0,0,.2,'#fff');pop()
  };
  const flow=(d,l,v,z=ice,w=1.4)=>{
    if(v<=0||v>=1)return;
    put();alpha(wave(v)**.56);c.setLineDash([l*.34,l*3]);c.lineDashOffset=l*(.34-1.34*v);
    pen(d,z+'30',w*3);pen(d,z,w);pop()
  };
  const leaf=(x,y,a,l,wide=1,hot=false)=>{
    if(l<.5)return;
    put(x,y,a,l*.1,wide*l*.1);
    path('M0 10Q-11 0 0 -10Q10 1 0 10Z',hot?'#ffb641':'#63c44b',1.45);
    path('M0 9Q-9 -1 0 -9Q-2 2 0 9',hot?'#fff190':'#caf56a');
    pen('M0 13Q-2 0 0 -6M-1 0L2 -3M-1 5L-4 1',hot?'#ad601b':'#23593b',1.04);pop()
  };
  const bead=(x,y,r,z=ice)=>{
    if(r<.1)return;
    put(x,y,0,r);dot(0,0,1,'#00cadc4f',.09,z);
    arc(.83,.45,1.95,z,.12);dot(-.4,-.46,.21,cream);dot(-.08,-.64,.1,'#fff');pop()
  };
  const scatter=(start,x,y,angle,spread,n,color=gold,strength=40,dur=.64)=>{
    for(let i=0;i<n;i++){
      const v=(t-start)/(dur*(.77+.39*rand(i+27)));
      if(v<=0||v>=1)continue;
      let a=angle+spread*(rand(i)-.5),r=strength*(.41+.6*rand(i+4)),k=1-(1-v)**1.85;
      let X=x+cos(a)*r*k,Y=y+sin(a)*r*k+r*.5*v*v;
      put(X,Y,a+3*v);alpha(wave(v)**.55);if(i%3===0)gleam(0,0,3.8*(1-v)+1,color);else dot(0,0,1.12+rand(i+2),i%2?color:cream,0,dark,1.06+rand(i));pop()
    }
  };
  const halo=(start,dur,z,x=0,y=0,r=86,finish=116,ry=1)=>{
    const v=(t-start)/dur;if(v<=0||v>=1)return;
    put(x,y,0,1,ry);alpha(wave(v)**.65);
    const R=r+(finish-r)*(1-(1-v)**2);
    arc(R,0,T,z+'26',6);arc(R,0,T,z,1.35*(1-v)+.55);pop()
  };
  c.save();
  c.lineCap=c.lineJoin='round';
  // La découpe protège la couronne de l'écran à toutes les tailles.
  let bounds=new Path2D();bounds.arc(0,0,134,0,T);c.clip(bounds);
  if(id===13){
    // Soleil et ombre portée de la toile. Les deux souffles suivent le gonflement.
    const shade=p(.55,1.51),y=-36-20*shade;
    if(!front){
      put(12,y,t*.15);alpha(.8-.36*shade);
      for(let j=0;j<14;j++){
        put(0,0,j*T/14);const z=60+19*sin(4*t+2*j);
        path('M-3 -33L-7 -'+z+'L7 -'+z+'L3 -33Z','#ffdf6435');
        line(0,-39,0,-z,lemon,1.5);pop()
      }pop()
      put();alpha(shade);path('M-73 -47L-104 52Q-27 131 104 45L66 -47Z','#0533444d');pop();
      for(let j=0;j<8;j++){
        let a=Math.PI*(.1+.8*j/7);gleam(...xy(95+6*sin(2*t+j),a),shade*4*(.54+.46*sin(5*t+j)),ice,.3)
      }
    }else{
      for(let [i,b] of [1.32,2.95,4.76].entries()){
        const v=(t-b)/1.3;
        flow('M-124 0C-108 -28 -77 -19 -68 -8Q-61 7 -77 6C-91 3 -85 -14 -73 -12',119,v,ice,1.7);
        flow('M54 -17Q93 -11 82 10C74 25 63 12 70 4Q81 -8 125 15',114,v-.14,mint,1.8);
        if(v>0&&v<1)leaf(68+49*v,5+17*i-21*sin(v*PI),.45+5*v,8*wave(v),.85)
      }
    }
  }else if(id===24){
    // Les bords de la réserve se remplissent au même rythme que le verre.
    const f0=p(.86,3.77)*.85+p(5.55,5.75)*.15;
    if(!front){
      let basin=new Path2D();basin.arc(0,0,100,0,T);c.clip(basin);
      for(let j=0;j<3;j++){
        let y=108-61*f0+j*10;
        let d='M-121 132V'+y;
        for(let i=-120;i<=120;i+=4)d+='L'+i+' '+(y+5*sin(i*.08+3*j+t*4)+3*cos(t*5-i*.036));
        d+='V132Z';
        path(d,['#0487a85a','#44b8f234','#4fbbff44'][j],1.6,j===0?'#99ffff99':'#8edce963')
      }
      for(let j=0;j<13;j++){
        let v=f(t*(.34+.1*rand(j))+rand(j+1)),x=(j%2?1:-1)*(76+27*rand(j+2)+5*sin(j+9*v));
        bead(x,86-156*v,(3+4.4*rand(j+8))*wave(v)*f0);
      }
    }else{
      for(let i=0;i<13;i+=3){
        const q=i===12?5.55:1.28+i*.228;
        halo(q,.71,ice,49,69,12,56,.19);
        scatter(q,60,55,-.84,.93,6,ice,47,.66)
      }
      gleam(66,46,9*wave((t-5.46)/.77),cream,.36)
    }
  }else if(id===39){
    // Réseau de racines secondaires. Les points lumineux remontent vers le collet.
    for(let d of [-1,1]){
      put(0,0,0,d,1);
      if(!front){
        const r=p(.48,3.75),a=2.06*r;
        arc(94,-.36,-.36+a,'#3b1e17',5.2);
        arc(94,-.36,-.36+a,'#ffe5a0',2.3);
        for(let j=0;j<8;j++){
          const k=j*.218-.26,grow=smooth((a-.36-k)/.31);
          if(grow<.001)continue;
          put(...xy(94,k),k,grow);
          pen('M0 0C8 8 15 -7 25 1M9 2Q14 5 18 11M15 -1L22 -7','#753b21',3.3);
          pen('M0 0C8 8 15 -7 25 1M9 2Q14 5 18 11M15 -1L22 -7','#f7da8d',1.54);
          dot(25,1,2.6,j%2?ice:'#a6e752',1);pop()
        }
      }else{
        for(let j=0;j<4;j++){
          let v=f(t*.47+j*.25),k=1.65-1.99*v;
          if(k>2.06*p(.48,3.75)-.36||t<1.53)continue;
          const [x,y]=xy(94,k);
          gleam(x,y,6*wave(v)*p(1.53,2.86),j%2?ice:gold,t)
        }
        const born=p(1.89,3.48);
        for(let j=0;j<3;j++)leaf(70-j*7,-43-j*16+3*sin(3*t+j),.27+.15*j+.08*sin(t*4+j),born*(7+j),.82)
      }
      pop()
    }
  }else if(id===32){
    const scan=p(.37,1.28)-.65*p(1.82,2.31)+.65*p(3.25,4.35)-.85*p(4.81,5.92);
    const zoom=p(1.24,1.65)+.17*exp(-4*max(0,t-1.65))*sin(14*max(0,t-1.65))-.73*p(3.05,3.66)+.71*p(4.1,4.62);
    const x=-19+39*scan+2*sin(3*t),y=-16-12*sin(PI*scan)-2*zoom;
    if(!front){
      for(let j=0;j<12;j++){
        let a=j*PI/6+.08*t,r=89+11*rand(j)+4*sin(t*2+j);
        put(...xy(r,a),a);alpha(.35+.37*zoom);
        const size=6+8*rand(j+8);
        put(0,0,.2*t,size);
        path('M-1 0L-.5 -.866H.5L1 0L.5 .866H-.5Z','#ffeaa12e',.108,'#fff4c380');pop();
        dot(-.35*size,-.24*size,.22*size,'#fff5b4');pop()
      }
    }else{
      for(let j=0;j<4;j++){
        let a=j*PI*.5+t*.35,rad=42+7*zoom;
        arc(rad,a,a+.55,'#fff0ab',1.1,x,y);
        arc(rad+3,a+.62,a+.91,ice,2,x,y);
        const [X,Y]=xy(rad+3,a+.62);
        gleam(X+x,Y+y,5*zoom,cream,a)
      }
      for(let q of [1.34,4.2]){
        halo(q,.88,lemon,x,y,35,86);
        scatter(q+.15,x,y,-PI*.5,4.2,10,lemon,99,.9)
      }
    }
  }else if(id===36){
    if(!front){
      // La trace métallique précède la coupe, puis deux feuilles retombent.
      const k=p(.4,1.17);
      put(4,8,-.98*k);alpha(wave((t-.36)/1.22));
      for(let j=0;j<3;j++)arc(81+8*j,-1.62,-.52,'#d4f9ea',2.25-j*.45);pop();
      halo(1.45,.64,'#fff699',-24,-9,3,95);
      halo(2.18,.71,'#ffd749',-45,64,5,60,.225)
    }else{
      for(let d of [-1,1]){
        const v=unit((t-1.47)/.48);
        put(-24,-9,d*.44+.48);
        alpha(wave(v));const r=4+117*sqrt(v);
        path('M-'+r+' 0Q0 -7 '+r+' 0Q0 6 -'+r+' 0',cream);pop();
      }
      scatter(1.5,-24,-9,-1.8,2.7,14,lemon,94,.85);
      scatter(2.19,-49,48,-2.14,1.68,6,gold,59,.55);
      for(let j=0;j<4;j++){
        let v=(t-1.5-j*.086)/(1.65+j*.15);if(v<=0||v>=1)continue;
        const d=j%2?1:-1;
        leaf(-24*(1-v)+d*(79*(1-(1-v)**3)+8*sin(10*v+j)),-9-225*wave(.5*v)*.36+175*v*v,j+v*(6+j),9*wave(v)**.45,cos(v*9+j))
      }
      // Les copeaux quittent les lames, puis une passe de reflet vient polir l'acier.
      gleam(16,-58,9*wave((t-3.04)/.76),ice,-.8);
      for(let j=0;j<3;j++){
        const a=PI*.62+j*.265;
        let v=p(2.23+.14*j,2.77+.14*j);
        leaf(...xy(94,a),a+.88+.1*sin(t*3.4+j),10*v,.82,j===1)
      }
      flow('M-80 -63A100 100 0 0 1 98 18',225,(t-2.73)/1.56,ice,2);
      for(let i=0;i<5;i++){
        const a=-2.41+i*.59;
        gleam(...xy(96,a),6.5*wave((t-2.76-.238*i)/.63),cream,.2)
      }
    }
  }else if(id===40){
    const safe=p(2.63,3.23),sig=t*7.7-3.98*(max(0,t-2.63)-.3*safe),hot='#ff7747',safeColor='#93f882';
    if(!front){
      put(4,-58);alpha((.26+.26*p(.2,.8))*(1-.59*safe));c.rotate(sig);
      const hue=safe>.48?safeColor:hot;
      for(let j=0;j<2;j++){
        c.rotate(PI);const beam=c.createLinearGradient(0,0,115,0);
        beam.addColorStop(0,hue);beam.addColorStop(.4,hue+'bd');beam.addColorStop(1,hue+'00');
        path('M0 0L115 -22V22Z',beam)
      }pop();
      for(let d of [-1,1]){
        put(0,0,0,d,1);
        for(let j=0;j<3;j++){
          let x=72+11*j,y=-51+46*j,k=1.47+j*.33;
          const circuit='M48 '+(-4+j*16)+'H'+(52+j*5)+'L'+x+' '+(y+11)+'V'+y;
          pen(circuit,'#041e24',6.3);pen(circuit,'#ac8a50',3);pen(circuit,'#ffecaf68',1.29);
          flow(circuit,83,(t-k)/.75,cream,2.75);
          dot(x,y,6.6,dark,1.61,gold);
          const on=p(k+.2,k+.42),z=on>.51?safeColor:hot;
          dot(x,y,4.2,z);dot(x-1.3,y-1.3,1.58,cream);glow(x,y,16,z,.42+.23*abs(sin(t*4+j)))
        }pop()
      }
    }else{
      for(let b of [.44,1.26,2.08])halo(b,.89,hot,4,-47,34,72,.72);
      for(let d of [-1,1])scatter(2.91,69*d,-4,-1.57+d*.57,1.6,8,safeColor,62,.76);
      halo(2.97,.91,safeColor,0,4,50,113);
      put(0,85,0,p(3.03,3.36));dot(0,0,11,'#126954',1.7,mint);
      pen('M-5 0L-1 4L6 -4',cream,3.2);pop()
    }
  }else if(id===3){
    // Le souffle ramène quelques fragments sous le ventilateur.
    const live=max(0,t-.57),strength=p(.45,1.08)-.33*p(1.43,2.1)+.19*p(2.77,3.27)-.16*p(3.54,4.34);
    if(!front){
      const trails=['M-47 -40C-27 -106 52 -108 92 -71C128 -38 87 -25 83 -44Q79 -61 97 -55',
        'M74 18Q118 54 41 82C-53 116 -98 42 -74 40Q-63 39 -66 53','M70 -2C110 -45 133 7 110 21Q95 29 94 15'];
      for(let j=0;j<3;j++){
        put(0,0,.07*sin(3*t));alpha(strength);flow(trails[j],j===2?114:255,f(live*.76+j*.4),j%2?mint:ice,2.6);pop()
      }
    }else{
      for(let j=0;j<8;j++){
        const v=f(live*(.68+.17*rand(j))+j*.28),a=-2.3+4.4*v,r=81+13*rand(j+6);
        leaf(...xy(r,a),a+v*5,10*wave(v)*strength,.87*cos(8*v+j),j%3===0)
      }
    }
  }else if(id===5){
    // Les impacts du jet arrosent aussi les plantules au pied du pot.
    if(!front){
      const wet=p(1.57,3.62);
      put(0,78,0,1,.25);alpha(wet*.56);dot(0,0,94,'#1ad9df44',2,ice);
      for(let j=0;j<3;j++){
        let v=f(max(0,t-1.6)*.8+j*.33);
        arc(95*v,0,T,'#a1faff93',2.5);
      }pop()
      for(let j=0;j<8;j++){
        let v=f(t*.61+.18*j);
        bead(-85+24*j+8*cos(v*4+j),83-23*v,wet*(1.9+3*rand(j))*wave(v))
      }
    }else{
      for(let d of [-1,1]){
        for(let j=0;j<3;j++){
          let h=p(1.93+.47*j,2.82+.61*j);
          leaf(d*(63+9*j),70-j*7-7*h,.68*d+.16*sin(4*t+j),10*h,.82)
        }
      }
      scatter(5.2,0,-12,-1.43,2.96,9,ice,64,.78);
      halo(5.2,.62,ice,0,-12,7,40,.64)
    }
  }else if(id===14){
    // Deux secteurs de condensation s'allument lorsque l'aiguille se stabilise.
    const z=p(.5,1.6)-.42*p(1.77,2.22)+.04*sin(8*t)*exp(-3*max(0,t-2.22));
    if(!front){
      for(let d of [-1,1]){
        put(0,3,0,d,1);
        for(let i=0;i<17;i++){
          const a=-1.24+i*.154,r=i%4?93:98;
          const lit=z>=i/17;
          line(...xy(85,a),...xy(r,a),lit?(i>11?'#ff8e4a':i>6?'#9eee8d':ice):'#e2ffee59',2.75);
        }pop()
      }
    }else{
      halo(2.17,1.11,mint,0,5,72,110);
      for(let j=0;j<8;j++){
        let v=f(.39*t+j*.22),a=(j%2?PI:0)+(j%2?-1:1)*(-.91+1.89*v);
        bead(...xy(106,a),wave(v)*5.35)
      }
    }
  }else if(id===15){
    // Relâchement des deux liens et déploiement des bourgeons latéraux.
    for(let d of [-1,1]){
      const lock=d<0?.96:1.33;
      if(!front){
        let e=p(lock,lock+.42);
        put(0,0,0,d,1);alpha(e);
        let wire='M65 -36C112 -48 102 7 89 19Q71 36 58 51';
        pen(wire,'#0f372f',6.1);pen(wire,'#4eac54',3.3);
        flow(wire,116,f((t-lock)*.61),lemon,2);pop()
      }else{
        scatter(lock,d*65,-36,d>0?-.76:-2.38,1.6,6,gold,46,.55);
        for(let i=0;i<5;i++){
          let s=p(lock+.23*i,lock+.6+.23*i),a=.16*sin(t*4+i);
          leaf(d*[86,104,89,97,82][i],-39+i*17,d*(i%2?.87:-.32)+a,10*s,.89)
        }
      }
    }
  }else if(id===16){
    // Temps écoulé autour du sablier et grains qui roulent sur le rebord.
    const z=unit((t-1.25)/4.46);
    if(!front){
      arc(96,-PI*.5,1.5*PI,'#d3914438',5);
      arc(96,-PI*.5,-PI*.5+T*z,'#ffb347',3.14);
      for(let j=0;j<24;j++){
        const a=PI*j/12-PI*.5;
        let x=xy(96,a);
        dot(...x,j%6?2.45:5,j<=z*24?lemon:'#916333',1.25);
        if(j%6===0)dot(...x,2.3,gold)
      }
    }else{
      gleam(...xy(96,-PI*.5+T*z),9*wave(z)**.28,cream,t);
      for(let i=0;i<24;i++){
        const k=f(.54*t+rand(i)),d=i%2?1:-1;
        const x=d*(63+18*rand(i+9)+sin(k*8)*5),y=-74+150*k*k;
        dot(x,y,1.93*wave(k),i%3?cream:gold)
      }
      scatter(5.68,0,74,-1.57,3.9,10,gold,76,.6)
    }
  }else if(id===17){
    if(!front){
      // Une rosace de lobes pousse depuis la paume.
      for(let j=0;j<13;j++){
        const a=-1.46+j*.246,k=p(.78+.083*abs(j-6),2.9+.12*abs(j-6));
        put(0,13,a+.049*sin(3*t+j));alpha(k*.71);
        line(0,0,0,-k*88,'#97d451',1.5);
        leaf(0,-k*(90+7*sin(j*2.7+t)),-.05,19*k,.82,j%4===0);pop()
      }
    }else{
      for(let j=0;j<3;j++){
        const a=-.8+j*.8,v=unit((t-.97-j*.13)/.96);
        gleam(...xy(50+52*v,a-PI*.5),9*wave(v),mint,a);
        scatter(2+j*.18,-27+24*j,-2,-1.3,1.85,8,mint,80,.79)
      }
      for(let j=0;j<7;j++)gleam(...xy(95,j*.41-2.84),p(2.71,3.36)*6.5*(.56+.43*sin(t*4+j*2)),cream,t*.29)
    }
  }else if(id===18){
    // Faisceau de lecture en cinq passages. Le viseur se referme à chaque mesure.
    const scan=p(.28,.85)-.84*p(1.48,2.07)+.76*p(2.63,3.35)-.87*p(4,4.6)+.75*p(5.01,5.63);
    const y=(8+20*(scan*2-1))*.936;
    const pulse=[.85,2.07,3.35,4.6,5.63].reduce((z,b)=>z+wave((t-b+.1)/.48),0);
    if(!front){
      for(let j=0;j<15;j++){
        const Y=j*7-42;
        line(81,Y,87+(j%4?0:6),Y,abs(Y-y)<10?'#ff976b':'#ffefe670',1.7)
      }
      glow(87,y,20,'#ff6633',.31+.46*pulse);
      line(71,y,90,y,'#ff955b',2.5);
    }else{
      const tx=(54+4*(2*scan-1)+3*cos(3.2*t))*.936;
      put(tx,y,.94*t,1-.28*pulse);
      for(let j=0;j<4;j++){c.rotate(.5*PI);line(14,0,20,0,'#ffc386',1.55)}
      pop();
      for(let i=0;i<5;i++){
        let a=PI*.76+.398*i;
        const z=[.85,2.07,3.35,4.6,5.63][i];
        let [x,Y]=xy(95,a);dot(x,Y,4.75,dark,1.1,'#ffbe88');
        put();alpha(p(z,z+.25));
        dot(x,Y,3.37,lemon);gleam(x,Y,8*wave((t-z)/.41),gold);pop()
      }
    }
  }else if(id===19){
    // Au déclenchement le signal part en trois séries d'ondes.
    const hits=[1.83,4.16,5.75];
    if(!front){
      const progress=p(.34,1.83)-.42*p(3.08,3.62)+.42*p(3.64,4.16)-.29*p(4.84,5.33)+.29*p(5.33,5.75);
      for(let i=0;i<30;i++){
        let a=i*T/30-PI*.5,r=i%5?92:98;
        line(...xy(87,a),...xy(r,a),i/30<progress?gold:'#edfff549',i%5?1.7:3)
      }
      gleam(...xy(95,T*progress-PI*.5),5.5,cream,t)
    }else{
      for(let hit of hits){
        for(let d of [-1,1]){
          put(0,0,0,d,1);
          for(let j=0;j<3;j++){
            let q=(t-hit-j*.125)/.61;
            if(q>0&&q<1){
              put();alpha(wave(q));const r=74+43*q;
              arc(r,-.8,-.25,cream,4*(1-q)+.55);pop()
            }
          }pop()
        }
        halo(hit+.05,.69,gold,0,0,69,106)
      }
    }
  }else if(id===20){
    // La poussière est emportée par la brosse, suivie de reflets propres.
    if(!front){
      let z=p(.43,1.37)-p(1.52,2.25)+p(2.36,3.29);
      put();alpha(.7*p(.35,1.09)*(1-p(3.29,4.64)));
      const shape=new Path2D();shape.arc(0,0,98,0,T);c.clip(shape);
      put(175*z-92,0,.24);
      const shine=c.createLinearGradient(-40,0,16,0);
      shine.addColorStop(0,'#b7fbea00');shine.addColorStop(.75,'#b7fbea8b');shine.addColorStop(1,'#b7fbea00');
      path('M-40 133V-133H16V133Z',shine);pop();pop();
      for(let i=0;i<22;i++){
        const a=i*2.4,v=unit((t-2.4*rand(i))/.94);
        dot(...xy(85+v*24,a+.09*v),3.12*(1-v),'#bf894a')
      }
    }else{
      for(let s of [1.37,3.29])scatter(s,35,38,-.46,1.83,9,'#f3d9ae',80,.69);
      for(let j=0;j<12;j++){
        const a=j*PI/6+sin(j)*.08;
        gleam(...xy(84+rand(j)*22,a),(4+rand(j+1)*6)*p(2.91,3.69)*(.5+.5*cos(t*4+j*2.5)),ice,.22)
      }
    }
  }else if(id===26){
    // La rotation du flux dépend de la mise en régime puis de la reprise du rotor.
    const accel=(s,d)=>{let v=unit((t-s)/d);return d*v**3*(1-.5*v)+max(0,t-s-d)};
    const ang=.22*t+2.6*(accel(.33,1.04)-.69*accel(2.7,.73)+.64*accel(3.65,1.02)-.31*accel(5.33,.79));
    for(let j=0;j<6;j++){
      const a=j*PI/3-ang;
      put(0,0,a);
      if(!front){
        pen('M110 32Q100 -39 61 -51','#7cffe258',1.53);
        flow('M110 32Q100 -39 61 -51',106,f(ang*.62+j*.33),mint,2)
      }else{
        let r=f(.31*ang+j*.2);
        leaf(118-45*r,-40*r,.8+8*r,9*wave(r),cos(j+6*r),j%3===0)
      }pop()
    }
  }else if(id===29){
    // Trait du ciseau, limbes jaunis puis verts.
    if(!front){
      halo(1.11,.63,mint,-28,0,10,87,.66);
      let h=p(1.15,2.75);
      for(let j=0;j<6;j++){
        const a=j*.54-2.83,k=82+6*cos(t*3+j);
        leaf(...xy(k,a),a+PI*.5,15*h,.93)
      }
    }else{
      scatter(1.11,-30,1,-1.5,4.38,11,lemon,78,.75);
      for(let i=0;i<3;i++){
        const v=unit((t-1.09-.1*i)/1.57);
        leaf(-25+125*v+5*sin(v*9+i),20*i+80*v*v-41*wave(v),i+v*6,10*wave(v),cos(v*10+i),true)
      }
      gleam(-26,0,13*wave((t-.95)/.31),cream,-.36)
    }
  }else if(id===30){
    // Front de lecture dans le sol et retour des signaux du capteur.
    if(!front){
      for(let j=0;j<3;j++){
        let v=f(max(0,t-1.18)*.58+j/3);
        if(t>1.18){
          put();alpha(p(1.18,1.6)*wave(v));arc(8+98*v,.25,PI-.25,j%2?mint:ice,1.3,0,17);pop()
        }
      }
    }else{
      for(let d of [-1,1]){
        put(0,0,0,d,1);
        const wire='M56 59Q96 51 85 12C63 -46 105 -19 92 -62';
        flow(wire,152,f(max(0,t-1.18)*.73),ice,2);
        for(let i=0;i<4;i++){
          const v=f(t*.44+.23*i);bead(82+8*sin(i+6*v),52-119*v,5*p(1.35,2.3)*wave(v))
        }
        pop()
      }
      for(let a of [2.13,4.36,5.64])scatter(a,0,-59,-1.57,2.15,6,ice,57,.76)
    }
  }else if(id===34){
    // Réception du molosse et fermeture du bouclier.
    const lock=p(1.88,2.48);
    if(!front){
      put(0,0,0,.58+.42*lock);alpha(lock);
      const shell='M0 -102Q30 -80 85 -79L89 -17Q93 63 0 105Q-93 63 -89 -17L-85 -79Q-30 -80 0 -102Z';
      path(shell,'#01915a6a',8.4,dark);pen(shell,gold,5.2);pen(shell,lemon,1.6);
      c.clip(new Path2D(shell));
      put(-132+278*p(2.46,3.39),0,.41);path('M-16 -138H14V138H-16Z','#fff2c64f');pop();pop()
    }else{
      for(let d of [-1,1]){
        scatter(1.94,d*29,68,d>0?-.63:-2.49,1.1,10,gold,75,.73);
        for(let j=0;j<3;j++){
          const v=p(2.32+.14*j,2.45+.16*j);
          put(d*(82-j*13),29+21*j,-.5*d,v*.78);alpha(v);
          dot(0,1,6,'#ffd472',1.1);
          for(let k=-1;k<=1;k++)dot(5.5*k,-8+2*abs(k),2.42,cream,.93);
          pop()
        }
      }
      gleam(0,-101,10*lock*(.68+.32*cos(4*t)),cream,.28)
    }
  }else if(id===35){
    // L'anneau suit la couleur du panier qui vient de recevoir un lot.
    for(let [i,b] of [.74,1.66,2.65,3.78,4.89,6.03].entries()){
      const n=i%3,x=[-49,49,0][n],y=n===2?49:9,z=[gold,mint,'#ff9cf5'][n];
      if(!front){
        glow(x,y,74,z,.71*wave((t-b+.34)/.84));halo(b,.69,z,x,y,27,64,.71)
      }else{
        scatter(b,x,y,-PI*.5,2.6,7,z,56,.61);
        put((n-1)*21,96,0,1);alpha(p(b-.15,b+.05)*(1-p(b+.62,b+.97)));
        dot(0,0,6,z,1.4);dot(-2,-2,1.58,cream);pop()
      }
    }
  }else if(id===37){
    // Bruissement de papillons après la plantation.
    if(!front){
      halo(1.55,.65,'#efca74',0,33,12,107,.36);
      for(let d of [-1,1]){
        put(0,0,0,d,1);
        for(let i=0;i<3;i++) {
          const v=p(1.81+i*.34,2.62+i*.37);
          leaf(62+12*i,62-i*19,.78-.28*i+.1*sin(t*3+i),13*v,.84)
        }
        let v=f(max(0,t-2.72)*.43);
        flow('M50 64C105 38 79 -26 97 -34C121 -45 111 5 80 -24Q68 -39 31 -75',215,v,mint,1.3);
        pop()
      }
      for(let d of [-1,1])scatter(1.54,d*23,26,d>0?-.75:-2.39,1.1,9,gold,66,.61)
    }else{
      for(let j=0;j<3;j++){
        let v=unit((t-2-j*.43)/(2.69+.22*j)),d=j%2?1:-1;
        const x=d*(52+44*v+14*sin(v*8+j)),y=31-115*v+7*cos(v*14);
        put(x,y,d*.39+.13*cos(t*4+j),wave(v)**.58);
        for(let a of [-1,1]){
          put(0,0,0,a*(.55+.41*sin(11*t+j*2)),1);
          path('M0 0C11 -17 15 -1 6 1C13 8 3 12 0 0Z',j===1?gold:ice,1.4);
          dot(6,-3,1.4,cream);pop()
        }
        line(0,-3,0,4,dark,1.9);pop()
      }
    }
  }else if(id===38){
    if(!front){
      // Le train d'ondes dépasse le bord du bassin après l'impact.
      for(let b of [1.32,3.53])for(let i=0;i<3;i++)halo(b+i*.13,.68,ice,0,53,51,116,.27)
    }else{
      for(let j=0;j<10;j++){
        let d=j%2?1:-1,v=f(j*.29+t*.43),x=d*(77+19*sin(v*2.54+j*.137)),y=58-131*v;
        bead(x,y,(2.3+4*rand(j))*wave(v))
      }
      for(let b of [1.32,3.53])for(let d of [-1,1]){
        let v=unit((t-b)/.74);if(v<=0||v>=1)continue;
        put(0,52,0,d,1);
        let r=96*v;
        bead(r,-60*wave(v),5.5*wave(v));
        flow('M0 0Q48 -113 96 0',156,v,ice,1.62);pop()
      }
    }
  }else if(id===41){
    if(!front){
      for(let d of [-1,1]){
        const v=p(d>0?.25:.68,d>0?1.04:1.47);
        for(let j=0;j<4;j++){
          let a=j*.18+1.02;
          put(0,0,0,d,1);alpha(wave(v));arc(81+j*8,PI+a,1.51*PI,'#fff7b2',2);pop()
        }
      }
      halo(2.52,.62,lemon,0,-56,21,77);
      for(let d of [-1,1]){
        put(0,0,0,d,1);
        for(let i=0;i<4;i++){
          let v=p(1.33+i*.15,1.97+i*.2),a=PI*.34-i*.192;
          leaf(...xy(97,a),1.2+a+.08*cos(t*4+i),12*v,.85)
        }
        pop()
      }
    }else{
      for(let d of [-1,1])scatter(2.52,0,-56,-PI*.5+.64*d,1.3,8,gold,68,.77);
      gleam(0,-57,16*wave((t-2.48)/.25),cream,.25);
      for(let i=-1;i<=1;i++)gleam(i*18,-99+6*abs(i),9*wave((t-2.57-.12*abs(i))/.84),lemon,i*.47);
      for(let j=0;j<8;j++){
        let v=unit((t-2.58-j*.08)/1.01),a=-2.84+j*.36;
        const [x,y]=xy(103*sqrt(v),a);
        leaf(x,y-21+48*v*v,a+8*v,9*wave(v),cos(v*7+j),j%2===0)
      }
    }
  }else if(id===42){
    // Circulation d'air dans chaque branche du circuit, puis stabilisation.
    if(!front){
      for(let d of [-1,1]){
        put(0,0,0,d,1);
        const wire='M24 -76Q87 -94 89 -14V29Q89 82 24 83';
        pen(wire,'#002934',9);pen(wire,'#39ad99',4);
        for(let j=0;j<2;j++)flow(wire,246,f(max(0,t-.55)*.76+j*.5),ice,2.9);
        pop()
      }
    }else{
      for(let d of [-1,1]){
        const lock=1.86+.25*d;
        halo(lock,.57,mint,d*43,33,34,58);
        scatter(lock,d*52,46,d>0?-.78:-2.35,1.66,6,ice,67,.53);
        for(let j=0;j<3;j++){
          let v=f(t*.72+j/3);
          gleam(d*(87+6*sin(8*v+j)),52-93*v,p(.45,1.39)*4*wave(v),ice,.12)
        }
      }
    }
  }
  c.restore()
}

return {magie117,temps117};
})();
const {buddy117}=(()=>{
/* Animation du casting. Repère centré sur le personnage, semelles à 250. */
function buddy117(c,id,t,mood='idle',age=0,still=false,side=0){
  id=+id||1;
  c.save();
  c.lineCap=c.lineJoin='round';
  if(id===5||id===13){
    if((id===5)!==!!side)c.scale(-1,1);
    star117(c,id,t,mood,age,still);
    c.restore();return
  }
  if(still){age=1.5;t=1}
  if(side)c.scale(-1,1);
  const {sin,cos,abs,min,max,PI,exp}=Math;
  const clip=x=>max(0,min(1,x)),S=x=>(x=clip(x),x*x*(3-2*x)),rise=(a,b)=>S((age-a)/(b-a)),bump=(a,b)=>sin(PI*clip((age-a)/(b-a)));
  const ink='#201a14',iv='#fff5d5',dark='#0d2021',red='#cc4334',gr='#43a57b',honey='#ffbf42',mint='#84f6c6';
  function at(x=0,y=0,r=0,a=1,b=a){c.save();c.translate(x,y);c.rotate(r);c.scale(a,b)}
  const out=()=>c.restore();
  function paint(p,f,w=2.8,l=ink){if(f){c.fillStyle=f;c.fill(p)}if(w){c.lineWidth=w;c.strokeStyle=l;c.stroke(p)}return p}
  const path=(p,...s)=>paint(new Path2D(p),...s),line=(p,l=ink,w=2.2)=>path(p,null,w,l);
  const oval=(x,y,r,h,f,w=0,l,a=0)=>{let p=new Path2D();p.ellipse(x,y,r,h,a,0,PI*2);return paint(p,f,w,l)};
  const box=(x,y,w,h,r,...s)=>{let p=new Path2D();p.roundRect(x,y,w,h,r);return paint(p,...s)};
  const grad=(y,h,...list)=>{let g=c.createLinearGradient(-8,y,5,h); list.forEach((v,i)=>g.addColorStop(i/(list.length-1),v));return g};
  const gold=grad(-15,20,'#fff690','#e8a12f','#a4551d'),metal=grad(-19,14,'#fff5cd','#afbfc6','#37464c');
  const seed=id*2.39,pace=2.47+.083*(id%10),phase=t*pace+seed,breath=sin(phase),ph=age*(3.25+.15*(id%7));
  const beam=['cheer','win'].includes(mood),down=mood==='hit'||mood==='lose',alert=mood==='tense',play=mood==='play',win=mood==='win',enter=mood==='intro';
  const hit=down?bump(0,.37):0,gloom=down?rise(.08,.51):0;
  const coil=beam||play||enter?bump(.03,.31):0;
  const lift=still?0:(beam?31:play?16:enter?19:0)*bump(.21,.76)+(win?20*bump(1,1.52):0);
  const land=bump(.70,.97)*(beam||play||enter?1:0);
  const high=beam?rise(.2,.52):play||enter?bump(.11,1.74):0;
  const drive=play||enter||beam?bump(.1,1.42):0;
  const dance=[4,7,10,14,15,20,25,26,29,30,36,39,42,45,49].includes(id), strong=[1,8,19,23,27,31,34,40,52].includes(id);
  const twoStep=drive*(dance?sin(ph*2.7+.3*id):strong?-bump(.05,.4):sin(ph*.9));
  const sx=2.1*sin(phase*.53)-10*hit+high*4+twoStep*(dance?10:4),sy=100+(strong?6*twoStep:0)+breath*2.4+7*coil+4*land+11*gloom-lift;
  const swing=.035*sin(phase*.57)+.1*coil-.095*high-.18*hit+.12*gloom;
  const tilt=play?.1*sin(ph)*bump(.2,2.1):0;
  const pal=[[ '#f1eb73','#c9c943','#93a129','#617020'],['#cde176','#adbf41','#728826','#3d5d26'],['#efd766','#c5b641','#9c952a','#576420'],['#deec87','#b4c42c','#729d38','#43732c'],['#e3df5e','#b3bf36','#849828','#496920']];
  const skin=grad(-75,84,...(id===1?['#ecb859','#b56c25','#643714']:id===18?['#af9770','#7e674b','#433c35']:pal[id%5]));
  const jacket=({2:'#b84245',3:'#802d68',4:'#752960',6:iv,7:'#e34e38',10:'#22765c',22:iv,24:'#bf7950',31:'#775748',34:'#a97533',37:'#ddd4ba',40:'#443435',42:'#ff9123',45:'#b58655',47:'#212d36'})[id];
  const word=(v,x,y,z,f)=>{c.fillStyle=f;c.textAlign='center';c.textBaseline='middle';c.font='800 '+z+'px Baloo,system-ui';c.fillText(v,x,y)};
  function leaf(x,y,ang,s,tone='#609533'){
    at(x,y,ang,s);path('M0 0Q-10 -4 -10 -15L-6 -13L-8 -25L-5 -23L0 -37L5 -23L8 -25L6 -13L10 -15Q10 -4 0 0',tone,2);line('M0 0V-26',ink,1.4);out()
  }
  function shoe(d){
    const L=lift*(d<0?.64:.2),x=d*(31+(id%3)*3)+L*d*.38,y=235-lift-L;
    const k='M'+(sx+d*19)+' '+(sy+56)+'Q'+(x+d*(12*coil+L*.52+5*land))+' '+(y-31)+' '+x+' '+(y-3);
    line(k,ink,13);line(k,'#54482e',2);
    at(x,y,d*(.07+.008*L),d,1);
    oval(6,7,30,8,'#b5762b',3);
    path('M-18 2Q-17 -18 -3 -20Q9 -22 13 -14C29 -21 44 2 31 6Q10 14 -14 8Z',grad(-20,11,'#ffec93','#d69c36','#b37420'),3);
    oval(19,-8,6,3,'#fff1a8');oval(-3,-16,15,7,'#e5af44',2.4);oval(-3,-18,8,2,ink);out()
  }
  shoe(-1);shoe(1);
  at(sx,sy,swing+tilt+twoStep*(dance?.165:strong?.06:.11),1+.034*land+.041*sin(seed),1-.045*coil+.042*cos(seed));
  if(id===2)path('M-38 20Q-103 29 -94 105Q-61 80 -25 83Z',red);
  for(let n=0;n<17;n++){const q=n*PI*2/17;leaf(51*sin(q),-66*cos(q)+9,q+.05*sin(phase+n),.6+.22*sin(n*76+seed),'#699137')}
  const body='M-11 -79Q0 -96 15 -85Q36 -89 37 -63Q58 -62 51 -43Q70 -37 59 -16Q75 -7 63 13Q75 29 59 40Q61 63 39 61Q33 78 17 74Q5 90 -10 78Q-31 86 -35 67Q-54 70 -52 52Q-74 46 -61 24Q-81 9 -62 -6Q-75 -25 -51 -34Q-58 -54 -36 -55Q-36 -76 -11 -79Z';
  path(body,skin,3.8);
  line('M-47 -27Q-56 -32 -51 -41M-39 -39Q-44 -52 -32 -51M-22 -63Q-21 -71 -14 -69M-6 -78Q1 -86 9 -78M-58 -11Q-66 -21 -56 -25M-56 13Q-68 5 -59 -3','#fbef81',3.3);
  line('M-56 27Q-61 39 -44 39M-48 47Q-40 61 -26 58M52 32Q53 41 41 41M50 -24Q57 -22 54 -15','#6d6920',3.4);
  for(let n=0;n<20;n++){let q=n*2.4;oval(49*cos(q),63*sin(q),1.5,.9,n%3?'#3b3e1959':'#fff79f',0,ink,q)}
  if(jacket){
    path('M-54 25Q-31 59 0 48Q40 52 54 28L53 72Q7 91 -49 76Z',jacket);
    path('M-26 44L-2 53L24 42L6 63L-3 54L-13 65Z',iv,2);for(let n=0;n<2;n++)oval(0,63+n*9,2,2,honey,1)
  }
  if([10,25,34,42].includes(id)){
    path('M-58 34Q-9 68 56 34L56 45Q7 75 -58 47L-84 64L-81 52L-88 42Z',id===42?'#f8882b':red);
  }
  if([4,7,11,40].includes(id))path('M0 56Q-30 32 -20 68L0 56Q28 79 21 41Z',id===7?iv:'#bf3443');
  if(id===9)path('M-48 -35L-6 -32Q54 -42 56 -26Q58 13 32 12L4 2Q-11 20 -41 5Z','#6c2766');
  if(id===1)for(let k=-3;k<=3;k++)for(let n=0;n<3;n++)leaf(k*13,-54+abs(k)*3,k*.43+n*.39-.39,.84+.23*cos(seed+k+n),n===1?'#a1bb36':'#628c33');
  const blink=still?0:Math.pow(max(0,cos(phase*.85)),96),sleep=id===28&&!high;
  for(let k of [-1,1]){
    at(5+k*23,-13+k*2,0);
    const open=(1-blink*.995)*(1-.98*hit)*(sleep?.002:1);
    if(open<.14||beam&&age<.8)line('M-14 -1Q0 '+(sleep?13:-16)+' 14 -1',ink,4.2);
    else{
      const p=oval(0,0,15,20.5*open,iv,3.3);
      at();c.clip(p);at(4+3*sin(phase*.83)+2*high,3+gloom*5-high*3,0,1,open);
      path('M-2 -19C11 -20 16 -9 12 7Q9 23 -4 19Q-19 14 -10 -18L-1 -5Z',ink,0);oval(2,-11,2.2,3.3,iv);out();out()
    }
    at(-1,-27-high*4+gloom*6,k*(alert||play?-.48:gloom?.43:.1));path('M-14 3Q0 -12 14 2Q-3 -5 -14 6Z',ink,1.7);out();out()
  }
  path('M-2 6Q4 -8 14 4Q18 11 4 11Q-1 10 -2 6','#c3bd46',2.3);
  if(hit||alert)oval(6,26,6,alert?6:11,ink,1);
  else if(gloom>.1)line('M-10 30Q4 14 23 28',ink,3.5);
  else if(sleep)line('M-6 23Q6 28 15 22',ink,3);
  else{at(4,17,0,1,beam||play?1:.74+.09*breath);path('M-25 -2Q-5 8 25 -2Q3 41 -25 -2',ink,2.8);path('M-12 10Q-4 5 10 13Q1 19 -12 10','#ec6657',0);line('M-29 0L-23 -6M22 -6L28 0',ink,2);out()}
  if([8,14,32,49].includes(id))path('M-53 -38Q-8 -55 54 -40L54 -52Q0 -71 -49 -53Z',id===8?red:iv);
  if([4,10,15,28,47].includes(id)){
    at(0,-48,.053*sin(phase));
    if(id===47){box(-34,-43,68,34,7,dark);box(-32,-22,64,14,1,red);oval(0,-5,57,7,dark,3)}
    else if(id===10){oval(0,-14,48,28,'#bb8037',3);oval(-22,-7,44,8,'#965326',3)}
    else if(id===28){path('M-46 -3Q-7 -91 64 -26L78 3Q13 -26 44 1Z','#445ea5');oval(78,2,13,13,iv,3);box(-51,-14,98,19,8,iv)}
    else for(let j of [-1,0,1]){at(j*22,0,j*.63);path('M-25 0Q-24 -60 24 -41Q37 -36 38 -15Q20 -39 24 -1Z',j===0?'#69397a':'#396b40',3);oval(38,-16,7,7,honey,2);out()}
    out()
  }
  if(id===6)oval(0,-4,73,81,'#7ebeff26',4,iv);
  // Traits de chaque famille, l'inclinaison suit le mouvement du crâne.
  function flore(x,y,r,f,rot=0){
    at(x,y,rot+.15*breath,r);
    for(let i=0;i<5;i++){c.rotate(2*PI/5);oval(0,-8,5.6,8.6,f,1.3,ink)}
    oval(0,0,6,6,honey,2);out()
  }
  function foulard(y,a,b){
    at(0,y);
    path('M-51 -7Q-12 9 50 -11L53 5Q-4 22 -53 9Z',a,2.4);
    at(-48,0,.24*sin(phase+.3));
    path('M3 0L-25 -9L-17 2L-30 15Q-10 15 3 4',b,2.4);
    oval(0,0,9,7,a,2);out();out()
  }
  const sprig=[11,12,17,20,26,29,30,35,36,39,43,44,51];
  if(sprig.includes(id)){
    const col=({11:'#b93b4a',12:'#faab62',17:red,20:'#fa4055',26:'#f68d9c',29:honey,30:'#ffe445',35:'#ffc34a',36:'#ff8d19',39:'#b15eba',43:'#32b4ac',44:'#ee434e',51:'#69a239'})[id];
    at(-24,-62,breath*.051);
    leaf(-1,4,-1+.05*breath,.69);leaf(4,4,.34,.66);
    if(id===39||id===43||id===44){flore(-11,6,.83,col);flore(8,4,.68,iv)}
    else if(id===20||id===11||id===36){
      for(let d of [-1,1]){oval(d*7,4+4*d,8,id===11?8:11,col,2);oval(d*7-2,1+4*d,2,3,iv)}
    }else if(id===26){for(let d of [-1,1,0])oval(d*10,d?3:-7,11,11,d<0?'#99dfa0':d?col:iv,2)}
    else if(id===17)oval(0,4,11,11,iv,2);
    else for(let j=0;j<3;j++)oval(j*9-10,j===1?-6:3,4,9,col,1.8,ink,j*.55-.59);
    out();
  }
  if([2,3,6,9,16,19,21,23,27,31,37,41,46,48,50].includes(id)){
    const col=[gold,'#46afa0','#d68542','#b65b83'][id%4];
    at(0,-65,.02*sin(phase));
    if(id===3||id===16||id===50||id===23){
      path('M-47 15L-32 4Q-22 -26 22 -24L44 -19Q28 -17 22 -6L40 12Q0 3 -47 15Z',id===3?'#713875':id===23?'#435369':'#2e5e9d',3);
      path('M-44 10Q-4 -1 42 9L46 16Q0 6 -51 20Z',gold,2);
      for(let j=-1;j<2;j++){at(j*16,-4-j*5,.3,.38);path('M0 -14L5 -4L13 0L5 3L0 14L-5 3L-14 0L-4 -4Z',iv,1);out()}
    }else if(id===19||id===27){
      path('M-34 11L-42 -3C-61 -17 -45 -38 -24 -34Q0 -63 24 -34C48 -39 61 -12 40 -1L31 12Z',iv,3);
      line('M-24 -34Q-28 -23 -23 -17M23 -34Q16 -23 20 -14','#cdac75',2);
      box(-36,3,72,13,4,'#fff2c6',2.4)
    }else if(id===37||id===41){box(-42,2,84,12,3,iv);oval(-6,5,14,14,metal,2.6);oval(-6,5,6,6,iv,1.5)}
    else if(id===31||id===46||id===48){
      path('M-45 8Q0 -25 44 3L39 13Q0 -3 -46 15Z',col);
      for(let j of [-1,1]){oval(j*16,6,14,13,metal,3);oval(j*16,6,9,9,'#52bcca',2);line('M'+(j*16-4)+' 7l7 -6',iv,2)}
    }else if(id===9||id===2){
      for(let j of [-1,0,1])leaf(-1,13,j*.7,.91-j*.05,id===9?'#9d67a8':'#3e8039');
    }else if(id===21){path('M-50 13Q0 -56 47 7Q76 16 24 22L2 12Z','#f4b73d');line('M0 -16L3 10',ink,2)}
    out()
  }
  if([7,20,39].includes(id))for(let j=-2;j<=2;j++)flore(j*18,53-abs(j)*4,.65,j%2?'#ec6285':iv);
  if([3,16,21,25,30,33,38,44,48,50,52].includes(id))foulard(53,id===44?red:id===33?iv:['#c96035','#774898','#32957d','#3671a7'][id%4],honey);
  if([16,21,31,38,40,41,46,48].includes(id)){
    for(let k of [-1,1]){oval(5+k*23,-12+k*2,20,22,'#bbf5ff1a',2.9);line('M'+(-7+23*k)+' -17l6 -8',iv,2)}
    line('M2 -17Q5 -20 9 -17')
  }
  if([9,17,20,26,36,39,44].includes(id))for(let k of [-1,1]){
    oval(4+36*k,9,8,4,'#e58453ac',0,ink,-.2*k);
    for(let z=0;z<3;z++)line('M'+(k*36+z*4)+' 11l2 -4','#763424',1)
  }
  if(id===17){oval(5,6,12,10,red,2);oval(2,2,3,2,iv)}
  if(id===22||id===18){for(let u=-2;u<=2;u++)flore(19*u,-63+u*u*4,.83,id===22?iv:'#544461')}
  if([8,14,24,32,34,49,52].includes(id)){
    const col=id===24?'#99602c':id===34?'#804534':id===52?red:id===32?'#fabe24':'#1c8878';
    if([24,34,52].includes(id)){path('M-48 -49Q-49 -76 -4 -86Q44 -93 51 -52L66 -45Q75 -35 12 -46Q-12 -54 -48 -45Z',col);oval(9,-67,8,8,iv,2)}
    else{at(-35,-44,0,.64);oval(0,0,13,13,col,2);path('M0 -11L-8 1H-2L-4 12L9 -2H3L5 -11Z',iv,1);out()}
  }
  if(id===33)path('M-22 -69Q-8 -93 12 -76Q-1 -63 12 -44Q-9 -52 -22 -69Z',iv);
  if(id===45){for(let j=-1;j<2;j++)leaf(j*16,47,j*.6+PI,.96,'#bc873c')}
  if(id===42||id===25){
    for(let k of [-1,1]){at(k*58,-7+.9*breath,k*.16);oval(0,0,13,26,dark,3);oval(2*k,1,9,20,id===42?honey:'#dc7246',2);out()}
    line('M-58 -18Q-54 -96 3 -87Q57 -84 58 -18',dark,6)
  }
  const v=sin(phase*1.6);
  const raise=high*54-17*gloom+play*8*sin(ph);
  const handY=43-raise+4*v-(strong?14:7)*drive+twoStep*5;
  for(const k of [-1,1]){
    const hold=k===1,special=[8,31,45,46].includes(id), yy=hold?handY-(id%4)*5:special?handY:51+9*sin(phase*1.29)-high*57;
    const xx=k*(75+4*cos(phase+k)+3*gloom+5*twoStep);
    const arm='M'+(k*44)+' 38Q'+k*75+' '+(79-raise*.57)+' '+xx+' '+yy;
    line(arm,ink,13);line(arm,'#4e4733',2);
    at(xx,yy,k*(.17*sin(phase*1.5)+.1*high));
    if(hold)prop();
    oval(0,4,14,15,iv,2.7);oval(-8*k,-3,7,10,iv,2,ink,.5*k);
    for(let i=0;i<3;i++){oval(k*(8-i*1.2),-4+i*6,7.8,4.5,iv,1.7)}
    if(!hold&&high>.2){at(-3,-6,.16*sin(ph*6));box(-5,-19,10,24,5,iv,2.5);out()}
    out()
  }
  out();c.restore();
  function prop(){
    const a=sin(t*(2+id%7*.16)+id),b=sin(phase*1.72),pop=high+abs(a)*.25;
    at(0,-29-(id===17?5*a:0),.12*a+twoStep*(dance?.43:strong?-.22:.26),.91); // L’objet est fixé au poignet. Les pièces mobiles suivent leur propre phase.
    line('M0 5L0 33',ink,5);
    function gem(x,y,r,f){oval(x,y,r,r,f,2.4);oval(x-r*.31,y-r*.42,.23*r,.14*r,'#fffada',0,ink,-.5)}
    function flower(x,y,r,f){at(x,y,a*.3,r);for(let n=0;n<6;n++){c.rotate(PI/3);oval(0,-10,5.9,8,f,1.3)}gem(0,0,6,honey);out()}
    function star(x,y,r,f){at(x,y,t*.32,r);path('M0 -21L6 -7L22 -6L11 5L14 21L0 14L-14 21L-11 5L-22 -6L-6 -7Z',f,2);out()}
    function ribbon(){box(-27,-19,54,46,5,id===12?iv:'#109788');box(-30,-20,60,11,3,id===12?iv:mint);box(-5,-21,10,48,1,red,1.5);path('M0 -20C-43 -17 -19 -56 0 -20C42 -18 19 -56 0 -20Z',red)}
    function fruit(f,r=19){leaf(0,-13,.8,.58);oval(0,1,r*.88,r,f,2.6);oval(-6,-6,3,7,'#fff6b8',0,ink,.5)}
    function pot(){path('M-25 -5H25L18 24H-17Z','#b65529');box(-28,-7,56,10,2,'#ee8944');for(let i=-1;i<=1;i++)leaf(4*i,-8,i*.84+a*.21,.93)}
    switch(id){
     case 1:gem(0,0,25,'#4ba9ce');path('M-19 -13L-7 -19L4 -11L-12 -4L-6 7L-15 9Z M7 0L22 4L11 17Z',gr,1);break;
     case 2:for(let i=0;i<8;i++){c.rotate(PI/4);line('M0 0L0 -29',iv,2);for(let j of [9,17,26])line('M0 -'+j+'l'+j*.7+' '+j*.3,iv,1.7)}break;
     case 3:case 9:case 23:case 32:
       if(id===23){box(-6,-54,12,65,6,'#68eaff',2);box(-2,-51,4,58,2,iv,0);box(-9,-1,18,30,4,metal);break}
       if(id===3){gem(0,0,18,'#ff912a');star(0,0,.81,iv)}
       for(let j=0;j<3;j++){at((j-1)*17,-12*sin(t*4+j),.27*j,.7);path('M-6 -30L-17 3H-4L-12 30L15 -7H3L15 -30Z',id===9?mint:honey,2);out()}break;
     case 4:oval(-4,6,23,18,gold,3);at(0,1,.62);box(-5,-42,10,47,2,'#a87545');line('M0 -41V11',iv,1);out();gem(-3,6,7,dark);break;
     case 6:case 26:
       if(id===6){box(-15,-27,30,44,12,'#fc7562');line('M-8 -15V1',iv,3)}
       else{path('M-19 -5L0 30L22 -5Z',honey);for(let k=0;k<3;k++)gem(k===2?0:k*19-10,k===2?-24:-7,15,['#ec9aa4',mint,iv][k])}break;
     case 7:case 20:case 39:
       path('M-30 -4H30L21 23H-22Z',gold);for(let i=-2;i<=2;i++){if(id===20){at(i*10,-12+abs(i)*4,0,.63);fruit(red,13);out()}else flower(i*11,-11+6*sin(phase+i),.63,id===7?iv:'#ee86ac')}break;
     case 8:box(-33,-4,68,9,3,metal);for(let k of [-1,1]){box(k*23-5,-23,10,46,4,dark);box(k*14-4,-29,8,58,4,metal)}break;
     case 10:case 51:leaf(0,17,a*.3,1.17);leaf(0,17,-1,1);leaf(0,17,1,1);if(id===51)pot();break;
     case 11:path('M-17 -23L-19 2Q-14 21 0 17Q21 17 19 -6L17 -23Z',iv);path('M-16 -8Q0 -5 16 -9Q16 14 0 14Q-15 14 -16 -8','#a4395b',0);break;
     case 12:case 43:ribbon();break;
     case 14:case 15:at(0,0,.63);oval(0,0,17,49,id===14?'#f7b348':'#874690',3);box(-4,-43,8,86,3,iv,1.4);out();break;
     case 16:gem(0,0,23,'#2d769c');at(0,0,phase);oval(0,0,31,9,null,3,honey);gem(29,0,6,iv);out();break;
     case 17:line('M0 26Q-11 0 0 -18',iv,2);oval(4,-35,20,25,red,3);oval(-3,-44,4,8,iv);break;
     case 18:case 22:case 44:flower(0,-4,1.28,id===44?red:iv);if(id===44)path('M0 -5C-21 -23 -27 1 0 19C27 1 21 -23 0 -5Z',red,2);break;
     case 19:case 24:box(-20,-14,40,34,5,id===24?iv:'#c06625');oval(0,-15,20,6,'#722616',2);for(let i=0;i<2;i++){at(-8+i*12,-21-abs(5*a));line('M0 0Q-7 -8 0 -15T0 -31',iv,2.7);out()}break;
     case 21:case 48:box(-23,-24,46,51,2,iv);for(let i=0;i<3;i++)line('M-15 '+(i*10-13)+'h28','#916436',2);if(id===48)star(8,10,.5,honey);break;
     case 25:case 42:box(-30,-14,60,39,3,metal);box(-15,-25,30,11,3,null,3);for(let x of [-15,15])gem(x,5,10+pop*1.4,dark);break;
     case 27:box(-17,-12,34,36,4,honey);box(-18,-18,36,9,2,red);path('M-9 -5H10L7 12H-6Z',iv,1.8);break;
     case 28:case 50:oval(0,-4,22,22,'#316a9c',3);oval(6,-6,11,14,iv);star(-10,-8,.42,honey);if(id===50)for(let k=-1;k<=1;k++)leaf(k*11,21,.3*k+PI,.49);break;
     case 29:fruit('#eebe39',23);for(let i=-1;i<=1;i++)leaf(0,-16,i*.69,.75);for(let i=0;i<3;i++)line('M-13 '+(i*7-8)+'l20 9','#a66026',1.8);break;
     case 30:case 36:fruit(id===30?'#ffe75a':'#ffa434',22);if(id===36){for(let k of [-1,1])gem(k*23,-21-abs(19*sin(phase+k)),9,'#ff935a')}break;
     case 31:line('M-27 -12H27M0 -12V16M-14 16H14',ink,4);for(let k of [-1,1]){at(k*23,b*k*4);line('M-10 6L0 -12L10 6');path('M-13 6H13Q0 24 -13 6Z',gold);out()}break;
     case 33:path('M0 26C-3 -14 46 -18 14 -32C-15 -43 -32 -12 0 26',dark);line('M0 20Q-21 -34 17 -29',iv,6);break;
     case 34:case 38:pot();if(id===34)box(-31,5,62,8,2,iv,1);break;
     case 35:path('M-28 3L22 -20L28 21H-28Z','#ffe16b');for(let i of [-15,1,14])oval(i,i===14?-4:11,4,4,'#c28730');break;
     case 37:oval(0,-9,20,20,'#afe9d0b0',5,'#c0852d');line('M-13 -10Q-9 -20 2 -21',iv,3);break;
     case 40:box(-26,-13,52,36,4,'#814023');box(-13,-23,26,10,2,null,4);box(-4,-6,8,12,2,honey);break;
     case 41:box(-22,-29,44,54,2,iv);box(-10,-32,20,9,2,metal);line('M-15 4L-4 12L15 -9',gr,5);break;
     case 45:case 49:at(0,0,.36);path('M-2 28Q-4 -21 -16 -35H17Q4 -21 3 28Z',gold);oval(0,-35,17,6,'#572b1f',2);out();break;
     case 46:box(-28,-26,56,50,2,gold);for(let j=-1;j<=1;j++){line('M-22 '+j*13+'h44');for(let i=-1;i<=1;i++)gem(9*sin(phase+j)+i*9,j*13,5,j?red:iv)}break;
     case 47:box(-19,-18,38,33,3,dark);box(-26,-19,52,9,2,ink);star(0,-28-9*a,.7,honey);break;
     case 52:box(-20,-24,40,44,7,red);box(-13,-18,26,15,2,iv);line('M18 -9Q39 -3 26 19',dark,5);break;
     default:star(0,-3,1.23,honey)
    }
    out()
  }
}

return {buddy117};
})();
const {scene117}=(()=>{
/* Arène V11.7 · Les scènes utilisent exclusivement une rencontre déjà arbitrée.
   Les deux galeries ne sont accessibles que dans la visionneuse privée. */
function scene117(c,w,h,env,clip,t,still,KQ){
 const {kind,id,at,side,length}=clip;
 if(!['intro','botte','powers','scores','end','gallery117','cast117'].includes(kind))return false;
 const {names,m,images}=env,actors=[m.a,m.b],e=m.log[Math.max(at,0)],both=side==='both',j=side===1?1:0;
 const {PI,sin,cos,min,max,exp,abs,round}=Math;
 const q=v=>max(0,min(1,v)),smooth=v=>(v=q(v),v*v*(3-2*v)),out=v=>1-(1-q(v))**3,pop=v=>1+(q(v)-1)**2*(3.46*q(v)-1);
 const sec=still?length*.00084:t/1000,u=sec*1000/length,clock=still?2:(env.clock||0)/1000,p=(a,b)=>q((sec-a)/(b-a)),r=(a,b)=>smooth(p(a,b)),wave=(a,b)=>sin(PI*p(a,b));
 const wide=w>h*1.14,W=402,H=814,unit=min(w/(wide?840:W),h/(wide?455:H));
 const ink='#031e24',gold='#ffd46c',iv='#fff4d6',mint='#75f4c9',peach='#ffb385',sky='#a2e8ff',frost='#c9e6d9';
 const trim=[mint,peach],base=['#0a6655','#973f26'],lite=['#16896c','#b95331'],deep=['#053f3d','#64271e'];
 const dark='#041e24',tau=PI*2;
 c.save();c.lineJoin=c.lineCap='round';
 const save=(x=0,y=0,a=0,s=1,z=s)=>{c.save();c.translate(x,y);c.rotate(a);c.scale(s,z)},end=()=>c.restore(),alpha=x=>{c.globalAlpha*=q(x)};
 const group=(n=0)=>{save(w/2,h/2,0,unit);if(wide)c.translate(n?7:-409,-227.5);else c.translate(-W/2,-H/2)};
 function shape(a,f,z=0,k=ink){if(f){c.fillStyle=f;c.fill(a)}if(z){c.lineWidth=z;c.strokeStyle=k;c.stroke(a)}return a}
 const path=(p,...s)=>shape(new Path2D(p),...s),line=(p,k,z)=>path(p,null,z,k);
 function box(x,y,a,b,r,...s){let P=new Path2D();P.roundRect(x,y,a,b,r);return shape(P,...s)}
 function oval(x,y,a,b,...s){let P=new Path2D();P.ellipse(x,y,max(.01,a),max(.01,b),0,0,tau);return shape(P,...s)}
 function grad(y,Y,...f){let g=c.createLinearGradient(0,y,0,Y);f.forEach((v,i)=>g.addColorStop(i/(f.length-1),v));return g}
 function glow(x,y,r,f,s=1){if(r<.1)return;save(x,y,0,1,s);let g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,f);g.addColorStop(1,f.slice(0,7)+'00');c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);end()}
 function txt(s,x,y,size,fill=iv,mx=372,sw=0,f='Baloo'){
   c.font=(f==='S'?700:800)+' '+size+'px '+f+',system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
   if(sw){c.strokeStyle=dark;c.lineWidth=sw;c.strokeText(s,x,y+1,mx)}
   c.fillStyle=fill;c.fillText(s,x,y,mx)
 }
 const small=(v,x,y,z=15,f=frost,b=366,sw=2.5)=>txt(v,x,y,z,f,b,sw,'S');
 function star(x,y,z,f=gold,d=0){if(z<.1)return;save(x,y,d,z);path('M0 -1Q.1 -.13 .8 0Q.1 .13 0 1Q-.1 .13 -.8 0Q-.1 -.13 0 -1Z',f);end()}
 function blast(x,y,k,d,f=gold,n=14){
  if(k<=0||k>=1)return;
  save();alpha(sin(PI*k)**.53);
  for(let i=0;i<n;i++){let a=2.4*i-.7,dx=d*(.57+.39*abs(sin(i+5)))*out(k);star(x+dx*cos(a),y+dx*sin(a)+13*k*k,(4+2.6*cos(i))*(1-.45*k),i%3?f:iv,i+k*2)}
  end()
 }
 function plaque(x,y,a,b,f,s=gold,l=12){
  box(x-a/2-1,y-b/2+3,a+2,b+2,l,'#021317bc',2,ink);
  box(x-a/2,y-b/2,a,b,l,f,1.8,s);
  box(x-a/2+3,y-b/2+3,a-6,b-6,max(1,l-2),null,.8,'#fffac138')
 }
 function badge(s,y,col=gold,wd=280){
  save(201,y);const a=wd/2;
  path('M-'+a+' 0l11 -17h'+(wd-22)+'l11 17l-11 17h-'+(wd-22)+'Z','#07282cf2',1.25,col);
  for(let d of [-1,1])star(d*(a-19),0,5+.9*sin(clock*4),col);
  small(s,0,.4,13,col,wd-58,0);end()
 }
 function tag(x,y,s,k,width=166){
  const a=width*.5;
  save(x,y);
  for(let d of [-1,1]){save(d*(a-2),4,0,d,1);path('M-8 -12H13L8 3L13 18H-11Z',deep[k],1.6);end()}
  plaque(0,0,width,42,grad(-21,21,lite[k],deep[k]),trim[k],9);txt(s,0,1.3,20,iv,width-17,2.4);end()
 }
 function para(value,y,size,maxWidth,fill=iv){
   const lines=[];let s='';c.font='700 '+size+'px S,system-ui,sans-serif';
   for(const v of value.split(' ')){const next=s?s+' '+v:v;if(s&&c.measureText(next).width>maxWidth){lines.push(s);s=v}else s=next}
   if(s)lines.push(s);
   lines.forEach((ss,i)=>small(ss,201,y+(i-(lines.length-1)/2)*(size+5),size,fill,maxWidth,0))
 }
 function background(){
   const img=images.table;
   if(img?.naturalWidth){let s=max(w/img.naturalWidth,h/img.naturalHeight)*1.045;const X=img.naturalWidth*s,Y=img.naturalHeight*s;
    c.drawImage(img,(w-X)*(.5+.019*cos(sec*.8)),(h-Y)*.48,X,Y)}
   c.fillStyle=grad(0,h,'#031c27f5','#062729ac','#04262dd4','#02191efb');c.fillRect(0,0,w,h);
   save(w/2,h/2,0,unit);const a=w/unit,b=h/unit;
   for(let k=0;k<4;k++){
    const d=k%2?1:-1,x=d*(k>1?.23:.475)*a;
    save(x,-b*.51,d*(k>1?.035:.28)+.095*sin(.95*sec+k));
    const l=b*(k>1?.86:1.04),span=a*(k>1?.14:.24);
    path('M-7 0H7L'+span+' '+l+'H-'+span+'Z',grad(0,l,k%2?'#ffcd701c':'#47e9be26','#fff5b900'));
    glow(0,0,56,k%2?'#ffd86585':'#bdf9ff8a');end()
   }
   for(let i=0;i<48;i++){
    const x=sin(i*18.31)*a*.49+7*sin(sec*.93+i),y=b*(.5-((i*.617+clock*(.019+.004*(i%4)))%1));
    save(x,y);alpha(.38+.31*cos(i*27+.9*sec));oval(0,0,1.5,1.5,iv);
    if(i%4===0)star(0,0,4.2,gold,clock*.35);end()
   }
   end()
 }
 function stand(x,y,a,k){
   save(x,y);
   glow(0,-37,a*1.43,k?'#ffae4338':'#4df5bd45');
   oval(0,6,a+2,a*.2,'#02191d',2.2);
   oval(0,3,a,a*.19,'#9b6829',1.7);
   oval(0,-1,a,a*.19,grad(-19,15,deep[k],ink),2.3,gold);oval(0,-1,a*.889,a*.143,null,1.1,trim[k]);end()
 }
 function actor(id,k,x,y,z,mood,age=sec){
   save(x,y,0,z);oval(0,0,83,10,'#000f1490');c.translate(0,-250);
   buddy117(c,id,clock,mood,max(0,age),still,k);end()
 }
 function head(y,s,mini){
   badge(mini,y,gold,288);
   txt(s,201,y+55,35,iv,368,6)
 }
 function intro(){
   group(0);
   const upper=wide?77:62;
   badge('CHAMPIONNAT',upper,gold,217);
   const yy=upper+(wide?77:66);
   save(201,yy-14*(1-out(p(0,.39))),-.033,1+.03*wave(.14,.68));
   txt('Duel du jour',0,4,50,'#ab6821',360,8);txt('Duel du jour',0,0,50,iv,360,3);end();
   const yy2=wide?225:189;
   small(env.date||'KANAB QUEST',201,yy2,15,gold);
   if(wide)end();
   if(wide)group(1);
   const y=wide?320:485;
   for(let k=0;k<2;k++){
    const x=k?299:103,d=k?1:-1,a=out(p(.05+k*.13,.68+k*.13));
    glow(x,y-118,138,k?'#ff6a3b69':'#13efbb61');
    stand(x,y,92,k);
    const age=sec-k*.14;
    actor(actors[k].buddie,k,x+d*13*(1-a),y-6-9*sin(PI*a),.833+.035*wave(.2,.7),'intro',age);
    blast(x,y-7,p(.55+.16*k,1.16+.16*k),59,trim[k]);
    save(0,13*(1-out(p(.48,.98))));alpha(.83+.17*r(.4,.83));tag(x,y+47,names[k],k,156);end()
   }
   const z=pop(p(.67,1.10));
   if(z>.01){
    save(201,y-53,-.115,z);
    glow(0,0,59,'#ffb03db8');path('M-4 -46L-20 1L-5 0L-10 42L19 -7L5 -6L21 -46Z','#f9b031',2.5);
    txt('VS',0,0,32,iv,56,6);end();blast(201,y-53,p(.82,1.51),64,gold)
   }
   if(wide){end();group(0)}
   const b=wide?321:665;
   save(0,25*(1-out(p(.04,.61))));alpha(.87+.13*r(.04,.61));
   plaque(201,b,352,107,'#062b2eea','#b79055',16);
   txt('6 étapes  ·  4 critères',201,b-20,25,gold,326);
   small('Mêmes dés, placements différents.',201,b+18,15,iv,326,0);
   end();end()
 }
 function art(id,x,y,wd,s,tilt){
   save(x,y,tilt,s);const a=wd/2,b=wd*.75;
   box(-a-1,-b+5,2*a+2,2*b+2,wd*.09,'#001c20ad',3);
   const p=box(-a,-b,2*a,2*b,wd*.08,base[0],3.7,gold);
   save();c.clip(p);
   const img=images.cards[id];
   if(img?.naturalWidth)c.drawImage(img,-a,-b,2*a,2*b);else star(0,0,a*.6,gold);
   const g=c.createLinearGradient(-wd,0,0,0);
   g.addColorStop(.15,'#fff3b800');g.addColorStop(.5,'#fffedea0');g.addColorStop(.77,'#fff6b100');
   c.translate(5*wd*r(.18,1.04)-wd,0);c.rotate(.32);c.fillStyle=g;c.fillRect(-wd,-wd,wd,wd*2);end();
   box(-a,-b,2*a,2*b,wd*.08,null,1.6,'#ffeeb5');end()
 }
 function fxDisk(k,x,y,rr,progress){
   save(x,y,0,rr/110);
   const tint=['#127a67','#ae572f','#126da6','#a44153','#a36a1e','#325994'][at];
   glow(0,0,160,tint+'da');
   save(0,0,clock*.089);for(let n=0;n<21;n++){
     c.rotate(tau/21);path('M-4 0L-9 138H4L5 0Z',grad(36,137,'#fffbb720','#fff5b400'))
   }end();
   oval(0,0,110,110,grad(-100,105,iv,'#b55d19',gold,'#a85b1e',iv),3.7);
   oval(0,0,105,105,ink,1,gold);
   oval(0,0,100,100,grad(-100,103,tint,'#0b383e','#052429'),.9,'#ddb371');
   for(let i=0;i<40;i++){const a=i*tau/40+sec*.23;oval(cos(a)*105,sin(a)*105,i%5?1:2.9,i%5?1:2.9,i%5?'#dfb066':trim[k])}
   save(0,0,0,.962+.024*wave(.18,.98));
   magie117(c,id,progress,'back',still);
   KqBottes11.dessiner(c,id,temps117(id,progress));
   magie117(c,id,progress,'front',still);
   end();end()
 }

 function sparks(X,Y,x,y,power,f,n){
   if(power<=0||power>=1)return;
   for(let i=11;i>=0;i--){
      const k=q(power-i*.014),z=sin(k*PI),A=X+(x-X)*k+z*(x>=X?1:-1)*56;
      const B=Y+(y-Y)*k-60*z;
      save();alpha(q(1-i*.069)*sin(PI*power)**.4);
      if(!i){glow(A,B,41,f+'dc');star(A,B,18,iv,k*5);star(A+12*cos(k*8),B+15*sin(k*9),8,f)}
      else oval(A,B,(13-i)*.51,(13-i)*.51,i>4?f:iv);
      end()
   }
 }
 function botte(){
   const gallery=kind==='gallery117',move=[e.a,e.b][j];
   const k=both?0:j,owner=gallery?'LES BOTTES':both?'DUO':names[k],f=both?gold:trim[k];
   const cap=KQ.stages[at][0].toLocaleUpperCase('fr-FR')+'  ·  '+owner;
   const name=KQ.C[id][0],progress=still?.79:q(u);
   group(0);
   badge(cap,wide?48:53,f,321);
   save(201,(wide?92:111)+9*(1-out(p(0,.35))),0,.968+.032*pop(p(.03,.46)));
   txt(name,0,0,name.length>20?29:33,iv,363,5);end();
   const center=wide?267:313,scale=wide?128:135;
   const show=.71+.29*pop(p(.04,.44));
   fxDisk(k,201,center,scale*show,progress);
   blast(201,center,p(.14,.66),173,f,23);
   if(wide){end();group(1)}
   const Y=wide?247:637,bottom=wide?346:733,cardX=gallery||both?201:j?102:300;
   if(gallery){
     art(id,cardX,Y-80,wide?124:110,.91+.09*pop(p(.01,.38)),.044*sin(clock*1.9));
     plaque(201,bottom,358,117,grad(bottom-63,bottom+62,'#145346','#082b32'),'#d5a856',18);
     small('EFFET DE LA CARTE',201,bottom-34,12.5,gold,300,0);para(KQ.C[id][1],bottom+12,15,326,iv)
   }else{
     for(let i=0;i<2;i++)if(both||i===j){
       const x=both?(i?326:76):i?298:104;
       stand(x,Y,70,i);
       actor(actors[i].buddie,i,x,Y-3,both?.56:.677,'play',sec);
     }
     art(id,cardX,Y-81,both?86:106,.65+.35*pop(p(.04,.47)),(j?-.073:.073)+.034*sin(sec*3));
     let effects=[];
     if(id===34){effects.push([null,String(5*move.danger)+' g sauvés',mint])}
     else{
      const data=KQ.C[id][2](move.faces);
      if(data)data.forEach((v,i)=>{if(v)effects.push([i,(v>0?'+':'−')+abs(v),v<0?'#ff9b76':mint])});
     }
     const n=effects.length;
     if(!n)effects.push([null,'Botte jouée',gold]);
     small(both?'POUR CHAQUE JOUEUR':'EFFET DE LA BOTTE',201,bottom-57,12.4,f,303);
     const width=358/effects.length;
     for(const [idx,[a,label,col]] of effects.entries()){
       const delay=(id===36?1.87:1.45)+.135*idx,x=201+width*(idx-(effects.length-1)/2);
       const b=out(p(delay,delay+.61)),beat=wave(delay+.57,delay+.95);
       save(x,bottom,0,1+beat*.049);
       plaque(0,0,width-7,79,grad(-42,45,'#15534d','#05282c'),b>.95?col:'#72a896',13);
       if(a!==null)txt(KQ.axes[a],0,16,n>2?15:19,iv,width-20,2);
       if(b<.87)small('•  •  •',0,a===null?0:-14,15,frost);
       if(b>.74){
        save(0,a===null?0:-15,0,max(.01,pop(p(delay+.29,delay+.68))));alpha((b-.74)/.26);
        txt(label,0,0,a===null?25:29,col,width-17,2);end()
       }
       end();
       sparks(wide?cardX:201,wide?Y-85:center+80,x,bottom-18,p(delay,delay+.58),col,idx);
       blast(x,bottom-19,p(delay+.55,delay+1.12),60,col,14)
     }
   }
   end()
 }
 function cast(){
   const profile=KQ.profile?.(id),name=profile?.name||'Buddie '+id;
   const signature=KQ.skill[KQ.signature(id)],poses=['intro','play','cheer','hit','tense','win','lose'];
   const i=still?1:min(6,Math.floor(sec/1.53)),a=sec-i*1.53;
   group(0);head(wide?46:60,name.replace(' - Toutes Variétés',''),'BUDDIE  '+String(id).padStart(2,'0')+' / 52');
   const y=wide?387:520;
   stand(201,y,146,0);actor(id,0,201,y-10,wide?.97:1.28,poses[i],still?1:a);
   if(wide){end();group(1)}
   const b=wide?249:686;
   badge(['Entrée','Botte jouée','Joie','Impact','Suspense','Victoire','Défaite'][i],b-(wide?133:105),iv,217);
   plaque(201,b,352,135,grad(b-80,b+80,'#104e44','#05242b'),'#d8ae6b',16);
   txt(signature[0],201,b-31,25,gold,324);para(signature[1],b+19,14,322);
   end()
 }
 function powers(){
   const sides=[e.a,e.b],active=[0,1].filter(k=>sides[k].boost!==-1),solo=active.length===1;
   group(0);if(!wide)badge(solo?'POUVOIR DU BUDDIE':'POUVOIRS DES BUDDIES',71);
   for(const [ix,i] of active.entries()){
    if(wide&&ix){end();group(1)}
    const Y=wide?282:solo?471:361+319*ix;
    if(wide&&solo)c.translate(208,0);
    const x=solo||wide?201:i?292:110;
    stand(x,Y,98,i);actor(actors[i].buddie,i,x,Y-6,solo&&!wide?1.1:.88,'play',sec);blast(x,Y-100,p(.12,.95),103,trim[i]);
    const n=KQ.skill[actors[i].skill];
    if(solo||wide){
     tag(x,Y+50,names[i],i,190);txt(n[0],x,Y+116,29,gold,365,4)
    }else{
      const tx=402-x;tag(tx,Y-133,names[i],i,155);txt(n[0],tx,Y-72,24,gold,162,4)
    }
   }
   end()
 }
 function result(){
   const final=kind==='end',moves=[e.a,e.b],pts=e.points;
   const prev=at>0?m.log[at-1]:null;
   const before=prev?.points||[0,0],behind=pts[0]-pts[1],win=e.winner;
   const now=wide?277:377;
   group(0);
   const mini=final?'RÉSULTAT DU DUEL':'ÉTAPE '+(at+1)+' / 6  ·  '+KQ.stages[at][0].toLocaleUpperCase('fr-FR');
   badge(mini,wide?54:51,final?gold:frost,294);
   const main=final?(!win?'Match nul':names[win===1?0:1]==='Toi'?'Tu remportes le duel !':names[win===1?0:1]+' gagne !'):
    (at===5?'Place au jury':at===4?'Bilan de la récolte':at===3?'Après les attaques':at===2?'Cibles verrouillées':!behind?'Égalité':names[behind>0?0:1]==='Toi'?'Tu mènes':names[behind>0?0:1]+' mène');
   txt(main,201,wide?100:109,final?34:31,final?gold:iv,365,5);
   for(let i=0;i<2;i++){
    const x=i?306:96,hit=(at===3&&moves[i].hit)||(at===4&&moves[i].loss),lead=(i===0?1:-1)*behind;
    const age=final?sec:max(0,sec-.41);
    const mood=final?(win===0?'draw':win===(i? -1:1)?'win':'lose'):sec<.41?'idle':hit?'hit':lead>0?'cheer':lead<0?'tense':at===5?'tense':'idle';
    stand(x,now,80,i);
    if((final&&mood==='win')||mood==='cheer')glow(x,now-108,116,'#ffb6326a');
    actor(actors[i].buddie,i,x,now-4,wide?.595:.77,mood,age);
    if(mood==='hit'){
      blast(x,now-127,p(.36,.92),73,'#ff9953',23);
      const note=at===3?'−'+moves[i].hit:'−'+moves[i].loss*5+' g';
      const k=p(.5,2.1);
      if(k<1){save(x+(i?-1:1)*56,now-89-83*out(k));alpha(sin(PI*k)**.5);txt(note,0,0,26,peach,72,5);end()}
    }
    if(mood==='win'||mood==='cheer')blast(x,now-101,p(.31,1.14),114,gold,21);
    tag(x,now+44,names[i],i,146)
   }
   const z=final?1:r(.46,.79),score=final||z>.49?pts:before;
   save(201,now-92,0,1+.065*wave(.47,.86));
   plaque(0,0,91,60,grad(-32,30,'#1b4848',dark),gold,14);
   txt(score.join(' – '),0,1.2,29,gold,80,2);end();
   if(wide){end();group(1)}
   const board=wide?196:582;
   plaque(201,board,366,236,grad(board-115,board+116,'#fff7dd','#f8eaca','#ecd2a2'),'#f7bd4f',14);
   for(let i=0;i<4;i++){
     const y=board-79+53*i;
     box(26,y-24,350,48,9,i%2?'#fffbddbe':'#e2bc7242');
     const delta=final?1:r(.12+i*.11,.52+i*.11);
     const move=sin(PI*delta);
     txt(KQ.axes[i],201,y+1,17,ink,133);
     for(let k=0;k<2;k++){
       const endVal=moves[k].total[i],startVal=prev?(k?prev.b:prev.a).total[i]:0,x=k?327:75;
       const gain=moves[k].bonus[i]-(at===3&&moves[k].target===i?moves[k].hit:0)-(at===4&&i===3?moves[k].loss:0);
       const better=delta>.76&&endVal>moves[1-k].total[i];
       if(better){box(x-30,y-19,60,38,10,lite[k],1,deep[k]);star(k?x-39:x+39,y,6,base[k])}
       txt(round(startVal+delta*(endVal-startVal)),x,y+1,24+4*move,better?iv:ink,52);
       if(!final&&gain){
        save(k?281:121,y,0,max(.01,pop(delta)));
        box(-14,-10,28,20,7,gain>0?'#05624e':'#ac3b24',1,iv);
        txt((gain>0?'+':'−')+abs(gain),0,1,14,iv,28);end()
       }
     }
   }
   const y=board+155;
   if(final){
     if(!e.verdict&&e.tieIndex>=0&&win){
      small(e.tieIndex===0?'DÉPARTAGE SUR LA PLUS FAIBLE NOTE':'DÉPARTAGE SUR LA PREMIÈRE DIFFÉRENCE',201,y-5,13.2,gold,369);
      txt(e.sorted.map(s=>s[e.tieIndex]).join(win===1?'   >   ':'   <   '),201,y+25,25,iv,318,4)
     }else small(win?'Victoire au nombre de critères':'Égalité après départage',201,y,16,iv)
   }else{
     const info=at===2?e.a.aim===e.b.aim?'Cible commune  ·  '+KQ.axes[e.a.aim]:[KQ.axes[e.a.aim],KQ.axes[e.b.aim]].join('   /   '):
      at===3?moves.map((a,i)=>names[i]+'  '+(a.hit?'−'+a.hit:a.shieldGain?'+'+a.shieldGain:'0')).join('    ·    '):
      at===4?moves.map((a,i)=>names[i]+'  '+a.total[3]*5+' g').join('    ·    '):
      at===5?'Le jury compare les quatre critères.':'Un point par critère en tête.';
     small(info,201,y,16,gold,363)
   }
   end()
 }
 try{
    background();
    if(kind==='intro')intro();
    else if(kind==='cast117')cast();
    else if(kind==='powers')powers();
    else if(kind==='botte'||kind==='gallery117')botte();
    else result();
    if(!still){
      const cover=1-q(min(kind==='intro'?150:t,kind==='end'?150:length-t)/121);
      if(cover>0){c.fillStyle='rgba(2,22,25,'+.88*smooth(cover)+')';c.fillRect(0,0,w,h)}
    }
 }finally{c.restore()}
 return true
}

return {scene117};
})();
function timeline(m) {
 if(!m||m.log?.length!==6||m.a.id===m.b.id||![8,9].includes(m.a.edition)||m.a.edition!==m.b.edition||[m.a,m.b].some(p=>!(p.id>0)))throw Error('Rencontre incompatible');
 const clips=[];let duration=0;
 function add(kind,at,length,side=0,id=0){
   clips.push({kind,at,side,id,start:duration,length});duration+=length;
 }
 add('intro',-1,4700);
 for(const [at,e] of m.log.entries()){
  const a=e.a,b=e.b,sides=movesOf(e);
  if(e.at!==at||!ties(a.dice.slice().sort(),b.dice.slice().sort()))throw Error('Séries incompatibles');
  add('roll116',at,3350);
  add('table',at,at===2?4250:3700);
  if(sides.some(x=>x.boost!==-1))add('powers',at,2350);
  if(at===3)add('strike',at,2780);
  const same=ties(cardsOf(a),cardsOf(b))&&ties(a.bonus,b.bonus)&&a.shield===b.shield&&a.danger===b.danger&&a.loss===b.loss&&a.shieldGain===b.shieldGain;
  for(let i=0;i<(same?1:2);i++){
   for(const id of cardsOf(sides[i]))add('botte',at,3800,same?'both':i,id);
  }
  if(at===4){
    const equal=['danger','loss','shield'].every(k=>a[k]===b[k])&&a.faces[3]===b.faces[3]&&a.faces[3]===Math.max(...a.faces)&&b.faces[3]===Math.max(...b.faces);
    if(equal)add('farm',at,3610,'both');
    else{add('farm',at,3610,0);add('farm',at,3610,1)}
  }
  add('scores',at,at===2||at===4?3710:3260);
 }
 add('jury',5,m.verdict?2080:2650);
 add('victory116',5,6000);
 add('end',5,4950);
 return {duration,clips};
}
const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=v=>(v=clamp(v),v*v*(3-2*v));
const mix=(a,b,k)=>a+(b-a)*k;
const pop=v=>1+(clamp(v)-1)**2*(3.25*clamp(v)-1);
const out=v=>1-(1-clamp(v))**3;
const {PI,sin,cos,min,max,abs}=Math;
const ivory='#fff6d8',ink='#042325',gold='#ffd374',aqua='#65ffcf',peach='#ffc087';
const accents=[aqua,peach],base=['#00695d','#993824'],edge=['#22b490','#dd653d'];
function paint(c,w,h,env,clip,t,still=false){
 const {m,images,names}=env;
 const {kind,at,side,id}=clip;
 if(scene117(c,w,h,env,clip,t,still,KQ))return;
 let length=clip.length;
 if(kind==='table'){t+=1200;length+=1200}
 if(kind==='roll116'||kind==='victory116'){
   const roll=m.log[at].a.dice.filter(Boolean).sort((a,b)=>a-b);
   const fn=kind==='roll116'?tirage116:victoire116;
   c.save();
   try{
     fn(c,w,h,t/1000,{m,names,images,at,roll,still});
     if(!still&&(t<112||length-t<112)){
       c.fillStyle='rgba(2,22,25,'+(.87*(1-Math.min(t,length-t)/112))+')';c.fillRect(0,0,w,h)
     }
   }finally{c.restore()}
   return;
 }
 const e=m.log[Math.max(at,0)],sides=movesOf(e),parts=[m.a,m.b],first=at<1;
 const last=first?null:m.log[at-1],prev=last?[last.a.total,last.b.total]:[[0,0,0,0],[0,0,0,0]];
 const prior=last?last.points:[0,0];
 const pts=e.points;
 const bg=images.table,bot=images.cards,people=images.players;
 const u=t/length,p=(start,d)=>clamp((t-start)/d);
 const layer=(x=0,y=0,r=0,s=1,sy=s)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(s,sy)};
 const restore=()=>c.restore(),alpha=v=>{c.globalAlpha*=clamp(v)};
 function stops(g,a){a.forEach((v,i)=>g.addColorStop(i/(a.length-1),v));return g}
 function grad(y,Y,...colors){return stops(c.createLinearGradient(0,y,0,Y),colors)}
 function shape(a,f,l,b=1){if(f){c.fillStyle=f;c.fill(a)}if(l){c.lineWidth=b;c.strokeStyle=l;c.stroke(a)}}
 function box(x,y,W,H,r,...colors){const a=new Path2D();a.roundRect(x,y,W,H,r);shape(a,...colors)}
 function oval(x,y,rx,ry,...colors){const a=new Path2D();a.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),0,0,2*PI);shape(a,...colors)}
 const disk=(x,y,r,...cols)=>oval(x,y,r,r,...cols);
 const glow=(x,y,r,col)=>{disk(x,y,r,stops(c.createRadialGradient(x,y,0,x,y,r),[col,col.slice(0,7)+'00']))};
 function text(v,x,y,z,color=ivory,maxWidth=370,font='Baloo',stroke=0){
  c.textAlign='center';c.textBaseline='middle';c.font=(font==='S'?'700 ':'800 ')+z+'px '+font+',system-ui,sans-serif';
  if(stroke){c.lineWidth=stroke;c.strokeStyle=ink;c.strokeText(String(v),x,y+1,maxWidth)}
  c.fillStyle=color;c.fillText(String(v),x,y,maxWidth)
 }
 function photo(img,x,y,W,H,r,position=.5){
   const path=new Path2D();path.roundRect(x,y,W,H,r);
   c.save();c.clip(path);
   if(img&&img.naturalWidth){
    const q=max(W/img.naturalWidth,H/img.naturalHeight),a=img.naturalWidth*q,b=img.naturalHeight*q;
    c.drawImage(img,x+(W-a)/2,y+(H-b)*position,a,b)
   }else{c.fillStyle='#17554c';c.fillRect(x,y,W,H)}
   c.restore()
 }
 function sparkle(x,y,z,color=ivory){
   if(z<.01)return;
   layer(x,y,0,z);shape(new Path2D('M0 -1Q.1 -.13 .8 0 Q.1 .13 0 1 Q-.1 .13 -.8 0 Q-.1 -.13 0 -1'),color);restore()
 }
 function burst(x,y,age,r,n=13){
  if(age>=1||age<=0)return;
  for(let k=0;k<n;k++){
   const ang=k*2.3999,s=q=>sin(k*71+q),l=r*(.84+.24*s(6))*out(age);
   sparkle(x+l*cos(ang),y+l*sin(ang)+age*age*10,(3+2*s(3))*sin(PI*age),k%3?gold:ivory)
  }
 }
 function stud(x,y,r=3.3){
   disk(x,y+1,r+.6,ink);disk(x,y,r,grad(y-r,y+r,'#fff5b4','#efad39','#925013'));disk(x-.65,y-1,r*.28,ivory)
 }
 const shade=(x,y,wid,hei,r)=>box(x,y+4,wid,hei,r,'#011e21a0');
 function plaque(x,y,W,H,col,stroke='#cf9951',r=12){
  shade(x,y,W,H,r);box(x,y,W,H,r,col,ink,4);box(x,y,W,H,r,null,stroke,1.55);
 }
 function portrait(j,x,y,r){
  disk(x,y+2,r+4,ink);disk(x,y,r+3.4,grad(y-r,y+r,ivory,gold,'#a55e1f'));
  disk(x,y,r+1.4,base[j],ink,1.5);
  photo(people[j],x-r,y-r,2*r,2*r,r,.21);disk(x,y,r,null,accents[j],1.3)
  if(kind==='table'&&typeof buddy117==='function'&&r>.5){
   layer(x,y);
   try{
    c.beginPath();c.arc(0,0,r-.5,0,Math.PI*2);c.clip();
    c.fillStyle=j?'#973e26':'#116457';c.fillRect(-r,-r,r*2,r*2);
    c.translate(0,-r*1.12);c.scale(r/88,r/88);
    buddy117(c,parts[j].buddie,env.clock/1000,'idle',t/1000,still,j);
   }finally{restore()}
  }
 }
 function banner(label,x,y,wid,color,z=18,fg=ivory){
   const hh=16;
   layer(x,y);
   const v=wid/2;
   for(const dir of [-1,1]){
    layer(dir*(v-3),6,0,dir,1);
    shape(new Path2D('M-7 -13L18 -13L10 0L18 14L-8 14Z'),color,ink,2.1);restore()
   }
   box(-v,-hh,wid,2*hh,5,color,ink,3);box(-v,-hh,wid,2*hh,5,null,gold,1.15);
   text(label,0,1,z,fg,wid-8);restore()
 }
 function decor(){
   c.fillStyle='#052625';c.fillRect(0,0,w,h);
   const zoom=1.04+.037*u;
   photo(bg,(1-zoom)*w*.5,(1-zoom)*h*.48,w*zoom,h*zoom,0);
   c.fillStyle=grad(0,h,'#031d21aa','#06282695','#02191ed5');c.fillRect(0,0,w,h);
 }
 function dust(){
  const z=env.clock*.001;
  for(let i=0;i<38;i++){
    const v=(i*.618033+.043*z)%1;
    const x=(i*79.749%400)+8*sin(z+i);
    const y=846-866*v;
    layer(x,y);alpha(.6*sin(PI*v)**2);sparkle(0,0,1.5+1.25*sin(i*z*.066+i),gold);restore();
  }
 }
 // Cubes orientés et projetés en 3D. La normale de la face avant revient
 // exactement vers la caméra quand le dé atteint la case enregistrée.
 function die(n,x,y,size,rx=0,ry=0,rz=0){
  if(!n)return;
  const ca=cos(rx),sa=sin(rx),cb=cos(ry),sb=sin(ry);
  const rot=([X,Y,Z])=>{
    const yy=Y*ca-Z*sa,zz=Y*sa+Z*ca;
    return [X*cb+zz*sb,yy,-X*sb+zz*cb];
  };
  const vv=[[1,0,0],[0,1,0],[0,0,1]].map(rot);
  const rem=[1,2,3].filter(a=>a!==n&&7-a!==n);
  const vals=[rem[0],rem[1],n];
  const points=[[],[[0,0]],[[-1,-1],[1,1]],[[-1,-1],[0,0],[1,1]],[[-1,-1],[-1,1],[1,-1],[1,1]],[[-1,-1],[-1,1],[0,0],[1,-1],[1,1]],[[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]];
  layer(x,y,rz,size/40);
  for(const a of [0,1,2].sort((a,b)=>abs(vv[a][2])-abs(vv[b][2]))){
   const N=vv[a],sign=N[2]>0?1:-1;
   if(abs(N[2])<.015)continue;
   const A=vv[(a+1)%3],B=vv[(a+2)%3];
   const num=sign>0?vals[a]:7-vals[a];
   c.save();c.transform(A[0]*sign,A[1]*sign,B[0],B[1],N[0]*19*sign,N[1]*19*sign);
   box(-19,-19,38,38,6.6,a===2?grad(-20,21,'#fffef1','#ffefc1'):grad(-21,20,'#fff4c8','#dba95a'),ink,2.45);
   box(-16.5,-16.5,33,33,5.4,null,'#d7ad6d',.9);
   for(const [i,j] of points[num])disk(i*10,j*10,num===1?4.7:3.26,num===1?'#ca401d':'#103933');
   restore()
  }
  restore();
 }
 function card(id,x,y,W,H,tilt,shine=1){
  layer(x,y,tilt);shade(-W/2,-H/2,W,H,8);
  box(-W/2-2,-H/2-2,W+4,H+4,10,grad(-H/2,H/2,ivory,'#ce8727',gold),ink,2);
  photo(bot[id],-W/2,-H/2,W,H,8,.35);
  box(-W/2,-H/2,W,H,8,null,ink,1.6);
  if(shine>0&&shine<1){
   c.save();const path=new Path2D();path.roundRect(-W/2,-H/2,W,H,8);c.clip(path);
   const X=W*(shine*2-1);c.fillStyle=stops(c.createLinearGradient(X-W*.65,-H/2,X+W*.15,H/2),['#ffffff00','#fffcbd66','#ffffff00']);c.fillRect(-W/2,-H/2,W,H);c.restore();
  }restore()
 }
 function hero(j,x,y){
  const k=p(130+j*140,660),d=j?1:-1;
  layer(x+d*203*(1-out(k)),y-24*sin(k*PI),d*(.45*(1-k)+.074)+.012*sin(t*.004+j),.76+.24*pop(k));
  glow(0,0,128,j?'#f68f478c':'#02ebc685');
  plaque(-77,-100,154,200,grad(-100,100,edge[j],base[j]),gold,16);
  photo(people[j],-72,-95,144,180,12,.5);
  banner(names[j],0,81,138,base[j],22);
  burst(0,0,p(680+140*j,670),110,22);
  restore()
 }
 function intro(){
   dust();layer(201,163-13*(1-out(p(0,530))));
   banner('KANAB QUEST',0,-32,177,'#083d3d',17,gold);
   text('Championnat',0,29,44,ivory,365,'Baloo',6);
   text(env.date||'DUEL CLASSÉ',0,66,15,gold,295,'S',3);restore();
   hero(0,111,372);hero(1,291,372);
   const k=p(810,450);
   if(k>0){
    layer(201,372,-.12*pop(k),pop(k));
    glow(0,0,75,'#ffc635bb');disk(0,0,32,'#062b31',gold,3.8);disk(0,0,28,null,'#ab873e',1);
    text('VS',0,3,33,gold,50,'Baloo',3);burst(0,0,p(1020,680),77,21);restore()
   }
   layer(0,15*(1-out(p(1140,420))));alpha(p(1100,390));
   text('6 étapes   ·   4 critères',201,553,24,ivory,362,'Baloo',4);
   text('Même tirage, deux stratégies',201,584,16,gold,362,'S',3);
   for(let j=0;j<4;j++){
    const x=75+j*84,age=p(1330+j*101,396);
    if(age>0){layer(x,645,0,pop(age));disk(0,0,25,'#103a35','#b78744',1.6);symbol(j,0,0,1.14,gold);restore()}
   }
   restore();
 }
 function symbol(i,x,y,s,col){
  layer(x,y,0,s);c.lineJoin='round';c.lineCap='round';
  const lines=[
    'M0 -13 C-2 -8 -9 -2 -9 4 A9 9 0 0 0 9 4 C9 -2 2 -8 0 -13 Z M-5 4 Q-4 8 0 8',
    'M-10 -4 L-3 -8 L4 -4 L4 4 L-3 8 L-10 4 Z M4 -4 L11 -8 L16 -4 L16 4 L11 8 L4 4 M-3 -8 V-13 M11 8 V13 M-3 8 V13',
    'M-14 0 Q0 -17 14 0 Q0 17 -14 0Z M5 0 A5 5 0 1 1 -5 0 A5 5 0 1 1 5 0',
    'M-11 0 Q-8 -7 -4 -7 L-8 -13 L8 -13 L4 -7 Q8 -7 11 0 C19 16 -19 16 -11 0 Z M-6 -6 L6 -6 M0 -1 V8 M-4 2 L0 5 L4 2'
  ];shape(new Path2D(lines[i]),null,col,2.65);restore()
 }
 function chips(x,y,j,count){
   for(let a=0;a<3;a++){
    const X=x+19*(a-1),active=a<count;
    disk(X,y+1,7.2,ink);disk(X,y,6.6,active?grad(y-7,y+6,'#ffe690','#d88521'):'#09242a',active?'#ffe9a8':'#77938b',1.2);
    if(active)disk(X,y,4.2,null,'#bf7418',1.15);
   }
 }
 function titlebar(result=false){
  const progress=result?1:smooth(p(0,350));
  const namesize=at===1?32:34;
  text('ÉTAPE '+(at+1)+' / 6',201,21,14,gold,280,'S',3);
  layer(201,56-5*(1-progress));
  text(KQ.stages[at][0],0,0,namesize,ivory,342,'Baloo',5);restore();
  for(let ix=0;ix<6;ix++){
    const x=201+(ix-2.5)*29;
    box(x-12,80,24,4,2,ix<at?gold:ix===at?'#fff5b4':'#547070')
  }
  for(const [j,g] of sides.entries()){
   const x=j?302:100,d=j?1:-1;
   plaque(x-88,111,176,68,grad(110,182,edge[j],base[j],'#102d30'),'#e8c782',13);
   portrait(j,201+d*154,145,31);
   const nameX=201+d*79;
   text(names[j],nameX,133,19,ivory,77,'Baloo',2.4);
   const used=m.log.slice(0,at).filter(a=>movesOf(a)[j].id).length;
   chips(nameX,158,j,3-used-(g.id&&(result||t>=2960)?1:0));
  }
  const score=result&&t>=820?pts:prior;
  glow(201,145,52,'#ffb54144');
  const b=result?sin(PI*p(815,348)):0;
  layer(201,145,0,1+b*.095);
  plaque(-35,-26,70,53,grad(-25,26,'#164440',ink),'#f8cb74',14);
  text(score.join(' – '),0,3,26,gold,58);restore();
 }
 const roll=sides[0].dice.filter(Boolean).sort((a,b)=>a-b);
 const placement=(values,idx)=>{let n=0;for(let i=0;i<values.length;i++)if(values[i]===roll[idx]&&n++===roll.slice(0,idx).filter(v=>v===roll[idx]).length)return i;return -1};
 const rowY=i=>310+58*i;
 function slot(i,j){return {x:j?350:52,y:rowY(i)}}
 function before(i,j){return prev[j][i]}
 function effect(i,g){
   let v=g.bonus[i];if(at===3&&g.target===i)v-=g.hit||0;
   if(at===4&&i===3)v-=g.loss||0;
   return v
 }
 function board(result){
  const reveal=result?1:smooth(p(940,380));
  const tar=at===3?m.log[2]:null;
  const phase=result?'Scores après l’étape':t<2690?'Placement des dés':at===2?'Cibles pour la floraison':at===3?'Double attaque':sides.some(g=>cardsOf(g).length)?'Bottes jouées':'Placement validé';
  const attackText=tar?(tar.a.aim===tar.b.aim?'Double cible · '+KQ.axes[tar.a.aim]:'Cibles de la floraison'):phase;
  text(!result&&at===3&&t>=2690?attackText:phase,201,211,18,ivory,385,'S',4);
  const a=smooth(p(1010,350));
  if(result||a>0){
   layer(0,result?0:24*(1-a));if(!result)alpha(a);
   plaque(14,246,374,284,grad(250,526,'#fffae5','#f8eaca','#eed7a4'),'#dea243',16);
   text('DÉ',52,266,12,'#325747',52,'S');text('DÉ',350,266,12,'#7c3e2e',52,'S');
   text(result?'TOTAL':'AVANT',110,266,11,'#325747',50,'S');text(result?'TOTAL':'AVANT',292,266,11,'#7c3e2e',50,'S');
   text('CRITÈRE',201,266,12,'#5e5546',110,'S');
   for(let i=0;i<4;i++){
    const y=rowY(i);
    box(23,y-27,356,54,10,i%2?'#fff8ddbd':'#e6c99750');
    symbol(i,201,y-10,.65,'#88733a');
    text(KQ.axes[i],201,y+11,15,ink,117,'Baloo');
    for(let j=0;j<2;j++){
     const g=sides[j],x=j?292:110,v=slot(i,j),newVal=g.total[i],old=before(i,j);
     const k=result?smooth(p(45+96*i,460)):0;
     const adv=(k===1&&newVal>sides[1-j].total[i])||(k===0&&old>before(i,1-j));
     const n=mix(old,newVal,k);
     const beat=sin(PI*k);
     if(adv)box(x-22,y-20,44,40,9,j?'#f7bc92':'#8de6ca',j?'#d57c48':'#54b89f',.9);
     if(beat>.02)glow(x,y,32,j?'#ff8b3380':'#00e6af70');
     text(Math.round(n),x,y+2,24+6*beat,adv?base[j]:ink,42);
     const hit=tar&&i===g.target;
     box(v.x-21,y-21,42,42,9,'#f3dbad80',hit?'#c94d22':'#b8a070',hit?2.7:1.2);
     if(!g.faces[i]&&((result||t>2200)))text('—',v.x,y,17,'#9b7952',30);
     const gain=effect(i,g);
     if(result&&gain){
       const tagX=v.x+(j?-1:1)*24;
       const s=pop(p(175+i*95,310));
       if(s>0){layer(tagX,y-20,0,s);box(-13,-9,26,18,7,gain>0?'#00634d':'#ac3420','#fff2c2',1.25);
        text((gain>0?'+':'−')+abs(gain),0,.8,13,ivory,23);restore()}
     }
    }
   }
   for(const i of [25,377])for(const y of [256,519])stud(i,y,2.4);restore();
  }
  for(let j=0;j<2;j++){
   const g=sides[j],d=j?1:-1;
   for(let k=0;k<3;k++){
    const age=result?1:p(1240+k*180+j*68,747);
    if(age<=0)continue;
    const i=placement(g.dice,k);if(i<0)continue;
    const v=slot(i,j),r=smooth(age),l=sin(r*PI),x=mix(201+48*(k-1),v.x,r)+d*23*l;
    const y=mix(237,v.y,r)-l*(75-k*11);
    if(age<1)glow(x,y,27,j?'#ff9369bb':'#15e6b5aa');
    layer(0,0);alpha(age*5);
    const face=(!result&&t<2580)?roll[k]:g.faces[i];
    die(face,x,y,35+13*(1-age)+5*l,.9*l,d*PI*2*(1-r),d*.48*l);
    restore();
    if(!result)burst(v.x,v.y,p(1840+k*180+j*68,355),22,10)
   }
   if(result||t>=2580)for(let i=0;i<4;i++)if(!g.dice[i]&&g.faces[i])die(g.faces[i],slot(i,j).x,rowY(i),35);
  }
  if(!result&&t<2540)return;
  for(let j=0;j<2;j++){
   const g=sides[j],cards=cardsOf(g),x=j?297:105,age=result?1:p(2540+j*174,627),d=j?1:-1;
   if(age<=0)continue;
   layer(x,637+(1-out(age))*173,d*(1-age)*.18,.87+.13*pop(age));alpha(3*age);
   plaque(-87,-83,174,166,grad(-83,83,'#163f3d','#072527'),edge[j],13);
   text(names[j],0,-65,15,accents[j],151,'S');
   if(cards.length){
    const multi=cards.length>1;
    for(const [i,n] of cards.entries()){
     layer((multi?(i?1:-1)*30:0),-9,(multi?(i?1:-1)*.07:d*.015),max(.04,abs(cos(PI*(1-out(age))))),1);
     card(n,0,0,54,80,0,result?1:p(3130+j*180+i*165,636));restore()
    }
    const label=cards.map(n=>KQ.C[n][0]);
    if(multi){
      text(label[0],0,46,15,ivory,157);text(label[1],0,65,15,ivory,157);
    }else{
      const words=label[0].split(' '),idx=words.length>=4?Math.ceil(words.length/2):0;
      if(idx){text(words.slice(0,idx).join(' '),0,46,17,ivory,152);text(words.slice(idx).join(' '),0,64,17,ivory,152)}
      else text(label[0],0,55,17,ivory,156);
    }
   }else if(at===2||at===3){
    const target=movesOf(m.log[2])[j].aim;
    const rr=result?1:1+.08*sin(t*.005);
    layer(0,-8,0,rr);
    for(const a of [32,24,16,7])disk(0,0,a,a===32?base[j]:null,accents[j],2);
    disk(0,0,4,gold);
    shape(new Path2D('M-42 0H-20 M20 0H42 M0 -41V-20 M0 20V41'),null,gold,2.7);restore();
    text(at===3?'Attaque':'Cible choisie',0,42,13,accents[j],150,'S');
    text(KQ.axes[target],0,64,18,ivory,154)
   }else{
    portrait(j,0,-8,32);
    text(g.boost===-1?'Sans Botte':KQ.skill[parts[j].skill][0],0,55,17,ivory,155);
   }
   restore()
  }
  let note='';
  if(result){
   if(at===2)note=e.a.aim===e.b.aim?'Même cible pour les deux joueurs':'Les cibles sont verrouillées';
   else if(at===3)note=sides.map((g,j)=>names[j]+'  '+(g.shieldGain?'+'+g.shieldGain:g.hit?'−'+g.hit:'0')).join('    ·    ');
   else if(at===4)note=sides.map((g,j)=>names[j]+'  '+g.total[3]*5+' g').join('    ·    ');
   else if(at===5)note='Le jury compare les quatre critères';
   else note=pts[0]===pts[1]?'Égalité sur les critères':(names[pts[0]>pts[1]?0:1]==='Toi'?'Tu mènes':names[pts[0]>pts[1]?0:1]+' mène')+' sur les critères';
  }else if(t>3050)note=at===2?'L’attaque arrivera en floraison':sides.some(g=>g.boost!==-1)?'Pouvoir de Buddie activé':'';
  if(note)text(note,201,751,16,gold,366,'S',3)
 }
 function powers(){
  for(const j of [0,1]){
   const g=sides[j];if(g.boost===-1)continue;
   const only=sides[1-j].boost===-1,yy=only?393:j?544:248;
   const k=p(j&&!only?150:0,590);
   if(k<=0)continue;
   layer(201,yy-36*(1-out(k)),0,pop(k));
   glow(0,-31,125,j?'#fda14799':'#08e5b588');
   portrait(j,0,-36,70);
   burst(0,-34,p(352,710),118,28);
   banner(names[j],0,35,154,base[j],21);
   text(KQ.skill[parts[j].skill][0],0,90,31,ivory,360,'Baloo',5);restore()
  }
 }
 function finish(){
  const winner=e.winner===1?0:1,draw=!e.winner;
  text('RÉSULTAT DU DUEL',201,93,15,gold,323,'S',3);
  for(let j=0;j<2;j++){
   const x=j?294:108;
   if(!draw&&j===winner)glow(x,234,130,'#ffcd4185');
   portrait(j,x,222,72);
   banner(names[j],x,294,135,base[j],20);
  }
  text(pts.join(' – '),201,366,48,ivory,247,'Baloo',7);
  for(let i=0;i<4;i++){
   const y=424+i*43;
   const k=p(50+i*80,420);
   layer(201,y+6*(1-k));alpha(.3+.7*k);
   box(-164,-19,328,38,10,'#fff0c9',ink,2);
   for(let j=0;j<2;j++){
    const win=j?e.signs[i]<0:e.signs[i]>0,x=j?134:-134;
    if(win)box(x-28,-17,56,34,8,base[j]);
    text(sides[j].total[i],x,1,22,win?ivory:ink,43);
   }
   text(KQ.axes[i],0,1,18,ink,192);restore()
  }
  if(!e.verdict){
   if(!draw&&e.tieIndex>=0){
    text(e.tieIndex===0?'Départage sur la note la plus faible':'Départage à la première différence',201,605,16,ivory,370,'S',3);
    const values=e.sorted.map((row,j)=>names[j]+'  '+row[e.tieIndex]);
    text(values.join('    ·    '),201,639,23,gold,358,'Baloo',4);
   }else text('Égalité au départage',201,620,19,ivory,345,'S',3);
  }
  banner(draw?'Match nul':(names[winner]==='Toi'?'Tu remportes le duel':names[winner]+' remporte le duel'),201,700,315,draw?'#11534c':base[winner],21);
 }
 c.save();c.lineJoin='round';c.lineCap='round';decor();
 const custom=['intro','table','scores','powers','end'].includes(kind);
 if(custom){
  const landscape=w>h*1.17,split=landscape&&kind!=='powers';
  const ratio=split?min(w/847,h/477):min(w/402,h/793);
  const place=(dx,dy)=>{layer((w-402*ratio)/2+dx*ratio,(h-793*ratio)/2+dy*ratio,0,ratio)};
  if(split){
   // Deux colonnes sur téléphone tenu à l’horizontale.
   function panel(dx,dy,top,bottom,fn){
    place(dx,dy);c.beginPath();c.rect(-5,top,412,bottom-top);c.clip();fn();restore();
   }
   if(kind==='end'){
    panel(-202,103,50,390,finish);
    panel(202,-219,393,735,finish)
   }else if(kind==='intro'){
    panel(-200,94,50,272,intro);
    panel(-200,-147,490,700,intro);
    panel(200,24,239,505,intro)
   }else{
    place(-202,151);titlebar(kind==='scores');restore();
    panel(-202,-200,539,784,()=>board(kind==='scores'));
    panel(201,15,160,554,()=>board(kind==='scores'));
   }
  }else{
   place(0,0);
   if(kind==='intro')intro();else if(kind==='end'){dust();finish()}
   else if(kind==='powers')powers();
   else {dust();titlebar(kind==='scores');board(kind==='scores')}
   restore()
  }
 }else{
   const data={entry:e,player:names[0],rival:names[1],buddy:people[0],opponent:people[1],edition:m.a.edition,
    table:bg,pvp:true,card:bot[id],botteId:id,side,farm:images.farm,incoming:m.log[2].b.aim,target:m.log[2].a.aim,reward:false};
   const f={botte:KqBottes11,strike:floraisonV11,farm:recolteV11,jury:juryV11}[kind];
   c.save();f(c,w,h,min(t,({botte:2690,strike:2490,farm:3430,jury:e.verdict?1480:2050})[kind]),data);c.restore();
 }
 if(!still&&((length-t<132&&kind!=='end')||(t<128&&kind!=='intro'))){
   const z=smooth(1-min(t,length-t)/132);
   c.fillStyle='rgba(2,22,25,'+(.87*z)+')';c.fillRect(0,0,w,h)
 }
 c.restore()
}

function medaillon117(c,id,buddy,u,isBuddy){
 c.clearRect(-137,-137,274,274);
 const q=Math.max(0,Math.min(1,(u-.055)/.8));
 if(!q||q>=1)return;
 c.save();
 const s=Math.min(1,q*4.5,(1-q)*4);
 c.globalAlpha=s;
 const z=(.75+.25*s)*(1+.065*Math.sin(Math.PI*q));
 c.scale(z,z);
 const disk=(r,fill)=>{
  c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
 };
 const g=c.createLinearGradient(-63,-102,72,100);
 for(const [t,col] of [[0,'#fffada'],[.27,'#fdb943'],[.48,'#fff19c'],[1,'#c57519']])g.addColorStop(t,col);
 disk(114,'#042b29');disk(110,g);disk(103,'#063d3e');
 if(isBuddy){
  c.clip();c.translate(0,-110);c.scale(1.13,1.13);
  buddy117(c,buddy,u*.73,'play',u*.94,false,0);
 }else{
  c.lineCap=c.lineJoin='round';
  const p=.12+.76*q;
  magie117(c,id,p,'back',false);
  KqBottes11.dessiner(c,id,temps117(id,p));
  magie117(c,id,p,'front',false);
 }
 c.restore()
}
return {timeline,paint,medaillon117};}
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
  if(s.kind==='roll116')return KQ.stages[s.at][0]+'. Tirage commun '+m.log[s.at].a.dice.filter(Boolean).sort().join(', ');
  if(s.kind==='end'||s.kind==='victory116')return m.winner===0?'Match nul':(names[m.winner===1?0:1]==='Toi'?'Tu remportes le duel.':names[m.winner===1?0:1]+' remporte le duel.');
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
