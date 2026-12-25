(()=>{
'use strict';
const BUDDIES=[];

'use strict';
// Les faces changent avec les pouvoirs. Les conditions sont lues après ces changements.
const fiche={
 5:['+2 visuel · +5 g','Un dé en Visuel et un en Rendement.'],
 17:['+2 crans','La case vide reçoit le bonus.'],
 24:['+15 g','Le plus petit dé en Rendement.'],
 13:['+6 visuel','Laisse le Rendement vide.'],
 30:['+0,2 terpènes · +5 g','Le plus grand dé en Rendement.'],
 37:['+3 crans','Le plus petit dé sur une qualité.'],
 39:['+2 visuel · +10 g','Le plus grand dé en Visuel.'],
 20:['+1 par qualité','Laisse le Rendement vide.'],
 3:['+0,1 terpènes · +2 visuel','Un dé en Terpènes et un en Visuel.'],
 15:['+15 g','Le plus grand dé en Visuel.'],
 38:['+0,3 terpènes','Le plus petit dé en Terpènes.'],
 19:['+0,4 cannabinoïdes','Un dé en Cannabinoïdes.'],
 29:['+6 visuel · −5 g','Un dé en Rendement.'],
 26:['+0,2 terpènes','Un dé en Terpènes.'],
 18:['+0,4 cannabinoïdes · +0,1 terpènes','Le plus grand dé en Terpènes.'],
 35:['+0,2 terpènes · +2 visuel','Laisse les Cannabinoïdes vides.'],
 34:['Jusqu’à 25 g sauvés','Protège ta récolte en cas de vol.'],
 32:['+0,6 cannabinoïdes','Le plus petit dé en Cannabinoïdes.'],
 36:['+4 visuel','Un dé en Visuel.'],
 41:['+2 visuel · +10 g','Le plus grand dé en Rendement.'],
 16:['+0,3 terpènes · −5 g','Un dé en Rendement.'],
 14:['+0,1 terpènes · +4 visuel','Le plus grand dé en Terpènes.'],
 42:['+0,1 terpènes · +0,2 cannabinoïdes','Un dé en Terpènes et un en Cannabinoïdes.'],
 40:['+3 crans','Grand dé en Rendement et une qualité vide.']
};


'use strict';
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
// La rareté élargit le choix avant le duel. Tous les pouvoirs existent en commune.
const packs=[
 [0],[4,5,2,1,3,6,7],[5,4,7,6],[2,1,3,4],[6,3,4,7],
 [2,4,6],[3,1,2],[5,7,4],[1,7,5],[7,6,3],
 [5,4],[7,2],[2,1],[1,5],[3,4],[6,5],[5,6],[6,3],[4,7],[7,1],
 ...[2,5,6,4,1,3,7,4,5,2,1,7,3,6,3,7,2,1,3,2,4,1,4,2,6,7,3,5,4,5,7,1,6].map(k=>[k])];
const pool=id=>packs[id].slice();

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
return {profile,pool,skill,shieldBonus,moves,enabled,aim,axes,stages,C,models,unit,game,legal,deckOK,rng,jets,lays,option,options,jury,lock,resolve}
})();

 const steps=KQ.stages.slice(0,6),ids=steps.flatMap(s=>s[1]),step=n=>steps.findIndex(s=>s[1].includes(n));
 // Les poids sont en millièmes. Chaque emplacement est tiré avec remise.
 const grades=[
   {label:'Commune',ids:[3,5,13,17,19,24,29,36,37,38],weights:[650,0]},
   {label:'Argent',ids:[14,15,18,20,26,35],weights:[250,650]},
   {label:'Or',ids:[16,30,32],weights:[70,240]},
   {label:'Épique',ids:[39,40,41,42],weights:[28,100]},
   {label:'Légendaire',ids:[34],weights:[2,10]}
 ];
 const tier=n=>grades.findIndex(x=>x.ids.includes(n));
 const label=n=>grades[tier(n)].label;
 function trial(n){
   const at=step(n),deck=KQ.models[0][1].slice(); deck[at]=n;
   const g=KQ.game(35,deck,deck,26,26,7,7);
   g.at=at; g.cup=true;g.totals[0][3]=at===4?14:0;g.tokens[0]=at<4?2:1;
   const possible=KQ.lays(g.rolls[at]).filter(d=>KQ.option(g,0,d,n));
   const dice=n===34?[5,1,6,0]:possible[0];
   return {g,dice};
 }

