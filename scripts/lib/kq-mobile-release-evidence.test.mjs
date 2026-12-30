import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SCHEMA, FORMATS, REQUIRED_CHECKS, MANUAL_CHECKS, REQUIRED_CONTRAST, assessMobileRelease, readCapture, captureDigest } from './kq-mobile-release-evidence.mjs';
const candidate={commit:'a'.repeat(40),tree:'b'.repeat(40)};
const now=Date.parse('2026-12-26T12:00:00Z'), at=new Date(now).toISOString();
const checks=keys=>Object.fromEntries(keys.map(k=>[k,true]));
const captures=[{path:'arena.png',sha256:'c'.repeat(64)},{path:'game.png',sha256:'d'.repeat(64)}];
const contrast=()=>REQUIRED_CONTRAST.map(id=>{const [key,state]=id.split(':');return {key,state,ratio:6,method:id==='hub:current'?'painted-pixels':'computed-face',changedPixels:50,foregroundRgb:[255,244,216],backgroundRgb:[7,89,79],outline:true,hoverMedia:true,ariaCurrent:state==='current'?'page':null,disabled:state==='disabled-presentation'};});
const fixture=()=>({schema:SCHEMA,kind:'private-fixture',runner:'chromium-puppeteer',physicalDevice:false,scope:'local-real-components-fixture',revision:candidate,generatedAt:at,browserVersion:'HeadlessChrome/150',localNetworkOnly:true,realApiCalls:0,passed:true,errors:[],blockedRequests:[],results:FORMATS.map(format=>{const [width,height]=format.split('x').map(Number);return{format,width,height,startPath:'/arene',endPath:'/arene/placard',checks:checks(REQUIRED_CHECKS),contrast:contrast(),mutations:0,captures:captures.map((c,i)=>({...c,path:format+"-"+c.path,sha256:String(FORMATS.indexOf(format)*2+i+1).repeat(64)}))};})});
const physical=()=>({schema:SCHEMA,kind:'physical-review',revision:candidate,device:{physical:true,family:'iPhone',model:'13 mini',iosVersion:'26',browser:'Safari',browserVersion:'26'},reviewedAt:at,scope:'private-test-account-or-fixture',realSaveChanged:false,reference:'Private manual report',checks:checks(MANUAL_CHECKS),captures});
const approval=scope=>({kind:'explicit-user-authorization',scope,revision:candidate,reference:'specific approval reference',reason:'scope accepted',at});
const deployment=()=>({schema:SCHEMA,kind:'deployment',revision:candidate,target:'production',state:'ready',id:'deploy-17',reference:'deploy observation',observedAt:at,authorization:approval('production-site-web')});
const production=()=>({schema:SCHEMA,kind:'production-observation',revision:candidate,deploymentId:'deploy-17',method:'read-only',realSaveChanged:false,startPath:'/arene',endPath:'/arene/placard',publicRoutes:{'/arene':200,'/arene/placard':200},identityObserved:true,identitySource:'build identifier observed',reference:'GET capture',observedAt:at});
const run=(opts={})=>assessMobileRelease({candidate,now,artifactRoot:'/no-write',captureValidator:()=>true,fixture:fixture(),...opts});
test('Chromium seul: testé en privé, pas prêt, pas iPhone, pas déployé',()=>{const r=run();assert.deepEqual(r.status,{testeEnPrive:true,deploye:false,verifieEnProduction:false});assert.equal(r.mobileFoundationReady,false);assert.equal(r.physicalIPhoneSafari,'not-tested');});
test('identités commit ET arbre doivent correspondre',()=>{for(const key of ['commit','tree']){const f=fixture();f.revision={...candidate,[key]:'e'.repeat(40)};assert.equal(run({fixture:f,manual:physical()}).mobileFoundationReady,false);}});
test('reject CI alone, empty and stale report, duplicates, remote or mutation',()=>{for(const amend of [f=>({ci:'success'}),f=>({...f,passed:false}),f=>({...f,generatedAt:'2026-10-12'}),f=>({...f,results:f.results.slice(0,2)}),f=>({...f,results:[...f.results.slice(0,2),f.results[0]]}),f=>({...f,blockedRequests:['remote']}),f=>({...f,realApiCalls:1}),f=>({...f,results:f.results.map(r=>({...r,mutations:1}))}),f=>({...f,results:f.results.map(r=>({...r,checks:{...r.checks,menu:false}}))})])assert.equal(run({fixture:amend(fixture()),manual:physical()}).mobileFoundationReady,false);});
test('capture absente ou corrompue est bloquante',()=>{assert.equal(run({manual:physical(),captureValidator:()=>false}).status.testeEnPrive,false);});
test('WebKit émulation et iPhone sans Safari ne deviennent pas physique',()=>{for(const device of [{...physical().device,physical:false,browser:'WebKit'},{...physical().device,browser:'Chrome'}])assert.equal(run({manual:{...physical(),device}}).mobileFoundationReady,false);});
test('revue Safari physique complète permet la demande d’accord, pas le déploiement',()=>{let r=run({manual:physical()});assert.equal(r.mobileFoundationReady,true);assert.equal(r.physicalIPhoneSafari,'tested');assert.equal(r.status.deploye,false);assert.equal(r.releaseAuthorized,false);assert.equal(r.lotSpecificProofRequired,true);});
test('écart explicite limité à la révision, ne transforme jamais en test physique',()=>{const exception=approval('missing-physical-iphone-safari-review');let r=run({exception});assert.equal(r.mobileFoundationReady,true);assert.equal(r.physicalIPhoneSafari,'explicitly-waived-not-tested');assert.equal(run({exception:{...exception,scope:'production-site-web'}}).mobileFoundationReady,false);assert.equal(run({exception:{...exception,revision:{...candidate,tree:'e'.repeat(40)}}}).mobileFoundationReady,false);});
test('un échec manuel constaté ne peut être rendu vert par une dérogation pour test absent',()=>{const manual=physical();manual.checks.menu=false;assert.equal(run({manual,exception:approval('missing-physical-iphone-safari-review')}).mobileFoundationReady,false);});
test('build ready seul: déployé distinct de vérifié en production',()=>{const r=run({manual:physical(),deployment:deployment()});assert.deepEqual(r.status,{testeEnPrive:true,deploye:true,verifieEnProduction:false});});
test('production observée exige le même identifiant et la même révision, autorisation et GET, sans écriture',()=>{const opts={manual:physical(),deployment:deployment(),production:production()};assert.equal(run(opts).status.verifieEnProduction,true);for(const p of [{...production(),deploymentId:'other'},{...production(),method:'write'},{...production(),realSaveChanged:true},{...production(),identityObserved:false},{...production(),publicRoutes:{'/arene':200,'/arene/placard':401}}])assert.equal(run({...opts,production:p}).status.verifieEnProduction,false);assert.equal(run({...opts,deployment:{...deployment(),authorization:undefined}}).status.deploye,false);assert.equal(run({...opts,fixture:undefined}).status.verifieEnProduction,false);});
test('fichier PNG avec digest exact et chemin confiné, symlink externe refusé',()=>{const dir=mkdtempSync(join(tmpdir(),'kq-evidence-'));const outside=mkdtempSync(join(tmpdir(),'kq-external-'));try{const bytes=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),Buffer.alloc(32)]);bytes.write("IHDR",12);bytes.writeUInt32BE(390,16);bytes.writeUInt32BE(844,20);const path=join(dir,'a.png');writeFileSync(path,bytes);const capture={path:'a.png',sha256:captureDigest(path)};assert.equal(readCapture(dir,capture),true);assert.equal(readCapture(dir,capture,{width:390,height:844}),true);assert.equal(readCapture(dir,capture,{width:375,height:558}),false);assert.equal(readCapture(dir,{...capture,sha256:'1'.repeat(64)}),false);assert.equal(readCapture(dir,{...capture,path}),false);writeFileSync(join(outside,'b.png'),bytes);symlinkSync(join(outside,'b.png'),join(dir,'b.png'));assert.equal(readCapture(dir,{...capture,path:'b.png'}),false);}finally{rmSync(dir,{recursive:true,force:true});rmSync(outside,{recursive:true,force:true});}});

