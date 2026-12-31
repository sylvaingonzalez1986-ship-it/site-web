/** Real player Shell, preparation and storage; every API operation stays in memory. */
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer, transformWithOxc } from 'vite';
import tailwindcss from '@tailwindcss/postcss';
import { Launcher } from 'chrome-launcher';
import puppeteer from 'puppeteer-core';

const collectionNavigation = process.argv.includes('--collection-navigation');
const capitainerieNavigation = process.argv.includes('--capitainerie-navigation');
const juryNavigation = process.argv.includes('--jury-navigation');
const releaseEntry = process.argv.includes('--release-entry') || capitainerieNavigation || juryNavigation || collectionNavigation;
const dailyTour = process.argv.includes('--daily-tour');
const checkoutSql = process.argv.includes('--checkout-sql');
const postharvestChain = process.argv.includes('--postharvest-chain');
const harvestRestart = process.argv.includes('--harvest-restart');
const leagueReport = process.argv.includes('--league-report');
const returningVisit = process.argv.includes('--returning-visit');
const inputOrderOnly = process.argv.includes('--input-order');
const scheduleWaterOnly = process.argv.includes('--schedule-water');
const cutawayRestOnly = process.argv.includes('--cutaway-water-rest');
const bedDashboardOnly = process.argv.includes('--bed-dashboard');
const healthInBedOnly = process.argv.includes('--health-in-bed');
const cutawayWaterOnly = healthInBedOnly || scheduleWaterOnly || cutawayRestOnly || bedDashboardOnly || process.argv.includes('--cutaway-water');
const sowingTargetOnly = process.argv.includes('--sowing-target');
const careFocusOnly = process.argv.includes('--care-focus-target');
const cycleAlertFocusOnly = process.argv.includes('--cycle-alert-focus');
const farmObservationOnly = cycleAlertFocusOnly || process.argv.includes('--farm-observation');
// --dice-result-once remains an alias for checking old saved results in the current zone UI.
const diceResultOnly = farmObservationOnly || process.argv.includes('--dice-result-once');
const zoneHealthOnly = !inputOrderOnly && process.argv.includes('--zone-health');
const resumeCareOnly = inputOrderOnly || process.argv.includes('--resume-care');
const loicCleaning = process.argv.includes('--loic-cleaning');
const loicWelcome = process.argv.includes('--loic-welcome');
const loicZoneChoice = process.argv.includes('--loic-zone-choice');
const loicFirstMinutes = process.argv.includes('--loic-first-minutes');
const loic = loicFirstMinutes || loicCleaning || loicWelcome || loicZoneChoice || process.argv.includes('--loic');
const prizeDelivery = process.argv.includes('--arena-prize-delivery');
const root = process.cwd(), fixturePublic = resolve(root, process.env.KQ_FIXTURE_PUBLIC ?? 'public'), output = resolve(root, dailyTour ? 'output/kq-daily-tour' : releaseEntry ? 'output/kq-mobile-release' : loic ? 'output/parcours-loic' : prizeDelivery ? 'output/arena-prize-delivery' : 'output/placard-journey-continuity');
const port = Number(process.env.KQ_JOURNEY_PORT ?? (dailyTour || releaseEntry || loic || prizeDelivery || returningVisit || leagueReport || harvestRestart ? 0 : 3426));
let origin = `http://127.0.0.1:${port}`;
const preview = process.argv.includes('--preview');
const preparationOnly = process.argv.includes('--preparation-only'), storageOnly = process.argv.includes('--storage-only');
const guideNavigationOnly = process.argv.includes('--guide-navigation-only');
const guideCompletionOnly = process.argv.includes('--guide-completion-only');
const guideOnly = guideNavigationOnly || guideCompletionOnly || process.argv.includes('--guide-only'), workshopOnly = process.argv.includes('--workshop-only'), staffGuideOnly = process.argv.includes('--staff-guide-only');
const workPlanOnly = process.argv.includes('--work-plan-only');
const financialSupportOnly = process.argv.includes('--financial-support-only');
const sharedTrimOnly = process.argv.includes('--shared-trim-only');
const trimJourneyOnly = process.argv.includes('--trim-journey-only');
const sectionSignsOnly = process.argv.includes('--section-signs');
const cultureWorkOnly = process.argv.includes('--culture-work-only');
const cultureRelayOnly = process.argv.includes('--culture-relay-only');
const cultureCarouselVisualOnly = process.argv.includes('--culture-carousel-visual-only');
const cultureQualityOnly = process.argv.includes('--culture-quality-only');
const cultureBadgesOnly = process.argv.includes('--culture-badges-only');
const cultureCarouselOnly = cultureBadgesOnly || cultureQualityOnly || cultureCarouselVisualOnly || process.argv.includes('--culture-carousel-only');
const reportName = dailyTour ? 'daily-tour-report.json' : releaseEntry ? 'fixture-report.json' : healthInBedOnly ? 'health-in-bed-report.json' : farmObservationOnly ? 'farm-observation-report.json' : diceResultOnly ? 'dice-result-once-report.json' : bedDashboardOnly ? 'bed-dashboard-report.json' : scheduleWaterOnly ? 'schedule-water-report.json' : cutawayRestOnly ? 'cutaway-water-rest-report.json' : cutawayWaterOnly ? 'cutaway-water-report.json' : careFocusOnly ? 'care-focus-target-report.json' : sowingTargetOnly ? 'sowing-target-report.json' : inputOrderOnly ? 'input-order-report.json' : leagueReport ? 'league-report.json' : returningVisit ? 'returning-visit-report.json' : sectionSignsOnly ? 'section-signs-report.json' : zoneHealthOnly ? 'zone-health-report.json' : resumeCareOnly ? 'resume-care-report.json' : trimJourneyOnly ? 'trim-journey-report.json' : cultureRelayOnly ? 'culture-relay-report.json' : cultureBadgesOnly ? 'culture-badges-report.json' : cultureQualityOnly ? 'culture-quality-report.json' : cultureCarouselVisualOnly ? 'culture-carousel-visual-report.json' : cultureCarouselOnly ? 'culture-carousel-report.json' : cultureWorkOnly ? 'culture-work-report.json' : sharedTrimOnly ? 'shared-trim-report.json' : financialSupportOnly ? 'financial-support-report.json' : workPlanOnly ? 'work-plan-report.json' : staffGuideOnly ? 'staff-guide-report.json' : workshopOnly ? 'workshop-report.json' : guideCompletionOnly ? 'guide-completion-report.json' : guideNavigationOnly ? 'guide-navigation-report.json' : guideOnly ? 'guide-report.json' : preparationOnly ? 'preparation-report.json' : storageOnly ? 'storage-report.json' : 'report.json';
const targetId = 'c0a00002-0000-4000-8000-000000000002', decoyId = 'c0a00001-0000-4000-8000-000000000001';
const planEmployeeId = 'c0a00003-0000-4000-8000-000000000003';
const supportCheckoutUrls = {
  viva: 'https://www.vivapayments.com/web/checkout?ref=987654321012345678',
  'swiss-bitcoin-pay': 'https://app.swiss-bitcoin-pay.ch/invoice/33333333-3333-4333-8333-333333333333',
};
const supportVivaTransaction = '22222222-2222-4222-8222-222222222222';
const entry = `
import React from'react';import{createRoot}from'react-dom/client';import'/src/app/globals.css';
import{PlacardPlayerShell}from'/src/components/placard/PlacardPlayerShell';
import{KqLanguageScope}from'/src/components/placard/KqLanguage';
${farmObservationOnly ? "import '/src/components/placard/KanabQuestDicePrototype';" : ''}
import{SupportPaymentReturn}from'/src/components/placard/SupportPaymentReturn';
import{KqFinancialSupport}from'/src/components/placard/KqFinancialSupport';
import{AdminSupportPanel}from'/src/components/admin/AdminSupportPanel';
import{quoteKqMarketRoutes}from'/src/lib/kanab-quest-market';
import{KqTutorialApiProvider,createKqTutorialApi}from'/src/components/placard/KqTutorialApiContext';
import{createReleveCultureTransport}from'/src/lib/kanab-quest-releve-culture';
import{createKqReleveProduction,applyKqReleveProductionAction,suggestKqRelevePlan}from'/src/lib/kanab-quest-releve-production';
import{createKqOperationsLesson,getKqOperationsStorage,getKqOperationsEquipment,getKqOperationsCommerce}from'/src/lib/kanab-quest-operations-lesson';
import{createKqStaffState,projectKqStaffSnapshot,applyKqStaffCommand,getKqStaffMonthlyCost}from'/src/lib/kanab-quest-staff';
import{FARM_GUIDE_STEPS}from'/src/lib/kanab-quest-farm-progress';
import{FARM_GUIDE_CHAPTERS}from'/src/lib/kanab-quest-farm-guide';
import{encodeKqSave,parseKqGameSave}from'/src/lib/kanab-quest-persistence';
import{createKqFlowerTrimReader}from'/src/lib/kanab-quest-flower-trim';
import{createKqCultureCycle,isKqCultureCycle}from'/src/lib/kanab-quest-culture-cycle';
import{getKqBuddieCultivationProfile}from'/src/lib/kanab-quest-buddie-cultivation';
import{createKqIncidentState,seedKqIncident}from'/src/lib/kanab-quest-incidents';
import{publicKqIncidentRun}from'/src/lib/kanab-quest-incident-run';
import{getKqVillageCultureActivity}from'/src/lib/kanab-quest-village-activity';
import{getDailyCulture}from'/src/lib/kq-daily-tour';
import{getKqWarehouseRunSnapshot}from'/src/lib/kanab-quest-warehouse';
import{assessFarmStage}from'/src/lib/kq-farm-stage-assessment';
${dailyTour ? "import {makeRankFixture} from '/src/lib/kq-rank-test-fixture';" : ''}
window.__guideIds={steps:FARM_GUIDE_STEPS.map(step=>step.id),chapters:FARM_GUIDE_CHAPTERS.map(chapter=>chapter.id)};
const scenario=new URLSearchParams(location.search).get('scenario')||(${dailyTour}?'resume-care-return':'preparation');
window.__supportState=scenario==='financial-support-return-legacy'?'creating':scenario==='financial-support-return-wrong'?'paid':'ready';
window.__supportCheckoutState='ready';window.__supportPending=[];window.__holdSupportCheckout=false;window.__supportStatusFailure=false;
const supportCheckoutUrls=${JSON.stringify(supportCheckoutUrls)};
const savedSupport=()=>JSON.parse(sessionStorage.getItem('lcb-support-attempt-v1')??'null');
const supportReceipt=(attempt,state)=>{
 const provider=attempt.provider??'viva';
 return {id:attempt.id,state,provider,amountCents:attempt.amountCents,refundedCents:0,checkoutUrl:state==='ready'?supportCheckoutUrls[provider]:null,expiresAt:new Date(Date.now()+600000).toISOString()};
};
const supportCampaign={title:'Soutenir les producteurs',goalCents:50000,minCents:100,maxCents:100000,active:scenario!=='financial-support-closed',createdAt:'2026-11-11T10:00:00Z'};
let supportProviders=['viva','swiss-bitcoin-pay'];
if (!supportCampaign.active || scenario==='financial-support-no-providers') supportProviders=[];
if (scenario==='financial-support-viva-only') supportProviders=['viva'];
const supportSummary={campaign:supportCampaign,collectedCents:15000,contributionCount:3,feesCents:null,needsReconciliation:false,checkoutAvailable:supportProviders.length>0,providers:supportProviders,updatedAt:'2026-11-11T12:00:00Z',nextOffset:20,contributions:[{id:'one',pseudonym:'Camille',amountCents:10000,paidAt:'2026-11-11T11:00:00Z'},{id:'two',pseudonym:'Anonyme',amountCents:null,paidAt:'2026-11-11T10:00:00Z'}]};
const supportRow={id:'11111111-1111-4111-8111-111111111111',pseudonym:'Camille',publishName:true,publishAmount:true,amountCents:1000,capturedCents:1000,refundedCents:0,feesCents:null,feeReference:null,feeUpdatedAt:null,feeUpdatedBy:null,createdAt:'2026-11-11T11:00:00Z',paidAt:'2026-11-11T11:01:00Z',provider:'viva',orderCode:'987654321012345678',transactionId:'22222222-2222-4222-8222-222222222222',sourceCode:'4321',checkoutState:'ready',reviewRequired:false,hidden:false};
const lightningRow={...supportRow,id:'44444444-4444-4444-8444-444444444444',pseudonym:'Breton',provider:'swiss-bitcoin-pay',invoiceId:'33333333-3333-4333-8333-333333333333',providerStatus:'expired',sourceCode:'producer-support',orderCode:null,transactionId:null,amountCents:250,capturedCents:0,checkoutState:'expired',paidAt:null};
if(scenario==='financial-support-return-legacy'||scenario==='financial-support-return-wrong'){
 sessionStorage.setItem('lcb-support-attempt-v1',JSON.stringify({id:supportRow.id,token:'a'.repeat(64),pseudonym:'Camille',amountCents:1000,publishName:true,publishAmount:true,...(scenario.endsWith('wrong')?{provider:'swiss-bitcoin-pay'}:{})}));
}
const workdayScenario=scenario==='workday';
const sowingTarget=scenario==='sowing-target';
const reserveOrderScenario=scenario==='resume-care-input-order-healthy';
let reserveOrderKey=null, reserveOrderArrived=false;
const bedCareLinkScenario=scenario==='resume-care-water-link';
const bedDashboardScenario=scenario==='resume-care-water-nutrition';
const carePotScenario=${careFocusOnly}&&scenario==='resume-care-two-foci';
const cutawayWaterScenario=scenario.startsWith('resume-care-water-');
const waterRest=scenario==='resume-care-water-rest',waterExcess=scenario==='resume-care-water-excess',waterSchedule=scenario.startsWith('resume-care-water-schedule'), waterNoStaff=scenario.endsWith('-schedule-solo');
let observedWater=waterExcess?92:waterSchedule?74:34;
const scheduleKey='kq-test-water-plan';
let scheduled=waterSchedule?JSON.parse(sessionStorage.getItem(scheduleKey)??'[]'):[];

if(cutawayWaterScenario)window.__advanceCutawayReading=()=>{observedWater=60;};
const reserveDeliveryAt='2030-01-02T13:00:00Z';
const reserveRows=()=>reserveOrderKey?[{productCode:'CARE-ORGANIC-FEED',quantity:reserveOrderArrived?1:0,...(reserveOrderArrived?{}:{deliveryAt:reserveDeliveryAt})}]:[];

const workshopScenario=scenario==='workshop',staffGuideScenario=scenario==='staff-guide',staffPlanScenario=scenario==='staff-plan',storageScenario=${trimJourneyOnly}||scenario.startsWith('storage')||workshopScenario||staffPlanScenario;
if(!${financialSupportOnly}&&!new URLSearchParams(location.search).has('view'))history.replaceState(null,'','?scenario='+scenario+'&view='+(${dailyTour || releaseEntry}?'hub':storageScenario?'harvests':'game&campaign=1'));
let production=createKqReleveProduction();if(${dailyTour})production.clock=Date.parse('2026-12-26T14:00:00Z');const act=action=>production=applyKqReleveProductionAction(production,action);
if(${healthInBedOnly}){
 const inputs={"CARE-COMPOST-TEA":20,"CARE-TERRALBA-FRASS-N":10,"CARE-TERRALBA-EPSOM":10,"CARE-TERRALBA-K51":10};
 production.careAreaInventory={...production.careAreaInventory,...inputs};
 for(const code of Object.keys(inputs))production.careInventory[code]=0;
}
const badgeCase=new URLSearchParams(location.search).get('badgeCase');
act({type:'draft',warehouse:suggestKqRelevePlan(production,sowingTarget||cutawayWaterScenario?2:1,badgeCase==='target-input'||scenario==='resume-care-two-foci'?2:1)});act({type:'save-plan'});
for(let index=0;index<3;index++)act({type:'reveal-buddie'});
act({type:'assign',zoneId:production.warehouse.zones[0].id,buddieCode:production.ownedBuddies[0]});act({type:'save-plan'});
if(sowingTarget){
 production.recentBuddieCodes=[];
 act({type:'assign',zoneId:'culture-2',buddieCode:production.ownedBuddies[1]});act({type:'save-plan'});
 const previous=JSON.parse(sessionStorage.getItem('kq-test-sowing-target')??'null');
 if(previous)production=previous;
}

if(scenario.startsWith('harvest-restart')){
 act({type:'launch'});
 for(let index=0;index<6;index++){act({type:'roll'});act({type:'assist'});act({type:'resolve'});act({type:'advance'});}
 production.cashCents=1800;
 if(scenario!=='harvest-restart-rotation')production.recentBuddieCodes=[];
}
if(scenario.startsWith('culture-carousel')){
 act({type:'launch'});production.game={...production.game,xp:20};
 if(scenario==='culture-carousel-complete'||scenario==='culture-carousel-solo-complete')for(let index=0;index<6;index++){act({type:'roll'});act({type:'assist'});act({type:'resolve'});act({type:'advance'});}
 if(scenario==='culture-carousel-dead')production.game={...production.game,phase:'complete',cultureDead:true,harvestGrams:0,completedAt:new Date(production.clock).toISOString(),care:{...production.game.care,vitality:0}};
}
if(scenario.startsWith('resume-care')&&!waterRest){
 act({type:'launch'});
 const now=production.clock;
 const zoneId=production.warehouse.zones[0].id;
 const warehouse=getKqWarehouseRunSnapshot(production.warehouse,production.revision,zoneId);
 const state=production.game;
 const cultureCycle=createKqCultureCycle({profile:getKqBuddieCultivationProfile(state.varietyCode),businessStartedAt:new Date(now).toISOString(),plantedAt:now-3600000});
 let incidentSimulation=createKqIncidentState(0);
 if(!scenario.startsWith('resume-care-return')&&scenario!=='resume-care-calm'&&scenario!=='resume-care-fragile'&&!reserveOrderScenario&&(!cutawayWaterScenario||bedCareLinkScenario))incidentSimulation=seedKqIncident(incidentSimulation,{id:'resume-care-fixture',zoneId,day:0,cause:'MITES'});
 if(scenario==='resume-care-two-foci'){
  incidentSimulation=seedKqIncident(incidentSimulation,{id:'resume-care-fixturf',zoneId,day:0,cause:'APHIDS'});
  incidentSimulation={...incidentSimulation,incidents:incidentSimulation.incidents.map(item=>({...item,inspectedDay:0}))};
 }
 cultureCycle.stage='growth';
 cultureCycle.events[0]={...cultureCycle.events[0],status:'resolved',settledAt:new Date(now).toISOString()};
 if(bedDashboardScenario){
  const at=new Date(now).toISOString();
  const base={at,demand:6,availableBefore:0,credited:0,taken:0,remaining:0,shortStreak:2,deficiencyActive:true};
  cultureCycle.rootNitrogenVersion=1;cultureCycle.rootPKVersion=1;cultureCycle.rootMgVersion=1;
  cultureCycle.events[1]={...cultureCycle.events[1],status:'available',openedAt:at,
   rootNitrogen:{...base,status:'deficient'},
   rootPK:{p:{...base,observedReturn:0,status:'access-limited',deficiencyActive:false,shortStreak:0},
    k:{...base,observedReturn:0,status:'covered',availableBefore:6,taken:6,shortStreak:0,deficiencyActive:false}}};
 }
 const ready=scenario==='resume-care-ready'||scenario==='resume-care-return'||scenario==='resume-care-dice' ;
 if(scenario==='resume-care-return-checking')cultureCycle.events[1]={...cultureCycle.events[1],status:'upcoming',opensAt:new Date(now-60000).toISOString()};
 if(ready)cultureCycle.events[1]={...cultureCycle.events[1],status:'available',opensAt:new Date(now-60000).toISOString(),openedAt:new Date(now-60000).toISOString()};
 production.game={...state,stageIndex:1,warehouse,cultureCycle,incidentVersion:1,incidentSimulation,care:{...state.care,vitality:scenario==='resume-care-fragile'?46:100}};
 if(scenario==='resume-care-dice'){
  const step = new URLSearchParams(location.search).get('diceCase') || 'result';
  if(${farmObservationOnly}){
   production.game.situationCodes=production.game.situationCodes.map((code,i)=>i===1?'SIT-024':code);
   if(step==='pending'||step==='result'){
    const at=cultureCycle.events[1].openedAt;
    cultureCycle.rootNitrogenVersion=1;cultureCycle.rootMgVersion=1;
    cultureCycle.events[1]={...cultureCycle.events[1],
      rootNitrogen:{at,demand:2,availableBefore:2,credited:0,taken:2,remaining:0,shortStreak:0,deficiencyActive:false,status:'covered'},
      rootMg:{at,demand:2,availableBefore:1,credited:0,taken:1,remaining:0,shortStreak:1,deficiencyActive:false,status:'short',observedReturn:0}};
   }
  }
  if(step==='legacy'){production.game={...production.game,cultureCycle:undefined};}
  else if(step==='pending' || step==='result'){
   act({type:'roll'});
   if(step==='result'){
    act({type:'resolve'});
    if(${farmObservationOnly}) {
      const reading=assessFarmStage({vitality:100,waterPercent:67,appliedYieldLossPercent:0});
      production.game.history[production.game.history.length-1]={...production.game.history.at(-1),observation:reading};
    }
    production.game.cultureCycle.events[1]={...production.game.cultureCycle.events[1],status:'resolved',settledAt:new Date(now).toISOString()};
   }
  } else if(step==='next'){
   cultureCycle.events[1]={...cultureCycle.events[1],status:'resolved',settledAt:new Date(now).toISOString()};
   cultureCycle.events[2]={...cultureCycle.events[2],status:'available',opensAt:new Date(now-60000).toISOString()};
   production.game={...production.game,phase:'prepare',stageIndex:2};
  } else if(step==='first'){
   cultureCycle.stage='installation';
   cultureCycle.events[0]={...cultureCycle.events[0],status:'available',opensAt:new Date(now-60000).toISOString()};
   cultureCycle.events[1]={...cultureCycle.events[1],status:'upcoming'};
   production.game={...production.game,phase:'prepare',stageIndex:0};
  }
 }

}
if(${cultureBadgesOnly}&&badgeCase){
 const hand=['BOTTE-005','BOTTE-005','BOTTE-017','BOTTE-003','BOTTE-006','BOTTE-024'];
 production.supportInventory={'BOTTE-005':9,'BOTTE-017':7,'BOTTE-003':8,'BOTTE-006':6,'BOTTE-024':4};
 production.deckCodes=hand;production.cashCents=900000;
 production.game={...production.game,deckCodes:hand,handCodes:hand,collectionCodes:Object.keys(production.supportInventory),xp:20,situationCodes:['SIT-001',...production.game.situationCodes.slice(1)]};
 delete production.game.heritageReserveCodes;
 production.careInventory={'CARE-COMPOST-TEA':9,'CARE-SEAWEED':4,'CARE-APHIDIUS':3,'CARE-SWIRSKII':8,'CARE-ORGANIC-FEED':5,'CARE-PHYTOSEIULUS':2};
 production.game.care={...production.game.care,problems:['APHIDS','SALTS','HEAT','MITES'].map(code=>({code,severity:2,status:'confirmed',trend:'stable',appearedAt:0,variant:0}))};
 if(badgeCase==='xp-zero')production.game.xp=0;
 if(badgeCase==='stock-zero'){production.supportInventory['BOTTE-005']=0;production.supportInventory['BOTTE-017']=0;}
 if(badgeCase==='rolled')production.game={...production.game,phase:'rolled',dice:[1,2,4]};
 if(badgeCase==='resolved')production.game={...production.game,phase:'resolved'};
 if(badgeCase==='used-input')production.game.care.applications=[{productCode:'CARE-VERMICOMPOST',stageIndex:0}];
 if(badgeCase==='zero'){production.careInventory={};production.cashCents=0;}
 if(badgeCase==='poor-care')production.cashCents=100;
 if(badgeCase==='late')production.game.stageIndex=4;
 if(badgeCase==='finished-care')production.game={...production.game,stageIndex:4,phase:'resolved'};
 if(badgeCase==='stage-transition')production.game={...production.game,stageIndex:3,phase:'rolled',dice:[6,6,6]};
 if(badgeCase==='base'&&!parseKqGameSave(encodeKqSave(production.game)))throw Error('Invalid local badge transaction fixture');
}
const initial=structuredClone(production);
const lesson=createKqOperationsLesson(scenario==='storage-overflow'?'warehouse':'market'),base=getKqOperationsStorage(lesson);
const baseStorage={...base,capacity:Object.fromEntries(Object.entries(base.capacity).map(([key,value])=>[key,value*2])),ownedContainers:Object.fromEntries(Object.entries(base.ownedContainers).map(([key,value])=>[key,value*2])),containers:base.containers.map(container=>({...container,ownedQuantity:container.ownedQuantity*2,occupiedQuantity:container.occupiedQuantity*2,storedUnits:container.storedUnits*2,freeQuantity:container.freeQuantity*2}))};
const targetId='${targetId}',decoyId='${decoyId}';
const staffNow='2026-11-07T12:00:00.000Z';
const staffRaw={state:createKqStaffState(staffNow),revision:0,serverNow:staffNow,cashCents:production.cashCents,context:{businessStartedAt:staffNow,reputation:0,instagramFollowers:0,shopPartners:0,activeRuns:[],processingBatches:[],supplierInvoices:[],trimLots:[{flowerId:targetId,name:'Cherry Abacus à trimmer',requiredWork:6,completedWork:0,mode:null,completedAt:null}]}};
if(${sharedTrimOnly}){staffRaw.context.trimQueueVersion=2;staffRaw.context.trimLots.unshift({...staffRaw.context.trimLots[0],flowerId:decoyId});staffRaw.context.trimLots.forEach((lot,index)=>Object.assign(lot,{totalGrams:360,completedGrams:0,createdAt:new Date(Date.parse(staffNow)-(2-index)*60000).toISOString()}))}
if(staffPlanScenario){const candidate=projectKqStaffSnapshot(staffRaw).candidates[0];staffRaw.state=applyKqStaffCommand(staffRaw,{action:'hire',candidateCode:candidate.code,contract:'cdi',weeklyHours:35,durationMonths:0,reason:'permanent',expectedMonthlyCostCents:getKqStaffMonthlyCost(candidate,35).totalCents},'${planEmployeeId}').state;staffRaw.context.trimLots.push({flowerId:decoyId,name:'Autre récolte à trimmer',requiredWork:6,completedWork:0,mode:null,completedAt:null})}
if(${cultureRelayOnly}){
 const candidate=projectKqStaffSnapshot(staffRaw).candidates[0];
 staffRaw.state=applyKqStaffCommand(staffRaw,{action:'hire',candidateCode:candidate.code,contract:'cdi',weeklyHours:35,durationMonths:0,reason:'permanent',expectedMonthlyCostCents:getKqStaffMonthlyCost(candidate,35).totalCents},'${planEmployeeId}').state;
 staffRaw.context.cultureWorkVersion=1;
 staffRaw.context.activeRuns=[{id:production.game.campaign.leaderRunId,name:'Culture locale',startedAt:staffNow}];
 staffRaw.state=applyKqStaffCommand(staffRaw,{action:'assign',employeeId:'${planEmployeeId}',kind:'culture',hours:1,targetId:production.game.campaign.leaderRunId},'relay-culture-task').state;
 const relayCase=new URLSearchParams(location.search).get('relayCase');
 if(relayCase==='employee-exhausted'||relayCase==='both-exhausted')staffRaw.state.tasks.find(task=>task.id==='relay-culture-task').cultureUsedHours=1;
 if(relayCase==='player-exhausted'||relayCase==='both-exhausted')staffRaw.state.playerWorkDays['1']={usedHours:11.75};
}
staffRaw.context.trimQueueVersion=2;staffRaw.context.trimLots=staffRaw.context.trimLots.map((lot,index)=>({...lot,totalGrams:360,completedGrams:0,createdAt:new Date(Date.parse(staffNow)-(2-index)*60000).toISOString()}));
const lots=[{...baseStorage.lots[0],flowerId:decoyId,varietyName:'Cherry Abacus'},{...baseStorage.lots[0],flowerId:targetId,varietyName:'Cherry Abacus'}];
if(scenario==='storage-return')for(const [index,lot] of lots.entries()){
 const now=Date.parse(baseStorage.serverNow);
 lot.flowerStatus='available';
 lot.projection={...lot.projection,stage:'ready',progressPercent:100,readyAt:new Date(now-(index?1:2)*3600000).toISOString(),capacity:{...lot.projection.capacity,overflowUnits:0,overflowDeadlineAt:null}};
}
let postTransferCalls=0, postTransferred=null, postMature=false, postFreeUnits=1500;
const postUnits=1200, postNow=new Date().toISOString();
const postDrying={flowerId:targetId,varietyName:'Cherry Abacus',units:postUnits,readyAt:new Date(Date.parse(postNow)-60000).toISOString(),source:'manual',reservedDryGrams:140,occupiedDryGrams:140,
  harvestMassReceipt:{version:1,ruleVersion:1,basis:'flowers-only',lotId:targetId,zoneId:targetId,varietyCode:'cherry-abacus',harvestedAt:postNow,dryReferenceGrams:132,initialWaterGrams:308,initialFreshGrams:440},
  confirmedMassBalance:{freshGrams:440,evaporatedWaterGrams:308,spoiledDryGrams:12,transferableDryGrams:120}};
const postLot=(id, transferred)=>{
  const {projection}=baseStorage.lots[0];
  const ready=id===decoyId||postMature;
  const capacity={...projection.capacity,totalUnits:postUnits,protectedUnits:postUnits,overflowUnits:0,overflowDeadlineAt:null,
    allocations:[{containerCode:'GLASS-1L',quantity:3,storedUnits:postUnits}]};
  return {...baseStorage.lots[0],flowerId:id,varietyName:postDrying.varietyName,harvestGrams:postUnits/10,juryScore:9,
    trim:{status:'ready',totalGrams:null,completedGrams:null},flowerStatus:ready?'burned':'available',...(transferred?{dryingTransfer:transferred}:{}),
    projection:{...projection,stage:ready?'ready':'curing',progressPercent:ready?100:10,conditionScore:9,serverNow:postNow,
      readyAt:new Date(Date.parse(postNow)+(ready?-60:60)*60000).toISOString(),capacity}};
};
const postChainStorage=()=>({...baseStorage,serverNow:postNow,cashCents:production.cashCents,
  capacity:{totalUnits:2700,usedUnits:postTransferred?2400:1200,reservedUnits:2700-postFreeUnits,overflowUnits:0,freeUnits:postFreeUnits},
  staffPostHarvest:[],stockBreakdown:{bulkUnits:postTransferred?2400:1200,bulkProtectedUnits:postTransferred?2400:1200,bulkOverflowUnits:0,packedUnits:0,packedActiveUnits:0,packedPausedUnits:0,packedOtherUnits:0,packedPackets:0},
  dryingTransfers:postTransferred?[]:[postDrying],lots:[postLot(decoyId,null),...(postTransferred?[postLot(targetId,postTransferred)]:[])]});
if(${postharvestChain})window.__postharvest={
  inspect:()=>structuredClone({postTransferCalls,postTransferred,postMature,postFreeUnits,cashCents:production.cashCents}),
  increaseCapacity:()=>{postFreeUnits=1500;}, completeCuringAndJury:()=>{postMature=true;},
};
let trimEvidenceMode='known';
const trimEvidence=(id,createdAt)=>trimEvidenceMode==='unknown'?undefined:trimEvidenceMode==='malformed'?{status:'ready',totalGrams:360,completedGrams:12}:createKqFlowerTrimReader(staffMode==='known'?staffRaw:null)(id,createdAt);
if(${trimJourneyOnly}){
 staffRaw.context.trimLots.unshift({...staffRaw.context.trimLots[0],flowerId:decoyId});
 for(const [index,lot]of lots.entries()){
  lot.flowerStatus='available';lot.harvestGrams=360;
  lot.projection=structuredClone(lot.projection);
  Object.assign(lot.projection,{harvestedAt:new Date(Date.parse(staffNow)-(8+index)*3600000).toISOString(),serverNow:staffNow,stage:'ready',progressPercent:100,readyAt:new Date(Date.parse(staffNow)-2*3600000).toISOString()});
  lot.projection.capacity={...lot.projection.capacity,totalUnits:3600,protectedUnits:3600,overflowUnits:0};
 }
}
const storageSnapshot=()=>({...baseStorage,...((scenario.startsWith('resume-care-return')||${cycleAlertFocusOnly})?{serverNow:new Date(production.clock).toISOString()}:{}),...(${trimJourneyOnly}?{serverNow:staffRaw.serverNow}:{}),lots:storageScenario?lots.map(lot=>${trimJourneyOnly}?{...lot,trim:trimEvidence(lot.flowerId,lot.projection.harvestedAt)}:lot):[]});
const journeyFlowers=()=>lots.map(lot=>({id:lot.flowerId,runId:lot.flowerId,varietyCode:'HH2026-001',varietyName:lot.varietyName,quality:12,traits:[],combos:[],stats:{appearance:65,aroma:70,vigor:62,mastery:66,regularity:68,cannabinoids:71},rulesVersion:2,status:lot.flowerStatus,createdAt:lot.projection.harvestedAt,queuedAt:lot.flowerStatus==='queued'?staffNow:null,lockedAt:lot.flowerStatus==='locked'?staffNow:null,burnedAt:null,storage:lot.projection,trim:trimEvidence(lot.flowerId,lot.projection.harvestedAt)}));
let storageMode='known',collectionMode='known',heritageMode='known',staffMode='known',storageDelay=0,allowPlay=false,actionMode='known',careMode=new URLSearchParams(location.search).get('careMode')??'known',careMutationMode='known';
const deferred=[];window.__calls=[];window.__unexpected=[];window.__arenaPulseMode='open';window.__arenaNow=Date.parse('2026-12-26T14:00:00Z');window.__arenaBoardMode='normal';if(${dailyTour}&&new URLSearchParams(location.search).get('dailyEmpty')==='1'){window.__dailyNoCulture=true;window.__arenaPulseMode='deposited';window.__arenaBoardMode='none';}
const cultureWorkSteps=new Set();
const cultureWorkReceipts=new Map();
const pendingWorkQuotes=[];let nextWorkQuoteMode='known';
const zeroWorkBonus={vitality:0,terpenes:0,yieldPercent:0,cannabinoids:0};
const workQuote=(workChoice='auto')=>{
 const game=production.game,day=projectKqStaffSnapshot(staffRaw).calendar.day;
 const used=staffRaw.state.playerWorkDays[String(day)]?.usedHours??0,playerRemainingHours=Number((12-used).toFixed(2));
 const runId=game.campaign.leaderRunId,paid=cultureWorkSteps.has(runId+':'+game.stageIndex);
 const receipt=cultureWorkReceipts.get(runId+':'+game.stageIndex);
 const choices=[{choice:'player',source:'player',employee:null,available:playerRemainingHours>=.5,bonus:zeroWorkBonus,reason:playerRemainingHours>=.5?null:'Temps personnel épuisé.'}];
 if(${cultureRelayOnly}){
  const worker=staffRaw.state.employees[0],task=staffRaw.state.tasks.find(task=>task.id==='relay-culture-task');
  const remainingHours=task.hours-(task.cultureUsedHours??0);
  const employee={id:worker.id,name:worker.name,code:worker.code,portraitCode:worker.portraitCode,level:4,role:worker.role,taskId:task.id,allocatedHours:task.hours,usedHours:task.cultureUsedHours??0,remainingHours};
  choices.push({choice:'employee:'+worker.id,source:'employee',employee,available:remainingHours>=.5,bonus:{vitality:3,terpenes:2,yieldPercent:4,cannabinoids:1},reason:remainingHours>=.5?null:'Budget Culture épuisé.'});
 }
 const selected=receipt?{...receipt,employee:choices.find(choice=>choice.choice===receipt.choice)?.employee??null}:(workChoice==='auto'?choices.find(choice=>choice.source==='employee'&&choice.available)??choices.find(choice=>choice.source==='employee')??choices[0]:choices.find(choice=>choice.choice===workChoice));
 const choice=selected??{source:'blocked',employee:null,bonus:zeroWorkBonus,available:false,reason:'Intervenant indisponible.'};
 return {version:1,runId,stageIndex:game.stageIndex,day,phase:game.phase,source:paid||choice.available?choice.source:'blocked',paid,stepHours:.5,playerRemainingHours,employee:choice.employee,bonus:choice.bonus,reason:choice.reason??null,...(${cultureRelayOnly}?{workChoice,choices:paid||game.phase!=='prepare'?[]:choices}:{})};
};
const transport=createReleveCultureTransport({getState:()=>production,setState:next=>production=next});
const baseResponse=(body,status=200)=>Response.json(body,{status});
const projectSoloSession=payload=>{
 if(scenario.startsWith('culture-carousel-solo')||scenario.startsWith('resume-care'))for(const run of [payload.activeRun,...payload.activeRuns??[]])if(run){
   delete run.state.campaign;
   if(scenario.startsWith('resume-care'))run.state=publicKqIncidentRun(run.state);
 }
 if(scenario.startsWith('resume-care'))payload.serverNow=new Date(production.clock).toISOString();
 return payload;
};
const request=async(input,init={})=>{
 const url=new URL(typeof input==='string'?input:input.url,location.origin),path=url.pathname,method=init.method??'GET',body=init.body?JSON.parse(init.body):null;
 const objectiveOwner=new Headers(init.headers).get('X-Kq-Objective-Owner');
 const guardedRead=method==='GET'&&(path==='/api/arena/placard/storage'||path==='/api/arena/placard/commerce');
 const response=(payload,status=200)=>guardedRead&&objectiveOwner==='journey-local-fixture'
   ?Response.json(payload,{status,headers:{'X-Kq-Objective-Owner':objectiveOwner}}):baseResponse(payload,status);
 if(guardedRead&&objectiveOwner&&objectiveOwner!=='journey-local-fixture')return response({error:'Compte changé'},409);
 window.__calls.push({path,method,body,...(${dailyTour || releaseEntry || cultureBadgesOnly || cultureRelayOnly}?{query:url.search}:{})});
 if(${dailyTour || releaseEntry}&&url.origin!==location.origin){window.__unexpected.push({path,method,status:403});return response({error:'Cible externe interdite dans la recette.'},403);}
 if(method==='GET'&&path==='/api/arena/placard/competition-v8'){
  const owner=new Headers(init.headers).get('X-Kq-Objective-Owner');
  const headers={'X-Kq-Objective-Owner':'journey-local-fixture'};
  if(owner!=='journey-local-fixture')return Response.json({error:'Compte changé'},{status:409,headers});
  if(url.searchParams.get('action')==='pulse'){
   if(window.__arenaPulseMode==='unavailable')return response({error:'État indisponible'},503);
   return Response.json({day:window.__arenaNow>=Date.parse('2026-12-26T20:00:00Z')?'2026-12-27':'2026-12-26',now:window.__arenaNow,total:window.__arenaPulseMode==='deposited'?3:null},{headers});
  }
  if(url.searchParams.get('action')==='board'){
   const day=window.__arenaNow>=Date.parse('2026-12-26T20:00:00Z')?'2026-12-27':'2026-12-26';
   const mode=window.__arenaBoardMode;
   if(mode==='unavailable')return response({error:'Résultats momentanément indisponibles'},503);
   const history=mode==='late'?[{day:'2026-12-26',rank:2,pts:64.5}]:mode==='alone'?[{day:'2026-12-26',rank:null,pts:null}]:mode==='malformed'?[{day:'2026-12-26',rank:2,pts:null}]:mode==='none'?[]:window.__arenaPulseMode==='deposited'?[{day:'2026-12-25',rank:1,pts:100},{day:'2026-12-23',rank:3,pts:30}]:[];
   const home=mode.startsWith('home-'), homeCase=mode.slice(5);
   const priorDay=day==='2026-12-27'?'2026-12-26':'2026-12-25';
   const homeHistory=homeCase==='new'?[]:[{day:priorDay,rank:2,pts:64.5}];
   const homeWeek=homeCase==='new'?[{id:7,rank:1,pts:450}]:[{id:7,rank:1,pts:450},{id:8,rank:2,pts:400},{id:5,rank:3,pts:350}];
   const deposited=window.__arenaPulseMode==='deposited';
   const current=homeCase==='done'?[{id:7,rank:1,pts:100},{id:5,rank:2,pts:50},{id:8,rank:3,pts:0}]:deposited?[{id:5,rank:null,pts:null}]:[];
   return Response.json({day:mode==='stale'?'2026-12-26':day,liveDay:day,now:window.__arenaNow,me:{id:5},history:home?homeHistory:history,encounters:home?homeHistory.map(h=>({day:h.day,id:7})):[],weekly:home?homeWeek:history.filter(h=>h.rank!==null).length?[{id:5,rank:1,pts:history.reduce((sum,h)=>sum+(h.pts??0),0)}]:[],game:homeCase==='resume'?{at:3,over:false}:null,revision:homeCase==='resume'?4:null,entries:deposited?(homeCase==='done'?[{id:5},{id:7},{id:8}]:[{id:5}]):[],rows:current},{headers:mode==='wrong-owner'?{'X-Kq-Objective-Owner':'wrong-owner'}:headers});
  }
 }
 if(${dailyTour || releaseEntry}&&method==='GET'&&path==='/api/arena/placard/commerce'){
  const initial=getKqOperationsCommerce(createKqOperationsLesson('market'));
  if(url.searchParams.get('shop')==='1'&&url.searchParams.get('village')!=='1'){const {prospectedShops,shopPricingVersion,...light}=initial;return response(light);}
  if(window.__worldStep==='contact-only')return response({...initial,revision:initial.revision+2,clients:0,prospectedShops:[{id:'world-shop-fixture',name:'Boutique témoin',city:'Rennes'}]});
  if(${dailyTour}&&window.__worldStep==='zero')return response({...initial,revision:initial.revision+1,clients:0,prospectedShops:[]});
  if(${dailyTour}&&window.__worldStep==='wrong-owner')return Response.json({...initial,revision:initial.revision+9,clients:999,prospectedShops:[]},{headers:{'X-Kq-Objective-Owner':'other-account'}});
  if(${dailyTour}&&window.__worldStep==='unavailable')return response({error:'Lecture indisponible'},503);
  if(${dailyTour}&&window.__worldStep==='more')return response({...initial,revision:initial.revision+3,clients:initial.clients+4,prospectedShops:[{id:'world-shop-fixture',name:'Boutique témoin',city:'Rennes'},{id:'world-shop-fixture-2',name:'Boutique témoin 2',city:'Saint-Malo'},{id:'world-shop-fixture-3',name:'Boutique témoin 3',city:'Brest'}]});
  if(${dailyTour}&&window.__worldStep==='changed')return response({...initial,revision:initial.revision+2,clients:initial.clients+2,prospectedShops:[{id:'world-shop-fixture',name:'Boutique témoin',city:'Rennes'}]});
  return response({...initial,prospectedShops:initial.prospectedShops??[]});
 }
 if(${dailyTour}&&method==='GET'&&path==='/api/arena/rewards'){
  const mode=window.__rankMode==='surprise'?'surprise':'normal';
  const pool=makeRankFixture(mode==='surprise'?11:7,mode,120.5);
  return response({...pool,status:window.__rankMode==='active'?'active':'frozen',endsAt:'2026-12-25T20:00:00Z'});
 }
 if(${dailyTour}&&method==='GET'&&path==='/api/arena/placard/objectives-arena')return response({error:'Historique Arène hors périmètre de la recette locale.'},503);
 if(${dailyTour || releaseEntry}&&method==='GET'&&path==='/api/arena/chanvrier/progress')return response({error:'Palmarès non fourni dans la recette locale.'},503);
 if(method==='GET'&&path==='/api/arena/tutorial')return response({userId:'journey-local-fixture',chanvrier:null});
 if(${financialSupportOnly}&&method==='GET'&&path==='/api/arena/placard/equipment')return response({activeRun:true,cashCents:125000,readyLotCount:3,availableFlowerCount:2,curingFlowerCount:1,ownedCodes:[]});
 if(path==='/api/support'){
  if(scenario==='financial-support-error')return response({error:'Cagnotte indisponible.'},503);
  if(scenario==='financial-support-malformed')return response({});
  return response({...supportSummary,...(scenario==='financial-support-review'?{needsReconciliation:true}:{}),...(scenario==='financial-support-no-goal'?{campaign:{...supportCampaign,goalCents:null}}:{}),...(url.searchParams.has('offset')?{contributions:[{id:'three',pseudonym:'Breton',amountCents:5000,paidAt:'2026-11-10T10:00:00Z'}],nextOffset:null}:{})});
 }
 if(path==='/api/support/profile')return response({pseudonym:'Breton29'});
 if(path==='/api/support/checkout'){
  if(window.__holdSupportCheckout)await new Promise(done=>window.__supportPending.push(done));
  window.__supportState=window.__supportCheckoutState;return response(supportReceipt(body,window.__supportState));
 }
 if(path==='/api/support/status'||path==='/api/support/cancel'){
  const attempt=savedSupport();
  if(!attempt||attempt.id!==body?.id||attempt.token!==body?.token)return response({error:'Fiche introuvable.'},404);
  if(body.orderCode&&body.orderCode!==supportRow.orderCode)return response({error:'Ce retour Viva ne correspond pas à ta fiche de soutien.'},409);
  if(window.__supportStatusFailure)return response({error:'Vérification momentanément indisponible.'},503);
  if(path.endsWith('/cancel'))window.__supportState='cancelled';
  return response(supportReceipt(attempt,window.__supportState));
 }
 if(path==='/api/admin/support'){
  if(method==='POST'){if(body.action==='campaign')Object.assign(supportCampaign,{active:body.active,goalCents:body.goalCents});if(body.action==='fees')Object.assign(supportRow,{feesCents:body.feesCents,feeReference:body.reference,feeUpdatedAt:'2026-11-11T12:00:00Z'});if(body.action==='visibility')supportRow.hidden=body.hidden;return response({ok:true});}
  return response({campaign:supportCampaign,configured:true,configurationError:null,providers:['viva','swiss-bitcoin-pay'],rows:[supportRow,lightningRow],total:2,page:0,totals:{capturedCents:1000,refundedCents:0,feesCents:supportRow.feesCents??0,missingFees:supportRow.feesCents===null?1:0,reviewCount:0}});
 }
 if((scenario==='resume-care-input-order'||reserveOrderScenario)&&method==='GET'&&path.endsWith('/care')){
  return response({cashCents:production.cashCents,inventory:reserveRows(),catalog:[{code:"CARE-ORGANIC-FEED",priceCents:590}]});
 }
 if(reserveOrderScenario&&method==='POST'&&path==='/api/arena/placard/care'){
  if(body.productCode!=='CARE-ORGANIC-FEED'||body.expectedPriceCents!==590||body.quantity!==1||typeof body.requestKey!=='string')return response({error:'Commande inattendue.'},400);
  if(reserveOrderKey===body.requestKey)return response({cashCents:production.cashCents,inventory:reserveRows(),totalPriceCents:590,replayed:true});
  if(reserveOrderKey)return response({error:'Deuxième commande inattendue.'},409);
  reserveOrderKey=body.requestKey; production.cashCents-=590;
  return response({error:'Réponse simulée perdue.'},503);
 }
 if(path.endsWith('/social/player')&&method==='GET')return response({firstName:'Joueur',profile:null});
 if(${checkoutSql}&&path.endsWith('/commerce')&&typeof window.__checkoutSql==='function'){const {status,payload}=await window.__checkoutSql(method,body);return response(payload,status);}
 if(${postharvestChain}&&path.endsWith('/storage')){
  if(method==='GET')return response(postChainStorage());
  if(method==='POST'&&body.action==='transfer-dried'&&body.flowerId===targetId){
    postTransferCalls++;
    if(postTransferCalls===1){postFreeUnits=1000;return response({error:'Le Stockage manque de place. Le lot reste au Séchoir.'},409);}
    if(postFreeUnits<postUnits)return response({error:'Le Stockage manque de place.'},409);
    if(!postTransferred){postFreeUnits-=postUnits;postTransferred={flowerId:targetId,units:postUnits,transferredAt:postNow};}
    return response(postTransferred);
  }
  window.__unexpected.push({path,method,body});return response({error:'Action hors du scénario fictif.'},400);
 }
 if(${postharvestChain}&&method==='GET'&&path.endsWith('/commerce')){
  const commerce=getKqOperationsCommerce(createKqOperationsLesson('market'));
  return response({...commerce,rawLots:postChainStorage().lots.filter(lot=>lot.flowerStatus==='burned').map(lot=>({
    ...commerce.rawLots[0],flowerId:lot.flowerId,varietyName:lot.varietyName,harvestGrams:lot.harvestGrams,juryScore:9,storage:lot.projection,
    options:quoteKqMarketRoutes({juryScore:9,harvestGrams:lot.harvestGrams,equipmentCodes:[]}),
  }))});
 }
 const permittedPlay=allowPlay&&method==='POST'&&(path.endsWith('/runs')||/\\/runs\\/[^/]+\\/actions$/.test(path)||(${cultureBadgesOnly || healthInBedOnly}&&(path.endsWith('/care')||/\\/runs\\/[^/]+\\/cards$/.test(path))));
 if(bedDashboardScenario&&method==='GET'&&path==='/api/arena/placard/runs/'+production.game.campaign.leaderRunId+'/plant'){
  const {cultureCycle,stageIndex,warehouse,plantCare}=production.game;
  return response({serverNow:new Date(production.clock).toISOString(),cycle:cultureCycle,stageIndex,zoneId:warehouse.zoneId,plantCare:plantCare??null});
 }
 if(cutawayWaterScenario && path==='/api/arena/placard/warehouse/care-orders'){
  const [first,second]=production.warehouse.zones;
  const need=(zone,waterPercent,status)=>({zoneId:zone.id,waterPercent,status,activeAreaM2:zone.width*zone.height,
    runId:production.game?.campaign?.members.find(m=>m.zoneId===zone.id)?.runId??'other-run',targetPercent:75,pending:null,nutritionAvailable:0});
  const empty={"WAREHOUSE-NUTRITION-BASE":0,"WAREHOUSE-NUTRITION-SUPPLEMENT":0};
  const base={serverNow:new Date(production.clock).toISOString(),needs:waterRest?[]:[need(first,observedWater,waterExcess?'excess':waterSchedule?'good':'care'),need(second,25,'care')],
   missions:scheduled,operators:[{actorId:'player',name:'Mon personnage'},...(waterNoStaff?[]:[{actorId:'employee:lou',name:'Lou'}])],
   programs:[],network:{cashCents:production.cashCents,lineUnitsOwned:0,lineUnitsAvailable:0,linePriceCents:0,spareInjectors:0,
    nutritionDosesAvailable:0,nutritionStock:empty,nutritionReserved:empty,stations:[],zones:[],cycles:[],history:[]}};
  const scope={headers:{'X-Kq-Warehouse-Care-Account':'journey-local-fixture'}};
  if(method==='GET')return Response.json(base,scope);
  if(waterSchedule&&body.action==='schedule-water'&&body.zoneId===first.id&&body.replacesOrderId===scheduled[0]?.orderId&&body.replacesOrderId&&body.actorId==='player'&&body.intervalDays===3&&body.count===2){
   scheduled=scheduled.map(item=>({...item,orderId:body.requestKey,actorId:body.actorId,plannedAt:new Date(Date.parse(item.plannedAt)+14400000).toISOString()}));
   sessionStorage.setItem(scheduleKey,JSON.stringify(scheduled));return Response.json({...base,missions:scheduled},scope);
  }
  if(waterSchedule&&body.action==='schedule-water'&&body.zoneId===first.id&&body.actorId===(waterNoStaff?'player':'employee:lou')&&body.intervalDays===2&&body.count===2){
   if(scheduled.length) return scheduled[0].orderId===body.requestKey ? Response.json(base,scope) : response({error:'Nouvelle clé inattendue.'},400);
   scheduled=Array.from({length:body.count},(_,i)=>({id:'scheduled-'+i,orderId:body.requestKey,zoneId:first.id,runId:base.needs[0].runId,kind:'water',
    actorId:body.actorId,status:'queued',reason:null,startsAt:null,worksAt:null,endsAt:null,plannedAt:new Date(production.clock+(i+1)*body.intervalDays*14400000).toISOString()}));
   sessionStorage.setItem(scheduleKey,JSON.stringify(scheduled));
   return response({error:'Réponse de confirmation perdue.'},503);
  }
  if(waterSchedule&&body.action==='cancel-water-plan'&&body.zoneId===first.id&&body.orderId===scheduled[0]?.orderId){
   scheduled=scheduled.map(item=>({...item,status:'cancelled'}));sessionStorage.setItem(scheduleKey,JSON.stringify(scheduled));
   return Response.json({...base,missions:scheduled},scope);
  }
  if(body.action==='quote'&&body.kind==='water'&&!waterExcess&&!waterRest&&!waterSchedule&&body.zoneIds.join()===first.id){
   return response({...base,quote:{kind:'water',quoteKey:'cutaway-quote',durationSeconds:120,workHours:.5,inputDoses:0,
    targets:[{zoneId:first.id,accepted:true,reason:null,waterLitres:first.width*first.height,inputDoses:0}]}});
  }
  return response({error:'Commande non prévue par la recette.'},400);
 }
 if(cutawayWaterScenario && path==='/api/arena/placard/warehouse/medium'){
  const first=production.warehouse.zones[0];
  const area=first.width*first.height;
  if(method==='POST'){
   if(!waterRest||body.action!=='bed-water-rest'||body.zoneId!==first.id||body.expectedMinutes!==30*area)return response({error:'Commande de bac inattendue.'},400);
   observedWater+=24;
  }
  const empty={points:0,capacity:4,status:'absent'};
  const bed={...(!waterRest?{pbi:{status:"current",releases:[]}}:{}),area,volumeMl:250000*area,revision:observedWater===34?1:2,cycles:1,covered:false,worms:false,springtails:false,residueUnits:0,careDue:false,feedReadyAt:null,reserve:2,
   colonies:{worms:bedDashboardScenario?{points:3,capacity:4,status:'steady'}:empty,
    springtails:bedDashboardScenario?{points:1,capacity:4,status:'low'}:empty,
    ...(bedDashboardScenario?{observation:{epigeic:'tracked',endogeic:'absent',anecic:'absent',springtails:'tracked',woodlice:'unknown'}}:{}),
    habitat:{water:observedWater,air:0,airIndex:62,airNow:false,pressure:'none',active:!waterRest,dryNow:observedWater<40,
    samples:waterRest?0:1,restSamples:waterRest?1:0,restWaterMinutes:waterRest?30*area:null,pockets:{water:[observedWater,observedWater,observedWater],worms:[0,0,0],springtails:[0,0,0],woodlice:[0,0,0]}}}};
  return Response.json({cashCents:production.cashCents,zones:[{id:first.id,name:first.name,area,running:!waterRest}],inventory:{},rules:{ingredients:{}},
   livingSoil:{beds:{[first.id]:bed},requiredZoneIds:[first.id],compostFree:0,mlPerM2:250000,mulchWorkMinutes:720}},
   {headers:{'X-Kq-Medium-Account':'journey-local-fixture'}});
 }
 if(method!=='GET'&&(${trimJourneyOnly}||${sectionSignsOnly}||staffGuideScenario||staffPlanScenario||(!(method==='PATCH'&&path.endsWith('/warehouse'))&&!permittedPlay))){window.__unexpected.push({path,method,body});return response({error:'Mutation interdite dans cette recette.'},403)}
 if(permittedPlay&&actionMode==='reject')return response({error:'Action refusée dans la recette locale. Aucun changement enregistré.'},409);
 if(permittedPlay&&(actionMode==='pending'||careMutationMode==='pending'&&path.endsWith('/care')))await new Promise(done=>deferred.push(done));
 if(method==='GET'&&path.endsWith('/care')&&careMode==='error')return response({error:'Tarif de soin temporairement indisponible.'},503);
 if(method==='GET'&&path.endsWith('/care')&&careMode==='pending')await new Promise(done=>deferred.push(done));
 if(${cultureBadgesOnly}&&method==='GET'&&path.endsWith('/care')&&['pending-first','malformed','no-price'].includes(careMode)){
  const mode=careMode;if(mode==='pending-first')careMode='known';
  const payload=await(await transport(input,init)).json();
  if(mode==='pending-first')await new Promise(done=>deferred.push(done));
  if(mode==='malformed')delete payload.inventory;if(mode==='no-price')delete payload.basicCarePriceCents;
  return response(payload);
 }
 if(path.endsWith('/work')&&method==='GET'){
  const game=production.game;if(!game)return response({error:'Culture absente'},404);
  const quote=workQuote(url.searchParams.get('workChoice')??'auto'),mode=nextWorkQuoteMode;nextWorkQuoteMode='known';
  if(mode==='pending')await new Promise(done=>pendingWorkQuotes.push(done));
  if(mode==='error')return response({error:'Devis Culture temporairement indisponible.'},503);
  return response(quote);
 }
 if(path.endsWith('/staff')){
  if(staffMode==='pending')await new Promise(done=>deferred.push(done));
  if(staffMode==='error')return response({error:'Personnel temporairement indisponible.'},503);
  return response(projectKqStaffSnapshot(staffRaw));
 }
 if(${juryNavigation} && method==='GET' && scenario.startsWith('next-')){
  if(path.endsWith('/equipment'))return response({...getKqOperationsEquipment(lesson),activeRun:false,readyLotCount:0,availableFlowerCount:0,trimFlowerCount:0,curingFlowerCount:0});
  if(path.endsWith('/flowers'))return response({flowers:[]});
  if(path.endsWith('/storage')){
   const blocked=scenario==='next-dryer';
   return response({...storageSnapshot(),serverNow:postNow,capacity:{...baseStorage.capacity,freeUnits:blocked?500:1000},
    lots:[],dryingTransfers:blocked?[{...postDrying,units:700}]:[]});
  }
 }
 if(path.endsWith('/storage')){
  if(storageDelay==='pending')await new Promise(done=>deferred.push(done));else if(storageDelay)await new Promise(done=>setTimeout(done,storageDelay));
  if(storageMode==='error')return response({error:'Stockage temporairement indisponible.'},503);
  if(storageMode==='malformed')return response({serverNow:baseStorage.serverNow,lots:null});
  const snapshot=storageSnapshot();return response(storageMode==='missing'?{...snapshot,lots:snapshot.lots.filter(lot=>lot.flowerId!==targetId)}:snapshot);
 }
 if(${dailyTour}&&method==='GET'&&path.endsWith('/runs')&&url.searchParams.has('resume')){
  const at=new Date(production.clock).toISOString(), result=projectSoloSession(await (await transport(input,init)).json());
  const dailyCulture=window.__dailyMissing?null:window.__dailyNoCulture?[]:getDailyCulture(result.activeRuns,at)?.map(row=>({...row,eventId:window.__dailyEvent??row.eventId,kind:window.__dailyPhase??row.kind}));
  if(window.__dailySecondCulture&&dailyCulture?.length)dailyCulture.push({...dailyCulture[0],...window.__dailySecondCulture});
  return response({cultureActivity:getKqVillageCultureActivity(result.activeRuns,at),dailyCulture,serverNow:at});
 }
 if(${dailyTour}&&method==='GET'&&path.endsWith('/equipment'))return response({...getKqOperationsEquipment(lesson),activeRun:!window.__dailyNoCulture,readyLotCount:window.__dailyNoCulture?0:1,availableFlowerCount:0,curingFlowerCount:0,trimFlowerCount:0});
 if((bedCareLinkScenario||scenario.startsWith('resume-care-return'))&&method==='GET'&&path.endsWith('/runs')&&url.searchParams.has('resume')){
  const result=projectSoloSession(await (await transport(input,init)).json());
  return response({cultureActivity:getKqVillageCultureActivity(result.activeRuns,new Date(production.clock).toISOString())});
 }
 if((bedCareLinkScenario||scenario.startsWith('resume-care-return'))&&method==='GET'&&path.endsWith('/equipment'))return response({...getKqOperationsEquipment(lesson),activeRun:true,readyLotCount:0,trimFlowerCount:0,availableFlowerCount:0,curingFlowerCount:0});
 if(scenario==='storage-return'&&method==='GET'&&path.endsWith('/equipment'))return response({...getKqOperationsEquipment(lesson),activeRun:false,readyLotCount:0,trimFlowerCount:2,availableFlowerCount:0,curingFlowerCount:0});
 if(path.endsWith('/equipment'))return response({...getKqOperationsEquipment(lesson),...(workdayScenario?{activeRun:false,readyLotCount:0,availableFlowerCount:0,curingFlowerCount:0,trimFlowerCount:0}:{}),...(workshopScenario?{cashCents:production.cashCents}:{}),routePlan:null,strength:null});
 if(${leagueReport}&&method==='GET'&&path.endsWith('/lot-league')){
  const seasons=[{code:'S2',status:'active'},{code:'S1',status:'closed'}];
  const row=(lot,variety,rank,mine,played,wins,pending,lastResult=null)=>({lot,variety,rank,mine,played,wins,losses:played-wins,pending,lastResult});
  const personalWin={outcome:'win',at:'2026-12-06T15:15:00Z'};
  if(url.searchParams.get('saison')==='S1'){
   await new Promise(resolve=>setTimeout(resolve,300));
   return response({season:'S1',status:'closed',lots:2,pending:0,seasons,rows:[
    row('0000ab12','Ancien lot',1,true,1,1,0,personalWin),row('0000ab13','Ancien rival',2,false,1,0,0)]});
  }
  if(scenario==='league-lone')return response({season:'S2',status:'active',lots:1,pending:0,seasons,rows:[{...row('0000ab10','Brume du large',1,true,0,0,0),closedDay:'2026-03-30'}]});
  return response({season:'S2',status:'active',lots:5,pending:3,seasons,rows:[
   row('0000ab20','Côte d’Iroise',1,false,3,3,1),row('0000ab10','Brume du large',2,true,2,1,2,personalWin),
   row('0000ab11','Brume du large',3,true,1,0,1,{outcome:'loss',at:'2026-12-06T14:15:00Z'}),
   row('0000ab21','Sable doré',3,false,1,0,1),row('0000ab22','Lot sans duel',5,false,0,0,1)]});
 }
 if(${trimJourneyOnly}&&method==='GET'&&path.endsWith('/lot-league'))return response({season:null,status:null,seasons:[],rows:[],lots:0,pending:0});
 if(${trimJourneyOnly}&&path.endsWith('/commerce')){
  const commerce=getKqOperationsCommerce(createKqOperationsLesson('market'));
  const model=commerce.rawLots[0];
  return response({...commerce,rawLots:lots.filter(lot=>lot.flowerStatus==='burned').map(lot=>({
   ...model,flowerId:lot.flowerId,varietyName:lot.varietyName,harvestGrams:lot.harvestGrams,juryScore:8,storage:lot.projection,
  }))});
 }
 if(${sectionSignsOnly}&&path.endsWith('/commerce'))return response(getKqOperationsCommerce(createKqOperationsLesson('market')));
 if(${sectionSignsOnly}&&path==='/api/account/missions')return response({missions:[],pendingRewards:[]});
 if(${sectionSignsOnly}&&path==='/api/arena/placard/treasury'){
  const to=new Date(production.clock).toISOString(),from=new Date(production.clock-3600000).toISOString();
  const balances={cash:production.cashCents,opening_equity:-production.cashCents};
  return response({version:1,serverNow:to,startedAt:from,businessStartedAt:from,period:{key:'current',from,to},
   openingBalances:balances,closingBalances:balances,series:[],journal:{items:[],total:0,offset:0,limit:25},
   checks:{walletCashCents:production.cashCents,vatReserveCents:0,savingsCents:0,labDebtCents:0,energyDebtCents:0,vatDebtCents:0}});
 }

 if(workdayScenario&&path.endsWith('/commerce'))return response({});
 if((scenario==='resume-care-input-order'||reserveOrderScenario||scenario==='resume-care-two-foci'||sowingTarget) && method==='GET' && path==='/api/arena/placard/warehouse/care-orders'){
  const zero={"WAREHOUSE-NUTRITION-BASE":0,"WAREHOUSE-NUTRITION-SUPPLEMENT":0};
  return response({serverNow:new Date(production.clock).toISOString(),needs:[],missions:[],programs:[],
   network:{cashCents:production.cashCents,lineUnitsOwned:0,lineUnitsAvailable:0,linePriceCents:0,spareInjectors:0,
    nutritionDosesAvailable:0,nutritionStock:zero,nutritionReserved:zero,stations:[],zones:[],cycles:[],history:[]}});
 }
 if(scenario.startsWith('resume-care') && !cutawayWaterScenario && method==='GET' && path==='/api/arena/placard/warehouse/medium')
  return response({cashCents:production.cashCents,zones:[],inventory:{},lots:[],rules:{ingredients:{},recipes:{}},livingSoil:{beds:{}}});
 if((scenario.startsWith('resume-care') || scenario==='zone-settings-old-bed' || staffPlanScenario || ${trimJourneyOnly}) && method==='GET' && path==='/api/arena/placard/warehouse/care-orders')return response({serverNow:new Date(production.clock).toISOString(),needs:[],missions:[],programs:[],...(${zoneHealthOnly || inputOrderOnly}?{network:{stations:[],zones:[],cycles:[],history:[],nutritionStock:{'WAREHOUSE-NUTRITION-BASE':0,'WAREHOUSE-NUTRITION-SUPPLEMENT':0},nutritionReserved:{'WAREHOUSE-NUTRITION-BASE':0,'WAREHOUSE-NUTRITION-SUPPLEMENT':0}}}:{})});
 if(scenario==='zone-settings-old-bed' && method==='GET' && path==='/api/arena/placard/warehouse/medium')return response({cashCents:production.cashCents,zones:[],inventory:{},rules:{ingredients:{}},livingSoil:{beds:{}}});
 if(path.endsWith('/contracts'))return response({error:'Contrats hors périmètre de cette recette.'},404);
 if((${financialSupportOnly}||${guideOnly})&&path.endsWith('/commerce'))return response({error:'Finances hors périmètre de cette recette.'},503);
 if(path.endsWith('/bootstrap')){
  if(collectionMode==='pending')await new Promise(done=>deferred.push(done));
  if(collectionMode==='error')return response({error:'Collection temporairement indisponible.'},503);
  const payload=await(await transport(input,init)).json();
  if(payload.playerSession)projectSoloSession(payload.playerSession);
  if(scenario.startsWith('harvest-restart')&&payload.playerSession){
   const lost=['harvest-restart-empty','harvest-restart-dead'].includes(scenario);
   payload.playerSession.flowers=lost?[]:payload.playerSession.flowers.map(flower=>({...flower,quality:scenario==='harvest-restart-healthy'?14:4}));
  }
  if(${trimJourneyOnly}&&payload.playerSession)payload.playerSession={...payload.playerSession,flowers:journeyFlowers()};
  if(heritageMode==='empty')payload.heritage.cards=[];
  return response(payload);
 }
 if(path.endsWith('/warehouse')){
  const received=await transport(input,init),payload=await received.json();
  if(${cycleAlertFocusOnly} && scenario==='resume-care-dice' && method==='GET') {
   payload.serverNow=new Date(production.clock).toISOString();
   payload.businessStartedAt=new Date(production.clock-86400000).toISOString();
   for(const run of payload.activeRuns??[]) { delete run.campaignId; delete run.leaderRunId; run.cultureCycle=production.game.cultureCycle; }
  }
  if(sowingTarget&&method==='PATCH'&&received.ok){
   sessionStorage.setItem('kq-test-sowing-target',JSON.stringify(production));
   payload.receipt={requestKey:body.requestKey,revision:payload.revision,investmentCents:0,creditUsedCents:0,chargedCents:0,replayed:false};
  }
  if(${zoneHealthOnly || inputOrderOnly || careFocusOnly || cutawayWaterOnly} && (scenario.startsWith('resume-care') || scenario==='zone-settings-old-bed')) {
   for(const run of payload.activeRuns??[]){delete run.campaignId;delete run.leaderRunId;
    if(bedDashboardScenario&&run.zoneId===production.game?.warehouse?.zoneId&&isKqCultureCycle(production.game.cultureCycle))run.cultureCycle=production.game.cultureCycle;}
   const support=scenario==='zone-settings-old-bed'?"SIM-SUBSTRATE-02":"SIM-SUBSTRATE-01";
   for(const [i,zone] of (payload.state?.zones??[]).entries())zone.optionCodes=[...(zone.optionCodes??[]).filter(code=>!code.startsWith("SIM-SUBSTRATE-")),(bedCareLinkScenario&&i===1||carePotScenario)?"SIM-SUBSTRATE-03":support];
  }
  if(${juryNavigation} && scenario==='next-bed' && method==='GET'){
   const zone=payload.state.zones[0];
   zone.optionCodes=[...(zone.optionCodes??[]).filter(code=>!code.startsWith('SIM-SUBSTRATE-')),'SIM-SUBSTRATE-01'];
   window.__expectedBed=zone.id;
   payload.activeRuns=[];payload.activeRun=false;
  }
  return response(storageScenario?{...payload,stockGrams:lots.reduce((sum,lot)=>sum+lot.harvestGrams,0),storageReservedGrams:0}:payload,received.status);
 }
 if(reserveOrderScenario&&method==='GET'&&path==='/api/arena/placard/warehouse/preparations'){
  const never={completedAt:null,expiresAt:null,pending:null};
  return response({cashCents:production.cashCents,serverNow:new Date(production.clock).toISOString(),
   items:[{code:'CARE-ORGANIC-FEED',kind:'consumable',name:'Apport organique',availableQuantity:reserveOrderArrived?1:0,
    reservedQuantity:0,packPriceCents:590,chargesPerPack:100,...(reserveOrderKey&&!reserveOrderArrived?{deliveryAt:reserveDeliveryAt}:{})}],
   programs:[],coverage:[],runs:[],cleaning:{vacuum:never,mop:never}});
 }
 if((scenario.startsWith('harvest-restart')||scenario==='resume-care-input-order')&&method==='GET'&&path==='/api/arena/placard/warehouse/preparations'){
  const never={completedAt:null,expiresAt:null,pending:null};
  return response({cashCents:production.cashCents,serverNow:new Date(production.clock).toISOString(),
   quoteKey:'local-harvest-restart',entranceAirlock:false,items:[],programs:[],coverage:[],runs:[],cleaning:{vacuum:never,mop:never}});
 }
 if(${dailyTour}&&method==='GET'&&path==='/api/arena/placard/warehouse/preparations')return response({error:'Préparations non fournies dans la recette locale.'},503);
 if((staffPlanScenario||${cultureCarouselOnly}||${trimJourneyOnly}||${zoneHealthOnly || inputOrderOnly || careFocusOnly || sowingTargetOnly || cutawayWaterOnly || diceResultOnly})&&method==='GET'&&path==='/api/arena/placard/warehouse/preparations'){
  const never={completedAt:null,expiresAt:null,pending:null};
  return response({cashCents:production.cashCents,serverNow:new Date(production.clock).toISOString(),items:[],programs:[],coverage:[],runs:[],cleaning:{vacuum:never,mop:never}});
 }
 if(scenario.startsWith('harvest-restart')&&method==='GET'&&(path.endsWith('/runs')||path.endsWith('/session'))){
  const read=await transport(input,init), payload=await read.json();
  const run=payload.activeRun;
  if(run){
   const warehouse=run.state.campaign.members[0].warehouse;
   const healthy=scenario==='harvest-restart-healthy';
   const empty=scenario==='harvest-restart-empty';
   const dead=scenario==='harvest-restart-dead';
   run.state={...run.state,warehouse,campaign:undefined,cultureDead:dead||undefined,
     harvestGrams:empty||dead?0:healthy?90:20,quality:healthy?14:4,history:[]};
   payload.flowers=empty||dead?[]:payload.flowers.map(flower=>({...flower,quality:run.state.quality}));
  }
  if(!url.searchParams.get('runId'))return response({...payload,activeRun:null,activeRuns:[]});
  return response(payload,read.status);
 }
 if(path.endsWith('/flowers')&&storageScenario)return response({flowers:${trimJourneyOnly}?journeyFlowers():[]});
 if(${collectionNavigation}&&path==='/api/arena/placard/collection')return response({collection:{cards:[{code:'BOTTE-032',ownedCopies:1},{code:'BOTTE-003',ownedCopies:2},{code:'BOTTE-005',ownedCopies:1}]}});
 if(path==='/api/account/collection')return response({pages:[{slots:[]}]});
 if(path.endsWith('/boosters'))return response({collectionActive:true,costPerPack:100,spendablePoints:0,availableEntitlements:[],welcomeClaimed:${capitainerieNavigation || collectionNavigation}});
 if(path.endsWith('/missions'))return (${guideCompletionOnly} || ${sectionSignsOnly})?response({collectionActive:true,missions:[]}):response({error:'Aucune mission utilisée par cette recette.'},503);
 const workKey=production.game?production.game.campaign.leaderRunId+':'+production.game.stageIndex:null;
 const rollWork=permittedPlay&&body?.action==='roll'&&${cultureRelayOnly}?workQuote(body.workChoice??'auto'):null;
 if(rollWork&&(rollWork.source==='blocked'||body.expectedStageIndex!==production.game.stageIndex))return response({error:'Intervenant indisponible ou étape modifiée.'},409);
 const received=await transport(input,init);
 if(${trimJourneyOnly}&&method==='GET'&&(path.endsWith('/session')||path.endsWith('/runs')))return response({...await received.json(),flowers:journeyFlowers()},received.status);
 if(${cultureBadgesOnly}&&permittedPlay&&path.endsWith('/care')&&careMutationMode==='lost'&&received.ok){careMutationMode='known';throw Error('Réponse de soin interrompue après validation locale.');}
 if((scenario.startsWith('culture-carousel-solo')||scenario.startsWith('resume-care'))&&method==='GET'&&(/\\/(session|runs)$/.test(path)))return response(projectSoloSession(await received.json()),received.status);
 if(permittedPlay&&received.ok&&body?.action==='roll'&&workKey&&!cultureWorkSteps.has(workKey)){
  cultureWorkSteps.add(workKey);
  if(rollWork?.source==='employee')staffRaw.state.tasks.find(task=>task.id===rollWork.employee.taskId).cultureUsedHours+=.5;
  else{const day=projectKqStaffSnapshot(staffRaw).calendar.day;const used=staffRaw.state.playerWorkDays[String(day)]?.usedHours??0;staffRaw.state.playerWorkDays[String(day)]={usedHours:used+.5}}
  if(rollWork)cultureWorkReceipts.set(workKey,{choice:rollWork.source==='player'?'player':'employee:'+rollWork.employee.id,source:rollWork.source,employee:rollWork.employee,bonus:rollWork.bonus,available:true});
 }
 if(!received.ok)window.__unexpected.push({path,method,status:received.status});return received;
};
const originalFetch=window.fetch.bind(window);window.fetch=(input,init)=>new URL(typeof input==='string'?input:input.url,location.origin).pathname.startsWith('/api/')?request(input,init):originalFetch(input,init);
const api=createKqTutorialApi(request,{nativeWarehouse:true});api.isTutorial=false;
window.__fixture=()=>structuredClone({scenario,initial,production,lots,storageMode,collectionMode,heritageMode,staffRaw,...(${trimJourneyOnly}?{flowers:journeyFlowers(),storage:storageSnapshot(),trimEvidenceMode}:{}),...(${cultureRelayOnly}?{workReceipts:[...cultureWorkReceipts.values()],pendingWorkQuotes:pendingWorkQuotes.length}:{})});
window.__control={arenaMode:mode=>{window.__arenaPulseMode=mode;api.notify("arena:progress-updated");},allowPlay:value=>allowPlay=value,storageLot:(id,patch)=>Object.assign(lots.find(lot=>lot.flowerId===id).projection,patch),storage:mode=>storageMode=mode,storageDelay:value=>storageDelay=value,collection:mode=>collectionMode=mode,heritage:mode=>heritageMode=mode,staff:mode=>staffMode=mode,removeCopies:code=>{production.supportInventory[code]=0},launch:()=>act({type:'launch'}),resolve:()=>{storageDelay=0;collectionMode='known';if(staffMode==='pending')staffMode='known';deferred.splice(0).forEach(done=>done())},notify:name=>api.notify(name)};
window.__control.workHours=remaining=>{const day=projectKqStaffSnapshot(staffRaw).calendar.day;staffRaw.state.playerWorkDays[String(day)]={usedHours:12-remaining};api.notify('kq:staff-updated')};
window.__control.employeeWorkHours=remaining=>{const task=staffRaw.state.tasks.find(task=>task.id==='relay-culture-task');task.cultureUsedHours=task.hours-remaining;api.notify('kq:staff-updated')};
window.__control.workQuoteMode=mode=>nextWorkQuoteMode=mode;
window.__control.releaseWorkQuotes=()=>pendingWorkQuotes.splice(0).forEach(done=>done());
if(scenario==='resume-care-two-foci')window.__control.closeObservation=id=>{
 production.game.incidentSimulation.incidents=production.game.incidentSimulation.incidents.map(item=>item.id===id?{...item,pressure:0}:item);
};
if(reserveOrderScenario)window.__control.receiveCareOrder=()=>{reserveOrderArrived=true;};
window.__control.actionMode=value=>actionMode=value;window.__control.careMode=value=>careMode=value;
window.__control.careMutationMode=value=>careMutationMode=value;
window.__control.nextWorkday=()=>{staffRaw.serverNow=projectKqStaffSnapshot(staffRaw).calendar.nextDayAt;api.notify('kq:staff-updated')};
window.__control.trim=(id,stage)=>{
 const lot=staffRaw.context.trimLots.find(lot=>lot.flowerId===id);
 staffRaw.state.tasks=[];
 if(stage==='absent')staffRaw.context.trimLots=staffRaw.context.trimLots.filter(lot=>lot.flowerId!==id);
 else if(lot){lot.completedAt=stage==='complete'?staffRaw.serverNow:null;lot.completedWork=stage==='complete'?lot.requiredWork:stage==='partial'?2:0;
  lot.completedGrams=lot.completedWork/lot.requiredWork*lot.totalGrams;
  if(${trimJourneyOnly})lot.mode=lot.completedWork>0?'manual':null;
  if(${sharedTrimOnly}){if(stage==='queued'||stage==='running')staffRaw.state.tasks=[{id:'fixture-shared-trim',employeeId:'player',kind:'trim',skill:'processing',hours:1,startedAt:new Date(Date.parse(staffRaw.serverNow)+(stage==='queued'?300000:-300000)).toISOString(),completesAt:new Date(Date.parse(staffRaw.serverNow)+600000).toISOString(),day:1,status:'running',trainingCostCents:0,skillLevel:1,trimMode:'manual',trimQueue:true,trimRateGramsPerHour:60,trimProgressAt:staffRaw.serverNow,trimGrams:stage==='running'?30:0,trimContributions:stage==='running'?[{flowerId:id,grams:30}]:[],trimQualityDelta:1}];api.notify('kq:staff-updated');return}
  if(stage==='queued'||stage==='running')staffRaw.state.tasks=[{id:'fixture-trim-task',employeeId:'player',kind:'trim',skill:'processing',hours:1,startedAt:new Date(Date.parse(staffRaw.serverNow)+(stage==='queued'?1800000:0)).toISOString(),completesAt:new Date(Date.parse(staffRaw.serverNow)+3600000).toISOString(),day:1,status:'running',targetId:id,trainingCostCents:0,skillLevel:1,trimMode:'manual',trimWork:1,trimQualityDelta:1}];
 }api.notify('kq:staff-updated');if(${trimJourneyOnly}){api.notify('kq:storage-updated');api.notify('arena:progress-updated')}
};
if(${trimJourneyOnly}){
 window.__control.trimEvidence=mode=>{trimEvidenceMode=mode;api.notify('kq:storage-updated');api.notify('arena:progress-updated')};
 const trimCase=new URLSearchParams(location.search).get('trimCase')??'required';
 if(['partial','ready'].includes(trimCase))window.__control.trim(targetId,trimCase==='ready'?'complete':'partial');
 if(trimCase==='legacy')window.__control.trim(targetId,'absent');
 if(['unknown','malformed'].includes(trimCase))trimEvidenceMode=trimCase;
 if(trimCase.startsWith('curing')){Object.assign(lots.find(lot=>lot.flowerId===targetId).projection,{stage:'curing',progressPercent:50,readyAt:new Date(Date.parse(staffNow)+3600000).toISOString()});if(trimCase==='curing-ready')window.__control.trim(targetId,'complete')}
 if(['queued','locked'].includes(trimCase))lots.find(lot=>lot.flowerId===targetId).flowerStatus=trimCase;
 if(trimCase==='sale')for(const lot of lots)lot.flowerStatus='burned';
}
if(${financialSupportOnly})api.isTutorial=scenario==='financial-support-tutorial';
const fixtureRoot=createRoot(document.getElementById('root'));
const renderFixture=ownerId=>fixtureRoot.render(<KqTutorialApiProvider api={api}>{!${financialSupportOnly}&&<aside className="fixture-tools"><strong>Démo locale · retrouver sa préparation et sa récolte</strong><p>Choix, plan et lots fictifs en mémoire. Aucun compte réel.</p><label>Parcours <select value={scenario} onChange={event=>location.href='/?scenario='+event.target.value}>{['preparation','storage','storage-overflow'].map(value=><option key={value}>{value}</option>)}</select></label></aside>}{${releaseEntry}?<KqLanguageScope><PlacardPlayerShell draftOwnerId={ownerId} initialGuideOpen={scenario==='financial-support-tutorial'}/></KqLanguageScope>:<PlacardPlayerShell draftOwnerId={ownerId} initialGuideOpen={scenario==='financial-support-tutorial'}/>}</KqTutorialApiProvider>);
window.__control.owner=renderFixture;
const returnQuery=new URLSearchParams(location.search);
if(location.pathname==='/soutenir/retour')fixtureRoot.render(<main style={{maxWidth:800,margin:'auto',padding:12}}><SupportPaymentReturn transactionId={returnQuery.get('t')??undefined} supportId={returnQuery.get('support')??undefined} orderCode={returnQuery.get('s')??undefined}/></main>);
else if(scenario==='financial-support-admin')fixtureRoot.render(<main style={{maxWidth:1000,margin:'auto',padding:12}}><AdminSupportPanel/></main>);
else if(location.pathname==='/soutenir')fixtureRoot.render(<main style={{maxWidth:800,margin:'auto',padding:12}}><KqFinancialSupport standalone/></main>);
else renderFixture('journey-local-fixture');
`;
const modules = {
  ...((dailyTour || releaseEntry || loicFirstMinutes) ? { 'arena-release-entry': `import React from 'react';import{createRoot}from'react-dom/client';
    import'/src/app/globals.css';import'/src/components/placard/kq-estran.css';
    import{ContestArenaHub}from'/src/components/contest/ContestArenaHub';
    createRoot(document.getElementById('root')).render(<ContestArenaHub activitiesLocked={false} notebookOpen={true} gameOpen={true} publicBeta={true}/>);` } : {}),
  entry: loic || prizeDelivery ? await readFile(resolve(root, prizeDelivery ? 'scripts/fixtures/arena-prize-delivery.jsx' : 'scripts/fixtures/loic-journey.jsx'), 'utf8') : entry,
  ...(financialSupportOnly ? { 'support-audit-scene': 'export { _roots as fiberRoots } from "@react-three/fiber"; export { Vector3 } from "three";' } : {}),
  'warehouse-assets': `export default ${await readFile(resolve(fixturePublic, 'placard/warehouse-v2/manifest.json'), 'utf8')};`,
  'next/image': `import React from'react';export default function Image({src,fill,priority,preload,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return <img {...props} src={typeof src==='string'?src:src.src} style={{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}}/>}`,
  'next/link': `import React from'react';export const useLinkStatus=()=>({pending:false});export default function Link({prefetch,scroll,replace,onNavigate,...props}){return <a {...props} onClick={event=>{props.onClick?.(event);if(${trimJourneyOnly}&&!event.defaultPrevented&&event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){const url=new URL(props.href,location.href);if(url.origin===location.origin){event.preventDefault();history.pushState({},'',url.pathname+url.search+url.hash);window.dispatchEvent(new Event('kq:placard-location'))}}}}/>}`,
  'next/navigation': `export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push:()=>{},replace:()=>{},refresh:()=>{}});`,
  'next/dynamic': `import React from'react';export default function dynamic(loader,options={}){const C=React.lazy(()=>loader().then(m=>({default:m.default||m})));return props=><React.Suspense fallback={options.loading?<options.loading/>:null}><C {...props}/></React.Suspense>}`,
  '@/components/cookies/CookieConsentProvider': `export const useCookieConsent=()=>({showBanner:false,consent:null,hasConsent:()=>false});`,
  '@/context/CartContext': `export const useCart=()=>({user:{id:'00000000-0000-4000-8000-000000000099'},isAuthenticated:true,authLoading:false,refreshSession:async()=>{}});`,
};
const fonts = `@font-face{font-family:Display;src:url('/src/app/fonts/BarlowCondensed-Latin-Black.woff2');font-weight:900}@font-face{font-family:Body;src:url('/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2');font-weight:300 700}:root{--font-display:Display;--font-body:Body;--font-sans:Body}body{margin:0;background:#fff1d6}.fixture-tools{padding:12px 18px;font:12px Body;background:#182b24;color:#fff1d6}.fixture-tools p{margin:5px 0}.fixture-tools select{max-width:100%;margin-left:8px;color:#182b24}`;
const server = await createServer({ root, configFile: false, envDir: false, cacheDir: resolve(output, 'vite-cache', loicZoneChoice ? 'loic-zone-choice' : reportName), publicDir: fixturePublic,
  define: { "process.env.KQ_FIRST_MINUTES_FIXTURE": JSON.stringify(loicFirstMinutes), "process.env.NEXT_PUBLIC_KQ_ROOM_EQUIPMENT_PREVIEW": loic ? "undefined" : JSON.stringify("0") },
  optimizeDeps: { ...(dailyTour || releaseEntry || storageOnly || loic || postharvestChain || checkoutSql ? { noDiscovery: true } : {}), include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'lucide-react', '@vercel/analytics/react',
    'cannon-es', 'three', '@react-three/fiber', 'three/addons/utils/BufferGeometryUtils.js', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/controls/OrbitControls.js',
    ...(loicWelcome ? ['gsap'] : [])] },
  resolve: { alias: { '@': resolve(root, 'src') }, dedupe: ['react', 'react-dom'] }, css: { postcss: { plugins: [tailwindcss({ base: root })] } },
  plugins: [{ name: 'journey-continuity-audit', enforce: 'pre', resolveId(id) { if (/\/CookieConsentProvider(?:\.tsx)?$/.test(id.replaceAll('\\', '/'))) return '\0@/components/cookies/CookieConsentProvider'; if (/\/src\/context\/CartContext(?:\.tsx)?$/.test(id.replaceAll('\\', '/'))) return '\0@/context/CartContext'; if (id.endsWith('/public/placard/warehouse-v2/manifest.json')) return '\0warehouse-assets'; if (id in modules) return '\0' + id; },
    async load(id) { if (id.startsWith('\0') && modules[id.slice(1)]) return (await transformWithOxc(modules[id.slice(1)], id + '.tsx', { lang: 'tsx', jsx: { runtime: 'automatic' } })).code; },
    configureServer(vite) { vite.middlewares.use((req, res, next) => { if (req.url?.startsWith('/api/')) { res.statusCode = 403; res.end('Real API disabled'); return; } if (!['/', '/arene', '/arene/lots', '/arene/placard', '/soutenir', '/soutenir/retour'].includes(req.url?.split('?')[0])) return next(); res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>Démo locale du Quartier</title><style>${fonts}</style><div id="root"></div><script type="module" src="/@id/__x00__${(dailyTour || releaseEntry || loicFirstMinutes) && req.url?.split('?')[0] === '/arene' ? 'arena-release-entry' : 'entry'}"></script></html>`); }); },
  }], server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null },
});
const results = [], errors = [], forbiddenRequests = [];
const supportRoundTrips = [];
let supportRedirect;
function mockSupportRedirect(provider, contributionId) {
  const query = new URLSearchParams({ scenario: 'financial-support-return-redirect' });
  if (provider === 'viva') { query.set('t', supportVivaTransaction); query.set('s', '987654321012345678'); }
  else query.set('support', contributionId);
  supportRedirect = { provider, url: supportCheckoutUrls[provider], redirect: `${origin}/soutenir/retour?${query}` };
}
let browser, page;
await mkdir(output, { recursive: true }); await server.listen();
origin = 'http://127.0.0.1:' + server.httpServer.address().port;
if ((dailyTour || releaseEntry || checkoutSql || postharvestChain || loic || prizeDelivery || returningVisit || leagueReport || harvestRestart) && !preview) {
  try {
    browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || Launcher.getInstallations()[0], headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', ...(['local', 'manual'].includes(process.env.KQ_FIRST_SALE_HANDOFF) ? ['--disable-webgl'] : ['--enable-unsafe-swiftshader'])] });
    if (dailyTour && process.env.KQ_ARENA_HOME_ONLY==='1') await (await import('./audit-kq-arena-home.mjs')).auditArenaHome({ origin, output, browser, root });
    else if (dailyTour) await (await import('./audit-kq-daily-tour.mjs')).auditDailyTour({ origin, output, browser, root });
    else if (collectionNavigation) await (await import('./audit-kq-collection-navigation.mjs')).auditCollectionNavigation({ origin, browser, root });
    else if (capitainerieNavigation) await (await import('./audit-kq-capitainerie-navigation.mjs')).auditCapitainerieNavigation({ origin, output, browser, root });
    else if (juryNavigation) await (await import('./audit-kq-jury-navigation.mjs')).auditJuryNavigation({ origin, output, browser, targetId });
    else if (releaseEntry) await (await import('./audit-kq-mobile-release-entry.mjs')).auditMobileReleaseEntry({ origin, output, browser, root });
    else if (checkoutSql) await (await import('./audit-placard-checkout-sql.mjs')).auditCheckoutSql({ origin, output, browser });
    else if (postharvestChain) await (await import('./audit-placard-postharvest-chain.mjs')).auditPostharvestChain({ origin, output, browser, targetId, decoyId });
    else if (harvestRestart) await (await import('./audit-harvest-restart.mjs')).auditHarvestRestart({ origin, output, browser });
    else if (leagueReport) await (await import('./audit-league-report.mjs')).auditLeagueReport({ origin, output, browser });
    else if (returningVisit) await (await import('./audit-returning-visit.mjs')).auditReturningVisit({ origin, output, browser, targetId, decoyId });
    else if (prizeDelivery) await (await import('./audit-arena-prize-delivery.mjs')).auditArenaPrizeDelivery({ origin, output, browser });
    else if (loicFirstMinutes) await (await import('./audit-kq-first-minutes.mjs')).auditFirstMinutes({ origin, output, browser, root });
    else if (loicCleaning) await (await import('./audit-loic-cleaning.mjs')).auditLoicCleaning({ origin, output, browser });
    else if (loicZoneChoice) await (await import('./audit-loic-journey.mjs')).auditLoicZoneChoice({ origin, output, browser });
    else await (await import('./audit-loic-journey.mjs')).auditLoicJourney({ origin, output, browser, welcomeOnly: loicWelcome });
  } finally { await browser?.close(); await server.close(); }
} else if (preview) {
  console.log(`Local journey continuity demo: ${origin} (PID ${process.pid}). In-memory data only.`);
  await new Promise(resolveStop => { const stop = () => { void server.close().then(resolveStop); }; process.once('SIGINT', stop); process.once('SIGTERM', stop); });
} else try {
  browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || Launcher.getInstallations()[0], headless: true, args: ['--no-sandbox', financialSupportOnly || inputOrderOnly ? '--enable-unsafe-swiftshader' : '--disable-gpu'] });
  page = await browser.newPage(); page.setDefaultTimeout(financialSupportOnly ? 60000 : 30000); page.setDefaultNavigationTimeout(120000);
  page.on('pageerror', error => errors.push(error.message));
  await page.setRequestInterception(true);
  page.on('request', request => {
    const url = new URL(request.url());
    if (['data:', 'blob:'].includes(url.protocol)) return void request.continue();
    if (financialSupportOnly && request.isNavigationRequest() && request.url() === supportRedirect?.url) {
      const { provider, redirect } = supportRedirect; supportRedirect = undefined;
      supportRoundTrips.push(provider);
      return void request.respond({ status: 302, headers: { location: redirect, 'cache-control': 'no-store' } });
    }
    if (url.origin !== origin || url.pathname.startsWith('/api/')) { forbiddenRequests.push(request.url()); return void request.abort(); }
    void request.continue();
  });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  const keyClick = async selector => { await page.waitForSelector(selector, { visible: true }); await page.focus(selector); await page.keyboard.press('Enter'); };
  async function button(label, scope = 'body') { const match = await page.waitForFunction((label, scope) => [...document.querySelectorAll(scope + ' button')].find(node => node.textContent.trim() === label && !node.disabled && node.getClientRects().length), {}, label, scope); await match.asElement().focus(); await page.keyboard.press('Enter'); await match.dispose(); }
  const fixture = () => page.evaluate(() => window.__fixture());
  const rememberedDeck = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('lcb:culture-preparation:v1:journey-local-fixture')).deckCodes.sort());
  const mutations = () => page.evaluate(() => window.__calls.filter(call => call.method !== 'GET'));
  async function load(scenario, width = 390, query = '') {
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }).catch(() => {});
    // Switching touch emulation reloads the document. Discard the previous 3D scene first.
    if(scheduleWaterOnly&&width===1280)await page.goto('about:blank');
    const landscape = (workPlanOnly || diceResultOnly || cutawayWaterOnly || zoneHealthOnly || resumeCareOnly || sectionSignsOnly || sowingTargetOnly || careFocusOnly) && (width === 844 || width === 667);
    await page.setViewport({ width, height: landscape ? width === 667 ? 375 : 390 : width === 320 ? (bedDashboardOnly ? 640 : 720) : width === 390 ? 844 : 1000, ...(landscape || ((workPlanOnly || diceResultOnly || cutawayWaterOnly || financialSupportOnly || zoneHealthOnly || resumeCareOnly || trimJourneyOnly || sectionSignsOnly || sowingTargetOnly || careFocusOnly) && width <= 390) ? { isMobile: true, hasTouch: true, isLandscape: landscape } : {}) });
    const navigation = diceResultOnly || cutawayWaterOnly || cultureBadgesOnly || financialSupportOnly || sectionSignsOnly || zoneHealthOnly || inputOrderOnly || sowingTargetOnly || careFocusOnly ? { waitUntil: 'domcontentloaded', timeout: 360000 } : { waitUntil: 'networkidle0' };
    const path = scenario.startsWith('financial-support-return') ? '/soutenir/retour' : scenario === 'financial-support-standalone' ? '/soutenir' : guideOnly || financialSupportOnly || scenario==='resume-care-water-link' ? '/arene/placard' : '/';
    await page.goto(`${origin}${path}?scenario=${scenario}${query ? '&' + query : ''}`, navigation); await page.evaluate(() => document.fonts.ready);
  }
  async function layout() { assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'No horizontal page overflow'); }
  const settled = () => page.waitForFunction(() => !document.querySelector('[data-placard-view] > [role="status"]'));
  async function screenshot(name) { if (process.env.KQ_SKIP_JOURNEY_CAPTURES === '1') return; await settled(); await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))); await page.screenshot({ path: resolve(output, name + '.png'), fullPage: false }); }
  async function visibleBelowHeader(selector) {
    await settled();
    const position = await page.$eval(selector, node => ({ top: node.getBoundingClientRect().top, headerBottom: document.querySelector('#placard-content > header').getBoundingClientRect().bottom }));
    assert(position.top >= position.headerBottom + 8, `Focused target must clear sticky header: ${JSON.stringify(position)}`);
  }
  const cards = '[data-setup-choice="cards"]', heritage = '[data-setup-choice="heritage"]';
  async function openChoice(selector) { if (!await page.$eval(selector, node => node.open)) await keyClick(selector + ' > summary'); }
  const deck = () => page.$eval('[data-preparation-deck]', node => node.dataset.preparationDeck.split(',').filter(Boolean).sort());
  async function prepare({ empty = false, noHeritage = false } = {}) {
    await page.waitForSelector('[data-culture-preparation]'); await openChoice(cards);
    await button('Retirer les cartes', cards);
    if (!empty) for (const code of ['BOTTE-005', 'BOTTE-005', 'BOTTE-024', 'BOTTE-003']) await keyClick(`${cards} [data-card-code="${code}"] button[aria-label^="Ajouter"]`);
    const selected = await deck(); await keyClick(`${cards} [data-culture-keep-choice]`);
    await openChoice(heritage);
    if (noHeritage) await button('Sans Héritage', heritage);
    else await keyClick(`${heritage} button[aria-label^="Équiper"]:not([disabled])`);
    const heritageText = await page.$eval(heritage + ' > summary strong', node => node.textContent);
    await keyClick(`${heritage} [data-culture-keep-choice]`);
    return { selected, heritageText };
  }
  async function openPlan() {
    await keyClick('[data-preparation-edit-plan]'); await page.waitForSelector('[data-warehouse-v4]', { visible: true });
    await page.waitForSelector('[data-warehouse-map]'); assert.equal(new URL(page.url()).searchParams.get('from'), 'game');
    assert.equal((await mutations()).length, 0, 'Opening the plan does not launch a culture or buy equipment');
  }
  async function assertPreparation(expected, campaign = true) {
    await page.waitForSelector('[data-culture-preparation]', { visible: true });
    if (campaign) assert.equal(new URL(page.url()).searchParams.get('campaign'), '1');
    assert.equal(await page.$eval(heritage + ' > summary strong', node => node.textContent), expected.heritageText);
    await openChoice(cards); assert.deepEqual(await deck(), expected.selected);
    assert.equal((await fixture()).production.game, null); assert.equal((await mutations()).length, 0);
    await layout();
  }
  if (sectionSignsOnly) {
    const pages = [
      { view:'harvests', title:'Mes récoltes', nav:'nav[aria-label="Parcours des récoltes"]', buttons:'button', active:'[aria-current=page]', target:'button:nth-child(2)' },
      { view:'market', query:'&section=sales', title:'Mon commerce', nav:'nav[aria-label="Commerce"]', buttons:'button[data-market-section]:not([data-market-section=management])', active:'[aria-current=page]', target:'button[data-market-section=dashboard]' },
      { view:'missions', title:'Mes missions', nav:'nav[aria-label="Parcours des missions"]', buttons:'button', active:'[aria-pressed=true]', target:'button:nth-child(2)' },
      { view:'staff', title:'Équipe', nav:'nav[aria-label="Rubriques du personnel"]', buttons:'button', active:'[aria-pressed=true]', target:'button[data-staff-department=accounting]' },
    ];
    for (const width of [320, 390, 844, 1280]) {
      for (const {view, query='', title, nav, buttons, active, target} of pages) {
        await load('section-signs', width, `view=${view}${query}`);
        await page.waitForSelector(nav+' '+buttons+active, {visible:true});
        assert.equal(await page.$eval('#placard-content > header h1',node=>node.textContent),title);
        assert.equal(await page.$$eval('[data-placard-stage] h1, [data-placard-stage] > main > [data-kq-chapter]',nodes=>nodes.filter(node=>{
          const style=getComputedStyle(node), box=node.getBoundingClientRect();
          return style.clipPath==='none'&&box.width>2&&box.height>2;
        }).length),0,'The panel heading is not repeated by an embedded screen');
        const signs = await page.$$eval(nav+' '+buttons,nodes=>nodes.map(node=>{
          const style=getComputedStyle(node), box=node.getBoundingClientRect();
          return { width:box.width, height:box.height, art:style.borderImageSource, underline:style.textDecorationLine,
            selected:node.matches('[aria-current=page], [aria-pressed=true]') };
        }));
        assert(signs.length>=2);
        for (const sign of signs) {
          assert(sign.width>=44&&sign.height>=44,'Touch target ≥44 px');
          assert.match(sign.art,sign.selected?/control-gold-v2/:/control-paper-v2/);
          assert.equal(sign.underline,sign.selected?'underline':'none');
        }
        await layout();
        if (width===320 || width===1280) await screenshot(`section-signs-${view}-${width}`);
        const button=nav+' '+target;
        await page.$eval(button,node=>node.scrollIntoView({block:'center',behavior:'instant'}));
        assert(await page.$eval(button,node=>{
          const box=node.getBoundingClientRect();return node.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
        }),'Primary navigation target is unobstructed');
        if(width<1000)await page.tap(button);else await keyClick(button);
        await page.waitForSelector(button+active,{visible:true});
        assert.match(await page.$eval(button,node=>getComputedStyle(node).borderImageSource),/control-gold-v2/);
        assert.equal((await mutations()).length,0);
        await layout();
        results.push({width,view,oneHeading:true,selectedGoldUnderlined:true,switched:true,mutations:0});
      }
    }
  } else if (careFocusOnly) {
    const runId='61000000-0000-4000-8000-000000000001';
    const linked='dialog[data-warehouse-unified-zone][open]';
    const cutaway=linked+' dialog[data-bed-ecosystem][open]';
    const diagnosis=linked+' [data-zone-care-panel]';
    await load('resume-care-water-link',390,'view=hub');
    const objective=await page.waitForSelector('[data-village-objective-trigger]',{visible:true});
    await objective.tap();
    const alert='[data-placard-next-action][data-priority=inspection]';
    const inspect=await page.waitForSelector(alert+' button',{visible:true});
    assert.match(await inspect.evaluate(node=>node.textContent),/Examiner la culture/);
    assert.doesNotMatch(await page.$eval(alert+' [data-village-reply]',node=>node.textContent),/prochain lancer|lancer les dés/);
    await inspect.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));await inspect.tap();
    await page.waitForFunction(()=>{
      const p=new URLSearchParams(location.search);
      return p.get('view')==='workshop'&&p.get('culture')==='1';
    });
    const opened=new URL(page.url());
    assert.equal(opened.searchParams.get('focus'),'care',opened.search);
    assert.equal(opened.searchParams.get('run'),runId,opened.search);
    const [linkedBed,otherBed]=(await fixture()).production.warehouse.zones;
    assert.notEqual(linkedBed.id,otherBed.id);
    const guideKey='kq:sylvain-guide:v1:journey-local-fixture';
    const guideState=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),guideKey);
    for(const reload of [false,true]){
      if(reload){
        await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({mode:'active',
          completed:['warehouse','install','prepare','supplies','launch','next'],skipped:[],selected:'care'})),guideKey);
        await page.reload({waitUntil:'domcontentloaded'});
      }
      await page.waitForSelector(cutaway,{visible:true});
      assert.equal(await page.$eval(linked,node=>node.dataset.warehouseUnifiedZone),linkedBed.id);
      assert.equal(await page.$(linked+' [data-zone-section=care]'),null);
      assert.equal((await mutations()).length,0);
      if(reload){
        await page.waitForSelector(cutaway+' [data-sylvain-dialog-tip]',{visible:true});
        assert.match(await page.$eval(cutaway+' [data-sylvain-dialog-tip]',node=>node.textContent),/Agir/);
        assert.equal((await guideState()).completed.includes('care'),false);
        await screenshot('loic-cutaway-care-390');
      }
      await button('Agir',cutaway);
      if(reload)await page.waitForSelector(cutaway+' [data-cutaway-examine][data-sylvain-highlight]',{visible:true});
      await button('Examiner la plante',cutaway);
      await page.waitForSelector(diagnosis+' [data-plan-return-from-health]',{visible:true});
      const signs=await page.waitForSelector(diagnosis+' [data-incident-signs] summary',{visible:true});
      if(reload)assert.equal((await guideState()).completed.includes('care'),false);
      await signs.focus();await page.keyboard.press('Enter');
      await page.waitForSelector(diagnosis+' [data-incident-signs][open] li',{visible:true});
      assert.equal((await mutations()).length,0,'Reading signs must not inspect, water, or pay');
      if(reload)await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).completed.includes('care'),{},guideKey);
    }
    results.push({width:390,fromMaPartie:true,linkedRun:true,correctZone:true,reload:true,readsSignsWithoutMutation:true,guideInsideCutaway:true,completedOnlyAfterSigns:true});
    for(const width of [390,844]){
      const press=async sel=>{
        if(process.env.KQ_JOURNEY_TRACE)console.log(width,sel);
        const el=await page.waitForSelector(sel,{visible:true});
        await el.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
        if(width<1000) await el.tap(); else await keyClick(sel);
      };
      await load('resume-care-two-foci',width,'view=workshop');
      const zone='dialog[data-warehouse-unified-zone][open]';
      const selector=zone+' [data-incident-focus] select';
      const toggle=zone+' [data-zone-health-toggle]';
      const treatment=zone+' [data-incident-treatment]';
      await press('[data-plan-access-list] > summary');
      await press('[data-plan-access-list] [data-grow-pick]');
      await press(zone+' [data-zone-section=care]');
      await press(toggle);
      await page.waitForSelector(selector,{visible:true});
      const cases=await page.$$eval(selector+' option',els=>els.map(el=>({id:el.value,label:el.textContent})));
      assert.equal(cases.length,2);
      assert.ok(cases[0].label.includes('case')&&cases[1].label.includes('case'));
      assert.notEqual(cases[0].label.split(' · ').at(-1),cases[1].label.split(' · ').at(-1));
      assert.equal(await page.$eval(selector,el=>!!(el.compareDocumentPosition(el.closest('[data-living-incidents]').querySelector('[data-incident-treatment]'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);
      assert.equal(await page.$$eval(zone+' [data-incident-observation]',els=>els.filter(e=>e.checkVisibility()).length),1);
      await page.select(selector,cases[1].id);
      await page.waitForFunction((zone, label)=>document.querySelector(zone+' [data-incident-observation]')?.textContent.includes(label),{},zone,cases[1].label.split(' · ').slice(1).join(' · '));
      assert.equal(await page.$eval(toggle,el=>el.textContent),'Retour aux soins');
      await press(toggle);
      assert.equal(await page.$eval(toggle,el=>el.getAttribute('aria-expanded')),'false');
      await press(toggle);
      assert.equal(await page.$eval(selector,el=>el.value),cases[1].id);
      await press(zone+' [data-zone-section=culture]');
      await press(zone+' [data-zone-section=care]');
      await press(toggle);
      assert.equal(await page.$eval(selector,el=>el.value),cases[1].id);
      await page.evaluate(id=>window.__control.closeObservation(id),cases[1].id);
      await press(zone+' [data-zone-section=culture]');
      await press(zone+' [data-zone-section=care]');
      await press(toggle);
      await page.waitForFunction(sel=>document.querySelector(sel)?.value==='',{},selector);
      assert.equal(await page.$(treatment),null,'No automatic treatment for a different case');
      assert.match(await page.$eval(zone+' [data-incident-focus]',el=>el.textContent),/précédent n’est plus actif/);
      await page.select(selector,cases[0].id);
      await page.waitForSelector(treatment,{visible:true});
      assert.equal((await mutations()).length,0,'Observation, target choice and navigation are read-only');
      await layout();
      results.push({width,potKeepsCare:true,twoDistinctCases:true,selectorBeforeCare:true,oneActiveCard:true,retainedSelection:true,noRetargetOnClosure:true,mutations:0});
    }
  } else if (sowingTargetOnly) {
    const sheet='dialog[data-warehouse-unified-zone="culture-1"][open]';
    const panel=sheet+' [data-zone-culture-panel="culture-1"]';
    for (const width of [390,844]) {
      await load('sowing-target',width,'view=workshop');
      const press=async selector=>{
        if(process.env.KQ_JOURNEY_TRACE)console.log(width,selector);
        const el=await page.waitForSelector(selector,{visible:true});
        await el.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
        if(width<1000) await el.tap(); else await keyClick(selector);
      };
      const entry=async()=>{
        const list='[data-plan-access-list]';
        await page.waitForSelector(list+' > summary',{visible:true});
        if(!await page.$eval(list,el=>el.open)) await press(list+' > summary');
        await press(list+' [data-grow-pick="culture-1"]');
      };
      const before=(await fixture()).production;
      const a=before.warehouse.zones[0], b=before.warehouse.zones[1];
      assert.equal(a.id,'culture-1');
      assert.equal(b.id,'culture-2');
      assert.notEqual(a.buddieCode,b.buddieCode);
      await entry();
      await press(sheet+' [data-zone-settings-toggle]');
      await page.waitForSelector(sheet+' [data-zone-settings-heading]',{visible:true});
      assert.equal(await page.$(sheet+' [data-warehouse-zone-action=buddies]'),null,'No second entry to choose a variety in structural settings');
      await press(sheet+' [data-zone-section=culture]');
      await press(panel+' [data-culture-buddie-change="culture-1"]');
      await page.waitForSelector(panel+' [data-culture-buddie-picker="culture-1"]',{visible:true});
      const scopes=await page.$$eval(panel+' [data-culture-buddie-zone]',els=>els.map(el=>el.dataset.cultureBuddieZone));
      assert.deepEqual(scopes,['culture-1'],'The second free zone is not editable from this sheet');
      assert.equal(await page.$$('dialog[open]').then(els=>els.length),1,'No second variety editor');
      assert.equal(await page.$eval(panel+' [data-buddie-select="'+b.buddieCode+'"]',el=>el.disabled),true);
      assert.equal((await mutations()).length,0,'Opening the picker or seeing a refusal never writes');
      await press(panel+' [aria-label="Fermer le choix du Buddie"]');
      assert.equal((await mutations()).length,0,'Cancelling the picker never writes');
      await press(panel+' [data-culture-buddie-change="culture-1"]');
      const chosen=before.ownedBuddies.find(code=>code!==a.buddieCode&&code!==b.buddieCode);
      assert.ok(chosen);
      const choice=panel+' [data-buddie-select="'+chosen+'"]:enabled';
      await page.waitForSelector(choice,{visible:true,timeout:10000});
      await page.$eval(choice,el=>el.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
      await page.waitForFunction(sel=>{
        const el=document.querySelector(sel);
        const r=el?.getBoundingClientRect();
        return r&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      },{polling:120,timeout:6000},choice);
      await press(choice);
      if(process.env.KQ_JOURNEY_TRACE)console.log(width,'choice dispatched',await mutations());
      await page.waitForFunction(code=>window.__fixture().production.warehouse.zones[0].buddieCode===code,{polling:250,timeout:10000},chosen);
      const writes=await mutations();
      assert.equal(writes.length,1);
      assert.equal(writes[0].method,'PATCH');
      assert.equal(writes[0].body.expectedCostCents,0);
      assert.equal(writes[0].body.state.zones.find(zone=>zone.id===a.id).buddieCode,chosen);
      assert.deepEqual(writes[0].body.state.zones.find(zone=>zone.id===b.id),b);
      assert.equal((await fixture()).production.cashCents,before.cashCents);
      assert.equal((await fixture()).production.game,null,'Affectation never sows');
      await page.waitForSelector(panel+' [data-culture-buddie-picker]',{hidden:true});
      await page.waitForSelector(panel+' [data-culture-buddies][aria-busy="false"]',{visible:true});
      await page.reload({waitUntil:'domcontentloaded'});
      await entry();
      await press(sheet+' [data-zone-section=culture]');
      await page.waitForSelector(panel+' [data-culture-buddie-zone="culture-1"]',{visible:true});
      assert.equal(await page.$$eval(panel+' [data-culture-buddie-zone]',els=>els.length),1);
      assert.equal((await fixture()).production.warehouse.zones[0].buddieCode,chosen);
      assert.deepEqual((await fixture()).production.warehouse.zones[1],b);
      assert.equal((await mutations()).length,0,'Reload neither repeats nor launches the assignment');
      await layout();
      results.push({width, oneZone:true, otherBuddieLocked:true, cancellationReadOnly:true, exactAssignment:true, reload:true});
    }
  } else if (scheduleWaterOnly) {
    for(const width of [320,390,844,1280]){
      console.log('Water planning:',width);
      const url='view=workshop', solo=width===320;
      await load(solo?'resume-care-water-schedule-solo':'resume-care-water-schedule',width,url);
      const dialog='dialog[data-warehouse-unified-zone][open]';
      const cutaway=dialog+' dialog[data-bed-ecosystem][open]';
      const water=cutaway+' [data-cutaway-panel=water]';
      const planPanel=dialog+' [data-manual-water-plan]';
      const openPlan=dialog+' [data-toggle-water-plan]';
      const press=async sel=>{
        const el=await page.waitForSelector(sel,{visible:true});
        await el.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
        if(width<1000)await el.tap();else {await el.focus();await page.keyboard.press(await el.evaluate(node=>node.matches('input[type=radio]'))?'Space':'Enter');}
      };
      const [bed,other]=(await fixture()).production.warehouse.zones;
      const enter=async()=>{
        await press('[data-plan-access-list] > summary');
        await press('[data-plan-access-list] [data-grow-pick="'+bed.id+'"]');
        assert.equal(await page.$(dialog+' [data-zone-open-cutaway]'),null);
        await page.waitForSelector(dialog+' [data-zone-culture-panel]',{visible:true});
        await keyClick(dialog+' [data-zone-section=soil]');
        await page.waitForSelector(dialog+' [data-bed-dashboard]',{visible:true});
        await press(dialog+' [data-bed-ecosystem-open]');
        assert.equal(await page.$(dialog+' [data-zone-section=care]'),null);
        await press(cutaway+' [data-cutaway-dashboard] [data-bed-instrument=water]');
        await page.waitForSelector(water+' [data-bed-water-view=good] [data-water-follow]',{visible:true});
        assert.match(await page.$eval(water+' [data-water-reading]',el=>el.textContent),/74\s*%/);
        assert.equal(await page.$(water+' [data-water-manual]:enabled'),null,'A hydrated bed needs no immediate irrigation');
        await press(water+' [data-water-follow]');
        await press(openPlan);
        await page.waitForSelector(planPanel,{visible:true});
      };
      await enter();
      assert.equal(await page.$eval(planPanel,el=>el.dataset.manualWaterPlan),bed.id);
      assert.equal(await page.$(dialog+' [data-care-order-preview]'),null);
      assert.equal((await mutations()).length,0);
      assert.equal(await page.$$eval(planPanel+' [data-water-plan-confirm]',els=>els.length),1);
      const actor=planPanel+' [data-water-actors] input';
      const frequency=planPanel+' [data-water-frequency] input';
      const count=()=>page.$eval(planPanel+' [data-water-count]',el=>el.value);
      assert.equal(await page.$(planPanel+' select'),null);
      assert.equal(await count(),'3');
      if(solo) assert.match(await page.$eval(planPanel+' [data-water-solo]',el=>el.textContent),/Mon personnage/);
      else {
        assert.equal(await page.$eval(actor+':checked',el=>el.value),'player');
        await press(actor+'[value="employee:lou"]');
      }
      await press(planPanel+' [data-water-minus]');await press(frequency+'[value="2"]');
      await page.$eval(planPanel,n=>n.scrollIntoView({block:'start',behavior:'instant'}));
      await screenshot('water-settings-'+width);
      if(width===390){
        await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true,isLandscape:true});
        await page.waitForSelector(planPanel,{visible:true});
        assert.equal(await page.$eval(actor+':checked',el=>el.value),'employee:lou');
        assert.equal(await page.$eval(frequency+':checked',el=>el.value),'2');
        assert.equal(await count(),'2');
        assert.equal((await mutations()).length,0);
        await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,isLandscape:false});
      }
      assert.match(await page.$eval(planPanel,el=>el.innerText),/Premier passage dans 2 j.*30 min.*60 min/s);
      await press(planPanel+' [data-water-plan-confirm]');
      await page.waitForSelector(dialog+' [role=alert]',{visible:true});
      await press(dialog+' [role=alert] button');
      await page.waitForSelector(planPanel+' [data-water-plan-dates]',{visible:true});
      const writes=await mutations();
      assert.equal(writes.length,2);
      assert.deepEqual(writes[1].body,writes[0].body);
      assert.match(writes[0].body.requestKey,/^[a-f0-9-]+$/);
      assert.deepEqual({...writes[0].body,requestKey:null},{action:'schedule-water',zoneId:bed.id,actorId:solo?'player':'employee:lou',intervalDays:2,count:2,requestKey:null});
      assert(!writes.some(x=>x.body.zoneId===other.id||x.body.action==='enqueue'));
      assert.equal(await page.$$eval(planPanel+' time',els=>els.length),2);
      const times=await page.$$eval(planPanel+' time',els=>els.map(e=>e.dateTime));
      await page.reload({waitUntil:'domcontentloaded'});
      await enter();
      await page.waitForSelector(planPanel+' [data-water-plan-dates]',{visible:true});
      assert.deepEqual(await page.$$eval(planPanel+' time',els=>els.map(e=>e.dateTime)),times);
      assert.equal((await mutations()).length,0);
      await button('Modifier les passages à venir',planPanel);
      await button('Garder les dates actuelles',planPanel);
      assert.equal((await mutations()).length,0);
      await button('Modifier les passages à venir',planPanel);
      if(!solo) await press(actor+'[value="player"]');
      await press(frequency+'[value="3"]');
      await button('Enregistrer les nouvelles dates',planPanel);
      await page.waitForFunction((sel,old)=>[...document.querySelectorAll(sel+' time')].some(el=>!old.includes(el.dateTime)),{},planPanel,times);
      const replacement=(await mutations())[0].body;
      assert.deepEqual({...replacement,requestKey:null},{action:'schedule-water',zoneId:bed.id,replacesOrderId:writes[0].body.requestKey,actorId:'player',intervalDays:3,count:2,requestKey:null});
      await layout(); await screenshot('water-plan-'+width);
      await button('Annuler les passages à venir (2)',planPanel);
      assert.equal((await mutations()).length,1);
      await button('Confirmer l’annulation',planPanel);
      await page.waitForFunction(sel=>[...document.querySelectorAll(sel+' [data-water-plan-dates] li')].every(e=>e.textContent.includes('Annulé')),{},planPanel);
      const cancellation=await mutations();
      assert.equal(cancellation.length,2);assert.equal(cancellation[1].body.action,'cancel-water-plan');
      assert.equal(cancellation[1].body.orderId,replacement.requestKey);
      await press(cutaway+' [data-bed-care-back]');
      await page.waitForSelector(water+' [data-water-follow]',{visible:true});
      await press(water+' [data-water-back]');
      await page.waitForSelector(water,{hidden:true});
      assert.equal(await page.$eval(cutaway,el=>el.dataset.loicLotZone),bed.id);
      assert.deepEqual(await mutations(),cancellation,'Leaving the water screen must not send an order');
      await layout();
      results.push({width,healthyBed:true,readOnlyOnOpen:true,exactOperator:true,correctZone:true,sameKeyRetry:true,datesAfterReload:true,confirmedCancel:true,waterReturn:true});
    }
  } else if (bedDashboardOnly) {
    const zone='dialog[data-warehouse-unified-zone][open]';
    const dashboard=zone+' [data-bed-dashboard]';
    const cutaway=zone+' dialog[data-bed-ecosystem][open]';
    for (const width of [320,390,844]){
      await load('resume-care-water-nutrition',width,'view=workshop');
      const [bed]=(await fixture()).production.warehouse.zones;
      const touch=async sel=>{
        const el=await page.waitForSelector(sel,{visible:true});
        await el.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
        await el.tap();
      };
      await touch('[data-plan-access-list] > summary');
      await touch('[data-plan-access-list] [data-grow-pick="'+bed.id+'"]');
      await page.waitForSelector(zone+' [data-zone-culture-panel]',{visible:true});
      assert.equal(await page.$(zone+' [data-zone-open-cutaway]'),null);
      const soilTab=await page.waitForSelector(zone+' [data-zone-section=soil]',{visible:true});
      await soilTab.focus();
      await page.keyboard.press('Enter');
      await page.waitForSelector(dashboard+' [data-bed-instrument=water]',{visible:true});
      assert.match(await page.$eval(dashboard+' [data-bed-instrument=water]',e=>e.textContent),/34 %/);
      assert.match(await page.$eval(dashboard+' [data-bed-instrument=air]',e=>e.textContent),/62\/100/);
      const alertStrip=zone+' [data-bed-alert-strip]';
      assert.match(await page.$eval(alertStrip+' [data-bed-nutrition-attention]',e=>e.textContent),/Carence simulée · N/);
      assert.equal(await page.$(dashboard+' [data-bed-alert-strip]'),null);
      assert.equal(await page.$eval(dashboard,e=>e.innerText.includes('Mon bac')||e.innerText.includes('250 L')||e.innerText.includes('Agir dans la coupe')),false);
      const positions=await page.$$eval(dashboard+' [data-bed-gauge-line] > *',nodes=>nodes.map(node=>{
        const {top,left,width}=node.getBoundingClientRect();return {top,left,width};
      }));
      assert.equal(positions.length,4);
      assert(Math.max(...positions.map(x=>x.top))-Math.min(...positions.map(x=>x.top))<=2);
      assert(positions.every((p,i)=>p.width>0&&(!i||p.left>positions[i-1].left)));
      assert.deepEqual(await page.$$eval(dashboard+' [data-bed-life-dial] [data-family]',nodes=>nodes.map(node=>[node.dataset.family,node.dataset.state])),[
        ['Vers','steady'],['Collemboles','low'],['Cloportes','unknown'],
      ]);
      assert.equal(await page.$(dashboard+' [data-bed-panel=life] svg.lucide, '+dashboard+' [data-bed-panel=reserve] svg.lucide, '+dashboard+' [data-bed-panel=mulch] svg, '+dashboard+' [data-bed-panel=mix] svg'),null);
      assert.equal(await page.$eval(dashboard+' [data-mini-nutrient=mg]',e=>e.dataset.state),'unknown');
      await page.$eval(dashboard,e=>e.scrollIntoView({block:'center',behavior:'instant'}));
      await screenshot('bac-tableau-'+width);
      if(width===320){
        await touch(dashboard+' [data-bed-instrument=water]');
        const water=cutaway+' [data-cutaway-panel=water]';
        await touch(water+' [data-water-manual]');
        await page.waitForSelector(cutaway+' [data-irrigation-section=manual]',{visible:true});
        await touch(cutaway+' [data-bed-care-back]');
        await touch(water+' [data-water-back]');
        await page.waitForSelector(water,{hidden:true});
      }else await touch(zone+' [data-bed-ecosystem-open]');
      await touch(cutaway+' [data-cutaway-dashboard] [data-bed-panel=reserve]');
      await touch(cutaway+' [data-nutrition-open=report]');
      const dial=cutaway+' [data-bed-nutrition-ledger]';
      await page.waitForSelector(dial+' [data-nutrient-select=n]',{visible:true});
      assert.equal(await page.$eval(dial+' [data-nutrient-select=n]',e=>e.getAttribute('aria-pressed')),'true');
      assert.equal(await page.$eval(dial+' [data-nutrient-select=p]',e=>e.dataset.mineralState),'access-limited');
      assert.match(await page.$eval(dial+' [data-root-mineral=n]',e=>e.textContent),/Carence/);
      if(width===390){
        const arc=cutaway+' [data-cutaway-dashboard] [data-bed-instrument=water] [stroke-dasharray]';
        assert.equal(await page.$eval(arc,e=>getComputedStyle(e).animationName),'none');
        await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}]);
        assert.notEqual(await page.$eval(arc,e=>getComputedStyle(e).animationName),'none');
        await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
        await screenshot('bac-nutrition-'+width);
      }
      await touch(dial+' [data-nutrient-select=p]');
      assert.match(await page.$eval(dial+' [data-root-mineral=p]',e=>e.textContent),/Absorption freinée/);
      assert.equal((await mutations()).length,0);
      await layout();
      results.push({width,fourAcross:true,noLabelIcons:true,alertsOutside:true,waterShortcutChecked:width===320,waterAndAir:true,unknownMg:true,exactAlert:true,accessNotDeficiency:true,firstMineralSelected:true,motionModeChecked:width===390,readOnly:true});
    }
  } else if (healthInBedOnly) {
    const dialog='dialog[data-warehouse-unified-zone][open]';
    const ecosystem=dialog+' dialog[data-bed-ecosystem][open]';
    const badge=ecosystem+' [data-bed-health-badge]';
    for (const width of (process.env.KQ_HEALTH_WIDTHS?.split(',').map(Number)??[320,390,844])) {
      await load('resume-care-water-needed',width,'view=workshop');
      const press=async selector=>{
        const el=await page.waitForSelector(selector,{visible:true});
        await el.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
        await el.tap();
      };
      const bed=(await fixture()).production.warehouse.zones[0];
      await press('[data-plan-access-list] > summary');
      await press('[data-plan-access-list] [data-grow-pick="'+bed.id+'"]');
      await page.waitForSelector(dialog+' [data-zone-culture-panel]',{visible:true});
      await page.waitForFunction(()=>!document.querySelector('dialog[data-warehouse-unified-zone][open] [data-zone-section=care]'));
      assert.equal(await page.$(dialog+' [data-culture-followup], '+dialog+' [data-simulation-alerts], '+dialog+' [data-zone-next-care]'),null,'Aucune carte de santé actuelle hors du bac');
      await keyClick(dialog+' [data-zone-section=soil]');
      await page.waitForSelector(dialog+' [data-bed-quick="health"]',{visible:true});
      await press(dialog+' [data-bed-ecosystem-open]');
      await page.waitForSelector(badge+'[data-health-value="100"]',{visible:true});
      assert.match(await page.$eval(badge,n=>n.getAttribute('aria-label')),/100\/100.*Examiner/);
      assert.equal(await page.$eval(badge,n=>{const r=n.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth}),true);
      await page.evaluate(()=>window.activeBed=document.querySelector('[data-bed-ecosystem][open]'));
      await screenshot('sante-coupe-'+width);
      await press(badge);
      await page.waitForSelector(ecosystem+' [data-bed-care=health] [data-zone-health-summary] [data-culture-health]',{visible:true});
      assert.equal(await page.$eval(ecosystem+' [data-bed-care=health] [data-culture-health]',n=>n.getAttribute('aria-valuenow')),'100');
      assert.equal(await page.evaluate(()=>window.activeBed===document.querySelector('[data-bed-ecosystem][open]')),true);
      await screenshot('sante-examen-'+width);
      await press(ecosystem+' [data-bed-care-back]');
      await page.waitForSelector(badge+'[data-health-value="100"]',{visible:true});
      await page.waitForFunction(()=>document.activeElement?.matches('[data-bed-health-badge]'));
      assert.equal(await page.evaluate(()=>window.activeBed===document.querySelector('[data-bed-ecosystem][open]')),true);
      assert.equal(await page.$(dialog+' [data-zone-care-panel]'),null);
      assert.equal((await mutations()).length,0,'Examen et retour sans mutation automatique');
      await layout();
      // Re-open the exact in-bac reserve shown on iPhone and apply one stocked input.
      await press(badge);
      const reserve=ecosystem+' [data-bed-care=health] [data-care-stock-only]';
      await press(reserve+' [data-incident-category=input]');
      const products=['CARE-COMPOST-TEA','CARE-TERRALBA-FRASS-N','CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51'];
      for(const code of products){
        const button=await page.waitForSelector(reserve+' [data-reserve-use="'+code+'"]',{visible:true});
        assert.match(await button.evaluate(el=>el.textContent),/Utiliser.*1 charge/);
      }
      const code='CARE-TERRALBA-EPSOM', row=reserve+' [data-incident-stock-row="'+code+'"]';
      if(await page.$(row+' select')){
        const available=await page.$eval(row+' select',el=>[...el.options].find(option=>option.value&&!option.disabled)?.value);
        assert.ok(available,'At least one valid cultivated square');
        await page.select(row+' select',available);
      }
      const before=(await fixture()).production.careAreaInventory[code];
      await page.waitForSelector(row+' [data-reserve-use]:enabled',{visible:true});
      await press(row+' [data-reserve-use]');
      const confirm=reserve+' [data-incident-treatment-confirm]';
      await page.waitForSelector(confirm+':enabled',{visible:true});
      assert.equal((await mutations()).length,0,'Opening the quote does not consume stock');
      await screenshot('sante-reserve-soin-'+width);
      await page.evaluate(()=>window.__control.allowPlay(true));
      await page.$eval(confirm,el=>{el.click();el.click();});
      await page.waitForFunction((code,before)=>window.__fixture().production.careAreaInventory[code]===before-1,{},code,before);
      await page.waitForSelector(ecosystem+' [data-incident-treatment-receipt]',{visible:true});
      const requests=await mutations();
      assert.equal(requests.length,1,'Rapid double confirmation sends a single targeted mutation');
      assert.equal(requests[0].method,'POST');
      assert.equal(requests[0].body.productCode,code);
      assert.equal(requests[0].body.target.zoneId,bed.id);
      assert.equal((await fixture()).production.careAreaInventory[code],before-1);
      await layout();
      results.push({width,healthOnlyInBed:true,verifiedReading:100,localCare:true,readOnlyExamination:true,stockedInputs:products.length,chargesConsumed:1,mutations:requests.length});
    }
  } else if (cutawayWaterOnly) {
    const dialog='dialog[data-warehouse-unified-zone][open]';
    const ecosystem=dialog+' dialog[data-bed-ecosystem][open]';
    const water=ecosystem+' [data-cutaway-panel=water]';
    const dial=ecosystem+' [data-cutaway-dashboard] [data-bed-instrument=water]';
    const section=ecosystem+' [data-irrigation-section=manual]';
    const selectorLabel=async(label,scope)=>{
      const handle=await page.waitForFunction((label,scope)=>[...document.querySelectorAll(scope+' button')]
        .find(node=>node.textContent.trim()===label&&node.getClientRects().length),{},label,scope);
      return handle.asElement();
    };
    const scenarios = cutawayRestOnly ? [[390,'rest']] :
      process.env.KQ_QUICK_CUTAWAY_SOINS==='1' ? [[320,'needed'],[390,'needed'],[844,'excess'],[390,'rest']] :
      [[320,'needed'],[390,'needed'],[667,'excess'],[844,'needed'],[844,'excess'],[390,'rest'],[1280,'needed']];
    for(const [width,variant] of scenarios){
      console.log('Cutaway watering:',width,variant);
      await load('resume-care-water-'+variant,width,'view=workshop');
      const press=async target=>{
        const el=typeof target==='string'?await page.waitForSelector(target,{visible:true}):target;
        await el.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
        if(width<1000)await el.tap();
        else {await el.focus();await page.keyboard.press('Enter');}
      };
      const label=async(text,scope)=>press(await selectorLabel(text,scope));
      const [bed,other]=(await fixture()).production.warehouse.zones;
      assert(bed&&other);
      await press('[data-plan-access-list] > summary');
      await press('[data-plan-access-list] [data-grow-pick="'+bed.id+'"]');
      if(variant!=='rest'){
        assert.equal(await page.$(dialog+' [data-zone-section=care]'),null);
        assert.equal(await page.$(dialog+' [data-zone-open-cutaway]'),null);
        await page.waitForSelector(dialog+' [data-zone-culture-panel]',{visible:true});
        await keyClick(dialog+' [data-zone-section=soil]');
        await page.waitForSelector(dialog+' [data-bed-quick="release"]',{visible:true});
        await screenshot('mon-bac-zone-'+width);
        if(width===390){
          const dashboardWater=dialog+' [data-bed-dashboard] [data-bed-instrument=water]';
          await keyClick(dashboardWater);
          await page.waitForSelector(water+' [data-water-manual]',{visible:true});
          assert.equal(await page.$eval(ecosystem,e=>e.dataset.loicLotZone),bed.id);
          await page.keyboard.press('Escape');
          await page.waitForSelector(water,{hidden:true});
          await page.waitForSelector(ecosystem+' button[class*="exit"]',{visible:true});
          await page.keyboard.press('Escape');
          await page.waitForSelector(ecosystem,{hidden:true});
          assert.equal((await mutations()).length,0);
          await press(dialog+' [data-bed-quick="health"]');
          await page.waitForSelector(ecosystem+' [data-bed-care=health]',{visible:true});
          await press(ecosystem+' [data-bed-care-back]');
          await press(ecosystem+' button[class*="exit"]');
          await page.waitForSelector(ecosystem,{hidden:true});
        }
        await press(dialog+' [data-bed-ecosystem-open]');
        await page.waitForSelector(ecosystem,{visible:true});
        await press(ecosystem+' button[class*="exit"]');
        await page.waitForSelector(ecosystem,{hidden:true});
      }else await keyClick(dialog+' [data-zone-section=soil]');
      const nutrition=dialog+' [data-bed-panel=reserve]', life=dialog+' [data-bed-panel=life]';
      await page.waitForSelector(nutrition,{visible:true});
      assert.equal(await page.$eval(dialog,el=>{
        const cut=el.querySelector('[data-bed-ecosystem-open]'),dash=el.querySelector('[data-bed-dashboard]');
        return el.querySelectorAll('[data-bed-ecosystem-open]').length===1&&!!(cut.compareDocumentPosition(dash)&Node.DOCUMENT_POSITION_FOLLOWING);
      }),true,'The single cutaway comes before management controls');
      assert.match(await page.$eval(nutrition,el=>el.textContent),/Nutrition.*2\/4/);
      assert.match(await page.$eval(life,el=>el.textContent),/Habitants/);
      if(width===320&&variant!=='rest'){
        assert.equal(await page.$eval(nutrition,el=>el.getAttribute('aria-haspopup')),'dialog');
        await press(nutrition);
        await page.waitForSelector(ecosystem+' [data-nutrition-grid]',{visible:true});
      }else await press(dialog+' [data-bed-ecosystem-open]');
      await page.waitForSelector(ecosystem,{visible:true});
      const assertSameBed=async()=>{
        assert.equal(await page.evaluate(()=>window.activeBed===document.querySelector('[data-bed-ecosystem][open]')),true);
        assert.equal(await page.$(dialog+' [data-zone-care-panel]'),null);
        assert.equal(await page.$eval(dialog+' [data-zone-section=soil]',el=>el.getAttribute('aria-pressed')),'true');
        assert.equal(await page.$eval(ecosystem,el=>el.dataset.loicLotZone),bed.id);
        assert.equal(await page.$eval(ecosystem,el=>el.scrollWidth>el.clientWidth+1),false);
      };
      await page.evaluate(()=>window.activeBed=document.querySelector('[data-bed-ecosystem][open]'));
      const localBack=async()=>{
        await press(ecosystem+' [data-bed-care-back]');
        await page.waitForSelector(ecosystem+' [data-bed-care]',{hidden:true});
        await assertSameBed();
      };
      const returnToBed=async()=>{
        await press(water+' [data-water-back]');
        await page.waitForSelector(water,{hidden:true});
        await page.waitForSelector(dial+'[aria-expanded=false]',{visible:true});
        await assertSameBed();
      };
      if(variant!=='rest'){
        await assertSameBed();
        if(width!==320)await press(ecosystem+' [data-cutaway-dashboard] [data-bed-panel=reserve]');
        await press(ecosystem+' [data-cutaway-examine]');
        await page.waitForSelector(ecosystem+' [data-bed-care=health]',{visible:true});
        await assertSameBed();
        await page.waitForSelector(ecosystem+' [data-bed-care-pbi]',{visible:true,timeout:8500});
        await screenshot('mon-bac-soins-'+width);
        await press(ecosystem+' [data-bed-care-pbi]');
        await page.waitForSelector(ecosystem+' [data-bed-pbi-placement]',{visible:true});
        await assertSameBed();
        await label("Fermer",ecosystem+' [data-bed-pbi-placement]');
        await page.waitForSelector(ecosystem+' [data-bed-care=health]',{visible:true});
        await localBack();
        await press(ecosystem+' [data-nutrition-liquid]');
        await page.waitForSelector(ecosystem+' [data-bed-care=products] [data-care-inside-bed]',{visible:true});
        await assertSameBed();
        await page.waitForSelector(ecosystem+' [data-bed-liquid-advice]',{visible:true});
        assert.equal(await page.$$eval(ecosystem+' [data-care-zone-product]',nodes=>nodes.length),2,'No bottle selected without a diagnosis');
        await screenshot('mon-bac-liquide-'+width);
        await localBack();
        await press(ecosystem+' [data-cutaway-panel=reserve] [data-menu-back]');
        await screenshot('mon-bac-coupe-'+width);
        await press(ecosystem+' [data-bed-open-care]');
        await page.waitForSelector(ecosystem+' [data-bed-care=health]',{visible:true});
        await page.keyboard.press("Escape");
        await page.waitForSelector(ecosystem+' [data-bed-care]',{hidden:true});
        await assertSameBed();
      }
      await press(dial);
      await page.waitForSelector(water+' [data-water-back]',{visible:true});
      const state=variant==='needed'?'care':variant;
      await page.waitForSelector(water+' [data-bed-water-view='+state+']',{visible:true});
      await assertSameBed();
      assert.equal(await page.$eval(dial,e=>e.getAttribute('aria-expanded')),'true');
      assert.equal(await page.$eval(water+' [data-water-reading]',el=>el.textContent.trim()),variant==='excess'?'92 %':'34 %');
      assert.equal(await page.$(water+' [role=tab], '+water+' nav'),null,'The water screen has no submenus');
      assert.equal(await page.$(ecosystem+' [data-bed-care]'),null);
      assert.equal((await mutations()).length,0,'Opening the watering view is read only');
      await screenshot('mon-bac-eau-'+variant+'-'+width);
      if(variant==='rest'){
        assert.equal(await page.$(water+' [data-water-liquid]:enabled'),null);
        assert.equal(await page.$(water+' [data-water-manual]:enabled'),null);
        await press(water+' [data-bed-water-rest]');
        const confirm=ecosystem+' [aria-label="Confirmation du bac"]';
        await page.waitForSelector(confirm,{visible:true});
        assert.match(await page.$eval(confirm,el=>el.textContent),/bac au repos.*30 min de travail, 0 €/s);
        assert.equal((await mutations()).length,0);
        await press(confirm+' button[data-primary]');
        await page.waitForFunction(()=>document.body.textContent.includes('Bac arrosé. Les galeries restent en place.'));
        const writes=await mutations();
        assert.equal(writes.length,1);assert.equal(writes[0].body.action,'bed-water-rest');assert.equal(writes[0].body.zoneId,bed.id);
        await returnToBed();
        await press(ecosystem+' button[class*="exit"]');
        await page.waitForSelector(ecosystem,{hidden:true});
        await press(dialog+' button[aria-controls$="-life"]');
        await page.waitForSelector(dialog+' [data-bed-water-rest]',{visible:true});
        assert.equal((await mutations()).length,1,'Returning to the legacy panel does not water again');
        results.push({width,variant,wateredFromCutaway:true,oneExplicitCommand:true,legacyPanelStillAvailable:true,waterReturn:true});continue;
      }

      if(variant==='needed'){
        assert.match(await page.$eval(water+' [data-water-manual]',el=>el.textContent),new RegExp('Arroser le sol.*'+bed.width*bed.height+' L.*30 min'));
        await press(water+' [data-water-liquid]');
        await page.waitForSelector(ecosystem+' [data-bed-care=products] [data-bed-liquid-advice]',{visible:true});
        await assertSameBed();
        assert.equal(await page.$$eval(ecosystem+' [data-care-zone-product]',nodes=>nodes.length),2,'The direct link presents both liquids');
        await localBack();
        await page.waitForSelector(water+' [data-water-manual]',{visible:true});
        assert.equal((await mutations()).length,0,'Checking the available liquids does not consume any stock');
        await press(water+' [data-water-manual]');
      }else{
        assert.equal(await page.$(water+' [data-water-manual]:enabled'),null,'Too much water for an immediate watering');
        await press(water+' [data-water-follow]');
      }
      await page.waitForSelector(section,{visible:true});
      await assertSameBed();
      assert.equal(await page.$eval(dialog,el=>el.dataset.warehouseUnifiedZone),bed.id);
      assert.equal(await page.$$eval(ecosystem+' [data-irrigation-install],'+ecosystem+' [data-irrigation-open-station],'+ecosystem+' [data-irrigation-equip]', nodes=>nodes.length),0);
      assert.doesNotMatch(await page.$eval(section,el=>el.innerText),/Installer une centrale|Goutte.à.goutte|Raccorder (le|ce) bac/i);
      await screenshot('mon-bac-arrosage-'+variant+'-'+width);
      assert.equal((await mutations()).length,0,'Opening the watering view is read only');
      const status=section+' [data-manual-water-status]';
      const quote=section+' [data-care-order-preview]';
      await page.waitForSelector(status,{visible:true});
      assert.match(await page.$eval(status,el=>el.textContent),variant==='excess'?/92 %.*Trop humide.*drainage/s:/34 %.*À arroser/s);
      assert.equal(await page.$eval(quote,el=>el.disabled),variant==='excess');
      if(variant==='needed'){
        await press(quote);
        const preview=section+' [data-care-order-quote]';
        try { await page.waitForSelector(preview,{visible:true,timeout:6000}); }
        catch(error){console.error(await mutations(),await page.$eval(section,el=>el.innerText),await page.$eval(quote,el=>{
          const r=el.getBoundingClientRect();return [r.toJSON(),document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,200)];
        }));throw error;}
        assert.match(await page.$eval(preview,el=>el.textContent),new RegExp(bed.width*bed.height+' L d’eau.*0,5 h de travail','s'));
        const writes=await mutations();
        assert.equal(writes.length,1);assert.equal(writes[0].body.action,'quote');assert.deepEqual(writes[0].body.zoneIds,[bed.id]);
      }
      const refreshedReading=width===844&&variant==='needed';
      if(refreshedReading)await page.evaluate(()=>window.__advanceCutawayReading());
      const reads=await page.evaluate(()=>window.__calls.filter(x=>x.path.endsWith('/warehouse/medium')).length);
      await localBack();
      await page.waitForSelector(water+' [data-water-back]',{visible:true});
      assert.equal(await page.$eval(ecosystem,el=>el.closest('[data-zone-soil-panel]').dataset.zoneSoilPanel),bed.id);
      await page.waitForFunction(n=>window.__calls.filter(x=>x.path.endsWith('/warehouse/medium')).length>n,{},reads);
      await returnToBed();
      await label('Indices',ecosystem);
      assert.match(await page.$eval(ecosystem+' [data-bed-water-profile]',el=>el.textContent),refreshedReading?/Surface 60/:variant==='excess'?/Surface 92/:/Surface 34/);
      assert.equal((await mutations()).some(x=>x.body.action!=='quote'),false);
      await layout();await screenshot('cutaway-water-'+variant+'-'+width);
      results.push({width,variant,exactBed:true,openedReadOnly:true,blockedOrQuoted:true,waterReturn:true,checkedLiquids:variant==='needed',returnToRefreshedCutaway:true});
    }
  } else if (cycleAlertFocusOnly) {
    const runId='61000000-0000-4000-8000-000000000001';
    const action='dialog[data-warehouse-unified-zone][open] [data-culture-primary-action]';
    for (const width of (process.env.KQ_CYCLE_FOCUS_WIDTHS?.split(',').map(Number) ?? [390,844])) {
      for(const [variant,label] of [['first','Vérifier l’étape'],['pending','Enregistrer le bilan'],['result',null]]) {
        await page.setViewport({width,height:width===844?390:844,isMobile:true,hasTouch:true,isLandscape:width===844});
        // Each format replays the same synthetic run ID. Its local read receipt
        // from the previous result must not suppress the next format's fixture.
        if (variant === 'result') await page.evaluate(() => {
          for (const key of Object.keys(localStorage)) if (key.startsWith('kq:dice-result-read:v1:')) localStorage.removeItem(key);
        });
        await page.goto(origin+'/arene/placard?scenario=resume-care-dice&view=workshop&diceCase='+variant,{waitUntil:'domcontentloaded'});
        const alert='[data-warehouse-cycle-queue="culture-1"]';
        if(variant==='result') {
          await page.waitForSelector('[data-plan-access-list]',{visible:true,timeout:120000});
          assert.equal(await page.$(alert),null,'No mandatory alert for a settled receipt');
          await page.goto(origin+'/arene/placard?scenario=resume-care-dice&view=game&zone=culture-1&run='+runId+'&diceCase=result',{waitUntil:'domcontentloaded'});
          const receipt='dialog[data-warehouse-unified-zone][open] [data-farm-last-bilan]';
          await page.waitForSelector(receipt,{visible:true,timeout:120000});
          assert.equal(await page.$(action),null);
          assert.equal((await mutations()).length,0);
          await screenshot('cycle-focus-result-'+width);
          results.push({width,variant,receiptOnly:true,noWrites:true});
          continue;
        }
        await page.waitForSelector(alert,{visible:true,timeout:120000});
        await keyClick(alert);
        await page.waitForFunction(()=>new URL(location.href).searchParams.get('focus')==='cycle');
        try { await page.waitForSelector(action,{visible:true,timeout:120000}); } catch(error) { console.error({errors,forbiddenRequests,body:await page.evaluate(()=>document.body.innerText.slice(0,2500)),calls:await page.evaluate(()=>window.__calls.slice(-10))}); await page.screenshot({path:resolve(output,'cycle-focus-failed.png')}); throw error; }
        await page.waitForFunction(selector=>{const el=document.querySelector(selector);const r=el?.getBoundingClientRect();const body=el?.closest('[data-app-dialog-body]')?.getBoundingClientRect();if(!r||!body||r.top<Math.max(0,body.top)-1||r.bottom>Math.min(innerHeight,body.bottom)+1)return false;const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return hit===el||el.contains(hit);},{},action);
        assert.equal(await page.$eval(action,n=>n.textContent.trim()),label);
        assert.equal((await mutations()).length,0,'Opening the alert must never settle or advance the game');
        await layout();await screenshot('cycle-focus-'+variant+'-'+width);
        results.push({width,variant,visibleAction:true,noWrites:true});
      }
    }
  } else if (diceResultOnly) {
    const runId='61000000-0000-4000-8000-000000000001';
    const zone='dialog[data-warehouse-unified-zone][open]';
    const scene=zone+' [data-culture-decision]';
    const next=zone+' [data-culture-next-summary]';
    const waiting=zone+' [data-culture-dice-waiting]';
    const action=zone+' [data-culture-primary-action]';
    const readKey='kq:dice-result-read:v1:';
    const url=(variant)=>`${origin}/arene/placard?scenario=resume-care-dice&view=game&zone=culture-1&run=${runId}&diceCase=${variant}`;
    for (const width of (process.env.KQ_DICE_RESULT_WIDTHS?.split(',').map(Number) ?? [320,390,844,1440])) {
      const touch=width<1000;
      const press=async selector=>{
        const el=await page.waitForSelector(selector,{visible:true});
        await el.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
        if(touch)await el.tap();else await keyClick(selector);
      };
      for(const variant of ['pending','first','result','next',...(farmObservationOnly&&width===390?['legacy']:[])]){
        if(variant==='pending') {
          await load('resume-care-dice', width, 'view=game&zone=culture-1&run='+runId+'&diceCase=pending');
          await page.goto(url(variant),{waitUntil:'domcontentloaded'});
        } else await page.goto(url(variant),{waitUntil:'domcontentloaded'});
        if(farmObservationOnly){
          const alert=zone+' [data-simulation-alerts]';
          await page.waitForSelector(alert,{visible:true});
          assert.match(await page.$eval(alert,n=>n.textContent),/Signes à surveiller/);
          if(variant==='pending'||variant==='result'){
            const mg=alert+' [data-root-mineral="mg"]';
            await page.waitForSelector(mg,{visible:true});
            assert.match(await page.$eval(mg,n=>n.textContent),/1\/2 points de jeu/);
            assert.equal(await page.$eval(mg+' details',n=>n.open),false,'Explications à la demande');
          }
          assert.equal(await page.$(zone+' [data-culture-situation] img'),null,'Aucune carte de scénario dans le suivi');
          assert.doesNotMatch(await page.$eval(zone,n=>n.innerText),/Contrôle DDTM|Réussites requises/);
        }
        if(variant==='legacy'){
          await page.waitForSelector(zone+' [data-culture-compatibility]',{visible:true});
          assert.equal(await page.$(zone+' [data-culture-primary-action],'+zone+' [data-culture-hand]'),null);
          assert.equal((await mutations()).length,0);
        }
        if(variant==='pending'){
          await page.waitForSelector(scene+'[data-phase=rolled]',{visible:true});
          assert.equal(await page.$eval(action,node=>node.textContent.trim()),'Enregistrer le bilan');
          assert.equal(await page.$$eval(action,nodes=>nodes.filter(n=>n.getClientRects().length).length),1,'Une seule action visible');
          assert.equal(await page.$eval(action,node=>Boolean(node.compareDocumentPosition(node.closest('main').querySelector('[data-simulation-alerts]'))&Node.DOCUMENT_POSITION_FOLLOWING)),true,'Le bilan précède les alertes et le détail');
          assert.equal(await page.$eval(action,node=>{const r=node.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}),true,'Bilan visible sans défiler');
          assert.equal(await page.$eval(scene,node=>node.querySelector('h2')?.textContent),'Bilan de l’étape');
          assert.equal(await page.$(scene+' [role="meter"], '+scene+' [data-dice-show-room], '+zone+' [data-culture-carousel-prev], '+zone+' [data-culture-carousel-next]'),null);
          assert.equal(await page.$eval(scene,node=>/Buddie cultivé|tension à partir|XP gagnés/.test(node.textContent)),false);
          if(process.env.KQ_SKIP_JOURNEY_CAPTURES!=='1')await page.screenshot({path:resolve(output,`bilan-culture-${width}.png`)});
          assert.equal(await page.$(scene+' [aria-label^="Résultat des dés"],'+scene+' [aria-label="Légende des faces de dés"]'),null);
        }
        if(variant==='first'||variant==='next'){
          const entry=zone+' [data-culture-open-dice]';
          await page.waitForSelector(entry,{visible:true});
          assert.equal(await page.$(scene),null);
          await press(entry);
          await page.waitForSelector(scene+'[data-phase=prepare]',{visible:true});
          assert.equal(await page.$eval(action,node=>node.textContent.trim()),'Vérifier l’étape');
          assert.equal(await page.$(scene+' [aria-label="Légende des faces de dés"],'+zone+' [data-culture-hand]'),null);
          if(farmObservationOnly){
            await page.waitForSelector(zone+' [data-simulation-stage]',{visible:true});
            assert.equal(await page.$(zone+' [data-culture-situation] img'),null);
          }
          assert.equal((await mutations()).length,0);
        }
        if(variant==='result' && farmObservationOnly){
          const receipt=zone+' [data-farm-last-bilan]';
          await page.waitForSelector(receipt,{visible:true});
          assert.equal(await page.$(scene),null,'No second validation for a settled farm milestone');
          assert.equal(await page.$(action),null);
          const before=(await fixture()).production.game;
          assert.match(await page.$eval(receipt,n=>n.innerText),/Bilan enregistré/);
          await press(receipt+' [data-farm-bilan-history] > summary');
          assert.match(await page.$eval(receipt,n=>n.innerText),/Santé lors du bilan : 100\/100/);
          assert.match(await page.$eval(receipt,n=>n.innerText),/Réserve d’eau lors du bilan : 67 %/);
          await page.reload({waitUntil:'domcontentloaded'});
          await page.waitForSelector(receipt,{visible:true});
          assert.equal(await page.$(scene),null);
          assert.deepEqual((await fixture()).production.game,before);
          assert.equal((await mutations()).length,0,'History is read only, including after reload');
          assert.equal((await page.evaluate(prefix=>Object.keys(localStorage).filter(key=>key.startsWith(prefix)),readKey)).length,0,'No read-marker required');
          await page.goto(`${origin}/arene/placard?scenario=resume-care-dice&view=workshop`,{waitUntil:'domcontentloaded'});
          await page.waitForSelector('[data-plan-access-list]',{visible:true});
          await page.goto(url('result'),{waitUntil:'domcontentloaded'});
          await page.waitForSelector(receipt,{visible:true});
          await layout();
          if(process.env.KQ_SKIP_JOURNEY_CAPTURES!=='1')await page.screenshot({path:resolve(output,`bilan-lecture-${width}.png`)});
        }
        if(variant==='result' && !farmObservationOnly){
          await page.waitForSelector(scene+'[data-phase=resolved]',{visible:true});
          assert.equal(await page.$eval(action,node=>node.textContent.trim()),'Continuer le cycle');
          assert.equal(await page.$$eval(action,nodes=>nodes.filter(n=>n.getClientRects().length).length),1);
          assert.equal(await page.$eval(action,node=>Boolean(node.compareDocumentPosition(node.closest('main').querySelector('[data-simulation-alerts]'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);
          assert.equal(await page.$eval(action,node=>{const r=node.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}),true,'Continuer visible sans défiler');
          assert.equal(await page.$eval(zone+' [data-culture-result]',n=>n.textContent.includes('Récolte estimée')),true);
          if(farmObservationOnly){
            assert.equal(await page.$eval(zone+' [data-culture-result] [aria-label="Santé"]',n=>n.getAttribute('aria-valuenow')),'100');
            assert.equal(await page.$eval(zone+' [data-culture-result] [aria-label="Réserve d’eau"]',n=>n.getAttribute('aria-valuenow')),'67');
          }
          await page.reload({waitUntil:'domcontentloaded'});
          await page.waitForSelector(scene+'[data-phase=resolved]',{visible:true});
          const before=(await fixture()).production.game;
          await page.$eval(action,node=>node.scrollIntoView({block:'center',behavior:'instant'}));
          if(process.env.KQ_SKIP_JOURNEY_CAPTURES!=='1')await page.screenshot({path:resolve(output,`${farmObservationOnly?'suivi-sans-des':'lancer-resultat'}-${width}.png`)});
          await press(action);
          await page.waitForSelector(scene,{hidden:true});
          await page.waitForSelector(next+' time,'+waiting+' time',{visible:true});
          await page.waitForFunction(()=>document.activeElement?.matches('[data-culture-next-summary], [data-culture-dice-waiting], [data-culture-waiting]'));
          assert.deepEqual((await fixture()).production.game,before);
          assert.equal((await mutations()).length,0,'Fermer le résultat ne rejoue ni le lancer ni la validation');
          assert.equal((await page.evaluate(prefix=>Object.keys(localStorage).filter(key=>key.startsWith(prefix)),readKey)).length,1);
          await page.reload({waitUntil:'domcontentloaded'});
          await page.waitForSelector(next+' time,'+waiting+' time',{visible:true});
          assert.equal(await page.$(scene),null);
          await page.goto(`${origin}/arene/placard?scenario=resume-care-dice&view=workshop`,{waitUntil:'domcontentloaded'});
          await page.waitForSelector('[data-plan-access-list]',{visible:true});
          await page.goto(url('result'),{waitUntil:'domcontentloaded'});
          await page.waitForSelector(next+' time,'+waiting+' time',{visible:true});
          assert.equal(await page.$(scene),null,'Le résultat ne réapparaît pas au retour dans la zone');
          await layout();
          if(process.env.KQ_SKIP_JOURNEY_CAPTURES!=='1')await page.screenshot({path:resolve(output,`lancer-replie-${width}.png`)});
        }
      }
      results.push({width,touch,firstRequiresOpening:true,unvalidatedStillVisible:true,unreadSurvivesReload:true,closedStaysClosed:true,settledFarmReceiptReadOnly:farmObservationOnly||undefined,nextTurnAvailable:true,simulationAlertsPreserved:farmObservationOnly||undefined,legacyScenariosHidden:farmObservationOnly||undefined,mutations:0});
    }
  } else if (zoneHealthOnly) {
    const runId='61000000-0000-4000-8000-000000000001';
    const dialog='dialog[data-warehouse-unified-zone][open]';
    const culture=dialog+' [data-zone-culture-panel]', care=dialog+' [data-zone-care-panel]';
    const brief=culture+' [data-culture-next-summary]', details=culture+' [data-zone-culture-details]';
    const gauge='[data-culture-health]', summary='[data-zone-health-summary]', toggle=summary+' [data-zone-health-toggle]';
    for (const width of [320,390,667,844,1280]) {
      const touch=width<1000;
      const press=async selector=>{
        await page.waitForSelector(selector,{visible:true});
        await page.$eval(selector,element=>element.scrollIntoView({block:'center',behavior:'instant'}));
        if(touch)await page.tap(selector);else await keyClick(selector);
      };
      await load('resume-care',width,'view=workshop');
      await press('[data-plan-access-list] > summary');
      await press('[data-plan-access-list] [data-grow-pick]');
      await page.waitForSelector(brief,{visible:true});
      assert.deepEqual(await page.$$eval(dialog+' [data-zone-section]',nodes=>nodes.map(node=>node.textContent)),['Culture','Soins','Mon bac','Effets']);
      assert.match(await page.$eval(brief,el=>el.textContent),/Prochain lancer.*temps réel/);
      assert.equal(await page.$eval(culture+' [data-culture-run-header] h1',el=>el.textContent),(await fixture()).production.game.varietyName);
      assert.equal(await page.$eval(details,el=>el.open),false,'Secondary statistics do not compete with the next action');
      assert.equal(await page.$eval(details+' [data-culture-timeline]',el=>el.checkVisibility()),false);
      await layout(); await screenshot('culture-prochain-geste-'+width);
      const settings=dialog+' [data-zone-settings-toggle]';
      assert.equal(await page.$eval(settings,el=>{
        const gear=el.getBoundingClientRect(), close=el.parentElement.querySelector('[aria-label="Fermer"]').getBoundingClientRect();
        const title=el.previousElementSibling.getBoundingClientRect();
        return gear.width>=44&&gear.height>=44&&title.right<=gear.left&&gear.right<=close.left&&close.right<=innerWidth;
      }),true,'Settings and close have independent touch targets');
      await press(settings);
      const settingsHeading=dialog+' [data-zone-settings-heading]';
      await page.waitForSelector(settingsHeading,{visible:true});
      await page.waitForFunction(selector=>document.activeElement?.matches(selector),{},settingsHeading);
      assert.equal(await page.$eval(settings,el=>el.getAttribute('aria-pressed')),'true');
      for(const action of ['furnish','dimensions','remove']){
        const available=await page.$eval(dialog+' [data-warehouse-zone-action='+action+']',el=>({label:el.textContent,visible:el.checkVisibility(),disabled:el.disabled}));
        assert.ok(available.visible&&available.label,action+' remains visible in Réglages');
        assert.equal(available.disabled,action!=='furnish','Active culture retains existing locks');
      }
      const history=dialog+' details:has(> summary)';
      assert.ok(await page.$$eval(history,els=>els.some(el=>!el.open&&el.querySelector('summary')?.textContent==='Installations de la zone')));
      await layout();
      await screenshot('zone-reglages-'+width);
      await press(dialog+' [data-zone-section=effects]');
      await page.waitForSelector(dialog+' [data-zone-equipment-effects]',{visible:true});
      assert.equal(await page.$eval(settings,el=>el.getAttribute('aria-pressed')),'false');
      await press(dialog+' [data-zone-section=culture]');
      await page.waitForSelector(brief,{visible:true});

      await press(details+' > summary');
      await page.waitForSelector(details+' [data-culture-timeline]',{visible:true});
      await press(details+' > summary');
      assert.equal(await page.$(culture+' '+gauge),null,'No health gauge in Culture');
      await press(brief+' [data-zone-next-care]');
      await page.waitForSelector(care+' [data-living-incidents]',{visible:true});
      assert.equal(await page.$eval(dialog+' [data-zone-section=care]',el=>el.getAttribute('aria-pressed')),'true');
      assert.equal((await mutations()).length,0,'Seeing the signs does not attempt an inspection or roll');
      await press(care+' '+toggle);
      await page.waitForSelector(care+' '+gauge,{visible:true});
      assert.equal(await page.$eval(care+' '+gauge,node=>node.getAttribute('aria-valuenow')),'100');
      assert.equal(await page.$eval(care+' '+toggle,node=>node.textContent),'Examiner les signes');
      assert.equal(await page.$eval(care+' [data-culture-first-clue]',node=>node.textContent),'Une feuille présente de très fines ponctuations claires.');
      assert.equal(await page.$eval(care+' '+toggle,node=>node.getAttribute('aria-expanded')),'false');
      await screenshot('zone-health-'+width);
      await press(care+' '+toggle);
      await page.waitForSelector(care+' [data-living-incidents]',{visible:true});
      assert.equal(await page.$eval(care+' '+toggle,node=>node.getAttribute('aria-expanded')),'true');
      await press(care+' '+toggle);
      await page.waitForSelector(care+' [data-living-incidents]',{hidden:true});
      await press(dialog+' [data-zone-section=culture]');
      await page.waitForSelector(brief,{visible:true});
      await layout();
      assert.equal((await mutations()).length,0);
      results.push({width,touch,zoneEntry:true,zoneSettings:true,effectsSeparate:true,briefBeforeDetails:true,healthOnlyInCare:true,inspection:true,returnToCulture:true,mutations:0});
    }
    for(const width of [390,844]){
      await load('resume-care-ready',width,'view=workshop');
      const press=async selector=>{
        const el=await page.waitForSelector(selector,{visible:true});
        await el.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
        await el.tap();
      };
      await press('[data-plan-access-list] > summary');
      await press('[data-plan-access-list] [data-grow-pick]');
      await page.waitForSelector(brief+' [data-zone-next-dice]',{visible:true});
      assert.equal(await page.$(culture+' [data-culture-decision]'),null);
      await press(brief+' [data-zone-next-dice]');
      await page.waitForSelector(culture+' [data-culture-decision]',{visible:true});
      assert.equal(await page.$eval(culture+' [data-culture-decision]',el=>el.dataset.phase),'prepare');
      assert.equal((await mutations()).length,0,'Opening the dice must not roll or pay');
      results.push({width,readyTurn:true,diceOpenedWithoutPlaying:true});
    }
    await load('resume-care-fragile',390,`view=game&run=${runId}&focus=care`);
    await page.waitForSelector(care+' '+gauge,{visible:true});
    assert.equal(await page.$eval(care+' '+gauge,node=>node.getAttribute('aria-valuenow')),'46');
    await page.waitForSelector(care+' [data-living-incidents]',{visible:true});
    assert.equal((await mutations()).length,0);
    results.push({focusCare:true,vitality:46,mutations:0});
    await load('zone-settings-old-bed',390,'view=workshop');
    await page.waitForSelector('[data-plan-access-list] > summary',{visible:true});
    await page.tap('[data-plan-access-list] > summary');
    await page.tap('[data-plan-access-list] [data-grow-pick]');
    const upgrade=dialog+' [data-warehouse-bed-upgrade]';
    await page.waitForSelector(upgrade+':enabled',{visible:true});
    assert.equal(await page.$(dialog+' [data-zone-section=soil]'),null);
    await page.tap(upgrade);
    const review='[data-warehouse-plan-review]';
    await page.waitForSelector(review,{visible:true});
    assert.equal((await mutations()).length,0,'A conversion quote does not buy the new bed');
    await page.tap(review+' [data-warehouse-action=reset]');
    await page.waitForSelector(review,{hidden:true});
    assert.equal((await mutations()).length,0,'Cancelling conversion leaves the saved plan unchanged');
    results.push({oldSupport:true,conversionQuote:true,cancel:true,mutations:0});
  } else if (inputOrderOnly) {
    for(const width of [390,844]){
      await load('resume-care-input-order-healthy',width,'view=workshop');
      const press=async sel=>{
        const el=await page.waitForSelector(sel,{visible:true});
        await el.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
        await el.tap();
      };
      const zone='dialog[data-warehouse-unified-zone][open]';
      const stock=zone+' [data-zone-care-reserve]';
      const cards=stock+' [data-care-stock-only]';
      const row=cards+' [data-incident-stock-row="CARE-ORGANIC-FEED"]';
      const buy=row+' [data-incident-order="CARE-ORGANIC-FEED"]';
      const confirm=row+' [data-incident-order-confirm="CARE-ORGANIC-FEED"]';
      const before=(await fixture()).production.cashCents;
      await press('[data-plan-access-list] > summary');
      await press('[data-plan-access-list] [data-warehouse-zone-chip]');
      await page.waitForSelector(zone+' [data-zone-culture-panel] [data-culture-run]',{visible:true});
      await press(zone+' [data-zone-section=care]');
      const irrigation=zone+' [data-zone-intrants]';
      await press(irrigation+' > summary');
      assert.match(await page.$eval(irrigation+' > summary',el=>el.textContent),/Solutions d’irrigation/);
      assert.equal(await page.$(zone+' [data-zone-restock]'),null);
      assert.equal(await page.$(zone+' [data-warehouse-supply]'),null,'The full shop is not copied into Soins');
      await press(irrigation+' > summary');
      await press(stock+' > details > summary');
      await press(cards+' [data-incident-category=input]');
      await page.waitForSelector(buy,{visible:true});
      const items=await page.$$eval(cards+' [data-incident-stock-row]',els=>els.map(el=>el.dataset.incidentStockRow));
      assert.equal(items.length,10);
      assert.equal(new Set(items).size,10);
      for(const soil of ['CARE-PERLITE','CARE-TERRALBA-LC1','CARE-VERMICOMPOST'])assert(!items.includes(soil));
      assert.equal(await page.$(cards+' [data-incident-product]'),null,'Stock mode never applies a product');
      await press(buy);
      assert.match(await page.$eval(cards+' [data-incident-order-quote]',el=>el.textContent),/100 charges.*5,90.*48 h de jeu/s);
      assert.equal((await mutations()).length,0);
      assert.equal(await page.$$('dialog[open]').then(els=>els.length),1);
      await press(confirm);
      await page.waitForFunction(sel=>document.querySelector(sel)?.textContent.includes('Vérifier la commande'),{},confirm);
      await press(confirm);
      await page.waitForSelector(row+' [data-incident-delivery]',{visible:true});
      const writes=await mutations();
      assert.equal(writes.length,2,'Retry transmits only the same checkout');
      assert.ok(writes.every(call=>call.method==='POST'&&call.path==='/api/arena/placard/care'&&call.body.requestKey===writes[0].body.requestKey));
      assert.equal((await fixture()).production.cashCents,before-590,'Only one debit despite the lost reply');
      assert.equal(await page.$(buy),null);
      const due=await page.$eval(row+' [data-incident-delivery]',el=>el.textContent.match(/arrivée le (.*) \(heure locale\)/)[1]);
      await press(zone+' button[aria-label="Fermer"]');
      await press('[data-warehouse-general-shop]');
      const shop='dialog[data-warehouse-shop][open]';
      await page.waitForSelector(shop,{visible:true});
      assert.equal(await page.$(shop+' [data-warehouse-shop-category="nutrition"]'),null);
      assert.equal(await page.$(shop+' select option[value="nutrition"]'),null);
      assert.equal(await page.$(shop+' [data-warehouse-supply]'),null);
      await press(shop+' [aria-label="Fermer le catalogue"]');
      const dashboard='dialog[data-warehouse-dashboard][open]';
      const openReserve=async()=>{
        const management='details:has([data-warehouse-open-reserve])';
        if(!await page.$(management+'[open]')) await press(management+' > summary');
        await press('[data-warehouse-open-reserve]');
        await page.waitForSelector(dashboard+' [data-warehouse-input-catalog]:enabled');
        await press(dashboard+' [data-warehouse-input-catalog]');
      };
      await openReserve();
      const reserveItem=dashboard+' [data-warehouse-supply="CARE-ORGANIC-FEED"]';
      await page.waitForFunction((sel,due)=>document.querySelector(sel)?.textContent.includes(due),{},reserveItem,due);
      assert.equal(await page.$eval(reserveItem+' [data-supply-stock]',el=>el.dataset.supplyStock),'0','still in transit in the reserve');
      await press(dashboard+' [aria-label="Fermer le bilan"]');
      await press('[data-plan-access-list] [data-warehouse-zone-chip]');
      await page.waitForSelector(zone+' [data-zone-culture-panel] [data-culture-run]',{visible:true});
      await press(zone+' [data-zone-section=care]');
      await press(stock+' > details > summary');
      await press(cards+' [data-incident-category=input]');
      await page.waitForSelector(row+' [data-incident-delivery]',{visible:true});
      await page.evaluate(()=>window.__control.receiveCareOrder());
      await press(row+' [data-incident-delivery] + button');
      await page.waitForFunction(sel=>document.querySelector(sel)?.textContent.includes('1 charge en réserve'),{},row);
      assert.equal(await page.$(row+' [data-incident-product]'),null);
      await layout(); await screenshot('soins-reserve-sans-incident-'+width);
      await press(zone+' button[aria-label="Fermer"]');
      await openReserve();
      await page.waitForSelector(reserveItem+' [data-supply-stock="1"]',{visible:true});
      results.push({width,healthyBed:true,oneStockList:true,solutionsSeparate:true,costAndDelay:true,retrySameKey:true,oneDebit:true,arrivedInReserve:true,noTreatment:true});
    }
    for(const width of [390,844]){
      await load('resume-care-input-order',width,'view=workshop');
      const activate = async selector=>{
        const el=await page.waitForSelector(selector,{visible:true});
        await el.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
        await el.tap();
      };
      await activate('[data-plan-access-list] > summary');
      await activate('[data-plan-access-list] [data-warehouse-zone-chip]');
      const zone='[data-warehouse-unified-zone][open]';
      await page.waitForSelector(zone+' [data-zone-culture-panel] [data-culture-run]',{visible:true});
      await activate(zone+' [data-zone-section=care]');
      await activate(zone+' [data-zone-health-toggle]');
      assert.equal(await page.$eval(zone+' [data-zone-care-reserve]',el=>el.hidden),true);
      await activate(zone+' [data-incident-treatment] [data-incident-category=input]');
      await page.waitForSelector(zone+' [data-incident-stock-row]',{visible:true});
      const rows=await page.$$eval(zone+' [data-incident-stock-row]',els=>els.map(el=>el.dataset.incidentStockRow));
      assert.equal(rows.length,10);
      assert.equal(new Set(rows).size,10);
      for(const soil of ["CARE-PERLITE","CARE-TERRALBA-LC1","CARE-VERMICOMPOST"])assert(!rows.includes(soil));
      assert.equal(await page.$$eval('dialog[open]',els=>els.length),1);
      const buy=zone+' [data-incident-order="CARE-ORGANIC-FEED"]';
      await activate(buy);
      const quote=zone+' [data-incident-order-quote]';
      assert.match(await page.$eval(quote,n=>n.textContent),/5,90.*48 h de jeu/s);
      assert.equal(await page.$$eval('dialog[open]',els=>els.length),1,'No shopping dialog over the zone');
      assert.equal((await mutations()).length,0);
      await layout(); await screenshot('soins-intrants-apport-'+width);
      results.push({width,oneZoneDialog:true,tenCareRows:true,soilExcluded:true,quoteInPlace:true,noMutations:true});
    }
  } else if (resumeCareOnly) {
    const runId='61000000-0000-4000-8000-000000000001';
    const gauge='[data-culture-health]', toggle='[data-culture-followup-toggle]';
    const assertHealth=async (value,label,segments)=>{
      await page.waitForSelector(gauge,{visible:true});
      const health=await page.$eval(gauge,node=>({
        value:node.getAttribute('aria-valuenow'),label:node.getAttribute('aria-valuetext'),
        visible:node.parentElement.textContent.trim(),
        segments:[...node.querySelectorAll('i')].map(part=>part.style.inlineSize),
      }));
      assert.deepEqual(health,{value:String(value),label,visible:label,segments});
    };
    for (const width of [320,390,844,1280]) {
      await load('resume-care',width,`view=game&run=${runId}`);
      const glance='[data-culture-at-a-glance]', clue=glance+' [data-culture-first-clue]', surface='[data-living-incidents]';
      await page.waitForSelector(clue,{visible:true});
      const summary=await page.$eval(glance,element=>({
        displayedClue:element.querySelector('[data-culture-first-clue]').textContent,
        future:element.querySelector('time')?.dateTime,
        beforeCalendar:!!(element.compareDocumentPosition(document.querySelector('[data-culture-timeline]'))&Node.DOCUMENT_POSITION_FOLLOWING),
        isCollapsed:element.querySelector('[data-culture-options]').hidden,
      }));
      assert.equal(summary.displayedClue,'Une feuille présente de très fines ponctuations claires.');
      assert.doesNotMatch(await page.$eval(clue,element=>element.parentElement.textContent),/acarien|mites|points minuscules se déplacent/i);
      assert(summary.future && summary.beforeCalendar && summary.isCollapsed);
      assert.equal(await page.$$eval('[data-culture-dice-waiting]',items=>items.length),1);
      await layout(); await screenshot(`culture-glance-${width}`);
      await page.$eval(toggle,element=>element.scrollIntoView({block:'center',behavior:'instant'}));
      if(width<1000)await page.tap(toggle);else{await page.focus(toggle);await page.keyboard.press('Enter');}
      await page.waitForSelector(surface,{visible:true});
      const fieldGuide = surface + ' [data-care-field-guide] > summary';
      await page.$eval(fieldGuide,element=>element.scrollIntoView({block:'center',behavior:'instant'}));
      if(width<1000)await page.tap(fieldGuide);else{await page.focus(fieldGuide);await page.keyboard.press('Enter');}
      await page.waitForSelector(surface+' [data-care-field-guide] input[type=search]',{visible:true});
      assert.equal(await page.$eval(surface+' [data-care-field-guide] input',element=>element.value),'','No answer pre-filled');
      assert.equal((await mutations()).length,0,'Opening the observation and the field guide does not inspect or spend');
      await load('resume-care',width,`view=game&run=${runId}&focus=care`);
      await page.waitForSelector('[data-culture-dice-waiting] time',{visible:true});
      await page.waitForSelector('[data-culture-timeline] [data-culture-next-event]',{visible:true});
      assert.doesNotMatch(await page.$eval('[data-culture-next-event]',node=>node.textContent),/Prochain lancer dans/);
      assert.match(await page.$eval('[data-culture-dice-waiting]',node=>node.textContent),/temps réel/);
      await page.waitForSelector(surface,{visible:true});
      await page.waitForFunction(()=>document.activeElement?.hasAttribute('data-living-incidents'));
      assert.match(await page.$eval(surface,node=>node.textContent),/Examiner de plus près/);
      await assertHealth(100,'En forme',Array(10).fill('100%'));
      assert.equal(await page.$eval('[data-culture-followup-status]', node=>node.textContent), 'Des signes à examiner');
      assert.equal(await page.$('[data-culture-decision]'),null,'The dice did not open to enable inspection');
      assert.equal((await mutations()).length,0,'Following a village alert does not inspect or spend');
      assert.equal(await page.$eval(surface,node=>!!node.closest('[data-culture-followup]')),true);
      await layout(); await screenshot(`followup-waiting-${width}`);
      results.push({width,waitingForDice:true,visibleClue:true,glanceBeforeTimeline:true,focusOnActualCarePanel:true,inspectionAvailable:true,noMutations:true});
    }
    await load('resume-care-calm',320,`view=game&run=${runId}`);
    await assertHealth(100,'En forme',Array(10).fill('100%'));
    assert.equal(await page.$eval(toggle,node=>node.getAttribute('aria-expanded')),'false');
    assert.equal(await page.$('[data-culture-tab=care]'),null);
    assert.equal((await mutations()).length,0);
    await layout(); await screenshot('followup-calm-320');
    results.push({width:320,healthyCollapsed:true,noCareBadge:true,graphicalHealth:true});
    await load('resume-care-fragile',390,`view=game&run=${runId}`);
    await assertHealth(46,'Fragilisée',['100%','100%','100%','100%','60%','0%','0%','0%','0%','0%']);
    assert.equal(await page.$eval(toggle,node=>node.getAttribute('aria-expanded')),'false');
    assert.equal((await mutations()).length,0);
    await layout(); await screenshot('followup-fragile-390');
    results.push({width:390,partialGauge:true,graphicalHealth:true,noMutations:true});
    for (const width of [390,1280]) {
      await load('resume-care-ready',width,`view=game&run=${runId}`);
      const cardsTab='[data-culture-tab=cards]', diceLink='[data-culture-turn-followup] button';
      const activate=async selector=>{
        await page.waitForSelector(selector,{visible:true});
        await page.$eval(selector,node=>node.scrollIntoView({block:'center',behavior:'instant'}));
        if(width<1000)await page.tap(selector);else await page.click(selector);
      };
      await page.waitForSelector('[data-culture-decision]',{visible:true});
      assert.equal(await page.$('[data-culture-tab=care]'),null,'No health tab in the dice carousel');
      await activate(cardsTab);
      await page.waitForSelector('[data-culture-hand]',{visible:true});
      const turn=await page.$eval('[data-culture-play]',node=>[node.dataset.cultureStage,node.dataset.culturePhase]);
      const hand=await page.$eval('[data-hand-capacity]',node=>node.textContent);
      await activate(diceLink);
      await page.waitForSelector('[data-living-incidents]',{visible:true});
      assert.equal(await page.$eval(toggle,node=>node.getAttribute('aria-expanded')),'true');
      await activate('[data-culture-followup-return]');
      await page.waitForFunction(()=>document.activeElement?.closest('[data-culture-turn-followup]'));
      assert.equal(await page.$eval(cardsTab,node=>node.getAttribute('aria-selected')),'true');
      assert.deepEqual(await page.$eval('[data-culture-play]',node=>[node.dataset.cultureStage,node.dataset.culturePhase]),turn);
      assert.equal(await page.$eval('[data-hand-capacity]',node=>node.textContent),hand);
      assert.equal((await mutations()).length,0);
      await layout(); await screenshot(`followup-back-to-turn-${width}`);
      results.push({width,readyTurn:true,sameHand:true,samePhase:true,focusRestored:true,noMutations:true});
    }
  } else if (trimJourneyOnly) {
    const row = id => `[data-harvest-id="${id}"]`;
    const marker = id => `[data-guide-trim-flower-id="${id}"]`;
    const selected = row(targetId);
    const readOnly = async () => {
      assert.equal((await mutations()).length, 0, 'Navigation and fixture refresh use only GET requests');
      assert.deepEqual(await page.evaluate(() => window.__unexpected), []);
      await layout();
    };
    const harvestState = async state => page.waitForSelector(`${selected}[data-harvest-state="${state}"]`, { visible: true });
    const blocked = async () => {
      assert.equal(await page.$(`${selected} [data-harvest-action="arena"]`), null, 'Jury entry requires both confirmed prerequisites');
      assert.equal(await page.$eval(selected, node => /Prêt(?:e)? pour le jury/.test(node.textContent)), false, 'No ready-to-jury claim on an unready harvest');
    };
    for (const width of [320, 390, 1440]) {
      await load('trim-journey', width, `view=harvests&flower=${targetId}`);
      await harvestState('trim'); await blocked();
      const assertPrimary = async (id, kind) => {
        assert.equal(await page.$$eval(`${row(id)} [data-harvest-primary=true]`, nodes=>nodes.length), 1);
        assert.equal(await page.$eval(`${row(id)} [data-harvest-primary=true]`, node=>node.getAttribute('data-harvest-action')),kind);
        assert.equal(await page.$eval(`${row(id)} [data-harvest-lot-details]`, node=>node.open),false);
      };
      await assertPrimary(targetId,'trim');
      const initialProduction = (await fixture()).production;
      assert.equal(await page.$$eval('[data-harvest-id]', nodes => nodes.length), 2, 'Two homonymous harvests remain distinct');
      await page.$eval(selected, node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await screenshot(`trim-journey-required-${width}`);
      if(width<=390){
        const selector=`${selected} [data-harvest-primary=true]`;
        await page.$eval(selector, node=>node.scrollIntoView({block:'center',behavior:'instant'}));
        await page.tap(selector);
      }else await keyClick(`${selected} [data-harvest-primary=true]`);
      await page.waitForSelector(`${marker(targetId)}[data-trim-followed="true"]`, { visible: true });
      const url = new URL(page.url());
      for (const [name, value] of Object.entries({ view: 'workshop', section: 'processing', workshop: 'trim', flower: targetId, from: 'harvests', fromFlower: targetId })) assert.equal(url.searchParams.get(name), value);
      assert.equal(await page.$(`${marker(decoyId)}[data-trim-followed="true"]`), null, 'The homonym is never selected instead of the requested harvest');
      await page.evaluate(id => window.__control.trim(id, 'complete'), decoyId);
      await page.waitForSelector(`${marker(decoyId)}[data-guide-trim-state="complete"]`);
      assert.equal((await fixture()).flowers.find(flower => flower.id === targetId).trim.status, 'required', 'Completing the homonym never clears the selected harvest');
      await page.evaluate(id => window.__control.trim(id, 'partial'), targetId);
      await page.waitForFunction(selector => document.querySelector(selector)?.getAttribute('aria-valuenow') === '120', {}, `${marker(targetId)} [role="meter"]`);
      assert.equal(await page.$eval(`${marker(targetId)} [role="meter"]`, node => node.getAttribute('aria-valuemax')), '360');
      assert.match(await page.$eval(`${marker(targetId)} [role="meter"]`, node => node.getAttribute('aria-valuetext')), /120 g\s*\/\s*360 g/, 'Confirmed trim progress displays grams');
      await page.$eval(marker(targetId), node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await readOnly(); await screenshot(`trim-journey-partial-workshop-${width}`);
      await keyClick('[data-placard-back="harvests"]');
      await harvestState('trim'); await blocked();
      await page.waitForFunction(id => document.activeElement?.getAttribute('data-harvest-id') === id, {}, targetId);
      assert.match(await page.$eval(selected, node => node.textContent), /Trim partiel/);
      assert.match(await page.$eval(selected, node => node.textContent), /120 g sur 360 g/);
      await page.evaluate(id => window.__control.trim(id, 'complete'), targetId);
      await harvestState('jury');
      await assertPrimary(targetId,'arena');
      await keyClick(`${selected} [data-harvest-action="arena"]`);
      await page.waitForSelector(`[data-culture-training-flower="${targetId}"]`, { visible: true });
      assert.equal(new URL(page.url()).searchParams.get('flower'), targetId);
      assert.equal(new URL(page.url()).searchParams.get('from'), 'harvests');
      assert.equal(await page.$eval(`[data-culture-training-flower="${targetId}"]`, node => node.disabled), false);
      assert(await page.$(`#placard-flower-${targetId}[data-requested="true"]`), 'Jury retains exact requested flower identity');
      await page.focus(`[data-culture-training-flower="${targetId}"]`);
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-culture-training-flower')), targetId, 'Jury action is keyboard reachable without submitting it');
      await screenshot(`trim-journey-ready-jury-${width}`); await readOnly();
      assert.deepEqual((await fixture()).production, initialProduction, 'The entire production remains unchanged across navigation');
      await keyClick('[data-placard-back="harvests"]'); await harvestState('jury');
      await page.waitForFunction(id => document.activeElement?.getAttribute('data-harvest-id') === id, {}, targetId);
      results.push({ width, scenario: 'harvests → exact homonymous trim lot → confirmed partial grams → focused return → ready jury → focused return', keyboard: true, mutations: 0 });
      await load('trim-journey', width, `view=harvests&flower=${targetId}&trimCase=sale`);
      await harvestState('ready'); await assertPrimary(targetId,'market');
      await keyClick(`${selected} [data-harvest-primary=true]`);
      await page.waitForSelector(`[data-commerce-flower="${targetId}"][data-commerce-lot="raw:${targetId}"]`, {visible:true});
      assert.equal(new URL(page.url()).searchParams.get('flower'), targetId);
      assert.equal(new URL(page.url()).searchParams.get('fromFlower'), targetId);
      await screenshot(`trim-journey-exact-commerce-${width}`);
      await keyClick('[data-placard-back="harvests"]');await harvestState('ready');
      await page.waitForFunction(id => document.activeElement?.getAttribute('data-harvest-id') === id, {}, targetId);
      await readOnly();
      results.push({ width, scenario:'judged harvest → same lot on Market with a homonym → focused return', mutations:0 });
      for (const trimCase of ['unknown', 'malformed', 'curing-required', 'curing-ready', 'legacy', 'queued', 'locked']) {
        await load('trim-journey', width, `view=harvests&flower=${targetId}&trimCase=${trimCase}`);
        const state = trimCase === 'legacy' ? 'jury' : trimCase === 'queued' ? 'queued' : trimCase === 'locked' ? 'duel' : trimCase.startsWith('curing') ? 'curing' : 'trim-check';
        await harvestState(state);
        if (['unknown', 'malformed', 'curing-required', 'curing-ready'].includes(trimCase)) await blocked();
        if (trimCase === 'curing-required') assert(await page.$(`${selected} [data-harvest-action="trim"]`), 'Trim can start during curing');
        if (trimCase === 'curing-ready') assert.equal(await page.$(`${selected} [data-harvest-action="trim"]`), null, 'Completed trim does not restart while curing');
        if (trimCase === 'legacy') assert(await page.$(`${selected} [data-harvest-action="arena"]`), 'Known absence in the complete pending ledger remains eligible');
        if (['queued', 'locked'].includes(trimCase)) assert.match(await page.$eval(`${selected} [data-harvest-action="arena"]`, node => node.textContent), /Suivre le duel/);
        if (['unknown', 'malformed'].includes(trimCase)) {
          assert.match(await page.$eval(selected, node => node.textContent), /Trim à vérifier/);
          await page.$eval(selected, node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await screenshot(`trim-journey-${trimCase}-${width}`);
          await page.evaluate(id => { window.__control.trim(id, 'complete'); window.__control.trimEvidence('known'); }, targetId);
          await keyClick('button[aria-label="Actualiser les récoltes"]');
          await harvestState('jury');
          assert(await page.$(`${selected} [data-harvest-action="arena"]`), 'A confirmed GET refresh restores jury eligibility');
        }
        await readOnly();
        results.push({ width, scenario: trimCase, missingEvidenceNeverReady: true, readOnlyRecovery: ['unknown', 'malformed'].includes(trimCase), mutations: 0 });
      }
    }
  }
  if (cultureBadgesOnly) {
    const runQuery = 'view=game&run=61000000-0000-4000-8000-000000000001';
    const cardTab = '[data-culture-tab="cards"]', careTab = '[data-culture-tab="care"]';
    const intervention = '[data-care-section="intervention"]', products = '[data-care-reserve-toggle]';
    async function expectCount(scope, count) {
      await page.waitForFunction((scope, count) => {
        const node = document.querySelector(scope)?.querySelector('[data-action-count]');
        return count > 0 ? node?.getAttribute('data-action-count') === String(count) && node.querySelector('[aria-hidden="true"]')?.textContent.trim() === String(count) : !node;
      }, {}, scope, count);
    }
    async function panel(id) {
      await keyClick(`[data-culture-tab="${id}"]`);
      await page.waitForSelector(`[data-culture-panel="${id}"]:not([hidden])`, { visible: true });
    }
    async function loadBadges(badgeCase = 'base', width = 390, query = '') {
      await load('culture-carousel', width, `${runQuery}&badgeCase=${badgeCase}${query ? '&' + query : ''}`);
      // The real Shell lazy-loads the culture screen. Wait for its actual
      // controls before reading badges, including on the first cold Vite load.
      await page.waitForSelector('[data-culture-carousel]', { visible: true, timeout: 240000 });
    }
    async function openCare() {
      await panel('care'); await keyClick(intervention);
      await page.waitForSelector('[data-care-basic]');
    }
    async function openProducts() {
      if (!await page.$eval(products, node => node.getAttribute('aria-expanded') === 'true')) await keyClick(products);
      await page.waitForSelector('[data-care-reserve-status="ready"]', { visible: true });
    }
    const gameSnapshot = () => page.evaluate(() => {
      const production = { ...window.__fixture().production };
      delete production.milestones;
      return JSON.stringify(production);
    });
    const guideSnapshot = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(key => /farm-guide|farm-progress/.test(key)).map(key => [key, localStorage.getItem(key)])));
    for (const width of [320, 390, 1440]) {
      await loadBadges('base', width);
      await expectCount(cardTab, 2); await expectCount(careTab, 4);
      assert.equal(await page.$('img[src*="culture-desk"]'), null, 'The wide Culture illustration is no longer mounted');
      assert.equal(await page.$$eval('[data-culture-tab] img', nodes => nodes.length), 6, 'Each tab retains its own illustration');
      assert.equal((await fixture()).production.milestones.includes('health-read'), false, 'Availability preload does not mark health as read');
      assert.deepEqual((await fixture()).production, (await fixture()).initial, 'The first badge read preserves the entire game and lesson milestones');
      const before = await gameSnapshot(), guideBefore = await guideSnapshot();
      const badgeGeometry = await page.$$eval('[data-culture-tab] [data-action-count]', nodes => nodes.map(node => {
        const rect = node.getBoundingClientRect(), css = getComputedStyle(node);
        return { width: rect.width, height: rect.height, text: node.textContent, title: node.getAttribute('title'), ariaLabel: node.getAttribute('aria-label'), color: css.color, background: css.backgroundColor, border: css.borderColor };
      }));
      assert(badgeGeometry.every(item => item.width <= 40 && item.height <= 32), 'Action counts remain small badges');
      assert(badgeGeometry.every(item => /[1-9].*(action|carte|soin)/.test(item.title)), 'A written accessible meaning accompanies every count');
      await panel('cards'); await expectCount(cardTab, 2);
      assert.equal(await page.$eval('[data-hand-filter="playable"] b', node => Number(node.textContent)), 2, 'Badge counts distinct playable choices, not 16 stock copies or duplicate cards');
      await panel('play'); await page.focus('[data-culture-tab="play"]'); await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-culture-tab') === 'care');
      await keyClick(intervention); await expectCount(intervention, 4); await expectCount(products, 3);
      await openProducts();
      await expectCount('[data-care-rayon="input"]', 2);
      await expectCount('[data-care-rayon="pbi"]', 1);
      await expectCount('[data-care-rayon="context"]', 2);
      await page.focus(intervention); await page.keyboard.press('ArrowLeft');
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-care-section') === 'overview');
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-care-section') === 'intervention');
      await panel('cards'); await panel('care');
      assert.equal(await page.$eval(products, node => node.getAttribute('aria-expanded')), 'true', 'Badge navigation preserves the open reserve');
      assert.equal(await gameSnapshot(), before, 'Navigation never spends cash, XP, stock or hours');
      assert.deepEqual(await guideSnapshot(), guideBefore, 'Badges and navigation do not auto-complete the tutorial');
      assert.equal((await mutations()).length, 0);
      await layout(); await screenshot(`culture-badges-care-${width}`);
      await panel('play'); await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await screenshot(`culture-badges-play-${width}`);
      results.push({ width, distinctPlayableChoices: 2, usableProductTypes: 3, affordableMaintenance: 1, smallBadges: badgeGeometry, noHero: true, sixTabIllustrations: true, keyboard: true, noOverflow: true, noNavigationMutationsOrGuideCompletion: true });
    }
    for (const [name, expected] of [['xp-zero', 0], ['stock-zero', 0], ['rolled', 2], ['resolved', 0]]) {
      await loadBadges(name); await expectCount(careTab, 4); await expectCount(cardTab, expected);
      await panel('cards');
      assert.equal(await page.$eval('[data-hand-filter="playable"] b', node => Number(node.textContent)), expected);
      assert.equal((await mutations()).length, 0);
      results.push({ case: name, playableChoices: expected, cardRulesAndStockHonored: true });
    }
    for (const [name, total, usable] of [['zero', 0, 0], ['poor-care', 3, 3], ['used-input', 2, 1], ['late', 3, 2], ['finished-care', 0, 0]]) {
      await loadBadges(name); await expectCount(cardTab, name === 'finished-care' ? 0 : name === 'late' ? 1 : 2);
      await openCare();
      if (name !== 'finished-care') await page.waitForSelector('[data-care-cash][data-cash-cents]');
      await expectCount(careTab, total); await expectCount(intervention, total); await expectCount(products, usable);
      assert.equal((await mutations()).length, 0);
      results.push({ case: name, careChoices: total, usableProductTypes: usable, unavailableChoicesExcluded: true });
    }
    for (const mode of ['pending', 'error', 'malformed']) {
      await loadBadges('base', 390, `careMode=${mode}`);
      await expectCount(cardTab, 2); await expectCount(careTab, null);
      assert.equal(await page.$(`${careTab} [data-action-count="0"]`), null, 'Unknown care availability is never presented as zero');
      await openCare(); await expectCount(intervention, null); await expectCount(products, null);
      await page.evaluate(() => { window.__control.careMode('known'); window.__control.resolve(); });
      await keyClick('[data-culture-care] button[aria-label="Actualiser la trésorerie"]');
      await expectCount(careTab, 4); await expectCount(products, 3);
      assert.equal((await mutations()).length, 0);
      results.push({ case: mode, unknownHasNoFalseZeroOrGreen: true, readOnlyRecovery: true });
    }
    await loadBadges('base', 390, 'careMode=no-price'); await expectCount(careTab, 3);
    await openCare(); await expectCount(products, 3); await expectCount(intervention, 3);
    assert.equal(await page.$eval('[data-care-basic]', node => node.disabled), true, 'Missing server maintenance quote excludes only that action');
    assert.equal((await mutations()).length, 0);
    results.push({ missingMaintenanceQuote: true, verifiedProductsStillCounted: 3, noInventedPrice: true });

    await loadBadges('target-input'); await openCare(); await openProducts();
    await keyClick('[data-care-rayon="input"]');
    await page.evaluate(() => { window.__control.allowPlay(true); window.__control.careMutationMode('pending'); });
    await keyClick('[data-care-product="CARE-VERMICOMPOST"] [data-care-product-buy]');
    await page.waitForFunction(() => window.__calls.some(call => call.method === 'POST' && call.path.endsWith('/care')));
    await expectCount(careTab, null); await expectCount(cardTab, null); await expectCount(products, null);
    await page.evaluate(() => { window.__control.careMutationMode('known'); window.__control.resolve(); });
    await expectCount(careTab, 5); await expectCount(products, 4); await expectCount('[data-care-rayon="input"]', 3);
    const purchased = (await fixture()).production;
    const code = 'CARE-VERMICOMPOST';
    assert.equal(purchased.careAreaInventory[code], 2, 'The quoted purchase supplies two square metres');
    const sectorList = '[data-culture-room] select:has(option[value^="culture-1:"])';
    for (const x of [0, 1]) {
      const target = { zoneId: 'culture-1', x, y: 0 };
      const remaining = 2 - x;
      await keyClick('[data-care-product="CARE-VERMICOMPOST"] [data-care-product-use]');
      await page.waitForSelector(sectorList, { visible: true });
      await page.focus(sectorList);
      await page.keyboard.press('Home');
      await page.keyboard.press('ArrowDown');
      await page.waitForFunction((selector, cell) => document.querySelector(selector)?.value === cell, {}, sectorList, `culture-1:${x}:0`);
      assert.equal((await fixture()).production.careAreaInventory[code], remaining, 'Choosing a square reserves no stock');
      assert.equal((await mutations()).length, x + 1);
      await button('Traiter cette case', '[data-culture-room]');
      await page.waitForFunction((code, previous) => window.__fixture().production.careAreaInventory[code] === previous - 1, {}, code, remaining);
      await page.waitForSelector('[data-pbi-instructions]', { hidden: true });
      const current = (await fixture()).production;
      assert.deepEqual(current.game.care.applications.at(-1), { productCode: code, stageIndex: 0, target });
      assert.deepEqual((await mutations()).at(-1).body.target, target);
      assert.equal(current.cashCents, purchased.cashCents);
      if (x === 0) {
        await expectCount(careTab, 3); await expectCount(products, 2); await expectCount('[data-care-rayon="input"]', 1);
      }
    }
    await expectCount(careTab, 2); await expectCount(products, 1); await expectCount('[data-care-rayon="input"]', 0);
    assert.equal((await mutations()).length, 3, 'One purchase and two confirmed square metres were submitted');
    results.push({ explicitPurchaseRefreshesCounts: true, purchaseM2: 2, keyboardTargetedM2: 2, remainingM2: 0, useExcludesOtherInputsForThisStage: true, busyHasNoGreen: true, mutationCount: 3 });

    await loadBadges('base'); await openCare(); await expectCount(careTab, 4);
    await page.evaluate(() => { window.__control.allowPlay(true); window.__control.careMutationMode('lost'); });
    await keyClick('[data-care-basic]');
    await page.waitForFunction(() => document.querySelector('[data-care-basic]')?.textContent.includes('Vérifier'));
    await expectCount(careTab, null); await expectCount(products, null);
    const lost = await fixture();
    await keyClick('[data-care-basic]'); await expectCount(careTab, 3); await expectCount(products, 3);
    assert.equal((await fixture()).production.cashCents, lost.production.cashCents, 'Recovery reuses the receipt without a second debit');
    const recoverWrites = await mutations();
    assert.equal(recoverWrites.length, 2); assert.equal(recoverWrites[0].body.requestKey, recoverWrites[1].body.requestKey);
    results.push({ unresolvedCareReceiptHasNoGreen: true, recoveryRefreshesCounts: true, sameKeyNoSecondDebit: true });

    await loadBadges('base'); await expectCount(cardTab, 2); await panel('cards');
    await keyClick('[data-action-card="BOTTE-005"]');
    await page.waitForSelector('[data-card-choice]', { visible: true });
    await expectCount(cardTab, null); await expectCount(careTab, null);
    await page.evaluate(() => { window.__control.allowPlay(true); window.__control.actionMode('pending'); });
    await keyClick('[data-culture-confirm-card]');
    await page.waitForFunction(() => window.__calls.some(call => call.method === 'POST' && call.path.endsWith('/cards')));
    await expectCount(cardTab, null); await expectCount(careTab, null);
    await page.evaluate(() => { window.__control.actionMode('known'); window.__control.resolve(); });
    await page.waitForSelector('[data-card-choice]', { hidden: true });
    await expectCount(cardTab, 0); await expectCount(careTab, 4);
    assert.equal((await fixture()).production.supportInventory['BOTTE-005'], 8, 'One explicit card play consumes exactly one copy');
    assert.equal((await mutations()).length, 1);
    results.push({ cardConfirmationAndBusyHideCounts: true, playedPreparationClearsPlayableBadge: true, oneCopyConsumed: true });

    await loadBadges('stage-transition', 390, 'careMode=pending-first');
    await expectCount(careTab, null);
    await page.evaluate(() => window.__control.allowPlay(true));
    await keyClick('[data-culture-primary-action]');
    await page.waitForSelector('[data-culture-play][data-culture-phase="resolved"]');
    await expectCount(careTab, 3);
    await page.evaluate(() => window.__control.resolve());
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await expectCount(careTab, 3);
    assert.equal((await mutations()).length, 1);
    results.push({ stageTransitionExcludesLatePbi: true, latePreviousQuoteCannotRestoreOldCount: true });
  } else if (cultureQualityOnly) {
    const runQuery = 'view=game&run=61000000-0000-4000-8000-000000000001';
    const qualityLink = '[data-care-quality-link]';
    const careTabs = () => page.$$eval('[data-care-section]', nodes => nodes.map(node => node.dataset.careSection));
    const snapshot = () => page.evaluate(() => {
      // The local lesson records the first health read; it is not a game action.
      const production = { ...window.__fixture().production };
      delete production.milestones;
      return JSON.stringify(production);
    });
    async function panel(id) {
      await keyClick(`[data-culture-tab="${id}"]`);
      await page.waitForSelector(`[data-culture-panel="${id}"]:not([hidden])`, { visible: true });
    }
    async function openQuality(key) {
      await page.focus(qualityLink); await page.keyboard.press(key);
      await page.waitForSelector('[data-culture-panel="harvest"]:not([hidden])', { visible: true });
      await page.waitForFunction(() => document.activeElement?.dataset.cultureTab === 'harvest' || document.activeElement?.dataset.culturePanel === 'harvest');
      assert(await page.evaluate(() => document.activeElement.checkVisibility() && !document.activeElement.closest('[inert]')), 'Quality navigation moves focus out of the hidden care panel');
      assert.match(await page.$eval('[data-culture-panel="harvest"]', node => node.textContent), /CBD|CBG|THC/, 'The destination includes actual variety analyses');
      await layout();
    }
    for (const width of (process.env.KQ_QUALITY_AUDIT_WIDTHS?.split(',').map(Number) ?? [320, 390, 1440])) {
      await load('culture-carousel', width, runQuery);
      await page.waitForSelector('[data-culture-carousel]');
      const before = await snapshot();
      await panel('care');
      assert.deepEqual(await careTabs(), ['overview', 'intervention'], 'Campaign care has no empty quality tab');
      assert.equal(await page.$eval(qualityLink, node => node.textContent.trim()), 'Qualité des variétés');
      assert.equal(await page.$eval(qualityLink, node => node.getAttribute('role')), null, 'The destination action is a button outside the care tablist');
      assert.equal(await page.$eval(qualityLink, node => !!node.closest('[role="tablist"]')), false);
      await page.focus('[data-care-section="overview"]'); await page.keyboard.press('End');
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.careSection), 'intervention', 'Keyboard care navigation stops at the final real tab');
      await keyClick('[data-care-reserve-toggle]');
      await page.waitForSelector('[data-care-reserve-status="ready"]', { visible: true });
      await page.$eval(qualityLink, node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await screenshot(`culture-quality-campaign-${width}`);
      await openQuality('Enter');
      await screenshot(`culture-quality-destination-${width}`);
      await panel('care');
      assert.equal(await page.$eval('[data-care-section="intervention"]', node => node.getAttribute('aria-selected')), 'true');
      assert.equal(await page.$eval('[data-care-reserve-toggle]', node => node.getAttribute('aria-expanded')), 'true', 'Returning to care preserves the open product reserve');
      await openQuality('Space'); await panel('care');
      assert.equal(await snapshot(), before, 'Reading quality preserves production, funds, care and inventory');
      assert.equal((await mutations()).length, 0);
      assert.deepEqual(await page.evaluate(() => window.__unexpected), []);
      results.push({ width, campaignDirectQualityAction: true, noEmptyQualityTab: true, keyboardEnterAndSpace: true, visibleDestinationFocus: true, realAnalysisVisible: true, interventionAndReservePreserved: true, noMutations: true });

      await load('culture-carousel-complete', width, runQuery); await panel('care');
      const completeBefore = await snapshot();
      assert.deepEqual(await careTabs(), ['overview', 'intervention']);
      await openQuality('Enter');
      assert.match(await page.$eval('[data-culture-tab="harvest"]', node => node.textContent), /Récoltes/);
      assert.equal(await snapshot(), completeBefore); assert.equal((await mutations()).length, 0);
      results.push({ width, finalCampaignQualityDestination: true, noMutations: true });

      await load('culture-carousel-dead', width, runQuery); await panel('care');
      assert.deepEqual(await careTabs(), ['overview', 'intervention']);
      assert.equal(await page.$(qualityLink), null, 'A lost campaign has no quality destination');
      assert.equal(await page.$('[data-care-section="quality"]'), null);
      assert.equal((await mutations()).length, 0); await layout();
      results.push({ width, deadCampaignNoQualityLinkOrTab: true, noMutations: true });

      await load('culture-carousel-solo', width, runQuery);
      await page.waitForSelector('[data-culture-followup-toggle]', { visible: true });
      assert.equal(await page.$('[data-culture-tab="care"]'), null, 'Solo health is outside the dice carousel');
      await keyClick('[data-culture-followup-toggle]');
      assert.equal(await page.$('[data-care-section="quality"]'), null, 'The estimate remains on the header; the full analysis belongs to harvest');
      assert.equal((await mutations()).length, 0); await layout();
      await load('culture-carousel-solo-complete', width, runQuery); await panel('care');
      assert.deepEqual(await careTabs(), ['overview', 'intervention', 'quality'], 'Solo harvest retains its actual quality and analysis');
      await keyClick('[data-care-section="quality"]');
      const visibleQuality = await page.$eval('[data-care-section="quality"]', node => { const panel = document.getElementById(node.getAttribute('aria-controls')); return { visible: panel.checkVisibility(), text: panel.textContent }; });
      assert.equal(visibleQuality.visible, true); assert.match(visibleQuality.text, /Qualité obtenue/); assert.match(visibleQuality.text, /CBD|CBG|THC/);
      assert.equal((await mutations()).length, 0); await layout(); await screenshot(`culture-quality-solo-${width}`);
      assert.deepEqual(await page.evaluate(() => window.__unexpected), []);
      results.push({ width, soloQualityRetainedAtHarvest: true, noMutations: true });
    }
  } else if (cultureCarouselOnly) {
    const ids = ['play', 'care', 'cards', 'harvest', 'journal', 'rules'];
    const tab = id => `[data-culture-tab="${id}"]`;
    const active = () => page.$eval('[data-culture-tab][aria-selected="true"]', node => node.dataset.cultureTab);
    async function panel(id) {
      await keyClick(tab(id));
      await page.waitForSelector(`[data-culture-panel="${id}"]:not([hidden])`, { visible: true });
    }
    async function assertPanels(id) {
      const measures = await page.evaluate(() => ({
        panels: [...document.querySelectorAll('[data-culture-panel]')].map(node => ({ id: node.dataset.culturePanel, hidden: node.hidden, inert: node.inert, visible: node.checkVisibility(), height: node.getBoundingClientRect().height })),
        tabs: [...document.querySelectorAll('[data-culture-tab]')].map(node => ({ id: node.dataset.cultureTab, role: node.getAttribute('role'), selected: node.getAttribute('aria-selected'), target: document.getElementById(node.getAttribute('aria-controls'))?.dataset.culturePanel })),
        pageHeight: document.documentElement.scrollHeight,
      }));
      assert.deepEqual(measures.panels.map(item => item.id), ids, 'All Culture sections remain mounted');
      assert.deepEqual(measures.panels.filter(item => item.visible).map(item => item.id), [id], 'Only the selected panel occupies the page');
      assert(measures.panels.filter(item => item.id !== id).every(item => item.hidden && item.inert && item.height === 0), 'Inactive panels have no layout gap and cannot receive focus');
      assert(measures.tabs.every(item => item.role === 'tab' && item.target === item.id && item.selected === String(item.id === id)), 'Tabs expose their selected panel to assistive technology');
      assert(await page.$eval('[data-culture-primary-action]', node => node.checkVisibility()), 'The next game action remains visible from every panel');
      assert(await page.$eval('[data-culture-work-status]', node => node.checkVisibility()), 'Authoritative work cost remains available from every panel');
      await layout();
      return measures;
    }
    const gameSnapshot = () => page.evaluate(() => { const value = window.__fixture().production; return JSON.stringify({ game: value.game, cashCents: value.cashCents, inventory: value.supportInventory, careInventory: value.careInventory }); });
    async function assertNavigation(width) {
      const navigation = await page.waitForSelector('[data-culture-navigation]', { visible: true });
      await navigation.scrollIntoView();
      await page.waitForFunction(() => [...document.querySelectorAll('[data-culture-tab] img')].every(img => img.complete && img.naturalWidth > 0));
      const visuals = await navigation.evaluate(node => {
        const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        const contains = (outer, inner) => inner.width > 0 && inner.height > 0 &&
          inner.left >= outer.left - 1 && inner.right <= outer.right + 1 && inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1;
        const list = node.querySelector('[role="tablist"]');
        const tabs = [...list.querySelectorAll('[role="tab"]')].map(button => {
          const image = button.querySelector('img');
          const title = button.querySelector('strong');
          const detail = button.querySelector('small');
          const badge = button.querySelector('[data-action-count]');
          const detailVisible = detail?.checkVisibility() ?? false;
          const text = [title, detailVisible ? detail : null, badge].filter(Boolean).map(element => element.getBoundingClientRect());
          const illustration = image.getBoundingClientRect();
          const bounds = button.getBoundingClientRect();
          return {
            id: button.dataset.cultureTab,
            art: image.getAttribute('src'),
            titleSize: parseFloat(getComputedStyle(title).fontSize),
            detailSize: parseFloat(getComputedStyle(detail).fontSize),
            detailVisible,
            detailPreserved: !!detail?.textContent?.trim() && button.getAttribute('aria-describedby') === detail.id,
            minTarget: Math.min(bounds.width, bounds.height),
            selected: button.getAttribute('aria-selected') === 'true',
            detailText: detail?.textContent?.trim(),
            contentFits: [illustration, ...text].every(rect => contains(bounds, rect)),
            illustrationClear: text.every(rect => !overlaps(illustration, rect)),
            badgesClear: text.every((rect, index) => text.slice(index + 1).every(other => !overlaps(rect, other))),
          };
        });
        const pagerLabels = [...node.querySelectorAll('[data-culture-carousel-prev] > span, [data-culture-carousel-next] > span')];
        const activeDetail = node.querySelector('[data-culture-current-detail]');
        return {
          tabs,
          activeDetail: activeDetail?.checkVisibility() ? { text: activeDetail.textContent.trim(), size: parseFloat(getComputedStyle(activeDetail).fontSize) } : null,
          navHeight: node.getBoundingClientRect().height,
          noHorizontalScroll: list.scrollWidth <= list.clientWidth + 1,
          pagerLabelsVisible: pagerLabels.length === 2 && pagerLabels.every(label => label.checkVisibility()),
        };
      });
      assert(visuals.noHorizontalScroll && visuals.pagerLabelsVisible, `All navigation fits at ${width}px`);
      for (const item of visuals.tabs) {
        assert(item.art.endsWith(`culture-tab-${item.id}-v1.webp`), `${item.id} uses its dedicated illustration`);
        assert(item.contentFits && item.illustrationClear && item.badgesClear, `${item.id} illustration, label, status and badge stay separated at ${width}px`);
        assert(item.titleSize >= 14 && item.detailSize >= 12, `${item.id} retains readable type sizes`);
        assert(item.minTarget >= 44 && item.detailPreserved, `${item.id} retains a full touch target and secondary accessible status`);
        if (item.selected && !item.detailVisible) {
          assert.equal(visuals.activeDetail?.text, item.detailText, 'Compact navigation visibly presents the selected secondary status');
          assert(visuals.activeDetail.size >= 12, 'Selected status stays readable');
        }
      }
      if (visuals.tabs.some(item => !item.detailVisible)) {
        assert(visuals.navHeight <= 260, `Compact navigation must leave room for the active sheet at ${width}px`);
      }
      await navigation.screenshot({ path: resolve(output, `culture-navigation-${width}.png`) });
      await navigation.dispose();
    }
    for (const [width, height] of [[320, 568], [390, 844], [768, 1000], [1440, 1000]]) {
      await load('culture-carousel', width, 'view=game&run=61000000-0000-4000-8000-000000000001');
      await page.setViewport({ width, height, hasTouch: width < 768 });
      await page.waitForSelector('[data-culture-carousel]');
      await page.waitForSelector('[data-culture-primary-action]:not([disabled])');
      if (cultureCarouselVisualOnly) {
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
        await screenshot(`culture-carousel-initial-${width}x${height}`);
      }
      const initialGame = await gameSnapshot();
      await panel('cards');
      await assertNavigation(width);
      const heights = {};
      for (const id of cultureCarouselVisualOnly ? ['play'] : ids) {
        await panel(id); heights[id] = (await assertPanels(id)).pageHeight;
        await screenshot(`culture-carousel-${id}-${width}x${height}`);
        if (id === 'play') {
          await page.$eval('[data-culture-decision]', node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await screenshot(`culture-carousel-dice-${width}x${height}`);
        }
      }
      assert.equal((await mutations()).length, 0, 'Reading all six panels never submits an action');
      assert.equal(await gameSnapshot(), initialGame, 'Navigation preserves the complete game, cash and inventories');
      results.push({ width, height, sixAccessiblePanels: true, illustrationsAndLabelsSeparated: true, statusesAndPagerVisible: true, inactivePanelsHaveNoHeightOrFocus: true, pageHeights: heights, navigationHasNoMutations: true });

      await panel('play'); await page.focus(tab('play')); await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() => document.querySelector('[data-culture-tab="care"]')?.getAttribute('aria-selected') === 'true');
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.cultureTab), 'care', 'Arrow navigation moves keyboard focus with selection');
      await page.keyboard.press('End'); assert.equal(await active(), 'rules');
      await page.keyboard.press('Home'); assert.equal(await active(), 'play');
      await keyClick('[data-culture-carousel-next]'); assert.equal(await active(), 'care');
      await keyClick('[data-culture-carousel-prev]'); assert.equal(await active(), 'play');
      assert.equal((await mutations()).length, 0);
      results.push({ width, keyboardArrowsHomeEnd: true, previousNext: true });
      if (width < 768) {
        const client = await page.createCDPSession();
        async function swipe(selector, dx, dy = 0) {
          await page.$eval(selector, node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
          const point = await page.$eval(selector, node => { const box = node.getBoundingClientRect(); return { x: box.left + box.width * .75, y: box.top + Math.min(35, box.height / 2) }; });
          await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...point, id: 1 }] });
          for (let step = 1; step <= 5; step++) await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x + dx * step / 5, y: point.y + dy * step / 5, id: 1 }] });
          await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        }
        const pagerStatus = '[data-culture-navigation] [aria-live="polite"]';
        await swipe(pagerStatus, -100);
        await page.waitForFunction(() => document.querySelector('[data-culture-tab="care"]')?.getAttribute('aria-selected') === 'true');
        await swipe(pagerStatus, -10, -80);
        assert.equal(await active(), 'care', 'Vertical scrolling never changes panels');
        await client.detach();
        assert.equal((await mutations()).length, 0);
        results.push({ width, touchSwipe: true, verticalScrollDoesNotNavigate: true });
      }

      if (cultureCarouselVisualOnly) continue;

      await panel('cards');
      await keyClick('[data-hand-filter="all"]');
      const cardTrigger = '[data-culture-panel="cards"] [data-action-card]';
      await keyClick(cardTrigger);
      await page.waitForSelector('[data-card-choice]', { visible: true });
      assert.match(await page.$eval('[data-culture-card-cost]', node => node.textContent), /XP de culture.*1 copie détruite.*Disponibles/s);
      assert.equal(await page.$eval('[data-culture-actionbar]', node => node.hasAttribute('data-suspended')), true);
      await page.keyboard.press('Escape'); await page.waitForSelector('[data-card-choice]', { hidden: true });
      assert(await page.evaluate(() => document.activeElement?.checkVisibility() && !!document.activeElement?.closest('[data-culture-panel="cards"]')), 'Closing a card restores visible focus within its panel');
      await panel('journal'); await panel('cards');
      assert.equal(await page.$eval('[data-hand-filter="all"]', node => node.getAttribute('aria-pressed')), 'true', 'The selected card filter survives panel changes');
      await panel('care');
      await keyClick('[data-care-section="intervention"]');
      await page.waitForSelector('[data-care-cash][data-cash-cents]', { visible: true });
      const expectedCarePrice = await page.evaluate(() => (window.__fixture().production.game.campaign.members.reduce((sum, member) => sum + member.warehouse.activeAreaM2, 0) * 5).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }));
      assert((await page.$eval('[data-care-basic]', node => node.textContent)).includes(expectedCarePrice), 'The server-priced surface amount remains visible before paying');
      assert.match(await page.$eval('[data-care-cash]', node => node.textContent), /Trésorerie.*€/);
      await keyClick('[data-care-reserve-toggle]');
      await page.waitForSelector('[data-care-reserve-status="ready"]', { visible: true });
      await panel('journal'); await panel('care');
      assert.equal(await page.$eval('[data-care-section="intervention"]', node => node.getAttribute('aria-selected')), 'true', 'The selected care section survives panel changes');
      assert.equal(await page.$eval('[data-care-reserve-toggle]', node => node.getAttribute('aria-expanded')), 'true', 'Product reserve remains open on return');
      await panel('harvest');
      assert.match(await page.$eval('[data-culture-panel="harvest"]', node => node.textContent), /estim|projection|projet/i, 'Future yield keeps an explicit estimate label');
      assert.equal((await mutations()).length, 0, 'Card inspection, care consultation and projections never spend anything');
      assert.equal(await gameSnapshot(), initialGame);
      results.push({ width, cardCostAndCancelFocus: true, cardFilterRetained: true, careCashAndPriceVisible: true, careDisclosureAndReserveRetained: true, estimatesLabelled: true });

      await panel('play');
      for (const remaining of [11.55, .55, .49]) {
        await page.evaluate(remaining => window.__control.workHours(remaining), remaining);
        await page.waitForFunction(remaining => document.querySelector('[data-culture-work-status]')?.textContent.includes(remaining.toLocaleString('fr-FR') + ' h'), {}, remaining);
        assert.equal(await page.$eval('[data-culture-primary-action]', node => node.disabled), remaining < .5, 'Fractional balances preserve authoritative roll permission');
      }
      await page.evaluate(() => window.__control.workHours(11.55));
      await page.waitForSelector('[data-culture-primary-action]:not([disabled])');
      results.push({ width, fractionalHoursAccepted: true, insufficientHoursStillBlock: true, noDebitDuringNavigation: (await mutations()).length === 0 });
    }

    if (!cultureCarouselVisualOnly) {
    await panel('care'); await keyClick('[data-care-section="intervention"]');
    await page.evaluate(() => window.__control.careMode('error'));
    await keyClick('[data-culture-care] button[aria-label="Actualiser la trésorerie"]');
    await page.waitForFunction(() => [...document.querySelectorAll('[data-culture-care] [role="status"]')].some(node => node.checkVisibility() && node.textContent.includes('Tarif de soin temporairement indisponible')));
    assert(await page.$eval('[data-care-basic]', node => node.disabled), 'Unavailable authoritative care price prevents payment');
    await panel('journal'); await panel('care');
    await page.waitForFunction(() => [...document.querySelectorAll('[data-culture-care] [role="status"]')].some(node => node.checkVisibility() && node.textContent.includes('Tarif de soin temporairement indisponible')));
    await page.evaluate(() => window.__control.careMode('known'));
    await keyClick('[data-culture-care] button[aria-label="Actualiser la trésorerie"]');
    await page.waitForSelector('[data-care-basic]:not([disabled])');
    assert.equal((await mutations()).length, 0, 'Care error recovery only reads the server');
    results.push({ unavailableCarePriceBlocksPayment: true, careErrorRetainedAcrossPanelChanges: true, exactServerPriceVisible: true });
    await panel('rules');
    const beforeAction = await gameSnapshot();
    await page.evaluate(() => { window.__control.allowPlay(true); window.__control.actionMode('reject'); });
    await keyClick('[data-culture-primary-action]');
    assert.equal(await active(), 'play', 'The primary action returns to the dice before offering a game action');
    assert.equal((await mutations()).length, 0, 'Returning to the dice from a secondary panel never rolls');
    await keyClick('[data-culture-primary-action]');
    await page.waitForFunction(() => [...document.querySelectorAll('[role="alert"]')].some(node => node.checkVisibility() && node.textContent.includes('Action refusée')));
    await panel('care');
    assert(await page.$$eval('[role="alert"]', nodes => nodes.some(node => node.checkVisibility() && node.textContent.includes('Action refusée'))), 'A game error stays visible when reading another panel');
    assert.equal(await gameSnapshot(), beforeAction, 'Rejected action leaves game and balances intact');
    await page.evaluate(() => window.__control.actionMode('known'));
    await keyClick('[data-culture-primary-action]');
    assert.equal((await mutations()).length, 1, 'Returning from care only reveals the dice');
    await keyClick('[data-culture-primary-action]');
    await page.waitForSelector('[data-culture-play][data-culture-phase="rolled"]');
    assert.equal(await active(), 'play', 'Rolling from a secondary panel reveals the dice result');
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-culture-decision'));
    await panel('cards'); await keyClick('[data-culture-primary-action]');
    assert.equal((await mutations()).length, 2, 'Returning from cards does not validate a hidden result');
    await keyClick('[data-culture-primary-action]');
    await page.waitForSelector('[data-culture-play][data-culture-phase="resolved"]');
    assert.equal(await active(), 'play', 'Validation reveals the result panel');
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-culture-result'));
    await panel('journal'); await keyClick('[data-culture-primary-action]');
    assert.equal((await mutations()).length, 3, 'Returning from journal does not advance a hidden result');
    await keyClick('[data-culture-primary-action]');
    await page.waitForSelector('[data-culture-play][data-culture-phase="prepare"][data-culture-stage="1"]');
    assert.equal(await active(), 'play', 'Advancing reveals the next situation');
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-culture-situation'));
    assert.equal(await page.$eval('[data-motion-phase]', node => node.dataset.motionPhase), 'idle', 'Reduced motion avoids a running dice animation');
    const writes = await mutations();
    assert.deepEqual(writes.map(call => call.body.action), ['roll', 'roll', 'resolve', 'advance'], 'Only explicit in-memory turn actions were submitted');
    results.push({ globalErrorSurvivesPanelNavigation: true, rejectedActionDoesNotMutate: true, stageTransitionsRevealAndFocusResults: true, reducedMotion: true, onlyFourExplicitLocalActionRequests: true });
    for (const width of [320, 1440]) {
      await load('culture-carousel-complete', width, 'view=game&run=61000000-0000-4000-8000-000000000001');
      await page.waitForSelector('[data-culture-phase="complete"] [data-culture-carousel]');
      const completeGame = await gameSnapshot();
      for (const id of ['harvest', 'journal', 'care', 'charges']) {
        await panel(id);
        assert.deepEqual(await page.$$eval('[data-culture-panel]', nodes => nodes.filter(node => node.checkVisibility()).map(node => node.dataset.culturePanel)), [id]);
        assert(await page.$$eval('[data-culture-panel][hidden]', nodes => nodes.every(node => node.inert && node.getBoundingClientRect().height === 0)));
        assert(await page.$eval('[data-harvest-moment]', node => node.checkVisibility()), 'The actual harvested total and storage action stay visible outside the carousel');
        await layout(); await screenshot(`culture-carousel-complete-${id}-${width}`);
      }
      await panel('journal');
      assert.equal(await page.$$eval('[data-culture-campaign-recap] [aria-label="Bulletin de la récolte"] ol > li', nodes => nodes.length), 6, 'The complete campaign retains all six results');
      assert.equal(await page.$('[data-culture-primary-action]'), null, 'The completed campaign never exposes a stale dice action');
      assert.equal(await gameSnapshot(), completeGame);
      assert.equal((await mutations()).length, 0, 'Reading the complete campaign never pays a charge or starts another run');
      results.push({ width, completedCampaignFourPanels: true, sixStageJournalRetained: true, noStaleDiceAction: true, completeNavigationHasNoMutations: true });
    }
    await load('culture-carousel-dead', 320, 'view=game&run=61000000-0000-4000-8000-000000000001');
    await page.waitForSelector('[data-culture-phase="complete"] [data-harvest-moment]');
    assert.match(await page.$eval('[data-harvest-moment]', node => node.textContent), /Aucune récolte/);
    assert.equal(await page.$('[data-harvest-moment] button'), null, 'A lost campaign offers no fictitious harvest to store');
    assert.equal(await page.$('[data-culture-primary-action]'), null, 'A lost campaign cannot roll again');
    await panel('care'); await layout(); await screenshot('culture-carousel-dead-320');
    assert.equal((await mutations()).length, 0);
    results.push({ width: 320, deadCampaignNoHarvestOrDiceAction: true, healthRecordAccessible: true, noMutations: true });
    }
  }
  if (cultureRelayOnly) {
    const selector = '[data-work-actor-selector]';
    const playerActor = '[data-work-actor-choice="player"]';
    const employeeChoice = 'employee:' + planEmployeeId;
    const employeeActor = `[data-work-actor-choice="${employeeChoice}"]`;
    const roll = '[data-culture-primary-action][data-action="roll"]';
    const workStatus = '[data-culture-work-status]';
    const runQuery = 'view=game&run=61000000-0000-4000-8000-000000000001';
    const ledger = async () => {
      const value = await fixture();
      return {
        cashCents: value.production.cashCents,
        playerHours: value.staffRaw.state.playerWorkDays['1']?.usedHours ?? 0,
        employeeHours: value.staffRaw.state.tasks.find(task => task.id === 'relay-culture-task').cultureUsedHours,
        receipts: value.workReceipts,
      };
    };
    async function readyActor(source, choice) {
      await page.waitForFunction((source, choice) => {
        const status = document.querySelector('[data-culture-work-status]');
        const radio = document.querySelector(`[data-work-actor-choice="${choice}"]`);
        return status?.dataset.workSource === source && radio?.checked && !document.querySelector('[data-culture-primary-action][data-action="roll"]')?.disabled;
      }, {}, source, choice);
    }
    async function chooseActor(choice) {
      const radio = `[data-work-actor-choice="${choice}"]`;
      await page.waitForSelector(radio, { visible: true });
      assert.equal(await page.$eval(radio, node => node.type), 'radio', 'Portrait choices use native radios');
      await page.focus(radio); await page.keyboard.press('Space');
      await page.waitForFunction(choice => document.querySelector(`[data-work-actor-choice="${choice}"]`)?.checked, {}, choice);
    }
    async function loadRelay(width = 390, relayCase = 'available') {
      await load('culture-carousel-relay', width, `${runQuery}&relayCase=${relayCase}`);
      await page.waitForSelector(selector, { visible: true });
      await page.waitForSelector(workStatus);
      await page.evaluate(() => window.__control.allowPlay(true));
    }
    async function finishStage() {
      await keyClick('[data-culture-primary-action][data-action="resolve"]');
      await page.waitForSelector('[data-culture-play][data-culture-phase="resolved"]');
      await keyClick('[data-culture-primary-action][data-action="advance"]');
      await page.waitForSelector('[data-culture-play][data-culture-phase="prepare"]');
    }
    for (const width of [320, 390, 1440]) {
      await loadRelay(width);
      await readyActor('employee', employeeChoice);
      const before = await ledger();
      await chooseActor('player'); await readyActor('player', 'player');
      await chooseActor(employeeChoice); await readyActor('employee', employeeChoice);
      await chooseActor('player'); await readyActor('player', 'player');
      assert.deepEqual(await ledger(), before, 'Changing the actor only reads quotes and preserves both work budgets and cash');
      assert.equal((await mutations()).length, 0, 'Portrait choices never write a game action');
      const queries = await page.evaluate(() => window.__calls.filter(call => call.path.endsWith('/work')).map(call => new URLSearchParams(call.query).get('workChoice')));
      assert(queries.includes('player') && queries.includes(employeeChoice), 'Each explicit portrait refreshes the corresponding authoritative quote');
      const radioLabels = await page.$$eval(`${selector} input[type="radio"]`, nodes => nodes.map(node => ({ label: [...node.labels ?? []].map(label => label.textContent.trim()).join(' '), hasPortrait: [...node.labels ?? []].some(label => label.querySelector('[aria-hidden="true"] img, [aria-hidden="true"] svg, [aria-hidden="true"] canvas')), disabled: node.matches(':disabled') })));
      assert.equal(radioLabels.length, 2);
      assert(radioLabels.every(radio => radio.label.length > 0 && radio.hasPortrait && !radio.disabled), 'Every available portrait has a readable native label and illustration');
      assert(await page.$eval(playerActor, node => document.activeElement === node && [...node.labels ?? []].some(label => getComputedStyle(label).outlineStyle !== 'none')), 'Keyboard selection retains a visible focus ring');
      await page.$eval(selector, node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await layout(); await screenshot('culture-relay-player-' + width);
      await keyClick(roll);
      await page.waitForSelector('[data-culture-play][data-culture-phase="rolled"]');
      await page.waitForFunction(() => window.__fixture().workReceipts.length === 1);
      const paid = await ledger();
      assert.equal(paid.playerHours - before.playerHours, .5, 'The chosen player pays exactly half an hour');
      assert.equal(paid.employeeHours, before.employeeHours, 'The available employee is not charged when the player rolls');
      assert.deepEqual(paid.receipts[0].bonus, { vitality: 0, terpenes: 0, yieldPercent: 0, cannabinoids: 0 }, 'Player work never carries the employee bonus');
      assert.equal(paid.receipts[0].source, 'player');
      assert.equal(paid.cashCents, before.cashCents);
      await page.waitForSelector(`${workStatus}[data-work-source="player"]`);
      assert(await page.$$eval(`${selector} input`, nodes => nodes.every(node => node.matches(':disabled'))), 'A paid stage removes or locks every actor choice');
      const writes = await mutations();
      assert.equal(writes.length, 1); assert.equal(writes[0].body.workChoice, 'player');
      assert.equal(writes[0].body.expectedStageIndex, 0);
      await finishStage();
      assert.deepEqual(await ledger(), paid, 'Resolving and advancing never charge work or money again');
      await page.waitForFunction(selector => [...document.querySelectorAll(`${selector} input`)].every(node => !node.matches(':disabled')), {}, selector);
      if (width === 390) {
        await chooseActor('player'); await readyActor('player', 'player');
        await chooseActor(employeeChoice); await readyActor('employee', employeeChoice);
        await keyClick(roll); await page.waitForSelector('[data-culture-play][data-culture-phase="rolled"]');
        await page.waitForFunction(() => window.__fixture().workReceipts.length === 2);
        const employeePaid = await ledger();
        assert.equal(employeePaid.employeeHours - paid.employeeHours, .5);
        assert.equal(employeePaid.playerHours, paid.playerHours);
        assert.equal(employeePaid.receipts[1].source, 'employee');
        assert.deepEqual(employeePaid.receipts[1].bonus, { vitality: 3, terpenes: 2, yieldPercent: 4, cannabinoids: 1 });
        assert.equal((await mutations())[3].body.workChoice, employeeChoice);
        assert.equal((await mutations())[3].body.expectedStageIndex, 1);
        await finishStage(); assert.deepEqual(await ledger(), employeePaid);
      }
      assert.deepEqual(await page.evaluate(() => window.__unexpected), []);
      results.push({ width, keyboardPortraitChoices: true, refreshedExplicitQuotes: true, switchingCost: 0, playerCostHours: .5, employeeCostHours: width === 390 ? .5 : null, bonusesMatchActor: true, paidActorLocked: true, resolveAndAdvanceCost: 0, noOverflow: true });
    }
    await loadRelay(390, 'employee-exhausted');
    await page.waitForSelector(`${workStatus}[data-work-source="blocked"]`);
    assert(await page.$eval(roll, node => node.disabled), 'The automatic assignment remains blocked until the player explicitly takes over');
    const exhaustedBefore = await ledger();
    await chooseActor('player');
    await readyActor('player', 'player');
    assert.deepEqual(await ledger(), exhaustedBefore, 'Taking over an exhausted worker does not itself consume any hours');
    assert(await page.$eval(employeeActor, node => node.matches(':disabled')), 'An exhausted employee remains visibly unavailable');
    assert(await page.$eval(roll, node => !node.disabled), 'The player can take over an exhausted culture budget');
    await page.$eval(selector, node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await screenshot('culture-relay-exhausted-employee-390');
    await keyClick(roll); await page.waitForSelector('[data-culture-play][data-culture-phase="rolled"]');
    assert.equal((await ledger()).playerHours, .5); assert.equal((await ledger()).employeeHours, 1);
    results.push({ employeeExhausted: true, playerTakesOver: true, disabledExhaustedEmployee: true, playerCostHours: .5 });

    await loadRelay(320, 'player-exhausted');
    await readyActor('employee', employeeChoice);
    assert(await page.$eval(playerActor, node => node.matches(':disabled')), 'An exhausted player cannot request an unavailable personal budget');
    const employeeBefore = await ledger();
    await keyClick(roll); await page.waitForSelector('[data-culture-play][data-culture-phase="rolled"]');
    const employeeAfter = await ledger();
    assert.equal(employeeAfter.playerHours, employeeBefore.playerHours);
    assert.equal(employeeAfter.employeeHours - employeeBefore.employeeHours, .5);
    results.push({ playerExhausted: true, employeeTakesOver: true, disabledExhaustedPlayer: true, employeeCostHours: .5 });

    await loadRelay(320, 'both-exhausted');
    await page.waitForSelector(`${workStatus}[data-work-source="blocked"]`);
    assert(await page.$eval(roll, node => node.disabled));
    assert(await page.$$eval(`${selector} input`, nodes => nodes.every(node => node.matches(':disabled'))));
    await layout(); assert.equal((await mutations()).length, 0);
    results.push({ bothExhausted: true, blockedRoll: true, noWrites: true, noOverflow: true });

    await loadRelay(); await readyActor('employee', employeeChoice);
    const raceBefore = await ledger();
    await page.evaluate(() => window.__control.workQuoteMode('pending'));
    await chooseActor('player');
    await page.waitForFunction(() => window.__fixture().pendingWorkQuotes === 1);
    assert(await page.$eval(roll, node => node.disabled), 'The previous worker quote cannot authorize the newly chosen player');
    await chooseActor(employeeChoice); await readyActor('employee', employeeChoice);
    await page.evaluate(() => window.__control.releaseWorkQuotes());
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await readyActor('employee', employeeChoice);
    assert.deepEqual(await ledger(), raceBefore); assert.equal((await mutations()).length, 0);
    await keyClick(roll); await page.waitForSelector('[data-culture-play][data-culture-phase="rolled"]');
    const racePaid = await ledger();
    assert.equal(racePaid.receipts[0].source, 'employee');
    assert.equal((await mutations())[0].body.workChoice, employeeChoice, 'A stale player quote cannot change the submitted actor');
    assert.equal(racePaid.playerHours, raceBefore.playerHours);
    assert.equal(racePaid.employeeHours - raceBefore.employeeHours, .5);
    results.push({ staleQuoteIgnored: true, pendingQuoteBlocksRoll: true, lastKeyboardChoiceWins: true, employeeCostHours: .5 });

    await loadRelay(); await readyActor('employee', employeeChoice);
    await chooseActor('player'); await readyActor('player', 'player');
    await chooseActor(employeeChoice); await readyActor('employee', employeeChoice);
    await page.evaluate(() => window.__control.employeeWorkHours(0));
    await page.waitForSelector(`${workStatus}[data-work-source="blocked"]`);
    assert(await page.$eval(employeeActor, node => node.checked && node.matches(':disabled')));
    assert(await page.$eval(roll, node => node.disabled), 'Refreshing an exhausted explicit employee choice cannot silently debit the available player');
    await chooseActor('player'); await readyActor('player', 'player');
    assert.equal((await mutations()).length, 0);
    results.push({ externalBudgetRefresh: true, explicitEmployeeNeverFallsBack: true, playerCanResume: true, noWrites: true });

    await loadRelay(); await readyActor('employee', employeeChoice);
    await page.evaluate(() => window.__control.workQuoteMode('error'));
    await chooseActor('player');
    await page.waitForFunction(() => document.querySelector('[data-culture-work-status]')?.textContent.includes('Actualiser les heures'));
    assert(await page.$eval(roll, node => node.disabled), 'A failed quote refresh cannot authorize a debit');
    await button('Actualiser les heures', workStatus); await readyActor('player', 'player');
    assert.equal((await mutations()).length, 0);
    results.push({ failedQuoteBlocksRoll: true, retryPreservesPlayerChoice: true, noWrites: true });
  }
  if (cultureWorkOnly) {
    const roll = '[data-culture-primary-action][data-action="roll"]';
    for (const width of [320, 390, 1440]) {
      await load('preparation', width);
      await prepare({ empty: true, noHeritage: true });
      await page.evaluate(() => window.__control.allowPlay(true));
      await keyClick('[data-culture-start-review]');
      await keyClick('[data-culture-confirm-start]');
      await page.waitForSelector('[data-culture-play][data-guide-culture-started="true"]');
      assert.equal((await mutations()).length, 1, 'Only the explicit in-memory launch has written');
      for (const remaining of [11.95, 11.55, 0.55]) {
        await page.evaluate(remaining => window.__control.workHours(remaining), remaining);
        await page.waitForFunction(remaining => {
          const status = document.querySelector('[data-culture-work-status]');
          return status?.dataset.workSource === 'player' && status.textContent.includes(remaining.toLocaleString('fr-FR') + ' h') && !document.querySelector('[data-culture-primary-action][data-action="roll"]')?.disabled;
        }, {}, remaining);
        assert.equal((await mutations()).length, 1, 'Reading fractional available hours never rolls or debits');
      }
      await page.evaluate(() => window.__control.workHours(.49));
      await page.waitForSelector('[data-culture-work-status][data-work-source="blocked"]');
      assert(await page.$eval(roll, node => node.disabled), 'An authoritative insufficient-hours quote still blocks the roll');
      await page.evaluate(() => window.__control.workHours(11.55));
      await page.waitForFunction(() => document.querySelector('[data-culture-work-status]')?.textContent.includes('11,55 h') && !document.querySelector('[data-culture-primary-action][data-action="roll"]')?.disabled);
      await page.$eval(roll, node => node.scrollIntoView({ block: 'center' }));
      await layout(); await screenshot('culture-fractional-hours-' + width);
      await keyClick(roll);
      await page.waitForSelector('[data-culture-play][data-culture-phase="rolled"]');
      await page.waitForFunction(() => document.querySelector('[data-culture-work-status]')?.textContent.includes('11,05 h'));
      const writes = await mutations();
      assert.equal(writes.length, 2, 'Exactly one launch and one explicit roll');
      assert.equal(writes[1].body.action, 'roll');
      assert.equal(writes[1].body.expectedStageIndex, 0);
      assert(Math.abs((await fixture()).staffRaw.state.playerWorkDays['1'].usedHours - .95) < 1e-9, 'The existing half-hour stage cost stays unchanged');
      assert.deepEqual(await page.evaluate(() => window.__unexpected), []);
      results.push({ width, fractionalBalances: [11.95, 11.55, .55], blockedBalance: .49, exactRollCost: .5, onlyExplicitInMemoryWrites: true });
    }
  }
  if (sharedTrimOnly) {
    const guideKey = 'kq:farm-guide:v1:journey-local-fixture';
    const completed = ['welcome', 'zone', 'buddies', 'cards', 'packs', 'assign', 'launch', 'roll', 'resolve', 'harvest', 'store'];
    const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), guideKey);
    const marker = id => '[data-guide-trim-flower-id="' + id + '"]';
    for (const width of [320, 390, 1440]) {
      await load('storage', width, 'view=harvests&section=storage&flower=' + targetId);
      await page.evaluate(({ key, completed, flowerId }) => localStorage.setItem(key, JSON.stringify({ version: 2, active: true, started: true, collapsed: false, completed, flowerId })), { key: guideKey, completed, flowerId: targetId });
      await page.reload({ waitUntil: 'networkidle0' }); await page.waitForSelector('[data-farm-guide][data-guide-step="trim"]');
      await keyClick('[data-farm-guide-action]'); await page.waitForSelector('[data-trim-worker]');
      await page.waitForSelector(marker(targetId) + '[data-guide-trim-state="required"]');
      assert.equal(new URL(page.url()).searchParams.get('flower'), targetId, 'The guide keeps its own harvest identity in the route');
      assert.equal(await page.$$eval('[data-workshop-trim-desk] button', nodes => nodes.some(node => /^(Préparer le trim|Refermer le lot|Suivre le trim)$/.test(node.textContent.trim()))), false, 'Guide navigation opens shared stock without choosing a lot');
      await keyClick('[data-farm-guide-action]'); assert(await page.$(marker(targetId) + '[data-farm-guide-target]'), 'Guidance highlights the tracked harvest marker in shared stock');
      await button('Vérifier le trim', '[data-workshop-trim-desk]'); await page.waitForSelector('dialog[open]');
      assert(await page.$$eval('[data-warehouse-room]', nodes => nodes.every(node => node.disabled)), 'Shared trim review still locks parent room navigation');
      assert.equal((await mutations()).length, 0); await page.keyboard.press('Escape');
      await page.evaluate(id => window.__control.trim(id, 'complete'), decoyId);
      await page.waitForSelector(marker(decoyId) + '[data-guide-trim-state="complete"]');
      assert.equal((await saved()).completed.includes('trim'), false, 'Completing a different harvest cannot complete the tracked harvest');
      for (const stage of ['queued', 'running', 'partial']) {
        await page.evaluate(({ id, stage }) => window.__control.trim(id, stage), { id: targetId, stage });
        await page.waitForSelector(marker(targetId) + '[data-guide-trim-state="' + (stage === 'running' ? 'running' : 'required') + '"]');
        assert.equal((await saved()).completed.includes('trim'), false, 'Shared ' + stage + ' work is not a completed harvest');
      }
      await page.$eval('[data-workshop-trim-desk]', node => node.scrollIntoView({ block: 'start', behavior: 'instant' })); await layout(); await screenshot(`shared-trim-guide-${width}`);
      await page.evaluate(() => { window.__control.staff('error'); window.__control.notify('kq:staff-updated'); }); await page.waitForSelector('[data-workshop-trim-desk] [role="alert"]');
      assert.equal((await saved()).completed.includes('trim'), false, 'Failed stock reads cannot complete the guide');
      await page.evaluate(id => { window.__control.staff('known'); window.__control.trim(id, 'complete'); }, targetId);
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).completed.includes('trim'), {}, guideKey);
      assert.equal((await saved()).flowerId, targetId); assert.equal((await saved()).completed.includes('jury'), false);
      await page.waitForSelector('[data-farm-guide][data-guide-step="jury"]');
      assert.equal((await mutations()).length, 0); assert.deepEqual(await page.evaluate(() => window.__unexpected), []);
      await layout();
      results.push({ width, scenario: 'shared stock in real Shell and guide', checks: ['no lot chooser', 'tracked harvest route and matching marker', 'review locks parent without writing', 'other harvest cannot complete objective', 'shared queued/running/partial work never claims completion', 'unavailable stock preserves guide', 'own confirmed harvest advances guide', 'no horizontal overflow'], mutations: 0 });
    }
    await keyClick('[data-farm-guide-close]'); await page.waitForFunction(() => !document.querySelector('[data-farm-guide]'));
    await page.evaluate(id => window.__control.trim(id, 'running'), targetId);
    assert.equal(await page.$('[data-farm-guide]'), null, 'Stock refresh never reopens a closed guide');
    results.push({ scenario: 'closed guide remains closed after shared stock refresh', mutations: 0 });
  }
  if (financialSupportOnly) {
    const { auditSupportCampaign } = await import('./fixtures/support-campaign-browser.mjs');
    await auditSupportCampaign({ page, load, button, keyClick, screenshot, layout, fixture, results, mockSupportRedirect });
    assert.deepEqual(supportRoundTrips, ['viva', 'swiss-bitcoin-pay']);
  } else if (workPlanOnly) {
    for(const width of [390,844]) {
    await load('staff-plan', width, 'view=staff&section=team');
    await page.waitForSelector('[data-staff-work-plan]', { visible: true });
    const before = await fixture();
    await keyClick(`[data-staff-work-employee="${planEmployeeId}"]`);
    await keyClick('[data-staff-work-station="trim"] > button');
    await page.waitForSelector('[data-warehouse-v4] [data-workshop-trim-desk]', { visible: true });
    const url = new URL(page.url());
    for (const [name, value] of Object.entries({ view: 'workshop', section: 'processing', workshop: 'trim', employee: planEmployeeId, from: 'staff' })) assert.equal(url.searchParams.get(name), value);
    await page.waitForSelector(`[data-trim-assigned-employee="${planEmployeeId}"]`, { visible: true });
    await page.waitForSelector('[data-trim-worker]', { visible: true });
    assert.equal((await mutations()).length, 0);
    await page.waitForSelector('[data-trim-worker]', { visible: true });
    assert.equal(await page.$eval('[data-trim-worker]', node => node.dataset.trimWorker), planEmployeeId);
    await button('Vérifier le trim', '[data-workshop-trim-desk]'); await page.waitForSelector('dialog[open] #staff-confirm-title');
    const confirmation = await page.$eval('dialog dl', node => node.textContent);
    assert(confirmation.includes('Anna Le Gall') && confirmation.includes('Cadence'), 'The real workshop reviews the selected employee and shared-stock rate');
    assert(await page.$$eval('[data-warehouse-room]', nodes => nodes.every(node => node.disabled)), 'Trim review retains the parent room lock');
    await layout(); await screenshot('work-plan-real-trim-confirm-'+width);
    await page.keyboard.press('Escape');
    assert.equal((await mutations()).length, 0); assert.deepEqual((await fixture()).staffRaw, before.staffRaw);
    await keyClick('[data-placard-back="staff"]');
    await page.waitForSelector('[data-staff-work-plan]', { visible: true });
    assert.equal(new URL(page.url()).searchParams.get('view'), 'staff');
    await page.waitForSelector(`[data-staff-work-employee="${planEmployeeId}"][aria-pressed="true"]`, { visible: true, timeout: 5000 });
    assert.equal(new URL(page.url()).searchParams.get('employee'),planEmployeeId);
    await keyClick('[data-staff-work-station="trim"] > button');
    await page.waitForSelector(`[data-trim-assigned-employee="${planEmployeeId}"]`, { visible: true });
    await page.goBack({ waitUntil: 'networkidle0' });
    await page.waitForSelector(`[data-staff-work-employee="${planEmployeeId}"][aria-pressed="true"]`, { visible: true, timeout: 5000 });
    assert.equal((await mutations()).length, 0); assert.deepEqual((await fixture()).staffRaw, before.staffRaw);
    await layout(); await screenshot('work-plan-real-return-'+width);
    await load('staff-plan', width, 'view=staff&section=team&employee=departed-employee');
    await page.waitForSelector('[data-staff-work-plan]', { visible: true });
    assert.match(await page.$eval('[data-staff-work-plan]', node=>node.textContent),/Ce salarié ne fait plus partie de ton équipe/);
    assert.equal(await page.$$('[data-staff-work-employee][aria-pressed="true"]').then(nodes=>nodes.length),0);
    assert(await page.$$eval('[data-staff-station]',nodes=>nodes.every(node=>node.disabled)));
    await keyClick('[data-staff-work-employee="player"]');
    await page.waitForSelector('[data-staff-station="trim"]:enabled');
    assert.equal((await mutations()).length,0);
    assert.deepEqual(await page.evaluate(()=>window.__unexpected), []);
    results.push({ width, scenario: 'real Personnel work plan → shared workshop trim → employee and rate review → cancel and browser Back', selectedEmployeePreserved: true, missingEmployeeRequiresNewSelection:true, noLotChooser: true, parentLockedDuringReview: true, noGameWrites: true });
    }
  }
  if (workshopOnly) {
    for (const width of [320, 390, 1440]) {
      await load('workshop', width, `view=workshop&section=processing&workshop=trim&flower=${targetId}&from=harvests&fromFlower=${targetId}`);
      await page.waitForSelector('[data-warehouse-v4] [data-trim-shared-form]', { visible: true });
      const initialStaff = (await fixture()).staffRaw;
      assert.equal(await page.$eval('[data-workshop-section]', node => node.dataset.workshopSection), 'trim');
      await layout(); await screenshot('workshop-trim-' + width);
      await keyClick('[data-workshop-tabs] button:nth-child(2)');
      await page.waitForSelector('[data-workshop-section="machines"]', { visible: true });
      await page.waitForSelector('[data-warehouse-commerce-access]', { visible: true });
      await layout(); await screenshot('workshop-machines-' + width);
      await keyClick('[data-workshop-tabs] button:first-child');
      await page.waitForSelector('[data-trim-shared-form]', { visible: true });
      await button('Vérifier le trim', '[data-workshop-trim-desk]');
      await page.waitForSelector('dialog[open] #staff-confirm-title', { visible: true });
      await page.waitForFunction(() => [...document.querySelectorAll('[data-workshop-tabs] button')].every(node => node.disabled));
      assert(await page.$$eval('[data-warehouse-room]', nodes => nodes.length === 4 && nodes.every(node => node.disabled)), 'Parent rooms stay locked during trim confirmation');
      assert.equal(await page.$eval('[data-workshop-section]', node => node.dataset.workshopSection), 'trim');
      assert.equal((await mutations()).length, 0, 'Preparing the confirmation performs no work or purchase');
      await screenshot('workshop-confirmation-' + width);
      await button('Annuler', 'dialog[open]');
      await page.waitForFunction(() => !document.querySelector('dialog[open]') && [...document.querySelectorAll('[data-workshop-tabs] button')].every(node => !node.disabled));
      await keyClick('[data-placard-back="harvests"]');
      await page.waitForSelector(`[data-harvest-id="${targetId}"]`, { visible: true });
      assert.equal(new URL(page.url()).searchParams.get('flower'), targetId);
      assert.deepEqual((await fixture()).staffRaw, initialStaff);
      assert.equal((await mutations()).length, 0);
      assert.deepEqual(await page.evaluate(() => window.__unexpected), []);
      await layout();
      results.push({ scenario: 'real workshop trim/machines/trim, confirmation locks parent, cancellation returns to selected harvest without mutations', width, preservedFlower: true });
    }
  }
  if (staffGuideOnly) {
    const guideKey = 'kq:farm-guide:v1:journey-local-fixture';
    // Freeze the previously complete guide: deriving this from today's step list would hide migration regressions.
    const previousSteps = ['welcome', 'zone', 'buddies', 'cards', 'packs', 'assign', 'launch', 'roll', 'resolve', 'harvest', 'store', 'cure', 'jury', 'sale', 'accounts', 'listings', 'bank', 'site', 'studio', 'merch', 'promotion', 'adventure', 'partners', 'missions'];
    const staffSteps = ['staff-candidate', 'staff-planning', 'staff-development', 'staff-payroll'];
    const storedGuide = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), guideKey);
    const waitStep = step => page.waitForSelector(`[data-farm-guide][data-guide-step="${step}"]`, { visible: true });
    const settleGuide = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const staffProgress = async () => (await storedGuide()).completed.filter(id => staffSteps.includes(id));
    async function seedPreviousGuide(active = false) {
      const previous = { version: 2, active, started: true, collapsed: !active, completed: active ? [...previousSteps, 'work-hours'] : previousSteps, flowerId: targetId };
      await page.evaluate(({ key, previous }) => localStorage.setItem(key, JSON.stringify(previous)), { key: guideKey, previous });
      await page.reload({ waitUntil: 'networkidle0' });
      await page.waitForSelector('[data-guide-staff-ready="true"]', { visible: true });
      return previous;
    }
    async function guideTarget() {
      if (await page.$eval('[data-farm-guide]', node => node.dataset.expanded !== 'true')) await keyClick('[data-farm-guide] button[aria-controls]');
      await keyClick('[data-farm-guide-action]'); await settleGuide();
    }
    async function assertReadOnly(before) {
      assert.deepEqual((await fixture()).staffRaw, before.staffRaw, 'No employee, task, leave or payroll is created while learning');
      assert.deepEqual((await fixture()).production, before.production, 'The farm and its cash remain unchanged');
      assert.equal((await mutations()).length, 0, 'Personnel discovery sends only GET requests');
      assert.deepEqual(await page.evaluate(() => window.__unexpected), []);
      assert(await page.evaluate(() => window.__calls.some(call => call.path.endsWith('/staff') && call.method === 'GET')), 'The real Personnel component loads its snapshot');
    }
    for (const width of [320, 390, 1440]) {
      await load('staff-guide', width, 'view=staff');
      const previous = await seedPreviousGuide(); const before = await fixture();
      const dedicated = '[data-staff-metric="player"] [role="meter"]';
      await page.waitForSelector(dedicated, { visible: true });
      assert.equal(await page.$eval(dedicated, node => node.getAttribute('aria-valuemax')), '12');
      assert.equal(await page.$('[data-player-work-status], [data-team-player-time]'), null);
      assert.equal(before.staffRaw.state.employees.length, 0, 'The learning route works without an employee');
      assert.equal(await page.$('[data-farm-guide]'), null, 'Adding Personnel never reopens a previously closed guide');
      assert.equal(await page.$('[data-farm-guide-resume]'), null);
      const restored = await storedGuide();
      assert.deepEqual({ ...restored, completed: restored.completed.filter(id => id !== 'trim').sort() }, { ...previous, completed: [...previous.completed].sort() }, 'Old objectives, tracked harvest and display preferences are preserved');
      assert(restored.completed.includes('trim'), 'An old confirmed jury satisfies the trim prerequisite without retroactive work');
      await page.evaluate(() => window.dispatchEvent(new Event('kq:farm-guide-open')));
      await waitStep('work-hours');
      await guideTarget();
      await page.waitForSelector('[data-placard-view="hub"] [data-team-panel]', { visible: true });
      if (await page.$('[data-team-open]')) await keyClick('[data-team-open]');
      await page.waitForSelector('[data-team-person="player"]', { visible: true });
      assert.equal((await storedGuide()).completed.includes('work-hours'), false);
      await keyClick('[data-team-person="player"]');
      await waitStep('staff-candidate');
      if (await page.$('[data-team-panel] dialog[open]')) await keyClick('[data-team-close]');
      await guideTarget();
      await page.waitForSelector('[data-placard-view="staff"] [data-guide-staff-ready="true"]', { visible: true });
      await guideTarget();
      assert(await page.$('[data-staff-tab="candidates"][data-farm-guide-target]'));
      assert.deepEqual(await staffProgress(), [], 'Highlighting recruitment is not reading a contract');
      await keyClick('[data-staff-tab="candidates"]');
      await page.waitForSelector('[data-staff-panel="candidates"]', { visible: true });
      await settleGuide();
      assert.deepEqual(await staffProgress(), [], 'A list of candidates alone does not complete contract discovery');
      await keyClick('[data-staff-profile]');
      await page.waitForSelector('[data-staff-hire-form]', { visible: true });
      await waitStep('staff-planning');
      assert.deepEqual(await staffProgress(), ['staff-candidate']);
      assert(await page.$eval('[data-staff-hire-form]', node => /brut/i.test(node.textContent) && /coût employeur/i.test(node.textContent)), 'The actual contract displays gross salary and estimated employer cost');
      await layout(); await screenshot('staff-guide-contract-' + width);
      await guideTarget();
      assert(await page.$('[data-staff-tab="overview"][data-farm-guide-target]'));
      await keyClick('[data-staff-tab="overview"]');
      await settleGuide(); await guideTarget();
      assert(await page.$('[data-staff-guide="planning"] > summary[data-farm-guide-target]'));
      assert.deepEqual(await staffProgress(), ['staff-candidate'], 'Focusing a closed planning explanation is not reading it');
      await keyClick('[data-staff-guide="planning"] > summary');
      await waitStep('staff-development');
      assert(await page.$eval('[data-staff-guide="planning"]', node => node.open && /heure/i.test(node.textContent) && /mission/i.test(node.textContent)));
      await guideTarget();
      assert.deepEqual(await staffProgress(), ['staff-candidate', 'staff-planning']);
      await keyClick('[data-staff-guide="development"] > summary');
      await waitStep('staff-payroll');
      assert(await page.$eval('[data-staff-guide="development"]', node => node.open && /formation/i.test(node.textContent) && /congé/i.test(node.textContent)));
      await layout(); await screenshot('staff-guide-development-' + width);
      await guideTarget();
      assert(await page.$('[data-staff-tab="payroll"][data-farm-guide-target]'));
      assert.deepEqual(await staffProgress(), staffSteps.slice(0, 3), 'Payroll discovery needs the visible payroll panel');
      await keyClick('[data-staff-tab="payroll"]');
      await page.waitForSelector('[data-staff-panel="payroll"]', { visible: true });
      await waitStep('processing');
      assert.deepEqual(await staffProgress(), staffSteps);
      assert(await page.$eval('[data-staff-panel="payroll"]', node => node.textContent.includes('Aucune paie à régler')), 'No debt or payment is required to understand payroll');
      assert.equal((await storedGuide()).flowerId, targetId);
      for (const id of previousSteps) assert((await storedGuide()).completed.includes(id));
      await page.$eval('[data-staff-panel="payroll"]', node => node.scrollIntoView({ block: 'center' }));
      await settleGuide();
      assert(await page.$eval('[data-staff-carousel-controls]', node => {
        const guide = document.querySelector('[data-farm-guide-anchor]');
        const header = document.querySelector('[data-placard-stage]')?.parentElement?.querySelector(':scope > header');
        const top = node.getBoundingClientRect().top;
        return (!header || top >= header.getBoundingClientRect().bottom) && (!guide || getComputedStyle(guide).position !== 'sticky' || top >= guide.getBoundingClientRect().bottom);
      }), 'Pinned carousel clears both the page header and the collapsed guide');
      await layout(); await screenshot('staff-guide-payroll-' + width);
      const completed = (await storedGuide()).completed;
      await keyClick('[data-farm-guide-close]');
      await page.reload({ waitUntil: 'networkidle0' });
      await page.waitForSelector('[data-guide-staff-ready="true"]');
      assert.equal(await page.$('[data-farm-guide]'), null);
      assert.deepEqual((await storedGuide()).completed, completed, 'The four discoveries survive closing and reloading');
      await assertReadOnly(before);
      results.push({ width, scenario: 'existing guide → Quartier workday → candidates → planning → development → payroll', closedPreferencePreserved: true, trackedHarvestPreserved: true, workdayHelpInQuartier: true, personalMeterInDedicatedPanel: true, explicitVisibleEvidence: true, noEmployeeRequired: true, persisted: true, noGameWrites: true });
      console.log('Personnel guide discovery verified at ' + width + 'px');
    }

    await load('staff-guide', 390, 'view=staff');
    await seedPreviousGuide(true); const beforeUnavailable = await fixture();
    await waitStep('staff-candidate'); await keyClick('[data-staff-tab="candidates"]');
    await page.evaluate(() => { window.__control.staff('pending'); window.__control.notify('kq:staff-updated'); });
    await page.waitForFunction(() => !document.querySelector('[data-guide-staff-ready="true"]') && [...document.querySelectorAll('[data-staff-desk] button')].some(node => node.disabled && node.textContent.includes('Actualisation')));
    assert(await page.$$eval('[data-staff-profile]', nodes => nodes.length > 0 && nodes.every(node => node.disabled)), 'Retained candidate profiles stay disabled during loading');
    assert(await page.$$eval('[data-staff-tab]', nodes => nodes.length === 5 && nodes.every(node => node.disabled)), 'Personnel navigation stays disabled during loading');
    assert.equal(await page.$('[data-staff-hire-form]'), null, 'Loading cannot open a contract from retained offers');
    assert(await page.$eval('[data-staff-panel="overview"]', node => node.hidden && node.inert), 'Hidden explanations cannot be opened during loading');
    await settleGuide();
    assert.deepEqual(await staffProgress(), [], 'Visible stale data cannot validate objectives while the snapshot is loading');
    await page.evaluate(() => { window.__control.staff('error'); window.__control.resolve(); });
    await page.waitForSelector('[data-staff-desk] [role="alert"]', { visible: true });
    await settleGuide();
    assert.deepEqual(await staffProgress(), [], 'An error cannot turn retained offers and open explanations into successful visits');
    assert(await page.$$eval('[data-staff-profile], [data-staff-tab]', nodes => nodes.length > 3 && nodes.every(node => node.disabled)), 'Failed data leaves candidate actions and Personnel navigation locked');
    assert.equal(await page.$('[data-staff-hire-form]'), null);
    assert.equal(await page.$('[data-guide-staff-ready="true"]'), null);
    await layout(); await screenshot('staff-guide-unavailable-390');
    await page.evaluate(() => window.__control.staff('known'));
    await button('Réessayer', '[data-staff-desk] [role="alert"]');
    await page.waitForSelector('[data-guide-staff-ready="true"]');
    await settleGuide();
    await waitStep('staff-candidate');
    assert.deepEqual(await staffProgress(), [], 'A successful GET does not validate hidden explanations or the unopened contract');
    assert(await page.$$eval('[data-staff-profile], [data-staff-tab]', nodes => nodes.every(node => !node.disabled)), 'Successful recovery unlocks the real controls');
    await keyClick('[data-staff-profile]');
    await page.waitForSelector('[data-staff-hire-form]', { visible: true });
    await waitStep('staff-planning'); await keyClick('[data-staff-tab="overview"]');
    await keyClick('[data-staff-guide="planning"] > summary'); await waitStep('staff-development');
    await keyClick('[data-staff-guide="development"] > summary');
    await waitStep('staff-payroll');
    assert.deepEqual(await staffProgress(), staffSteps.slice(0, 3), 'Opening the recovered contract supplies the missing candidate evidence');
    await keyClick('[data-staff-tab="payroll"]'); await waitStep('processing');
    await assertReadOnly(beforeUnavailable);
    results.push({ width: 390, scenario: 'loading and failed refresh lock candidate actions and preserve incomplete objectives; retry restores explanations and a freshly opened contract', loadingControlsLocked: true, loadingDoesNotValidate: true, errorDoesNotValidate: true, retryRestores: true, recoveredContractOpened: true, noGameWrites: true });
  }
  if (guideCompletionOnly) {
    const guideKey = 'kq:farm-guide:v1:journey-local-fixture';
    const launcher = '[data-arena-learning-trigger]';
    const menu = 'dialog[aria-label="Menu de Kanab Quest"]';
    const storedGuide = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), guideKey);
    const readOnly = async before => {
      const after = await fixture();
      assert.deepEqual(after.production, before.production, 'Guide completion preserves the game');
      assert.deepEqual(after.staffRaw, before.staffRaw, 'Guide completion preserves staff and working hours');
      assert.deepEqual(after.lots, before.lots, 'Guide completion preserves the harvests');
      assert.deepEqual(await mutations(), [], 'Guide completion never submits a gameplay mutation');
      assert.deepEqual(await page.evaluate(() => window.__unexpected), []);
    };
    const availability = async expected => {
      await page.waitForFunction((selector, count) => document.querySelectorAll(selector).length === count, {}, launcher, expected ? 2 : 0);
      assert.equal(await page.$$eval('[data-placard-learning-entry]', nodes => nodes.length), expected ? 2 : 0, 'Both navigation wrappers follow the completed state');
    };
    const openMenu = async () => {
      await keyClick('button[aria-label="Plus d’activités"]');
      await page.waitForFunction(() => document.querySelector('dialog[aria-label="Menu de Kanab Quest"]')?.open);
    };
    const seed = async raw => {
      await page.evaluate(({ key, raw }) => raw === null ? localStorage.removeItem(key) : localStorage.setItem(key, raw), { key: guideKey, raw });
      await page.reload({ waitUntil: 'networkidle0' });
      await page.waitForSelector('[data-placard-lobby]');
    };
    for (const width of [320, 390, 1440]) {
      await load('preparation', width, 'view=hub');
      const steps = await page.evaluate(() => window.__guideIds.steps);
      assert.equal(steps.at(-1), 'missions', 'The scenario visits the actual final guide objective');
      await seed(JSON.stringify({ version: 2, active: false, started: true, collapsed: true, completed: steps.slice(0, -1) }));
      const before = await fixture();
      await availability(true);
      assert.equal(await page.$('[data-farm-guide]'), null, 'A paused incomplete guide remains paused after reload');
      if (width < 1000) await openMenu();
      const scope = width < 1000 ? menu : '[data-placard-view] > aside';
      await keyClick(scope + ' ' + launcher);
      await page.waitForSelector('[data-farm-guide][data-guide-step="missions"]', { visible: true });
      assert.equal(await page.$eval(menu, node => node.open), false);
      results.push({ width, scenario: 'paused incomplete guide remains available in both navigation locations and resumes by keyboard', noGameWrites: true });
      await keyClick('[data-farm-guide-action]');
      await page.waitForSelector('[data-mission-summary]', { visible: true });
      await page.waitForSelector('[data-farm-guide][data-guide-step="complete"]');
      await availability(false);
      assert.deepEqual((await storedGuide()).completed, steps, 'The real mission summary supplies the final completion evidence');
      assert(!await page.$eval('[data-farm-story-line]', node => node.textContent.includes('Apprendre à jouer')), 'Completion advice does not point to a removed launcher');
      await readOnly(before);
      await keyClick('[data-farm-guide-close]');
      await page.waitForFunction(() => !document.querySelector('[data-farm-guide]'));
      await availability(false);
      await page.reload({ waitUntil: 'networkidle0' });
      await page.waitForSelector('[data-mission-summary]');
      await availability(false);
      assert.equal((await storedGuide()).active, false);
      if (width < 1000) await openMenu();
      assert(await page.$eval(scope, node => [...node.querySelectorAll('summary')].some(summary => summary.textContent.includes('Comment jouer'))), 'Screen help remains available after tutorial completion');
      await layout(); await screenshot('guide-complete-' + width);
      if (width < 1000) {
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !document.querySelector('dialog[aria-label="Menu de Kanab Quest"]')?.open && !history.state?.lcbOverlays?.length && !document.documentElement.hasAttribute('data-site-scroll-locked'));
      }
      await readOnly(before);
      results.push({ width, scenario: 'real final objective removes both launchers immediately; completed and closed save stays hidden after reload', completionPersisted: true, screenHelpRetained: true, noGameWrites: true });
    }
    for (const scenario of ['missing', 'legacy', 'malformed']) {
      await load('preparation', 390, 'view=hub');
      const raw = scenario === 'missing' ? null : scenario === 'malformed' ? '{broken' : JSON.stringify({ version: 1, active: false, read: await page.evaluate(() => window.__guideIds.chapters) });
      await seed(raw);
      const before = await fixture();
      await availability(true);
      assert.equal(await page.$('[data-farm-guide]'), null);
      if (scenario === 'malformed') assert.equal(await page.evaluate(key => localStorage.getItem(key), guideKey), raw, 'Malformed progress is not overwritten');
      await openMenu();
      await keyClick(menu + ' ' + launcher);
      await page.waitForSelector('[data-farm-guide]', { visible: true });
      assert.notEqual(await page.$eval('[data-farm-guide]', node => node.dataset.guideStep), 'complete');
      await availability(true);
      await readOnly(before);
      results.push({ width: 390, scenario: scenario + ' progress keeps learning available and starts an incomplete guide', noGameWrites: true });
    }
    await load('preparation', 390, 'view=hub');
    const completed = await page.evaluate(() => window.__guideIds.steps);
    await seed(JSON.stringify({ version: 2, active: false, started: true, collapsed: true, completed }));
    const beforeOwnerSwitch = await fixture();
    await availability(false);
    await page.evaluate(() => window.__control.owner('journey-second-owner'));
    await availability(true);
    assert.equal(await page.evaluate(() => localStorage.getItem('kq:farm-guide:v1:journey-second-owner')), null, 'A different owner starts without inherited progress');
    assert.deepEqual((await storedGuide()).completed, completed, 'The previous owner keeps their own completion');
    await page.evaluate(() => window.__control.owner('journey-local-fixture'));
    await availability(false);
    await readOnly(beforeOwnerSwitch);
    results.push({ width: 390, scenario: 'switching owners on the mounted Shell isolates completion and returning restores it', noGameWrites: true });
  }
  if (guideOnly && !guideCompletionOnly) {
    const menu = 'dialog[aria-label="Menu de Kanab Quest"]';
    const launcher = '[data-arena-learning-trigger]';
    const guideKey = 'kq:farm-guide:v1:journey-local-fixture';
    const unlocked = () => page.waitForFunction(() => !document.documentElement.hasAttribute('data-site-scroll-locked') && getComputedStyle(document.body).overflow !== 'hidden' && !(history.state?.lcbOverlays?.length));
    for (const width of [320, 390, 1440]) {
      for (const view of ['hub', 'harvests']) {
        await load(view === 'hub' ? 'preparation' : 'storage', width, 'view=' + view + '&flower=' + targetId + '&from=market');
        await page.waitForSelector(view === 'hub' ? '[data-placard-lobby]' : '[data-harvest-id]');
        const before = await fixture(), url = page.url();
        await page.evaluate(() => history.replaceState({ ...history.state, guideNavigationSentinel: 'preserved' }, ''));
        assert.equal(await page.$('[data-placard-lobby] [data-placard-learning-entry], [data-placard-lobby] [data-arena-learning-trigger]'), null, 'The neighborhood map no longer repeats learning controls');
        assert.equal(await page.$('[data-arena-practice-trigger], [data-entry-practice]'), null, 'The live game has no separate practice button');
        assert.equal(await page.$('[data-farm-guide]'), null, 'Learning remains an explicit action');
        if (view === 'hub') await page.screenshot({ path: resolve(output, 'guide-lobby-' + width + '.png'), fullPage: true });
        const scope = width <= 1000 ? menu : '[data-placard-view] > aside';
        const openMenu = async () => {
          await keyClick('button[aria-label="Plus d’activités"]');
          await page.waitForFunction(() => document.querySelector('dialog[aria-label="Menu de Kanab Quest"]')?.open && document.documentElement.hasAttribute('data-site-scroll-locked') && history.state?.lcbOverlays?.length === 1);
        };
        if (width <= 1000) {
          await openMenu();
          await page.keyboard.press('Escape');
          await page.waitForFunction(() => !document.querySelector('dialog[aria-label="Menu de Kanab Quest"]')?.open);
          await unlocked();
          assert.equal(page.url(), url, 'Escape closes the drawer without changing the current activity');
          await openMenu();
          await page.goBack();
          await page.waitForFunction(() => !document.querySelector('dialog[aria-label="Menu de Kanab Quest"]')?.open);
          await unlocked();
          assert.equal(page.url(), url, 'Back consumes only the drawer history entry');
          await openMenu();
        }
        const entry = scope + ' ' + launcher;
        await page.waitForSelector(entry, { visible: true });
        assert(await page.$eval(entry, node => {
          const footer = node.closest('[data-placard-learning-entry]')?.parentElement;
          const help = footer?.querySelector('details > summary');
          return !node.closest('details') && help && !!(node.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING);
        }), 'Apprendre à jouer is directly above Comment jouer, outside its disclosure');
        await page.focus(entry);
        assert(await page.$eval(entry, node => getComputedStyle(node).outlineStyle !== 'none'), 'The guide entry has a visible keyboard focus indicator');
        if (view === 'hub') await screenshot('guide-navigation-' + width);
        await page.keyboard.press('Enter');
        await page.waitForSelector('[data-farm-guide]', { visible: true });
        await unlocked();
        assert.equal(await page.$eval(menu, node => node.open), false, 'The menu closes before the native guide is used');
        assert.equal(page.url(), url, 'Opening the guide preserves the activity, harvest and return context');
        assert.equal(await page.evaluate(() => history.state.guideNavigationSentinel), 'preserved', 'Guide launch preserves existing history state');
        assert.equal(await page.$('[data-arena-learning], [data-releve]'), null, 'The entry opens the native guide directly');
        const progress = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).completed, guideKey);
        await keyClick('[data-farm-guide-close]');
        await page.waitForFunction(() => !document.querySelector('[data-farm-guide]'));
        assert.equal(await page.evaluate(() => Boolean(document.activeElement?.closest('dialog:not([open])'))), false, 'Closing the guide never leaves focus inside the hidden menu');
        if (width <= 1000) await openMenu();
        await keyClick(entry);
        await page.waitForSelector('[data-farm-guide]', { visible: true });
        await unlocked();
        assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).completed, guideKey), progress, 'Reopening preserves guide progress');
        assert.deepEqual((await fixture()).production, before.production, 'Learning navigation preserves game state');
        assert.deepEqual((await fixture()).staffRaw, before.staffRaw, 'Learning navigation does not reserve work or change staff');
        assert.equal((await mutations()).length, 0, 'Opening and closing the guide performs no gameplay mutation');
        assert.deepEqual(await page.evaluate(() => window.__unexpected), []);
        await layout();
        results.push({ width, view, directNavigationEntry: true, noPracticeButton: true, keyboard: true, drawerAndHistorySafe: true, contextAndProgressPreserved: true, noGameWrites: true });
      }
    }
  }
  if (guideOnly && !guideNavigationOnly && !guideCompletionOnly) {
    const guideKey = 'kq:farm-guide:v1:journey-local-fixture';
    const storedGuide = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), guideKey);
    const openGuide = () => page.evaluate(() => window.dispatchEvent(new Event('kq:farm-guide-open')));
    const waitStep = step => page.waitForSelector('[data-farm-guide][data-guide-step="' + step + '"]');
    const expanded = () => page.$eval('[data-farm-guide] button[aria-controls]', node => node.getAttribute('aria-expanded') === 'true');
    const expandGuide = async () => { if (!await expanded()) await keyClick('[data-farm-guide] button[aria-controls]'); };
    const seedGuide = async completed => {
      await page.evaluate(({ key, completed }) => localStorage.setItem(key, JSON.stringify({ version: 2, active: true, started: true, collapsed: false, completed })), { key: guideKey, completed });
      await page.reload({ waitUntil: 'networkidle0' });
    };
    async function visitChapter(label) {
      await expandGuide();
      const notebook = '[data-farm-guide] details';
      if (!await page.$eval(notebook, node => node.open)) await keyClick(notebook + ' > summary');
      await button(label, notebook);
    }
    async function assertNoGuide() {
      await page.waitForFunction(() => !document.querySelector('[data-farm-guide]'));
      assert.equal(await page.$('[data-farm-guide-resume]'), null, 'Closing leaves no replacement guide banner');
    }
    for (const width of [320, 390, 1440]) {
      await load('preparation', width);
      await page.waitForSelector('[data-culture-start-review]');
      assert.equal(await page.$('[data-farm-guide]'), null, 'Guide stays hidden until explicitly started');
      await seedGuide(['welcome']);
      await waitStep('buddies');
      const before = await fixture();
      assert.deepEqual((await storedGuide()).completed, ['welcome', 'zone', 'assign'], 'Only confirmed saved fixture zones and assignment are credited automatically');
      assert.equal(await page.$eval('[data-farm-guide] details', node => node.open), false, 'The notebook starts folded');
      await keyClick('[data-farm-guide-action]');
      await page.waitForSelector('dialog[open] [data-farm-guide-host] [data-guide-step="cards"]');
      assert.equal(await page.$eval('[data-collection-tab="buddies"]', node => node.getAttribute('aria-selected')), 'true');
      await page.waitForFunction(() => { const image = document.querySelector('[data-farm-story-scene] img'); return image?.complete && image.naturalWidth > 0; });
      assert(await page.$eval('[data-farm-story-scene] img', node => node.checkVisibility() && node.getBoundingClientRect().width >= 100 && node.getBoundingClientRect().height >= 60), 'The compact illustration remains visible at every width');
      assert(await page.$eval('[data-farm-story-line]', node => node.textContent.length < 220), 'One concise objective remains visible');
      await layout(); await screenshot('guide-collection-' + width);
      await keyClick('[data-farm-guide-action]');
      assert.equal(await expanded(), false);
      assert(await page.$('[data-collection-tab="botte"][data-farm-guide-target]'), 'Guidance focuses the actual card tab');
      assert.equal((await storedGuide()).completed.includes('cards'), false, 'Highlighting a tab cannot complete its discovery');
      await keyClick('[data-collection-tab="botte"]');
      await waitStep('packs');
      assert.equal(await expanded(), false, 'Advancing an objective never expands the compact guide');
      await keyClick('[data-collection-tab="buddies"]');
      await keyClick('[data-collection-tab="botte"]');
      assert.equal(await expanded(), false, 'Changing collection tabs preserves compact mode');
      if (width === 320) await screenshot('guide-playing-320');
      await page.reload({ waitUntil: 'networkidle0' });
      await waitStep('packs');
      assert.equal(await expanded(), false, 'Reload restores compact mode');
      await expandGuide(); await keyClick('[data-farm-guide-action]');
      await page.waitForSelector('[data-arena-tour-surface="shop"]');
      await waitStep('launch');
      assert.equal((await mutations()).length, 0, 'Opening Packs never claims, buys, or opens a pack');
      const beforeClose = await storedGuide();
      await keyClick('[data-farm-guide-close]'); await assertNoGuide();
      assert.equal((await storedGuide()).active, false);
      await page.reload({ waitUntil: 'networkidle0' }); await assertNoGuide();
      assert.equal((await mutations()).length, 0, 'A closed guide on Packs never causes an automatic claim');
      await openGuide(); await waitStep('launch');
      assert.deepEqual((await storedGuide()).completed, beforeClose.completed, 'Reopening preserves earned objectives');
      await keyClick('[data-farm-guide-action]');
      await page.waitForSelector('[data-culture-start-review]');
      await waitStep('launch');
      await layout(); await screenshot('guide-culture-' + width);
      await keyClick('[data-farm-guide-action]');
      assert.equal(await expanded(), false);
      await keyClick('[data-culture-start-review]');
      await page.waitForSelector('[data-culture-confirm-start]', { visible: true });
      assert.equal((await storedGuide()).completed.includes('launch'), false, 'Opening the launch confirmation is not a launched culture');
      assert.equal((await mutations()).length, 0, 'Guide navigation and launch review never perform a game action');
      await page.keyboard.press('Escape');
      assert.deepEqual((await fixture()).production, before.production, 'Exploration leaves the in-memory game unchanged');
      results.push({ width, savedSnapshotEvidence: true, explicitCollectionTabs: true, compactIllustration: true, compactAcrossTabsAndReload: true, closedWithoutBanner: true, reopenedProgress: true, launchReviewNotCompletion: true, noGameWrites: true });
    }

    // Only these explicit game controls may write, and only to the in-memory culture transport.
    await page.setViewport({ width: 390, height: 844 });
    await page.evaluate(() => window.__control.allowPlay(true));
    await keyClick('[data-culture-start-review]');
    await page.waitForSelector('[data-culture-confirm-start]', { visible: true });
    assert.equal((await mutations()).length, 0);
    await keyClick('[data-culture-confirm-start]');
    await page.waitForSelector('[data-culture-play][data-guide-culture-started="true"]');
    await waitStep('roll');
    assert.equal(await page.$('[data-player-work-status]'), null);
    await page.waitForFunction(() => document.querySelector('[data-culture-work-status]')?.textContent.includes('Ta réserve restante : 12 h'));
    assert.equal((await mutations()).length, 1);
    await keyClick('[data-culture-primary-action][data-action="roll"]');
    await page.waitForSelector('[data-culture-play][data-culture-phase="rolled"]');
    await waitStep('resolve');
    await page.waitForFunction(() => document.querySelector('[data-culture-work-status]')?.textContent.includes('Ta réserve restante : 11,5 h'));
    assert.equal((await storedGuide()).completed.includes('resolve'), false, 'Rolled dice alone do not resolve a turn');
    await keyClick('[data-culture-primary-action][data-action="resolve"]');
    await page.waitForSelector('[data-guide-turn-resolved="true"]');
    await waitStep('harvest');
    await page.waitForFunction(() => document.querySelector('[data-culture-work-status]')?.textContent.includes('Ta réserve restante : 11,5 h'));
    assert.equal((await storedGuide()).completed.includes('harvest'), false, 'A resolved turn is not a harvest');
    const playWrites = await mutations();
    assert.equal(playWrites.length, 3);
    assert(playWrites[0].path.endsWith('/runs'));
    assert.deepEqual(playWrites.slice(1).map(call => call.body.action), ['roll', 'resolve']);
    assert(playWrites.slice(1).every(call => /\/runs\/[^/]+\/actions$/.test(call.path)));
    await visibleBelowHeader('[data-farm-guide]');
    await layout(); await screenshot('guide-real-turn-390');
    await page.evaluate(() => window.__control.allowPlay(false));
    results.push({ explicitLaunchRollResolve: true, onlyThreeAuthorizedInMemoryWrites: true, noPrematureHarvest: true, allowanceRefreshedAfterEachCultureAction: true });

    await load('storage', 320);
    await page.waitForSelector('[data-harvest-id]');
    const previousSteps = ['welcome', 'zone', 'buddies', 'cards', 'packs', 'assign', 'launch', 'roll', 'resolve', 'harvest'];
    await page.evaluate(({ key, completed, flowerId }) => {
      localStorage.setItem(key, JSON.stringify({ version: 2, active: true, started: true, collapsed: false, completed, flowerId }));
    }, { key: guideKey, completed: previousSteps, flowerId: targetId });
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('[data-harvest-id]');
    await page.evaluate(id => {
      const lot = window.__fixture().lots.find(item => item.flowerId === id);
      window.__control.storageLot(id, { stage: 'curing', capacity: { ...lot.projection.capacity, protectedUnits: 0, overflowUnits: lot.projection.capacity.totalUnits, allocations: [] } });
    }, targetId);
    await waitStep('store');
    await keyClick('[data-farm-guide-action]');
    await page.waitForSelector('[data-conservation-lot="' + targetId + '"][data-selected="true"]');
    assert.equal(new URL(page.url()).searchParams.get('flower'), targetId);
    assert.equal((await storedGuide()).flowerId, targetId);
    assert.equal((await storedGuide()).completed.includes('store'), false, 'A protected homonymous lot does not complete storage for the selected harvest');
    assert.equal((await storedGuide()).completed.includes('cure'), false, 'A mature homonymous lot does not complete curing for the selected harvest');
    await keyClick('[data-farm-guide-action]');
    assert(await page.$('[data-conservation-lot="' + targetId + '"][data-farm-guide-target]'), 'Storage guidance highlights the tracked lot, not its homonym');
    assert.equal(await page.$('[data-conservation-lot="' + decoyId + '"][data-farm-guide-target]'), null);
    await expandGuide(); await layout(); await screenshot('guide-storage-320');
    assert.equal((await mutations()).length, 0);
    results.push({ homonymousStorageIdentity: true, wrongLotCannotCompleteStorageOrCuring: true, storageNoWrites: true });

    // Follow the same lot into the real Atelier. Snapshot transitions are in-memory fixtures.
    for (const width of [320, 390, 1440]) {
      await load('storage', width, 'view=harvests&section=storage&flower=' + targetId);
      await page.evaluate(({ key, completed, flowerId }) => localStorage.setItem(key, JSON.stringify({ version: 2, active: true, started: true, collapsed: false, completed, flowerId })), { key: guideKey, completed: [...previousSteps, 'store'], flowerId: targetId });
      await page.reload({ waitUntil: 'networkidle0' });
      await waitStep('trim');
      await keyClick('[data-farm-guide-action]');
      await page.waitForSelector('[data-guide-trim-flower-id="' + targetId + '"][data-guide-trim-state="required"]');
      assert.equal(new URL(page.url()).searchParams.get('section'), 'processing');
      assert.equal(new URL(page.url()).searchParams.get('flower'), targetId);
      await page.evaluate(() => window.scrollTo(0, 0));
      await screenshot('guide-trim-guidance-' + width);
      await keyClick('[data-farm-guide-action]');
      assert(await page.$('[data-guide-trim-flower-id="' + targetId + '"][data-farm-guide-target]'));
      await expandGuide(); await layout(); await screenshot('guide-trim-required-' + width);
      for (const stage of ['queued', 'running', 'partial']) {
        await page.evaluate(({ id, stage }) => window.__control.trim(id, stage), { id: targetId, stage });
        await page.waitForSelector('[data-guide-trim-state="' + (stage === 'partial' ? 'required' : stage) + '"]');
        await waitStep('trim');
        assert.equal((await storedGuide()).completed.includes('trim'), false);
      }
      await page.evaluate(id => window.__control.trim(id, 'complete'), targetId);
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).completed.includes('trim'), {}, guideKey);
      await waitStep('jury');
      assert.equal((await storedGuide()).flowerId, targetId);
      assert.equal((await storedGuide()).completed.includes('jury'), false);
      assert.equal((await mutations()).length, 0);
      results.push({ width, trim: 'tracked lot required, queued, running, partial and confirmed complete', noPrematureJury: true, noGameWrites: true });
      assert.deepEqual(await page.evaluate(() => window.__unexpected), []);
    }

    // An unavailable read must not turn absence into a historical exemption.
    await load('storage', 390, 'view=workshop&section=processing');
    await page.evaluate(({ key, completed, flowerId }) => localStorage.setItem(key, JSON.stringify({ version: 2, active: true, started: true, collapsed: false, completed, flowerId })), { key: guideKey, completed: [...previousSteps, 'store'], flowerId: targetId });
    await page.reload({ waitUntil: 'networkidle0' }); await waitStep('trim');
    await page.waitForSelector('[data-trim-shared-form]', { visible: true });
    await page.waitForSelector('[data-guide-trim-flower-id="' + targetId + '"][data-guide-trim-state="required"]');
    assert.equal(new URL(page.url()).searchParams.get('flower'), null, 'Manual lot selection works without a deep link');
    await page.evaluate(() => { window.__control.staff('error'); window.__control.notify('kq:staff-updated'); });
    await page.waitForSelector('[data-workshop-trim-desk] [role="alert"]');
    assert.equal((await storedGuide()).completed.includes('trim'), false);
    await page.evaluate(id => { window.__control.staff('known'); window.__control.trim(id, 'absent'); }, targetId);
    await waitStep('cure');
    assert.equal((await storedGuide()).completed.includes('trim'), true);
    results.push({ legacyTrimExemption: true, failedReadNeverCompletesTrim: true, manualSelectionWithoutFlowerUrl: true });

    for (const width of [320, 390, 1440]) {
      await load('workday', width, 'view=hub');
      await keyClick('button[data-village-objective-trigger]');
      await page.waitForSelector('[data-placard-next-action][data-priority="new-culture"][data-tone="ready"]');
      await page.evaluate(() => window.__control.workHours(0.5));
      assert.equal(await page.$('[data-player-work-status]'), null, 'The workday notice comes from the suggested action');
      await page.waitForFunction(() => document.querySelector('[data-resume-work-notice]')?.textContent.includes('0,5 h'));
      assert(await page.$eval('[data-placard-next-action]', node => node.textContent.includes('Le lancement demande 1 h')));
      await layout(); await screenshot('guide-workday-half-hour-' + width);
      await page.evaluate(() => window.__control.workHours(0));
      await page.waitForSelector('[data-placard-next-action][data-priority="workday"]');
      await page.$eval('[data-placard-next-action]', node => node.scrollIntoView({ block: 'center' }));
      await layout(); await screenshot('guide-workday-exhausted-' + width);
      await page.evaluate(() => { window.__control.staff('error'); window.__control.notify('kq:staff-updated'); });
      await page.waitForFunction(() => document.querySelector('[data-resume-work-notice]')?.textContent.includes('restent à vérifier'));
      assert.equal(await page.$('[data-placard-next-action][data-priority="workday"]'), null);
      await page.evaluate(() => { window.__control.staff('known'); window.__control.nextWorkday(); });
      await page.waitForSelector('[data-placard-next-action][data-priority="new-culture"][data-tone="ready"]');
      assert.equal(await page.$('[data-resume-work-notice]'), null);
      assert.equal((await mutations()).length, 0);
      results.push({ width, hours: '12, 0.5, 0, failed read then next server day', sameAllowanceAsGauge: true, noGameWrites: true });
    }

    await load('preparation', 320);
    await openGuide();
    await visitChapter('Culture');
    await page.waitForSelector('[data-culture-selection], [data-culture-preparation]');
    await page.evaluate(key => localStorage.setItem(key, '{broken'), guideKey);
    await page.reload({ waitUntil: 'networkidle0' }); await assertNoGuide();
    await openGuide(); await page.waitForSelector('[data-farm-guide]');
    await page.waitForFunction(() => document.querySelector('[data-farm-guide]')?.textContent.includes('ne peut pas être enregistrée'));
    await keyClick('[data-farm-guide] button[aria-controls]');
    await keyClick('[data-farm-guide-close]'); await openGuide();
    assert.equal(await page.evaluate(key => localStorage.getItem(key), guideKey), '{broken', 'Opening, minimizing and closing never overwrite an unreadable save');
    assert.equal((await mutations()).length, 0);
    results.push({ unreadableSavePreserved: true });
  }
  if (!diceResultOnly && !cutawayWaterOnly && !careFocusOnly && !sowingTargetOnly && !sectionSignsOnly && !zoneHealthOnly && !resumeCareOnly && !trimJourneyOnly && !cultureCarouselOnly && !cultureWorkOnly && !cultureRelayOnly && !sharedTrimOnly && !storageOnly && !guideOnly && !workshopOnly && !staffGuideOnly && !workPlanOnly && !financialSupportOnly) {
  for (const width of [1440, 390, 320]) {
    await load('preparation', width); const expected = await prepare(); await openPlan(); await layout();
    await screenshot('plan-return-' + width); await keyClick('[data-placard-back="game"]');
    await assertPreparation(expected); await screenshot('preparation-restored-' + width);
    results.push({ scenario: 'custom deck and heritage preserved across plan and return button', width });
    console.log('Preparation preserved at ' + width + 'px');
  }
  await load('preparation'); let expected = await prepare(); await openPlan();
  await page.goBack({ waitUntil: 'networkidle0' }); await assertPreparation(expected);
  results.push({ scenario: 'browser Back restores the preparation without launching' });
  await load('preparation'); expected = await prepare(); await openPlan();
  await page.reload({ waitUntil: 'networkidle0' }); await page.waitForSelector('[data-placard-back="game"]'); await keyClick('[data-placard-back="game"]');
  await assertPreparation(expected); results.push({ scenario: 'tab reload during plan preserves owner-scoped preparation' });
  await load('preparation'); expected = await prepare(); await openPlan();
  await keyClick('[data-warehouse-campaign-action="start"]'); await assertPreparation(expected);
  results.push({ scenario: 'warehouse launch CTA returns to preserved choices without submitting a culture' });
  await load('preparation', 320); expected = await prepare({ empty: true, noHeritage: true }); await openPlan(); await keyClick('[data-placard-back="game"]');
  await assertPreparation(expected); results.push({ scenario: 'deliberate empty deck and Sans Héritage remain empty' });
  await load('preparation'); expected = await prepare(); await openPlan(); await page.evaluate(() => window.__control.removeCopies('BOTTE-005'));
  await keyClick('[data-placard-back="game"]'); await assertPreparation({ ...expected, selected: expected.selected.filter(code => code !== 'BOTTE-005') });
  assert(await page.$('[data-preparation-adjusted]'));
  results.push({ scenario: 'confirmed inventory reduction removes only unavailable selected copies' });
  await load('preparation'); expected = await prepare(); await openPlan(); await page.evaluate(() => window.__control.heritage('empty'));
  await keyClick('[data-placard-back="game"]'); await assertPreparation({ ...expected, heritageText: 'Sans Héritage' });
  assert(await page.$('[data-preparation-adjusted]')); results.push({ scenario: 'confirmed missing heritage clears only unavailable heritage with notice' });
  await load('preparation'); expected = await prepare(); await openPlan(); await page.evaluate(() => window.__control.collection('pending'));
  await keyClick('[data-placard-back="game"]'); await page.waitForSelector('[data-culture-selection]');
  assert.deepEqual(await rememberedDeck(), expected.selected, 'Pending inventory never clears remembered cards');
  await page.evaluate(() => window.__control.resolve()); await assertPreparation(expected);
  results.push({ scenario: 'pending collection preserves remembered choices until confirmed' });
  await load('preparation'); expected = await prepare(); await openPlan(); await page.evaluate(() => window.__control.collection('error'));
  await keyClick('[data-placard-back="game"]'); await page.waitForFunction(() => document.body.textContent.includes('Collection temporairement indisponible.'));
  assert.deepEqual(await rememberedDeck(), expected.selected); assert.equal((await mutations()).length, 0);
  await page.evaluate(() => window.__control.collection('known')); await keyClick('[data-culture-selection] button'); await assertPreparation(expected);
  results.push({ scenario: 'failed collection read never clears remembered cards' });
  await load('preparation'); expected = await prepare();
  // Culture deliberately hides mobile navigation; leave through its warehouse return.
  await openPlan();
  await button('Récoltes', 'nav[aria-label="Accès rapides de Kanab Quest"]'); await button('Jury (essai)', '[data-placard-harvests]');
  await page.waitForSelector('[data-placard-view="arena"]'); await settled();
  await button('Culture', 'nav[aria-label="Accès rapides de Kanab Quest"]'); await assertPreparation(expected, false);
  results.push({ scenario: 'visiting the arena does not overwrite the saved preparation on return to culture' });
  await load('preparation'); expected = await prepare(); await openPlan(); await page.evaluate(() => window.__control.launch());
  const launched = (await fixture()).production.game;
  await keyClick('[data-placard-back="game"]');
  await page.waitForFunction(() => document.querySelector('[data-culture-play]') || [...document.querySelectorAll('[data-culture-selection] button')].some(node => !node.disabled && node.getClientRects().length));
  if (!await page.$('[data-culture-play]')) await keyClick('[data-culture-selection] button');
  await page.waitForSelector('[data-culture-play]', { visible: true });
  assert.equal(await page.$eval('[data-culture-play]', node => node.dataset.cultureRun), launched.campaign.leaderRunId);
  assert.deepEqual((await fixture()).production.game, launched); assert.equal((await mutations()).length, 0);
  results.push({ scenario: 'a culture already started elsewhere is resumed without applying the remembered preparation' });
  }
  if (!diceResultOnly && !cutawayWaterOnly && !careFocusOnly && !sowingTargetOnly && !sectionSignsOnly && !zoneHealthOnly && !resumeCareOnly && !trimJourneyOnly && !cultureCarouselOnly && !cultureWorkOnly && !cultureRelayOnly && !sharedTrimOnly && !preparationOnly && !guideOnly && !workshopOnly && !staffGuideOnly && !workPlanOnly && !financialSupportOnly) {
  const linkedStorage = `[data-harvest-open-storage="${targetId}"]`;
  async function activateStorageShortcut() {
    // When the main action is a sale or a trim, storage is legitimately
    // inside the lot's "Autres actions" disclosure.
    const action = await page.waitForSelector(linkedStorage);
    const closed = await action.evaluate(node => Boolean(node.closest('details:not([open])')));
    if (closed) await keyClick(`[data-harvest-id="${targetId}"] [data-harvest-lot-details] > summary`);
    await keyClick(linkedStorage);
  }
  for (const width of [320, 390, 1440]) {
    await load('storage', width); await page.waitForSelector(`[data-harvest-open-storage="${targetId}"]`);
    const before = await fixture(); await page.evaluate(() => window.__control.storageDelay(220));
    await activateStorageShortcut();
    await page.waitForSelector(`[data-conservation-lot="${targetId}"][data-selected="true"]`, { visible: true });
    await page.waitForFunction(id => document.activeElement?.getAttribute('data-conservation-lot') === id, {}, targetId);
    await visibleBelowHeader(`[data-conservation-lot="${targetId}"]`);
    assert.equal(new URL(page.url()).searchParams.get('flower'), targetId);
    assert.equal(await page.$(`[data-conservation-lot="${decoyId}"][data-selected="true"]`), null);
    await layout(); await screenshot('exact-storage-' + width);
    await keyClick('[data-harvest-overview]'); await page.waitForSelector(`[data-harvest-id="${targetId}"]`, { visible: true });
    await page.waitForFunction(id => document.activeElement?.getAttribute('data-harvest-id') === id, {}, targetId);
    await visibleBelowHeader(`[data-harvest-id="${targetId}"]`);
    assert.deepEqual((await fixture()).production, before.production); assert.equal((await mutations()).length, 0);
    results.push({ scenario: 'homonymous harvest → exact storage lot → focused harvest row', width });
    console.log('Exact storage and return focus verified at ' + width + 'px');
  }
  for (const state of ['missing', 'error', 'malformed']) {
    await load('storage'); await page.waitForSelector(`[data-harvest-open-storage="${targetId}"]`);
    await page.evaluate(state => window.__control.storage(state), state); await activateStorageShortcut();
    await page.waitForSelector(`[data-storage-selection="${state === 'missing' ? 'missing' : 'unavailable'}"]`, { visible: true });
    assert.equal(await page.$('[data-conservation-lot][data-selected="true"]'), null, 'Unavailable target never selects a homonym');
    await layout(); await screenshot('storage-' + state + '-390');
    await page.evaluate(() => window.__control.storage('known')); await keyClick('[data-storage-selection-retry]');
    await page.waitForSelector(`[data-conservation-lot="${targetId}"][data-selected="true"]`, { visible: true });
    assert.equal((await mutations()).length, 0); results.push({ scenario: 'storage ' + state + ': explicit state, read-only retry restores target' });
  }
  await load('storage', 320); await page.waitForSelector(`[data-harvest-open-storage="${targetId}"]`);
  await page.evaluate(() => window.__control.storageDelay('pending')); await activateStorageShortcut();
  await page.waitForSelector('[data-storage-selection="loading"]', { visible: true });
  assert.equal(await page.$('[data-conservation-lot][data-selected="true"]'), null);
  await page.evaluate(() => window.__control.resolve());
  await page.waitForSelector(`[data-conservation-lot="${targetId}"][data-selected="true"]`);
  await page.goBack({ waitUntil: 'networkidle0' });
  await page.waitForFunction(id => document.activeElement?.getAttribute('data-harvest-id') === id, {}, targetId);
  assert.equal((await mutations()).length, 0); results.push({ scenario: 'pending storage never means missing; browser Back focuses originating row' });
  await load('storage-overflow', 390); await page.waitForSelector(`[data-harvest-open-storage="${targetId}"]`);
  await activateStorageShortcut();
  await page.waitForSelector(`[data-conservation-lot="${targetId}"][data-selected="true"]`);
  assert.equal((await mutations()).length, 0); results.push({ scenario: 'Protéger le surplus targets the exact homonymous lot without buying or selling' });
  }
  assert.deepEqual(errors, [], 'No uncaught browser errors'); assert.deepEqual(forbiddenRequests, [], 'No remote or real API requests');
  assert.deepEqual(await page.evaluate(() => window.__unexpected), []);
  await writeFile(resolve(output, reportName), JSON.stringify({ ok: true, checks: results.length, results, errors, forbiddenRequests }, null, 2));
  console.log(JSON.stringify({ ok: true, checks: results.length, output }));
} catch (error) {
  if (page) { await page.content().then(content => writeFile(resolve(output, 'failure.html'), content)).catch(() => {}); if(process.env.KQ_SKIP_JOURNEY_CAPTURES!=='1')await page.screenshot({ path: resolve(output, 'failure.png'), fullPage: false }).catch(() => {}); }
  const calls = page ? await page.evaluate(() => window.__calls).catch(() => []) : [];
  await writeFile(resolve(output, reportName), JSON.stringify({ ok: false, results, error: String(error.stack ?? error), errors, forbiddenRequests, calls }, null, 2)); throw error;
} finally { if (!preview) { await browser?.close(); await server.close(); } }
