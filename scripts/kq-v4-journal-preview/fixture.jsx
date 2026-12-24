import React from "react";
import {createRoot} from "react-dom/client";
import {KqLivingBedControls} from "@/components/placard/KqLivingBedControls";
import {getKqMulchQuote} from "@/lib/kq-bed-mulch";
import "@/components/placard/kq-estran.css";
import readings from "../kq-v4-memory-fixture/readings.json";
const key=new URLSearchParams(location.search).get("state")||"decision";
const historical=key==="historique";
const base=readings.reprise;
const actionDate=historical?base.timeline.checkpoint.at:"2027-01-12T20:28:35.425+01:00";
// Distinct synthetic receipt of the exact prior game-only decision exercise.
// No habitat result is attributed: the old archived engine readings remain unchanged.
const quote=getKqMulchQuote({priceCents:500,collectMinutes:105,days:10,slow:12,matter:1,food:1},1,"buy");
const events=historical?base.timeline.events:[...base.timeline.events,{kind:"mulch",at:actionDate,detail:"leaves",cost:{cents:quote.cents,minutes:quote.minutes}}];
const archive=base.timeline.events.filter(e=>e.kind==="sow"||e.kind==="close");
const bed={...base,timeline:{...base.timeline,events},cycleMemory:archive};
const snapshot={zones:[{id:"bac",name:"Bac témoin",area:bed.area,running:true}],cashCents:historical?1000:500,inventory:{},rules:{ingredients:{}},
 livingSoil:{requiredZoneIds:["bac"],mlPerM2:250000,compostFree:0,beds:{bac:bed}}};
const original=window.fetch.bind(window);
window.kqJournalPosts=0;
window.fetch=(url,options={})=>{
 if(!String(url).includes("/warehouse/medium"))return original(url,options);
 if(options.method==="POST"){window.kqJournalPosts++;return Promise.resolve(Response.json({error:"Essai en lecture seule"},{status:403}));}
 return Promise.resolve(Response.json(snapshot,{headers:{Date:new Date(actionDate).toUTCString(),"X-Kq-Medium-Account":"journal-fixture"}}));
};
createRoot(document.querySelector("#root")).render(<main data-kq-skin="estran"><header className="recipe-header"><a href={new URL("/",location.href).href}>Tous les essais</a><h1>Mon journal</h1><p>Ouvre Mon bac, puis sélectionne Journal à l’aide des flèches.</p>
 <nav aria-label="Témoins de journal"><a aria-current={historical?undefined:"page"} href="?state=decision">Action récente</a><a aria-current={historical?"page":undefined} href="?state=historique">Historique ancien</a></nav>
 <p>{historical?"Relevés du moteur isolé, sans coûts d’archive.":"Reçu fictif de 5 € et 30 min issu du devis de l’essai précédent. Résultat non encore relevé."} Aucun accès à ta partie réelle.</p></header>
 <KqLivingBedControls zoneId="bac" cultureStage="Croissance" cultureServerNow={Date.parse(actionDate)} disabled={false}
 careInsideCutaway onPaid={()=>{}} onOpenWater={()=>{}}/></main>);