test('captured image paths and hashes must be unique across all formats',()=>{const f=fixture();f.results[1].captures=f.results[0].captures;assert.equal(run({fixture:f,manual:physical()}).mobileFoundationReady,false);});

test('manual.passed false blocks even if all check flags are true',()=>{const r=run({manual:{...physical(),passed:false},exception:approval('missing-physical-iphone-safari-review')});assert.equal(r.mobileFoundationReady,false);assert.equal(r.physicalIPhoneSafari,'failed');});

test('la preuve manuelle ne réutilise pas les captures Chromium, même renommées',()=>{const f=fixture();const c=f.results[0].captures[0];for(const reused of [c,{...c,path:'iphone.png'},{...c,sha256:'f'.repeat(64)}])assert.equal(run({fixture:f,manual:{...physical(),captures:[reused]}}).mobileFoundationReady,false);});


test('la preuve de contraste manque, est dupliquée ou échoue malgré un booléen vert',()=>{
  for(const mutate of [rows=>undefined,rows=>rows.slice(1),rows=>[...rows,rows[0]],rows=>rows.map((r,i)=>i===0?{...r,ratio:1.01}:r),rows=>rows.map((r,i)=>i===0?{...r,changedPixels:0}:r)]){
    const f=fixture();f.results[0].contrast=mutate(f.results[0].contrast);assert.equal(run({fixture:f,manual:physical()}).mobileFoundationReady,false);
  }
});

test('le menu unifié exige le détail Capitainerie et ne réintroduit pas le Jury historique',()=>{
  const f=fixture();
  assert.ok(REQUIRED_CONTRAST.includes('shop:rest-detail'));
  assert.ok(!REQUIRED_CONTRAST.some(key=>key.startsWith('arena:')));
  f.results[0].contrast=f.results[0].contrast.filter(row=>!(row.key==='shop'&&row.state==='rest-detail'));
  assert.equal(run({fixture:f,manual:physical()}).mobileFoundationReady,false);
  const old=fixture();old.results[0].contrast.push({...old.results[0].contrast.find(row=>row.key==='shop'&&row.state==='rest'),key:'arena'});
  assert.equal(run({fixture:old,manual:physical()}).mobileFoundationReady,false);
});
