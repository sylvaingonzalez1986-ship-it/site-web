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
  function roll(die,index){
    const {x,y,w}=box(die),n=Number(die.className.match(/\bn([1-6])\b/)?.[1]||die.querySelectorAll('i').length),delay=42*index;
    if(!n){
      run(die,[frame(0,'scale(.66)',0),frame(.78,'scale(1.1)'),frame(1,'scale(1)')],320,145);
      return;
    }
    const sign=index%2?1:-1;
    const shadow=div(layer,pos(x,y+w*.42,w,w*.32)+'border-radius:50%;background:radial-gradient(ellipse,#30190194,transparent 71%);');
    const dieBox=div(layer,pos(x,y,w)+'perspective:360px;');
    const model=cube(dieBox,n,w);
    const fall=[];
    for(let j=0;j<=12;j++){
      const t=j/12;
      fall.push(frame(t*.56,tr(sign*72*(1-t)*(1-t),-64*(1-t*t)-11*Math.sin(t*Math.PI),1.33-.33*t,-sign*18*(1-t)),Math.min(1,t*5)));
    }
    fall.push(frame(.61,'scale(1.11,.84) translateY(3px)'),frame(.72,tr(-sign*4,-13,1.06,5)),frame(.84,tr(0,0)),frame(.91,tr(1,-3,1,-2)),frame(1,tr(0,0),0));
    run(dieBox,fall,615,delay);
    const spin=(u,v)=>'rotateX('+u+'deg) rotateY('+(v*sign)+'deg)';
    run(model,[frame(0,spin(-300,226)),frame(.56,spin(26,-17)),frame(.64,spin(4,4)),frame(.73,spin(-24,17)),frame(.84,spin(5,-3)),frame(.92,spin(-4,1)),frame(1,spin(0,0))].map(({offset,transform})=>({offset,transform})),615,delay);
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
  function activate(page,on){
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
    shine(card,117,356);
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
