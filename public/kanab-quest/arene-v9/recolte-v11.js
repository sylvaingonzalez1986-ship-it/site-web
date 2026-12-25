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