const app=document.querySelector('#app'), announce=document.querySelector('#live');
const api='/api/arena/placard/bottes-v10', arena='/arene/placard?view=competition', championship='/kanab-quest/arene-v9/index.html';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const fragment=location.hash.slice(1);
const lot=fragment.startsWith('lot=')&&uuid.test(fragment.slice(4))?fragment.slice(4):null;
const params=new URL(location.href).searchParams;
const wantsAlbum=params.get('vue')==='album';
// Entrée depuis l'Arène par défaut, y compris les anciens favoris.
// La boutique ne reçoit le retour que si le joueur y a ouvert ses packs explicitement.
const fromShop=params.get('origine')==='maison';
// Une fiche Mes cartes ne doit pas revenir dans le panneau Packs. Origine et retour sont explicitement bornés.
const fromCollection=fromShop&&params.get('retour')==='collection';
const exitHref=fromShop?'/arene/placard?view=shop'+(fromCollection?'&tab=collection':''):arena;
const exitLabel=fromShop?'Retour à la Maison des cartes':'Retour à l’Arène';
const art={
  "13": "/app/kanab-quest/cards/botte-013-voile-ombrage-v1.webp",
  "14": "/app/kanab-quest/cards/botte-014-hygrometre-vintage-v1.webp",
  "15": "/app/kanab-quest/cards/botte-015-palissage-doux-v1.webp",
  "16": "/app/kanab-quest/cards/botte-016-sechage-patient-v1.webp",
  "17": "/kanab-quest/arene-v8/art/V4-017.webp",
  "18": "/app/kanab-quest/cards/botte-018-thermometre-infrarouge-v1.webp",
  "19": "/app/kanab-quest/cards/botte-019-minuteur-recale-v1.webp",
  "20": "/app/kanab-quest/cards/botte-020-nettoyage-placard-v1.webp",
  "24": "/app/kanab-quest/cards/botte-024-reserve-eau-secours-v1.webp",
  "26": "/app/kanab-quest/cards/botte-026-extracteur-bien-regle-v2.webp",
  "29": "/app/kanab-quest/cards/botte-029-effeuillage-mesure-v1.webp",
  "3": "/app/kanab-quest/cards/botte-003-petit-ventilateur-v1.webp",
  "30": "/kanab-quest/arene-v8/art/V4-030.webp",
  "32": "/app/kanab-quest/cards/botte-032-loupe-trichomes-v2.webp",
  "34": "/app/kanab-quest/cards/botte-034-gros-molosse-v3.webp",
  "35": "/app/kanab-quest/cards/botte-035-recolte-lots-v2.webp",
  "36": "/app/kanab-quest/cards/botte-036-secateur-propre-v2.webp",
  "37": "/app/kanab-quest/cards/botte-037-reprise-delicate-sylvain-v2.webp",
  "38": "/kanab-quest/arene-v8/art/V4-038.webp",
  "39": "/kanab-quest/arene-v8/art/V3-039.webp",
  "40": "/kanab-quest/arene-v8/art/V4-040.webp",
  "41": "/app/kanab-quest/cards/botte-041-equipe-recolte-sylvain-v2.webp",
  "42": "/kanab-quest/arene-v8/art/V4-042.webp",
  "5": "/app/kanab-quest/cards/botte-005-arrosage-mesure-v1.webp"
};
const copies=state=>state.copies;
let s=null,byRarity=false;
let pending=null, fault='',waiting='',serial=0;

