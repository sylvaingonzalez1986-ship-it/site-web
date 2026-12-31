/** Immutable, deterministic entry/suspense revision. Never edit a deployed cache asset. */
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const dir=resolve('public/kanab-quest/arene-v9'),base='championnat-270f6cd18fd8.js';
let code=readFileSync(resolve(dir,base),'utf8');
function replace(before,after){assert.equal(code.split(before).length,2,before);code=code.replace(before,()=>after);}
function block(start,end,after){const a=code.indexOf(start),b=code.indexOf(end,a+start.length);assert(a>=0&&b>a,start);replace(code.slice(a,b),after);}
replace("const pref=()=>suspenseChoice9??(v9Read('suspense',true)===true);", `const pref=()=>{
  if(suspenseChoice9!==undefined)return suspenseChoice9;
  try{const id=ligue?.me?.id;if(!id)return true;const raw=localStorage.getItem('kq.v9.'+id+'.suspense');return raw===null?false:JSON.parse(raw)!==false}catch{return true}
 };`);
block(" const ids=(day=ligue?.day)=>{", " const days=()=>", ` const ids=(day=ligue?.day)=>{
  if(day===ligue?.day){
   const entries=ligue.entries||[],found=entries.slice(1).map(e=>e.id);
   return (!entries.length||entries[0]?.id===ligue.me.id)&&found.every(id=>Number.isSafeInteger(id)&&id>0&&id!==ligue.me.id)&&new Set(found).size===found.length?found:null
  }
  const history=ligue?.history?.find(h=>h.day===day);
  if(!history||!Array.isArray(ligue.encounters))return null;
  const found=ligue.encounters.filter(e=>e.day===day).map(e=>e.id);
  if(!found.every(id=>Number.isSafeInteger(id)&&id>0&&id!==ligue.me.id)||new Set(found).size!==found.length)return null;
  if(history.total!==undefined&&(!Number.isSafeInteger(history.total)||history.total-1!==found.length))return null;
  if(history.pts===null&&history.rank===null&&!found.length)return [];
  if(!found.length||!Number.isFinite(history.pts)||history.pts<0||history.pts>100||!Number.isSafeInteger(history.rank)||history.rank<1||history.rank>found.length+1)return null;
  return found
 };
`);
replace(" const remaining=()=>count()-state.seenCount(ligue.day,ids());", " const remaining=()=>Math.max(0,count()-state.seenCount(ligue.day,ids()||[]));");
replace(" const weekly=()=>days().some(d=>d<ligue.liveDay&&protectedDay(d));", ` const weeklyDays=()=>protectedDays().filter(d=>d<ligue.liveDay).sort().reverse();
 const weekly=()=>weeklyDays().length>0;`);
block(" function veil(){", " function launch(match){", ` // Each blocked date has its own choices. Revealing one day never changes another.
 function veil(kind='day'){
  const dates=kind==='week'?weeklyDays():kind==='club'?[...new Set([...weeklyDays(),...(protectedNow()?[ligue.day]:[])])]:protectedNow()?[ligue.day]:[];
  return '<div class="waiting10 wait8"><b>Résultats masqués</b><p>Choisis comment découvrir '+(dates.length>1?'ces résultats.':'ce résultat.')+'</p>'+
   dates.map(d=>{
    const n=Number(d.replaceAll('-',''));
    return '<section class="v17suspenseDay" aria-label="Résultat protégé du '+date9(d)+'"><b>'+date9(d)+'</b><p>Surprise choisie · aucun score affiché.</p>'+
      btn('soirVoirJour121-'+n,'Revoir ce duel','wide')+btn('soirRevelerJour121-'+n,'Révéler ce résultat','mini green')+btn('soirGarderJour121-'+n,'Garder la surprise','mini paperbtn')+'</section>'
   }).join('')+'</div>'
 }
 function dateChoice(n){
  const s=String(n),d=s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8);
  return /^\\d{8}$/.test(s)&&days().includes(d)&&protectedDay(d)?d:null
 }
`);
replace("  if(!ids().includes(op))return false;", "  if(!ids()?.includes(op))return false;");
replace("  if(a==='soirRetour121'){const d=previous();if(d)load9(d,'duels')}", `  if(['soirVoirJour121','soirRevelerJour121','soirGarderJour121'].includes(a)){
   const d=dateChoice(i);if(!d)return true;
   if(a==='soirVoirJour121'){
    const next=ids(d)?.find(id=>!state.seen(d,id));
    const back=weekView||screen==='division';
    if(d===ligue.day&&next){const index=ligue.entries.findIndex(e=>e.id===next);if(index>0){returnWeekAfterReplay9=back;replayOf(index);return true}}
    returnWeekAfterReplay9=back&&Boolean(next);
    load9(d,next??'duels');
   }else if(a==='soirRevelerJour121'){
    state.hold(d,false);state.reveal(d);if(onBoard91())board8(false);
   }else{
    state.hold(d,true);if(onBoard91())board8(false);say('Surprise gardée pour le '+date9(d)+'.');
   }
  }else if(a==='soirRetour121'){const d=previous();if(d)load9(d,'duels')}`);
