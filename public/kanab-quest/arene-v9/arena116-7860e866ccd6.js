import {lancer,de} from './des116-51c3ab945f2a.js';
import {coupe} from './coupe116-ad104e5c5d4a.js';

// Dessin des événements de l'arène. Le moteur du championnat reste l'unique
// source des faces, des classements et des départages. Temps exprimé en secondes.
const months=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const dateLabel=s=>+s.slice(8)+' '+months[+s.slice(5,7)-1];
const {PI,sin,cos,min,max,exp,abs,floor}=Math,turn=PI*2;
const unit=v=>max(0,min(1,v)),out=t=>1-(1-unit(t))**3,soft=x=>unit(x)**2*(3-2*unit(x));
const pop=t=>1+(unit(t)-1)**2*(3.28*unit(t)-1),frac=x=>x-floor(x),rnd=n=>frac(14599.354*sin(n*76.082+2.35));
const ink='#041f25',cream='#fff4ce',gold='#ffd46b',sea='#70f6c4',muted='#c3ddd7',burn='#ff9774';

const stages=['Germination','Enracinement','Croissance','Floraison','Récolte','Séchage'];
const axes=['Terpènes','Cannabinoïdes','Visuel','Rendement'];
const teal='#105a50',ruby='#993e2a',ice='#acffe1',fire='#ffbe85';
const clean=s=>Array.from(String(s??'').replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,20).join('')||'Joueur';
const num=n=>n==null?'—':String(n).replace('.',',');
const rang=n=>n==null?'—':n+(n===1?'er':'e');
let weave;
function outils(c,w,h,t,data){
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
 const wide=w>h*1.17,scale=wide?min(w/828,h/516):min(w/402,h/841);
 function layer(dx=0,dy=0,z=1){
  if(wide)pack((w-828*scale)*.5+scale*dx,(h-516*scale)*.5+scale*dy,0,scale*z);
  else pack((w-402*scale)*.5,(h-874*scale)*.5,0,scale)
 }
 function photo(pic,x,y,r,accent=gold){
   const b=grad(x-r,y-r,x+r,y+r,'#fff9c6',accent,'#9b682d',accent,'#fff5b6');
   dot(x,y+3,r+2,'#03191cc9');dot(x,y,r+1.6,ink,'#021c21',1.8);
   dot(x,y,r,b);dot(x,y,r-2.8,ink);pack();dot(x,y,r-4,'#164742');c.clip();
   if(pic?.naturalWidth){
     const f=(r-3.8)*2/min(pic.naturalWidth,pic.naturalHeight);
     c.drawImage(pic,x-pic.naturalWidth*f*.5,y-pic.naturalHeight*f*.39,pic.naturalWidth*f,pic.naturalHeight*f);
   }else emblem(6,x,y,r*.54,accent);
   back();dot(x,y,r-4,null,'#fffcc855',.7)
 }
 function popStar(p,x,y,size,seed=0,n=15){
  if(p<=0||p>=1)return;
  for(let i=0;i<n;i++){
    const v=i*turn/n+.15*seed,d=size*(.35+.62*rnd(i+seed))*out(p),Y=sin(v)*d+32*p*p;
    pack(x+cos(v)*d,y+Y);alpha((1-p)**.8);const co=i%2?gold:cream;
    if(i%3)spark(0,0,(3+3*rnd(i+6))*sin(p*PI),co,p*2.7+v);
    else line(0,0,cos(v)*11*(1-p),sin(v)*11*(1-p),co,2);back()
  }
 }
 function shower(dt,base=0,n=92){
  if(dt<=0)return;
  for(let i=0;i<n;i++){
   const k=i+base*17,side=i%2?1:-1,u=dt-rnd(k+9)*.3;
   if(u<=0||u>4.65)continue;
   const amp=104+315*rnd(k+81),speed=317+297*rnd(k+537),a=2.1+3.1*rnd(k+66);
   const bend=4.2*rnd(k+87),x=201+side*(209-amp*(1-exp(-1.6*u)))+12*sin(a*u+bend);
   const y=520-speed*(1-exp(-1.8*u)) + 68*u*u + 7*cos(u*3.1+bend);
   if(y>826)continue;
   pack(x,y,a*u+bend,.85+.3*rnd(k+57));alpha(unit((826-y)/130)*unit(u*6)*.94);
   const co=['#fff5c3','#ffcf4b','#fd9753','#82f2ca','#ffd587'][i%5];
   if(i%8===0)spark(0,0,5,co);else {const width=.7+5*abs(cos(6*u+bend));box(-width*.5,-5,width,10,1,co);line(-width*.35,-3,width*.35,-2,'#ffffff8a',.9)}
   back()
  }
 }
 function base(kind){
  c.save();c.lineJoin='round';c.lineCap='round';
  box(0,0,w,h,0,'#051c20');
  const img=data.images?.table||data.scene;
  if(img?.naturalWidth){
    const sc=max(w/img.naturalWidth,h/img.naturalHeight);
    c.drawImage(img,(w-img.naturalWidth*sc)/2,(h-img.naturalHeight*sc)*.5,sc*img.naturalWidth,sc*img.naturalHeight)
  }
  box(0,0,w,h,0,grad(0,0,0,h,'#031617f1','#07232498','#17302d64','#041c20d7','#03191bfa'));
  glow(.5*w,.41*h,.8*w,.69*h,kind==='cup'?'#ffb940':'#149788',kind==='cup'?.29:.21);
  const u=min(w/402,h/684);
  for(let side of [-1,1]){
    pack(w*(.5+.45*side),0,-side*(-.22+.16*sin(.77*t+side)),u);
    poly([-5,-40,6,-40,124,588,-124,588],grad(0,0,0,560,'#ffe89642','#fff2bc00'));
    back()
  }
  if(!wide){
   for(let s of [-1,1]){
    pack(.5*w+s*184*scale,h*.183,0,s*scale,scale);
    for(let i=0;i<5;i++){
      const x=-i*18,y=-77+11*i-1.6*i*i;
      const lit=.6+.4*sin(i*1.65+t*2.71);
      glow(x,y,10,10,'#ffc554',lit*.63);dot(x,y,2,'#ffecaf')
    }
    back()
   }
  }
  for(let i=0;i<36;i++){
    const v=frac(t*(.046+.036*rnd(i+183))+rnd(i+26));
    const x=rnd(i+192)*w+8*sin(i+v*5),y=(.98-v)*h;
    pack();alpha(.7*sin(PI*v));spark(x,y,scale*(.95+2.35*rnd(i+734)),i%5?gold:sea,v*3);back()
  }
 }
 function cartouche(text,y=55,co=gold,W=224){
   pack(201,y);
   const l=W/2;
   poly([-l,-15,l,-15,l+8,0,l,15,-l,15,-l-8,0],'#062427ed',co,1);
   spark(-l+9,0,4.7,co);spark(l-9,0,4.7,co);
   micro(text,0,0,12.4,co,'center',W-36);back()
 }
 function big(s,y,z=34,col=cream,W=360,x=201){
   label(s,x,y+3,z,'#031718',900,'Baloo','center',W,5);
   label(s,x,y,z,col,900,'Baloo','center',W,2)
 }
 function plate(x,y,w,h,co='#e4bc75',f=null,r=18){
   box(x,y+4,w,h,r,'#0211139c',ink,2);
   box(x,y,w,h,r,f||grad(0,y,0,y+h,'#194f48','#0c3636','#092326'),co,1.45);
   box(x+3.5,y+3.5,w-7,h-7,r-3,null,'#fcedbb40',.85)
 }
 function felt(x,y,W,H){
  pack(x,y);box(0,8,W,H,30,'#021616a8');
  box(0,0,W,H,29,grad(0,0,W*.4,H,'#6d3118','#bc783b','#5d301e','#c78347','#6d3018'),'#381e14',3);
  box(3,3,W-6,H-6,25,null,'#e3a65b',1.8);box(7,7,W-14,H-14,22,'#1d1912','#51311d',1.5);
  pack();box(10,10,W-20,H-20,20,grad(0,10,0,H-8,'#042d29','#09634e','#0f6e54','#0c4c42','#032826'));c.clip();
  glow(W/2,H*.48,W*.72,H*.64,'#3daa80',.55);
  if(!weave&&typeof document!=='undefined'){
   weave=document.createElement('canvas');weave.width=weave.height=256;
   const g=weave.getContext('2d');
   if(g){for(let i=0;i<12300;i++){g.fillStyle=i%2?'#ffffff20':'#00000045';g.fillRect(rnd(i+6)*256,rnd(i+541)*256,1+i%3,.9)}}
  }
  if(weave){pack();alpha(.57);c.scale(.54,.54);const pat=c.createPattern(weave,'repeat');if(pat){c.fillStyle=pat;c.fillRect(0,0,W*2,H*2)}back()}
  pack();alpha(.1);dot(W/2,H/2,80,null,'#ffe6c4',2.4);dot(W/2,H/2,75,null,cream,1.1);emblem(6,W/2,H/2,62,cream);back();
  c.setLineDash([4,5]);box(19,19,W-38,H-38,14,null,'#e4f0ba7a',1.2);c.setLineDash([]);
  back();
  for(let a of [12,W-12])for(let b of [12,H-12]){
    dot(a,b,5,'#4a2d13');dot(a,b,3.8,grad(0,b-4,0,b+4,'#fff0ab','#db8933'));line(a-1.3,b+1.3,a+1.3,b-1.3,'#765820',1)
  }
  back()
 }
 function matchup(y,pts,names,pics){
  for(let j=0;j<2;j++){
    const x=j?290:112,co=j?fire:ice,d=j?1:-1;
    plate(x-88,y-29,176,58,co,grad(0,y-27,0,y+29,...(j?['#a64c27','#762d22']:['#147f65','#075146'])),15);
    photo(pics[j],x+d*56,y,32.5,co);
    label(names[j],x-d*12,y+1,18,cream,800,'Baloo','center',64,2)
  }
  plate(161,y-31,80,62,gold,grad(0,y-30,0,y+30,'#264442','#071e23'),14);
  label(pts.join(' – '),201,y+2,27,gold,900,'Baloo','center',67)
 }
 return {wide,scale,layer,pack,back,alpha,grad,fill,box,oval,dot,poly,line,glow,label,micro,wrap,spark,medalRing,emblem,rays,shine,photo,popStar,shower,base,cartouche,big,plate,felt,matchup};
}