const name=n=>KQ.C[n][0],phase=n=>steps[step(n)][0],pic=n=>`<img src="${art[n]}" alt="" draggable="false">`;
const btn=(a,t,c='')=>`<button type="button" class="${c}" data-a="${a}">${t}</button>`;
const symbol=`<svg width="20" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="2" width="18" height="20" rx="3"/><path d="M8 2v20M3 8h4m-4 8h4m5-7h5m-5 4h4"/></svg>`;
const logo=`<svg viewBox="0 0 48 36" width="36" height="27" aria-hidden="true" fill="currentColor"><path d="m24 0 5 15 14-9-9 16 14-1-15 9H15L0 21l14 1L5 6l14 9zM15 32h18v4H15z"/></svg>`;
let page='home',current=34,index=0,returnPage='home',focusKey='',filter=false,swap=-1,active=false,dice,g,busy=false;

const num=n=>String(n).padStart(3,'0');
const countLabel=()=>`${s.album.length}/24`;
const top=(title,act='home',label='Mes packs')=>`<nav aria-label="Quitter la collection" class="collectionExit">${exitButton()}</nav><header><div><div class="over">KANAB QUEST · COLLECTION ARÈNE</div><h1 tabindex="-1">${title}</h1></div>${btn(act,label,'cream mini')}</header>`;
const albumBtn=()=>btn('album',symbol+'Mon album · '+countLabel(),'teal wide');
const stamp=n=>s.foil.includes(n)?'Dorée':s.album.includes(n)?'Collection':'Prêtée';
const grade=n=>`<span class="rarity grade${tier(n)}">${tier(n)===4?'<span class="crown" aria-hidden="true">♛</span>':''}${label(n)}</span>`;
const copiesText=v=>v+' doublon'+(v>1?'s':'');
const card=(n,extra='')=>`<span class="frame grade${tier(n)} ${s.foil.includes(n)?'foil':''} ${extra}">${pic(n)}<span class="shine"></span></span>`;
const plural=(v,n)=>v+' '+n+(v>1?'s':'');
const exitButton=()=>btn('exit',exitLabel,'link');
function cover(){
 const ready=!!s.available, n=ready?34:17;
 return `<button type="button" class="showcase plain" data-a="${ready?'open':'album'}" aria-label="${ready?'Ouvrir un pack de 5 cartes':'Accéder à mon album'}">
 <span class="sun"></span>${card(39,'flank left')}${card(42,'flank right')}
 <span class="wrapper"><span class="crimp"></span><span class="print">${pic(n)}<span class="brand">${logo} KANAB QUEST</span>
 <span class="seal">5<small>cartes</small></span><span class="ribbon">BOTTES <small>DU CHANVRIER</small></span></span><span class="crimp"></span></span>
 ${[1,2,3,4,5].map(i=>`<i class="spark s${i}" aria-hidden="true">✦</i>`).join('')}</button>`;
}
function weekly(){
 const target=s.days<2?2:4;
 const next=s.days<4?'Encore '+(target-s.days===1?'une journée':'deux journées')+' pour un pack.':'Les deux paliers sont atteints.';
 return `<section class="week" aria-label="Championnat de la semaine">
 <div><b>Cette semaine · ${plural(s.days,'journée')}</b><span>${s.weekPacks} / 2 packs</span></div>
 <div class="goals" aria-hidden="true">${[1,2,3,4].map(i=>`<span class="${s.days>=i?'done':''}">${i%2===0?'J'+i+' · 1 pack':'J'+i}</span>`).join('')}</div>
 <small>${next}</small></section>`;
}
function home(){
 const ready=!!s.available,welcome=!ready&&s.welcomeAvailable===true;
 const kind={replay:'Pack de remplacement',welcome:'Pack de bienvenue',weekly:'Pack du championnat',pack:'Botte du Chanvrier'};
 const title=ready?plural(s.available,'pack')+' à ouvrir':welcome?'Ton pack de bienvenue':'Aucun pack à ouvrir';
 const sub=ready?kind[s.nextKind]:welcome?'Pack offert':'Championnat des dés';
 const info=s.compensation?`<p class="replacement"><b>${plural(s.compensation,'pack')} à repiocher.</b> Tu en reçois un par ancien pack ouvert et tu gardes tes cartes.</p>`
  :welcome?'<p>Récupère gratuitement ton premier pack.</p>':ready?'<p>Les doublons sont possibles. La 5ᵉ est au minimum Argent.</p>':'<p>Termine 2 puis 4 journées dans la semaine pour gagner tes packs de 5 cartes.</p>';
 return top('Bottes du Chanvrier','help','Règles')+`<div class="stage">${cover()}<section class="actions">
 <div class="over">${sub} · 5 cartes</div><h2>${title}</h2>${info}
 ${s.protect?'<div class="pity">✦ Une nouveauté garantie au prochain pack</div>':''}
 ${ready?btn('open','Ouvrir un pack · 5 cartes','wide mainBtn'):welcome?btn('welcome','Récupérer mon pack gratuit','wide mainBtn'):btn('play','Voir le championnat','wide mainBtn')}${albumBtn()}
 ${s.pack.length?btn('summary','Revoir mon dernier pack','link'):''}
 ${weekly()}<div class="foot">${exitButton()}${btn('refresh','Actualiser','link')}</div>
 </section></div>`;
}

