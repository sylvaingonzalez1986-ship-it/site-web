/* Kanab Quest — signatures de la table. Le moteur fournit les variations nettes.
   Une seule horloge pour l'impulsion, le geste du personnage et les cases touchées. */
(()=>{
'use strict';
if(window.Signatures15)return;
const {sin,cos,PI,max,min,abs,exp}=Math,TAU=2*PI;
const unit=x=>max(0,min(1,x)),S=x=>(x=unit(x),x*x*(3-2*x)),step=(a,b,t)=>S((t-a)/(b-a));
const peak=(a,b,c,t)=>step(a,b,t)*(1-step(b,c,t));
const swing=(p,f=18,d=7)=>p<=0?0:sin(p*f)*exp(-d*p);
// Le geste est lié à l'accessoire réellement tenu par la marionnette.
// Sommet du geste, élévation de la main, allonge, protection du bras libre,
// rotation du poignet, reprise du geste et teinte de l'émail.
const gestures=[null,
 ['Monde en équilibre',.49,14,9,15,.39,0,'#83ecfb'],
 ['Toile tendue',.42,30,16,19,-.61,1,'#ffd3e1'],
 ['Étincelle',.38,29,25,11,.72,2,'#ffb341'],
 ['Accord sur le manche',.47,-8,4,30,.84,3,'#ec91e6'],
 ['Éclair en revers',.41,26,8,19,.93,2,'#ffe770'],
 ['Sucre en suspension',.45,17,14,2,-.26,1,'#ffafb8'],
 ['Couronne de fleurs',.54,32,-4,7,-.38,0,'#fee6ba'],
 ['Haltère à bout de bras',.51,41,-2,23,.09,1,'#9bdbff'],
 ['Éclairs en éventail',.38,28,21,-4,-.78,2,'#71ffd6'],
 ['Bouquet déployé',.46,21,6,12,.73,1,'#c9ef74'],
 ['Santé',.57,34,14,2,.19,0,'#ff9bba'],
 ['Nœud délié',.43,17,21,11,-.48,1,'#fff3c1'],
 ['Soin lancé',.5,35,7,24,-.29,1,'#8de6bd'],
 ['Vague montante',.53,23,11,-3,.88,2,'#87effc'],
 ['Planche en travers',.4,6,-5,25,-.68,0,'#cb9bea'],
 ['Orbite',.54,28,14,17,.59,3,'#a6bdff'],
 ['Ballon en suspension',.59,39,-6,9,-.35,1,'#ff906c'],
 ['Éclosion',.5,16,9,5,.54,0,'#ffd5fc'],
 ['Sauce relevée',.44,12,17,-4,.71,2,'#f9a868'],
 ['Panier à la volée',.4,28,12,3,.24,1,'#f6909f'],
 ['Page tournée',.52,10,-7,14,.9,1,'#f0deb2'],
 ['Pétales en rempart',.5,24,-9,30,-.31,0,'#e1faff'],
 ['Trait de lumière',.39,23,16,7,.98,2,'#72ebff'],
 ['Vapeur en spirale',.55,26,2,14,-.28,1,'#ffb567'],
 ['Basse marquée',.44,12,4,8,-.38,3,'#ffa5d4'],
 ['Glace en équilibre',.6,24,7,14,-.14,0,'#f49ddd'],
 ['Pot scellé',.48,-9,22,18,.27,1,'#fccb7b'],
 ['Croissant en arc',.57,26,11,5,-.87,1,'#adc7ff'],
 ['Ananas lancé',.42,34,12,8,.56,2,'#ffdf67'],
 ['Zeste pressé',.36,20,19,14,-.72,2,'#ffed61'],
 ['Plateaux en balance',.59,24,9,-7,.41,3,'#eed280'],
 ['Double étincelle',.35,32,14,5,.62,2,'#fff29a'],
 ['Plume en parade',.49,7,-18,27,.56,1,'#b3cfa9'],
 ['Pot à hauteur d’épaule',.5,30,4,9,-.41,0,'#f3bf85'],
 ['Part découpée',.43,20,17,4,-.83,1,'#ffe17b'],
 ['Mangue jonglée',.49,36,13,10,.21,2,'#ffad52'],
 ['Loupe braquée',.53,7,-20,8,-.24,2,'#a3ebeb'],
 ['Plant dressé',.51,27,6,18,.45,1,'#c1ff8a'],
 ['Fleurs balancées',.52,18,14,3,-.25,3,'#ffadde'],
 ['Mallette ouverte',.55,-4,15,20,.17,1,'#d7c6a9'],
 ['Visa accordé',.46,20,-7,6,.31,2,'#87efc5'],
 ['Contretemps',.55,29,2,9,-.47,3,'#ff8fd2'],
 ['Paquet tendu',.5,11,23,10,-.3,0,'#8af5d9'],
 ['Cœur en bouclier',.47,19,-23,33,.25,1,'#ff94a0'],
 ['Cloche frappée',.4,20,19,6,-.88,2,'#ffd365'],
 ['Boules déplacées',.44,13,8,-5,.34,3,'#ff98ba'],
 ['Étoile du chapeau',.5,35,-6,16,.47,1,'#ba9cff'],
 ['Coupon doublé',.47,8,13,7,.83,1,'#edc68d'],
 ['Tintement',.59,28,7,6,-.63,3,'#ffd96c'],
 ['Lune fleurie',.5,19,10,5,-.55,2,'#a0d4ff'],
 ['Plant levé',.48,33,3,16,.33,1,'#b1e987'],
 ['Bidon en barrage',.47,8,-8,31,.45,0,'#ff927a']
];
// Accents de la scène, instant du contact et inclinaison de la plaque.
const cards={
 3:['Souffle','#93f3ea',.45,-1],5:['Pluie fine','#7df2ff',.46,1],13:['Ombre portée','#c9a9ff',.47,-1],
 14:['Aiguille','#fed38a',.49,1],15:['Attache','#a9fb8f',.55,1],16:['Suspension','#d4e899',.44,-1],
 17:['Pousse','#b5ff92',.52,1],18:['Rayon','#fe9e8c',.38,-1],19:['Tic','#ffd67e',.51,1],
 20:['Éclat','#b5f7ff',.45,-1],24:['Réserve','#6bebff',.48,1],26:['Extraction','#b6ddff',.49,-1],
 29:['Feuille','#ceee78',.51,1],30:['Sonde','#75eae2',.4,-1],32:['Mise au point','#a5e8ff',.53,1],
 34:['Interception','#ffb764',.43,1],35:['Isolement','#f6d69d',.54,-1],36:['Taille','#ff9e7b',.48,1],
 37:['Bouture','#b8e889',.55,-1],38:['Rosée','#83f4f1',.42,1],39:['Racines','#e5bf74',.5,1],
 40:['Réglage','#fe986a',.51,1],41:['Entraide','#e6ee96',.47,-1],42:['Ventilation','#93dae9',.44,1]
};
// Chaque famille a un rythme propre et une grammaire de geste, en plus de la
// signature de l'accessoire de chaque membre. Le contact ne dépend jamais du score.
const families=[null,
 {name:'Relancer',beat:.43,lift:1.55,reach:.86,guard:.62,wrist:1.7,arc:1},
 {name:'Retourner',beat:.49,lift:.82,reach:1.28,guard:.71,wrist:2.1,arc:-1},
 {name:'Ajouter',beat:.42,lift:1.33,reach:1.43,guard:.66,wrist:.55,arc:0},
 {name:'Dupliquer',beat:.53,lift:1.12,reach:1.6,guard:1.3,wrist:.78,arc:1},
 {name:'Garder',beat:.57,lift:.69,reach:.32,guard:1.47,wrist:.42,arc:-1},
 {name:'Bouclier',beat:.34,lift:.4,reach:.23,guard:2.2,wrist:.22,arc:0},
 {name:'Botte en plus',beat:.55,lift:1.17,reach:1.35,guard:.94,wrist:1.15,arc:1}
];
const outline='#102a2a',ivory='#fff9dc',mint='#86ffcc',gold='#ffd36d',warm='#ffb08d';
function path(c,d,f,w=0,k=outline){
 const p=typeof d==='string'?new Path2D(d):d;
 if(f){c.fillStyle=f;c.fill(p)}
 if(w){c.lineWidth=w;c.strokeStyle=k;c.stroke(p)}
}
function orb(c,x,y,r,f,w,k){
 if(r<.01)return;
 const p=new Path2D();p.arc(x,y,r,0,TAU);path(c,p,f,w,k)
}
function star(c,x,y,r,a,f){
 c.save();c.translate(x,y);c.rotate(a);c.scale(r,r);
 path(c,'M0 -1Q.12 -.1 .74 0Q.14 .1 0 1Q-.14 .1 -.74 0Q-.12 -.1 0 -1',f);
 c.restore()
}
const familyMarks=[
 '', // Relancer, retourner, ajouter, copier, garder, bloquer, doubler la Botte
 'M12 -5A13 13 0 1 0 10 8M1 -5H12V-16',
 'M-15 -4Q-4 -21 15 -7M7 -15L15 -7L4 -5M15 4Q4 21 -15 7M-7 15L-15 7L-4 5',
 'M-15 1H-5V11M5 11V1H15M15 -7H5V-17M-5 -17V-7H-15',
 'M-14 3V-13H2V-8M-5 -4H12V13H-5Z',
 'M-12 -14H12V15L0 6L-12 15Z',
 'M0 -14Q8 -8 14 -9L12 3Q10 10 0 16Q-10 10 -12 3L-14 -9Q-8 -8 0 -14Z',
 'M-13 9L-17 -9L-6 -12L-5 -7M-4 -6L11 -11L17 9L1 14Z'
];
function timing(o){
 const info=(o.kind==='buddy'?gestures:cards)[o.id];
 const f=families[o.skill];
 return o.status==='blocked'?.32:o.status==='off'?.38:o.kind==='buddy'&&f?(f.beat*.7+info[1]*.3):o.kind==='buddy'?info[1]:info[2]
}
function pose(o,t){
 const [,beat,lift,reach,guard,wrist,repeats]=gestures[o.id];
 const f=families[o.skill]||families[2],blocked=o.status==='blocked',off=o.status==='off',b=timing(o);
 const prepare=peak(.015,.12,.23,t),drive=peak(.18,b,.85,t);
 const echo=swing(t-b,15+repeats*5,5.8),follow=step(b,.85,t),ease=drive+echo*.18*repeats;
 if(blocked)return {prepare,drive,echo,settle:follow,hand15:{lift:6*prepare+4*drive,reach:-15*drive,guard:26*drive,weight:-drive,wrist:-.22*drive,offset:0},mood:t<.2?'focus':'worry'};
 if(off)return {prepare,drive,echo,settle:follow,hand15:{lift:-9*drive,reach:-19*drive,guard:8*drive,weight:-drive,wrist:-.35*drive,offset:0},mood:t<.26?'focus':'draw'};
 const isGuard=o.skill===6,isSave=o.skill===5;
 return {prepare,drive,echo,settle:follow,hand15:{
   lift:isGuard?-3*drive-8*prepare:isSave?18*drive-6*prepare:ease*lift*f.lift*.68-9*prepare,
   reach:isSave?-26*drive-4*prepare:isGuard?-19*drive-5*prepare:drive*reach*f.reach*.67-7*prepare+echo*4,
   guard:isGuard?35*drive:drive*guard*f.guard,weight:ease,
   wrist:wrist*f.wrist*(ease-.37*prepare)+echo*.22,offset:echo*4
 },mood:t<.24?'focus':t<b+.12?(isGuard?'tense':isSave?'focus':'play'):isGuard?'relief':'proud'}
}
/* KQ-MEDALLION16 */
function safeExtent16(extent,anchor,protectedRects,kind,viewport){
 const max=Math.min(extent,viewport.w-10,viewport.h-10),conflict=(x,y,d)=>protectedRects.some(r=>r.left<x+d*.5+3&&r.right>x-d*.5-3&&r.top<y+d*.5+3&&r.bottom>y-d*.5-3);
 for(let d=Math.floor(max);d>=26;d-=2){const edge=d*.5+3,x=Math.max(edge,Math.min(viewport.w-edge,anchor.x)),y=anchor.y-(kind==='buddy'?d*.07:0);if(!conflict(x,y,d))return d}
 return 0
}
function character(c,ink,o,t,small){
 const {id,skill,status}=o;
 const [,beat,lift,reach,guard,wrist]=gestures[id];
 const {prepare,drive,echo,settle,hand15,mood}=pose(o,t);
 const gaze=step(.02,.23,t),aim=status==='off'||status==='blocked'?-1:1;
 const b16=timing(o),react16=step(b16,b16+.16,t)*(1-step(.77,.98,t));
 const look16=o.look16||{x:.43,y:.6};
 c.save();
 const solo=id===5||id===13,zoom=small?.99:solo?.94:.76;
 // Pivoter au niveau de l'appui plutôt qu'au centre de la tête. La
 // réaction du corps arrive après le contact, les mains gardent leur pose.
 const px=(small||solo?0:-11-7*drive)-5*prepare+2*echo,py=-98*zoom+(skill===5||skill===6?1:3)*prepare+react16*1.5;
 c.translate(px,py+235*zoom);c.rotate(-.055*prepare+.055*wrist*drive);c.translate(0,-235*zoom);
 c.scale(zoom,zoom);
 ink.buddy(c,id,t*1.17,mood,t*1.24,false,0,{
   x:Math.max(-1,Math.min(1,(.22+.58*gaze-.21*settle)*look16.x*aim+react16*.12*aim)),
   y:Math.max(-1,Math.min(1,-.12+.78*gaze*look16.y-.25*settle)),
   beat:t*1.12,intensity:.92+react16*.08,hand15
 });
 c.restore();
 if(small)return;
 const b=timing(o),q=peak(b-.16,b+.04,.93,t);
 if(!q)return;
 c.save();
 const f=families[skill]||families[2],p=step(b,b+.3,t);
 c.translate(74-7*drive+f.arc*5*p,62-10*drive);
 c.scale(q,q);
 if(status==='on'&&skill===1)c.rotate(-.4+.85*p);
 else if(status==='on'&&skill===2)c.scale(Math.max(.45,Math.abs(cos(p*PI))),1);
 else if(status==='on'&&skill===5)c.translate(-7*p,7*p);
 // Trois silhouettes discriminables, même lorsque la teinte est invisible.
 if(status==='blocked')path(c,'M-23 -17L-17 -23H17L23 -17V17L17 23H-17L-23 17Z',warm,4);
 else if(status==='off')path(c,'M-27 0L0 -24L27 0L0 24Z','#d7e2d5',4);
 else orb(c,0,0,25,gold,4,outline);
 if(status==='on')path(c,familyMarks[skill],null,4);
 else path(c,status==='blocked'?'M-10 -10L10 10M10 -10L-10 10':'M-12 -3H3Q12 -3 12 10M-4 -11L-12 -3L-4 5',null,5);
 c.restore()
}
function draw(c,ink,o,u,small=false){
 const {id,kind,skill,status}=o,buddy=kind==='buddy',info=(buddy?gestures:cards)[id];
 const hue=status==='blocked'?warm:status==='off'?'#d7e2d5':buddy?info[7]:info[1],contact=timing(o);
 const t=unit(u),pre=peak(0,.1,.23,t),pop=peak(.08,.27,.54,t),target=peak(.2,contact,.88,t);
 const spring=swing(t-contact),open=step(0,.18,t)*(1-step(.82,1,t));
 if(open<.025)return;
 const k=.48+.52*open+.045*pop-.05*pre-.04*spring;
 c.save();c.lineJoin=c.lineCap='round';c.globalAlpha=open;
 c.translate(0,8*pre-7*pop+6*spring);c.scale(k,k);
 const shine=c.createRadialGradient(-26,-55,8,8,23,132);
 shine.addColorStop(0,'#2c726c');shine.addColorStop(.7,'#0a403b');shine.addColorStop(1,'#061d25');
 const rim=c.createLinearGradient(-38,-106,42,100);
 [ivory,hue,ivory,'#bc7342'].forEach((col,j)=>rim.addColorStop(j/3,col));
 orb(c,0,7,114,'#00191b88');orb(c,0,0,114,rim,5,outline);orb(c,0,0,106,shine,3,outline);
 c.save();c.beginPath();c.arc(0,0,105,0,TAU);c.clip();
 const w=buddy?info[5]:info[3];
 // Aucune pluie uniforme d'étoiles : mouvement centré sur l'accessoire.
 const fan=status==='on'?peak(.12,contact,.84,t):0;
 if(fan>.03){c.save();c.globalAlpha*=fan*.32; c.rotate(w*.21);path(c,'M-105 50L-95 -24L104 -105L112 -51Z',hue+'65');c.restore()}
 if(buddy){
   // La coiffe et les objets dépassent le haut du cadre. Les pieds gardent un point d'appui.
   c.restore();c.save();
   const mask=new Path2D('M-122 -142H137V-24Q127 38 86 65Q0 154 -90 58Q-117 21 -122 -142Z');
   c.clip();character(c,ink,o,t,small);
 }
 else{
   // L'outil et les phénomènes qui l'entourent partagent la même horloge.
   const phase=status==='on'?.055+.9*(t<contact?.45*S(t/contact):.45+.55*S((t-contact)/(1-contact))):status==='off'?.86-.71*t:.14+.028*sin(PI*t);
   c.rotate((.055*pre-.036*spring)*w);
   if(status==='on')ink.magic(c,id,phase,'back',false);
   ink.card(c,id,ink.clock(id,phase));
   if(status==='on')ink.magic(c,id,phase,'front',false)
 }
 c.restore();
 const sweep=peak(.08,.39,.87,t);
 c.lineWidth=4;c.strokeStyle=ivory;
 c.beginPath();c.arc(0,0,110,-PI/2+w*t*TAU,-PI/2+w*t*TAU+sweep*1.27);c.stroke();
 if(!small){
   if(status==='on'&&target>.05){
     const phase=w>0?-.3:PI+.3,r=105+9*target;
     c.save();c.globalAlpha*=target; c.translate(cos(phase)*r,sin(phase)*r);c.rotate(phase);
     path(c,'M-14 -7L2 0L-14 7M-2 -7L14 0L-2 7',null,4,hue);c.restore()
   }
   if(!buddy&&status!=='on'){
     c.save();c.translate(70,69);
     if(status==='blocked')path(c,'M-23 -17L-17 -23H17L23 -17V17L17 23H-17L-23 17Z',warm,4);
     else path(c,'M-27 0L0 -24L27 0L0 24Z','#d7e2d5',4);
     path(c,status==='blocked'?'M-9 -9L9 9M-9 9L9 -9':'M-14 -3H0Q13 -3 13 9M-5 -13L-14 -3L-5 7',null,5);
     c.restore()
   }
 }
 c.restore()
}
let active=null,renderer,registered;
function tools(raw){
 if(!raw||!window.kqInk15)return null;
 if(registered!==window.kqInk15){
  renderer=window.kqInk15(raw);
  registered=window.kqInk15;
 }
 return renderer
}
const node=(tag,parent,styles='')=>{
 const n=document.createElement(tag);n.setAttribute('aria-hidden','true');
 n.style.cssText='pointer-events:none;user-select:none;'+styles;
 parent.appendChild(n);return n
};
function stop(){
 const a=active;if(!a)return;
 active=null;cancelAnimationFrame(a.raf);cancelAnimationFrame(a.layoutRAF);clearTimeout(a.timer);
 for(const fn of a.end)fn();
 for(const anim of a.moves)anim.cancel();
 a.root.remove()
}
function run(a,n,frames,options){
 if(!n?.animate||a.still)return;
 try{const anim=n.animate(frames,{...options,duration:Math.max(1,options.duration*a.rate),delay:(options.delay||0)*a.rate});
 a.moves.push(anim)}catch{}
}
function centre(el){
 const r=el.getBoundingClientRect();
 return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height}
}
function setPoint(n,x,y){
 n.style.left=x+'px';n.style.top=y+'px'
}
function trace(a,start,end,col,buddy,skill){
 const safeX=v=>Math.max(5,Math.min(a.scoreLeft16??innerWidth-5,v));
 const sx=safeX(start.x),x=safeX(end.x)-sx,y=end.y-start.y;
 if(Math.hypot(x,y)<40||a.still)return;
 const offset=buddy?-1:1,arc=buddy?(families[skill]?.arc||0):1;
 const tracer=node('i',a.root,'position:absolute;width:8px;height:8px;border-radius:4px;background:'+col+';box-shadow:0 0 0 2px #042c2f;opacity:0;');
 tracer.dataset.signatureTrace='';setPoint(tracer,sx-4,start.y-4);
 const flight=[];
 for(let i=0;i<=8;i++){
   const t=i/8,q=t*t*(2-t),bend=4*q*(1-q);
   flight.push({transform:'translate3d('+(safeX(sx+q*x-22*arc*bend)-sx)+'px,'+(q*y-18*offset*bend)+'px,0) scale('+(1-.38*bend)+')',opacity:peak(0,.24,.99,t)})
 }
 const d=Math.min(275,a.contact*.72);run(a,tracer,flight,{duration:d,delay:a.contact-d});
}
function sourceMark(a,mark,o,rect=null){
 if(!mark)return;
 const label=o.status==='blocked'?'× Bloqué':o.status==='off'?(o.why==='cancel'?'↶ Annulé':'↶ Retiré'):o.kind==='buddy'&&o.skill===6&&o.effect?.armed?'◇ Armé':'✓';
 const r=rect||mark.getBoundingClientRect();
 if(!r.width||r.bottom<12||r.top>innerHeight-12)return;
 const bg=o.status==='blocked'?'#9a2c28':o.status==='off'?'#465759':'#126744';
 const chip=node('b',a.root,'position:absolute;color:#fff9dc;background:'+bg+';font:800 12px/1 system-ui;border:1px solid #fff9dc;padding:3px 4px;box-shadow:0 1px 2px #102a2a;white-space:nowrap;');
 chip.textContent=label;chip.dataset.signatureStatus=o.status;
 // Ne pas mesurer le chip après l'avoir écrit : évite un layout forcé.
 const position=box=>{chip.style.visibility=box.bottom<12||box.top>innerHeight-12?'hidden':'visible';setPoint(chip,Math.max(3,Math.min(innerWidth-72,box.left)),Math.max(3,Math.min(innerHeight-24,box.bottom-20)))};
 position(r);a.layouts.push(()=>position(mark.getBoundingClientRect()));chip.style.maxWidth='70px';
 if(!a.still)run(a,chip,[{opacity:1},{opacity:1,offset:.82},{opacity:0}],{delay:0,duration:Math.min(940,a.duration),fill:'both'});
}
function highlight(a,source,o){
 const rows=[...a.board.querySelectorAll('.lane')],card=o.kind==='card';
 const targets=new Set(o.effect?.targets||[]);
 // Lire toutes les positions avant d'insérer les calques. Le score dans .after9
 // est déjà celui de l'arbitre : ne pas le recopier dans une étiquette flottante.
 const boxes=rows.map((lane,i)=>{
   const v=o.delta[i];if(!v&&!targets.has(i))return null;
   return {i,v,lane,r:lane.getBoundingClientRect(),value:lane.querySelector('.after9'),bonus:lane.querySelector('.extra9')}
 }).filter(Boolean);
 for(const {i,v,lane,r,value,bonus} of boxes){
   if(!r.height)continue;
   const warn=v<0||o.status==='blocked',tint=warn?warm:mint;
   const glow=node('i',a.root,'position:absolute;border:2px solid '+(warn?'#ae390a':'#006440')+';box-shadow:inset 4px 0 0 0 '+tint+';border-radius:8px;box-sizing:border-box;');
   glow.dataset.signatureTarget=String(i);
   const position=box=>{glow.style.visibility=box.top>innerHeight||box.bottom<0?'hidden':'visible';setPoint(glow,box.left,box.top);glow.style.width=box.width+'px';glow.style.height=box.height+'px'};
   position(r);a.layouts.push(()=>position(lane.getBoundingClientRect()));
   run(a,glow,[{opacity:0},{opacity:1,offset:.18},{opacity:.83,offset:.55},{opacity:0}],{delay:Math.max(0,a.contact-45),duration:Math.min(560,a.duration-a.contact+45),fill:'both'});
   if(v&&value){const baseColor=getComputedStyle(value).color;run(a,value,[{color:baseColor},{color:warn?'#8a280e':'#065244',offset:.27},{color:baseColor}],{delay:a.contact,duration:350})}
   if(v&&bonus){run(a,bonus,[{transform:'none'},{transform:'scale(1.11)',offset:.38},{transform:'none'}],{delay:a.contact,duration:350})}
   if(source&&o.status==='on'&&a.rate===1&&innerWidth>=375&&r.bottom>0&&r.top<innerHeight)trace(a,source,{x:r.left+3,y:r.top+r.height/2},tint,!card,o.skill)
 }
}
function glyphAt(a,o,anchor,D,small=false,initial=null){
 const el=node('canvas',a.root,'position:absolute;display:block;');
 el.dataset.signature=o.kind+'-'+o.id;
 el.width=el.height=min(290,Math.round(D*min(innerWidth<650?1.5:2,devicePixelRatio||1)));
 el.style.willChange='opacity';
 let ctx=null;
 const base=el.width/280;
 el.style.width=el.style.height=D+'px';
 const position=(r=centre(anchor))=>{
  el.style.visibility=r.y+r.h/2<0||r.y-r.h/2>innerHeight?'hidden':'visible';
  const x=a.modal&&anchor.classList.contains('wide')?r.x-r.w/2+D/2+3:r.x;
  const edge=D*.5+3;const dx=max(edge,min(innerWidth-edge,x));
  const dy=r.y-(o.kind==='buddy'&&!small&&!a.modal?D*.07:0);
  setPoint(el,dx-D/2,dy-D/2)
 };
 position(initial||undefined);a.layouts.push(()=>position());
 a.paints.push(t=>{
   if(!a.ink||t<=.025)return;
   ctx??=el.getContext('2d');if(!ctx)return;
   ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,el.width,el.height);
   ctx.setTransform(base,0,0,base,el.width/2,el.height/2);
   draw(ctx,a.ink,o,t,small)
 })
}
function play(o){
 const {kind,id,status,skill,delta}=o;
 if(!(kind==='card'?cards[id]:gestures[id]))return false;
 const board=document.querySelector('#app .play7');if(!board)return false;
 stop();
 const dialog=document.querySelector('#modal[open] .popup'),host=dialog?.closest('dialog')||document.body;
 const root=node('div',host,'position:fixed;inset:0;z-index:11300;overflow:hidden;contain:strict;');
 root.dataset.kqSignature15=kind+'-'+id;root.dataset.status=status;
 const still=o.noMotion??window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const rate=window.arene15Fast?.() ? .45 : 1;
 const a=active={board,root,still,rate,modal:!!dialog,moves:[],end:[],paints:[],layouts:[]};
 const protected16=dialog?[]:[...board.querySelectorAll('.lane .after9,.lane .info small')].map(e=>e.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0);
 a.protected16=protected16;
 a.scoreLeft16=protected16.length?Math.min(...protected16.filter(r=>r.left>innerWidth*.4).map(r=>r.left-7),innerWidth-5):innerWidth-5;
 const card=kind==='card',on=status==='on';
 const frame=board.querySelector('.self .print img');
 const portrait=board.querySelector('.boostBox .portrait, .boostBox .extraArt img');
 const place=dialog?dialog.querySelector('.case .portrait'):(card?frame:portrait);
 const detail={kind,id,status,skill,delta:delta.slice(),effect:o.effect||{},contact:timing(o)};
 window.dispatchEvent(new CustomEvent('kq-signature15',{detail}));
 // Préparer le dessinateur dans la boucle visuelle, après que le clic et le score
 // sont rendus. Le retour statique reste disponible pendant un chargement lent.
 a.ink=null;
 const duration=on?1020:status==='off'?770:680;
 a.duration=duration;a.contact=duration*timing(o);
 const mark=card?frame:portrait;
 if(place&&place.offsetWidth){
  const r=centre(place);
  // Dans les formats serrés, rétrécir le camée plutôt que couvrir des valeurs.
  const label=dialog?null:board.querySelector(card?'.self .summary7':'.boostBox div');
  const edge=label?.getBoundingClientRect().left;
  const room=edge>r.x?(edge-r.x-3)/.45:145;
  const rawExtent=dialog?min(61,r.h*1.17):card?min(144,r.w*1.4,r.h*1.15,room):min(100,max(57,r.w*1.92),r.x*2.04,room);
  const extent=safeExtent16(rawExtent,r,protected16,kind,{w:innerWidth,h:innerHeight});
  const target16=board.querySelector('[data-act="slot-'+(o.effect?.targets?.[0]??o.delta.findIndex(Boolean))+'"]');
  const where16=target16?.getBoundingClientRect();
  const look16=where16?{x:max(-1,min(1,(where16.left+where16.width/2-r.x)/max(1,r.w*2))),y:max(-1,min(1,(where16.top+where16.height/2-r.y)/max(1,r.h*2)))}:undefined;
  if(!still&&extent>=26&&r.y+r.h/2>0&&r.y-r.h/2<innerHeight){
    glyphAt(a,{...o,look16},place,extent,false,r);
    if(card&&on&&o.buddy&&portrait&&!dialog&&!o.extra&&rate===1&&innerWidth>=650){const rp16=centre(portrait),d16=safeExtent16(min(71,portrait.offsetWidth*1.43),rp16,protected16,'buddy',{w:innerWidth,h:innerHeight});if(d16)glyphAt(a,{...o,kind:'buddy',id:o.buddy},portrait,d16,true,rp16)}
  }
  if(!dialog&&mark&&!still&&o.why!=='placement'&&a.paints.length){
   run(a,mark,[{transform:'none'},{transform:'translateY(2px) scale(.94)',offset:.09},{transform:'translateY(-4px) rotate(3deg) scale(1.035)',offset:.26},{transform:'translateY(-1px) rotate(-1deg)',offset:.65},{transform:'none'}],{duration:duration*.86,easing:'ease-in-out'});
  }
  sourceMark(a,place,o,{left:r.x-r.w/2,top:r.y-r.h/2,bottom:r.y+r.h/2,width:r.w});
  if(!dialog&&o.effect?.cardRemoved)sourceMark(a,frame,{...o,kind:'card',status:'off'});
  if(!dialog)highlight(a,r,o);
 }else if(!dialog)highlight(a,null,o);
 else if(o.status==='blocked'){
   // Pour les conditions de Botte sans portrait dans la fiche, le mot Bloqué
   // est en flux, à l'écart de la description et des boutons.
   const msg=document.createElement('span');msg.textContent='× Botte bloquée';msg.style.cssText='display:block;color:#85251b;font:800 13px/1.3 system-ui;margin:6px 0;';
   dialog.querySelector('.row')?.after(msg);a.end.push(()=>msg.remove());
 }
 const clear=()=>{if(active===a)stop()};
 const move=()=>{if(active!==a||a.layoutRAF)return;a.layoutRAF=requestAnimationFrame(()=>{a.layoutRAF=0;if(active!==a)return;for(const f of a.layouts)f();for(const n of root.querySelectorAll('[data-signature-trace]'))n.style.display='none'})};
 const width=innerWidth,resize=()=>{if(active===a){if(Math.abs(innerWidth-width)>3)stop();else move()}};
 window.addEventListener('resize',resize,{passive:true});
 a.end.push(()=>window.removeEventListener('resize',resize));
 window.addEventListener('scroll',move,true);
 a.end.push(()=>window.removeEventListener('scroll',move,true));
 if(dialog){
   const el=dialog.closest('dialog');el.addEventListener('close',clear,{once:true});
   a.end.push(()=>el.removeEventListener('close',clear))
 }
 const since=performance.now();let lastPaint=0,maxHz=innerWidth<650?30:60;
 function tick(now){
   if(active!==a)return;
   if(!board.isConnected||document.hidden||!root.isConnected)return clear();
   const t=unit((now-since)/(duration*rate));
   if(now-lastPaint>=1000/maxHz-1){
    const begin=performance.now();
    try{a.ink??=tools(o.raw);for(const f of a.paints)f(t)}
    catch(error){console.warn('Interruption du dessin de la table',error);a.paints.length=0;}
    lastPaint=now;if(performance.now()-begin>15)maxHz=30;
   }
   if(t<1)a.raf=requestAnimationFrame(tick);
   else clear()
 }
 if(!still&&a.paints.length)a.raf=requestAnimationFrame(tick);
 a.timer=setTimeout(clear,still?980:duration*rate+125);
 return true
}
window.addEventListener('pagehide',stop);
window.addEventListener('blur',stop);
document.addEventListener('pointerdown',()=>{if(active)stop()},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
window.Signatures15=Object.freeze({play,stop,draw,gestures,cards,families,pose,timing});
})();
