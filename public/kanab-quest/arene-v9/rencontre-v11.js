// Ce lecteur ne possède pas de générateur de dés. Cup.match fournit les deux
// séries, les corrections de floraison et le verdict dans leur édition originale.
const ties=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const movesOf=e=>[e.a,e.b];
const cardsOf=move=>[move.id,move.extra].filter(Boolean);
function timeline(m) {
 if(!m||m.log?.length!==6||m.a.id===m.b.id||![8,9].includes(m.a.edition)||m.a.edition!==m.b.edition||[m.a,m.b].some(p=>!(p.id>0)))throw Error('Rencontre incompatible');
 const clips=[];let duration=0;
 function add(kind,at,length,side=0,id=0){
   clips.push({kind,at,side,id,start:duration,length});duration+=length;
 }
 add('intro',-1,3450);
 for(const [at,e] of m.log.entries()){
  const a=e.a,b=e.b,sides=movesOf(e);
  if(e.at!==at||!ties(a.dice.slice().sort(),b.dice.slice().sort()))throw Error('Séries incompatibles');
  add('table',at,at===2?5450:4900);
  if(sides.some(x=>x.boost!==-1))add('powers',at,2350);
  if(at===3)add('strike',at,2780);
  const same=ties(cardsOf(a),cardsOf(b))&&ties(a.bonus,b.bonus)&&a.shield===b.shield&&a.danger===b.danger&&a.loss===b.loss&&a.shieldGain===b.shieldGain;
  for(let i=0;i<(same?1:2);i++){
   for(const id of cardsOf(sides[i]))add('botte',at,2850,same?'both':i,id);
  }
  if(at===4){
    const equal=['danger','loss','shield'].every(k=>a[k]===b[k])&&a.faces[3]===b.faces[3]&&a.faces[3]===Math.max(...a.faces)&&b.faces[3]===Math.max(...b.faces);
    if(equal)add('farm',at,3610,'both');
    else{add('farm',at,3610,0);add('farm',at,3610,1)}
  }
  add('scores',at,at===2||at===4?3710:3260);
 }
 add('jury',5,4020);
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
 const {kind,at,side,id,length}=clip;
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
  const phase=result?'Scores après l’étape':t<1380?'Tirage commun':t<2690?'Placement des dés':at===2?'Cibles pour la floraison':at===3?'Double attaque':sides.some(g=>cardsOf(g).length)?'Bottes jouées':'Placement validé';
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
  if(!result&&t<1450){
   for(let k=0;k<3;k++){
    const age=p(55+92*k,838),r=out(age);
    if(!age)continue;
    const X=201+99*(k-1),start=201+37*(k-1);
    const x=mix(start,X,r);
    const lift=115*abs(sin(PI*age*2.35))*Math.pow(1-age,1.34);
    const y=390-125*(1-r)-lift;
    const radius=75*(.42+.58*out(age*2))*(1+.11*lift/100);
    layer(0,-16*p(1040,380));alpha(1-smooth(p(1030,390)));
    oval(x,423,34-lift*.11,9-lift*.03,'#001c20ab');
    die(roll[k],x,y,radius,2*PI*(1-r),2*PI*(1-age)*(k%2?1:-1),(.72-k*.46)*(1-age));
    burst(x,405,p(690+k*92,410),42);restore()
   }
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
   c.save();f(c,w,h,min(t,({botte:2690,strike:2490,farm:3430,jury:3290})[kind]),data);c.restore();
 }
 if(!still&&((length-t<132&&kind!=='end')||(t<128&&kind!=='intro'))){
   const z=smooth(1-min(t,length-t)/132);
   c.fillStyle='rgba(2,22,25,'+(.87*z)+')';c.fillRect(0,0,w,h)
 }
 c.restore()
}