function reveal(){
 const n=s.pack[index],last=index===4;
 const badge=s.gift===index?'Nouveauté garantie':s.isNew[index]?'Nouvelle carte':'+1 doublon';
 return top('Carte '+(index+1)+' sur 5','summary','Tout révéler')+
 `<div class="track">${s.pack.map((id,i)=>`<i class="${i<=index?'lit grade'+tier(id):''}"></i>`).join('')}</div>
 <div class="stage"><div class="reveal grade${tier(n)}">${btn(last?'summary':'next',card(n)+`<span class="tag">${badge}</span><span class="sr">${last?'Bilan du pack':'Carte suivante'}</span>`,'plain flip')}
 ${tier(n)>=3?'<span class="stars" aria-hidden="true">✦<i>✧</i><b>✦</b></span>':''}</div>
 <section class="actions"><div class="details">${grade(n)}<div class="over">${phase(n)} · Nº ${num(n)}</div></div><h2>${name(n)}</h2>
 <div class="power"><b>${fiche[n][0]}</b><span>${fiche[n][1]}</span></div>
 <div class="row">${btn('try-'+n,'Essayer','cream')}${btn(last?'summary':'next',last?'Bilan du pack':'Carte suivante')}</div>
 <div class="dots">${index?btn('previous','Précédente','link'):''}${btn('summary','Voir tout le pack','link')}</div></section></div>`;
}
function tile(n,position=-1){
 const known=s.album.includes(n),pack=position>=0;
 const lab=pack?(s.isNew[position]?'Nouvelle':'+1 doublon'):stamp(n);
 return btn('try-'+n+(pack?'-'+position:''),card(n,known?'':'loan')+`<em>${lab}</em>${grade(n)}<span class="tileName">${name(n)}</span>`,'tile plain');
}
function summary(){
 const count=s.isNew.filter(Boolean).length,dup=5-count;
 const note=s.protect?'Prochain pack avec une nouveauté garantie.':s.gift>=0?'Un doublon a été remplacé par '+name(s.pack[s.gift])+'.':s.album.length===24?'Album complet !':'Touche une carte pour tester son effet.';
 return top('Ton pack')+`<div class="status"><b>${count} nouvelle${count>1?'s':''}</b><b>${copiesText(dup)}</b><b>${countLabel()}</b></div>
 <p class="hint">${note}</p>
 <div class="tiles five">${s.pack.map((n,i)=>tile(n,i)).join('')}</div>
 <div class="bottom">${copies(s)>=3&&s.album.length>s.foil.length?btn('album','Choisir une dorure · 3 doublons','wide cream'):albumBtn()}${btn('home',s.available?'Mes packs · '+s.available:'Retour aux packs','wide')}</div>`;
}
function album(){
 const show=filter?ids.filter(n=>!s.album.includes(n)):ids;
 const groups=byRarity?grades.map(g=>[g.label,g.ids]):steps;
 return top('Mon album · '+countLabel())+`<div class="meter"><div style="width:${100*s.album.length/24}%"></div></div>
 <div class="counters"><strong>${copiesText(copies(s))}</strong><strong>${s.foil.length} dorée${s.foil.length>1?'s':''}</strong>${btn('filter',filter?'Tout voir':'Manquantes','mini cream')}</div>
 <div class="sort">${btn('steps','Par étape',byRarity?'teal':'')}${btn('rarities','Par rareté',byRarity?'':'teal')}</div>
 <p class="hint">${s.album.length===24?'Collection complète ! ':''}Toutes les Bottes sont jouables, même celles qui te manquent. Touche une carte pour l’essayer.</p>
 ${groups.filter(([,list])=>list.some(n=>show.includes(n))).map(([title,list])=>`<section class="shelf"><h3>${title}<span>${list.filter(n=>s.album.includes(n)).length} / ${list.length}</span></h3><div class="tiles">${list.filter(n=>show.includes(n)).map(n=>tile(n)).join('')}</div></section>`).join('')}
 ${!show.length?'<p>Tu as les 24 cartes.</p>':''}${btn('home','Retour aux packs','teal wide')}<div class="foot">${exitButton()}</div>`;
}
function help(){
 const pct=v=>v?(v/10).toLocaleString('fr-FR')+' %':'—';
 return top('Règles des packs')+`<section class="guide"><h2>5 cartes par pack</h2><p>Chaque carte est tirée séparément. Tu peux tomber plusieurs fois sur la même. La 5ᵉ est au minimum Argent.</p>
 <h3>Chances par carte</h3>
 <table><thead><tr><th>Rareté</th><th>1 à 4</th><th>5ᵉ</th></tr></thead><tbody>${grades.map(g=>`<tr><th>${grade(g.ids[0])}</th><td>${pct(g.weights[0])}</td><td>${pct(g.weights[1])}</td></tr>`).join('')}</tbody></table>
 <p>Ces chances précèdent la garantie. À rareté égale, chaque illustration a la même chance de sortir. Gros molosse est la seule Légendaire.</p>
 <h3>Une nouvelle après 5 doublons</h3><p>Si tu ne trouves aucune nouvelle carte, le prochain pack en garantit une tant que ton album est incomplet. Au besoin, on remplace le doublon le plus courant des 4 premiers tirages. Les raretés les plus courantes sont complétées en premier.</p>
 <h3>3 doublons pour une dorure</h3><p>Dans ton album, touche une carte obtenue pour la dorer. Tu peux utiliser les doublons de toutes les Bottes. La dorure et la rareté ne changent aucun effet en duel.</p>
 <h3>Deux packs par semaine</h3><p>Tu gagnes un pack après ta 2ᵉ puis ta 4ᵉ journée terminée de la semaine. Une défaite ou une journée sans adversaire compte aussi. Chaque nouvelle semaine commence le dimanche à 21 h, heure de Paris.</p>
 <h3>Et les anciens packs ?</h3><p>Chaque ancien pack ouvert donne une nouvelle pioche de 5 cartes. Un pack non ouvert de 10 cartes devient deux packs de 5. Celui de 3 devient un pack de 5. Tes cartes de culture restent disponibles séparément.</p>
 <h3>Maison des cartes</h3><p>Un pack de bienvenue de 5 cartes est offert une seule fois. À la boutique, 5 points permettent d’obtenir deux packs de 5 cartes.</p>
 <h3>Arène et culture</h3><p>Les packs de remplacement et de championnat remplissent ton album d’arène. Les anciens packs non ouverts et les lots de la boutique ajoutent aussi des exemplaires à ton stock de culture.</p>
 <h3>Toutes les cartes sont jouables</h3><p>Essaie les 24 Bottes dans l’album. Le classement reste inchangé pendant tes essais. Ton compte conserve automatiquement les cartes obtenues et les dorures.</p>
 ${btn('home','Retour aux packs','wide')}</section>`;
}

