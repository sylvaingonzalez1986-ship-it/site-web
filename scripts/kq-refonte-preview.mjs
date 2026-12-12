/** Build a browser-only review of the real game shell, on an isolated fixture.
 * No runtime connection, credentials, private saves, or merchant assets.
 * node scripts/kq-refonte-preview.mjs [--build] [--edition=avant|apres]
 */
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const edition = process.argv.find(arg => arg.startsWith('--edition='))?.split('=')[1] ?? 'avant';
assert.ok(['avant','apres'].includes(edition));
const buildMode = process.argv.includes('--build');
const out = resolve('output/estran-review');
await mkdir(out, { recursive: true });
const roomAudit = await readFile('scripts/audit-kq-room-navigation.mjs', 'utf8');
let source = roomAudit.slice(0, roomAudit.indexOf('fixture += String.raw'));
assert.ok(source.includes('audit-placard-warehouse-v4.mjs') && source.includes('function replace'));
source = source.replace("resolve('output/kq-room-navigation')", JSON.stringify(out));
source += `
replace("import { createServer, transformWithOxc } from 'vite';","import { createServer, build, transformWithOxc } from 'vite';");
replace('const server = await createServer({','const server = await (process.argv.includes("--build") ? buildPreview : createServer)({');
replace('await server.listen();',process.argv.includes('--build')?'':'await server.listen();console.log("Aperçu local : "+origin+"/arene/placard?compact&cultures");');
replace("activeRun:window.__snapshot.activeRun};", "activeRun:window.__snapshot.activeRun,readyLotCount:1,availableFlowerCount:0,curingFlowerCount:0,businessClock:{startedAt:new Date(first).toISOString(),serverNow:window.__snapshot.serverNow}};");
replace('window.__requests=[];', \`initializeSoil();window.__requests=[];\`);
replace("    let commerce=createKqOperationsLesson('market');", \`
    import {createKqCultureCycle} from '@/lib/kanab-quest-culture-cycle';
    import {getKqBuddieCultivationProfile} from '@/lib/kanab-quest-buddie-cultivation';
    import {getKqOperationsEnergy} from '@/lib/kanab-quest-operations-lesson';
    import {createKqSocialSnapshot} from '@/lib/kanab-quest-social';
    import {createKqTreasuryTutorial} from '@/lib/kanab-quest-treasury-tutorial';
    import {KQ_SUPPORT_BOOSTER_POINTS_COST} from '@/lib/kanab-quest-booster';
    let commerce=createKqOperationsLesson('market');
    const treasury=createKqTreasuryTutorial();
    const first=Date.parse('2026-12-11T00:00:00Z');
    const profile=getKqBuddieCultivationProfile('HH2026-002',2);
    const cycle=createKqCultureCycle({profile,businessStartedAt:new Date(first).toISOString(),plantedAt:first});
    const visualTime=Math.floor(Date.parse(cycle.events[2].opensAt)*.64+Date.parse(cycle.events[3].opensAt)*.36);
    function initializeSoil(){
      const snap=window.__snapshot;
      if(snap.activeRuns?.length){
        Object.assign(snap.activeRuns[0],{cultureCycle:cycle,stageIndex:2,startedAt:new Date(first).toISOString()});
        const bed=snap.state.zones.find(z=>z.id===snap.activeRuns[0].zoneId);if(bed)bed.optionCodes=[...new Set([...(bed.optionCodes??[]),'SIM-SUBSTRATE-01'])];
        snap.serverNow=new Date(visualTime).toISOString();
      }
    }
    const bought=new Set();
    function mediumSnapshot(){
      const snap=window.__snapshot;
      const zones=snap.state.zones.map(z=>({id:z.id,name:z.name,area:z.width*z.height,running:snap.activeRuns?.some(r=>r.zoneId===z.id)??false}));
      const full=(points,capacity)=>({points,capacity,status:points?'steady':'absent'});
      const beds=Object.fromEntries(zones.filter(z=>z.running || bought.has(z.id)).map(z=>{
        const worms=bought.has(z.id)||!queryForCommerce.has('sans-vers');
        return [z.id,{area:z.area,volumeMl:250000*z.area,revision:bought.has(z.id)?2:1,cycles:1,covered:true,worms,springtails:true,reserve:2,careDue:false,feedReadyAt:null,
          mulch:{code:'leaves',active:true,since:new Date(first).toISOString(),until:new Date(visualTime+86400000).toISOString()},
          colonies:{worms:full(worms?3:0,4),springtails:full(4,5),woodlice:full(2,3),decomposers:{fungi:'active'},canRelocate:false},
          habitat:{active:true,pressure:'none',water:62,airIndex:73,dry:0,air:0,samples:6,balanced:2,waterNow:62,airNow:73,structure:55,wormAirBonus:worms?3:0}}];
      }));
      return {zones,cashCents:snap.cashCents,serverNow:snap.serverNow,inventory:{},rules:{ingredients:{}},livingSoil:{beds,mlPerM2:250000,requiredZoneIds:zones.map(z=>z.id),wormPriceCents:750,compostFree:0}};
    }
 \`);
replace("      if(path==='/api/arena/placard/commerce'){", \`
      if(path==='/api/arena/placard/warehouse/care-orders'&&(!init.method||init.method==='GET')){
        const snap=window.__snapshot;
        return Response.json({serverNow:snap.serverNow,operators:[],needs:[],missions:[],programs:[],
          network:{cashCents:snap.cashCents,lineUnitsOwned:0,lineUnitsAvailable:0,linePriceCents:0,spareInjectors:0,nutritionDosesAvailable:0,nutritionStock:{},nutritionReserved:{},stations:[],zones:[],cycles:[],history:[]}},
          {headers:{'X-Kq-Warehouse-Care-Account':'estran-temoin'}});
      }
      if(path==='/api/arena/placard/warehouse/preparations'&&(!init.method||init.method==='GET')){
        const snap=window.__snapshot, empty={completedAt:null,expiresAt:null,pending:null};
        return Response.json({cashCents:snap.cashCents,serverNow:snap.serverNow,calendarOrigin:snap.businessStartedAt,items:[],runs:[],programs:[],coverage:[],cleaning:{vacuum:empty,mop:empty}});
      }
      if(path==='/api/arena/placard/warehouse/medium'){
        if(init.method==='POST'){
          const body=JSON.parse(init.body), before=mediumSnapshot();
          const bed=before.livingSoil.beds[body.zoneId];
          if(body.action!=='bed-worms'||!bed||bed.worms||bed.revision!==body.expectedRevision||body.expectedCents!==750||before.cashCents<750)
            return Response.json({error:'Cette action n’est pas disponible dans la partie témoin.'},{status:409});
          bought.add(body.zoneId);window.__snapshot.cashCents-=750;
        }
        return Response.json(mediumSnapshot(),{headers:{'X-Kq-Medium-Account':'estran-temoin'}});
      }
      if(path==='/api/arena/tutorial') return Response.json({userId:'estran-temoin',chanvrier:{nickname:'Malo · partie témoin',gender:'male',clothing:'teal',skin:'honey',strength:'green-thumb'}});
      if(path==='/api/arena/chanvrier/progress')return Response.json({metrics:{},reputation:0,rating:1000,rank:null,rankAsOf:null,badges:[],missions:[],showcase:{badges:[],title:null,tracked:null},unlockedFamilies:0,packsGranted:0,newBadgeCount:0,badgeCount:0});
      if(path==='/api/arena/feedback')return Response.json({items:[],total:0,hasMore:false});
      if(path==='/api/arena/placard/boosters'){
        if(!init.method||init.method==='GET') return Response.json({collectionActive:false, costPerPack:KQ_SUPPORT_BOOSTER_POINTS_COST, spendablePoints:0, availableEntitlements:[], welcomeClaimed:true});
        return Response.json({error:'Aucun achat ni pack réel dans cet essai.'},{status:403});
      }
      const inAccounts = new URLSearchParams(location.search).get('view')==='staff' && new URLSearchParams(location.search).get('section')==='accounting';
      if(inAccounts && ['/api/arena/placard/commerce','/api/arena/placard/energy','/api/arena/placard/treasury','/api/arena/placard/care/purchases'].includes(path)){
        if(path.endsWith('/energy') && new URLSearchParams(location.search).has('factures-indisponibles')) return Response.json({error:'Détail indisponible dans cette variante témoin.'},{status:503});
        return treasury.request(String(url),init);
      }
      if(path==='/api/arena/placard/energy'&&(!init.method||init.method==='GET'))return Response.json(getKqOperationsEnergy(commerce));
      if(path==='/api/arena/placard/social'&&(!init.method||init.method==='GET'))return Response.json(createKqSocialSnapshot(visualTime));
      if(path==='/api/arena/placard/social/player'&&(!init.method||init.method==='GET'))return Response.json({firstName:'Malo',profile:null});
      if(path==='/api/arena/placard/commerce'){
 \`);
replace("if(path!=='/api/arena/placard/warehouse')return Response.json({error:'Hors recette'},{status:404});", "if(path!=='/api/arena/placard/warehouse')return treasury.request(String(url),init);");
replace("      if(!String(url).startsWith('/api/'))return fetchOriginal(url,init);", \`
      const uri=new URL(String(url),location.href);
      if(uri.origin!==location.origin)return new Response(null,{status:403});
      if(!uri.pathname.startsWith('/api/'))return fetchOriginal(url,init);
 \`);
replace("if(!['/','/arene/placard'].includes(req.url?.split('?')[0]))return next();", "if(!['/','/arene/placard','/arene/placard/'].includes(req.url?.split('?')[0]))return next();");
replace("resolveId(id){if(id in modules)","resolveId(id){if(id.endsWith('/CartContext'))return '\\0estran-cart';if(id.endsWith('/CookieConsentProvider'))return '\\0estran-consent';if(id in modules)");
replace("    const api=createKqTutorialApi", "    try { localStorage.setItem('kq:beta-notice:dismissed:restart-20261211','1'); } catch {} const api=createKqTutorialApi");
replace('draftOwnerId="navigation-recette"', 'draftOwnerId="00000000-0000-4000-8000-000000000117"');
replace("modules['next/link']+=", "modules['estran-cart']='export const useCart=()=>({user:null,authLoading:false,sessionLoading:false});';modules['estran-consent']='export const useCookieConsent=()=>({showBanner:false,consent:null,hasConsent:()=>false});';modules['next/link']+=");
const insert=fixture.indexOf('const server = await (process.argv');
fixture=fixture.slice(0,insert)+\`
async function buildPreview(config) {
 const sub=process.argv.find(x=>x.startsWith('--edition='))?.split('=')[1]||'avant';
 const base='/jeu-'+sub+'/';
 const temp=resolve(root,'output/estran-review/entry.html'), outDir=resolve(root,'output/estran-review/build-'+sub);
 const fonts="@font-face{font-family:KqDisplay;src:url('/src/app/fonts/BarlowCondensed-Latin-Bold.woff2');font-weight:700 900;font-display:swap}@font-face{font-family:KqBody;src:url('/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2');font-weight:300 700;font-display:swap}:root{--font-display:KqDisplay;--font-body:KqBody;--font-sans:KqBody;}body{margin:0;background:#122f2c}#root{min-height:100dvh}";
 await writeFile(temp, '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kanab Quest · Partie témoin</title><style>'+fonts+'</style></head><body><div id="root"></div><script type="module" src="/estran-entry.jsx"></script></body></html>');
 const original=config.plugins[0];
 config.plugins[0]={name:original.name,enforce:original.enforce,load:original.load,resolveId(id,importer){return id==='/estran-entry.jsx'?'\\0warehouse-v4-entry':original.resolveId.call(this,id,importer)}};
 await build({...config,base,publicDir:false,build:{outDir,emptyOutDir:true,assetsInlineLimit:0,reportCompressedSize:false,rollupOptions:{input:temp}},define:{'process.env.NEXT_PUBLIC_KQ_FINANCIAL_SUPPORT_URL':'""','process.env.NEXT_PUBLIC_SUPABASE_URL':'""','process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY':'""'}});
 console.log(outDir);
}
\`+fixture.slice(insert);
const entry = resolve(out,'fixture.mjs');
await writeFile(entry, fixture);
await import(pathToFileURL(entry).href);
`;
const generated=resolve(out,'generate.mjs');
await writeFile(generated, source);
await import(pathToFileURL(generated).href);
