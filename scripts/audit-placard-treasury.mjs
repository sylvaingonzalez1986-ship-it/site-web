/** Isolated real treasury and Placard navigation. Synthetic ledger; no external requests. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createServer} from 'vite';
import tailwindcss from '@tailwindcss/postcss';
import {Launcher} from 'chrome-launcher';
import puppeteer from 'puppeteer-core';
import {assertBankService,bankReturnLink} from './audit-building-rooms-scenarios.mjs';
const root=process.cwd(),output=resolve(root,'output/placard-treasury');
// A deterministic 16 px PNG keeps logo rendering checks independent of the CDN.
const logoFixture=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAGklEQVR4nGN4tdvlPyWYYdSAUQNGDRguBgAAuJnoH154IecAAAAASUVORK5CYII=','base64');
const logoRequests=new Set();
const outlookOnly=process.argv.includes('--enterprise-outlook');
const modules={
 'treasury-entry': `import React from 'react';import {createRoot} from 'react-dom/client';import '/src/app/globals.css';
 import {PlacardPlayerShell} from '/src/components/placard/PlacardPlayerShell';
 import {createKqBusinessPreview,KQ_GAME_DAY_MS as day,KQ_GAME_MONTH_MS as month} from '/src/lib/kanab-quest-business';
 import {createKqStaffState,projectKqStaffSnapshot} from '/src/lib/kanab-quest-staff';
 import {quoteKqEnergy} from '/src/lib/kanab-quest-energy';
 import {getKqBankLimitCents,getKqBankTerms,isKqBankSnapshot,parseKqBankCommand,KQ_BANK_TIERS,KQ_BANK_MIN_CENTS} from '/src/lib/kanab-quest-bank';
 import {isKqCryptoSnapshot,isKqCryptoOrder,isKqCryptoTrade,parseKqCryptoAction} from '/src/lib/kanab-quest-crypto';
 const now=Date.now(),origin=now-40*day,from=origin+month,iso=n=>new Date(n).toISOString();
 const initial={cash:200000,vat_reserve:0,savings:30000,equipment:45000,website:100000,opening_equity:-375000};
 const opening={...initial,cash:230000,revenue_shop:-40000,expense_energy:10000};
 const descriptions=[['sale',{cash:120000,vat_reserve:24000,vat_payable:-24000,revenue_online:-120000}],['sale',{cash:60000,vat_reserve:12000,vat_payable:-12000,revenue_shop:-60000}],['lab-issued',{expense_lab:9000,lab_payable:-9000}],['energy-issued',{expense_energy:4000,energy_payable:-4000}],['domicile-paid',{cash:-5000,prepaid:5000}],['advertising-started',{cash:-15000,prepaid:15000}],['shop-renewed',{cash:-10000,prepaid:10000}],['prepaid-release',{prepaid:-10000,expense_advertising:5000,expense_hosting:4000,expense_domiciliation:1000}],['equipment-upgrade',{cash:-25000,equipment:25000}],['lab-paid',{cash:-4500,lab_payable:4500}],['depreciation',{expense_depreciation:1800,equipment:-800,website:-1000}],['stock-valuation',{stock:6000,stock_variation:-6000}],...Array.from({length:22},()=>['interest',{cash:100,revenue_interest:-100}])];
 const entries=descriptions.map(([kind,amounts],i)=>({id:'entry-'+i,kind,reference:'fixture:'+kind+':'+i,occurredAt:iso(from+Math.floor(i/4)*day+1000),postings:Object.entries(amounts).map(([account,deltaCents])=>({account,deltaCents}))}));
 const closing={...opening};for(const entry of entries)for(const p of entry.postings)closing[p.account]=(closing[p.account]??0)+p.deltaCents;
 let running=opening.cash;const series=Array.from({length:10},(_,i)=>{const items=entries.filter(e=>Date.parse(e.occurredAt)>=from+i*day&&Date.parse(e.occurredAt)<from+(i+1)*day);let inflows=0,outflows=0,revenue=0,expense=0;for(const item of items)for(const p of item.postings){if(p.account==='cash'){inflows+=Math.max(0,p.deltaCents);outflows+=Math.max(0,-p.deltaCents);}if(p.account.startsWith('revenue_'))revenue-=p.deltaCents;if(p.account.startsWith('expense_')||p.account==='stock_variation')expense+=p.deltaCents;}const start=running;running+=inflows-outflows;return{from:iso(from+i*day),to:iso(from+(i+1)*day),cashOpeningCents:start,cashClosingCents:running,inflowsCents:inflows,outflowsCents:outflows,revenueCents:revenue,expenseCents:expense};});
 const checks={walletCashCents:closing.cash,vatReserveCents:closing.vat_reserve,savingsCents:closing.savings,labDebtCents:-closing.lab_payable,energyDebtCents:-closing.energy_payable,vatDebtCents:-closing.vat_payable,loanDebtCents:0,cryptoCostCents:0};
 const business=createKqBusinessPreview(now);business.suppliers={outstandingCents:0,overdueCents:0,invoices:[]};business.startedAt=iso(origin);business.shop={name:'Les Fleurs des Embruns',createdAt:iso(now-day),paidUntil:iso(now+month),active:true,renew:true};business.vat.reservedCents=checks.vatReserveCents;business.lab={outstandingCents:checks.labDebtCents,overdueCents:1500,invoices:[{id:'analysis-overdue',runId:'culture-old',issuedAt:iso(now-month-day),dueAt:iso(now-day),amountCents:4500,remainingCents:1500},{id:'analysis',runId:'culture',issuedAt:iso(now),dueAt:iso(now+month),amountCents:4500,remainingCents:3000}]};
 const commerce={business,cashCents:checks.walletCashCents,reputation:312,clients:8,shopPartners:2,computerOwned:true,internetRenew:false,revision:1,campaign:null,rawLots:[],stocks:[],receipts:[],marketVolumes:{},ownVolumes:{},routeSales:{},electricityOutstandingCents:checks.energyDebtCents};
 const energy={cashCents:commerce.cashCents,outstandingCents:4000,invoiceCount:2,bestGramsPerKwh:null,invoices:[{runId:'energy-unpaid',createdAt:iso(now-day),totalCents:5000,remainingCents:4000,harvestGrams:100,quote:quoteKqEnergy([])},{runId:'energy-paid',createdAt:iso(now-2*day),totalCents:1800,remainingCents:0,harvestGrams:100,quote:quoteKqEnergy([])}],quotes:{}};
 if(${outlookOnly}){closing.staff_payable=-12000;closing.expense_other=12000;checks.staffDebtCents=12000;commerce.gameClockCutoverAt=iso(origin);business.lab.invoices[1].dueAt=iso(now+9600000);}
 const savings={cashCents:commerce.cashCents,balanceCents:30000,interestCreditedCents:0,nextInterestAt:iso(now+86400000),ratePercent:5,periodHours:24,maxBalanceCents:2000000000,replayed:false};
 const params=new URLSearchParams(location.search),marketId='11111111-1111-4111-8111-111111111111',loanId='22222222-2222-4222-8222-222222222222';
 const requestedBankReputation=Number(params.get('bank-reputation'));
 const bankReputation=params.has('low-reputation')?90:params.has('high-reputation')?KQ_BANK_TIERS.at(-1).reputation:params.has('bank-reputation')&&Number.isSafeInteger(requestedBankReputation)&&requestedBankReputation>=0?requestedBankReputation:312,bankTier=KQ_BANK_TIERS.filter(tier=>bankReputation>=tier.reputation).at(-1)??KQ_BANK_TIERS[0];
 const offer={quoteId:marketId,minCents:KQ_BANK_MIN_CENTS,maxCents:params.has('legacy-bank')?500000:getKqBankLimitCents(bankReputation),rateBps:700-bankTier.discountBps,termDays:35,expiresAt:iso(now+86400000)};
 window.__bankAudit={offer,topTier:KQ_BANK_TIERS.at(-1),terms:offer.maxCents>=offer.minCents?getKqBankTerms(offer.maxCents,offer.rateBps):null};
 const bank={version:1,serverNow:iso(now),cashCents:commerce.cashCents,reputation:bankReputation,eligibleAt:iso(now-86400000),market:{id:marketId,scenario:'inflation',rateBps:700,changeBps:50,startsAt:iso(now-3600000),expiresAt:offer.expiresAt},offer:bankReputation<KQ_BANK_TIERS[0].reputation?null:offer,blockedReason:bankReputation<KQ_BANK_TIERS[0].reputation?'reputation':null,loan:null,history:[],autoPaidCents:0,replayed:false};
 const cryptoMarket={version:1,serverNow:iso(now),marketStatus:params.has('crypto-unavailable')?'unavailable':params.has('crypto-stale')?'stale':'live',updatedAt:iso(now),cashCents:commerce.cashCents,assets:Array.from({length:100},(_,index)=>({id:index+1,rank:index+1,name:index===0?'Bitcoin':index===1?'Ethereum':'Crypto fixture '+(index+1),symbol:index===0?'BTC':index===1?'ETH':'T'+(index+1),priceEur:index===0?'50000':index===1?'2500':'10',change24h:index%2===0?2.5:-1.25,quotedAt:iso(params.has('crypto-stale')?now-172800000:now),inTop100:true})),positions:params.has('crypto-stale')?[{assetId:1,quantity:'0.002',costBasisCents:10000,valueCents:10000}]:[],recentTrades:[]};
 if(params.has('crypto-retry')){cryptoMarket.marketStatus='stale';cryptoMarket.refresh={refreshing:false,nextAttemptAt:iso(now+6000),lastFailureCode:'rate_limited'};cryptoMarket.positions=[{assetId:1,quantity:'0.002',costBasisCents:10000,valueCents:10000}];for(const asset of cryptoMarket.assets)if(asset.id!==2)asset.quotedAt=iso(now-172800000);}
 window.__refreshCryptoQuotes=()=>{cryptoMarket.marketStatus='live';cryptoMarket.updatedAt=iso(Date.now());for(const asset of cryptoMarket.assets)asset.quotedAt=cryptoMarket.updatedAt;if(cryptoMarket.refresh)cryptoMarket.refresh={refreshing:false,nextAttemptAt:null,lastFailureCode:null};};
 window.__cryptoRefreshAudit=[];
 const orders=new Map();
 const validated=(value,predicate,label)=>{if(!predicate(value))throw new Error('Invalid '+label+' audit fixture');return new Response(JSON.stringify(value));};
 const setCash=value=>{commerce.cashCents=value;energy.cashCents=value;savings.cashCents=value;bank.cashCents=value;cryptoMarket.cashCents=value;};
 window.__actions=[];window.__cryptoReads=0;window.__energyBroken=false;window.__savingsBroken=false;
 if(new URLSearchParams(location.search).has('poor'))setCash(1000);
 window.__financeRequests=[];window.__broken=new URLSearchParams(location.search).has('broken');
 const assertEnergy=body=>{if(body.expectedCents!==energy.outstandingCents)throw new Error('Unexpected energy payment');};const realFetch=window.fetch.bind(window);window.fetch=async(url,init={})=>{
  if(${outlookOnly}&&String(url).startsWith('/api/arena/placard/staff')){const state=createKqStaffState(iso(now));state.payroll=[{id:'pay-due',employeeId:'ancienne',dueAt:iso(now),grossCents:9000,employerCents:3000,indemnityCents:0,totalCents:12000,paidCents:0}];return new Response(JSON.stringify(projectKqStaffSnapshot({revision:0,serverNow:iso(now),state,cashCents:commerce.cashCents,context:{businessStartedAt:iso(origin),reputation:0,instagramFollowers:0,shopPartners:0,activeRuns:[],processingBatches:[],supplierInvoices:[],trimLots:[]}})));}
  if(String(url).startsWith('/api/arena/placard/treasury')){window.__financeRequests.push(String(url));if(window.__broken)return new Response(JSON.stringify({cashCents:123}));const params=new URL(String(url),location.origin).searchParams,period=params.get('period')??'current',offset=Number(params.get('offset')??0),limit=25;const previous=period==='previous',fresh=new URLSearchParams(location.search).has('fresh');const periods=previous?{key:period,from:iso(origin),to:iso(fresh?origin:from)}:{key:period,from:iso(period==='all'?origin:from),to:iso(now)};return new Response(JSON.stringify({version:1,unclassified:new URLSearchParams(location.search).has('unclassified')?{transactions:2,netCents:0,absoluteCents:20000}:undefined,serverNow:iso(now),startedAt:iso(origin),businessStartedAt:iso(origin),gameClockCutoverAt:commerce.gameClockCutoverAt,period:periods,openingBalances:period==='current'?opening:initial,closingBalances:previous?(fresh?initial:opening):closing,series:previous&&fresh?[]:previous?[{from:iso(origin),to:iso(from),cashOpeningCents:initial.cash,cashClosingCents:opening.cash,inflowsCents:40000,outflowsCents:10000,revenueCents:40000,expenseCents:10000}]:period==='all'?[{from:iso(origin),to:iso(from),cashOpeningCents:initial.cash,cashClosingCents:opening.cash,inflowsCents:40000,outflowsCents:10000,revenueCents:40000,expenseCents:10000},{from:iso(from),to:iso(now),cashOpeningCents:opening.cash,cashClosingCents:closing.cash,inflowsCents:series.reduce((sum,p)=>sum+p.inflowsCents,0),outflowsCents:series.reduce((sum,p)=>sum+p.outflowsCents,0),revenueCents:series.reduce((sum,p)=>sum+p.revenueCents,0),expenseCents:series.reduce((sum,p)=>sum+p.expenseCents,0)}]:series,journal:{items:previous?[]:entries.toReversed().slice(offset,offset+limit),total:previous?0:entries.length,offset,limit},checks}));}
  if(String(url).startsWith('/api/arena/placard/commerce')){if(init.method==='POST'){const body=JSON.parse(init.body);window.__actions.push(body);if(body.action==='pay-lab'){const invoice=business.lab.invoices.find(i=>i.id===body.invoiceId);commerce.cashCents-=invoice.remainingCents;business.lab.outstandingCents-=invoice.remainingCents;if(Date.parse(invoice.dueAt)<now)business.lab.overdueCents-=invoice.remainingCents;invoice.remainingCents=0;}return new Response(JSON.stringify({cashAfterCents:commerce.cashCents}));}return new Response(JSON.stringify(commerce));}
  if(String(url).startsWith('/api/arena/placard/energy')){if(window.__energyBroken)return new Response('{}',{status:503});if(init.method==='POST'){const body=JSON.parse(init.body);window.__actions.push(body);assertEnergy(body);energy.cashCents-=energy.outstandingCents;commerce.cashCents=energy.cashCents;commerce.electricityOutstandingCents=0;energy.outstandingCents=0;for(const invoice of energy.invoices)invoice.remainingCents=0;return new Response(JSON.stringify({paidCents:body.expectedCents,cashAfterCents:commerce.cashCents}));}return new Response(JSON.stringify(energy));}
  if(String(url).startsWith('/api/arena/chanvrier/savings')){if(window.__savingsBroken)return new Response('{}',{status:503});if(init.method==='POST'){const body=JSON.parse(init.body);window.__actions.push(body);const delta=body.action==='deposit'?body.amountCents:-body.amountCents;savings.balanceCents+=delta;savings.cashCents-=delta;commerce.cashCents=savings.cashCents;}return new Response(JSON.stringify(savings));}
  if(String(url).startsWith('/api/arena/placard/bank')){if(window.__bankBroken)return new Response('{}',{status:503});if(init.method==='POST'){
   const body=parseKqBankCommand(JSON.parse(init.body));if(!body)throw new Error('Invalid bank command');window.__actions.push(body);
   if(body.action==='borrow'){if(!bank.offer||body.quoteId!==bank.offer.quoteId||body.expectedRateBps!==bank.offer.rateBps||body.amountCents<bank.offer.minCents||body.amountCents>bank.offer.maxCents)throw new Error('Unexpected bank offer');const terms=getKqBankTerms(body.amountCents,body.expectedRateBps);bank.loan={id:loanId,principalCents:body.amountCents,interestCents:terms.interestCents,totalCents:terms.totalCents,paidCents:0,remainingCents:terms.totalCents,rateBps:body.expectedRateBps,acceptedAt:iso(now),dueAt:iso(now+35*86400000),paidAt:null,overdueCents:0,schedule:terms.installments.map((amountCents,i)=>({at:iso(now+(i+1)*120*3600000),amountCents,paidCents:0}))};bank.offer=null;bank.blockedReason='active';setCash(commerce.cashCents+body.amountCents);}
   else{if(body.loanId!==bank.loan?.id||body.amountCents!==bank.loan.remainingCents)throw new Error('Unexpected loan repayment');setCash(commerce.cashCents-body.amountCents);bank.history=[{...bank.loan,paidCents:bank.loan.totalCents,remainingCents:0,paidAt:iso(now),schedule:bank.loan.schedule.map(item=>({...item,paidCents:item.amountCents}))}];bank.loan=null;bank.blockedReason=null;bank.offer=offer;}
  }return validated(bank,isKqBankSnapshot,'bank');}
  if(String(url).startsWith('/api/arena/placard/crypto')){if(window.__cryptoBroken)return new Response('{}',{status:503});if(init.method!=='POST'){window.__cryptoReads++;if(window.__holdCryptoRead){window.__holdCryptoRead=false;await new Promise(resolve=>{window.__releaseCryptoRead=resolve;});}if(params.has('crypto-retry')){if(window.__cryptoReads===1)cryptoMarket.refresh.nextAttemptAt=iso(Date.now()+6000);else if(cryptoMarket.refresh.refreshing)window.__refreshCryptoQuotes();else if(Date.now()>=Date.parse(cryptoMarket.refresh.nextAttemptAt))cryptoMarket.refresh={refreshing:true,nextAttemptAt:null,lastFailureCode:null};window.__cryptoRefreshAudit.push({at:Date.now(),marketStatus:cryptoMarket.marketStatus,refresh:{...cryptoMarket.refresh}});}cryptoMarket.serverNow=iso(Date.now());return validated(cryptoMarket,isKqCryptoSnapshot,'crypto snapshot');}
   const body=parseKqCryptoAction(JSON.parse(init.body));window.__actions.push(body);
   if(window.__holdCryptoAction===body.action)await new Promise(resolve=>{window.__releaseCryptoRequest=resolve;});
   if(body.action==='preview'&&window.__cryptoPreviewError)return new Response(JSON.stringify({error:'Le cours a changé. Prépare une nouvelle offre.'}),{status:409});
   if(body.action==='preview'){const asset=cryptoMarket.assets.find(a=>a.id===body.assetId);if(!asset)throw new Error('Unknown crypto asset');const quantity=body.side==='buy'?String(body.amountCents/100/Number(asset.priceEur)):body.quantity;const amountCents=body.side==='buy'?body.amountCents:Math.floor(Number(quantity)*Number(asset.priceEur)*100);const order={orderId:crypto.randomUUID(),assetId:body.assetId,side:body.side,quantity,priceEur:asset.priceEur,amountCents,expiresAt:iso(Date.now()+60000),quotedAt:asset.quotedAt};orders.set(order.orderId,order);return validated(order,isKqCryptoOrder,'crypto order');}
   const replay=cryptoMarket.recentTrades.find(trade=>trade.orderId===body.orderId);if(replay)return new Response(JSON.stringify({trade:replay,replayed:true}));
   const order=orders.get(body.orderId);if(!order)throw new Error('Unknown crypto order');let costBasisCents=order.amountCents;const position=cryptoMarket.positions.find(p=>p.assetId===order.assetId);
   if(order.side==='buy'){setCash(commerce.cashCents-order.amountCents);if(position){position.quantity=String(Number(position.quantity)+Number(order.quantity));position.costBasisCents+=order.amountCents;position.valueCents+=order.amountCents;}else cryptoMarket.positions.push({assetId:order.assetId,quantity:order.quantity,costBasisCents:order.amountCents,valueCents:order.amountCents});}
   else{if(!position||Number(order.quantity)>Number(position.quantity))throw new Error('Oversold crypto');costBasisCents=Math.round(position.costBasisCents*Number(order.quantity)/Number(position.quantity));setCash(commerce.cashCents+order.amountCents);if(position.quantity===order.quantity)cryptoMarket.positions=cryptoMarket.positions.filter(p=>p!==position);else{position.quantity=String(Number(position.quantity)-Number(order.quantity));position.costBasisCents-=costBasisCents;position.valueCents-=order.amountCents;}}
   const trade={orderId:order.orderId,assetId:order.assetId,side:order.side,quantity:order.quantity,priceEur:order.priceEur,amountCents:order.amountCents,costBasisCents,realizedPnlCents:order.side==='buy'?0:order.amountCents-costBasisCents,cashAfterCents:commerce.cashCents,createdAt:iso(Date.now())};if(!isKqCryptoTrade(trade))throw new Error('Invalid crypto trade fixture');cryptoMarket.recentTrades.unshift(trade);if(window.__cryptoConfirmResponseLost){window.__cryptoConfirmResponseLost=false;return new Response(JSON.stringify({error:'Confirmation non reçue. Vérifie cet ordre.'}),{status:503});}return new Response(JSON.stringify({trade,replayed:false}));}
  if(String(url).startsWith('/api/arena/placard/equipment'))return new Response(JSON.stringify({activeRun:false,readyLotCount:0,availableFlowerCount:0,productionUnits:1,ownedCodes:[],cashCents:commerce.cashCents}));
  if(String(url).startsWith('/api/arena/chanvrier'))return new Response(JSON.stringify({profile:{strength:params.has('non-treasurer')?'green-thumb':'treasurer'}}));
  if(String(url).startsWith('/api/'))return new Response('{}');return realFetch(url,init);
 };
 createRoot(document.getElementById('root')).render(React.createElement(PlacardPlayerShell,{draftOwnerId:'treasury-audit-player'}));`,
 './KqPlacardHud':`export function KqPlacardHud(){return null;}`,
 'next/image':`import React from 'react';export default function Image({src,fill,priority,preload,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return React.createElement('img',{...props,src,style:{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}});}`,
 'next/link':`import React from 'react';export const useLinkStatus=()=>({pending:false});export default function Link({prefetch,scroll,replace,onNavigate,...props}){return React.createElement('a',props);}`,
 'next/dynamic':`import React from 'react';export default function dynamic(loader,options={}){const Component=React.lazy(()=>loader().then(module=>({default:module.default??module})));return props=>React.createElement(React.Suspense,{fallback:options.loading?React.createElement(options.loading):null},React.createElement(Component,props));}`,
 'next/navigation':`export const useRouter=()=>({push:()=>{},replace:()=>{},refresh:()=>{}});export const usePathname=()=>'/arene/placard';export const useSearchParams=()=>new URLSearchParams(location.search);`,
};
const browserDependencies = ['react', 'react/jsx-dev-runtime', 'gsap', '@vercel/analytics/react', 'cannon-es', 'react/jsx-runtime', 'react-dom', 'react-dom/client', 'lucide-react', 'three', '@react-three/fiber',
 'three/addons/controls/OrbitControls.js', 'three/addons/utils/BufferGeometryUtils.js', 'three/addons/geometries/RoundedBoxGeometry.js'];
const server=await createServer({root,cacheDir:resolve(output,'vite-cache'),optimizeDeps:{...(outlookOnly?{noDiscovery:true}:{}),include:browserDependencies},configFile:false,envDir:false,publicDir:resolve(root,'public'),esbuild:{jsx:'automatic'},resolve:{alias:{'@':resolve(root,'src')},dedupe:['react','react-dom','three']},css:{postcss:{plugins:[tailwindcss({base:root})]}},plugins:[{name:'treasury-audit',enforce:'pre',resolveId(id){if(id in modules)return '\0'+id;},load(id){if(id.startsWith('\0'))return modules[id.slice(1)];},configureServer(vite){vite.middlewares.use((req,res,next)=>{if(!['/', '/arene/placard'].includes(req.url?.split('?')[0]))return next();res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Placard Treasury</title><link rel="icon" href="data:,"><style>@font-face{font-family:AuditDisplay;src:url(/src/app/fonts/BarlowCondensed-Latin-Bold.woff2);font-weight:700}@font-face{font-family:AuditDisplay;src:url(/src/app/fonts/BarlowCondensed-Latin-Black.woff2);font-weight:900}@font-face{font-family:AuditBody;src:url(/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2);font-weight:300 700}:root{--font-display:AuditDisplay;--font-body:AuditBody;--font-sans:AuditBody}body{margin:0;background:#003f30;font-family:var(--font-body)}</style><div id="root"></div><script type="module" src="/@id/__x00__treasury-entry"></script></html>');});}}],server:{host:'127.0.0.1',port:3218,strictPort:true,hmr:false,watch:null}});
let browser;const errors=[],results=[];
try{
 await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,userDataDir:resolve(output,'chrome-profile'),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
 const page=await browser.newPage(); if (outlookOnly) await page.setCacheEnabled(false);page.setDefaultNavigationTimeout(60000);page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push([message.text(),message.location().url].filter(Boolean).join(' '));});await page.setRequestInterception(true);page.on('request',request=>{const url=new URL(request.url());if(url.hostname==='s2.coinmarketcap.com'&&/^\/static\/img\/coins\/64x64\/[1-9]\d*\.png$/.test(url.pathname)){logoRequests.add(url.pathname);void request.respond({status:200,contentType:'image/png',body:logoFixture});}else if(url.protocol==='data:'||(url.hostname==='127.0.0.1'&&url.port==='3218'))void request.continue();else void request.abort();});
 const click=async text=>{const handle=await page.evaluateHandle(t=>[...document.querySelectorAll('button')].find(el=>el.textContent.trim().startsWith(t)),text);const button=handle.asElement();assert(button,'Missing button '+text);await button.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await button.click();};
 const clickSelector=async selector=>{if(selector==='[aria-label="Navigation de Kanab Quest"] button'&&page.viewport().width<=1000)selector='[aria-label="Accès rapides de Kanab Quest"] button';await page.waitForSelector(selector);await page.$eval(selector,el=>el.scrollIntoView({block:'center',behavior:'instant'}));if(selector.startsWith('[data-map-building=')){const hit=await page.$eval(selector,el=>{const [x,y]=el.dataset.mapHitPoint.split(',').map(Number),rect=document.querySelector('#placard-map-viewport img').getBoundingClientRect();return{x:rect.left+rect.width*x/100,y:rect.top+rect.height*y/100};});await page.mouse.click(hit.x,hit.y);}else await page.click(selector);};
 const fill=async(selector,value)=>{await clickSelector(selector);await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.keyboard.type(value);};
 const text=()=>page.evaluate(()=>document.body.innerText.replace(/\s+/g,' '));
 const noOverflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'Page has no horizontal overflow');
 const shot=async name=>{await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await page.evaluate(async()=>{await Promise.allSettled(document.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished));});await page.screenshot({path:resolve(output,name+'.png'),fullPage:true});};
 const selectTab=async id=>{if(id==='invoices'){await clickSelector('[data-guide-invoices-tab]');}else{if(!await page.$('#treasury-dossier'))await clickSelector('[data-sylvain-target=accounts-open]');await page.select('#treasury-dossier',id);}await page.waitForSelector('#treasury-panel-'+id);if(id==='overview'){await page.waitForSelector('[data-treasury-details], #treasury-panel-overview [role="alert"]',{timeout:24000});if(await page.$('[data-treasury-details]'))await page.$eval('[data-treasury-details]',e=>{if(!e.open)e.open=true;});}};
 const assertBankSeparated = async () => {
  assert.equal(await page.$('[data-staff-accounting], #treasury-dossier, [data-guide-invoices-tab]'), null);
  await assertBankService(page, 'loans');
 };
 const bankRoom = '[data-building-room="bank"]';
 const selectFromMenu = async destination => {
  if (await page.$('[data-placard-view="treasury"]')) {
   await clickSelector(bankReturnLink);
   await page.waitForSelector(bankRoom, {visible:true});
  }
  await clickSelector('[aria-label="Ouvrir le menu du quartier"]');
  await clickSelector(`dialog[open] [data-placard-nav="${destination}"]`);
 };
 const selectDesk = async id => {
  if (!await page.$(bankRoom)) await clickSelector(bankReturnLink);
  const object = id === 'loans' ? 'bank' : id;
  const target = `${bankRoom} a[data-building-object="${object}"]`;
  await page.waitForSelector(target, {visible:true});
  await page.focus(target);
  await page.keyboard.press('Enter');
  await assertBankService(page, id);
  assert.equal(new URL(page.url()).searchParams.get('section'), id);
 };
 const selectFinanceDestination = async destination => {
  const bank = destination === 'bank';
  const financeReads = await page.evaluate(() => window.__financeRequests.length);
  await selectFromMenu(bank ? 'treasury' : 'staff');
  if (bank) {
   await page.waitForSelector(bankRoom, {visible:true});
   await selectDesk('loans');
  } else await clickSelector('[data-staff-department="accounting"]');
  await page.waitForSelector(bank ? '#bank-panel-loans' : '#treasury-panel-invoices');
  const params = new URL(page.url()).searchParams;
  assert.equal(params.get('view'), bank ? 'treasury' : 'staff');
  assert.equal(params.get('section'), bank ? 'loans' : 'accounting');
  if (bank) {
   await assertBankSeparated();
   assert.equal(await page.evaluate(() => window.__financeRequests.length), financeReads, 'Entering the bank does not fetch accounting data');
  }
 };
 const assertCryptoLogo=async(container,id)=>{
  const selector=container+' [data-crypto-logo="'+id+'"]';await page.waitForSelector(selector+' img');
  await page.waitForFunction(selector=>{const image=document.querySelector(selector+' img');return image?.complete&&image.naturalWidth>0;},{},selector);
  const logo=await page.$eval(selector,element=>{const r=element.getBoundingClientRect(),style=getComputedStyle(element);return{width:r.width,height:r.height,display:style.display,visibility:style.visibility,ariaHidden:element.getAttribute('aria-hidden'),src:element.querySelector('img').getAttribute('src')};});
  assert(logo.width>=24&&logo.height>=24&&logo.display!=='none'&&logo.visibility==='visible','Crypto logo stays visible on every screen size');assert.equal(logo.ariaHidden,'true');assert.equal(logo.src,'https://s2.coinmarketcap.com/static/img/coins/64x64/'+id+'.png');
 };
 const viewportShot=async name=>{await page.evaluate(async()=>{await Promise.allSettled(document.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished));});await page.screenshot({path:resolve(output,name+'.png'),fullPage:false});};
 const assertCryptoModal=async expectedScroll=>{
  await page.waitForSelector('#crypto-order-dialog[open]');
  const modal=await page.$eval('#crypto-order-dialog',dialog=>{const r=dialog.getBoundingClientRect();return{modal:dialog.matches(':modal'),labelledBy:dialog.getAttribute('aria-labelledby'),left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,viewportWidth:innerWidth,viewportHeight:innerHeight,scrollY,overflow:dialog.scrollWidth>dialog.clientWidth+1};});
  assert.equal(modal.modal,true,'Crypto order uses the modal top layer');assert.equal(modal.labelledBy,'crypto-order-title');
  assert(modal.left>=0&&modal.top>=0&&modal.right<=modal.viewportWidth+1&&modal.bottom<=modal.viewportHeight+1,'Crypto order fits the viewport');
  assert(Math.abs(modal.left+modal.width/2-modal.viewportWidth/2)<=3,'Crypto order is horizontally centered');
  assert(Math.abs(modal.top+modal.height/2-modal.viewportHeight/2)<=3,'Crypto order is vertically centered');
  assert(Math.abs(modal.scrollY-expectedScroll)<=1,'Opening/preparing an order keeps the page scroll position: '+JSON.stringify({expectedScroll,actualScroll:modal.scrollY}));assert.equal(modal.overflow,false,'Crypto order has no horizontal overflow');
  await page.$eval(bankReturnLink,link=>link.focus());assert.equal(await page.$eval(bankReturnLink,link=>document.activeElement===link),false,'Background cannot receive focus while modal is open');assert.equal(await page.evaluate(()=>document.getElementById('crypto-order-dialog').contains(document.activeElement)),true,'Focus stays in the modal after its current step renders');
 };
 const openCrypto=async selector=>{
  await page.$eval(selector,button=>button.scrollIntoView({block:'center',behavior:'instant'}));const before=await page.$eval(selector,button=>({y:scrollY,height:document.documentElement.scrollHeight,viewport:document.documentElement.clientHeight,buttonTop:button.getBoundingClientRect().top}));const y=before.y;await page.click(selector);await page.waitForSelector('#crypto-order-dialog[open]');const after=await page.$eval(selector,button=>({y:scrollY,height:document.documentElement.scrollHeight,viewport:document.documentElement.clientHeight,buttonTop:button.getBoundingClientRect().top}));if(Math.abs(before.y-after.y)>1)console.error('Crypto order scroll diagnostic:',{selector,before,after});await assertCryptoModal(y);
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'crypto-order-amount','Amount is focused on opening');const assetId=await page.$eval('#crypto-order-dialog [data-crypto-logo]',logo=>Number(logo.dataset.cryptoLogo));await assertCryptoLogo('#crypto-order-dialog',assetId);const resumed=await page.evaluate(()=>{const before=window.__cryptoReads;window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'));return{before,after:window.__cryptoReads};});assert.equal(resumed.after,resumed.before,'Window resume does not refresh quotes during an open order');return y;
 };
 const assertCryptoClosed=async(selector,y)=>{await page.waitForSelector('#crypto-order-dialog',{hidden:true});assert.equal(await page.$eval(selector,button=>document.activeElement===button),true,'Closing returns focus to the originating trade button');assert(Math.abs(await page.evaluate(()=>scrollY)-y)<=1,'Closing keeps the page scroll position');};
 const assertCryptoFocusTrap=async()=>{for(let i=0;i<12;i++){if(i>=6)await page.keyboard.down('Shift');await page.keyboard.press('Tab');if(i>=6)await page.keyboard.up('Shift');const focus=await page.evaluate(()=>({inside:document.getElementById('crypto-order-dialog').contains(document.activeElement),tag:document.activeElement?.tagName,id:document.activeElement?.id,text:document.activeElement?.textContent?.slice(0,60)}));assert.equal(focus.inside,true,'Keyboard focus stays inside crypto order: '+JSON.stringify({step:i,...focus}));}};

 const auditCryptoAutomaticRecovery=async()=>{
  await page.emulateTimezone('America/New_York');
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await page.goto('http://127.0.0.1:3218/?view=treasury&pole=bank&section=crypto&crypto-retry=1',{waitUntil:'domcontentloaded'});await assertBankService(page,'crypto');await page.waitForSelector('[aria-label="Acheter Bitcoin"]');
  const marketText=await page.$eval('[data-testid="crypto-market"]',element=>element.textContent);assert(marketText.includes('Relevé chaque jour à 19 h (heure de Paris)'),'The daily Paris schedule is displayed');assert(/Prochain relevé le \d{2}\/\d{2}.*19:00/.test(marketText),'The next daily collection stays at 19:00 Paris in a foreign browser timezone');
  const pause=await page.$eval('[data-testid="crypto-market"] [role="status"]',element=>element.textContent);const deadline=await page.evaluate(()=>new Date(window.__cryptoRefreshAudit[0].refresh.nextAttemptAt).toLocaleString('fr-FR',{timeZone:'Europe/Paris',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}));assert(pause.includes('Le fournisseur demande une pause.'),'Rate limiting has a clear explanation');assert(pause.includes('Nouvelle tentative automatique le '+deadline),'The next automatic attempt is displayed');assert(pause.includes('reprendront automatiquement'),'The recovery message explains automatic trade resumption');
  assert.equal(await page.$eval('[aria-label="Acheter Bitcoin"]',button=>button.disabled),true,'Stale Bitcoin cannot be bought during a supplier pause');assert.equal(await page.$eval('[aria-label="Acheter Ethereum"]',button=>button.disabled),false,'A still-fresh asset remains tradable while another asset is stale');await clickSelector('#crypto-portfolio-tab');await page.waitForSelector('[aria-label="Vendre Bitcoin"]');assert.equal(await page.$eval('[aria-label="Vendre Bitcoin"]',button=>button.disabled),true,'Stale Bitcoin cannot be sold during a supplier pause');await noOverflow();await shot('crypto-rate-limited-390');
  await page.waitForFunction(()=>document.querySelector('[data-testid="crypto-market"] [role="status"]')?.textContent.includes('Actualisation des cours en cours.'),{timeout:15000});assert.equal(await page.$eval('[aria-label="Vendre Bitcoin"]',button=>button.disabled),true,'An unfinished refresh does not enable stale sales');
  await page.waitForFunction(()=>document.querySelector('[data-testid="crypto-market"]')?.textContent.includes('Cours disponibles'),{timeout:10000});await page.waitForFunction(()=>!document.querySelector('[aria-label="Vendre Bitcoin"]').disabled);assert.equal(await page.$('[data-testid="crypto-market"] [role="status"]'),null,'Successful recovery clears the previous provider pause');
  const reads=await page.evaluate(()=>window.__cryptoRefreshAudit);assert.equal(reads.length,3,'Recovery uses the announced retry and one follow-up without manual refresh');assert(reads[1].at>=Date.parse(reads[0].refresh.nextAttemptAt),'The provider pause is respected');assert(reads[2].at-reads[1].at>=4900,'An active refresh is rechecked after five seconds');assert.equal(reads[2].marketStatus,'live');assert.deepEqual(reads[2].refresh,{refreshing:false,nextAttemptAt:null,lastFailureCode:null});
  const saleY=await openCrypto('[aria-label="Vendre Bitcoin"]');await page.keyboard.press('Escape');await assertCryptoClosed('[aria-label="Vendre Bitcoin"]',saleY);await clickSelector('#crypto-market-tab');await page.waitForFunction(()=>!document.querySelector('[aria-label="Acheter Bitcoin"]').disabled);assert.equal(await page.$$eval('#crypto-market-list button[aria-label^="Acheter "]',buttons=>buttons.every(button=>!button.disabled)),true,'All fresh quotes restore buying');const buyY=await openCrypto('[aria-label="Acheter Bitcoin"]');await page.keyboard.press('Escape');await assertCryptoClosed('[aria-label="Acheter Bitcoin"]',buyY);await noOverflow();await shot('crypto-automatic-recovery-390');
  await page.emulateTimezone('');
  return{dailyParisSchedule:true,rateLimitMessage:true,nextAttemptVisible:true,freshAssetTradeAllowed:true,automaticRetry:true,refreshingPoll:true,buyingAndSellingRestored:true,reads:reads.length};
 };
 const auditNavigation=async()=>{
  for(const width of [320,390,1440]){
   await page.setViewport({width,height:width<700?844:1000,isMobile:width<700,hasTouch:width<700});
   await page.goto('http://127.0.0.1:3218/?view=treasury&pole=bank',{waitUntil:'networkidle0'});await page.waitForSelector('#bank-panel-loans');
   await assertBankSeparated();assert.deepEqual(await page.evaluate(()=>window.__financeRequests),[],'Opening the bank directly does not request the accounting API');await noOverflow();await shot('bank-separated-'+width);
   await selectFinanceDestination('accounting');await page.waitForSelector('[aria-label="Factures à régler"]');
   assert.equal(await page.$eval('[data-placard-view="staff"] #placard-content > header h1',title=>title.textContent),'Équipe');assert.equal(await page.$$eval('[id^="treasury-pole-"]',tabs=>tabs.length),0,'Office has no internal shortcut to the bank');assert.equal(await page.$('#bank-panel-loans'),null);await noOverflow();await shot('office-separated-'+width);
   await selectFinanceDestination('bank');
   await selectFromMenu('market');await page.waitForSelector('[data-placard-view="market"]');await page.waitForSelector('[aria-label="Mon commerce"]');
   assert((await page.$eval('[aria-label="Mon commerce"] [aria-selected="true"]',tab=>tab.textContent)).includes('Demandes du moment'));assert.equal(await page.$('#kq-business-management'),null);
   assert.equal(await page.$$eval('[aria-label="Mon commerce"] [role="tab"]',tabs=>tabs.length),4,'Market has separate demand, sales, tracking and management tabs');
   await page.focus('[role="tab"][id$="-sales-tab"]');await page.keyboard.press('ArrowRight');await page.waitForSelector('[data-screen="dashboard"]');assert.equal(new URL(page.url()).searchParams.get('section'),'dashboard');
   assert.equal(await page.$eval('[role="tab"][id$="-dashboard-tab"]',tab=>tab.getAttribute('aria-selected')),'true');assert.equal(await page.evaluate(()=>document.activeElement?.id.endsWith('-dashboard-tab')),true,'Arrow navigation keeps focus on the selected tab: '+JSON.stringify(await page.evaluate(()=>({tag:document.activeElement?.tagName,id:document.activeElement?.id,text:document.activeElement?.textContent?.slice(0,100)}))));
   assert.equal(await page.$('[data-screen="dashboard"] select'),null,'A stockless dashboard does not require product selection');await noOverflow();await shot('market-dashboard-'+width);
   await page.keyboard.press('End');await page.waitForSelector('#kq-business-management[open]');assert.equal(new URL(page.url()).searchParams.get('section'),'management');
   await page.keyboard.press('Home');await page.waitForSelector('[data-screen="demands"]');assert.equal(new URL(page.url()).searchParams.get('section'),null);
   await clickSelector('[role="tab"][id$="-management-tab"]');await page.waitForSelector('#kq-business-management[open]');assert.equal(new URL(page.url()).searchParams.get('section'),'management');await noOverflow();await shot('market-management-'+width);
   await page.goto('http://127.0.0.1:3218/?view=treasury&pole=management',{waitUntil:'networkidle0'});await page.waitForSelector('#kq-business-management[open]');await page.waitForFunction(()=>new URLSearchParams(location.search).get('view')==='market');
   const canonical=new URL(page.url());assert.equal(canonical.searchParams.get('section'),'management');assert.equal(canonical.searchParams.get('pole'),null,'Legacy management links are canonicalized to the market');assert.equal(await page.$('#treasury-pole-management'),null);
   await clickSelector('a[href="/arene/placard?view=staff&section=accounting"]');await page.waitForSelector('[data-placard-view="staff"]');await page.waitForSelector('[aria-label="Factures à régler"]');assert.equal(new URL(page.url()).searchParams.get('section'),'accounting');await noOverflow();
  }
  return{separateStaffAccountingAndBank:true,bankWithoutAccountingControls:true,bankDoesNotFetchAccounting:true,menuSwitchesPlaces:true,marketThreeTabKeyboard:true,dashboardWithoutStock:true,managementAtMarket:true,legacyManagementRedirect:true,marketAccountingLink:true};
 };
 if(process.argv.includes('--bank-only')){
  const bankResults=[],money=cents=>(cents/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'}).replace(/\s+/g,'');
  for(const width of [320,1280]){
   await page.setViewport({width,height:width<700?844:1000,isMobile:width<700,hasTouch:width<700});
   await page.goto('http://127.0.0.1:3218/?view=treasury&pole=bank&bank-reputation=475',{waitUntil:'networkidle0'});
   await page.waitForSelector('#bank-loan-amount');
   const expected=await page.evaluate(()=>window.__bankAudit);
   assert.equal(expected.offer.maxCents,1_875_000,'475 reputation offers 18,750 game euros');
   assert.equal(await page.$eval('#bank-personal-limit',element=>element.textContent.replace(/\s+/g,'')),money(1_875_000));
   assert.equal(await page.$eval('#bank-loan-amount',input=>input.value),'1000','Suggested amount remains distinct from the borrowing ceiling');
   assert.equal(await page.$$('[data-bank-credit-chart] svg').then(items=>items.length),1,'Reputation credit is visualized');
   assert.equal(await page.$$('[data-bank-schedule] ol button').then(items=>items.length),7,'Seven instalments have accessible interactive bars');
   const offerText=await text();
   assert((await page.$eval('[data-bank-credit-chart]',element=>element.textContent)).includes('600 pts'),'Next reputation landmark is visible');
   assert(offerText.includes('Encore 125 points'),'Remaining reputation is visible');
   assert.equal(await page.$eval('details[class*="rules"]',element=>element.open),false,'Detailed explanations stay collapsed');
   await page.focus('[aria-label="Ajuster le montant du prêt"]');await page.keyboard.press('ArrowRight');
   assert.equal(await page.$eval('#bank-loan-amount',input=>input.value),'1001.00','Keyboard slider updates exact loan amount');
   await clickSelector('[data-bank-schedule] ol li:nth-child(2) button');
   assert.equal(await page.$eval('[data-bank-schedule] ol li:nth-child(2) button',button=>button.getAttribute('aria-pressed')),'true','Schedule can be explored');
   await clickSelector('[aria-label="Choisir un montant de prêt"] button[aria-label^="Maximum du plafond"]');
   assert.equal(await page.$eval('#bank-loan-amount',input=>Math.round(Number(input.value)*100)),1_875_000);
   await fill('#bank-loan-amount','18750.01');
   assert.equal(await page.$eval('#bank-panel-loans button[class*="primary"]',button=>button.disabled),true,'One cent above the interpolated ceiling is rejected');
   await clickSelector('[aria-label="Choisir un montant de prêt"] button[aria-label^="Maximum du plafond"]');
   await noOverflow();await shot('bank-progressive-offer-'+width);
   await (await page.$('section[aria-labelledby="bank-loans-title"]')).screenshot({path:resolve(output,'bank-visual-'+width+'.png')});
   await click('Examiner le contrat');await page.waitForSelector('dialog[aria-labelledby="bank-contract-title"][open]');
   const contract=await page.$eval('dialog[aria-labelledby="bank-contract-title"]',dialog=>{const r=dialog.getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom,viewportWidth:innerWidth,viewportHeight:innerHeight,overflow:dialog.scrollWidth>dialog.clientWidth+1,text:dialog.textContent.replace(/\s+/g,'')};});
   assert(contract.left>=0&&contract.top>=0&&contract.right<=contract.viewportWidth+1&&contract.bottom<=contract.viewportHeight+1,'Loan contract fits the viewport');
   assert.equal(contract.overflow,false);
   for(const cents of [expected.offer.maxCents,expected.terms.interestCents,expected.terms.totalCents])assert(contract.text.includes(money(cents)),'Contract displays its principal, interest and repayment');
   const installments=await page.$$eval('dialog[open] ol li strong',items=>items.map(item=>Math.round(Number(item.textContent.replace(/[^\d,-]/g,'').replace(',','.'))*100)));
   assert.deepEqual(installments,expected.terms.installments);assert.equal(installments.reduce((total,value)=>total+value,0),expected.terms.totalCents);
   assert.equal(await page.evaluate(()=>window.__actions.length),0,'Reviewing the contract does not sign it');
   await noOverflow();await viewportShot('bank-progressive-contract-'+width);
   await click('Signer et recevoir le capital');await page.waitForFunction(()=>document.body.innerText.includes('Contrat signé.'));
   const commands=await page.evaluate(()=>window.__actions);
   assert.equal(commands.length,1);assert.equal(commands[0].action,'borrow');assert.equal(commands[0].amountCents,1_875_000);assert.equal(commands[0].expectedRateBps,expected.offer.rateBps);
   assert.equal(await page.$('#bank-loan-amount'),null,'An active loan removes the new-loan form');
   assert.equal(await page.$eval('#bank-panel-loans ol',list=>list.children.length),7);
   const activeText=await text();assert.match(activeText,/ton prêt en cours/i);assert(activeText.includes('Prêt en cours : solde-le pour emprunter à nouveau.'));
   assert((await page.$eval('#bank-panel-loans',element=>element.textContent)).includes('Capital et taux restent fixes.'));
   assert.deepEqual(await page.evaluate(()=>window.__financeRequests),[],'Bank-only audit makes no accounting request');
   assert.equal(await page.evaluate(()=>window.__cryptoReads),0,'Bank-only audit makes no crypto request');
   await noOverflow();await shot('bank-progressive-active-'+width);
   bankResults.push({width,reputation:475,maxCents:1_875_000,nextReputation:600,pointsToNext:125,defaultAmountCents:100_000,maximumPreset:true,centBoundary:true,contract:true,installments:true,signed:true,activeExplanation:true,noOverflow:true});
  }
  await page.goto('http://127.0.0.1:3218/?view=treasury&pole=bank&bank-reputation=475&legacy-bank=1',{waitUntil:'networkidle0'});
  await page.waitForSelector('#bank-personal-limit');
  assert.equal(await page.$eval('#bank-personal-limit',element=>element.textContent.replace(/\s+/g,'')),money(500000),'The graph never replaces the actual server limit with a projected allowance');
  assert((await page.$eval('[data-bank-credit-chart]',element=>element.textContent.replace(/\s+/g,''))).includes('Plafondautoriséaujourd’hui:'+money(500000)));
  await noOverflow();
  await page.goto('http://127.0.0.1:3218/?view=treasury&pole=bank&low-reputation=1',{waitUntil:'networkidle0'});
  await page.waitForSelector('[role="meter"][aria-label="Réputation"]');
  assert.equal(await page.$('#bank-loan-amount'),null,'A reputation gate never displays a borrowing form');
  await noOverflow();
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,'report-bank.json'),JSON.stringify({passed:true,bankResults,serverLimitAuthoritative:true,reputationGate:true,errors},null,2));
  console.log(JSON.stringify({passed:true,bankResults,output}));
 } else if(process.argv.includes('--finance-visuals-only')){
  const financeResults=[];
  for(const width of [320,1280]){
   await page.setViewport({width,height:width<700?844:1000,isMobile:width<700,hasTouch:width<700});
   await page.goto('http://127.0.0.1:3218/?view=staff&section=accounting',{waitUntil:'networkidle0'});
   await page.waitForSelector('[data-invoice-coverage]:not([open]) > summary',{visible:true});
   await clickSelector('[data-invoice-coverage] > summary');
   await page.waitForSelector('[role="meter"][aria-label="Couverture par ta trésorerie"]',{visible:true});
   assert((await text()).includes('Factures restant à régler'));await noOverflow();await shot('visual-invoices-'+width);
   await selectTab('overview');await page.waitForSelector('[aria-label="Répartition des charges"]');
   assert((await text()).includes('Répartition des fonds et placements'));assert((await text()).includes('Disponible et engagements'));
   await noOverflow();await shot('visual-accounts-overview-'+width);
   await selectTab('accounts');await page.waitForSelector('[aria-label="Bilan de gestion"]');
   assert((await text()).includes('Produits, charges et résultat'));assert((await text()).includes('Équilibre du bilan'));
   await noOverflow();await shot('visual-accounts-balance-'+width);
   await selectFinanceDestination('bank');await selectDesk('savings');await page.waitForSelector('[aria-label="Mon livret d’épargne"] input');
   assert((await text()).includes('Trésorerie et épargne'));await noOverflow();await shot('visual-savings-'+width);
   await page.goto('http://127.0.0.1:3218/?view=treasury&pole=bank&crypto-stale=1',{waitUntil:'networkidle0'});
   await selectDesk('crypto');await page.waitForSelector('#crypto-portfolio-tab');await clickSelector('#crypto-portfolio-tab');
   await page.waitForSelector('#crypto-portfolio-list');assert((await text()).includes('Répartition du capital investi'));
   await noOverflow();await shot('visual-crypto-portfolio-'+width);
   financeResults.push({width,invoices:true,accounts:true,savings:true,portfolio:true,noOverflow:true});
  }
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,'report-finance-visuals.json'),JSON.stringify({passed:true,financeResults,errors},null,2));
  console.log(JSON.stringify({passed:true,financeResults,output}));
 } else if(process.argv.includes('--headers-only')){
  const headers=[];
  for(const width of [320,390,1440])for(const pole of ['accounting','bank']){
   await page.setViewport({width,height:width<700?844:1000,isMobile:width<700,hasTouch:width<700});
   await page.goto('http://127.0.0.1:3218/?'+(pole==='bank'?'view=treasury&pole=bank&section=loans':'view=staff&section=accounting'),{waitUntil:'networkidle0'});
   await page.waitForSelector(pole==='bank'?'#bank-panel-loans':'#treasury-panel-invoices');
   await page.evaluate(() => document.fonts.ready);
   const shell = '#placard-content > header';
   const title = await page.$eval(shell + ' h1', node => node.textContent);
   if (pole === 'bank') assert(title.trim());
   else assert.equal(title, 'Équipe');
   assert.equal(await page.$(shell + ' img'), null);
   await page.waitForSelector(pole === 'bank' ? bankReturnLink : '[aria-label="Ouvrir le menu du quartier"]', {visible: true});
   let layout;
   if (pole === 'bank') {
    await assertBankSeparated();
    layout = {title, service: 'loans', returnToBank: true};
   } else {
    const accounts = '[data-staff-accounting]';
    const refresh = 'button[aria-label="Actualiser les factures"]';
    await page.waitForSelector(accounts + ' ' + refresh, {visible: true});
    const headings = await page.$$eval(accounts + ' [data-kq-chapter]', nodes => nodes.map(node => node.querySelector('h2')?.textContent));
    assert.deepEqual(headings, ['Factures & échéances']);
    assert.equal(await page.$$eval(accounts + ' [data-guide-invoices-tab][aria-pressed=true]', tabs => tabs.length), 1);
    assert.equal(await page.$(accounts + ' [data-kq-chapter] img'), null);
    const actionFits = await page.$eval(refresh, button => {
     const chapter = button.closest('[data-kq-chapter]');
     const title = chapter.querySelector('h2').getBoundingClientRect();
     const action = button.getBoundingClientRect();
     return action.width > 0 && action.height > 0 && action.left >= 0 && action.right <= innerWidth + 1 &&
      (action.top >= title.bottom || action.left >= title.right || action.right <= title.left);
    });
    assert(actionFits, 'The refresh action fits beside or below the invoice title');
    layout = {headings, actionFits};
   }
   await noOverflow();
   assert.equal(await page.evaluate(()=>window.__actions.length),0,'Header review does not perform an economic action');
   await page.screenshot({path:resolve(output,'header-'+pole+'-'+width+'.png'),fullPage:false});
   if (pole === 'bank') {
    await clickSelector(bankReturnLink);
    await page.waitForSelector(bankRoom, {visible:true});
    await clickSelector('[aria-label="Ouvrir le menu du quartier"]');
    const bankMenuImage = 'dialog[open] [data-placard-nav="treasury"] img';
    await page.waitForSelector(bankMenuImage, {visible: true});
    layout.menuArt = await page.$eval(bankMenuImage, async image => {
     await image.decode();
     return image.getAttribute('src');
    });
    assert(layout.menuArt, 'The bank menu button keeps its illustration');
    await page.keyboard.press('Escape');
   }
   headers.push({width,pole,title,...layout});
  }
  assert.deepEqual(errors,[]);await writeFile(resolve(output,'report-headers.json'),JSON.stringify({passed:true,headers,errors},null,2));console.log(JSON.stringify({passed:true,headers,output}));
 } else if(process.argv.includes('--navigation-only')){
  const navigation=await auditNavigation();assert.deepEqual(errors,[]);await writeFile(resolve(output,'report-navigation.json'),JSON.stringify({passed:true,navigation,errors},null,2));console.log(JSON.stringify({passed:true,navigation,output}));
 } else if(process.argv.includes('--crypto-refresh-only')){
  const cryptoAutomaticRecovery=await auditCryptoAutomaticRecovery();assert.deepEqual(errors,[]);await writeFile(resolve(output,'report-crypto-refresh.json'),JSON.stringify({passed:true,cryptoAutomaticRecovery,errors},null,2));console.log(JSON.stringify({passed:true,cryptoAutomaticRecovery,output}));
 } else if(process.argv.includes('--accounting-recovery')){
  const panel='#treasury-panel-overview', graph=panel+' [aria-label="Évolution de la trésorerie"]';
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.goto('http://127.0.0.1:3218/?view=staff&section=accounting',{waitUntil:'networkidle0'});
  await selectTab('overview');
  await page.waitForSelector(graph);
  await page.select('#treasury-period','previous');
  await page.waitForFunction(()=>document.body.innerText.includes('Situation historique'));
  // Deliberately ignore AbortSignal, including after the timeout and successful retry.
  await page.evaluate(()=>{
   const original=window.fetch;
   window.fetch=async (url,options)=>{
    if(!String(url).startsWith('/api/arena/placard/treasury'))return original(url,options);
    if(window.__fault==='http')return new Response(JSON.stringify({error:'Erreur de lecture'}),{status:503});
    if(window.__fault==='stall'){
     await new Promise(resolve=>{window.__release=resolve;});
     window.__released=true;
     return new Response(JSON.stringify({error:'Erreur tardive'}),{status:503});
    }
    return original(url,options);
   };
   window.__fault='stall';
  });
  await clickSelector(panel+' label + button');
  await page.waitForSelector(panel+' [role="alert"]',{timeout:21000});
  assert.match(await text(),/trop de temps/);assert.match(await text(),/Dernière situation confirmée/);
  await page.waitForSelector(graph);await noOverflow();await shot('accounting-timeout-390');
  await page.evaluate(()=>{window.__fault='http';});await click('Réessayer');
  await page.waitForFunction(()=>document.body.innerText.includes('Erreur de lecture'));
  await page.waitForSelector(graph);await page.evaluate(()=>{window.__fault='';});await click('Réessayer');
  await page.waitForFunction(()=>document.body.innerText.includes('Situation historique'));
  assert((await page.evaluate(()=>window.__financeRequests.at(-1))).includes('period=previous'));
  await page.evaluate(()=>window.__release());
  await page.waitForFunction(()=>window.__released);await page.waitForSelector(graph);
  assert.match(await text(),/Situation historique/);assert.doesNotMatch(await text(),/Erreur tardive/);
  await page.evaluate(()=>{window.__fault='http';});await page.select('#treasury-period','current');
  await page.waitForSelector(panel+' [role="alert"]');
  assert.equal(await page.$(graph),null);assert.doesNotMatch(await text(),/Situation historique/);
  await page.evaluate(()=>{window.__fault='';});await click('Réessayer');
  await page.waitForSelector(graph);assert.match(await text(),/Situation actualisée/);
  await noOverflow();assert.deepEqual(errors,[]);console.log('Accounting recovery passed');
 } else if(outlookOnly){
  for (const [width,height] of [[320,710],[390,844],[844,390],[1280,900]]) {
   await page.setViewport({width,height,isMobile:width<900,hasTouch:width<900});
   await page.goto('http://127.0.0.1:3218/?view=staff&section=accounting',{waitUntil:'domcontentloaded'});
   const panel='[data-invoice-outlook]';
   await page.waitForSelector(panel,{timeout:24000});
   assert.match(await page.$eval(panel,n=>n.textContent),/Factures datées à venir30.*Factures datées échues15/s);
   assert.match(await page.$eval('[aria-label="Situation avant règlement"]',n=>n.textContent),/hors paie et prêt/);
   await page.$eval(panel,n=>n.scrollIntoView({block:'center',behavior:'instant'}));await noOverflow();await viewportShot('echeances-'+width);
   await selectTab('overview');
   await page.waitForSelector('[aria-label="Évolution de la trésorerie"]',{timeout:14000});
   assert.match(await text(),/Factures 85.*Paies 120/s);
   assert.match(await text(),/1 jour de jeu = 1 h 20/);
   await click('Voir les paies');await page.waitForSelector('[data-staff-panel="payroll"]',{visible:true,timeout:14000});
   assert.match(await text(),/Paie & contrats.*120/s);
   assert.equal(await page.evaluate(()=>window.__actions.length),0);
   await noOverflow(); results.push({width,height,bills:8500,payroll:12000,datedUpcoming:3000,datedOverdue:1500,posted:false});
  }
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,'enterprise-outlook-report.json'),JSON.stringify({results,errors},null,2));
  console.log('ENTERPRISE OUTLOOK PASS '+results.length);
 } else if(process.argv.includes('--unclassified-only')){
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await page.goto('http://127.0.0.1:3218/?view=staff&section=accounting&unclassified=1',{waitUntil:'networkidle0'});await selectTab('overview');await page.waitForSelector('[aria-label="Évolution de la trésorerie"]');await selectTab('accounts');await page.evaluate(()=>[...document.querySelectorAll('summary')].find(element=>element.textContent.includes('Comment lire ces comptes')).click());assert((await text()).includes('2 opérations restent à classer (total des écarts : 200 €)'));assert((await text()).includes('Elles ne sont pas assimilées à un bénéfice.'));await noOverflow();await shot('unclassified-390');assert.deepEqual(errors,[]);await writeFile(resolve(output,'report-unclassified.json'),JSON.stringify({passed:true,unclassifiedNetZero:true,errors},null,2));console.log(JSON.stringify({passed:true,unclassifiedNetZero:true,output}));
 } else {
 for(const width of [320,390,768,1440]){
  await page.setViewport({width,height:width<700?844:1000,isMobile:width<700,hasTouch:width<700});await page.goto('http://127.0.0.1:3218/?view=staff&section=accounting',{waitUntil:'networkidle0'});await page.waitForSelector('[aria-label="Factures à régler"]');assert((await text()).includes('Échue'));assert((await text()).includes('Partiellement réglée'));await noOverflow();await shot('invoices-'+width);await selectTab('overview');await page.waitForSelector('[aria-label="Évolution de la trésorerie"]');assert.equal(await page.$eval('[data-placard-view]',el=>el.dataset.placardView),'staff');assert((await text()).includes('3 527'));await noOverflow();await shot('overview-'+width);
  await click('Entrées / sorties');await page.$eval('input[type="range"]',input=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;setter.call(input,'0');input.dispatchEvent(new Event('change',{bubbles:true}));input.dispatchEvent(new Event('input',{bubbles:true}));});await page.click('input[type="range"]');await page.keyboard.press('Home');await noOverflow();
  await page.$eval('[aria-label="Évolution de la trésorerie"] details > summary',el=>el.click());await page.waitForSelector('[aria-label="Évolution de la trésorerie"] table');await noOverflow();await shot('flows-'+width);
  await selectTab('accounts');assert((await text()).includes('Bilan équilibré'));assert((await text()).includes('Ventes en ligne HT'));assert((await text()).includes('Variation des stocks'));await noOverflow();await shot('accounts-'+width);
  await selectTab('journal');assert.equal(await page.$$eval('[aria-label="Journal comptable"] > ul > li',entries=>entries.length),25);await page.$eval('[aria-label="Journal comptable"] li summary',el=>el.click());assert((await text()).includes('Débit'));assert((await text()).includes('Crédit'));await noOverflow();await shot('journal-'+width);await click('Suivant');await page.waitForFunction(()=>window.__financeRequests.at(-1).includes('offset=25'));await page.waitForSelector('[aria-label="Journal comptable"] > ul > li');assert.equal(await page.$$eval('[aria-label="Journal comptable"] > ul > li',entries=>entries.length),9);
  await page.select('#treasury-period','previous');await page.waitForFunction(()=>window.__financeRequests.at(-1).includes('period=previous'));await page.waitForSelector('[aria-label="Journal comptable"]');assert((await text()).includes('Situation historique'));assert(!(await text()).includes('présentent un écart'));await selectTab('accounts');assert((await text()).includes('Bilan équilibré'));
  await page.select('#treasury-period','all');await page.waitForFunction(()=>window.__financeRequests.at(-1).includes('period=all'));await page.waitForSelector('[aria-label="Bilan de gestion"]');assert((await text()).includes('Bilan équilibré'));
  await selectTab('chartOfAccounts');await page.waitForSelector('[aria-label="Plan comptable"]');assert.equal(await page.$$eval('[data-account]',rows=>rows.length),37);await page.type('[aria-label="Rechercher un compte"]','epargne');assert.equal(await page.$$eval('[data-account]',rows=>rows.length),2);await page.$eval('[aria-label="Rechercher un compte"]',el=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;setter.call(el,'');el.dispatchEvent(new Event('input',{bubbles:true}));});await noOverflow();await shot('plan-'+width);await selectFinanceDestination('bank');await page.waitForSelector('#bank-loan-amount');assert((await text()).includes('312 points'));assert((await text()).includes('Prix sous pression'));assert((await text()).includes('210 jours de jeu'));await noOverflow();await shot('bank-'+width);
  await click('Examiner le contrat');await page.waitForSelector('dialog[open]');assert((await text()).toLocaleLowerCase('fr').includes('ton contrat de prêt'));assert.equal(await page.evaluate(()=>window.__actions.filter(a=>a.action==='borrow').length),0);await noOverflow();await shot('bank-contract-'+width);await click('Revenir au dossier');
  await selectDesk('savings');await page.waitForSelector('[aria-label="Mon livret d’épargne"] input');await noOverflow();await shot('savings-'+width);
  await selectDesk('crypto');await page.waitForSelector('[aria-label="Acheter Bitcoin"]');assert.equal(await page.$$eval('#crypto-market-list button[aria-label^="Acheter "]',buttons=>buttons.length),10);assert((await text()).includes('1 / 10'));await noOverflow();await shot('crypto-'+width);
  await page.$eval('[data-testid="crypto-market"]',element=>scrollTo({top:scrollY+element.getBoundingClientRect().top-82,behavior:'instant'}));await assertCryptoLogo('#crypto-market-list',1);await viewportShot('crypto-market-viewport-'+width);await page.$eval('#crypto-market-list [data-crypto-logo="1"] img',image=>image.dispatchEvent(new Event('error')));await page.waitForFunction(()=>!document.querySelector('#crypto-market-list [data-crypto-logo="1"] img'));assert.equal(await page.$eval('#crypto-market-list [data-crypto-logo="1"]',logo=>logo.textContent),'BTC','Failed logo displays its symbol without losing the asset');
  const bottomBuy='[aria-label="Acheter Crypto fixture 10"]',bottomY=await openCrypto(bottomBuy);await assertCryptoFocusTrap();await viewportShot('crypto-order-bottom-'+width);await page.keyboard.press('Escape');await assertCryptoClosed(bottomBuy,bottomY);
  const firstBuy='[aria-label="Acheter Bitcoin"]',firstY=await openCrypto(firstBuy);await clickSelector('[aria-label="Fermer la fenêtre crypto"]');await assertCryptoClosed(firstBuy,firstY);
  const cancelY=await openCrypto(firstBuy);await click('Annuler');await assertCryptoClosed(firstBuy,cancelY);
  await clickSelector('[aria-label="Pages des cryptomonnaies"] button:last-child');assert((await text()).includes('2 / 10'));await fill('[aria-label="Rechercher une crypto"]','Bitcoin');assert.equal(await page.$$eval('#crypto-market-list button[aria-label^="Acheter "]',buttons=>buttons.length),1);
  const previewY=await openCrypto(firstBuy);await click('Préparer l’offre');await page.waitForFunction(()=>document.querySelector('#crypto-order-dialog')?.textContent.includes('Cours bloqué'));assert.equal(await page.evaluate(()=>window.__actions.filter(a=>a.action==='confirm').length),0);await assertCryptoModal(previewY);await noOverflow();await viewportShot('crypto-preview-'+width);await click('Modifier l’ordre');await page.waitForSelector('#crypto-order-amount');assert.equal(await page.evaluate(()=>document.activeElement?.id),'crypto-order-amount','Editing an offer returns focus to its amount');await assertCryptoModal(previewY);await page.keyboard.press('Escape');await assertCryptoClosed(firstBuy,previewY);assert.equal(await page.$('#treasury-pole-management'),null,'Management is no longer an office tab');
await selectFromMenu('market');await page.waitForSelector('[data-placard-view="market"]');assert.equal(await page.$('#kq-business-management'),null);await clickSelector('[role="tab"][id$="-management-tab"]');await page.waitForSelector('#kq-business-management[open]');assert((await text()).includes('Publicité payante'));assert((await page.$eval('#kq-business-management',element=>element.textContent)).includes('Adresse extérieure'));await noOverflow();await shot('management-'+width);await selectFinanceDestination('accounting');assert.equal(await page.$eval('[data-placard-view="staff"] #placard-content > header h1',element=>element.textContent),'Équipe');await selectTab('overview');await page.waitForSelector('[aria-label="Évolution de la trésorerie"]');
  results.push({width,deepLink:true,graphs:true,balance:true,journalPagination:true,previousPeriod:true,invoices:true,accountPlan:true,bank:true,bankContractPreview:true,savings:true,cryptoPagination:true,cryptoSearch:true,cryptoOrderPreview:true,cryptoLogosVisible:true,cryptoLogoFallback:true,cryptoCenteredDialog:true,cryptoScrollPreserved:true,cryptoFocusTrap:true,cryptoCloseRestoresFocus:true,management:true,marketLink:true,noOverflow:true});
 }
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await page.goto('http://127.0.0.1:3218/',{waitUntil:'networkidle0'});await page.waitForSelector('[aria-label="Les bâtiments de Kanab Quest"]');assert.equal(await page.$$eval('[aria-label="Les bâtiments de Kanab Quest"] button',buttons=>buttons.length),8);await noOverflow();await shot('lobby-390');await selectFinanceDestination('accounting');
 await page.goto('http://127.0.0.1:3218/?view=staff&section=accounting&broken=1',{waitUntil:'networkidle0'});await selectTab('overview');await page.waitForSelector('[role="alert"]');assert.equal(await page.$('[aria-label="Évolution de la trésorerie"]'),null);await shot('unavailable-390');await page.evaluate(()=>{window.__broken=false;});await click('Réessayer');await page.waitForSelector('[aria-label="Évolution de la trésorerie"]');
 await page.focus('#treasury-dossier');await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');await page.waitForSelector('#treasury-panel-accounts');assert.equal(await page.$eval('#treasury-dossier',el=>el.value),'accounts');await page.goto('http://127.0.0.1:3218/?view=staff&section=accounting&fresh=1',{waitUntil:'networkidle0'});await selectTab('overview');await page.waitForSelector('[aria-label="Évolution de la trésorerie"]');await page.select('#treasury-period','previous');await page.waitForFunction(()=>document.body.innerText.includes('Seule la situation d’ouverture est disponible.'));await page.goto('http://127.0.0.1:3218/?view=staff&section=accounting',{waitUntil:'networkidle0'});await page.waitForSelector('[aria-label="Factures laboratoire"]');await page.evaluate(()=>{window.__energyBroken=true;});await clickSelector('[aria-label="Actualiser les factures"]');await page.waitForFunction(()=>document.body.innerText.includes('Le détail des factures d’électricité'));assert.equal(await page.$eval('[aria-label="Factures électricité et soins"] button[disabled]',button=>button.disabled),true);await page.evaluate(()=>{window.__energyBroken=false;});await click('Réessayer');await page.waitForFunction(()=>!document.querySelector('[role="alert"]'));await click('Régler ·');await page.waitForSelector('dialog[open]');assert((await text()).includes('Cette facture ne sera pas prélevée une seconde fois.'));await click('Confirmer');await page.waitForFunction(()=>document.body.innerText.includes('Règlement enregistré.'));assert.equal(await page.evaluate(()=>window.__actions.filter(a=>a.action==='pay-lab').length),1);assert(!(await text()).includes('Échue'));await click('Régler l’électricité et les soins');await page.waitForSelector('dialog[open]');await click('Confirmer');await page.waitForFunction(()=>document.body.innerText.includes('Aucune facture d’électricité ou de soins à régler.'));assert.equal(await page.evaluate(()=>window.__actions.at(-1).expectedCents),4000);
 await selectFinanceDestination('bank');await selectDesk('savings');await page.waitForSelector('[aria-label="Mon livret d’épargne"] input');await page.type('[aria-label="Mon livret d’épargne"] input','10');await click('Déposer');await page.waitForFunction(()=>document.body.innerText.includes('déposés sur ton livret'));assert.equal(await page.evaluate(()=>window.__actions.at(-1).amountCents),1000);await page.type('[aria-label="Mon livret d’épargne"] input','5');await click('Retirer');await page.waitForFunction(()=>document.body.innerText.includes('retirés vers ta trésorerie'));await page.evaluate(()=>{window.__savingsBroken=true;});await clickSelector('[aria-label="Actualiser le livret"]');await page.waitForFunction(()=>document.body.innerText.includes('Impossible d’ouvrir le livret'));await page.evaluate(()=>{window.__savingsBroken=false;});await clickSelector('[aria-label="Actualiser le livret"]');await page.waitForFunction(()=>!document.querySelector('[role="alert"]'));assert.equal(await page.evaluate(()=>window.__actions.at(-1).action),'withdraw');await noOverflow();
 await page.goto('http://127.0.0.1:3218/?view=staff&section=accounting&poor=1&non-treasurer=1',{waitUntil:'networkidle0'});await page.waitForSelector('[aria-label="Factures laboratoire"]');assert.equal(await page.$$eval('[aria-label="Factures laboratoire"] button',buttons=>buttons.every(b=>b.disabled)),true);await noOverflow();await shot('insufficient-funds-390');await selectFinanceDestination('bank');await selectDesk('savings');await page.waitForFunction(()=>document.body.innerText.includes('Spécialité Trésorier requise'));assert.equal(await page.$('[aria-label="Mon livret d’épargne"] input'),null);await shot('bank-locked-390');await selectFinanceDestination('accounting');await page.waitForSelector('#treasury-panel-invoices');

 await page.goto('http://127.0.0.1:3218/?view=staff&section=accounting',{waitUntil:'networkidle0'});await selectFinanceDestination('bank');await page.waitForSelector('#bank-loan-amount');
 await fill('#bank-loan-amount','50');assert.equal(await page.$eval('#bank-panel-loans button[class*="primary"]',button=>button.disabled),true);await fill('#bank-loan-amount','100');
 const beforeLoan=await page.evaluate(()=>window.__actions.length);await click('Examiner le contrat');await page.waitForSelector('dialog[open]');assert.equal(await page.evaluate(()=>window.__actions.length),beforeLoan);await click('Signer et recevoir le capital');await page.waitForFunction(()=>document.body.innerText.includes('Contrat signé.'));
 assert.equal(await page.evaluate(()=>window.__actions.filter(action=>action.action==='borrow').length),1);assert.equal(await page.evaluate(()=>window.__actions.find(action=>action.action==='borrow').expectedRateBps),700);assert.equal(await page.$eval('#bank-panel-loans ol',list=>list.children.length),7);assert((await text()).includes('107,00'));await noOverflow();await shot('bank-active-390');
 await click('Solder le prêt');await page.waitForSelector('dialog[open]');await click('Confirmer le remboursement');await page.waitForFunction(()=>document.body.innerText.includes('Prêt soldé.'));assert.equal(await page.evaluate(()=>window.__actions.find(action=>action.action==='repay').amountCents),10700);assert((await text()).includes('Prêts remboursés'));await noOverflow();await shot('bank-repaid-390');
 await page.evaluate(()=>{window.__bankBroken=true;});await clickSelector('[aria-label="Actualiser le dossier bancaire"]');await page.waitForFunction(()=>document.body.innerText.includes('Le banquier ne peut pas ouvrir ton dossier'));await page.evaluate(()=>{window.__bankBroken=false;});await clickSelector('[aria-label="Actualiser le dossier bancaire"]');await page.waitForFunction(()=>!document.querySelector('[role="alert"]'));
 await selectDesk('crypto');await page.waitForSelector('[aria-label="Acheter Bitcoin"]');const lifecycleY=await openCrypto('[aria-label="Acheter Bitcoin"]');
 await page.evaluate(()=>{window.__cryptoPreviewError=true;window.__holdCryptoAction='preview';});await click('Préparer l’offre');await page.waitForFunction(()=>typeof window.__releaseCryptoRequest==='function');await page.keyboard.press('Escape');assert.equal(await page.$eval('#crypto-order-dialog',dialog=>dialog.open),true,'Busy order cannot close via Escape');await assertCryptoFocusTrap();assert.equal(await page.$eval('[aria-label="Fermer la fenêtre crypto"]',button=>button.disabled),true,'Busy order disables its close button');await page.evaluate(()=>{window.__holdCryptoAction=null;window.__releaseCryptoRequest();window.__releaseCryptoRequest=null;});
 await page.waitForSelector('#crypto-order-dialog [role="alert"]');assert((await page.$eval('#crypto-order-dialog [role="alert"]',el=>el.textContent)).includes('Le cours a changé'));assert.equal(await page.$$eval('[role="alert"]',alerts=>alerts.every(el=>Boolean(el.closest('#crypto-order-dialog')))),true,'Preparation error stays inside the order');await assertCryptoModal(lifecycleY);await viewportShot('crypto-order-error-390');
 await page.evaluate(()=>{window.__cryptoPreviewError=false;});await click('Préparer l’offre');await page.waitForFunction(()=>document.querySelector('#crypto-order-dialog')?.textContent.includes('Cours bloqué'));assert.equal(await page.evaluate(()=>window.__actions.filter(action=>action.action==='confirm').length),0);await assertCryptoModal(lifecycleY);
 await page.evaluate(()=>{window.__cryptoConfirmResponseLost=true;});await click('Confirmer l’achat');await page.waitForFunction(()=>document.querySelector('#crypto-order-dialog [role="alert"]')?.textContent.includes('Confirmation non reçue'));await assertCryptoModal(lifecycleY);await click('Vérifier / réessayer cet ordre');await page.waitForFunction(()=>document.body.innerText.includes('Achat enregistré'));await assertCryptoClosed('[aria-label="Acheter Bitcoin"]',lifecycleY);assert.equal(await page.evaluate(()=>window.__actions.filter(action=>action.action==='confirm').length),2);assert.equal(await page.evaluate(()=>new Set(window.__actions.filter(action=>action.action==='confirm').map(action=>action.orderId)).size),1,'Lost response retries the same order');await clickSelector('#crypto-portfolio-tab');await page.waitForSelector('[aria-label="Vendre Bitcoin"]');assert((await text()).includes('0,002 BTC'));await assertCryptoLogo('#crypto-portfolio-list',1);await noOverflow();await shot('crypto-portfolio-390');
 await openCrypto('[aria-label="Vendre Bitcoin"]');await click('Préparer l’offre');await page.waitForFunction(()=>document.querySelector('#crypto-order-dialog')?.textContent.includes('À recevoir'));await click('Confirmer la vente');await page.waitForFunction(()=>document.body.innerText.includes('Vente enregistré'));await page.waitForSelector('#crypto-order-dialog',{hidden:true});assert.equal(await page.evaluate(()=>window.__actions.filter(action=>action.action==='confirm').length),3);assert((await text()).includes('Ton portefeuille est vide.'));assert.equal(await page.evaluate(()=>document.activeElement?.id),'crypto-portfolio-tab','Selling the final position restores focus to the portfolio tab');await noOverflow();await shot('crypto-sold-390');
 await page.evaluate(()=>{window.__cryptoBroken=true;});await clickSelector('[aria-label="Actualiser les cours crypto"]');await page.waitForFunction(()=>document.body.innerText.includes('Le marché crypto est indisponible'));await page.evaluate(()=>{window.__cryptoBroken=false;});await clickSelector('[aria-label="Actualiser les cours crypto"]');await page.waitForFunction(()=>!document.querySelector('[role="alert"]'));
 await selectDesk('loans');
 await page.goto('http://127.0.0.1:3218/?view=treasury&low-reputation=1',{waitUntil:'networkidle0'});await selectFinanceDestination('bank');await page.waitForFunction(()=>document.body.innerText.includes('90 points ?'));assert.equal(await page.$('#bank-loan-amount'),null);assert((await text()).includes('reviens à 200'));await noOverflow();await shot('bank-reputation-refused-390');
 const highLoanResults=[];
 for(const width of [320,1280]){
  await page.setViewport({width,height:width<700?844:1000,isMobile:width<700,hasTouch:width<700});await page.goto('http://127.0.0.1:3218/?view=treasury&high-reputation=1',{waitUntil:'networkidle0'});await selectFinanceDestination('bank');await page.waitForSelector('#bank-loan-amount');
  const expected=await page.evaluate(()=>window.__bankAudit);assert.equal(expected.offer.maxCents,expected.topTier.maxCents);assert(expected.offer.maxCents>=10000000,'Strong reputation unlocks a loan of at least 100,000 euros');
  const money=cents=>(cents/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'}).replace(/\s+/g,'');assert.equal(await page.$eval('#bank-personal-limit',element=>element.textContent.replace(/\s+/g,'')),money(expected.offer.maxCents),'Personal ceiling uses the current reputation tier');
  for(const [preset,share] of [['25 %',.25],['50 %',.5],['Maximum',1]]){await clickSelector('[aria-label="Choisir un montant de prêt"] button[aria-label^="'+preset+' du plafond"]');assert.equal(await page.$eval('#bank-loan-amount',input=>Math.round(Number(input.value)*100)),Math.round(expected.offer.maxCents*share));assert.equal(await page.$eval('[aria-label="Choisir un montant de prêt"] button[aria-label^="'+preset+' du plafond"]',button=>button.getAttribute('aria-pressed')),'true');}
  await fill('#bank-loan-amount',((expected.offer.maxCents+1)/100).toFixed(2));assert.equal(await page.$eval('#bank-panel-loans button[class*="primary"]',button=>button.disabled),true,'One cent above the reputation ceiling is rejected');
  await fill('#bank-loan-amount','100000,001');assert.equal(await page.$eval('#bank-panel-loans button[class*="primary"]',button=>button.disabled),true,'More than two decimals cannot open a contract');
  await fill('#bank-loan-amount',(expected.offer.maxCents/100).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}));assert.equal(await page.$eval('#bank-panel-loans button[class*="primary"]',button=>button.disabled),false,'Large French-formatted amounts are accepted');
  await clickSelector('[aria-label="Choisir un montant de prêt"] button[aria-label^="Maximum du plafond"]');assert((await page.$eval('#bank-installment-repayment',element=>element.textContent)).includes('7 prélèvements'));const daily=await page.$eval('#bank-installment-repayment',element=>element.textContent.replace(/\s+/g,''));assert(daily.includes(money(Math.min(...expected.terms.installments))));assert(daily.includes(money(Math.max(...expected.terms.installments))));await noOverflow();await shot('bank-high-offer-'+width);
  await click('Examiner le contrat');await page.waitForSelector('dialog[open]');const contract=await page.$eval('dialog[open]',dialog=>{const r=dialog.getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom,viewportWidth:innerWidth,viewportHeight:innerHeight,overflow:dialog.scrollWidth>dialog.clientWidth+1,text:dialog.textContent.replace(/\s+/g,'')};});assert(contract.left>=0&&contract.top>=0&&contract.right<=contract.viewportWidth+1&&contract.bottom<=contract.viewportHeight+1,'Large-loan contract fits the viewport');assert.equal(contract.overflow,false);assert(contract.text.includes(money(expected.offer.maxCents)));assert(contract.text.includes(money(expected.terms.interestCents)));assert(contract.text.includes(money(expected.terms.totalCents)));assert.equal(await page.evaluate(()=>window.__actions.filter(action=>action.action==='borrow').length),0,'Examining the maximum loan does not sign it');
  const scheduleLabels=await page.$$eval('dialog[open] ol li',items=>items.map(item=>item.textContent.split(':')[0].trim()));assert.deepEqual(scheduleLabels,Array.from({length:7},(_,i)=>'J + '+((i+1)*30)+' de jeu'),'Contract displays seven instalments spaced by 30 game days');
  assert((await page.$eval('dialog[open]',dialog=>dialog.textContent)).includes('5 jours réels'),'Contract explains the real-time equivalent');
  const installments=await page.$$eval('dialog[open] ol li strong',items=>items.map(item=>Math.round(Number(item.textContent.replace(/[^\d,-]/g,'').replace(',','.'))*100)));assert.deepEqual(installments,expected.terms.installments);assert.equal(installments.reduce((total,value)=>total+value,0),expected.terms.totalCents);await noOverflow();await viewportShot('bank-high-contract-'+width);
  await click('Signer et recevoir le capital');await page.waitForFunction(()=>document.body.innerText.includes('Contrat signé.'));const command=await page.evaluate(()=>window.__actions.find(action=>action.action==='borrow'));assert.equal(command.amountCents,expected.offer.maxCents);assert.equal(command.expectedRateBps,expected.offer.rateBps);assert.equal(await page.$eval('#bank-panel-loans ol',list=>list.children.length),7);await noOverflow();await shot('bank-high-active-'+width);highLoanResults.push({width,maxCents:expected.offer.maxCents,centBoundary:true,presets:true,frenchAmount:true,installments:true,contract:true,signed:true,noOverflow:true});
 }
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 for(const condition of ['crypto-stale','crypto-unavailable']){
  await page.goto('http://127.0.0.1:3218/?view=treasury&'+condition+'=1',{waitUntil:'networkidle0'});await selectFinanceDestination('bank');await selectDesk('crypto');await page.waitForSelector('[aria-label="Acheter Bitcoin"]');assert.equal(await page.$$eval('#crypto-market-list button[aria-label^="Acheter "]',buttons=>buttons.every(button=>button.disabled)),true);assert.equal(await page.$('[data-testid="crypto-order"]'),null);await noOverflow();await shot(condition+'-390');
  if(condition==='crypto-stale'){await clickSelector('#crypto-portfolio-tab');await page.waitForSelector('[aria-label="Vendre Bitcoin"]');assert.equal(await page.$eval('[aria-label="Vendre Bitcoin"]',button=>button.disabled),true,'Stale quotes block sales too');await assertCryptoLogo('#crypto-portfolio-list',1);}
  const readsBeforeResume=await page.evaluate(()=>window.__cryptoReads);await page.evaluate(condition=>{window.__refreshCryptoQuotes();window.__holdCryptoRead=true;if(condition==='crypto-stale')window.dispatchEvent(new Event('focus'));else document.dispatchEvent(new Event('visibilitychange'));},condition);
  await page.waitForFunction(before=>window.__cryptoReads>before,{},readsBeforeResume);await page.waitForFunction(()=>document.querySelector('[aria-label="Actualiser les cours crypto"]').textContent.includes('Actualisation…'));assert.equal(await page.$eval('[aria-label="Actualiser les cours crypto"]',button=>button.disabled),true,'Resume shows a pending refresh');await page.evaluate(()=>{window.__releaseCryptoRead();window.__releaseCryptoRead=null;});await page.waitForFunction(()=>document.querySelector('[data-testid="crypto-market"]').textContent.includes('Cours disponibles'));
  if(condition==='crypto-stale'){await page.waitForFunction(()=>!document.querySelector('[aria-label="Vendre Bitcoin"]').disabled);const saleY=await openCrypto('[aria-label="Vendre Bitcoin"]');await page.keyboard.press('Escape');await assertCryptoClosed('[aria-label="Vendre Bitcoin"]',saleY);await clickSelector('#crypto-market-tab');}
  await page.waitForFunction(()=>!document.querySelector('[aria-label="Acheter Bitcoin"]').disabled);assert.equal(await page.$$eval('#crypto-market-list button[aria-label^="Acheter "]',buttons=>buttons.every(button=>!button.disabled)),true,'Fresh quotes restore buying');const restoredY=await openCrypto('[aria-label="Acheter Bitcoin"]');await page.keyboard.press('Escape');await assertCryptoClosed('[aria-label="Acheter Bitcoin"]',restoredY);await noOverflow();await shot(condition+'-recovered-390');
 }
 await auditNavigation();
 const cryptoAutomaticRecovery=await auditCryptoAutomaticRecovery();
 assert(logoRequests.has('/static/img/coins/64x64/1.png'),'Bitcoin logo was requested from its documented CDN path');assert.deepEqual(errors,[]);await writeFile(resolve(output,'report.json'),JSON.stringify({passed:true,results,highLoanResults,lobby:true,retryIncomplete:true,treasuryPlacesSeparated:true,bankLoanLifecycle:true,bankReputationRefusal:true,cryptoTradeLifecycle:true,cryptoModalErrors:true,cryptoBusyCloseGuard:true,cryptoIdempotentConfirmationRetry:true,cryptoStaleAndUnavailable:true,cryptoQuoteRecovery:true,cryptoFocusResume:true,cryptoVisibilityResume:true,cryptoResumePreservesModal:true,cryptoLogos:true,cryptoAutomaticRecovery,logoRequests:logoRequests.size,errors},null,2));console.log(JSON.stringify({passed:true,results,highLoanResults,lobby:true,retryIncomplete:true,treasuryPlacesSeparated:true,bankLoanLifecycle:true,bankReputationRefusal:true,cryptoTradeLifecycle:true,cryptoModalErrors:true,cryptoBusyCloseGuard:true,cryptoIdempotentConfirmationRetry:true,cryptoStaleAndUnavailable:true,cryptoQuoteRecovery:true,cryptoFocusResume:true,cryptoVisibilityResume:true,cryptoResumePreservesModal:true,cryptoLogos:true,cryptoAutomaticRecovery,logoRequests:logoRequests.size,output}));
 }
}catch(error){console.error('Browser errors:',errors);if(browser){const pages=await browser.pages(),page=pages.at(-1);await page?.screenshot({path:resolve(output,'failure.png'),fullPage:false});console.error(await page?.evaluate(()=>document.body.innerText));}throw error;}finally{await browser?.close();await server.close();}
