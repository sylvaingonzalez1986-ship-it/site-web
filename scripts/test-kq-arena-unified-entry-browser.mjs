// Real static entry/real competition service, entirely fictitious accounts and in-memory saves.
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs/promises';
const {chromium,webkit,devices}=await import(process.env.ARENA_PLAYWRIGHT||'playwright');
import {run} from '../src/lib/kq-v8/service.mjs';
import K from '../src/lib/kq-v8/moteur.mjs';
const root=path.resolve('public'),entry='/kanab-quest/arene-v9/index.html';
const live='2026-12-27',past=['2026-12-25','2026-12-26'],date=day=>Date.parse(day+'T14:00:00Z');
let now=date(live);const players=new Map(['me','rival','new','resume','alone','done','resume2'].map((owner,i)=>[owner,{owner,id:100+i,name:'Fictif '+owner,owned:[1]}]));
const states=new Map(),posts=[],rejected=[];
const db={async seed(){return 70437},async get(o,d){return structuredClone(states.get(o+d)??null)},async recent(){return []},async entries(d){return [...states.values()].filter(x=>x.day===d&&x.entry).map(x=>x.entry)},async count(d){return (await this.entries(d)).length},async save(owner,d,expected,state,entry){const old=states.get(owner+d);if((old?.revision??null)!==expected||old?.entry)return false;states.set(owner+d,structuredClone({owner,day:d,revision:expected===null?0:expected+1,state,entry}));return true}};
async function finish(tag,day,steps=6){
 const player=players.get(tag);let r=await run(db,player,{action:'start',day,deck:K.models[0][1].slice(),buddie:1,skill:K.signature(1)},date(day));
 for(let t=0;t<steps;t++)r=await run(db,player,{action:'step',day,revision:r.revision,dice:K.lays(r.game.rolls[t])[0],id:0,boost:-1,...(t===2?{aim:0}:{})},date(day));
 return r
}
for(const day of past)for(const tag of ['me','rival'])await finish(tag,day);
await finish('resume',live,3);
await finish('resume2',live,3);
await finish('alone',live); // Other live deposits are added after the solo state test.
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.webp':'image/webp','.png':'image/png','.css':'text/css','.woff2':'font/woff2'};
const send=(res,status,x)=>res.writeHead(status,{'content-type':'application/json'}).end(JSON.stringify(x));
const server=http.createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://127.0.0.1'),player=players.get(req.headers['x-fixture-arena']);
  if(u.pathname==='/api/arena/placard/bottes-v10'){
   assert.equal(req.method,'GET');
   return send(res,player?200:401,{album:[3,18],foil:[],available:2});
  }
  if(u.pathname==='/api/arena/placard/competition-v8'){
   if(!player)return send(res,401,{error:'Connecte-toi.'});
   let cmd={action:u.searchParams.get('action')||'board',...(u.searchParams.get('day')?{day:u.searchParams.get('day')}:{})};
   if(req.method==='POST'){let s='';for await(const chunk of req)s+=chunk;cmd=JSON.parse(s);if(req.headers['x-kq-arena-player']!==String(player.id)){rejected.push({owner:player.owner,expected:String(player.id),header:req.headers['x-kq-arena-player'],action:cmd.action});return send(res,409,{error:'Ton compte a changé. Actualise avant de confirmer.'})}posts.push({owner:player.owner,...cmd})}
   return send(res,200,await run(db,player,cmd,now));
  }
  if(u.pathname==='/arene/placard')return res.writeHead(200,{'content-type':'text/html'}).end('<h1>Accueil fictif de l’Arène</h1>');
  const filename=path.join(root,decodeURIComponent(u.pathname));assert(filename.startsWith(root+path.sep));
  const body=await fs.readFile(filename);return res.writeHead(200,{'content-type':mime[path.extname(filename)]||'application/octet-stream'}).end(body)
 }catch(e){if(!res.headersSent)send(res,e.status||404,{error:e.message})}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const engine=process.env.ARENA_ENGINE||'chromium',browser=await (engine==='webkit'?webkit:chromium).launch(process.env.ARENA_CHROME?{executablePath:process.env.ARENA_CHROME,args:['--no-sandbox']}:{});
