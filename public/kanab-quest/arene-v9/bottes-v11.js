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