export function tirage116(c,w,h,t,data){
 if(data.still)t=3.25;
 const {images,m,at,roll}=data,names=data.names.map(clean);
 const {wide,layer,back,pack,alpha,base,cartouche,big,micro,label,wrap,line,dot,box,glow,grad,plate,matchup,felt,popStar,emblem}=outils(c,w,h,t,data);
 const prior=at>0?m.log[at-1].points:[0,0];
 base('table');
 layer(0,9);cartouche('TIRAGE COMMUN   ·   '+(at+1)+' / 6',54);
 big(stages[at],111,36);
 for(let k=0;k<6;k++){
  const f=k===at,x=201+(k-2.5)*35;
  if(f)glow(x,151,27,13,'#ffe774',.43);
  box(x-14,149,28,5,2.4,f?gold:k<at?sea:'#ffffff44')
 }
 matchup(216,prior,names,images.players);back();
 layer(424,-201);felt(13,282,376,310);
 pack(24,299);lancer(c,min(t,3.25),roll,{seed:at+27});back();
 back();
 const caption=['Un même tirage pour les deux joueurs. Chacun choisit où placer ses dés.',
 'Les racines se développent. Les trois dés se répartissent sur quatre critères.',
 'Chacun choisit aussi sa cible pour la floraison.',
 'Les attaques préparées en croissance se déclenchent.',
 'Le plus grand dé en Rendement protège la récolte du vol.',
 'Dernier tirage avant le verdict du jury.'][at];
 layer(0,-328);
 const k=soft((t-2.05)/.38);
 const lower=soft((t-.05)/.4);
 pack(0,(1-lower)*12);alpha(lower);
 plate(32,623,338,148,'#e5bf74','#062628e8',18);
 const center=201;
 if(k<1){
  pack();alpha(1-k);micro('LES DÉS ROULENT',center,660,14,sea);
  for(let i=0;i<3;i++){const j=.5+.5*cos(t*7-i*1.8);dot(center+(i-1)*13,682,2.2+1.2*j,cream)}back()
 }
 if(k>0){
  pack();alpha(k);micro('TIRAGE',98,666,14,sea);
  for(let i=0;i<3;i++){
    const s=pop((t-2.05-i*.07)/.36),x=166+i*55;
    if(s>0){pack(x,665,0,s);box(-21,-19,42,38,10,grad(0,-20,0,22,'#fffde3','#f7d99e'),gold,1.4);label(roll[i],0,1,23,ink);back()}
  }back()
 }
 wrap(caption,201,725,15.2,299,cream,2);back();back();back()
}


