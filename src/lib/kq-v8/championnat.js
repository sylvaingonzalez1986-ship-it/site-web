
'use strict';
// Le témoin hors concours est commun. Le résultat de deux dépôts ne dépend pas de leur ordre.
const Cup=((K,R)=>{
 const edition=8;
 const refDeck=K.models[3][1];
 const clone=o=>JSON.parse(JSON.stringify(o));
 function check(value,msg){if(!value)throw new Error(msg)}
 // Loïc joue en premier avec des données publiques fictives. Son score sert de repère.
 function reference(seed){
  let g={...K.game(seed,refDeck,refDeck,3,3,2,2),cup:true};
  const r=K.rng(seed^39156123),out=[];
  for(let t=0;t<6;t++){
   const p=R.play(g,0,r);
   if(t===2)p.aim=Math.floor(r()*3);
   g=K.resolve(g,p,p);
   out.push({dice:p.dice.slice(),id:p.id,boost:p.boost,...(t===2?{aim:p.aim}:{})});
  }
  return out
 }
 function start(seed,deck,id,skill){
  check(Number.isInteger(seed)&&seed>=0&&seed<=4294967295,'Journée invalide');
  return {...K.game(seed,deck,refDeck,id,3,skill,2),cup:true,model:reference(seed)}
 }
 function step(g,own){
  check(g.cup&&!g.over,'Parcours terminé');
  const next=K.resolve(g,own,g.model[g.at]);
  // Les cibles des inscrits seront évaluées séparément pour chaque paire.
  next.targets=[-1,-1];
  return next
 }
 function entry(g,id=0){
  check(g.over&&g.cup&&g.log.length===6,'Parcours incomplet');
  return {id,name:'Joueur',edition,seed:g.seed,buddie:g.buddies[0],skill:g.skills[0],deck:g.decks[0].slice(),plays:g.log.map(e=>clone(e.a))}
 }
 function witness(g){
  check(g.over&&g.cup,'Parcours incomplet');
  return {id:-1,name:'Loïc',edition,seed:g.seed,buddie:g.buddies[1],skill:g.skills[1],deck:g.decks[1].slice(),plays:g.log.map(e=>clone(e.b))}
 }
 function match(a,b){
  check(a.id!==b.id&&a.seed===b.seed&&a.edition===edition&&b.edition===edition,'Parcours incompatibles');
  check([a,b].every(e=>e.plays?.length===6&&[0,1,2].includes(e.plays[2].aim)),'Parcours manquant');
  const correction=(me,them)=>{
   const j=them.plays[2].aim,fl=me.plays[3],risk=Math.max(0,Math.min(2,fl.faces[j]-1));
   const hit=fl.shield?0:risk,gain=fl.shield&&risk?K.shieldBonus:0;
   return me.plays.map((orig,t)=>{
    const o={...orig,dice:orig.dice.slice(),faces:orig.faces.slice(),total:orig.total.slice(),bonus:orig.bonus.slice()};
    if(t>=3)o.total[j]+=gain-hit;
    if(t===3){o.bonus[j]+=gain;o.hit=hit;o.shieldGain=gain;o.risk=risk;o.target=j}
    return o
   })
  };
  const ap=correction(a,b),bp=correction(b,a);
  const log=ap.map((o,t)=>({at:t,a:o,b:bp[t],...K.jury([o.total,bp[t].total])}));
  const totals=[ap[5].total,bp[5].total];
  return {a,b,log,totals,...K.jury(totals)}
 }
 const order=rows=>{
  let last=-1,rank=0;
  return rows.sort((a,b)=>(b.pts??-1)-(a.pts??-1)||a.id-b.id).map(r=>{
   if(r.pts!==null&&r.pts!==last){last=r.pts;rank++}
   return {...r,rank:r.pts===null?null:rank}
  })
 };
 function week(days){
  const all=new Map();
  for(const rows of days.slice(-7))for(const r of rows){
   const old=all.get(r.id);
   const scores=old?.scores||[];
   if(r.pts!=null)scores.push(r.pts);
   all.set(r.id,{...r,scores});
  }
  return order([...all.values()].map(r=>{
    const best=r.scores.slice().sort((a,b)=>b-a).slice(0,5);
    return {...r,best,pts:best.length?Math.round(best.reduce((a,b)=>a+b,0)*10)/10:null}
  }))
 }
 return {edition,start,step,entry,witness,match,week}
})(typeof module!=='undefined'?require('./moteur.js'):KQ,typeof module!=='undefined'?require('./rival.js'):Rival);
if(typeof module!=='undefined')module.exports=Cup;