const sel=a=>'[data-act="'+a+'"]',key=(day,flag)=>'kq.v9.100.soir122.'+day+'.'+flag;
async function boot(view,tag='me',w=390,h=844,storage={}){
 const mobile=w<1000;const ctx=await browser.newContext({...mobile&&devices['iPhone 13'],viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile,locale:'fr-FR',extraHTTPHeaders:{'X-Fixture-Arena':tag},reducedMotion:'reduce'});
 await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await ctx.addInitScript(values=>{if(window.top!==window||sessionStorage.getItem('unified-fixture'))return;for(const [k,v] of Object.entries(values))localStorage.setItem(k,JSON.stringify(v));sessionStorage.setItem('unified-fixture','1')},storage);
 const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(String(e)));
 await p.goto(origin+entry+'?vue='+view);return {p,ctx,errors}
}
const text=(x,t)=>x.p.getByText(t,{exact:false}).first().waitFor({state:'visible'});
const checkRank=(x,want)=>x.p.locator('.r8.own8').waitFor({state:want?'visible':'detached'});
const close=async x=>{assert.deepEqual(x.errors,[]);await x.ctx.close()};
const screenshot=async (x,name)=>{if(process.env.ARENA_OUT){await fs.mkdir(process.env.ARENA_OUT,{recursive:true});await x.p.screenshot({path:path.join(process.env.ARENA_OUT,name+'.png')})}};
try{
 // A legacy prepared marker is not a request for suspense, including after reload.
 const x=await boot('semaine','me',390,844,{'kq.v9.100.suspense':false,[key(past[1],'prepared')]:true});
 await checkRank(x,true);assert.equal(await x.p.locator('.v17suspenseDay').count(),0);await x.p.reload();await checkRank(x,true);await close(x);
 const absent=await boot('semaine');await checkRank(absent,true);await close(absent);
 for(const invalid of [{[key(past[1],'hold')]:'invalid'}, {'kq.v9.100.soiree121':['not-a-day']}, {'kq.v9.100.soiree121':5}, {'kq.v9.100.suspense':null}]){
  const corrupt=await boot('semaine','me',390,844,{'kq.v9.100.suspense':false,...invalid});await text(corrupt,'Résultats masqués');await checkRank(corrupt,false);await close(corrupt)
 }
 const corrupt=await boot('semaine','me',390,844,{'kq.v9.100.suspense':false});await checkRank(corrupt,true);
 await corrupt.p.evaluate(k=>localStorage.setItem(k,'{bad json'),key(past[1],'hold'));await corrupt.p.reload();await text(corrupt,'Résultats masqués');await checkRank(corrupt,false);await close(corrupt);
 // Explicit reserves survive a disabled future preference, with choices scoped to exact dates.
 for(const [w,h] of [[320,640],[390,844],[844,390],[1440,900]]){
  const y=await boot('semaine','me',w,h,{'kq.v9.100.suspense':false,[key(past[0],'hold')]:true,[key(past[1],'hold')]:true});
  await text(y,'Résultats masqués');await checkRank(y,false);assert.equal(await y.p.locator('.myWeek91').count(),0);
  assert.equal(await y.p.locator('.v17suspenseDay').count(),2);
  assert.match(await y.p.locator('.v17suspenseDay').first().innerText(),/26\/12/);
  assert.equal(await y.p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),true);
  await screenshot(y,'suspense-'+w+'x'+h);
  await y.p.locator(sel('soirGarderJour121-20261226')).click();await text(y,'Résultats masqués');
  await y.p.locator(sel('soirRevelerJour121-20261226')).click();await checkRank(y,false);
  assert.equal(await y.p.locator('.v17suspenseDay').count(),1);assert.match(await y.p.locator('.v17suspenseDay').innerText(),/25\/12/);
  assert.equal(await y.p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key(past[1],'all')),true);
  assert.equal(await y.p.evaluate(k=>localStorage.getItem(k),key(past[0],'all')),null);
  await y.p.reload();await text(y,'Résultats masqués');assert.equal(await y.p.locator('.v17suspenseDay').count(),1);
  await y.p.locator(sel('soirRevelerJour121-20261225')).click();await checkRank(y,true);await screenshot(y,'classement-'+w+'x'+h);await close(y)
 }
 // The exact protected duel can be requested directly without reading today's preparation.
 const z=await boot('semaine','me',390,844,{'kq.v9.100.suspense':true});await text(z,'Résultats masqués');
 const requests=[];z.p.on('request',req=>requests.push(req.url()));await z.p.locator(sel('soirVoirJour121-20261226')).click();
 await z.p.waitForFunction(()=>ligue.day==='2026-12-26');assert(requests.some(url=>url.includes('day=2026-12-26')));assert.equal(await z.p.locator('.prep9').count(),0);
 const verdict=z.p.locator('[data-v11=verdict]');await verdict.waitFor({state:'visible'});await verdict.click();
 await z.p.waitForFunction(k=>localStorage.getItem(k)==='true',key(past[1],'seen.101'));
 assert.equal(await z.p.evaluate(k=>localStorage.getItem(k),key(past[0],'seen.101')),null);
 await z.p.locator('[data-v11=close]').click();await text(z,'Résultats masqués');assert.equal(await z.p.locator('.v17suspenseDay').count(),1);assert.match(await z.p.locator('.v17suspenseDay').innerText(),/25\/12/);await close(z);
 // Direct modes don't start a game, don't show the second championship home, and recover the stored turn.
 const prep=await boot('preparation','new');await prep.p.locator('.prep9').waitFor();await text(prep,'Préparer la partie du jour');await text(prep,'Confirmer et jouer');assert.equal(await prep.p.locator('.v16-setup').count(),0);await close(prep);
 const r=await boot('reprise','resume');await r.p.locator('.table.play7').waitFor();assert.equal(await r.p.evaluate(()=>g.at),3);await r.p.reload();await r.p.locator('.table.play7').waitFor();assert.equal(await r.p.evaluate(()=>g.at),3);await close(r);
 const alone=await boot('duels','alone');await text(alone,'En attente du premier adversaire');await close(alone);
 await finish('done',live);
 for(const [w,h] of [[320,640],[390,844],[844,390],[1440,900]]){
  const done=await boot('duels','done',w,h);await text(done,'Rang provisoire');
  const back=done.p.getByRole('button',{name:'Retour au Quartier',exact:true});
  assert.equal(await done.p.locator('.v16leagueHead button').count(),1);
  assert.equal(await done.p.locator('.v16moreActions '+sel('exit9')).count(),1);
  assert.equal(await done.p.locator('[data-act^="watch-"]').count(),1);
  // The initial board refresh can replace the header while assets load.
  await done.p.waitForFunction(selector=>{
   const b=document.querySelector(selector);if(!b)return false;
   const r=b.getBoundingClientRect();
   return r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
  },sel('quarter91'));
  if(w<1000)await back.tap();else await back.press('Enter');
  await done.p.waitForURL('**/arene/placard?view=hub');await close(done);
 }
 const pending=await boot('duels','resume');await pending.p.locator('.v16leagueHead '+sel('exit9')).waitFor();
 assert.equal(await pending.p.locator(sel('quarter91')).count(),0);await close(pending);
 for(const [route,t] of [['entrainement','Préparer l’entraînement'],['duel-local','Préparer le joueur 1']]){
  const mode=await boot(route,'new');await mode.p.locator('.prep9').waitFor();await text(mode,t);
  if(route==='entrainement'){
   await mode.p.locator(sel('prepConfirm9')).click();await mode.p.locator('.table.play7').waitFor();
   for(let at=0;at<6;at++){
    await mode.p.waitForTimeout(330);await mode.p.locator(sel('lock')).click();await mode.p.locator('.table.revealed').waitFor();
    if(at<5){await mode.p.waitForTimeout(330);await mode.p.locator(sel('next')).click();await mode.p.locator('.table.play7').waitFor()}
   }
   assert.equal(await mode.p.evaluate(()=>g.over),true);await mode.p.locator(sel('exit9')).click();await mode.p.waitForURL('**/arene/placard?view=competition');
  }
  await close(mode)
 }
 const account=await boot('semaine','me',390,844,{'kq.v9.100.suspense':true});await text(account,'Résultats masqués');
 await account.ctx.setExtraHTTPHeaders({'x-fixture-arena':'new'});await account.p.evaluate(()=>poll9(true));await account.p.waitForFunction(()=>ligue?.me?.id===102);await checkRank(account,false);
 assert.equal(await account.p.locator('.v17suspenseDay').count(),0);await close(account);
 // Return from an archived tab: mask immediately, verify ownership without mutating a save,
 // and retain the same archived page when it is still the same account.
 const archive=await boot('duels&jour=2026-12-26','me');
 await archive.p.waitForFunction(()=>ligue?.me?.id===100&&ligue.day==='2026-12-26'&&screen==='hub');
 const archiveDay=await archive.p.evaluate(()=>({day:ligue.day,screen,rows:ligue.rows}));
 await archive.p.evaluate(()=>window.dispatchEvent(new Event('blur')));
 assert.equal(await archive.p.locator('#app').evaluate(el=>getComputedStyle(el).visibility),'hidden');
 await archive.p.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await archive.p.locator('#kqOwnerCheck91').waitFor({state:'detached'});
 assert.deepEqual(await archive.p.evaluate(()=>({day:ligue.day,screen,rows:ligue.rows})),archiveDay);
 await archive.p.evaluate(()=>window.dispatchEvent(new Event('blur')));
 await archive.ctx.setExtraHTTPHeaders({'x-fixture-arena':'new'});
 await archive.p.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await archive.p.waitForURL('**/arene/placard?view=competition');
 await close(archive);
 // Unconfirmed choices also survive a same-owner return, but no account A preparation
 // is displayed to newly authenticated account B.
 const draft=await boot('preparation','new');
 await draft.p.locator('.prep9').waitFor();
 await draft.p.locator('.prep9-cards summary').click();
 const draftCard=draft.p.locator('[data-prep9="card0"] [data-prep-choice]').last();
 await draftCard.click();
 const draftChoice=await draftCard.getAttribute('data-prep-choice');
 await draft.p.evaluate(()=>window.dispatchEvent(new Event('blur')));
 assert.equal(await draft.p.locator('#app').evaluate(el=>getComputedStyle(el).visibility),'hidden');
 await draft.p.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await draft.p.locator('#kqOwnerCheck91').waitFor({state:'detached'});
 assert.equal(await draft.p.locator('[data-prep9="card0"] [aria-pressed=true]').getAttribute('data-prep-choice'),draftChoice);
 await draft.p.evaluate(()=>window.dispatchEvent(new Event('blur')));
 await draft.ctx.setExtraHTTPHeaders({'x-fixture-arena':'rival'});
 await draft.p.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await draft.p.waitForURL('**/arene/placard?view=competition');
 await close(draft);
 // Changed authentication before start or step: header carries the board owner, not the current credential owner.
 const startGuard=await boot('preparation','new');await startGuard.p.locator('.prep9').waitFor();await startGuard.p.locator('[data-prep9="buddy"] [data-prep-choice="1"]').click();
 await startGuard.ctx.setExtraHTTPHeaders({'x-fixture-arena':'rival'});await startGuard.p.locator(sel('prepConfirm9')).click();await text(startGuard,'Ton compte a changé');
 assert.equal(await db.get('rival',live),null);await close(startGuard);
 const stepGuard=await boot('reprise','resume');await stepGuard.p.locator('.table.play7').waitFor();const beforeOther=await db.get('resume2',live);
 await stepGuard.ctx.setExtraHTTPHeaders({'x-fixture-arena':'resume2'});await stepGuard.p.locator(sel('lock')).click();await text(stepGuard,'Ton compte a changé');assert.deepEqual(await db.get('resume2',live),beforeOther);await close(stepGuard);
 assert.deepEqual(rejected,[{owner:'rival',expected:'101',header:'102',action:'start'},{owner:'resume2',expected:'106',header:'103',action:'step'}]);
 const challenge=await boot('defi','new');await challenge.p.locator('#solo120 iframe').waitFor({state:'visible'});await challenge.p.frameLocator('#solo120 iframe').locator('.dailyMaterials130').waitFor({state:'visible'});
 await challenge.p.locator('#solo120 button').click();await challenge.p.waitForURL('**/arene/placard?view=competition');await close(challenge);
 for(const [tag,w,h] of [['me',320,640],['resume',390,844],['done',390,844]]){
  const before=await db.get(tag,live),fixed=tag!=='me';
  const cards=await boot('cartes',tag,w,h),p=cards.p;
  await text(cards,'Mon jeu de duel');await text(cards,'Mes packs');await text(cards,'Mon album');
  await p.locator('[data-legend10]').waitFor({state:'visible'});
  assert.equal(await p.locator('.rack .tile').count(),6);
  assert.equal(await p.locator('.rack [data-act^="zoom-"]').count(),fixed?6:0);
  assert.equal(await p.locator('.rack [data-act^="pick-"]').count(),fixed?0:6);
  if(fixed){
   await p.locator('.rack .tile').first().tap();
   await p.getByRole('button',{name:'Retour à mon jeu'}).tap();
  }
  await p.locator('.v16-setup-tools summary').press('Enter');await p.locator(sel('book')).tap();
  assert.equal(await p.locator('.artCard').count(),24);
  for(const n of [16,32]){
   await p.locator(sel('art-'+n)).tap();
   const sheet=p.locator('dialog[open]');
   await sheet.waitFor();const copy=await sheet.innerText();
   assert.match(copy,/Hors album/);assert.match(copy,/stock du Quartier est séparé/);
   assert.doesNotMatch(copy,/cadran|Illustration conservée|Ancien effet|Prêtée/);
   assert.match(copy,n===32?/\+0,6 pt de cannabinoïdes/:/\+0,3 pt de terpènes/);
   assert.equal(await sheet.locator('[data-act^="equip-"]').count(),fixed?0:1);
   if(!fixed&&n===32)assert.match(copy,/Remplacer Gros molosse/);
   await sheet.locator(sel('close')).first().press('Enter');
  }
  await p.locator(sel('toDeck')).click();
  await p.locator(sel('exit9')).tap();await p.waitForURL('**/arene/placard?view=competition');
  assert.deepEqual(await db.get(tag,live),before);await close(cards);
 }
 const unknown=await boot('cartes','me');
 await unknown.ctx.route('**/api/arena/placard/bottes-v10',r=>r.fulfill({status:503,body:'{}'}));
 await Promise.all([unknown.p.waitForResponse(r=>r.status()===503),unknown.p.reload()]);
 await unknown.p.locator('.rack').waitFor();
 assert.ok(await unknown.p.locator('[data-legend10]').isHidden());
 assert.doesNotMatch(await unknown.p.locator('.rack').innerText(),/Hors album|En album|Dorée/);
 await close(unknown);
 assert.deepEqual(posts,[]);console.log('PASS: suspense explicite, deux jours protégés, révélation ciblée, rechargement, routes directes, reprise et attente. Aucune écriture de consultation; deux écritures intercomptes refusées; retour archive/préparation même compte et changement de compte contrôlés.');
} finally {await browser.close();server.close()}