// Le médaillon est attribué au vainqueur désigné par l'arbitre, même en cas
// de départage. Le nul possède sa propre composition sans trophée.
export function victoire116(c,w,h,t,data){
 if(data.still)t=6;
 const {images,m}=data,names=data.names.map(clean);
 const {wide,layer,pack,back,alpha,base,cartouche,big,micro,label,wrap,line,dot,oval,box,glow,grad,plate,matchup,spark,popStar,poly,rays,shower,photo,emblem}=outils(c,w,h,t,data);
 const victor=m.winner===1?0:1,draw=!m.winner,tie=m.tieIndex>=0;
 const co=draw?ice:gold,elapsed=max(0,t-.82),a=sin(43*elapsed)*exp(-9*elapsed);
 const who=names[victor];
 base('cup');
 layer(418,-18);
 cartouche(draw?'DUEL  ·  6 ÉTAPES':'RÉSULTAT DU DUEL',65,co,209);
 const p=pop((t-.05)/.55);
 if(p>0){pack(201,123-12*(1-p),0,p);big(draw?'Match nul':'Victoire !',0,draw?42:52,co,351,0);back()}
 back();
 layer(6,-85,.99);
 const mgy=342;
 glow(201,mgy,292,271,draw?'#76eed2':'#ffd656',.39+abs(a)*.35);
 rays(201,mgy,t>0?302:0,t*.108,'#ffe992',27,.124);
 const pp=out(t/.37);
 pack(201,mgy,0,pp);dot(0,0,166,null,'#fff0ab4d',1);
 for(let i=0;i<54;i++){
  const u=i/54*turn;dot(cos(u)*164,sin(u)*164,1.25+.46*sin(i+t*2),'#ffedcd8c')
 }
 back();
 for(let side of [-1,1]){
  popStar(t-.85,201+side*125,320,106,side,17);
  popStar(t-2.58,201+side*110,256,97,side*3,11)
 }
 pack(0,a*4);
 oval(201,506,152,22,'#061c20');oval(201,500,151,21,grad(0,480,0,521,'#6a381d','#c2792b','#764316'),gold,1.5);
 oval(201,495,148,19,grad(0,476,0,513,'#fff5b4','#b27936','#ffe29b'),'#fff5c3',1.5);
 oval(201,495,141,16,'#123634');oval(201,495,118,12,'#001c1baa');
 const shock=unit(elapsed/.67);
 if(shock>0&&shock<1){
    pack();alpha(1-shock);oval(201,494,55+166*out(shock),3+36*shock,null,'#ffe896',4-3*shock);back()
 }
 if(!draw){
  pack(24,166);coupe(c,min(t,5),images.players[victor],{seed:3+victor});back()
 }else{
   const mix=pop((t-.13)/.69);
   if(mix>0)for(let j of [0,1]){const k=j?1:-1;pack(201+k*(87+71*(1-mix)),335+sin(t*3+j)*3,k*.07,mix);photo(images.players[j],0,0,76,j?fire:sea);back()}
   if(t>.72){pack(201,339,0,pop((t-.72)/.39));dot(0,0,31,ink,gold,2.2);label('=',0,0,38,gold);back()}
 }
 back();
 if(!draw){shower(t-.84,7,92);shower(t-2.49,46,48)}
 back();
 layer(418,-371);
 const f=pop((t-.89)/.49);
 if(f>0){
   pack(201,569+14*(1-f),-.042+sin(11*elapsed)*exp(-5*elapsed)*.1,f);
   for(let j of [-1,1]){
    pack(j*122,4,.09*j,j,1);poly([0,-20,67,-24,52,2,68,31,13,28,2,15],'#046250',ink,3);poly([8,-15,59,-19],null,gold,1.6,false);
    poly([4,8,15,28,30,20,20,4],'#063431',ink,1.5);back()
   }
   box(-153,-30,306,61,11,grad(0,-29,0,32,'#fdf2ba','#f7c24a','#ca6f1c'),ink,3.8);
   box(-149,-26,298,53,8,null,cream,1.45);
   for(let k of [-1,1])spark(131*k,0,9,'#74401c',0,5);
   label(draw?'Égalité parfaite':who==='Toi'?'Tu remportes le duel':who+' gagne !',0,0,27,'#33210f',900,'Baloo','center',230);back()
 }
 const q=out((t-1.42)/.55);
 pack(0,(1-q)*34);alpha(q);
 matchup(660,m.points,names,images.players);
 if(tie){
  const pair=m.sorted.map(row=>row[m.tieIndex]);
  micro(m.tieIndex===0?'DÉPARTAGE SUR LA PLUS FAIBLE NOTE':'DÉPARTAGE  ·  NOTE N° '+(m.tieIndex+1),201,727,12.5,cream);
  for(let j of [0,1]){
    const f=pop((t-1.88-j*.1)/.4);
    if(f>0){
      const win=j===victor;
      pack(j?271:131,771,0,f);
      plate(-38,-23,76,45,win?gold:'#658880',win?'#eec163':'#0a3735',12);
      label(pair[j],0,1,26,win?ink:cream);back()
    }
  }
  if(t>2.18){pack();alpha(soft((t-2.18)/.21));label(m.winner===1?'>':'<',201,771,29,gold);back()}
 }else{
  wrap(draw?'Les critères et le départage ne séparent pas les deux joueurs.':(m.points[victor]===4?'Les quatre critères remportés !':m.points[victor]+' critères remportés sur quatre.'),201,747,17,331)
 }
 back();back();back()
}

