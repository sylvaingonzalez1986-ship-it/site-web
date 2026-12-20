import KQ from './moteur.mjs';
import Rival from './rival.mjs';
// Le témoin hors concours est commun. Le résultat de deux dépôts ne dépend pas de leur ordre.
const Cup=((K,R)=>{
 const edition=9;
 const formatFor=day=>day<'2026-12-20'?8:9;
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
 function start(seed,deck,id,skill,rules=edition){
  check(Number.isInteger(seed)&&seed>=0&&seed<=4294967295,'Journée invalide');
  return {...K.game(seed,deck,refDeck,id,3,skill,2),cup:true,edition:rules,model:reference(seed)}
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
  return {id,name:'Joueur',edition:g.edition??edition,seed:g.seed,buddie:g.buddies[0],skill:g.skills[0],deck:g.decks[0].slice(),plays:g.log.map(e=>clone(e.a))}
 }
 function witness(g){
  check(g.over&&g.cup,'Parcours incomplet');
  return {id:-1,name:'Loïc',edition:g.edition??edition,seed:g.seed,buddie:g.buddies[1],skill:g.skills[1],deck:g.decks[1].slice(),plays:g.log.map(e=>clone(e.b))}
 }
 function match(a,b){
  check(a.id!==b.id&&a.seed===b.seed&&[8,9].includes(a.edition)&&b.edition===a.edition,'Parcours incompatibles');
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
  const log=ap.map((o,t)=>({at:t,a:o,b:bp[t],...K.jury([o.total,bp[t].total],a.edition)}));
  const totals=[ap[5].total,bp[5].total];
  return {a,b,log,totals,...K.jury(totals,a.edition)}
 }
 // Fractions exactes : au plus cinq journées de tailles différentes.
 // Aucune fraction BigInt ne sort dans le JSON du navigateur.
 const fraction=(n,d=1)=>[BigInt(n),BigInt(d)];
 const cmp=([a,b],[c,d])=>a*d===c*b?0:a*d<c*b?-1:1;
 const plus=([a,b],[c,d])=>[a*d+c*b,b*d];
 const value=([a,b],digits)=>Number((a<0n?-1n:1n)*((2n*(a<0n?-a:a)*BigInt(digits)+b)/(2n*b)))/digits;
 const compare=(a,b)=>cmp(b.score,a.score)||cmp(b.net,a.net);
 function week(days){
  const all=new Map();
  for(const rows of days.slice(-7))for(const r of rows){
   const scores=all.get(r.id)?.scores||[];
   if(r.pts!=null){
    const games=r.w+r.l+r.d;
    const exact=games>0&&r.edition===9;
    scores.push({pts:r.pts,score:exact?fraction((2*r.w+r.d)*50,games):fraction(Math.round(r.pts*10),10),
     net:exact?fraction(r.balance||0,games):fraction(0)});
   }
   all.set(r.id,{row:r,scores});
  }
  const rankings=[...all.values()].map(({row,scores})=>{
   const best=scores.slice().sort(compare).slice(0,5);
   const score=best.reduce((n,r)=>plus(n,r.score),fraction(best.length?0:-1));
   const [n,d]=best.reduce((n,r)=>plus(n,r.net),fraction(0));
   return {row,scores,best,score,net:[n,d*BigInt(best.length||1)]};
  }).sort((a,b)=>compare(a,b)||a.row.id-b.row.id);
  let prev=null,rank=0;
  return rankings.map(x=>{
   if(!prev||compare(prev,x))rank++;
   prev=x;
   return {...x.row,rank:x.best.length?rank:null,scores:x.scores.map(r=>r.pts),best:x.best.map(r=>r.pts),
    pts:x.best.length?value(x.score,10):null,average:value(x.net,100)};
  })
 }
 return {edition,formatFor,start,step,entry,witness,match,week}
})(KQ,Rival);
export default Cup;
