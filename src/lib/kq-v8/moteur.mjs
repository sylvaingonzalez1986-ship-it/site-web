import BUDDIES from './profils.json' with {type:'json'};
const KQ=(()=>{
const profiles=BUDDIES;
const profile=id=>profiles[id-1];

const shieldBonus=3;
const skill=[null,
 ['Relancer','Relance un dé. Tu obtiens 4, 5 ou 6. Le résultat est définitif, même si tu retrouves la même face.','Nouveau lancer de 4 à 6'],
 ['Retourner','Retourne un dé sur sa face opposée. Le 1 devient 6, le 2 devient 5, le 3 devient 4 et inversement.','1 ↔ 6 · 2 ↔ 5 · 3 ↔ 4'],
 ['Ajouter 4','Ajoute 4 à un dé inférieur à 6. Sa face ne peut pas dépasser 6.','+4, maximum 6'],
 ['Dupliquer','Copie un dé dans la case vide. La copie vaut 4 au maximum. Le dé original reste en place.','Copie ce tour, maximum 4'],
 ['Garder','Joue ton dé normalement. Sa copie remplit ta case vide au tour suivant. La copie vaut 4 au maximum.','Copie au tour suivant, maximum 4'],
 ['Bouclier','Bloque une attaque en floraison ou un vol à la récolte. Une perte bloquée ajoute 3 crans à la case protégée.','Perte bloquée et +3 crans'],
 ['Botte en plus','Joue gratuitement une autre Botte de cette étape si tu remplis sa condition. Tu peux aussi jouer celle de ton deck.','Une autre Botte sans jeton']
];
// Les anciens parcours conservent leurs choix possibles. Le premier pouvoir,
// déjà celui par défaut, devient la signature permanente de chaque Buddie.
const packs=[
 [0],[4,5,2,1,3,6,7],[5,4,7,6],[2,1,3,4],[6,3,4,7],
 [2,4,6],[3,1,2],[5,7,4],[1,7,5],[7,6,3],
 [5,4],[7,2],[2,1],[1,5],[3,4],[6,5],[5,6],[6,3],[4,7],[7,1],
 ...[2,5,6,4,1,3,7,4,5,2,1,7,3,6,3,7,2,1,3,2,4,1,4,2,6,7,3,5,4,5,7,1,6].map(k=>[k])];
const pool=id=>packs[id].slice();
const signature=id=>packs[id]?.[0]??0;

// La relance ne dépend ni du tour, ni du placement, ni du dé choisi.
// La graine détermine une seule face par joueur. Aucun résultat anticipé dans g.
function reroll(g,i){
 if(i===0&&g.rerollFace)return g.rerollFace;
 let x=(g.seed>>>0)^(i?0xb5297a4d:0x68e31da4);
 x=Math.imul(x^(x>>>16),0x7feb352d);
 x=Math.imul(x^(x>>>15),0x846ca68b);
 return 4+Math.floor(((x^(x>>>16))>>>0)*3/4294967296);
}
function aim(g,i){
 const q=g.totals[1-i].slice(0,3);
 return q.indexOf(Math.max(...q));
}
function moves(g,i,d){
 if(g.over||g.spent[i])return [];
 const s=g.skills[i];
 if(s>=1&&s<=5){
  if(s===5&&g.at===5)return [];
  return d.filter(x=>x>0&&(s!==3||x<6)).sort((a,b)=>a-b);
 }
 if(s===6)return score(g,i,d,0,0)?[0]:[];
 if(s===7)return stages[g.at][1].filter(n=>n!==g.decks[i][g.at]&&score(g,i,d,0,n));
 return [];
}
function enabled(g,i,d,z){return z===-1||moves(g,i,d).includes(z)}

const axes=['Terpènes','Cannabinoïdes','Visuel','Rendement'];
const stages=[
 ['Germination',[5,17,24,13],'Mise sur le potentiel de ta graine.'],
 ['Enracinement',[30,37,39,20],'Consolide ton point faible ou prends de l’avance.'],
 ['Croissance',[3,15,38,19],'Choisis la qualité adverse que tu attaqueras en Floraison.'],
 ['Floraison',[29,26,18,35],'Le dé sur la qualité attaquée perd 2, sans descendre sous 1.'],
 ['Récolte',[34,32,36,41],'Vol annoncé · Plus grand dé sur Rendement ou perte de 25 g.'],
 ['Séchage',[16,14,42,40],'Dernier choix avant le jury.']
];
const first=(d,i)=>d[i]===Math.max(...d);
const weak=(d,i)=>d[i]>0&&d[i]===Math.min(...d.filter(Boolean));
const base=[0,0,0,0];
// Toutes les variations sont en crans, dans l’ordre des quatre axes.
// Les cartes de la récolte sont appliquées avant le calcul des grammes perdus.
const C={
 5:['Arrosage mesuré','+1 Visuel et +1 Rendement si les deux ont un dé.',d=>d[2]&&d[3]?[0,0,1,1]:null],
 17:['Main verte','+2 crans sur la case sans dé.',d=>d.includes(0)?d.map(x=>x?0:2):null],
 24:['Réserve d’eau de secours','+3 Rendement si tu y places le plus petit dé.',d=>weak(d,3)?[0,0,0,3]:null],
 13:['Voile d’ombrage','+3 Visuel si tu laisses le Rendement vide.',d=>!d[3]?[0,0,3,0]:null],
 30:['Sonde d’humidité','+2 Terpènes et +1 Rendement si le grand dé est en Rendement.',d=>first(d,3)?[2,0,0,1]:null],
 37:['Reprise délicate','+3 crans au plus petit dé s’il est sur une qualité. À égalité, la première qualité gagne.',d=>{const j=d.findIndex((x,k)=>k<3&&weak(d,k));return j<0?null:d.map((_,k)=>j===k?3:0)}],
 39:['Reprise experte','+2 Rendement et +1 Visuel si le grand dé est en Visuel.',d=>first(d,2)?[0,0,1,2]:null],
 20:['Nettoyage du placard','+1 cran sur les trois qualités si le Rendement reste vide.',d=>!d[3]?[1,1,1,0]:null],
 3:['Brassage ajusté','+1 Terpènes et +1 Visuel si les deux ont un dé.',d=>d[0]&&d[2]?[1,0,1,0]:null],
 15:['Palissage doux','+3 Rendement si le grand dé est en Visuel.',d=>first(d,2)?[0,0,0,3]:null],
 38:['Humidité rééquilibrée','+3 Terpènes si tu y places le plus petit dé.',d=>weak(d,0)?[3,0,0,0]:null],
 19:['Minuteur recalé','+2 Cannabinoïdes si tu y places un dé.',d=>d[1]?[0,2,0,0]:null],
 29:['Effeuillage mesuré','+3 Visuel et −1 Rendement. Il faut un dé en Rendement.',d=>d[3]?[0,0,3,-1]:null],
 26:['Extracteur bien réglé','+2 Terpènes si tu y places un dé.',d=>d[0]?[2,0,0,0]:null],
 18:['Thermomètre infrarouge','+2 Cannabinoïdes et +1 Terpènes si le grand dé est en Terpènes.',d=>first(d,0)?[1,2,0,0]:null],
 35:['Tri et isolement','+2 Terpènes et +1 Visuel si tu laisses les Cannabinoïdes vides.',d=>!d[1]?[2,0,1,0]:null],
 34:['Gros molosse','Protège toute ta récolte du vol, jusqu’à 25 g.',d=>!first(d,3)?base.slice():null],
 32:['Loupe à trichomes','+3 Cannabinoïdes si tu y places le plus petit dé.',d=>weak(d,1)?[0,3,0,0]:null],
 36:['Sécateur propre','+2 Visuel si tu y places un dé.',d=>d[2]?[0,0,2,0]:null],
 41:['Équipe de récolte','+1 Visuel et +2 Rendement si le grand dé est en Rendement.',d=>first(d,3)?[0,0,1,2]:null],
 16:['Séchage patient','+3 Terpènes et −1 Rendement. Il faut un dé en Rendement.',d=>d[3]?[3,0,0,-1]:null],
 14:['Hygromètre vintage','+2 Visuel et +1 Terpènes si le grand dé est en Terpènes.',d=>first(d,0)?[1,0,2,0]:null],
 42:['Séchage sous contrôle','+1 Terpènes et +1 Cannabinoïdes si les deux ont un dé.',d=>d[0]&&d[1]?[1,1,0,0]:null],
 40:['Réglage d’urgence','+3 crans sur la qualité sans dé si le grand dé est en Rendement.',d=>first(d,3)&&d.includes(0)?d.map(x=>x?0:3):null]
};
const models=[
 ['Gardien',[13,39,15,26,34,42]],
 ['Parfumeur',[24,30,38,35,36,40]],
 ['Analyste',[17,37,19,18,32,14]],
 ['Esthète',[5,20,3,29,41,16]]
];
const sizes=[.1,.2,2,5];
function unit(i,x){return i<2?(x*sizes[i]).toFixed(1).replace('.',',')+' %':i===2?(x*2)+'/100':x*5+' g'}
function deckOK(d){return Array.isArray(d)&&d.length===6&&stages.slice(0,6).every((s,i)=>s[1].includes(d[i]))}
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
function jets(seed){
 const r=rng(seed);
 return Array.from({length:6},()=>{

  const a=[1,2,3,4,5,6];
  return Array.from({length:3},()=>a.splice(Math.floor(r()*a.length),1)[0]);
 });
}
function permutations([a,b,c]){return [[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]]}
function lays(faces){
 const all=[];
 for(const a of permutations(faces))for(let i=0;i<=3;i++){const d=a.slice();d.splice(i,0,0);all.push(d)}
 return all;
}
function game(seed,d1,d2,id1=0,id2=0,s1,s2){
 if(![id1,id2].every(id=>Number.isInteger(id)&&id>=0&&id<=52)||!id1!==!id2) throw Error('Buddie invalide');
 const buddies=[id1,id2],skills=[s1,s2].map((s,i)=>s===undefined?packs[buddies[i]][0]:s);
 if(!skills.every((s,i)=>packs[buddies[i]].includes(s)))throw Error('Pouvoir non disponible pour ce Buddie');
 if(!deckOK(d1)||!deckOK(d2))throw Error('Deck incomplet ou carte hors étape');
 return {seed,buddies,skills,spent:[false,false],saved:[0,0],targets:[-1,-1],rolls:jets(seed),decks:[d1.slice(),d2.slice()],totals:[base.slice(),base.slice()],tokens:[3,3],at:0,log:[],over:false,winner:null}
}
// Les deux premiers jetons sont libres. Le dernier est réservé aux deux derniers tours.
// La Botte supplémentaire d'un Buddie reste gratuite, même pendant la réserve.
function legal(g,i){return g.at>=6||!g.tokens[i]||(g.at<4&&g.tokens[i]===1)||g.over?0:g.decks[i][g.at]}
function option(g,i,d,n=0,boost=-1){
 if(g.over||!enabled(g,i,d,boost)||(n!==0&&n!==legal(g,i)))return null;
 return score(g,i,d,n,boost);
}
// Les dés d'origine restent intacts. On traite dans l'ordre le dé gardé,
// le pouvoir, l'attaque, les deux Bottes éventuelles, puis le vol.
function score(g,i,orig,n,boost){
 const d=orig.slice(),s=boost===-1?0:g.skills[i];
 const save=s===5?Math.min(4,boost):0,shield=s===6,extra=s===7?boost:0;
 if(g.saved[i])d[d.indexOf(0)]=g.saved[i];
 if(s===1)d[d.indexOf(boost)]=reroll(g,i);
 if(s===2)d[d.indexOf(boost)]=7-boost;
 if(s===3)d[d.indexOf(boost)]=Math.min(6,boost+4);
 if(s===4)d[d.indexOf(0)]=Math.min(4,boost);
 const target=g.targets[i];
 // En championnat, le jury compare deux parties scellées à la fin.
 // En floraison, il faut préserver les faces et le droit d'activer une Botte.
 const deferred=g.cup===true&&g.at===3;
 const threatened=!deferred&&g.at===3&&target>=0&&d[target]>1;
 let hit=0;
 if(threatened&&!shield){
  hit=Math.min(2,d[target]-1);
  d[target]-=hit;
 }
 const primary=n?C[n][2](d):base;
 const second=extra?C[extra][2](d):base;
 if(!primary||!second)return null;
 const bonus=primary.map((x,j)=>x+second[j]);
 const total=g.totals[i].map((x,j)=>x+d[j]+bonus[j]);
 const danger=g.at===4&&!first(d,3)?Math.min(total[3],5):0;
 const dog=n===34||extra===34;
 if(dog&&(!danger||shield))return null;
 if(shield&&!deferred){
  if(!danger&&!threatened)return null;
  // Le montant du vol est fixé avant le gain du Bouclier.
  const protectedAxis=danger?3:target;
  bonus[protectedAxis]+=shieldBonus;
  total[protectedAxis]+=shieldBonus;
 }
 const loss=dog||shield?0:danger;
 total[3]-=loss;
 return {dice:orig.slice(),faces:d,id:n,bonus,boost,danger,loss,total,extra,save,hit,shield};
}
function options(g,i){
 if(g.over)return [];
 const id=legal(g,i),a=[];
 for(const d of lays(g.rolls[g.at])){
  for(const z of [-1,...moves(g,i,d)]){
   const only=score(g,i,d,0,z);
   if(only)a.push(only);
   if(id){const v=score(g,i,d,id,z);if(v)a.push(v)}
  }
 }
 return a;
}
function lock(g,i,d,n=0,boost=-1){
 if(g.over||![0,1].includes(i))throw Error('Tour indisponible');
 if(!Array.isArray(d)||d.length!==4||!d.includes(0)||!g.rolls[g.at].every(x=>d.includes(x)))throw Error('Attribue une fois chaque dé');
 if(n!==0&&legal(g,i)!==n)throw Error('Carte indisponible');
 const o=option(g,i,d,n,boost);
 if(!o)throw Error('Condition non remplie');
 return o;
}
function jury([a,b],edition=9){
 const signs=a.map((x,i)=>Math.sign(x-b[i]));
 const points=[signs.filter(x=>x>0).length,signs.filter(x=>x<0).length];
 const verdict=Math.sign(points[0]-points[1]);
 const floor=[Math.min(...a),Math.min(...b)];
 // La première différence gagne, sans jamais inverser un verdict V8.
 const sorted=[a,b].map(row=>row.slice().sort((x,y)=>x-y));
 const tieIndex=verdict?-1:sorted[0].findIndex((n,i)=>(edition!==8||i===0)&&n!==sorted[1][i]);
 const winner=verdict||(tieIndex<0?0:Math.sign(sorted[0][tieIndex]-sorted[1][tieIndex]));
 return {signs,points,verdict,floor,winner,tieIndex,sorted};
}
function resolve(g,first,second){
 const a=lock(g,0,first.dice,first.id,first.boost), b=lock(g,1,second.dice,second.id,second.boost);
 const at=g.at,result=jury([a.total,b.total],g.edition);
 const targets=[-1,-1],saved=[a.save,b.save];
 if(at===2&&g.buddies[0]){
  for(const [i,input,play] of [[0,first,a],[1,second,b]]){
   const axis=input.aim===undefined?aim(g,i):input.aim;
   if(![0,1,2].includes(axis))throw Error('Choisis une des trois qualités adverses');
   targets[1-i]=axis;
   play.aim=axis;
  }
 }
 const totals=[a.total,b.total];
 const tokens=g.tokens.map((x,i)=>x-Number(Boolean([a,b][i].id)));
 const spent=g.spent.map((s,i)=>s||[a,b][i].boost!==-1);
 const over=at===5;
 return {...g,spent,saved,targets,at:at+1,over,winner:over?result.winner:null,totals,tokens,log:g.log.concat({a,b,at,...result,tokens})}
}
return {profile,pool,signature,skill,shieldBonus,moves,enabled,aim,axes,stages,C,models,unit,game,legal,deckOK,rng,jets,lays,option,options,jury,lock,resolve}
})();
export default KQ;
