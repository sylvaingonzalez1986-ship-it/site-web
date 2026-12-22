/** Browser fixture on the real /profil entry component. No live API or payment. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "vite";
import tailwindcss from "@tailwindcss/postcss";
import puppeteer from "puppeteer-core";
import { Launcher } from "chrome-launcher";
const root=process.cwd(), output=resolve(root,"output/mon-club");
const port=3843;
const modules={
 "next/navigation":'export const usePathname=()=>"/profil";',
 "next/image":'import React from "react"; export default function Image({priority,preload,fill,unoptimized,...props}){return React.createElement("img",props);}',
 "next/dynamic":'import React from "react"; export default function dynamic(loader){const C=React.lazy(()=>loader().then(v=>({default:v.default||v}))); return props=>React.createElement(React.Suspense,{fallback:null},React.createElement(C,props));}',
 "@/components/navigation/NavigationFeedback":'const router={push:url=>history.pushState(null,"",url),replace:url=>history.replaceState(null,"",url),refresh:()=>{}};export const useRouter=()=>router;',
 "@/components/navigation/NavigationLink":'import React from "react";export default function Link(props){return React.createElement("a",props);}',
 "@/hooks/useCmsStore":'import {defaultStore} from "/src/data/default-store";export const useCmsStore=()=>({store:defaultStore,loading:false});',
 "@/components/cookies/CookieConsentProvider":'export const useCookieConsent=()=>({hasConsent:()=>false});',
 "@/components/checkout/OrderCashReward":'export const OrderCashRewardReceipt=()=>null;',
 "@/components/checkout/ContestBundleReward":'export const ContestBundleRewardReceipt=()=>null;',
};
const entry=`
import React from 'react';import {createRoot} from 'react-dom/client';
import '/src/app/globals.css';import '/src/app/site-ui-preview.css';import '/src/components/site-preview/quartier-account.css';
import {SiteUiMaterials} from '/src/components/site-preview/SiteUiMaterials';
import {CartProvider} from '/src/context/CartContext';import ProfilePage from '/src/app/profil/page';
import {buildLoyaltySummary} from '/src/lib/loyalty';import {naturalStudy} from '/src/components/placard/kq-plant-habit';import {advance,initialStudy} from '/src/components/placard/kq-four-study';
const query=new URLSearchParams(location.search);
const guest=query.has("guest"),player=query.has("player");
const user={id:'fixture-a',email:'camille@example.invalid',firstName:'Camille',lastName:'Exemple',dateOfBirth:'1990-01-01',phone:'',address:'',city:'',postalCode:'',country:'France',loyaltyPoints:720,loyaltyPointsSpent:300,contestBetaEnabled:false,promoCodes:[],createdAt:'2026-01-01T00:00:00Z'};
const order={id:'TEST-24',customerId:user.id,status:'shipped',paymentState:'paid',deliveryMethod:'relay',trackingNumber:'1234',createdAt:'2026-12-20T10:00:00Z',items:[],totalAmount:720,totalHt:600,totalVat:120,vatBreakdown:[]};
const nativeFetch=window.fetch.bind(window);window.calls=[];
window.fetch=async(input,init={})=>{const url=new URL(typeof input==="string"?input:input.url,location.href);if(!url.pathname.startsWith("/api/"))return nativeFetch(input,init);
window.calls.push([url.pathname,init.method||"GET"]);if(url.pathname==="/api/account/me")return Response.json({user:guest?null:user});
if(url.pathname==="/api/account/orders")return Response.json({orders:[order],loyalty:{...buildLoyaltySummary([order]),spendablePoints:420}});
if(url.pathname==="/api/account/club")return Response.json({player,culture:player?{runId:"fixture-run",zoneId:"fixture-zone",label:"Zone 01",variety:"Lifter",stage:"Croissance",updatedAt:"2026-12-21T11:00:00Z",drawing:{study:Array.from({length:6}).reduce(s=>advance(s),naturalStudy(initialStudy())),pattern:{late:false,n:0,p:0,k:0,mg:0,nutritionLoss:0}}}:null,album:player?{count:12,cards:[]}:null,title:null,badges:player?[{id:"fixture-badge",label:"Premier duel",awardedAt:"2026-12-21T10:00:00Z"}]:[],notes:player?3:null});
if(url.pathname==="/api/account/referral")return Response.json({summary:null});
if(url.pathname==="/api/account/tickets")return Response.json({tickets:[]});
if(url.pathname==="/api/account/welcome-pack")return Response.json({eligible:false});
return Response.json({error:"Fixture data unavailable"},{status:503});};
createRoot(document.getElementById("root")).render(React.createElement(CartProvider,null,React.createElement(SiteUiMaterials),React.createElement(ProfilePage)));
`;
const server=await createServer({root,configFile:false,envDir:false,publicDir:resolve(root,"public"),cacheDir:resolve(output,"cache"),esbuild:{jsx:"automatic"},define:{"process.env":"{}"},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},css:{postcss:{plugins:[tailwindcss({base:root})]}},plugins:[{name:"club-fixture",enforce:"pre",resolveId(id){if(id==="club-entry.tsx")return "\0club-entry.tsx";if(modules[id])return "\0club:"+id;const key=Object.keys(modules).find(n=>n.startsWith("@/")&&id===resolve(root,"src",n.slice(2)));if(key)return "\0club:"+key},load(id){if(id==="\0club-entry.tsx")return entry;if(id.startsWith("\0club:"))return modules[id.slice(6)]},configureServer(vite){vite.middlewares.use((req,res,next)=>{if(req.url?.split("?")[0]!=="/profil")return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><html lang="fr" data-site-ui="quartier"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@font-face{font-family:Display;src:url(/src/app/fonts/BarlowCondensed-Latin-Black.woff2)}@font-face{font-family:Body;src:url(/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2)}:root{--font-display:Display;--font-body:Body;--font-sans:Body}</style><div id="root"></div><script type="module" src="/@id/__x00__club-entry.tsx"></script></html>');});}}],server:{host:"127.0.0.1",port,strictPort:true,hmr:false,watch:null}});
const errors=[],checks=[];let browser;
try {
 await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:process.env.CLUB_CHROME||Launcher.getInstallations()[0]||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-gpu"]});
 const page=await browser.newPage();page.on("pageerror",e=>errors.push(e.message));await page.setRequestInterception(true);
 page.on("request",r=>{const u=new URL(r.url());if(u.protocol==="data:"||u.hostname==="127.0.0.1"&&u.port===String(port)&&!u.pathname.startsWith("/api/"))void r.continue();else void r.abort();});
 const tab=async key=>{await page.$eval("#profile-tab-"+key,b=>b.click());await page.waitForSelector("#profile-tabpanel-"+key);};
 for(const [width,height] of [[320,740],[390,844],[844,390],[1440,900]]){
  await page.setViewport({width,height,isMobile:width<500,hasTouch:width<1000});
  await page.goto("http://127.0.0.1:"+port+"/profil?player",{waitUntil:"networkidle0"});
  await page.waitForFunction(()=>document.body.textContent.includes("Zone 01"));
  await page.waitForFunction(()=>{const c=document.querySelector("canvas[aria-label*=Illustration]");return c&&c.getContext("2d").getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0);});
  assert.equal(await page.$$eval('[role="tab"]',nodes=>nodes.map(x=>x.textContent.trim()).join("|")),"Accueil|Club|Commandes|Jeu|Compte");
  assert.equal(await page.$eval('a[href*="fixture-run"]',a=>a.getAttribute("href")),"/arene/placard?view=game&run=fixture-run&zone=fixture-zone");
  for(const key of ["fidelite","commandes","jeu","infos","accueil"]){await tab(key);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"horizontal overflow "+key+" "+width);await page.screenshot({path:resolve(output,width+"-"+key+".png"),fullPage:true});}
  await tab("commandes");await page.waitForFunction(()=>document.body.textContent.includes("Expédiée"));await page.$eval('button[class*="primaryAction"]',b=>b.click());await page.waitForFunction(()=>document.body.textContent.includes("Numéro : 1234"));assert.equal(await page.$eval('a[href*="mondialrelay.fr"]',a=>a.href),"https://www.mondialrelay.fr/suivi-de-colis?numColis=1234");
  assert.equal(await page.evaluate(()=>window.calls.every(([,method])=>method==="GET")),true);
  checks.push({width,height,player:true,tabs:5,tracking:true,noWrites:true});
 }
 await page.goto("http://127.0.0.1:"+port+"/profil?guest&tab=commandes",{waitUntil:"networkidle0"});await page.waitForSelector('a[href*="compte/connexion?next"]');
 assert.equal(await page.$eval('a[href*="compte/connexion?next"]',a=>new URL(a.href).searchParams.get("next")),"/profil?tab=commandes");
 await page.goto("http://127.0.0.1:"+port+"/profil?guest#tirage-mensuel",{waitUntil:"networkidle0"});await page.waitForSelector('a[href*="compte/connexion?next"]');
 assert.equal(await page.$eval('a[href*="compte/connexion?next"]',a=>new URL(a.href).searchParams.get("next")),"/profil#tirage-mensuel");
 await page.goto("http://127.0.0.1:"+port+"/profil",{waitUntil:"networkidle0"});await page.waitForFunction(()=>document.body.textContent.includes("Découvrir Kanab Quest"));assert.equal(await page.$('a[href*="fixture-run"]'),null);
 checks.push({guestDeepLinks:true,nonPlayer:true});
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify(checks,null,2));
 await writeFile(resolve(output,"report.json"),JSON.stringify({checks,errors},null,2));
}finally{await browser?.close();await server.close();}
