/* Arène privée. Tout gain est cosmétique. Aucun accès au réseau ni aux objets de l'arbitre en écriture. */
(function(host){
'use strict';
const DAY=86400000;
const dayNum=s=>Date.parse(s+'T00:00:00Z')/DAY;
const stamp=n=>new Date(n*DAY).toISOString().slice(0,10);
const valid=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isInteger(dayNum(d))&&stamp(dayNum(d))===d;
const uid=n=>Number.isSafeInteger(n)&&n>0;
const distinct=x=>[...new Set(x)];
const schedule={start:'2026-12-21',weeks:4};
function calendar(day,config=schedule){
 if(!valid(day)||!valid(config.start)||!(Number.isInteger(config.weeks)&&config.weeks>0&&config.weeks<=12))throw Error('Calendrier de saison invalide');
 const start=dayNum(config.start),duration=config.weeks*7;
 const index=Math.floor((dayNum(day)-start)/duration),offset=start+duration*index;
 return {index,number:index+1,first:stamp(offset),last:stamp(offset+duration-1),daysLeft:offset+duration-dayNum(day),week:1+Math.floor((dayNum(day)-offset)/7),weeks:config.weeks};
}
const tiers=[['Bronze',0,'#ffb571'],['Argent',60,'#bce3ed'],['Or',160,'#ffc752'],['Diamant',260,'#79f8ff'],['Légende',400,'#d7c2ff']];
const badges=[
 ['ecume','Dés','Écume',10,'Ivoire et turquoise, gravure bleu marine.'],
 ['veille','Titre','Garde du phare',25,'Ton titre accompagne ton Buddy.'],
 ['maree','Dos','Marée haute',60,'Un dos de La Botte aux couleurs du large.'],
 ['aurore','Cadre','Aurore',110,'Un halo vivant autour de ton Buddy.'],
 ['coupe','Trophée','Coupe du sillon',160,'Ta première coupe de saison.'],
 ['soleil','Dés','Miel brun',210,'Du miel doré sur les six faces.'],
 ['houle','Dos','Grande houle',260,'La Botte vêtue de nuit et d’or.'],
 ['cap','Cadre','Cap d’or',320,'Des reflets ambrés autour de ton Buddy.'],
 ['etoile','Trophée','Étoile du large',400,'Le trophée du palier Légende.']
].map(([id,kind,name,cost,note])=>({id,kind,name,cost,note}));
const titles=[
 ['rival','Rival historique','Rencontrer le même rival sur 3 journées différentes.'],
 ['serie','Invaincu depuis cinq confrontations','Enchaîner 5 duels sans défaite face au même rival, nuls compris.'],
 ['tombeur','Tombeur du champion','Battre le seul premier du dernier classement clos vérifié (la veille de votre rencontre).'],
 ['roi','Roi des remontées','Remporter 3 duels après avoir été mené en critères à la fin de la Floraison.']
].map(([id,name,note])=>({id,name,note,kind:'Titre'}));
const extraGoal={id:'sillage',kind:'Trophée',name:'Sillage du large',note:'Objectif facultatif : 20 jours d’activité et 800 XP dans la même saison.'};
const inventory=[...badges,...titles,extraGoal], find=id=>inventory.find(o=>o.id===id);

// An event is identified by account, championship date, and its canonical slot.
// The original deposit is immutable. No points are derived from replay counts.
function clean(f,owner){
 if(!f||!valid(f.d)||f.uid!==owner||!uid(owner)||typeof f.kind!=='string')return null;
 const x={uid:owner,d:f.d,kind:f.kind};
 if(f.kind==='turn'&&Number.isInteger(f.t)&&f.t>=0&&f.t<6)
  return {...x,t:f.t,card:uid(f.card)&&f.card<=42?f.card:0,skill:uid(f.skill)&&f.skill<=7?f.skill:0};
 if(f.kind==='solo'||f.kind==='closed')return x;
 const proof=f.verified===true?{verified:true}:{};
 if(f.kind==='champ'&&uid(f.id))return {...x,id:f.id,...proof};
 if(f.kind==='match'&&uid(f.id)&&f.id!==owner&&[-1,0,1].includes(f.result))
  return {...x,id:f.id,result:f.result,behind:f.behind===true,...proof,...(f.conflict===true?{conflict:true}:{})};
 return null;
}
function slot(f){return f.d+'|'+f.kind+'|'+(f.t??f.id??0)}
function merge(owner,...groups){
 const m=new Map();
 for(const group of groups)if(Array.isArray(group))for(const raw of group){
  const e=clean(raw,owner);if(!e)continue;
  const key=slot(e),old=m.get(key);
  if(!old)m.set(key,e);
  else if(e.kind==='match'){
    if(old.verified!==true&&e.verified===true){m.set(key,e);continue}
    if(old.verified===true&&e.verified!==true)continue;
    if(old.conflict||e.conflict||old.result!==e.result){old.result=0;old.behind=false;old.conflict=true;}
    else if(e.behind)old.behind=true;
  }else if(e.kind==='champ'&&e.verified===true)old.verified=true;
 }
 return [...m.values()].sort((a,b)=>slot(a).localeCompare(slot(b)))
}
function weekly(events,index){
 const turns=events.filter(e=>e.kind==='turn'),count=fn=>distinct(turns.map(fn).filter(Boolean)).length;
 const cards=count(e=>e.card),powers=count(e=>e.skill),days=count(e=>e.d);
 const solo=events.filter(e=>e.kind==='solo').length;
 const visited=count(e=>e.t===5&&e.d),powerDays=count(e=>e.skill&&e.d),cardDays=count(e=>e.card&&e.d);
 const list=[
   [['Essaie 2 Bottes différentes',cards,2],['Résous 2 défis du jour',solo,2],['Utilise un pouvoir sur 2 jours',powerDays,2]],
   [['Maîtrise 2 pouvoirs différents',powers,2],['Relève 1 défi de prêt',solo,1],['Termine 2 parcours de six étapes',visited,2]],
   [['Joue 3 Bottes différentes',cards,3],['Résous 2 défis en solo',solo,2],['Valide une étape sur 3 jours',days,3]],
   [['Active une Botte sur 2 jours',cardDays,2],['Réussis 3 défis du jour',solo,3],['Joue un pouvoir de Buddy',powers,1]]
 ][(index-1)%4];
 return list.map(([label,n,max],i)=>({label,n:Math.min(n,max),max,xp:[15,20,15][i],done:n>=max}));
}
function progress(events,season,day){
 const curr=events.filter(e=>e.d>=season.first&&e.d<=season.last&&e.d<=day);
 const daily=new Map();
 for(const f of curr){
  const row=daily.get(f.d)||new Set();
  if(f.kind==='turn'){
    row.add('start');if(f.t===5)row.add('finish');if(f.card)row.add('card');if(f.skill)row.add('skill');
  }else if(f.kind==='solo')row.add('solo');
  daily.set(f.d,row)
 }
 let xp=0;const points={start:10,finish:15,card:5,skill:5,solo:20};
 for(const row of daily.values())for(const k of row)xp+=points[k];
 let missions=[];
 for(let w=1;w<=season.week;w++){
   const tasks=weekly(curr.filter(f=>Math.floor((dayNum(f.d)-dayNum(season.first))/7)===w-1),w);
   for(const t of tasks)if(t.done)xp+=t.xp;
   missions=tasks;
 }
 const tier=tiers.filter(t=>xp>=t[1]).at(-1);
 return {xp,level:Math.min(21,1+Math.floor(xp/20)),tier:tier[0],color:tier[2],missions,earned:[...(daily.get(day)||[])]}
}
function records(events,through,hidden=[]){
 const by=new Map(),champions=new Map();
 let comebacks=0;
 const earned=new Set(),masks=new Set(hidden);
 const history=events.filter(e=>e.d<=through&&!masks.has(e.d)).slice().sort((a,b)=>a.d.localeCompare(b.d)||a.kind.localeCompare(b.kind)||(a.id||0)-(b.id||0));
 const covered=new Set(history.filter(e=>e.kind==='closed').map(e=>e.d));
 const adjacent=(a,b)=>{if(!a)return false;const an=dayNum(a),bn=dayNum(b);if(bn<=an||bn-an>366)return false;for(let n=an+1;n<bn;n++)if(!covered.has(stamp(n)))return false;return true;};
 for(const e of history)if(e.kind==='champ'){
   const old=champions.get(e.d);champions.set(e.d,old===undefined||old===e.id?e.id:0);
 }
 for(const e of history)if(e.kind==='match'){
   let item=by.get(e.id)||{id:e.id,played:0,wins:0,draws:0,unbeaten:0,comebacks:0,slain:0,last:null};
   if(e.conflict){item.unbeaten=0;item.last=e.d;by.set(e.id,item);continue;}
   if(item.last&&!adjacent(item.last,e.d))item.unbeaten=0;
   item.last=e.d;
   ++item.played;if(item.played>=3)earned.add('rival');
   if(e.result===1){
     item.wins++;
     if(e.behind){item.comebacks++;if(++comebacks>=3)earned.add('roi')}
     if(champions.get(stamp(dayNum(e.d)-1))===e.id){item.slain++;earned.add('tombeur')}
   }
   if(e.result===0)item.draws++;
   item.unbeaten=e.result<0?0:item.unbeaten+1;
   if(item.unbeaten>=5&&!hidden.some(d=>d<=through))earned.add('serie');
   by.set(e.id,item);
 }
 for(const item of by.values())delete item.last;
 return {earned:[...earned],comebacks,by};
}
function fact(events,day,id,hidden=[]){
 if(hidden.some(d=>d<day))return null;
 const rec=records(events,stamp(dayNum(day)-1),hidden),r=rec.by.get(id);
 if(!r)return null;
 if(r.unbeaten>=5)return 'Invaincu face à ce rival depuis '+r.unbeaten+' duels.';
 if(r.slain)return 'Tu as déjà battu ce rival lorsqu’il était champion.';
 if(r.comebacks&&rec.comebacks>=3)return 'Roi des remontées · tu as déjà renversé ce duel.';
 if(r.played>=3)return 'Rival historique · '+r.played+' journées ensemble.';
 return null;
}
function summary(owner,day,raw,hidden=[],config=schedule){
 const events=merge(owner,raw).filter(e=>e.d<=day&&e.d>=config.start);
 const season=calendar(day,config),p=progress(events,season,day);
 let best=p.xp;
 const visited=distinct(events.filter(e=>e.d<season.first).map(e=>calendar(e.d,config).last));
 for(const last of visited)best=Math.max(best,progress(events,calendar(last,config),last).xp);
 const maskedResults=hidden.some(d=>d<=day);
 const past=records(events,day,hidden);
 const unlocked=badges.filter(o=>o.cost<=best).map(o=>o.id);
 if(!maskedResults)unlocked.push(...past.earned);
 const eligibleDays=e=>new Set(e.filter(f=>f.kind==='turn'||f.kind==='solo').map(f=>f.d)).size;
 const goals=[...visited,day].some(end=>{const c=calendar(end,config),own=events.filter(f=>f.d>=c.first&&f.d<=end);return progress(own,c,end).xp>=800&&eligibleDays(own)>=20});
 if(goals)unlocked.push(extraGoal.id);
 const afterLegend={id:extraGoal.id,label:extraGoal.name,description:extraGoal.note,xp:Math.min(800,p.xp),xpMax:800,days:Math.min(20,eligibleDays(events.filter(f=>f.d>=season.first))),daysMax:20,done:goals};
 return {...p,owner,day,season,unlocked,next:badges.find(o=>o.cost>best)||null,maskedResults,
   rivals:maskedResults?[]:[...past.by.values()].filter(r=>r.played>0).sort((a,b)=>b.played-a.played||a.id-b.id),best,afterLegend};
}
function equip(current,id,list,remove=false){
 const item=find(id);if(!item||!list.includes(id))return {...current};
 const next={...current};
 if(remove){if(next[item.kind]===id)delete next[item.kind]}else next[item.kind]=id;
 return next;
}
function evidence(board,masked,match){
 // The board is an already authenticated competition response. It contains at
 // most the seven prior calendar days and only the player's own encounters.
 // No live ranking can award a rivalry title. No unobserved verdict is read.
 if(!board||!uid(board.me?.id)||!valid(board.day)||!valid(board.liveDay)||board.day>board.liveDay)return [];
 const uid0=board.me.id,d=board.day,facts=[],self=board.entries?.[0];
 const emit=e=>facts.push({uid:uid0,d,...e});
 const own=self?.id===uid0&&self.plays?.length===6?self:null;
 const log=own?.plays||(board.game?.cup&&board.game?.log?.map(t=>t.a))||[];
 const skill=own?.skill||board.game?.skills?.[0];
 log.forEach((v,t)=>{if(v?.faces?.length===4&&v?.total?.length===4)
    emit({kind:'turn',t,card:v.id||v.extra||0,skill:Number.isInteger(v.boost)&&v.boost>=0?skill:0})});
 const history=Array.isArray(board.history)?board.history:null,encounters=Array.isArray(board.encounters)?board.encounters:null;
 if(!history||!encounters)return merge(uid0,facts);
 const byDay=new Map(),past=new Map(),seenDays=new Set();
 const windowStart=dayNum(board.liveDay)-7;
 for(const h of history){
   if(!h||!valid(h.day)||dayNum(h.day)<windowStart||h.day>=board.liveDay)return merge(uid0,facts);
   if(seenDays.has(h.day))return merge(uid0,facts);seenDays.add(h.day);past.set(h.day,h);
 }
 for(const p of encounters){
   if(!p||!uid(p.id)||p.id===uid0||!valid(p.day)||dayNum(p.day)<windowStart||p.day>=board.liveDay||![-1,0,1].includes(p.winner))continue;
   const xs=byDay.get(p.day)||[];xs.push(p);byDay.set(p.day,xs);
 }
 const complete=new Map();
 for(let j=7;j>=1;j--){
   const day=stamp(dayNum(board.liveDay)-j),h=past.get(day),xs=byDay.get(day)||[],ids=new Set(xs.map(p=>p.id));
   // A missing archive is not the same as a fabricated opponent. The service's
   // seven-day history lists every day this account deposited an entry.
   if(!h){if(!xs.length)emit({d:day,kind:'closed'});continue;}
   if(!Number.isSafeInteger(h.total)||h.total<1||ids.size!==h.total-1||xs.length!==ids.size)continue;
   complete.set(day,{h,xs,ids});
   let allKnown=true;
   for(const p of xs){
     if(masked(day,p.id)){allKnown=false;continue;}
     emit({d:day,kind:'match',id:p.id,result:p.winner,verified:true});
   }
   if(allKnown)emit({d:day,kind:'closed'});
 }
 if(own&&d<board.liveDay&&complete.has(d)){
   const {h,xs,ids}=complete.get(d),entries=board.entries;
   const validEntry=e=>e&&uid(e.id)&&e.plays?.length===6;
   if(entries.length!==h.total||!entries.every(validEntry)||new Set(entries.map(e=>e.id)).size!==h.total||entries.slice(1).some(e=>!ids.has(e.id)))return merge(uid0,facts);
   const ranked=entries.length>=2&&entries.every(e=>!masked(d,e.id));
   let matchProof=true;
   for(const e of entries.slice(1)){
     if(masked(d,e.id)){matchProof=false;continue;}
     let m;try{m=match(own,e)}catch{matchProof=false;continue;}
     const pts=m?.log?.[3]?.points;
     if(m?.winner!==xs.find(p=>p.id===e.id)?.winner){matchProof=false;if([-1,0,1].includes(m?.winner))emit({kind:'match',id:e.id,result:m.winner,verified:true});continue;}
     const proof=m.log?.length===6&&m.log.every((x,t)=>x?.at===t)&&Array.isArray(pts)&&pts.length===2&&pts.every(x=>Number.isSafeInteger(x)&&x>=0&&x<=4)&&pts[0]+pts[1]<=4;
     emit({kind:'match',id:e.id,result:m.winner,behind:proof&&pts[0]<pts[1],verified:true});
   }
   const rows=board.rows,ownRow=rows?.find?.(r=>r?.id===uid0),rowIds=new Set(rows?.map?.(r=>r?.id)||[]);
   // Proof of the unique champion: complete closed official table, exact
   // roster, valid daily stats, and corroboration with own archived rank.
   const count=win=>xs.filter(p=>p.winner===win).length;
   const validRow=r=>r&&rowIds.has(r.id)&&entries.some(e=>e.id===r.id)&&Number.isSafeInteger(r.rank)&&r.rank>=1&&r.rank<=h.total&&Number.isSafeInteger(r.balance)&&[r.w,r.d,r.l].every(v=>Number.isSafeInteger(v)&&v>=0)&&r.w+r.d+r.l===h.total-1&&r.pts===Math.round((2*r.w+r.d)*500/(h.total-1))/10;
   const compare=(a,b)=>board.edition===8?b.pts-a.pts:2*b.w+b.d-(2*a.w+a.d)||b.balance-a.balance;
   let tableRank=0,prev=null;
   const coherent=Array.isArray(rows)&&rowIds.size===h.total&&rows.length===h.total&&rows.every(validRow)&&rows.slice().sort((a,b)=>compare(a,b)||a.id-b.id).every(r=>{if(!prev||compare(prev,r))tableRank++;prev=r;return r.rank===tableRank});
   if(ranked&&matchProof&&[8,9].includes(board.edition)&&coherent&&ownRow?.w===count(1)&&ownRow?.d===count(0)&&ownRow?.l===count(-1)&&ownRow?.rank===h.rank&&ownRow?.pts===h.pts&&Boolean(h.tied)===rows.some(r=>r.id!==uid0&&r.rank===ownRow.rank)){
     const winners=rows.filter(r=>r.rank===1);
     if(winners.length===1)emit({kind:'champ',id:winners[0].id,verified:true});
   }
 }
 return merge(uid0,facts);
}
const engine={calendar,merge,summary,evidence,equip,records,fact,schedule,tiers,inventory};
if(!host?.document){if(typeof module!=='undefined')module.exports=engine;return}
const doc=host.document,root=doc.documentElement,app15=doc.querySelector('#app');
const fmt=d=>d.slice(8)+'/'+d.slice(5,7);
const buddyStamp=id=>typeof PORTRAITS!=='undefined'&&typeof PORTRAITS[id]==='string'?'<img alt="" src="'+PORTRAITS[id].replaceAll('"','%22')+'">':'✦';
const colors={ecume:'#81f2dc',soleil:'#ffd679',houle:'#142c54',maree:'#12665e',cap:'#ffbb44',aurore:'#78ffe1'};
const icon=(content,view='0 0 80 80')=>'<svg aria-hidden="true" viewBox="'+view+'" width="80" height="80" xmlns="http://www.w3.org/2000/svg">'+content+'</svg>';
function crest(c){
 return icon('<path fill="#102b30" stroke="#092323" stroke-width="5" d="M37 4 72 16 67 52 59 64 40 77 19 64 11 53 6 16Z"/><path fill="'+c+'" d="M40 3 73 15 68 48Q65 62 40 75 13 61 12 48L7 15Z"/><path fill="#123933" d="M40 10 66 20 61 47Q60 57 40 68 20 57 19 46L14 20Z"/><path fill="'+c+'" d="M40 14 46 28 62 31 50 42 53 57 40 49 26 57 30 42 18 31 34 28Z"/><path fill="#fff5c8" d="M40 14 40 37 34 28 18 31 31 42 40 37 26 57 40 49 40 37 53 57 50 42 40 37 62 31 46 28Z"/>');
}
function cup(star){
 return icon('<g stroke="#0a2b2a" stroke-width="3" stroke-linejoin="round"><path fill="none" stroke="#ffce6a" stroke-width="5" d="M20 21H8Q9 40 27 42M60 21H72Q72 40 53 42"/><path fill="#ffa239" d="M35 43H45L49 61H31Z"/><path fill="'+(star?'#f0d8ff':'#ffce61')+'" d="M17 13H63L57 38Q55 50 40 52 25 50 23 38Z"/><path fill="#b46b33" d="M23 60H57V70H23Z"/><path stroke="#fff0b3" stroke-linecap="round" d="M25 20 29 36M34 65H46"/></g><path fill="#126154" d="M40 19 44 27 53 29 46 36 47 44 40 40 32 44 34 35 27 29 36 27Z"/>');
}
function back(id){
 return icon('<rect x="2" y="2" width="72" height="104" rx="8" fill="'+colors[id]+'" stroke="#061d24" stroke-width="4"/><g stroke="#ffd679" stroke-width="1.7" fill="none"><rect x="7" y="7" width="62" height="94" rx="5"/><path d="M8 41 38 14 68 41M8 66 38 94 68 66M11 18 27 10M65 18 49 10M11 90 27 98M65 90 49 98M14 37Q22 28 29 37T44 37T63 37M14 73Q22 64 29 73T44 73T63 73"/></g><text x="38" y="58" font-family="Georgia,serif" text-anchor="middle" font-weight="bold" font-size="12" fill="#ffefb5" textLength="55" lengthAdjust="spacingAndGlyphs">LA BOTTE</text><path fill="#ffcc5e" d="M38 20 42 27 38 34 34 27ZM38 77 42 84 38 91 34 84Z"/>','0 0 76 108');
}
function face(id){
 return icon('<g transform="rotate(-11 40 40)" stroke="#0b2d2c" stroke-width="3"><rect x="10" y="13" width="59" height="61" rx="13" fill="#38786c"/><rect x="10" y="7" width="59" height="61" rx="13" fill="'+colors[id]+'"/><path d="M16 28V22Q16 13 23 13H43" stroke-width="4" stroke-linecap="round" stroke="#ffffffb0" fill="none"/><g fill="#0b3436" stroke="none">'+[[26,24],[53,24],[26,51],[53,51],[39,37]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="5.6"/>').join('')+'</g></g>');
}
function artwork(item,buddy){
 switch(item.kind){
  case 'Dés':return face(item.id);
  case 'Trophée':return item.id==='sillage'?crest('#4ce0d4'):cup(item.id==='etoile');
  case 'Cadre':return '<span class="k15avatar" style="--flame:'+colors[item.id]+'">'+buddyStamp(buddy)+'</span>';
  case 'Dos':return back(item.id);
  default:return icon('<path fill="#efa139" stroke="#092f2e" stroke-width="2" d="M28 34 8 67 23 64 28 76 44 41M52 34 72 67 57 64 52 76 36 41"/><circle cx="40" cy="31" r="25" fill="#ffe59a" stroke="#123b36" stroke-width="3"/><circle cx="40" cy="31" r="19" fill="#157167"/><path fill="#fadb72" d="M40 14 45 26 57 26 47 36 51 46 40 40 29 46 33 36 23 26 35 26Z"/>');
 }
}
const css=doc.createElement('style');css.textContent=`
#s15pop{--mint:#89f4d0;--cream:#fff2cf;--gold:#ffcd65;--ink:#092d2b;position:fixed;inset:0;width:min(96vw,474px);height:auto;max-height:calc(100dvh - 26px - env(safe-area-inset-top) - env(safe-area-inset-bottom));margin:auto;box-sizing:border-box;padding:0;border:1.5px solid #cde2bb;border-radius:22px;background:#082e2a;color:var(--cream);font:500 15px/1.35 S,system-ui,sans-serif;overflow:auto;overscroll-behavior:contain;box-shadow:0 12px 48px #031813bb,inset 0 0 0 3px #072520;text-align:left;overflow-wrap:anywhere;scrollbar-width:thin}
#s15pop::backdrop{background:#031512bc}
#s15pop button,.k15open{border:0;border-image:none;min-height:44px;background:transparent;box-shadow:none;padding:0;border-radius:11px;line-height:1.12;cursor:pointer;white-space:normal;color:inherit;letter-spacing:normal}
#s15pop button:focus-visible,.k15open:focus-visible{outline:3px solid #fff;outline-offset:1px}
#s15pop :where(h2,h3,p,strong,span,div){margin:0;text-shadow:none}
#s15pop :where(h2,h3){font:800 27px/1.1 B,sans-serif;letter-spacing:0;text-align:left;color:inherit}
#s15pop h3{font-size:21px}
#s15pop .k15round{border:1.5px solid #7ab9a6;background:#0b3632;color:#fff4d1;font:800 28px/1 S,system-ui;width:44px;min-width:44px;border-radius:50%}
#s15pop .k15top{position:sticky;top:0;padding:12px 14px 0;background:#0a342f;z-index:2;border-bottom:1px solid #65968280}
#s15pop .k15row,.k15open{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
#s15pop .k15nav{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding-block:6px}
#s15pop .k15nav button{font:800 18px/1 B,sans-serif;background:#041e1dcc;color:#c5ddca}
#s15pop .k15nav button[aria-pressed=true]{color:#102d23;background:linear-gradient(#ffe795,#f7bc47);box-shadow:inset 0 -3px 0 #c78d37}
#s15pop .k15body{padding:14px;display:grid;gap:11px;min-width:0}
#s15pop .k15over,.k15open .k15over{font:700 11px/1.3 S,sans-serif;letter-spacing:1px;text-transform:uppercase;color:var(--gold,#ffd36e)}
#s15pop .k15hero{position:relative;overflow:hidden;isolation:isolate;border-radius:15px;padding:13px;border:1px solid #64947e;background:radial-gradient(ellipse at 18% 0%,#247866 0%,#12604f 28%,#07433d 68%)}
#s15pop .k15hero:before{content:"";position:absolute;z-index:-1;inset:-240px;background:repeating-conic-gradient(from 6deg at 33% 44%,#fffcad0a 0 10deg,transparent 11deg 20deg)}
#s15pop .k15badge{width:63px;height:63px;display:grid;place-items:center;flex:none;filter:drop-shadow(0 3px 0 #09282490)}
#s15pop svg,.k15open svg,.k15played svg,.k15cup svg{display:block;width:100%;height:100%;overflow:visible}
#s15pop .k15hero strong{display:block;font:800 32px/1.05 B,sans-serif;color:var(--cream);margin-block:2px}
#s15pop .k15fine,.k15open .k15fine{font:600 13px/1.3 S,system-ui;color:#c1e3d4;display:block}
#s15pop .k15piste{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin-block:12px 7px}
#s15pop .k15piste span{display:grid;gap:3px;font:800 clamp(12px,3.8vw,15px)/1.1 B,sans-serif;text-align:center}
#s15pop .k15piste small{font:600 10px/1 S,sans-serif;color:#c1e3d4}
#s15pop .k15piste span:before{content:"";height:6px;border-radius:4px;background:var(--stripe)}
#s15pop .k15track,.k15open .k15track{display:block;background:#001d1ec9;height:8px;border-radius:10px;overflow:hidden;flex:1}
#s15pop .k15track i,.k15open .k15track i{display:block;height:100%;border-radius:8px;background:linear-gradient(to right,#42d8ae,#b5ffd0)}
#s15pop .k15own{border-radius:12px;box-shadow:inset 0 -3px 0 #c5b794;color:#123631;background:#ffefc7;display:grid;gap:8px;padding:12px}
#s15pop .k15task{padding-bottom:8px;border-bottom:1px dashed #19342e40}
#s15pop .k15task:last-child{padding:0;border:none}
#s15pop .k15task b{font:800 18px/1.1 B,sans-serif}
#s15pop .k15task small{font:600 13px/1.25 S,sans-serif;color:#235a50}
#s15pop .k15task .k15track{background:#1c3e3524;height:6px}
#s15pop .k15task .k15track i{background:#07816a}
#s15pop .k15cta{min-height:46px;color:#10271f;background:linear-gradient(#ffe78d,#f9bd50);font:800 20px/1.1 B,sans-serif;padding:9px 13px;box-shadow:inset 0 -3px 0 #bf8132;width:100%}
#s15pop .k15cta.alt{background:#85edc4;box-shadow:inset 0 -3px 0 #3f987d}
#s15pop .k15row .k15cta{flex:1}
#s15pop .k15grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
#s15pop .k15card{background:#12443a;border:1.5px solid #4b7f70;padding:7px 3px;display:grid;gap:5px;align-content:start;justify-items:center;position:relative;font:800 16px/1.1 B,sans-serif;min-height:120px}
#s15pop .k15card[aria-pressed=true]{border:2px solid #fdbc56;background:#255548;padding:6.5px 2.5px}
#s15pop .k15card.lock{background:#092522;border-color:#1d4841}
#s15pop .k15card.lock .k15art{opacity:.64}
#s15pop .k15card small{color:#8bf1cb;font:700 11px/1.22 S,system-ui}
#s15pop .k15card.lock small{color:#d5c6a9}
#s15pop .k15art{display:grid;place-items:center;width:44px;height:51px;flex:none}
#s15pop .k15focus{display:grid;grid-template-columns:74px minmax(0,1fr);gap:9px;align-items:center}
#s15pop .k15focus .k15art{width:70px;height:85px}
#s15pop .k15focus .k15cta,#s15pop .k15focus .k15row{grid-column:1/-1}
#s15pop .k15note{font:600 13px/1.35 S,sans-serif;color:#d4ead9;padding:0 2px}
#s15pop .k15avatar{width:85%;aspect-ratio:4/5;border-radius:13px;overflow:hidden;display:grid;place-items:center;outline:3px solid var(--flame);box-shadow:0 0 14px var(--flame)}
#s15pop .k15avatar img{width:100%;height:100%;object-fit:cover}
#s15pop .k15worn{border-radius:10px;background:#0b3732;display:flex;flex-wrap:wrap;gap:4px;padding:7px 10px;font:600 13px/1.3 S,sans-serif}
#s15pop .k15label{color:#ffd675;font:700 13px/1.2 S,sans-serif}
#s15pop .k15worn b{color:#8bf1cb}
#s15pop .k15desc{font-size:14px}
#s15pop details>summary{min-height:44px;display:flex;align-items:center;cursor:pointer;list-style:none;color:#f8dfa7;font:800 18px/1.2 B,sans-serif}
#s15pop details>summary:after{content:"+";margin-left:auto}
#s15pop details[open]>summary:after{content:"−"}
#s15pop details>p{font-size:13px;line-height:1.45;color:#cde2d1;margin-bottom:8px}
#s15pop .k15new{color:#8bf1cb;font-weight:700}
.k15open{width:100%;max-width:100%;margin:7px 0;padding:7px 11px;border:1px solid #6f9c82;border-radius:13px;box-shadow:inset 0 0 0 2px #082522,0 2px 0 #041f1e;background:linear-gradient(108deg,#10483e,#0a322d 77%);color:#fff3ce;text-align:left;font:800 18px/1.1 B,sans-serif}
.k15open>span:first-child{width:37px;height:39px;flex:none}
.k15open .k15caption{display:grid;gap:2px;min-width:0;flex:1}
.k15open .k15fine{font-size:12px}
.k15open .k15last{color:#ffdc74;flex:none;font-size:16px}
.k15open .k15track{height:4px}
.k15open:active{translate:0 2px}
.league8 .k15open{margin:0;order:9}
.k15notice{color:#ffdb7b;display:block;font:700 13px/1.3 S,sans-serif;margin:4px 0}
.k15played{position:relative;width:19px;flex:none;height:26px;margin:-4px 4px;transform:rotate(-9deg);pointer-events:none;filter:drop-shadow(3px 1px 0 #ffc97090)}
.sideLabel:has(.k15played){justify-content:start;gap:4px}
.sideLabel:has(.k15played)>small{margin-left:auto}
html[data-kq-table-motion="reduced"] :is(.play7 .boostBox,.home .mybuddy) .portrait,
html[data-kq-table-motion="reduced"] #s15pop .k15avatar,html[data-kq-table-motion="reduced"] #s15pop .k15focus .k15art{animation:none!important}
.k15titled{font:800 14px/1.1 B,sans-serif;display:block;color:#ffdd7c}
.k15cup{display:inline-block;width:20px;height:20px;vertical-align:middle;margin-left:4px}
html[data-k15dice] .play7 .lane:not(.trans) .dpos .cube:not(.hole){background:linear-gradient(148deg,#fffdea 3%,var(--kq15-dice-color) 58%,var(--kq15-dice-color) 94%);box-shadow:inset 0 -4px 0 #061e3450,0 2px 0 #1e3936,0 4px 4px #3720005a}
html[data-k15dice] .play7 .lane:not(.trans) .dpos .cube:not(.hole) u{background:#092b35}
html[data-k15dice] .play7 .lane:not(.trans) .dpos .cube.n1 u{background:#a82d25}
html[data-k15frame] :is(.play7 .boostBox,.home .mybuddy,.prep9-choice[aria-pressed=true]) .portrait{outline:2px solid var(--flame);box-shadow:0 0 10px var(--flame)}
@media(prefers-reduced-motion:no-preference){
 html[data-k15frame] :is(.play7 .boostBox,.home .mybuddy) .portrait,#s15pop .k15avatar{animation:k15light 2.6s ease-in-out infinite alternate}
 @keyframes k15light{to{box-shadow:0 0 3px 2px #fff3bb,0 0 14px 4px var(--flame)}}
 #s15pop .k15focus .k15art{animation:k15in .38s cubic-bezier(.27,.88,.36,1.34)}
 @keyframes k15in{from{transform:translateY(6px) scale(.8) rotate(-8deg);opacity:.2}}
}
@media(max-height:460px),(max-width:360px){#s15pop .k15body{padding:10px}#s15pop .k15top{padding:7px 10px 0}#s15pop .k15focus{grid-template-columns:58px 1fr}.k15open{padding:5px 8px}#s15pop .k15focus .k15art{width:54px;height:66px}}
`;
css.textContent+="\n/* Saison : conserver les illustrations et les récompenses, limiter les cadres. */\n#s15pop{inset:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));width:min(520px,calc(100vw - max(16px,env(safe-area-inset-left)) - max(16px,env(safe-area-inset-right))));max-height:calc(100dvh - max(16px,env(safe-area-inset-top)) - max(16px,env(safe-area-inset-bottom)));margin:auto;line-height:1.4;font-size:max(1rem,16px);overflow-wrap:anywhere;border-radius:13px}\n#s15pop .k15body{gap:12px;padding:12px;min-width:0}#s15pop .k15top{padding:10px 12px 0}#s15pop h2{font-size:max(1.6rem,26px);line-height:1.13}#s15pop h3{font-size:max(1.25rem,20px);line-height:1.2;overflow-wrap:anywhere}\n#s15pop .k15row{min-width:0;gap:8px}#s15pop .k15row>*{min-width:0}#s15pop .k15round{min-width:44px;min-height:44px;flex:none}\n#s15pop .k15nav{gap:5px;grid-template-columns:repeat(3,minmax(0,1fr));min-width:0;padding-block:8px}#s15pop .k15nav button{font-size:max(1rem,16px);min-height:44px;min-width:44px;line-height:1.2;padding:7px 4px;white-space:normal;overflow-wrap:anywhere}#s15pop .k15nav button[aria-pressed=true]{text-decoration:underline;text-underline-offset:4px}\n#s15pop .k15fine,#s15pop .k15note,#s15pop .k15desc{font-size:max(.94rem,15px);line-height:1.4;color:#d4ead9;overflow-wrap:anywhere}#s15pop .k15over,#s15pop .k15label{font-size:max(.79rem,13px);line-height:1.3;letter-spacing:0}\n#s15pop .k15hero{border-radius:9px;padding:11px;gap:8px}#s15pop .k15hero strong{font-size:max(1.75rem,28px);line-height:1.12}#s15pop .k15badge{width:54px;height:54px}\n#s15pop .k16nextReward{display:grid;grid-template-columns:43px minmax(0,1fr);gap:9px;align-items:center;border-top:1px solid #8fba9c67;padding-top:10px;margin-top:10px;min-width:0}#s15pop .k16nextReward>.k15art{width:43px;height:50px}#s15pop .k16nextReward b{font-size:max(1.04rem,17px);line-height:1.22}#s15pop .k16nextReward .k15row small{font-size:max(.79rem,13px);color:#e8f6e8}\n#s15pop .k16tiers{margin-top:5px}#s15pop .k16tiers summary{color:#ffdc91;font-weight:700;font-size:max(.9rem,15px)}#s15pop .k15piste{margin:3px 0 6px;grid-template-columns:repeat(auto-fit,minmax(54px,1fr));gap:6px}#s15pop .k15piste span{font-size:max(.83rem,13px);line-height:1.26}#s15pop .k15piste small{font-size:max(.7rem,11px);line-height:1.2}\n#s15pop .k15own{border-radius:9px;gap:10px;padding:11px}#s15pop .k15task{padding-bottom:9px}#s15pop .k15task b{font-size:max(1.06rem,17px);line-height:1.25;overflow-wrap:anywhere}#s15pop .k15task small{font-size:max(.85rem,14px);line-height:1.35;white-space:normal}\n#s15pop .k15track{height:8px;min-width:32px;flex:1}#s15pop .k15task .k15track{height:8px}\n#s15pop .k15cta{min-height:46px;font-size:max(1.06rem,17px);line-height:1.2;white-space:normal;padding:10px 8px;min-width:44px;border-radius:8px}\n#s15pop .k15grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}#s15pop .k15grid button{min-width:44px;min-height:115px;padding:8px 4px;font-size:max(.99rem,16px);line-height:1.25;white-space:normal;overflow-wrap:anywhere;border-radius:8px}#s15pop .k15grid button small{font-size:max(.74rem,12px);line-height:1.3}#s15pop .k15card[aria-pressed=true]{outline:2px solid #ffdc72;outline-offset:1px}\n#s15pop .k15focus{grid-template-columns:minmax(50px,72px) minmax(0,1fr);min-width:0}#s15pop .k15focus .k15art{width:100%;height:auto;aspect-ratio:4/5}\n#s15pop .k15worn{padding:9px;font-size:max(.87rem,14px);line-height:1.3;min-width:0}\n#s15pop details>summary{min-height:44px;font-size:max(1rem,16px);line-height:1.3;gap:8px;overflow-wrap:anywhere;list-style:none}#s15pop details>p{font-size:max(.94rem,15px);line-height:1.45;margin:0 0 10px}\n#s15pop .k16title{border:1px solid #64947e;border-radius:8px;padding:0 10px;margin:0;min-width:0;background:#10433a}#s15pop .k16title summary{color:#fff3ce;align-items:center;justify-content:space-between}#s15pop .k16title summary span{flex:1;min-width:0}#s15pop .k16title summary small{font-size:max(.74rem,12px);line-height:1.25;color:#ffe19b;flex:none}#s15pop .k16title .k15cta{margin-bottom:10px}\n#s15pop :is(button,summary):focus-visible{outline:3px solid #fff;outline-offset:3px}#s15pop button:active{filter:brightness(.9)}\n.home .k15open,.v16league .k15open{min-height:48px;text-align:left;border-radius:9px;line-height:1.25;gap:8px}.home .k15open .k15caption,.v16league .k15open .k15caption{min-width:0}.home .k15open .k15fine,.v16league .k15open .k15fine{font-size:max(.81rem,13px);line-height:1.3;overflow-wrap:anywhere}.home .k15open .k15last,.v16league .k15open .k15last{white-space:normal;font-size:max(.94rem,15px);max-width:33%;text-align:right}\n@media(max-width:380px){#s15pop .k15grid{grid-template-columns:repeat(2,minmax(0,1fr))}#s15pop .k15row:has(>.k15cta){flex-wrap:wrap}#s15pop .k15row:has(>.k15cta)>.k15cta{flex:1 1 124px}}\n@media(min-width:700px) and (max-height:520px){#s15pop{width:min(700px,calc(100vw - max(22px,env(safe-area-inset-left)) - max(22px,env(safe-area-inset-right))))}#s15pop .k15top{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);align-items:center;gap:9px;padding:7px 12px}#s15pop .k15nav{padding:0}#s15pop .k15body{padding:10px 12px}#s15pop .k15grid{grid-template-columns:repeat(4,minmax(0,1fr))}}\n@media(prefers-reduced-motion:reduce){#s15pop *,#s15pop *::before,#s15pop *::after{animation:none!important;transition:none!important}#s15pop button:active{transform:none}}\n";doc.head.append(css);
const config=host.KQ_SAISON_PILOTE||schedule;
const memory=new Map();
let local=true,session=null,knownVersion='',active='saison',choice='ecume',notice='',lastFocus=null;
const panel=doc.createElement('dialog');panel.id='s15pop';panel.setAttribute('aria-label','Ma saison de l’Arène');doc.body.append(panel);
function get(key,otherwise){
 try{
   if(memory.has(key))return memory.get(key);
   const raw=host.localStorage.getItem(key);return raw?JSON.parse(raw):otherwise;
 }catch{local=false;return otherwise}
}
function set(key,v){
 try{host.localStorage.setItem(key,JSON.stringify(v));memory.delete(key)}
 catch{local=false;memory.set(key,v)}
}
function current(){
 try{return typeof ligue!=='undefined'&&ligue?.me?.id?ligue:null}catch{return null}
}
function locked(d,id){try{return soiree121.masked(d,id)}catch{return true}}
function hiddenDays(b){
 const days=distinct([b.day,...(b.history||[]).map(h=>h.day)]); // liveDay is only a roster when board.day is liveDay
 return days.filter(day=>{try{return soiree121.protectedDay(day)}catch{return true}});
}
function division(b){
 if(!b?.league)return 'Sans division';
 const n=b.me.id,l=b.league;
 return l.open?'Ligue ouverte':l.d1?.includes(n)?'Division 1':l.d2?.includes(n)?'Division 2':'Qualification';
}
function sync(force=false){
 const b=current();
 if(!b||!valid(b.liveDay)||!uid(b.me.id)){
   if(panel.open)panel.close();
   session=null;knownVersion='';dress({});return null
 }
 const id=b.me.id,key='saison15.v1.'+id+'.',day=b.liveDay;
 if(session?.owner!==id&&panel.open)panel.close();
 const mask=hiddenDays(b);
 const signature=[id,day,b.day,b.game?.at,b.revision,b.entries?.length,mask.join(','),b.entries?.slice(1).map(e=>locked(b.day,e.id)?0:e.id),(b.history||[]).map(x=>[x.day,x.total,x.rank,x.pts]).join(';'),b.encounters?.length].join('/');
 if(!force&&session&&knownVersion===signature)return session;
 const records0=get(key+'faits',[]),extra=evidence(b,locked,(a,other)=>Cup.match(a,other));
 const solo=get('kq.v9.'+id+'.defis130',null)?.days;
 if(solo&&typeof solo==='object')for(const [d,rec] of Object.entries(solo)){
   if(valid(d)&&d>=config.start&&d<=day&&uid(rec?.buddy)&&Array.isArray(rec.tactics)&&rec.tactics.length)
    extra.push({uid:id,d,kind:'solo'});
 }
 const events=merge(id,records0,extra.filter(e=>e.d>=config.start&&e.d<=day));
 if(JSON.stringify(records0)!==JSON.stringify(events))set(key+'faits',events);
 const verifiedEvents=events.filter(e=>!['champ','match'].includes(e.kind)||(e.verified===true&&e.d<day));
 const state=summary(id,day,verifiedEvents,mask,config);
 const raw=get(key+'tenue',{}),gear={};
 for(const o of inventory)if(raw?.[o.kind]===o.id&&state.unlocked.includes(o.id))gear[o.kind]=o.id;
 const delta=session&&session.owner===id?state.unlocked.filter(k=>!session.unlocked.includes(k)):[];
 const recent=delta[0]||null;
 session={...state,gear,events:verifiedEvents,key,mask,recent,division:mask.some(d=>d<day)?'Division masquée':division(b),buddy:b.game?.buddies?.[0]||b.entries?.[0]?.buddie||b.owned?.[0]||1};
 knownVersion=signature;
 return session;
}
function dress(gear){
 for(const [kind,attribute,prop] of [['Dés','k15dice','--kq15-dice-color'],['Cadre','k15frame','--flame']]){
   const id=gear[kind];
   if(id){root.dataset[attribute]=id;root.style.setProperty(prop,colors[id])}
   else{delete root.dataset[attribute];root.style.removeProperty(prop)}
 }
}
const track=(n,max)=>'<span class="k15track" aria-hidden="true"><i style="width:'+Math.min(100,Math.max(0,100*n/max))+'%"></i></span>';
const label=o=>o.kind+' '+o.name;
const btn15=(action,text,classes='k15cta',extra='')=>'<button type="button" class="'+classes+'" data-s15="'+action+'" '+extra+'>'+text+'</button>';
function slotBar(s,board){
 const x=s.recent&&find(s.recent);
 const next=s.next,nxt=next?label(next)+' dans '+Math.max(0,next.cost-s.xp)+' XP':s.afterLegend&&!s.afterLegend.done?'Sillage du large · '+s.afterLegend.days+'/20 jours':'Tous les objets débloqués';
 const body=(x?artwork(x,s.buddy):crest(s.color));
 const top=x?'Gagné · '+label(x):'Ma saison · '+s.tier+'  ·  '+s.xp+' XP';
 const text=x?'Disponible dans tes objets':nxt;
 const tail=x?'Essayer ›':'Niv. '+s.level+' ›';
 return btn15('ouvrir','<span>'+body+'</span><span class="k15caption"><b>'+top+'</b><span class="k15fine">'+text+'</span>'+track(s.xp,next?.cost||400)+'</span><span class="k15last">'+tail+'</span>','k15open',x?'data-k15new="'+x.id+'"':'');
}
function renderTable(s){
 const b=current();
 if(!b||!s)return;
 const table=app15.querySelector('.play7,.revealed');
 const own=!table||!table.classList.contains('play7')||!!table.querySelector('.hands.solo10');
 const gear=own?s.gear:{};
 dress(gear);
 const home=app15.querySelector('.home'),league=app15.querySelector('.league8 .v16seasonSlot')||app15.querySelector('.league8 .side8'),reveal=app15.querySelector('.revealed .right');
 const target=home||league||(b.game?.cup&&reveal);
 if(target){
   const old=target.querySelector('.k15open');
   const markup=slotBar(s,b);
   if(old){const focused=doc.activeElement===old;old.outerHTML=markup;if(focused)target.querySelector('.k15open')?.focus({preventScroll:true})}
   else if(home)home.querySelector('header')?.insertAdjacentHTML('afterend',markup);
   else target.insertAdjacentHTML('beforeend',markup);
 }
 for(const x of app15.querySelectorAll('.k15titled,.k15played,.k15notice'))x.remove();
 const mark=app15.querySelector('.play7 .hand7.self .sideLabel, .revealed .solo10 .sideLabel');
 if(gear.Dos&&mark)mark.insertAdjacentHTML('afterbegin','<span aria-hidden="true" class="k15played">'+back(gear.Dos)+'</span>');
 const head=app15.querySelector('.table > .stage h1, .home header h1');
 if(head&&(gear.Titre||gear['Trophée']))head.insertAdjacentHTML('afterend','<span class="k15titled">'+(find(gear.Titre)?.name||'')+(gear['Trophée']?'<span class="k15cup" aria-label="'+find(gear['Trophée']).name+'">'+(gear['Trophée']==='sillage'?crest('#4ce0d4'):cup(gear['Trophée']==='etoile'))+'</span>':'')+'</span>');
 const card=app15.querySelector('.soiree121');
 if(card&&b.day===s.day){
  const show=card.querySelector('[data-act^="soirLancer121-"]');
  const idx=Number(show?.dataset?.act?.split('-')[1]),opp=b.entries?.[idx]?.id;
  const line=opp&&fact(s.events,b.day,opp,s.mask);
  if(line)card.querySelector('.head10')?.insertAdjacentHTML('afterend','<span class="k15notice">'+line+'</span>');
 }
}
function refresh(force=true){
 const s=sync(force);
 if(!s)return;
 renderTable(s);
 if(panel.open)draw(s,false);
}
function details(s){
 const n=s.next,q=s.season;
 return '<section class="k15hero"><div class="k15row"><div class="k15badge">'+crest(s.color)+'</div><div style="flex:1"><div class="k15over">Niveau '+s.level+' · '+s.xp+' XP cette saison</div><strong>'+s.tier+'</strong><div class="k15fine">Championnat · '+s.division+'</div></div></div>'+
 (n?'<div class="k16nextReward"><span class="k15art">'+artwork(n,s.buddy)+'</span><div><b>Prochain objet · '+n.name+'</b><p class="k15fine">'+Math.max(0,n.cost-s.xp)+' XP restantes</p><div class="k15row">'+track(s.xp,n.cost)+'<small>'+Math.min(s.xp,n.cost)+' / '+n.cost+' XP</small></div></div></div>':'')+
 '<details class="k16tiers"><summary>Voir les cinq paliers</summary><div class="k15piste">'+tiers.map(([name,pts,c])=>'<span style="--stripe:'+(s.xp>=pts?c:'#0a262a')+';color:'+(s.xp>=pts?c:'#c2d7cd')+'">'+name+'<small>'+pts+' XP</small></span>').join('')+'</div></details>'+
 (!n?'<p class="k15fine">'+(s.afterLegend&&!s.afterLegend.done?'Les récompenses des cinq paliers sont à toi.':'Toutes les récompenses sont à toi.')+'</p>':'')+'</section>'+
 '<div class="k15row"><h3>Missions · semaine '+q.week+'/'+q.weeks+'</h3><span class="k15label">'+s.missions.filter(m=>m.done).length+'/3</span></div>'+
 '<section class="k15own">'+s.missions.map(t=>'<div class="k15task"><div class="k15row"><b>'+t.label+'</b><small style="flex:none">'+(t.done?'✓ Terminée · ':'')+'+'+t.xp+' XP</small></div><div class="k15row">'+track(t.n,t.max)+'<small>'+t.n+'/'+t.max+'</small></div></div>').join('')+'</section>'+
 '<div class="k15row">'+btn15('objets','Mes objets · '+s.unlocked.length)+(canChallenge()?btn15('defi','Défi du jour','k15cta alt'):'')+'</div>'+
 '<p class="k15note">Jusqu’au '+fmt(q.last)+' à 21 h, heure de Paris. Les objets restent acquis entre les saisons.</p>'+
 (s.afterLegend&&(s.xp>=400||s.afterLegend.done)?'<section class="k15own"><div class="k15row"><div><h3>Sillage du large</h3><small>Objectif facultatif · trophée cosmétique</small></div><b>'+ (s.afterLegend.done?'✓ acquis':'Au-delà de Légende')+'</b></div><div class="k15row">'+track(s.afterLegend.xp,s.afterLegend.xpMax)+'<small>'+s.afterLegend.xp+'/'+s.afterLegend.xpMax+' XP</small></div><div class="k15row">'+track(s.afterLegend.days,s.afterLegend.daysMax)+'<small>'+s.afterLegend.days+'/'+s.afterLegend.daysMax+' jours actifs</small></div></section>':'')+
 '<details><summary>Comment gagner de l’expérience ?</summary><p>Chaque jour, la première étape validée rapporte 10 XP, la première Botte jouée 5 XP et le pouvoir utilisé 5 XP. Finir la journée rapporte 15 XP. Un défi de prêt réussi rapporte 20 XP, même sans autre joueur. Chaque gain compte une seule fois par journée.</p><p>Un niveau tous les 20 XP jusqu’au niveau 21. Les missions changent chaque semaine. Tu conserves tes acquis si tu t’absentes. Aucun effet sur les points, le classement ni les lots.</p></details>';
}
function canChallenge(){
 try{return ['hub','setup','ranks'].includes(screen)&&current()?.day===current()?.liveDay&&typeof defis120!=='undefined'&&!defis120.active()}catch{return false}
}
function objects(s){
 const item=find(choice)||badges[0],wearing=s.gear[item.kind]===item.id,ok=s.unlocked.includes(item.id);
 const on=Object.values(s.gear).map(id=>find(id)?.name).filter(Boolean);
 const visible=s.maskedResults?[...badges,extraGoal]:inventory;
 return '<section class="k15hero k15focus"><div class="k15art">'+artwork(item,s.buddy)+'</div><div><span class="k15over">'+item.kind+' · '+(wearing?'Équipé':ok?'Disponible':item.id==='sillage'?'Objectif facultatif':item.cost?item.cost+' XP':'Exploit')+'</span><h3>'+item.name+'</h3><div class="k15fine">'+item.note+'</div></div>'+
  (ok?btn15((wearing?'retirer-':'equiper-')+item.id,(wearing?'Retirer':'Équiper')+' · '+item.name,wearing?'k15cta alt':'k15cta'):
    '<div class="k15row">'+(item.id==='sillage'?'<span class="k15label">'+s.afterLegend.xp+'/800 XP · '+s.afterLegend.days+'/20 jours</span>':item.cost?track(s.xp,item.cost)+'<span class="k15label">'+s.xp+'/'+item.cost+' XP</span>':'<span class="k15label">Titre à gagner en duel</span>')+'</div>')+'</section>'+
  '<div class="k15worn" role="status" aria-live="polite"><b>'+(notice||'Ma tenue')+'</b> '+(on.length?on.join(' · '):'Aucun objet équipé')+'</div>'+
  '<div class="k15grid">'+visible.map(o=>{const open=s.unlocked.includes(o.id),worn=s.gear[o.kind]===o.id;return btn15('voir-'+o.id,'<span class="k15art">'+artwork(o,s.buddy)+'</span><span>'+o.name+'</span><small>'+(worn?'✓ Équipé':open?o.kind:o.id==='sillage'?'Objectif facultatif':o.cost?'À gagner · '+o.cost+' XP':'Exploit à gagner')+'</small>','k15card'+(open?'':' lock'),'aria-pressed="'+(o.id===item.id)+'"')}).join('')+'</div>'+
  '<p class="k15note">Touche un objet pour le voir sur la fiche. Un seul objet de chaque type peut être équipé à la fois.</p>';
}
function nomRival15(id){
 // Les pseudonymes restent ceux de la feuille publique en cours. Aucun nom en cache.
 const b=current();
 const name=b?.entries?.find(e=>e.id===id)?.name||b?.rows?.find(e=>e.id===id)?.name;
 if(typeof name!=='string'||!name.trim())return 'Adversaire (pseudo indisponible)';
 const span=doc.createElement('span');span.textContent=name.trim().slice(0,60);
 return '<bdi style="overflow-wrap:anywhere">'+span.innerHTML+'</bdi>';
}
function rivals(s){
 if(s.maskedResults)return '<section class="k15hero"><h3>Résultats protégés</h3><p class="k15fine">Tes exploits et tes rivalités reviendront après la découverte des duels masqués.</p></section>';
 return '<div class="k15row"><h3>Mes rivalités</h3><span class="k15label">'+s.rivals.length+' adversaire'+(s.rivals.length!==1?'s':'')+'</span></div>'+
 (s.rivals.length?'<section class="k15own">'+s.rivals.slice(0,8).map(r=>'<div class="k15task"><b>'+nomRival15(r.id)+' · '+r.played+' duel'+(r.played!==1?'s':'')+'</b><div><small>'+r.wins+' victoire'+(r.wins!==1?'s':'')+' · '+r.draws+' nul'+(r.draws!==1?'s':'')+' · '+(r.played-r.wins-r.draws)+' défaite'+(r.played-r.wins-r.draws!==1?'s':'')+(r.unbeaten>=2?' · '+r.unbeaten+' sans défaite':'')+'</small></div></div>').join('')+'</section>':'<p class="k15note">Quand un adversaire termine la même journée, votre histoire commence ici.</p>')+
 '<h3>Les quatre titres à gagner</h3>'+titles.map(o=>'<details class="k16title"><summary><span>'+o.name+'</span><small>'+(s.unlocked.includes(o.id)?'✓ Acquis':'À gagner')+'</small></summary><p class="k15fine">'+o.note+'</p>'+(s.unlocked.includes(o.id)?btn15('voir-'+o.id,'Voir mon titre','k15cta alt'):'')+'</details>').join('')+
 '<p class="k15note">Seules les rencontres et les positions effectivement observées comptent. En cas de doute, le titre reste à gagner.</p>';
}
function draw(s,reset){
 if(s.maskedResults&&titles.some(t=>t.id===choice))choice='ecume';
 const old=panel.scrollTop,previousFocus=panel.contains(doc.activeElement)?doc.activeElement.dataset.s15:null;
 panel.innerHTML='<header class="k15top"><div class="k15row"><div><div class="k15over">L’Arène · '+fmt(s.season.first)+' au '+fmt(s.season.last)+'</div><h2>Ma saison</h2></div>'+btn15('fermer','×','k15round','aria-label="Fermer la saison"')+'</div><nav class="k15nav" aria-label="Ma saison">'+[['saison','Missions'],['objets','Objets'],['rivalites','Rivalités']].map(([key,title])=>btn15(key,title,'','aria-pressed="'+(active===key)+'"')).join('')+'</nav></header>'+
 '<div class="k15body">'+(active==='saison'?details(s):active==='objets'?objects(s):rivals(s))+
 '<p class="k15note">'+(local?'Progression cosmétique sur ce navigateur.':'Stockage indisponible. Acquis temporaires sur cette page.')+'</p></div>';
 panel.scrollTop=reset?0:old;
 if(panel.open&&previousFocus){const actions=[...panel.querySelectorAll('[data-s15]')];const inverse=previousFocus.startsWith('equiper-')?'retirer-'+previousFocus.slice(8):previousFocus.startsWith('retirer-')?'equiper-'+previousFocus.slice(8):'';const focus=actions.find(x=>x.dataset.s15===previousFocus)||actions.find(x=>x.dataset.s15===inverse)||actions.find(x=>x.dataset.s15===active);focus?.focus({preventScroll:true})}
}
function open(tab='saison',id){
 const s=sync(true);if(!s)return false;
 active=['saison','objets','rivalites'].includes(tab)?tab:'saison';notice='';
 choice=find(id)?id:s.unlocked.find(x=>s.gear[find(x)?.kind]!==x)||'ecume';
 draw(s,true);
 if(!panel.open){lastFocus=doc.activeElement;panel.showModal()}
 panel.scrollTop=0;return true;
}
function close(){if(panel.open)panel.close()}
function wear(id,remove=false){
 const s=sync(true);if(!s||!s.unlocked.includes(id))return false;
 const next=equip(s.gear,id,s.unlocked,remove),raw=get(s.key+'tenue',{});
 if((s.maskedResults||!s.unlocked.includes(raw?.Titre))&&titles.some(x=>x.id===raw?.Titre)&&find(id)?.kind!=='Titre'&&!next.Titre)next.Titre=raw.Titre;
 set(s.key+'tenue',next);notice=remove?'Retiré':'Équipé';
 refresh();return true
}
panel.addEventListener('close',()=>{if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});else app15?.querySelector('.k15open')?.focus({preventScroll:true});lastFocus=null});
doc.addEventListener('click',e=>{
 const hit=e.target.closest?.('[data-s15]');if(!hit)return;
 const a=hit.dataset.s15;
 if(a==='ouvrir')return hit.dataset.k15new?open('objets',hit.dataset.k15new):open();
 if(!panel.contains(hit))return;
 if(a==='fermer')return close();
 if(a==='defi'){close();if(canChallenge())defis120.open('daily');return}
 if(a.startsWith('equiper-')||a.startsWith('retirer-')){wear(a.slice(8),a.startsWith('retirer-'));return}
 if(a.startsWith('voir-'))return open('objets',a.slice(5));
 if(['saison','objets','rivalites'].includes(a))open(a)
});
const safe=force=>{try{refresh(force)}catch(e){console.warn('Saison indisponible',e.message)}};
host.addEventListener('storage',e=>{const id=current()?.me?.id;if(id&&(e.key?.startsWith('saison15.v1.'+id+'.')||e.key?.startsWith('kq.v9.'+id+'.')))safe(true)});
doc.addEventListener('close',e=>{if(e.target?.id==='solo120')safe(true)},true);
if(app15)new MutationObserver(()=>safe(false)).observe(app15,{childList:true});
host.Saison15=Object.freeze({
 open,close,refresh:()=>safe(true),equip:id=>wear(id),remove:id=>wear(id,true),
 read(){const s=sync(true);if(!s)return null;const {events,key,mask,...safeState}=s;return JSON.parse(JSON.stringify(safeState))},
 versions:{format:1,source:'V14.1'}
});
safe(true);
})(typeof window==='undefined'?undefined:window);