replace("  if(ligue&&e.key?.startsWith('kq.v9.'+ligue.me.id+'.')&&onBoard91()&&!modal.open&&!busy9)board8(false);", `  if(ligue&&e.key?.startsWith('kq.v9.'+ligue.me.id+'.')){
   if(e.key==='kq.v9.'+ligue.me.id+'.suspense')suspenseChoice9=undefined;
   if(onBoard91()&&!modal.open&&!busy9)board8(false);
  }`);
replace("  return v===null?(get('soiree121',[])||[]).includes(day):v===true", "  const old=get('soiree121',[]);return v===null?Array.isArray(old)&&old.includes(day):v===true");
replace("  locked:(day,preference,ids)=>!flag(day,'all')&&(reserved(day)||flag(day,'prepared')||preference)&&", "  locked:(day,preference,ids)=>flag(day,'all')!==true&&(reserved(day)||preference)&&");
replace("const practiceViews91=['entrainement','duel-local'];", "const practiceViews91=['entrainement','duel-local'];\nconst entryViews91=['preparation','reprise','cartes','loic','defi',...boardViews91,...practiceViews91];\nlet returnWeekAfterReplay9=false;\nlet cardsOnly91=false;");
replace("  if(ligue?.me?.id!==d.me?.id){clearB10();suspenseChoice9=undefined;divisionFilter9=0}", "  if(ligue?.me?.id!==d.me?.id){clearB10();suspenseChoice9=undefined;divisionFilter9=0;returnWeekAfterReplay9=false}");
replace("  if(boardViews91.includes(target))return switch91(target);", `  cardsOnly91=target==='cartes';
  if(boardViews91.includes(target))return switch91(target);
  if(cardsOnly91)return setup();
  if(target==='preparation'||target==='reprise'){
   if(d.entries.length)return hub();
   if(d.game)return resume9();
   return openPrep9('ranked')
  }
  if(target==='entrainement')return openPrep9('solo');
  if(target==='duel-local')return chooseSide();`);