const layout=[[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]];
const face=d=>d?`<span class="die">${layout[d-1].map(p=>`<i style="grid-area:${1+Math.floor((p-1)/3)}/${1+(p-1)%3}"></i>`).join('')}</span>`:'<span class="die vacant">+</span>';
const values=(i,x)=>i===0||i===1?((i===0?.1:.2)*x).toFixed(1).replace('.',',')+' %':i===2?(x*2)+' pts':x*5+' g';
function demo(){
 const n=current,base=KQ.option(g,0,dice),played=KQ.option(g,0,dice,n);
 const after=active&&played?played:base,harvest=g.at===4,canGild=s.album.includes(n)&&!s.foil.includes(n);
 const result=active?after.total.map((v,i)=>{let diff=v-base.total[i];return diff?`${diff>0?'+':'−'}${values(i,Math.abs(diff))} ${['de terpènes','de cannabinoïdes','de visuel','de rendement'][i]}`:''}).filter(Boolean).join(' · '):'';
 const msg=n===34?(active?'25 g sauvés !':played?'Vol annoncé · 25 g en danger':'À l’abri du vol · Jeton préservé'):active?result:played?'Botte prête à jouer':'Condition non remplie';
 const hint=swap<0?'Touche un dé, puis la case où le déplacer.':'Choisis la case de destination.';
 return top(phase(n),'back',returnPage==='reveal'?'Retour au pack':returnPage==='album'?'Album':'Bilan')+
 `<div class="practice"><section class="subject">${card(n,s.album.includes(n)?'':'loan')}<div><div class="over">${stamp(n)} · Nº ${num(n)}</div>${grade(n)}<h2>${name(n)}</h2>
 <b>${fiche[n][0]}</b><p>${n===34?'Garde le 6 en Visuel et protège ta récolte.':fiche[n][1]}</p></div></section>
 <div class="board"><p class="hint">${harvest?'Récolte de départ · 70 g. Le plus grand dé en Rendement évite le vol.':'Compare les gains de cette étape avec et sans la Botte.'}</p>
 <div class="cases">${dice.map((d,i)=>`<button type="button" class="plain slot ${swap===i?'chosen':''}" aria-pressed="${swap===i}" data-a="die-${i}" aria-label="${KQ.axes[i]}, ${d?'dé '+d:'vide'}, ${values(i,after.total[i])}"><span>${['Terpènes','<span class="long">Cannabinoïdes</span><span class="short">Cannab.</span>','Visuel','Rendement'][i]}</span>${face(d)}<strong class="${active&&base.total[i]!==after.total[i]?'changed':''}">${values(i,after.total[i])}</strong></button>`).join('')}</div>
 <div class="touch">${hint}</div>
 <div class="report ${active?'won':''}"><b>${msg}</b>${harvest?`<span>${active?'Avec la Botte':'Sans la Botte'} · ${values(3,after.total[3])} au total${after.loss?' après le vol':''}</span>`:''}</div>
 <div class="row trialbar"><button type="button" class="mainBtn" data-a="activate" ${played?'':'disabled'}>${active?'Comparer sans la Botte':'Activer · 1 jeton'}</button>${btn('again','Dés initiaux','teal')}</div>
 <div class="touch">Essai libre · ${g.tokens[0]-(active?1:0)} jeton${g.tokens[0]-(active?1:0)>1?'s':''} après ce choix${g.at<4?' · 1 réservé à la fin':''}</div>
 ${canGild&&copies(s)>=3?btn('foil','Dorer cette carte · 3 doublons','wide cream'):`<div class="trait">${s.foil.includes(n)?'✦ Édition dorée · Effet identique':canGild?'Dorure · '+copies(s)+' / 3 doublons':'Carte prêtée · Tu peux déjà la jouer.'}</div>`}</div></div>`;
}
function finish(){
 return top('Dorure','cancel','Annuler')+`<section class="guide finish">
 ${card(current,'foil')}<h2>${name(current)}</h2>
 <p>La dorure est permanente. Son effet en duel reste le même.</p>
 <p>Tu as ${copiesText(s.copies)}. Il te restera ${copiesText(s.copies-3)}.</p>
 ${btn('gild','Dorer pour 3 doublons','wide')+btn('cancel','Garder mes doublons','wide cream')}</section>`;
}
function statusView(){
 const login=fault==='login';
 const title=waiting?waiting:login?'Connexion au jeu':pending?'Confirmation en attente':'Collection indisponible';
 let note='';
 if(login)note='Connecte-toi avec ton compte Kanab Quest pour retrouver tes packs.';
 else if(fault==='conflict')note='Ta collection a changé. Actualise pour retrouver tes cartes et ton solde.';
 else if(fault==='limit')note='Trop de demandes. Patiente un instant puis réessaie.';
 else if(pending)note='La connexion a été interrompue. Vérifie la même opération ou consulte ta collection actualisée.';
 else if(fault)note='La collection n’a pas pu être chargée. Vérifie ta connexion puis réessaie.';
 const body=waiting?'':`<p>${note}</p>${login?btn('login','Me connecter','wide'):pending?btn('retry','Reprendre la même opération','wide'):''}${!login?btn('refresh','Actualiser ma collection',pending?'wide cream':'wide'):''}${exitButton()}`;
 return `<section class="guide transfer"><div class="over">KANAB QUEST ✦ V10.1</div><h1 tabindex="-1">${title}</h1>${body}</section>`;
}
const views={home,summary,reveal,album,help,demo,finish,statusView};

