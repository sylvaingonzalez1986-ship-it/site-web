import React from "react";
import {createRoot} from "react-dom/client";
import {KqLivingBedControls} from "@/components/placard/KqLivingBedControls";
import "@/components/placard/kq-estran.css";
import "@/components/placard/kq-typography.css";
import {advanceKqIncidents,queueKqUnfocusedIntervention,createKqIncidentState,queueKqIncidentIntervention,seedKqIncident} from "@/lib/kanab-quest-incidents";
import {createKqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import {getKqBuddieCultivationProfile} from "@/lib/kanab-quest-buddie-cultivation";
import {KQ_GAME_DAY_MS} from "@/lib/kanab-quest-business";
import {startKqGame} from "@/lib/kanab-quest-game";
import {getKqWarehouseQuote,createKqWarehouseStarter,getKqWarehouseRunSnapshot} from "@/lib/kanab-quest-warehouse";
import {kqQueueRunCare} from "@/lib/kanab-quest-incident-treatment";
import {getKqWarehouseInputPack} from "@/lib/kanab-quest-warehouse-preparations";
import {openKqPbiPopulation} from "@/lib/kq-pbi-population";
import {KQ_BED_PBI_SPECIES,projectKqBedIncidentNotices,projectKqBedPbi} from "@/lib/kq-bed-pbi-reading";

const bench={posts:[],habitatReads:0,times:[],introduced:false,reseedAttempts:[],relocationAttempts:[],withdrawalAttempts:[],pbiDay:Number(new URLSearchParams(location.search).get("pbiDay")??10),carePosts:[],careUsed:0};
window.kqActiveBed=bench;
const colony=(points,status)=>({points,status,capacity:4});
function snapshot(habitat=false){
 const parameters=new URLSearchParams(location.search);
 const activeFaunaPlacement=!parameters.has("legacy"),reinforcement=parameters.has("renfort"),myco=parameters.has("myco"),organic=parameters.has("organique"),clover=parameters.has("trefle"),area=parameters.has("four")?1:parameters.has("population")?Number(parameters.get("population")):parameters.has("ollas")?5:reinforcement||organic?2:1;
 const z={id:"bac",name:"Bac Est",area,running:true};
 const b={area,volumeMl:250000*area,revision:1+bench.posts.length,cycles:1,covered:true,worms:true,springtails:false,reserve:2,careDue:false,feedReadyAt:null,
   colonies:{worms:colony(2,"steady"),springtails:colony(0,"absent"),woodlice:colony(0,"absent"),
   decomposers:{canIntroduce:!bench.posts.some(p=>p.action==="bed-woodlice"),fungi:"active"},
   wormGuilds:{epigeic:true,endogeic:false,anecic:true},observation:{epigeic:"tracked",endogeic:"absent",anecic:"extinct"},
   habitat:{active:true,pressure:"none",samples:1,air:0,dry:0,balanced:0,water:62,airIndex:61,structure:62,mycelium:[4,0,2],
    wormLife:{epigeic:{animals:[{id:1,age:30,stage:"adult",layer:0,health:90},{id:2,age:0,stage:"juvenile",layer:0,health:67}],births:1,deaths:0}}}}};
 if(parameters.has("pbi")&&habitat){
  let first=seedKqIncident(createKqIncidentState(10),{id:"thrips-fixture",zoneId:"bac",cause:"THRIPS",day:10});
  if(parameters.has("brood"))first={...first,incidents:first.incidents.map(i=>({...i,pressure:97}))};
  const started=queueKqIncidentIntervention(first,{id:"00000000-0000-4000-8000-000000000033:thrips-fixture",incidentId:"thrips-fixture",action:"CARE-ORIUS"});
  b.pbi=projectKqBedPbi("run-example","bac",advanceKqIncidents(started,bench.pbiDay,[]));
 }
 if((parameters.has("rations")||parameters.has("retrait-pbi"))&&habitat){
  let sim=seedKqIncident(createKqIncidentState(0),{id:"th-ration",zoneId:"bac",cause:"THRIPS",day:0});
  sim={...sim,incidents:sim.incidents.map(f=>({...f,pressure:97}))};
  const release=(state,n)=>queueKqIncidentIntervention(state,{id:`00000000-0000-4000-8000-00000000003${n}:th-ration`,incidentId:"th-ration",action:"CARE-ORIUS"});
  sim=advanceKqIncidents(release(advanceKqIncidents(release(sim,1),3,[]),2),5,[]);
  const withdrawn=parameters.has("retrait-pbi")&&JSON.parse(sessionStorage.getItem("test-withdraw-pbi")||"null");
  if(withdrawn){
   sim={...sim,pbiCohorts:sim.pbiCohorts.map(c=>c.receipt!==withdrawn.releaseKey?c:{
    ...c,foodLimited:undefined,energy:0,endedDay:sim.day,parentEndedDay:c.parentEndedDay??sim.day,
    ...(c.broodDay!==undefined?{broodEnergy:0}:{}),endReason:"removed",
   })};
   b.revision=2;b.timeline={events:[{kind:"relocate",at:"2026-12-17T15:00:00Z",detail:"pbi"}]};
  }
  b.pbi=projectKqBedPbi("run-example","bac",sim,parameters.has("retrait-pbi"));
 }
 if(parameters.has("depot")&&habitat&&!parameters.has("pbi-retired-stock"))b.incidentNotices=projectKqBedIncidentNotices("bac",seedKqIncident(
  createKqIncidentState(10),{id:"n1",zoneId:"bac",day:10,cause:"SCIARIDS"}));
 if(parameters.has("depot")&&habitat&&!parameters.has("pbi-retired-stock"))b.pbi=projectKqBedPbi("run-example","bac",careState.incidentSimulation,false,careState.warehouse.activeAreaM2);
 if(parameters.has("pbi-unavailable")&&habitat)b.pbi={status:"unavailable"};
 if(parameters.has("population")&&habitat){
  let sim=createKqIncidentState(0);
  const releases=parameters.has("chrysope")?[["CHRYSOPERLA","APHIDS"]]:
   parameters.has("parasitoide")?[["APHIDIUS","APHIDS"]]:
   [["ORIUS","THRIPS"],["STRATIOLAELAPS","SCIARIDS"],["COCCINELLA","APHIDS"]];
  // The reader lists the newest receipts first. Select Aphidius from
  // outside the cutaway's five visible groups when exercising all seven.
  if(parameters.has("all-pbi"))releases.unshift(["APHIDIUS","APHIDS"],["SWIRSKII","THRIPS"],["PHYTOSEIULUS","MITES"],["CHRYSOPERLA","APHIDS"]);
  if(parameters.has("multi"))releases.push(["ORIUS","THRIPS"]);
  if(parameters.has("mix-old"))releases.push(["SWIRSKII","THRIPS"]);
  for(const [index,[code,cause]] of releases.entries()){
   const incidentId="focus-"+index;
   const id=`00000000-0000-4000-8000-00000000046${index}:${incidentId}`;
   if(index>=3)sim=queueKqUnfocusedIntervention(sim,{id,target:{zoneId:"bac",x:index,y:0},action:"CARE-"+code});
   else{
    sim=seedKqIncident(sim,{id:incidentId,zoneId:"bac",cause,day:0});
    sim=queueKqIncidentIntervention(sim,{id,incidentId,action:"CARE-"+code});
   }
  }
  sim={...sim,incidents:sim.incidents.map(f=>({...f,pressure:97})),
   pbiCohorts:sim.pbiCohorts.map(c=>parameters.has("mix-old")&&c.code==="CARE-SWIRSKII"?c:{...c,...(c.code==="CARE-COCCINELLA"||c.code==="CARE-APHIDIUS"?{developed:0}:{}),population:openKqPbiPopulation(c.code,area,parameters.has("flowers"))})};
  b.pbi=projectKqBedPbi("run-example","bac",advanceKqIncidents(sim,Number(parameters.get("days")??5),[]),true,area);
  bench.population=b.pbi;
 }
 if(parameters.has("macro")&&habitat){
  b.pbi={status:"current",releases:Object.keys(KQ_BED_PBI_SPECIES).map(code=>({
   id:`pbi:macro:${code}`,code,day:10,dueDay:12,elapsedDays:0,effect:"pending",visible:true,
  }))};
 }
 const h=b.colonies.habitat;
 if(parameters.has("air-menu")){
  b.mix={base:195,dosage:{structure:30,compost:20,verm:5,biochar:0},profile:{air:59,holding:60,dryRate:1,rootStress:0,reserve:2,excess:0,scores:{fast:0,balanced:0,wet:0}}};
  Object.assign(h,{structure:59,galleries:{top:12,mid:8,deep:4},wormAirBonus:2,dryNow:false,airNow:false});
  if(parameters.get("air-menu")==="wet")Object.assign(h,{water:95,airIndex:14,airNow:true,air:1,wormAirBonus:0});

 }
 const vacate=parameters.has("dernier"),reseed=parameters.has("reseed")||vacate, relocation=parameters.has("individu")||vacate, pbiWithdrawal=parameters.has("retrait-pbi")||parameters.has("population");
 if(reseed)h.wormLife.anecic={animals:[],serial:8,births:3,deaths:8};
 if(parameters.has("root-reading")){
  const water=parameters.get("root-reading")==="dry"?[20,45,77]:[68,54,75];
  h.pockets={water,worms:[0,0,0],springtails:[0,0,0],woodlice:[0,0,0]};
  h.airNow=false;
 }
 const mulchOptions={
  residues:{priceCents:null,collectMinutes:null,days:12,slow:15,matter:2,food:2,nutrients:{n:8,p:5,k:5}},
  leaves:{priceCents:500,collectMinutes:105,days:10,slow:12,matter:2,food:2,nutrients:{n:6,p:3,k:7}},
  straw:{priceCents:450,collectMinutes:90,days:16,slow:18,matter:1,food:1,nutrients:{n:2,p:2,k:9}},
  chips:{priceCents:650,collectMinutes:150,days:30,slow:10,matter:2,food:1},
  jute:{priceCents:950,collectMinutes:null,days:24,slow:16,matter:0,food:0,nutrients:{n:0,p:0,k:0}},
 };
 if(organic)b.covered=false;
 if(clover){
  b.mulch={code:"straw",since:"2026-12-16T12:00:00Z",until:"2026-12-30T12:00:00Z",active:true};
  if(parameters.has("grown"))b.companions=[{id:"8ff37e40-0c44-4d61-9430-f0ea52cb85de",species:"white-clover",container:"bed",
   placement:{x:335,layer:0},position:1,stage:"flowering",biomass:78,cover:78,roots:66,flowers:78,water:62,rootLayer:0,plantedAt:b.mulch.since}];
 }
 let cashCents=20000,mulchWorkMinutes=pbiWithdrawal&&sessionStorage.getItem("test-withdraw-pbi")?30:60;
 if(vacate)h.wormLife.epigeic.animals=h.wormLife.epigeic.animals.filter(a=>a.id===2);
 const prior=relocation&&JSON.parse(sessionStorage.getItem("test-relocation")||"null");
 const returned=vacate&&JSON.parse(sessionStorage.getItem("test-vacated-reseed")||"null");
 if(prior){
  h.wormLife.epigeic.animals=h.wormLife.epigeic.animals.filter(a=>a.id!==prior.individualId);
  b.revision=2;
  mulchWorkMinutes-=30;
  if(vacate){b.colonies.observation.epigeic="vacated";b.colonies.worms=colony(0,"absent");}
  b.timeline={events:[{kind:"relocate",at:"2026-12-17T15:00:00Z",detail:"epigeic:"+prior.individualId}]};
  if(returned){
   b.revision=3;
   b.colonies.observation.epigeic="tracked";b.colonies.worms=colony(3,"steady");
   h.wormLife.epigeic.animals=[3,4].map(id=>({id,age:20,stage:"adult",layer:returned.placement.layer,health:80,
    release:{...returned.placement,introducedAt:"2026-12-17T15:01:00Z"}}));
   b.timeline.events.push({kind:"introduce",at:"2026-12-17T15:01:00Z",detail:"epigeic"});
   cashCents-=returned.expectedCents;
  }
 }
 if(parameters.has("habitants")){
  b.springtails=true;b.colonies.observation.springtails="tracked";b.colonies.observation.woodlice="tracked";
  b.colonies.springtails=colony(7,"excess");b.colonies.woodlice=colony(7,"excess");b.colonies.canRelocate=true;
  const population=(n)=>({animals:Array.from({length:n},(_,i)=>({id:i+1,age:30,stage:"adult",layer:i%3,health:90,activity:"refuge"})),births:2,deaths:0});
  h.arthropodLife={springtails:population(5),woodlice:population(3)};
  if(bench.posts.some(p=>p.action==="bed-fauna-remove-excess"&&p.kind==="woodlice")){
   b.colonies.woodlice=colony(4,"steady");h.arthropodLife.woodlice=population(1);mulchWorkMinutes=0;
  }
 }
 if(parameters.has("exces")){
   b.colonies.observation.epigeic="tracked";
   b.colonies.worms=colony(7,"excess");
   b.colonies.canRelocate=true;
 }

 const inoculated=bench.posts.some(cmd=>cmd.action==="bed-mycorrhiza-inoculate");
 if(myco){
  b.mycorrhizaCanInoculate=!inoculated;
  b.nitrogen={released:8,available:5,absorbed:3,threshold:12,lastSaved:false,tracking:true};
  b.mulchNutrients={returned:{n:8,p:3,k:2},layer:null};
  b.companionLitter={fresh:3,fragments:2,processed:1};
  if(inoculated)b.mycorrhiza={runId:"mock-run",appliedAt:bench.times[0],state:"inoculated",progress:0,mobilizedP:0};
  if(parameters.has("roots")){
   b.worms=false;b.colonies.observation={epigeic:"absent",endogeic:"absent",anecic:"absent"};
   h.wormLife={};h.mycelium=[0,0,0];b.mycorrhizaCanInoculate=false;
   if(parameters.get("roots")==="established")b.mycorrhiza={runId:"mock-run",appliedAt:"2026-12-15T12:00:00Z",state:"established",progress:8,mobilizedP:2};
  }
 }
 for(const [i,cmd] of bench.posts.entries()){
  if(cmd.action==="bed-relocate-fauna"){
   b.colonies.worms=colony(4,"steady");
   b.colonies.canRelocate=false;
   mulchWorkMinutes-=30;continue;
  }

  if(cmd.action==="bed-mycorrhiza-inoculate"||cmd.action==="bed-olla-refill")continue;
  if(cmd.action==="bed-companion-plant"){
   const grown=parameters.has("grown");
   b.companions=[{id:cmd.requestKey,species:cmd.species,container:cmd.container,position:cmd.position,placement:cmd.placement,
    stage:grown?"flowering":"seedling",biomass:grown?78:12,cover:grown?78:12,roots:grown?66:10,
    flowers:grown?78:0,water:62,rootLayer:0,shadedByStraw:!grown,plantedAt:bench.times[i]}];
   cashCents-=cmd.expectedPriceCents;continue;
  }
  if(cmd.action==="bed-companion-prune"){
   Object.assign(b.companions[0],{biomass:56,cover:56,stage:"growing",flowers:0});
   b.companionLitter={fresh:22,fragments:0,processed:0,nitrogenCredited:0};continue;
  }
  if(cmd.action==="bed-mulch"){
   b.covered=true;
   b.mulch={code:cmd.material,since:bench.times[i],until:"2026-12-30T12:00:00Z",active:true};
   b.mulchNutrients={returned:{n:0,p:0,k:0},layer:{reactive:true,decomposedPercent:0,
    released:{n:0,p:0,k:0},remaining:mulchOptions[cmd.material]?.nutrients??{n:0,p:0,k:0}}};
   cashCents-=cmd.expectedCents;mulchWorkMinutes-=cmd.expectedMinutes;continue;
  }
  if(cmd.action==="bed-fauna-reseed"){
   const previous=h.wormLife[cmd.kind], release={...cmd.placement,introducedAt:bench.times[i]};
   h.wormLife[cmd.kind]={...previous,serial:10,animals:[9,10].map(id=>({
    id,age:16,stage:"adult",layer:cmd.placement.layer,health:84,release,
   }))};
   b.colonies.observation[cmd.kind]="tracked";
   cashCents-=cmd.expectedCents;continue;
  }
  if(cmd.action==="bed-fauna-remove-excess")continue;
  const k=cmd.action==="bed-fauna-reinforce"?cmd.kind:cmd.action==="bed-worms"?"endogeic":cmd.action==="bed-fauna"?"springtails":"woodlice";
  const release={...cmd.placement,introducedAt:bench.times[i]};
  const introduced={id:1,age:24,stage:"adult",layer:cmd.placement.layer,health:76,release};
  if(cmd.action==="bed-fauna-reinforce"){
   const roster=h.wormLife[k];
   roster.animals.push({...introduced,id:roster.animals.length+1});
   cashCents-=cmd.expectedCents;
   continue;
  }
  b.faunaPlacements={...b.faunaPlacements,[k]:release};
  b.colonies.observation[k]="tracked";
  if(k==="endogeic"){b.colonies.wormGuilds.endogeic=true;h.wormLife.endogeic={animals:[introduced],births:0,deaths:0};cashCents-=750;}
  else {
   h.arthropodLife={...h.arthropodLife,[k]:{animals:[{...introduced,activity:"refuge"}],births:0,deaths:0}};
   b.colonies[k]=colony(2,"steady");if(k==="springtails"){b.springtails=true;cashCents-=450;} else mulchWorkMinutes-=30;
  }
 }
 if(parameters.has("cadence")){
  const n=Math.max(0,bench.habitatReads-1);
  b.timeline={events:[],checkpoint:{at:"2026-12-12T10:00:00Z",springtails:2,water:45}};
  b.colonies.observation.springtails="introduced";
  b.colonies.habitat.arthropodLife={springtails:{animals:[],births:0,deaths:0}};
  b.mulch={code:"leaves",active:true,since:"2026-12-12T10:00:00Z",until:"2026-12-22T10:00:00Z"};
  b.mulchNutrients={returned:{n,p:0,k:0},layer:{reactive:true,decomposedPercent:n*10,
   released:{n,p:0,k:0},remaining:{n:5-n,p:0,k:0}}};
 }
 if(parameters.has("feeding")){
  if(parameters.has("rest-feeding")){z.running=false;h.active=false;}
  b.mulch.code="leaves";
  b.companions[0].placement.x=425;
  h.wormLife.epigeic.animals[0]={id:1,age:23,stage:"adult",layer:0,health:69,release:{x:530,layer:0,introducedAt:"2026-10-10T00:00:00Z"}};
  h.gallerySegments=[{id:"A",guild:"epigeic",actorId:1,inherited:false,x1:.57,x2:.50,y1:.18,y2:.15,open:.7,progress:1}];
  h.mycelium=[19,0,0];
  h.foodWeb={version:1,inputs:56,bacteria:[7,4,1],bacterialRespiration:[2,1,1],organic:15,soil:0,fungi:[19,0,0],dormant:0,fauna:2,residues:2,respired:6,host:0,symbiosis:0,exports:0,accessP:0,grazed:0,deaths:0,droppings:2,feeding:{recycled:2,returned:2,grazed:0,at:"2026-12-17T15:00:00Z",groups:{epigeic:true},fungi:[3,0,0]}};
 }
 if(parameters.get("air-menu")==="missing")delete b.colonies.habitat;
 const zoneOllas=parameters.has("ollas")?{bac:{offers:[3,6,9,12].map((litres,i)=>({litres,units:[10,5,3,2][i],coverage:[.5,1,2,3][i],priceCents:[16000,13000,12900,11800][i]})),
  installed:parameters.has("installed")?{litres:6,x:450,units:5,remainingMl:12000}:null}}:undefined;
 if(parameters.has("four")){
  const zero={n:0,p:0,k:0,mg:0};
  b.resources={version:1,legacy:false,projected:true,opening:{...zero,mg:9},inputs:zero,
   available:{...zero,mg:7},slow:{...zero,mg:2},exports:zero,plant:zero,
   mycoTakenP:0,surfaceTakenN:0,compostSteps:0,savedN:0,nextStep:1,observed:{p:0,k:0}};
  b.covered=true;
  const water=parameters.has("wet")?75:34;
  Object.assign(h,{water,waterExact:water,dryNow:water<40,airIndex:water>65?46:61,pockets:{water:water>65?[82,75,68]:[26,34,42],worms:[2,0,0],springtails:[0,0,0],woodlice:[0,0,0]}});
  if(zoneOllas)zoneOllas.bac={
    ...zoneOllas.bac,offers:[{litres:3,units:2,coverage:.5,priceCents:3200},{litres:6,units:1,coverage:1,priceCents:2600}],
    installed:parameters.has("installed")?{litres:6,x:450,units:1,remainingMl:bench.posts.some(p=>p.action==="bed-olla-refill")?6000:4000}:null};
 }
 // Visual-only witnesses: independent snapshot variants, never a simulation
 // result or a modification of an authenticated save. Keep the terrain seed
 // and the actors constant so the appearance itself can be compared.
 const expression=parameters.get("expression");
 if(expression){
  const water={dry:[26,34,42],wet:[82,75,68],contrast:[16,50,84],none:null}[expression];
  if(water===null){delete h.pockets;h.water=50;h.waterExact=50;h.dryNow=false;}
  else if(water){
   h.pockets={...(h.pockets??{worms:[2,0,0],springtails:[0,0,0],woodlice:[0,0,0]}),water};
   h.waterExact=h.water=water.reduce((sum,v)=>sum+v,0)/3;h.dryNow=h.water<40;
  }
  const trace=[[.58,.075],[.61,.12],[.644,.135],[.665,.18],[.69,.195],[.715,.236],[.74,.25],[.765,.29]];
  h.gallerySegments=trace.slice(0,-1).map(([x1,y1],i)=>({
   id:"expression-"+i,guild:"epigeic",actorId:1,inherited:true,x1,y1,x2:trace[i+1][0],y2:trace[i+1][1],
   open:parameters.has("closed-gallery")&&i>=4?(i===4?.45:0):1,progress:1,
  }));
  h.mycelium=parameters.has("sparse-web")?[2,1,0]:[18,12,4];
 }
 return {zones:[z],zoneOllas,cashCents,inventory:{},rules:{ingredients:{}},
 livingSoil:{topdressAvailable:parameters.has("four"),beds:{bac:b},requiredZoneIds:["bac"],mycorrhizaAvailable:myco,mlPerM2:250000,wormPriceCents:750,springtailPriceCents:450,compostFree:1,activeFaunaPlacement,activeFaunaReseed:reseed,individualFaunaRelocation:relocation,canVacateFauna:vacate,faunaBulkRemoval:parameters.has("habitants"),pbiWithdrawal,mulchWorkMinutes,
 ...(clover?{companionOptions:{potCents:300,prices:{basil:500,"white-clover":250}}}:{}),
 ...(organic?{mulchOptions,mulchDuringCulture:true,mulchStock:{leaves:2}}:{}),
 ...(reinforcement?{faunaReinforcementCentsPerM2:{epigeic:750,endogeic:750,anecic:750,springtails:450,woodlice:500},faunaReinforcementCaps:{epigeic:3,endogeic:6,anecic:6,springtails:6,woodlice:5}}:{})}};
}
const plan0=createKqWarehouseStarter();
const plan=getKqWarehouseQuote({...plan0,zones:[{...plan0.zones[0],id:"bac",name:"Bac Est",active:true,width:2,height:1}]}).nextState;
let careState={...startKqGame(442,{warehouse:getKqWarehouseRunSnapshot(plan,0,"bac",2,2,2,undefined,2),careInvestigations:true}),
 warehousePreparations:{bac:{used:{},vacuum:false,mop:false,hygieneM2:0,irrigatedM2:0}},
 incidentVersion:1,incidentSimulation:createKqIncidentState(10)};
const buyPbi=new URLSearchParams(location.search).has("commande-pbi");
const pbiStock={"CARE-STRATIOLAELAPS":buyPbi?0:2,"CARE-ORIUS":1};
if(buyPbi){
 careState.warehouse.activeAreaM2=10;
 Object.assign(careState.warehouse.zones[0],{width:5,height:2});
 bench.pbiOrders=[];
}
const pbiInventory=()=>[
 ...Object.entries(pbiStock).map(([productCode,quantity])=>({productCode,quantity})),
 ...(new URLSearchParams(location.search).has("pbi-retired-stock")?[{productCode:"CARE-TERRALBA-RI1",quantity:2,legacyQuantity:0,areaQuantity:2,zoneQuantities:{bac:2}}]:[])
];
const original=window.fetch.bind(window);
window.fetch=async (url,options={})=>{
 const path=String(url);
 if(new URLSearchParams(location.search).has("http-medium")&&path.startsWith("/api/arena/placard/warehouse/medium")){
  const cmd=options.method==="POST"?JSON.parse(options.body):null;
  if(cmd?.action==="bed-fauna-relocate-one")bench.relocationAttempts.push(cmd);
  if(cmd?.action==="bed-fauna-reseed")sessionStorage.setItem("test-vacated-reseed",JSON.stringify(cmd));
  return original(url,options);
 }
 if(new URLSearchParams(location.search).has("depot")){
  if(path.includes("/runs?"))return Response.json({activeRun:{runId:"run-example",zoneId:"bac",state:careState}});
  // Le placement foliaire utilise le dessin du relevé de cette culture.
  // Une session d’essai sans ce GET n’a, à juste titre, aucune feuille ciblable.
  if(path==="/api/arena/placard/runs/run-example/plant"&&(!options.method||options.method==="GET")){
   bench.pbiPlantReads=(bench.pbiPlantReads??0)+1;
   return Response.json({zoneId:"bac",cycle:specimen,stageIndex:3,serverNow:new Date(Date.parse(specimen.events[3].opensAt)+2*KQ_GAME_DAY_MS).toISOString(),plantCare:null,powerOutage:false});
  }
  if(path.includes("/placard/care?"))return Response.json({cashCents:20000,catalog:[],inventory:pbiInventory()});
  if(path.includes("/runs/run-example/care")&&options.method==="POST"){
   const body=JSON.parse(options.body),replayed=bench.carePosts.some(p=>p.requestKey===body.requestKey);
   bench.carePosts.push(body);
   if(!replayed){careState={...careState,incidentSimulation:kqQueueRunCare(careState,body.productCode,body.requestKey,body.target,undefined,{...body.placement,at:new Date().toISOString()},body.expectedPbiCoverage)};bench.careUsed+=body.expectedPbiCoverage??1;pbiStock[body.productCode]-=body.expectedPbiCoverage??1;}
   if(bench.carePosts.length===1)return Response.json({error:"Réponse perdue (test)"},{status:503});
   return Response.json({state:{...careState,incidentSimulation:undefined},updatedAt:new Date().toISOString(),inventory:pbiInventory(),cashCents:20000,chargedCents:0,replayed});
  }
 }
 if(!path.includes("/warehouse/medium"))return original(url,options);
 if(options.method!=="POST"&&path.includes("habitat=1"))bench.habitatReads++;
 if(options.method==="POST"){
  const cmd=JSON.parse(options.body);
  if(cmd.action==="bed-fauna-reseed")bench.reseedAttempts.push(cmd);
  if(cmd.action==="bed-fauna-reseed"&&new URLSearchParams(location.search).has("dernier")){
   sessionStorage.setItem("test-vacated-reseed",JSON.stringify(cmd));
   return Response.json(snapshot(true),{headers:{"X-Kq-Medium-Account":"audit-test"}});
  }

  if(cmd.action==="bed-pbi-withdraw"){
   bench.withdrawalAttempts.push(cmd);
   if(!sessionStorage.getItem("test-withdraw-pbi")){
    sessionStorage.setItem("test-withdraw-pbi",JSON.stringify(cmd));
    return Response.json({error:"Réponse perdue (test)"},{status:503});
   }
   return Response.json(snapshot(true),{headers:{"X-Kq-Medium-Account":"audit-test"}});
  }
  if(cmd.action==="bed-fauna-relocate-one"){
   bench.relocationAttempts.push(cmd);
   if(!sessionStorage.getItem("test-relocation")){
    sessionStorage.setItem("test-relocation",JSON.stringify(cmd));
    return Response.json({error:"Réponse perdue (test)"},{status:503});
   }
   return Response.json(snapshot(true),{headers:{"X-Kq-Medium-Account":"audit-test"}});
  }
  if(!bench.posts.some(p=>p.requestKey===cmd.requestKey)){
   bench.posts.push(cmd);bench.times.push(new Date().toISOString());bench.introduced=true;
   if(cmd.action==="bed-fauna-reseed")return Response.json({error:"Réponse perdue (test)"},{status:503});
  }
 }
 const headers={"X-Kq-Medium-Account":"audit-test"};
 if(new URLSearchParams(location.search).has("cadence"))headers.Date=new Date(Date.UTC(2026,11,13,10,3*bench.habitatReads)).toUTCString();
 return Response.json(snapshot(String(url).includes("habitat=1")),{headers});
};
const specimenDate="2026-12-10T00:00:00.000Z";
const specimenStart=Date.parse(specimenDate);
const specimen=createKqCultureCycle({profile:getKqBuddieCultivationProfile("HH2026-002",2),businessStartedAt:specimenDate,plantedAt:specimenStart});
const estimatedArrival=new Date(Date.now()+9600000).toISOString();
function recordPack(cmd){bench.shopOrder=cmd;}
function recordPbiPurchase(cmd){
   bench.pbiOrders.push(cmd);
   const charges=getKqWarehouseInputPack(cmd.code).chargesPerPack*cmd.quantity;
   if(cmd.code!=="CARE-STRATIOLAELAPS")pbiStock[cmd.code]=(pbiStock[cmd.code]??0)+charges;
   bench.pbiReceipt={code:cmd.code,charges};
}
function Trial(){
 const [stock,setStock]=React.useState(0);
 const [,redrawStock]=React.useReducer(n=>n+1,0);
 const product={kind:"consumable",code:"CARE-TERRALBA-LC1",name:"Lombricompost",availableQuantity:new URLSearchParams(location.search).has("four")?10:stock,reservedQuantity:0,packPriceCents:690,chargesPerPack:10};
 const inoculant={...product,code:"CARE-TERRALBA-RI1",name:"Endomycorhize Terralba",chargesPerPack:1,
  availableQuantity:bench.posts.some(p=>p.action==="bed-mycorrhiza-inoculate")?0:1};
 const preparations={state:{runs:[],items:[product,inoculant],cashCents:20000-stock*69},lastPackPurchase:stock?{code:product.code,charges:10}:null,
  act:cmd=>{recordPack(cmd);setStock(x=>x+10);},refresh:redrawStock,busy:false,uncertain:false};
 const search=new URLSearchParams(location.search);
 if(buyPbi){
  preparations.state.runs=[{runId:"run-example",zoneId:"bac",available:{},consumed:{},reserved:{}}];
  for(const code of [...Object.keys(KQ_BED_PBI_SPECIES),"WAREHOUSE-PBI"]){
   const {packPriceCents,chargesPerPack}=getKqWarehouseInputPack(code);
   const deliveryAt=code==="CARE-STRATIOLAELAPS"&&bench.pbiOrders.some(o=>o.code===code)?estimatedArrival:undefined;
   preparations.state.items.push({code,kind:"consumable",availableQuantity:pbiStock[code]??0,packPriceCents,chargesPerPack,deliveryAt});
  }
  preparations.lastPackPurchase=bench.pbiReceipt;
  preparations.act=cmd=>{recordPbiPurchase(cmd);redrawStock();};
 }
 const day=search.get("canopy");
 const moments={seed:Date.parse(specimen.events[0].opensAt)+1,veg:Date.parse(specimen.events[2].opensAt)-KQ_GAME_DAY_MS*2,
   start:Date.parse(specimen.events[2].opensAt)+KQ_GAME_DAY_MS*3,full:Date.parse(specimen.events[3].opensAt)+KQ_GAME_DAY_MS*2};
 const at=day===null?undefined:moments[day]??specimenStart+Number(day)*KQ_GAME_DAY_MS;
 const nitrogen=search.get("root-n");
 const cycle=nitrogen?{...specimen,rootNitrogenVersion:1,rootPKVersion:1,rootMgVersion:1,stage:"maturation",events:specimen.events.map((e,i)=>
  i===3?{...e,openedAt:e.opensAt,rootNitrogen:{at:e.opensAt,demand:7,availableBefore:0,
   credited:nitrogen==="recovering"?8:0,taken:nitrogen==="recovering"?7:0,remaining:nitrogen==="recovering"?1:0,
   shortStreak:nitrogen==="recovering"?0:2,deficiencyActive:nitrogen!=="recovering",status:nitrogen},rootPK:{
   p:{at:e.opensAt,demand:4,availableBefore:0,credited:0,taken:0,remaining:0,shortStreak:2,
      deficiencyActive:true,status:"deficient",observedReturn:9},
   k:{at:e.opensAt,demand:6,availableBefore:3,credited:4,taken:6,remaining:1,shortStreak:0,
      deficiencyActive:false,status:"recovering",observedReturn:14}},rootMg:{at:e.opensAt,demand:2,availableBefore:0,
      credited:nitrogen==="recovering"?3:0,taken:nitrogen==="recovering"?2:0,remaining:nitrogen==="recovering"?1:0,
      shortStreak:nitrogen==="recovering"?0:2,deficiencyActive:nitrogen!=="recovering",status:nitrogen,
      observedReturn:nitrogen==="recovering"?3:0}}:e)}
  :search.has("cut")?{...specimen,harvestedAt:specimen.events[4].opensAt}:specimen;
 const four=search.has("four");
 const uptake=(demand,remaining)=>({at:specimenDate,demand,taken:demand,availableBefore:demand+remaining,remaining,credited:0,surfaceTaken:0,status:"covered",deficiencyActive:false,shortStreak:0});
 const displayedCycle=four?{...cycle,stage:"growth",events:cycle.events.map(e=>e.kind!=="growth"?e:{...e,
  rootNitrogen:uptake(2,22),rootPK:{p:uptake(1,11),k:uptake(1,23)},rootMg:uptake(1,7)})}:cycle;
 const visualWater=search.has("expression")?({dry:34,wet:75,contrast:50,none:50}[search.get("expression")]??34):search.has("wet")?75:34;
 const handlers=four?{
  onOpenWater:()=>{},onOpenNutrition:()=>{},onOpenHealth:()=>{},
  liquidNeed:{zoneId:"bac",runId:"mock-run",targetPercent:75,waterPercent:visualWater,status:visualWater>=75?"good":"care",pending:null},
  renderCare:({page,target})=><p data-fixture-task={page} data-target-zone={target?.zoneId}>{page}</p>,
 }:{};
 return <main data-kq-skin="estran"><KqLivingBedControls {...handlers} careInsideCutaway={search.has("exces")||search.has("individu")||search.has("retrait-pbi")||search.has("dernier")} pbiRunId={search.has("depot")?"run-example":undefined} zoneId="bac" cultureStage={search.has("flowers")?"Floraison":"Croissance"} cultureCycle={day===null?undefined:displayedCycle} cultureServerNow={at} disabled={false} onPaid={()=>{}} preparations={preparations}/></main>;
}
createRoot(document.getElementById("root")).render(<Trial/>);