replace("   if(d.game&&target==='auto'&&soiree121.previous())return switch91('duels');\n", "");
replace("  setup();\n  if(target==='entrainement')leagueAction('free');\n  else if(target==='duel-local')chooseSide()", "  setup()");
replace(" return load9(view==='duels'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(day)?day:'',boardViews91.includes(view)||practiceViews91.includes(view)?view:'auto')", " return load9(view==='duels'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(day)?day:'',entryViews91.includes(view)?view:'auto')");
replace("sheet('Mon club · résultats masqués',soiree121.veil());", "sheet('Mon club · résultats masqués',soiree121.veil('club'));");
replace("sheet('Ma division',(soiree121.weekly()?soiree121.veil():divisionPanel91())", "sheet('Ma division',(soiree121.weekly()?soiree121.veil('week'):divisionPanel91())");
replace("if(weekView?soiree121.weekly():v9Suspense()&&ligue.entries.length>1)return soiree121.veil();", "if(weekView?soiree121.weekly():v9Suspense()&&ligue.entries.length>1)return soiree121.veil(weekView?'week':'day');");
replace("screen==='division'?(soiree121.weekly()?soiree121.veil():divisionPanel91())", "screen==='division'?(soiree121.weekly()?soiree121.veil('week'):divisionPanel91())");
replace(" const heading=screen==='division'?'Ma division':screen==='hub'?'Mes duels':weekView?'Classement de la semaine':'Classement du jour';", " const heading=screen==='division'?'Ma division':screen==='hub'?'Mes duels':weekView?'Classement · Sur 7 jours':'Classement · Aujourd’hui';");
replace("const items=[['duels','hub','Duels'+(count?' · '+count:''),'Mes duels'+(count?' · '+count:'')],['classement','day8',archived9()?date9(ligue.day):'Jour','Classement du jour'],['semaine','week8','Semaine','Classement de la semaine'],['division','divisionInfo','Division','Ma division']];", "const items=[['semaine','week8','Sur 7 jours','Classement de la semaine'],['classement','day8',archived9()?date9(ligue.day):'Aujourd’hui','Classement du jour'],['duels','hub','Duels'+(count?' · '+count:''),'Mes duels'+(count?' · '+count:'')],['division','divisionInfo','Division','Ma division']];");
replace(" stopReplay();screen=watchFrom9?'ranks':'hub';board8();if(!archived9())poll9()", " stopReplay();if(returnWeekAfterReplay9){returnWeekAfterReplay9=false;return load9('','semaine')}screen=watchFrom9?'ranks':'hub';board8();if(!archived9())poll9()");
replace("  case 'scores91':load9('','classement');break;", "  case 'scores91':load9('','semaine');break;");
replace("boardViews91.includes(opening91())||practiceViews91.includes(opening91())||opening91()==='defi'?'?'+new URLSearchParams(location.search).toString():''", "entryViews91.includes(opening91())?'?'+new URLSearchParams(location.search).toString():''");
replace("  case 'return8':load9();break;", "  case 'return8':load9('',onBoard91()?view91():'duels');break;");
replace("  case 'refresh9':if(screen==='connection')openEntry91();else load9('',onBoard91()?view91():opening91()||'auto');break;", "  case 'refresh9':if(screen==='connection')openEntry91();else load9(onBoard91()&&archived9()?ligue.day:'',onBoard91()?view91():opening91()||'auto');break;");
replace("  case 'packs10':location.assign('/kanab-quest/bottes-v10/index.html');break;", "  case 'packs10':location.assign('/kanab-quest/bottes-v10/index.html');break;\n  case 'album10':location.assign('/kanab-quest/bottes-v10/index.html?vue=album');break;");
// Card editor retains the existing deck interactions and collection indicators.
replace(" screen='setup';\n const list=current(),marks=priorities9(list,edit),name=", " screen='setup';\n if(cardsOnly91)return renderCards91(reset);\n const list=current(),marks=priorities9(list,edit),name=");
// The album is not a stock ledger. Keep an unknown album unlabelled.
replace("data.album.has(n)?'Obtenue':'Prêtée'", "data.album.has(n)?'En album':'Hors album'");
replace("state==='Obtenue'?'✓'", "state==='En album'?'✓'");
replace("✓ Obtenue · ○ Prêtée · ✦ Dorée", "✓ En album · ○ Hors album · ✦ Dorée");
replace("Toutes les Bottes sont jouables, même celles qui te sont prêtées.", "Les 24 Bottes sont jouables, même hors album. Le stock du Quartier est séparé.");
// Keep the art archive, without displaying the illustrators’ production notes.
block(",REVIEW={",",OLDART=","");
replace('<div class="eyebrow">KANAB QUEST · ALBUM</div><h1 tabindex="-1">Les 42 Bottes</h1>', '<h1 tabindex="-1">Les 42 Bottes</h1>');
replace("Les 42 Bottes</h1></div>${btn('toDeck','Mon deck','mini')}", "Les 42 Bottes</h1></div>${btn('toDeck','Mon jeu de duel','mini')}");
block(" const prior=OLDART[n], a=REVIEW[n]", "const signs6=", ` const prior=OLDART[n],fixed=cardsOnly91&&KQ.deckOK(recordedDeck91());
 const action=i<0?'':fixed?'<p class="small">Les six Bottes de ta partie du jour sont fixes.</p>':
  current()[i]===n?btn('toDeck','Déjà équipée · Voir mon jeu','wide'):
  btn('equip-'+i+'-'+n,'Remplacer '+escape9(C[current()[i]][0]),'wide');
 sheet('Botte nº '+strid(n),\`<h3>\${CATALOG[n][0]}</h3>\${markB10(n,true)}
 <div class="beforeAfter"><div>\${img(n)}</div></div>
 <div class="ruleB">\${i<0?'Cette Botte ne se joue pas en duel.':'<b>'+title(i)+' · 1 jeton</b> · '+explanation(n)}</div>
 \${i<0?'<details><summary>Ancien effet</summary><p>'+CATALOG[n][1]+'</p></details>':'<p class="small">Jouable même hors album. Le stock du Quartier est séparé.</p>'}
 \${action}
 \${prior?'<details><summary>Ancienne illustration</summary><div class="beforeAfter"><div><img src="'+prior+'" alt=""></div></div></details>':''}
 \${btn('close','Retour aux cartes','wide paperbtn')}\`)
}

`);
// Insert an explicit separate collection view, not another championship home.
replace("function nextCard9(i,t){", `const recordedDeck91=()=>ligue.game?.decks?.[0]??ligue.entries?.[0]?.deck;
function renderCards91(reset=true){
 const recorded=recordedDeck91(),fixed=KQ.deckOK(recorded),list=fixed?recorded:current();
 const cards=list.map((id,i)=>btn((fixed?'zoom-'+id:'pick-'+i),'<div class="ribbon">'+escape9(title(i))+'</div><div class="face">'+img(id)+markB10(id)+'</div><strong>'+escape9(C[id][0])+'</strong>','tile')).join('');
 paint(\`<section class="home v16-setup duelDeck91"><header class="row"><h1 tabindex="-1">Mon jeu de duel</h1>\${btn('exit9','Retour à l’Arène','mini paperbtn')}</header>
 <p>\${fixed?'Tes 6 Bottes sont fixées pour cette partie. Touche une carte pour voir son effet.':'Une Botte par étape. Touche une carte pour la remplacer.'}</p>
 <div class="deckhalf"><div class="rack">\${cards}</div><div class="b10Legend" data-legend10 \${inventoryB10()?'':'hidden'}>✓ En album · ○ Hors album · ✦ Dorée</div></div>
 <div class="actions kq15start">\${packBtn10('wide')}\${btn('album10','Mon album','paperbtn')}</div>
 <details class="v16-setup-tools"><summary>\${fixed?'Catalogue des Bottes':'Catalogue et outils'}</summary>
 <div class="base b10Base">\${btn('book','Les 42 Bottes','mini green')}\${fixed?'':btn('models','Modèles de jeu','mini green')+btn('dkPriorities','Priorités','mini')}</div></details></section>\`,reset);
 readB10()
}
function nextCard9(i,t){`);
replace("btn('close','Retour au duel','wide green')", "btn('close',cardsOnly91?'Retour à mon jeu':'Retour au duel','wide green')");
// Back from an explicit entry goes to the unique registered home, not setup.
replace(" const solo=prep9.mode==='solo';prep9=null;\n setup();", " const solo=prep9.mode==='solo';prep9=null;\n if(['preparation','reprise','entrainement','duel-local'].includes(opening91()))return location.assign(home9);\n setup();");
// Keep the full set of advanced controls; do not repeat the fixed power on each tile.
replace("const advantage=fixed?'<small>'+escape9(pow(k))+'</small><span class=\"prep16-buddy-effect\">'+escape9(desc(k))+'</span>':'<small>Pouvoir au choix · '+KQ.pool(id).length+'</small>';", "const advantage=fixed?'<small>'+escape9(pow(k))+'</small>':'<small>Pouvoir au choix · '+KQ.pool(id).length+'</small>';");
// The owned row is shown on the first page even when it is below page one.
replace(" const list=active&&divisionFilter9?list0.filter(r=>divisionOf9(r)===divisionFilter9):list0;", " const list=active&&divisionFilter9?list0.filter(r=>divisionOf9(r)===divisionFilter9):list0;\n const own=list.find(my9),page=list.slice(tablePage9*8,tablePage9*8+8),visibleRows=own&&!page.includes(own)?[...page,own]:page;");
replace("${list.slice(tablePage9*8,tablePage9*8+8).map(r=>", "${visibleRows.map(r=>");
replace("<b>${rang(row)} / ${ligue.weekly.length}</b>", "<b>${rang(row)} / ${ligue.weekly.filter(r=>Number.isSafeInteger(r.rank)&&Number.isFinite(r.pts)).length}</b>");
// A user not yet ranked must not be presented as a numeric ranking.
replace("  return row?`<div class=\"myWeek91\">", "  return row&&Number.isSafeInteger(row.rank)&&Number.isFinite(row.pts)?`<div class=\"myWeek91\">");
// Read local preferences only in their owner scope; preserve the legacy deck on first load.
replace("  const resumeAfterLost=ligue?.me?.id===d.me?.id", "  const priorOwner=ligue?.me?.id;\n  const resumeAfterLost=priorOwner===d.me?.id");
replace("  ligue=d;suiviRang116.note(d);", `  ligue=d;
  if(priorOwner!==d.me?.id){
   if(priorOwner){deck=models[0][1].slice();buddies[0]=3;skills[0]=KQ.signature(3)}
   const equipped=v9Read('equippedDeck',null),buddy=v9Read('equippedBuddy',null);
   if(KQ.deckOK(equipped))deck=equipped.slice();
   if(Number.isSafeInteger(buddy)&&buddy>0&&buddy<=52){buddies[0]=buddy;skills[0]=KQ.signature(buddy)}
  }
  suiviRang116.note(d);`);