function paint(next,focus='',keep=false){
 page=next;const pos=window.scrollY;
 app.className=next;app.innerHTML=views[next]();
 const target=focus?app.querySelector('[data-a="'+focus+'"]'):null;
 (target||app.querySelector('h1')).focus({preventScroll:true});
 if(keep)window.scrollTo(0,pos);
 else if(target)target.scrollIntoView({block:'center'});
 else window.scrollTo(0,0);
}
function startTrial(n){
 current=n;swap=-1;active=false;
 ({g,dice}=trial(n));paint('demo');
}
function validateState(t,action){
 const count=n=>Number.isSafeInteger(n)&&n>=0;
 const cards=a=>Array.isArray(a)&&a.every(n=>ids.includes(n));
 const valid=t&&cards(t.album)&&cards(t.foil)&&cards(t.pack)&&
   [t.available,t.compensation,t.days,t.weekPacks,t.copies].every(count)&&
   t.days<=7&&t.weekPacks<=2&&t.compensation<=t.available&&
   typeof t.protect==='boolean'&&
   new Set(t.album).size===t.album.length&&new Set(t.foil).size===t.foil.length&&
   t.foil.every(n=>t.album.includes(n))&&t.pack.every(n=>t.album.includes(n))&&
   (t.available===0||(
     typeof t.nextId==='string'&&uuid.test(t.nextId)&&
     ['replay','welcome','weekly','pack'].includes(t.nextKind)))&&
   Array.isArray(t.isNew)&&t.isNew.length===t.pack.length&&t.isNew.every(v=>typeof v==='boolean')&&
   Number.isInteger(t.gift)&&t.gift>=-1&&t.gift<4&&
   ((t.pack.length===0&&t.gift===-1&&action?.action!=='open')||(t.pack.length===5&&tier(t.pack[4])>0))&&
   (action?.action!=='gild'||t.foil.includes(action.card));
 if(!valid)throw Error('État de collection incomplet');
 return t;
}
// Only an explicit tap can spend a pack or gild a card. Retrying preserves
// the previous command and never substitutes the next available pack.
async function request(command=null,start='home'){
 if(busy)return;
 const token=++serial;
 busy=true;pending=command;fault='';
 const open=command?.action==='open',welcome=command?.action==='welcome',cover=app.querySelector('.showcase');
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
 waiting=welcome?'Récupération du pack…':open?'Ouverture du pack…':command?'Dorure en cours…':'Ouverture de ta collection…';
 app.setAttribute('aria-busy','true');announce.textContent=waiting;
 try{
   if(open&&cover){
     cover.classList.add('opening');
     const cta=app.querySelector('.mainBtn');
     if(cta)cta.textContent=waiting;
   }else paint('statusView');
   if(welcome){
     const result=await fetch('/api/arena/placard/boosters',{method:'PUT',credentials:'same-origin',cache:'no-store',signal:controller.signal});
     if(!result.ok)throw Object.assign(Error('Pack de bienvenue indisponible'),{status:result.status});
     if(token!==serial)return;
     // A successful claim must only be followed by a read.
     pending=null;command=null;
   }
   const resource=!command&&lot?api+'?lot='+encodeURIComponent(lot):api;
   const [r]=await Promise.all([fetch(resource,{
      method:command?'POST':'GET',credentials:'same-origin',cache:'no-store',signal:controller.signal,
      ...(command?{headers:{'Content-Type':'application/json'},body:JSON.stringify(command)}:{})
    }),open&&cover&&!matchMedia('(prefers-reduced-motion: reduce)').matches?new Promise(resolve=>setTimeout(resolve,450)):null]);
   if(!r.ok)throw Object.assign(Error('Collection indisponible'),{status:r.status});
   const received=validateState(await r.json(),command);
   if(token!==serial)return;
   s=received;pending=null;waiting='';
   if(open){
     index=0;paint('reveal');announce.textContent='Pack ouvert. '+name(s.pack[0]);
   }else if(command){
     paint('demo');announce.textContent='Dorure obtenue. Il reste '+copiesText(copies(s))+'.';
   }else{
     paint(start);announce.textContent='Collection à jour.';
   }
 }catch(e){
   if(token!==serial)return;
   waiting='';
   if(e.status===401){pending=null;fault='login'}
   else if(e.status===429)fault='limit';
   else if([400,403,404,409,422].includes(e.status)){fault=command?'conflict':'unavailable';pending=null}
   else fault='offline';
   paint('statusView');announce.textContent='Connexion à la collection à vérifier.';
 }finally{
   clearTimeout(timeout);
   if(token===serial){busy=false;app.removeAttribute('aria-busy')}
 }
}
function openPack(){
 if(!s?.available||!s.nextId||page!=='home')return;
 return request({action:'open',packId:s.nextId,...(lot?{lot}:{})});
}

