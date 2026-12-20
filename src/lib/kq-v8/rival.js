'use strict';
const Rival=((K)=>{
// Aucun coup en attente ni lancer futur dans la vue du joueur automatique.
// Les deux réserves de dés et les cibles de l'attaque ont déjà été révélées.
function publicTurn(g){
 const {at,buddies,skills,spent,saved,targets,decks,totals,tokens}=g,rolls=[];
 rolls[at]=g.rolls[at];
 return {at,buddies,skills,spent,saved,targets,decks,totals,tokens,rolls,cup:g.cup===true,over:false};
}
// La décision précède toute demande de résultat au moteur. Une fois la valeur choisie,
// seules les répartitions qui conservent cette relance sont proposées.
function commitReroll(trio,left,r){
 const low=Math.min(...trio);
 if(low===1)return 1;
 if(low===2&&(left<=1||r()<.50))return 2;
 return low===3&&!left?3:-1;
}
function fixedOptions(state,i,z){
 const id=K.legal(state,i),out=[];
 for(const raw of K.lays(state.rolls[state.at])){
  out.push(K.option(state,i,raw,0,z));
  if(id){
   const variant=K.option(state,i,raw,id,z);
   if(variant)out.push(variant);
  }
 }
 return out;
}
function play(g,side,r,naif=false){
 if(g.over||![0,1].includes(side))throw Error('Tour indisponible');
 const pub=publicTurn(g),left=5-pub.at,opp=1-side;
 const mineRoll=pub.skills[side]===1&&!pub.spent[side];
 const z=mineRoll?commitReroll(pub.rolls[pub.at],left,r):-1;
 // Le moteur utilise sa graine privée seulement pour matérialiser une décision prise.
 const mine=mineRoll?fixedOptions(z===-1?pub:g,side,z):K.options(pub,side);
 const finish=o=>pub.at===2&&pub.buddies[side]?{...o,aim:K.aim(pub,side)}:o;
 if(naif)return finish(mine[Math.floor(r()*mine.length)]);
 // La prévision énumère uniquement les actions possibles depuis les données publiques.
 // Pour un adversaire qui a Relancer, la prévision reste sur le trio commun.
 const theirs=pub.skills[opp]===1?fixedOptions(pub,opp,-1):K.options(pub,opp);
 const rate=Math.min(1,pub.tokens[opp]/(left+1));
 const call=pub.spent[opp]||pub.skills[opp]===1?0:1/(left+1);
 const category=a=>(a.id?1:0)+(a.boost!==-1?2:0);
 const count=[0,0,0,0];for(const o of theirs)count[category(o)]++;
 const weights=[(1-rate)*(1-call),rate*(1-call),(1-rate)*call,rate*call];
 const sum=count.reduce((t,v,i)=>t+(v?weights[i]:0),0);
 const odds=theirs.map(v=>sum?weights[category(v)]/count[category(v)]/sum:1/theirs.length);
 const gains=Array.from({length:121},(_,i)=>left?Math.tanh((i-60)/(2.2*Math.sqrt(left))):Math.sign(i-60));
 const cost=pub.tokens[side]>left?0:.46/Math.sqrt(left)*(1.25-pub.tokens[side]/(left+1));
 // Garder cesse d'être possible à la dernière étape. Bouclier n'a plus de cible après la récolte.
 const horizon=[5,6].includes(pub.skills[side])?4:5;
 const reserve=pub.at<horizon?.40+.012*left:0;
 const vals=mine.map(a=>{
   let v=(a.id?-cost:0)-(a.boost===-1?0:reserve);
   // Une copie gardée remplit la case vide du tour suivant. Estimation prudente :
   // aucune information sur le prochain trio ou sur la case qui sera laissée vide.
   if(a.save)v+=a.save*.16;
   const p=a.total;
   for(let k=0;k<theirs.length;k++){
     if(!odds[k])continue;
     const q=theirs[k].total;
     const gap=gains[60+p[0]-q[0]]+gains[60+p[1]-q[1]]+gains[60+p[2]-q[2]]+gains[60+p[3]-q[3]];
     v+=odds[k]*(left?gap:(Math.sign(gap)||Math.sign(Math.min(...p)-Math.min(...q))));
   }
   return v;
 });
 const max=Math.max(...vals),temp=left?.064:.055;
 const w=vals.map(v=>Math.exp((v-max)/temp));
 let draw=r()*w.reduce((a,b)=>a+b,0);
 for(let i=0;i<mine.length;i++){draw-=w[i];if(draw<=0)return finish(mine[i])}
 return finish(mine[mine.length-1]);
}
return {play};
})(typeof module!=='undefined'?require('./moteur.js'):KQ);
if(typeof module!=='undefined')module.exports=Rival;