replace("else {deck=d.slice();try{localStorage.setItem(storage,JSON.stringify(deck))}catch{}}", "else {deck=d.slice();v9Write('equippedDeck',deck);try{localStorage.setItem(storage,JSON.stringify(deck))}catch{}}");
replace("   practiceSeen13();\n   prep9=null;ligue.game=d.game;", "   practiceSeen13();\n   // Only a confirmed start equips the draft for later visits. The actual saved game is authoritative.\n   deck=p.cards.slice();buddies[0]=p.id;skills[0]=p.skill;v9Write('equippedDeck',deck);v9Write('equippedBuddy',p.id);\n   prep9=null;ligue.game=d.game;");
replace("${btn(ligue.game?'resume91':'home',ligue.game?'Reprendre ma partie':'Préparer ma partie','wide')}", "${btn(ligue.game?'resume91':'prepDay91',ligue.game?'Reprendre ma partie':'Préparer ma partie','wide')}");
replace("  case 'resume91':load9('','resume');break;", "  case 'resume91':load9('','reprise');break;\n  case 'prepDay91':load9('','preparation');break;");
replace("  case 'week8':case 'day8':switch91(a==='week8'?'semaine':'classement',false);break;", "  case 'week8':case 'day8':if(a==='day8'&&weekView&&archived9())load9('','classement');else switch91(a==='week8'?'semaine':'classement',false);break;");
replace("btn('fresh','Rejouer')+btn('home','Mon deck','paperbtn')", "btn('fresh','Rejouer')+btn('exit9','Retour à l’Arène','paperbtn')");
replace("btn('home','Quitter le duel','wide orange')", "btn('exit9','Quitter le duel · Retour à l’Arène','wide orange')");
// Refresh the actual owner when returning to a live board, not only its entry count.
replace("async function poll9(){", "async function poll9(force=false){");
replace("  if((fresh.total??0)!==ligue.entries.length||fresh.day!==day){", "  if(force||(fresh.total??0)!==ligue.entries.length||fresh.day!==day){");
replace("   if(!okay())return;\n   const delta=data.entries.length-ligue.entries.length;", "   if(!okay())return;\n   if(data.me?.id!==ligue.me?.id){const target=view91();screen='connection';paint('<section class=\"pass\"><h1 tabindex=\"-1\">Connexion au jeu</h1><p>Actualisation du compte…</p></section>');return load9('',target)}\n   const delta=data.entries.length-ligue.entries.length;");
replace("document.addEventListener('visibilitychange',()=>{\n if(!document.hidden&&onBoard91()){clearTimeout(next9);poll9()}\n});", `// Results and preparation are owner-scoped even while an archived board does not poll.
let ownerCheck91=null;
function maskOwner91(){
 if(!Number.isSafeInteger(ligue?.me?.id)||ligue.me.id<=0)return false;
 let cover=document.getElementById('kqOwnerCheck91');
 if(!cover){cover=document.createElement('div');cover.id='kqOwnerCheck91';cover.setAttribute('role','status');cover.textContent='Vérification du compte…';document.body.append(cover)}
 document.documentElement.dataset.kqOwnerCheck='true';
 clearTimeout(next9);
 return true
}
function unmaskOwner91(){
 delete document.documentElement.dataset.kqOwnerCheck;
 document.getElementById('kqOwnerCheck91')?.remove()
}
async function checkOwner91(){
 if(document.hidden||ownerCheck91||!maskOwner91())return;
 const owner=ligue.me.id;
 ownerCheck91=(async()=>{
  try{
   const fresh=await api9({action:'board'});
   if(fresh.me?.id!==owner||ligue?.me?.id!==owner){
    clearTimeout(next9);pending9++;stopReplay();ligue=null;prep9=null;g=null;clearB10();suspenseChoice9=undefined;
    location.replace(home9);return
   }
   if(document.hidden)return;
   unmaskOwner91();
   if(onBoard91()&&!archived9()&&!busy9&&!modal.open&&!defis120.active())void poll9(true);
  }catch{
   // An unverifiable account must not show the previous owner's screen.
   const cover=document.getElementById('kqOwnerCheck91');
   if(cover){cover.textContent='Compte non vérifié. Réessaie ou retourne à l’Arène.';
    const retry=document.createElement('button');retry.type='button';retry.textContent='Réessayer';retry.addEventListener('click',()=>{cover.textContent='Vérification du compte…';void checkOwner91()});cover.append(retry);
    const back=document.createElement('button');back.type='button';back.textContent='Retour à l’Arène';back.addEventListener('click',()=>location.replace(home9));cover.append(back);
    // Keep an open replay/modal masked. A top-layer modal would prevent use of the retry controls.
    if(modal.open)modal.close();
   }
  }finally{ownerCheck91=null}
 })()
}
window.addEventListener('blur',maskOwner91);
window.addEventListener('focus',checkOwner91);
window.addEventListener('pageshow',checkOwner91);
document.addEventListener('visibilitychange',()=>{if(document.hidden)maskOwner91();else checkOwner91()});`);
// Ranking puts the two primary periods first. History, division, games and rules remain available on demand.
replace("return `<nav class=\"tabs8 nav91\" aria-label=\"Navigation du championnat\">${items.map(", "return `<nav class=\"tabs8 nav91\" data-primary-ranking aria-label=\"Navigation du championnat\">${items.slice(0,2).map(");
replace("<h1 tabindex=\"-1\">${heading}</h1></div>${btn('leagueMenu','Menu','mini paperbtn')}</header>", "<h1 tabindex=\"-1\">${heading}</h1></div>${hasDuelResult91()?btn('quarter91','Retour au Quartier','mini paperbtn'):btn('exit9','Retour à l’Arène','mini paperbtn')}</header>");
replace("${soiree121.archive()}${content}</div>", "${screen==='hub'?soiree121.archive():''}${content}</div>");
replace("<summary>Autres options</summary><div class=\"v16moreActions\">${club115.button()}", "<summary>Autres options</summary><div class=\"v16moreActions\">${btn('hub','Mes duels','mini green')}${btn('divisionInfo','Ma division','mini paperbtn')}${btn('leagueMenu','Menu de l’Arène','mini green')}${club115.button()}");
// Only a confirmed deposit on the duel board changes the main return route.
replace("function board8(reset=true){", "const hasDuelResult91=()=>screen==='hub'&&ligue.entries.length>0&&ligue.entries[0].id===ligue.me.id;\nfunction board8(reset=true){");
replace("  case 'exit9':location.assign(home9);break;", "  case 'quarter91':if(hasDuelResult91())location.assign('/arene/placard?view=hub');break;\n  case 'exit9':location.assign(home9);break;");
replace("Retour à l’arène','mini paperbtn'", "Retour à l’Arène','mini paperbtn'");
replace("Vos parties sont enregistrées séparément. Nul besoin de jouer à la même heure.", "Chacun joue à son rythme.");
// Accessible groups, explicit dates, no invented result styling. Keep central materials.
code+='\n;{const s=document.createElement("style");s.id="kq-v17-entry";s.textContent='+JSON.stringify(`
 html[data-kq-owner-check] body>:not(#kqOwnerCheck91),html[data-kq-owner-check] body>:not(#kqOwnerCheck91) *{visibility:hidden!important;pointer-events:none!important}
 html[data-kq-owner-check] dialog::backdrop{background:transparent!important}
 #kqOwnerCheck91{position:fixed;inset:0;z-index:2147483647;background:#15372e;color:#fff4d5;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:24px;gap:12px}
 #kqOwnerCheck91 button{min-height:44px;min-width:44px}
 .prep9.v16-prep .prep9-bottes .prep9-rail .prep9-choice{grid-template-columns:clamp(80px,25vw,100px) minmax(0,1fr)}
 .v16league .nav91[data-primary-ranking]{grid-template-columns:repeat(2,minmax(0,1fr))}
 .home.duelDeck91>.v16-setup-tools>summary{color:#fff5da;gap:.45rem}
 .home.duelDeck91>.v16-setup-tools>summary:before{content:'+'}
 .home.duelDeck91>.v16-setup-tools[open]>summary:before{content:'−'}
 .duelDeck91 h1{text-wrap:balance}
 .duelDeck91 header>button,.v16leagueHead>button:is([data-act="exit9"],[data-act="quarter91"]){max-width:45%;white-space:normal;line-height:1.15;min-height:44px}
 .v17suspenseDay{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;padding:12px 0;border-top:1px solid #acd9bb56}
 .v17suspenseDay>:is(b,p),.v17suspenseDay>button:first-of-type{grid-column:1/-1}
 .v17suspenseDay button{margin:0;min-width:44px;min-height:44px;white-space:normal;line-height:1.18;overflow-wrap:anywhere;width:100%}
 @media(max-width:350px){.v17suspenseDay{grid-template-columns:1fr}}
` )+';document.head.append(s)}\n';
// The suspense ledger must distinguish an absent key from a corrupt one. An unreadable
// reservation is not consent to reveal. Other localStorage consumers keep their old semantics.
replace(" const state=makeLedger(v9Read,v9Write,()=>ligue?.me?.id);", ` const invalid=Object.freeze({invalid:true});
 const readLedger=(key,fallback)=>{
  const id=ligue?.me?.id;if(!id)return invalid;
  try{const raw=localStorage.getItem('kq.v9.'+id+'.'+key);return raw===null?fallback:JSON.parse(raw)}catch{return invalid}
 };
 const state=makeLedger(readLedger,v9Write,()=>ligue?.me?.id);`);
