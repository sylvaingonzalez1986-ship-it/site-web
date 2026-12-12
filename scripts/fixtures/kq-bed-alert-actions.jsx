import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {AppDialog} from "@/components/ui/AppDialog";
import {KqLivingBedControls} from "@/components/placard/KqLivingBedControls";
import "@/components/placard/kq-estran.css";

const bench={posts:[],refuse:false};
window.kqBedBench=bench;
const names={est:"Bac Est",ouest:"Bac Ouest",attente:"Bac en attente"};
const labels={est:"Bac Est · excédent",ouest:"Bac Ouest · sol sec",attente:"Bac en attente · réserve vide"};
const options={residues:[null,null,8,12,2,2],leaves:[500,120,8,18,3,4],straw:[900,null,14,32,1,1],chips:[1100,150,22,22,2,1],jute:[1400,null,16,19,0,0]};
const mulchOptions=Object.fromEntries(Object.entries(options).map(([k,[priceCents,collectMinutes,days,slow,matter,food]])=>[k,{priceCents,collectMinutes,days,slow,matter,food}]));
const date="2026-12-13T10:30:00Z";
const key="kq-bed-alerts-fixture-v2";
const getRelief=()=>localStorage.getItem(key)==="relieved";
const colony=(points,status,capacity=4)=>({points,status,capacity});
function snapshot(){
 const relieved=getRelief();
 const common={area:1,volumeMl:250000,revision:1,cycles:1,covered:true,worms:true,springtails:true,residueUnits:2,reserve:1,careDue:false,feedReadyAt:null,
   mulch:{code:"leaves",active:true,since:"2026-12-01T10:30:00Z",until:"2026-12-20T10:30:00Z"}};
 const habitat={active:true,pressure:"none",dry:0,air:0,balanced:0,samples:4,water:55,airIndex:61,wormAirBonus:4,structure:62,dryNow:false,airNow:false};
 const decomposers={fungi:"active",canIntroduce:true,breakdownUntil:null,breakdownMode:null};
 const est={...common,revision:relieved?2:1,colonies:{worms:colony(relieved?4:7,relieved?"steady":"excess"),springtails:colony(3,"steady"),woodlice:colony(0,"absent"),decomposers,canRelocate:!relieved}};
 const ouest={...common,area:2,volumeMl:500000,worms:false,colonies:{worms:colony(0,"absent"),springtails:colony(1,"low"),woodlice:colony(2,"low"),decomposers:{...decomposers,fungi:"slowed"},canRelocate:false,habitat:{...habitat,pressure:"dry",dry:4,water:23,airIndex:35,wormAirBonus:0,dryNow:true}}};
 const attente={...common,reserve:0,feedReadyAt:date,feedSource:"compost",feedCredit:2,worms:false,springtails:false,colonies:{worms:colony(0,"absent"),springtails:colony(0,"absent"),canRelocate:false}};
 return {zones:Object.keys(names).map(id=>({id,name:names[id],area:id==="ouest"?2:1,running:id==="ouest"})), cashCents:20000,inventory:{},rules:{ingredients:{}},
  livingSoil:{beds:{est,ouest,attente},mlPerM2:250000,requiredZoneIds:Object.keys(names),wormPriceCents:750,springtailPriceCents:500,compostFree:1,mulchOptions,mulchStock:{leaves:2},mulchWorkMinutes:relieved?180:210}};
}
const fetchReal=window.fetch.bind(window);
window.fetch=async (url,options={})=>{
 if(!String(url).includes("/warehouse/medium"))return fetchReal(url,options);
 if(options.method==="POST"){
  const cmd=JSON.parse(options.body); bench.posts.push(cmd);
  if(bench.refuse||cmd.action!=="bed-relocate-fauna"||cmd.zoneId!=="est"||cmd.expectedRevision!==1||getRelief()){
   return Response.json({error:"Le bac a changé. Vérifie le nouvel état avant de réessayer."},{status:409});
  }
  localStorage.setItem(key,"relieved");
 }
 return Response.json(snapshot(), {headers:{"X-Kq-Medium-Account":"test"}});
};
function Trial(){
 const query=new URLSearchParams(location.search).get("bac");
 const [picked,setPicked]=useState(Object.hasOwn(names,query)?query:"est");
 const [panel,setPanel]=useState("soil");
 function display(id){
  setPicked(id);setPanel("soil");history.replaceState(null,"","?bac="+id);
 }
 return <main data-kq-skin="estran" style={{maxWidth:"38rem",padding:"1.25rem 1rem",margin:"auto"}}>
  <h1>Agir sur le bac</h1><p>Essai privé, données fictives. Compare un excédent, un sol sec et une réserve épuisée. Aucun effet sur ta partie.</p>
  <div style={{display:"flex",flexWrap:"wrap",gap:".5rem"}}>{Object.keys(names).map(id=><button type="button" key={id} style={{padding:".65rem .8rem",minHeight:44,color:"#17382b",background:"#f9e3b2",border:"1px solid #bba97e",font:"inherit"}} data-fixture-bed={id} onClick={()=>display(id)}>{labels[id]}</button>)}
   <button type="button" data-fixture-reset onClick={()=>{localStorage.removeItem(key);display("est")}}>Recommencer l’essai</button>
  </div>
  <AppDialog historyManagedByUrl open={panel==="soil"} onClose={()=>setPanel(null)} title={names[picked]+" · Essai privé"}>
   {panel==="soil"&&<KqLivingBedControls key={picked} zoneId={picked} cultureStage={picked==="ouest"?"Croissance":undefined} disabled={false} onPaid={()=>{}}
    onOpenWater={()=>setPanel("water")} onContinue={()=>setPanel("sow")}/>}
  </AppDialog>
  <AppDialog historyManagedByUrl open={panel==="water"} onClose={()=>setPanel("soil")} title={"Arrosage · "+names[picked]}>
   {panel==="water"&&<p data-fixture-water={picked}>Accès à l’arrosage du bac sélectionné. Dans cet aperçu, aucune eau n’est versée.</p>}
  </AppDialog>
  <AppDialog historyManagedByUrl open={panel==="sow"} onClose={()=>setPanel("soil")} title={"Semis · "+names[picked]}>
   {panel==="sow"&&<p data-fixture-sow={picked}>Le semis reste disponible. Cet essai ne lance pas de culture.</p>}
  </AppDialog>
 </main>
}
createRoot(document.getElementById("root")).render(<Trial/>);
