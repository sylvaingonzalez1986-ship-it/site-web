// Trophée du championnat. Toutes les poses se calculent à partir du temps fourni.
// Repère local 354 × 342. Le socle touche le podium à 0,82 s.
const moulures=new Map();
function forme(s){
 let p=moulures.get(s);
 if(!p){p=new Path2D(s);moulures.set(s,p)}
 return p;
}
export function coupe(c,t,portrait,opts={}){
 const {sin,cos,min,max,PI,sqrt,exp}=Math, TAU=2*PI;
 const clamp=x=>max(0,min(1,x)),phase=(a,b)=>clamp((t-a)/(b-a)),smooth=x=>x*x*(3-2*x);
 const seed=(Number(opts.seed)||0)%103;
 t=min(5,max(0,t));if(!t)return;
 const dark='#271712',line='#512914',bronze='#953809',amber='#ffb51e',butter='#ffe689',sun='#fffacc';
 const push=(x=0,y=0,a=0,w=1,h=w)=>{c.save();c.translate(x,y);if(a)c.rotate(a);if(w!==1||h!==1)c.scale(w,h)};
 const pop=()=>c.restore();
 const mirror=fn=>{for(const k of [-1,1]){push(0,0,0,k,1);fn(k);pop()}};
 function g(x,y,x1,y1,...arr){
  const p=c.createLinearGradient(x,y,x1,y1);
  arr.forEach((v,i)=>Array.isArray(v)?p.addColorStop(v[0],v[1]):p.addColorStop(i/(arr.length-1),v));
  return p;
 }
 const bar=(w,y=0)=>g(-w,y,w,y+4,'#7d2f07',[.055,'#ffc038'],[.11,'#ffffb3'],[.17,'#e68b13'],[.25,'#ffc83a'],[.39,'#fff5b0'],[.48,'#ffe055'],[.67,'#eb8009'],[.77,'#ad490b'],[.86,'#ffb722'],[.935,'#ffe97b'],'#813209');
 const edge=(x,y,r)=>g(x-r*.68,y-r,x+r*.68,y+r,sun,'#ffcd42','#ffe575','#fffcd5','#a84905','#e47b09','#ffe679');
 const jade=w=>g(-w,0,w,0,'#072625','#106a56','#49bc91','#126552','#0b4843','#06292b','#10574b','#3aa57c','#062729');
 function paint(path,f,s,n=1){
  if(f){c.fillStyle=f;path?c.fill(path):c.fill()}
  if(s){c.strokeStyle=s;c.lineWidth=n;path?c.stroke(path):c.stroke()}
 }
 const p=(s,...a)=>paint(forma(s),...a);
 function forma(s){return typeof s==='string'?forme(s):s}
 function oval(x,y,r,h,f,s,n){
  c.beginPath();c.ellipse(x,y,r,h,0,0,TAU);paint(null,f,s,n);
 }
 function clip(s){c.save();c.clip(forma(s))}
 function glint(x,y,r,start,d=.6){
  const a=phase(start,start+d),v=sin(PI*a)**1.5;
  if(v<.008)return;
  push(x,y,(a-.5)*.8,v*r);
  const glow=c.createRadialGradient(0,0,0,0,0,1.3);
  glow.addColorStop(0,'#fffef5');glow.addColorStop(.24,'#ffeb8380');glow.addColorStop(1,'#ffb81700');
  oval(0,0,1.3,1.3,glow);
  const shape='M0 -1.32 Q.07 -.12 1 0 Q.08 .08 0 1.32 Q-.07 .1 -1 0 Q-.06 -.1 0 -1.32Z';
  p(shape,'#ffffef');c.rotate(PI/4);c.scale(.53,.44);p(shape,sun);
  pop();
 }
 // Balayages dans les seules surfaces métalliques.
 function reflection(){
  const wave=10*sin(2.6*t+.1*seed);
  for(const [a,b] of [[.78,1.82],[2.12,3.54],[3.96,5.1]]){
   const u=phase(a,b);if(!u||u===1)continue;
   const x=-245+485*u+wave;
   c.fillStyle=g(x-63,146,x+63,172,'#fffdd000','#fff9bd19','#fffddd04','#ffffb073','#fff9cd10','#fffdd03f','#fff8b000');
   c.fillRect(-180,-10,360,360);
  }
 }
 function gem(x,y,r){
  push(x,y,0,r);
  const a='M0 -1 L.77 -.27 .68 .25 0 1 -.68 .25 -.77 -.27 Z';
  p(a,'#103a36',line,.33);p(a,edge(0,0,1),sun,.055);c.scale(.75,.75);
  p(a,'#064541','#174234',.1);
  p('M0 -1 L.77 -.27 0 -.03 -.77 -.27Z','#73fbb7');
  p('M0 -1 L0 -.03 -.77 -.27Z','#ddffe7');
  p('M-.77 -.27 L0 -.03 0 1 -.68 .25Z','#05966b');
  p('M.77 -.27 L0 -.03 0 1 .68 .25Z','#005348');
  p('M-.68 .25 L0 .47 .68 .25 0 1Z','#4ee5ac');pop();
 }
 // Lauriers : ouverture décalée des deux rangs de feuilles sur la même branche.
 function branch(k){
  const u=1-(1-phase(.74,2.1))**2, bend=(1-u)*.13;
  if(!u)return;
  const point=s=>[24+124*sin(1.51*s),297-123*(1-cos(1.51*s))-18*s];
  const stem=new Path2D();stem.moveTo(24,297);
  for(let n=1;n<=30;n++)stem.lineTo(...point(n*u/30));
  p(stem,null,dark,6);p(stem,null,g(0,291,0,132,'#f49b15',sun,amber),3.6);
  for(let i=0;i<10;i++){
   const s=.11+i*.096;if(u<s)continue;
   const [x,y]=point(s);
   // La croissance d'une feuille commence lorsque la branche atteint son nœud.
   const born=.74+1.36*(1-sqrt(1-s));
   for(const side of [-1,1]){
    const q=phase(born+.024*(1+side),born+.52+.024*(1+side));
    if(!q)continue;
    const spread=1-(1-q)**3+.18*sin(PI*q*2)*q;
    const angle=-s*1.52+side*(.14+.57*spread)+bend+.045*sin(t*4-i*.44+k*.4)*(1-phase(2.8,5));
    const length=(24+8*sin(PI*s))*(side>0?1:.86);
    push(x,y,angle,length*spread,spread*(10+sin(PI*s)*5));
    const leaf='M0 0 Q.22 -.87 1 0 Q.53 .77 0 0Z';
    p(leaf,g(.42,-.45,.62,.48,'#fffabd','#ffdb62','#d1730c','#913b09'),dark,.11);
    p('M0 0 Q.22 -.87 1 0 Q.33 -.27 0 0',sun);
    p('M0 0 Q.49 .12 1 0 Q.25 .78 0 0',g(.2,0,1,.3,'#9b480a','#ffae16','#ffe779'));
    p('M0 0 Q.39 -.1 .85 -.01',null,'#ffe894',.05);
    pop();
   }
  }
 }
 // Rubans de bronze doré, avec chanfreins et reflets d'arêtes.
 function handle(){
  const curve='M76 101 C98 89 124 78 135 97 C157 136 104 169 66 178';
  const loop='M73 105 C101 86 122 90 118 106 C116 113 108 115 104 108';
  const trail='M126 140 C115 160 110 182 74 188 C62 190 58 180 65 176';
  function ribbon(s,n,y,y2){
   p(s,null,dark,n+4);
   p(s,null,g(0,y,0,y2,'#ffdd60','#ef8f0d','#943405','#e9880a','#fff490'),n+1.4);
   p(s,null,g(0,y,0,y2,'#fffcc5','#ffdf61','#f8a11e','#ffe470','#a74708'),n*.68);
   push(-1,-1.7);p(s,null,g(0,y,0,y2,'#ffffdd','#ffe883','#fff9a4','#fff589','#ffbe22'),n*.21);pop();
  }
  ribbon(trail,6,137,190);ribbon(curve,13.2,90,176);ribbon(loop,7.9,92,115);
  oval(104,108,5,5,edge(104,108,5),line,1.4);
  oval(103,107,2.1,2.1,sun);
  p('M125 86 Q138 85 144 69 Q148 93 138 102 Z',edge(136,87,11),dark,2);
  p('M136 94 Q142 87 144 76',null,'#ab5411',1.8);
  gem(136,99,9);
  p('M122 146 Q137 134 153 130 Q144 151 115 159 Z',edge(136,143,12),dark,2.1);
  p('M120 154 L146 137 Q128 154 120 154','#a54607');
 }
 // Piédestal émaillé et collerettes.
 function base(){
  const foot='M-81 302 L81 302 L81 314 C81 330 -81 330 -81 314Z';
  p(foot,bar(82),dark,3.5);
  oval(0,302,81,10,edge(0,302,10),line,1.6);
  const blk='M-69 274 L69 274 L75 305 C66 316 -66 316 -75 305Z';
  p(blk,jade(76),dark,2.8);
  clip(blk);
  p('M-65 274 L-69 316 M65 274 L69 316',null,'#70efad',2.4);
  p('M-58 275 L-61 313 M58 275 L61 313',null,'#d79631',1.35);
  p('M-73 301 C-54 310 54 310 73 301',null,'#3ac390',1.4);
  p('M-79 275 Q-19 291 79 275 L79 282 Q-7 297 -79 283Z','#02191770');
  pop();
  const lip='M-70 268 Q0 255 70 268 L70 276 C61 286 -61 286 -70 276Z';
  p(lip,bar(70),line,2.5);
  oval(0,268,70,8,edge(0,269,8),line,1.5);
  const neck='M-28 209 C-12 244 -20 248 -50 260 Q-57 262 -56 268 Q0 279 56 268 Q57 262 50 260 C20 248 12 244 28 209Z';
  p(neck,bar(49),line,2.8);clip(neck);
  p('M-19 233 Q-19 253 -45 268 L-28 269 Q-7 247 -12 232Z','#fffbbe');
  p('M17 228 Q15 256 46 271 L31 271 Q4 246 10 227Z','#81320a80');
  p('M-55 262 Q0 270 55 262',null,bronze,2);reflection();pop();
  oval(0,238,28,8,bar(29),line,2.4);
  oval(0,230,33,8,bar(35),line,2.6);
  oval(0,224,30,7,jade(31),line,2.1);
  gem(0,232,9.5);
  mirror(()=>{
   p('M10 296 Q23 287 38 292 L24 295 L43 299 Q28 301 10 296',g(0,289,0,300,sun,amber,bronze),line,.8);
   p('M46 295 l4 -4 4 4 -4 4Z',butter);
   oval(65,294,2,2,sun);
  });
  gem(0,296,15);
  clip(foot);reflection();pop();
 }
 function bowl(){
  const shell='M-86 78 L86 78 C82 168 61 208 20 223 Q0 230 -20 223 C-61 208 -82 168 -86 78Z';
  p(shell,bar(88),dark,3.8);
  clip(shell);
  p(shell,g(0,83,0,222,'#89470888','#ad4c0533','#eee36000','#cb620668','#852604c0'));
  mirror(()=>{
   p('M64 91 C76 148 24 200 11 219 Q73 187 77 91Z','#fff2a1ad');
   p('M55 92 Q64 168 7 211 Q76 165 63 92Z','#9f3b0854');
   for(let i=0;i<5;i++){
    push(0,225,.19*i+.12,1,1);
    p('M0 0 Q-16 -23 0 -41 Q16 -23 0 0Z',g(-8,0,8,0,'#a33905','#fff490','#f8a31c','#924509'),bronze,1.2);
    pop();
   }
   p('M60 167 Q80 129 78 100 Q85 128 60 167Z','#fff9d8');
  });
  p('M-93 78 H93 L90 95 Q0 121 -90 95Z',g(0,95,0,107,'#783209','#dd7912'));
  p('M-87 93 Q0 115 87 93',null,sun,2.1);
  reflection();pop();
  const rim='M-93 76 Q0 61 93 76 L93 87 C91 100 -91 100 -93 87Z';
  p(rim,bar(94),dark,3.1);clip(rim);
  p('M-93 84 C-87 98 87 98 93 84',null,'#fff9b2',2);
  reflection();pop();
  oval(0,76,93,12,edge(0,76,12),dark,2.7);
  oval(0,76,83,7,g(0,68,0,83,'#ffb928','#893004','#351510','#a0470b'),line,1.4);
  p('M-90 76 C-68 92 65 93 90 76',null,'#ffffbb',1.8);
 }
 function star(){
  push(0,49,.09*sin(t*4)*exp(-t),.91+.135*sin(phase(.83,1.51)*PI));
  mirror(()=>{
   p('M14 -1 Q36 4 54 -11 Q48 7 21 9 Q37 11 45 8 Q35 22 15 18Z',edge(31,2,18),dark,2.6);
   p('M23 6 L45 -2 M22 14 L34 14',null,'#9b480a',1.7);
  });
  const a=new Path2D(),v=[];
  for(let i=0;i<10;i++){
   const r=i%2?16:33.5,x=r*sin(i*PI/5),y=-r*cos(i*PI/5);
   v.push([x,y]);a.lineTo(x,y)
  }
  a.closePath();p(a,edge(0,0,33),dark,5);p(a,null,sun,1.65);
  c.scale(.88,.88);
  for(let i=0;i<10;i++){
   const f=new Path2D();f.moveTo(0,0);f.lineTo(...v[i]);f.lineTo(...v[(i+1)%10]);f.closePath();
   p(f,['#ffbc17','#fff298','#e89209','#ffcb38','#ac4a04','#ffcb2c','#a63c03','#ffe577','#dd7700','#fffddb'][i]);
  }
  gem(0,1,10.5);pop();
 }
 function badge(){
  const q=phase(.93,1.84),punch=sin(PI*q)**2;
  push(0,151,0,1+.095*punch);
  oval(0,4,58,58,'#6c2b0aae');
  oval(0,0,57,57,edge(0,0,58),line,3);
  oval(0,0,52.6,52.6,'#482609',sun,1.2);
  for(let i=0;i<44;i++){
   const a=TAU*i/44;oval(50*sin(a),50*cos(a),1.6,1.6,i%2?butter:'#e59218');
  }
  oval(0,0,47,47,edge(0,0,50),line,1.2);
  oval(0,0,43.5,43.5,jade(44),dark,2);
  c.save();c.clip();
  const k=smooth(phase(1.05,1.72));
  if(portrait&&(portrait.naturalWidth||portrait.width)){
   const w=portrait.naturalWidth||portrait.width,h=portrait.naturalHeight||portrait.height;
   c.save();c.globalAlpha*=k;
   const scale=(1.34-.34*k)*113/w;
   c.drawImage(portrait,-w*scale/2,-h*scale*.327,w*scale,h*scale);
   c.restore();
  }
  if(!portrait||k<1){
   c.save();if(portrait)c.globalAlpha*=1-k;
   for(let i=-3;i<=3;i++){
    push(0,14,i*.43,1,1-.16*Math.abs(i));
    p('M0 0 Q-8 -22 0 -46 Q8 -22 0 0',edge(0,-22,27));
    pop();
   }
   p('M0 11 V24',null,amber,2);c.restore();
  }
  const shade=c.createRadialGradient(0,-1,30,0,0,44);
  shade.addColorStop(0,'#220d0000');shade.addColorStop(1,'#0a1c17b0');c.fillStyle=shade;c.fillRect(-45,-45,90,90);
  p('M-44 4 Q2 -17 44 -16 L31 -47 H-41Z',g(-15,-41,-8,-11,'#ffffff50','#fffffe05'));
  c.translate(0,-150);reflection();pop();
  mirror(()=>gem(55,0,7));pop();
 }
 push(177,0);
 c.lineJoin='round';c.lineCap='round';
 const entry=smooth(phase(0,.29));
 const jump=phase(.18,.82);
 const bounce=phase(.82,1.13),tap=phase(1.13,1.44);
 const settle=t<.82?0:sin((t-.82)*31)*exp(-8*(t-.82));
 const size=.32+.68*smooth(phase(.21,.8));
 const y=325-27*entry*(1-jump)-41*4*jump*(1-jump)-9*sin(PI*bounce)-2*sin(PI*tap);
 const z=(settle<0?.040:.072)*settle+.085*sin(PI*phase(.05,.29));
 const spin=-.21*(1-entry)+.063*sin(TAU*jump)+.035*settle;
 c.globalAlpha*=entry;
 mirror(branch);
 push(0,y,spin,size*(1+z),size*(1-z));c.translate(0,-325);
 mirror(handle);base();bowl();star();badge();
 for(const [x,yy,r,a] of [[-60,81,18,.53],[23,268,16,.82],[82,79,15,1.02],[0,21,14,1.18],[-34,115,17,1.46],[35,185,12,1.88],[138,95,13,2.07],[-72,286,13,2.49],[60,88,16,2.96],[-133,92,16,3.61],[0,296,13,3.79],[-37,111,19,4.14],[99,91,16,4.5]])glint(x,yy,r,a);
 pop();pop();
}