replace(" const v=get(dayKey(day,'hold'),null);\n  const old=get('soiree121',[]);return v===null?Array.isArray(old)&&old.includes(day):v===true", ` const v=get(dayKey(day,'hold'),null);
  if(v===true||v===false)return v;
  if(v!==null&&v!==undefined)return true;
  const old=get('soiree121',[]);
  if(!Array.isArray(old)||!old.every(d=>typeof d==='string'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(d)))return true;
  return old.includes(day)`);
replace(" const key=state.dayKey(day,'affiche'),pinned=state.get(key,null);", " const key=state.dayKey(day,'affiche'),savedPin=state.get(key,null),pinned=Number.isSafeInteger(savedPin)&&savedPin>0?savedPin:null;");
replace("function showMe(){\n const a=", "function showMe(){\n if(v9Suspense())return sheet('Résultats masqués',soiree121.veil('day'));\n const a=");
replace("  back.addEventListener('click',()=>panel?.close());", "  back.addEventListener('click',()=>{if(opening91()==='defi')location.assign(home9);else panel?.close()});");
// Guard writes against an authentication switch between the last board read and confirmation.
// This header is advisory on old servers and validated strictly by the current route.
replace("  const read=command.action==='board'||command.action==='pulse';\n  const suffix=", "  const read=command.action==='board'||command.action==='pulse';\n  const owner=ligue?.me?.id;\n  if(!read&&(!Number.isSafeInteger(owner)||owner<=0))throw Object.assign(new Error('Actualise le compte avant de confirmer.'),{status:409});\n  const suffix=");
replace("headers:{'Content-Type':'application/json'},body:JSON.stringify(command)", "headers:{'Content-Type':'application/json','X-Kq-Arena-Player':String(owner)},body:JSON.stringify(command)");
code=code.replace(/[ \t]+$/gm,'');
const name='championnat-'+createHash('sha256').update(code).digest('hex').slice(0,12)+'.js',file=resolve(dir,name);
if(existsSync(file))assert.equal(readFileSync(file,'utf8'),code);else writeFileSync(file,code,{flag:'wx'});
const index=resolve(dir,'index.html'),original=readFileSync(index,'utf8');assert.equal(original.match(/\.\/championnat-[0-9a-f]{12}\.js/g)?.length,1);writeFileSync(index,original.replace(/\.\/championnat-[0-9a-f]{12}\.js/,'./'+name));console.log(name);