// Projection locale de deux tableaux authentifiés de la même journée.
// Si le tableau est grand, on ne dessine que les sept lignes proches du joueur.
export function classement116(c,w,h,t,data){
 if(data.still)t=6.5;
 const {day,me,before,after,portraits}=data;
 const {wide,layer,pack,back,alpha,base,cartouche,big,micro,label,wrap,line,dot,oval,box,glow,grad,plate,spark,popStar,poly,rays,shower,photo,emblem,shine}=outils(c,w,h,t,data);
 const mine=after.find(r=>r.id===me),was=before.find(r=>r.id===me);
 if(!mine||!mine.rank)throw Error('Classement absent');
 const first=was?.rank==null,old=first?[]:before,delta=first?0:was.rank-mine.rank;
 const promoted=delta>0,falls=delta<0,tied=after.filter(row=>row.rank===mine.rank).length>1;
 const crown=mine.rank===1&&(!was||was.rank!==1);
 const tint=crown?gold:falls?fire:sea;
 const t0=first?.56:1.55,move=soft((t-t0)/1.44),land=max(0,t-t0-1.44);
 const arrived=t>t0+1.18,detailed=t>t0+1.46;
 const firstRank=first?null:was.rank;
 const title=first?'Entrée au classement':delta===0?'Rang conservé':(promoted?'+':'−')+abs(delta)+' place'+(abs(delta)>1?'s':'');
 base('ranks');
 layer(0,28);
 const tag=data.simulation?'SIMULATION  ·  JOUEURS FICTIFS':(data.final?'RÉSULTAT FINAL':'PROVISOIRE')+'  ·  '+dateLabel(day).toUpperCase();
 cartouche(tag,49,data.simulation?'#ffcd8b':gold,274);
 big('Classement du jour',105,32,cream,348);
 const total=arrived?after.length:(first?after.length:old.length);
 micro(data.simulation&&!arrived?(after.length-old.length===1?'Un nouveau participant':'Deux nouveaux participants'):total+' joueurs  ·  Score sur 100',201,147,14.4,muted);
 back();
 layer(420,-160);
 const y0=220,step=63,band=54;
 const project=rows=>{
  let i=rows.findIndex(r=>r.id===me);if(i<0)i=0;
  const start=max(0,min(i-3,rows.length-7));
  return new Map(rows.slice(start,start+7).map((r,j)=>[r.id,{...r,pos:j}]))
 };
 const init=project(old),end=project(after),all=new Set([...init.keys(),...end.keys()]);
 const known=new Map(old.map(r=>[r.id,r]));
 const nameMine=data.alias?clean(mine.name):'Toi';
 const nmax=min(7,max(after.length,old.length)),vpad=.5*(7-nmax)*step;
 const showFrom=first?null:init.get(me);
 const centerOf=(row)=>y0+vpad+step*row.pos;
 const stripY=y0+vpad;
 const top=stripY-41,bot=stripY+(nmax-1)*step+41;
 if(first&&nmax<4){
  const f=pop((t-.14)/.55);
  if(f>0){pack(201,245,0,f);glow(0,0,123,71,'#ffc450',.36);emblem(5,0,0,38,gold);spark(-52,-3,6,cream);spark(52,-3,6,cream);back()}
  micro(data.final?'JOURNÉE TERMINÉE':'PREMIER CLASSEMENT',201,304,13,cream);
 }
 pack();box(4,max(166,top-12),394,bot-top+28,12,null);c.clip();
 const yy=(id,p)=>{
   const a=init.get(id),b=end.get(id);
   return (a?centerOf(a):centerOf(b))*(1-p)+(b?centerOf(b):centerOf(a))*p
 };
 if(!first&&delta){
  const a=yy(me,0),b=yy(me,move);
  if(move>0&&t<t0+2.35){
    pack();alpha(unit((2.35-t+t0)*1.8));
    line(12,a,12,b,tint,3);
    for(let i=0;i<9;i++){
     const y=a+(b-a)*i/8;
     dot(12,y,2.5+i*.18,tint);glow(12,y,12,10,tint,.4)
    }
    back()
  }
 }
 function row(id,isMe){
  const a=init.get(id),b=end.get(id),origin=known.get(id),aa=a||origin;
  const isNew=!aa,cur=b||a;
  const dur=isMe?1.44:1.12;
  const start=t0+(isMe?0:.1+.064*min(5,cur.pos));
  const q=soft((t-start)/dur);
  const reveal=!a?out((t-(first?.34:2.43)-.124*cur.pos)/.6):b?1:1-q;
  if(reveal<=0)return;
  const switched=q>.52||!a;
  const curData=switched?b||a:a;
  const y=yy(id,q)+(isMe&&!first?(falls?1:-1)*8*sin(land*16)*exp(-6*land):0);
  const x=201+(a?b?0:-q*200:216*(1-reveal));
  const raised=!first&&isMe?sin(q*PI):0;
  const focus=!!(isMe&&(detailed||(!first&&was.rank===1&&!switched)));
  const main=focus?tint:sea;
  pack(x,y,-.021*raised,1+.046*raised,1+.046*raised);alpha(reveal);
  if(isMe){glow(0,0,200,45,main,.33+raised*.34);if(raised>.1)box(-182,-19,364,55,14,'#001819c9')}
  const bg=isMe?grad(0,-28,0,27,...(focus&&crown?['#a16a1d','#563414']:focus&&falls?['#823921','#572918']:['#0c8464','#074536'])):
     grad(0,-27,0,27,'#123e3e','#082628');
  box(-179,-25,358,55,13,'#00171c8d');
  box(-179,-27,358,54,13,bg,isMe?main:'#83bca664',isMe?2.3:1.25);
  if(isMe){
   pack();box(-177,-25,354,50,12,null);c.clip();shine(-177,-25,354,50,unit((t-t0-1.4)/.86));back();
  }
  const rank=curData.rank;
  const badge=[null,'#ffd46b','#cae3e8','#f4ac77'][rank];
  if(badge){
   dot(-154,0,16.3,'#021717');dot(-154,0,15,grad(-154,-16,-154,15,'#fff8d9',badge,badge));
   dot(-154,0,12.4,null,'#3726115a',.9);
  }
  label(rank,-154,1,rank<100?18:14,badge?ink:cream,800,'Baloo','center',34);
  photo(portraits[curData.buddie],-112,0,21.4,isMe?main:badge||'#b7d0bc');
  label(isMe?nameMine:clean(curData.name),-82,-7,17.4,isMe?cream:'#eff6dd',800,'Baloo','left',119);
  const record=curData.w+' V  '+curData.d+' N  '+curData.l+' D';
  micro(record,-82,12,11.8,isMe?'#fff5d5':muted,'left',117);
  if(b&&arrived){
    const shift=isNew?0:aa.rank-b.rank;
    if(shift){
     const u=shift>0?1:-1,col=isMe?cream:shift>0?sea:fire;
     poly([49,4*u,55,-4*u,61,4*u],col);micro(abs(shift),69,1,12,col,'left',29)
    }else if(isNew&&!first)micro('NOUV.',69,1,10.5,gold,'center',44);
    else if(!first)micro('–',65,1,16,muted)
  }
  line(98,-14,98,14,'#fffddd42');
  const val=(a&&b&&q>0&&q<1)?Math.round((a.pts+(b.pts-a.pts)*q)*10)/10:curData.pts;
  label(num(val),164,1,21,isMe?cream:gold,800,'Baloo','right',59);
  back()
 }
 for(let id of all)if(id!==me)row(id,false);
 row(me,true);back();
 if(crown){
   const cy=yy(me,1);
   popStar(t-t0-1.49,48,cy,73,3,12);popStar(t-t0-1.49,354,cy,73,4,12)
 }
 if(first&&nmax<4)micro('Victoires  ·  Nuls  ·  Défaites',201,539,13,muted);
 back();
 layer(0,-397);
 const body=out((t-.07)/.41);
 pack(0,23*(1-body));alpha(body);
 plate(25,655,352,141,detailed?tint:'#caaa73','#082a2ce8',19);
 if(!detailed){
   micro(first?'PREMIER DUEL':'TON RANG',201,692,14,muted);
   big(first?'Classement en cours':rang(firstRank)+' sur '+old.length,744,26,cream,305)
 }else{
   const z=pop((land-.012)/.45);
   if(z>0){pack(201,697,0,z);big(title,0,26,tint,300,0);back()}
   const msg=first?(data.alias?nameMine+'   ·   ':'')+rang(mine.rank)+' sur '+after.length:
     rang(was.rank)+'   →   '+rang(mine.rank)+' sur '+after.length;
   label(msg+(tied?' à égalité':''),201,742,21,cream,800,'Baloo','center',321);
   micro(crown?(tied?'En tête à égalité':'En tête du classement'):falls?'Après les nouveaux duels':'Score sur 100',201,772,12.8,tint)
 }
 back();back();
 if(crown){layer(0,0);shower(land,1,41);back()}
 back()
}