app.addEventListener('click',e=>{
 const button=e.target.closest('button[data-a]');if(!button||button.disabled||busy)return;
 const a=button.dataset.a;
 if(a.startsWith('try-')){returnPage=page;focusKey=a;return startTrial(+a.split('-')[1])}
 if(a.startsWith('die-')){
  const j=+a.slice(4);
  if(swap<0&&dice[j])swap=j;
  else if(swap>=0){
    if(j!==swap){[dice[j],dice[swap]]=[dice[swap],dice[j]];active=false}
    swap=-1;
  }
  paint('demo',a,true);announce.textContent=app.querySelector('.touch').textContent+' '+app.querySelector('.report').textContent;return;
 }
 switch(a){
  case 'open':return openPack();
  case 'previous':index=Math.max(0,index-1);return paint('reveal');
  case 'next':index=Math.min(s.pack.length-1,index+1);return paint('reveal');
  case 'back':return paint(returnPage,returnPage==='reveal'?'':focusKey);
  case 'album':filter=false;return paint(a);
  case 'steps':case 'rarities':byRarity=a==='rarities';return paint('album',a,true);
  case 'filter':filter=!filter;return paint('album','filter',true);
  case 'again':return startTrial(current);
  case 'activate':
    if(!KQ.option(g,0,dice,current))return;
    swap=-1;active=!active;paint('demo','activate',true);announce.textContent=app.querySelector('.report').textContent;return;
  case 'foil':
    if(s.copies>=3&&s.album.includes(current)&&!s.foil.includes(current))paint('finish');
    return;
  case 'gild':if(page==='finish')return request({action:'gild',card:current});return;
  case 'cancel':return paint('demo','foil');
  case 'retry':if(pending)return request(pending);return;
  case 'refresh':return request();
  case 'welcome':if(s.welcomeAvailable===true&&!s.available)return request({action:'welcome'});return;
  case 'exit':return location.replace(exitHref);
  case 'play':return location.assign(championship);
  case 'login':{const next=new URL('/kanab-quest/bottes-v10/index.html',location.origin);if(wantsAlbum)next.searchParams.set('vue','album');if(fromShop)next.searchParams.set('origine','maison');if(fromCollection)next.searchParams.set('retour','collection');if(lot)next.hash='lot='+lot;return location.assign('/compte/connexion?next='+encodeURIComponent(next.pathname+next.search+next.hash));}
  default:if(views[a])paint(a);
 }
});
window.addEventListener('pageshow',event=>{
 if(event.persisted){serial++;busy=false;request(null,wantsAlbum?'album':'home')}
});
request(null,wantsAlbum?'album':'home');


})();
