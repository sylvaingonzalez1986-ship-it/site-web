import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import "@/app/globals.css";
import {KqPersonalObjectives} from "@/components/placard/KqPersonalObjectives";
import {ContestNotebookCoverFace} from "@/components/contest/ContestNotebookCoverFace";
import {KqMissionCenter} from "@/components/placard/KqMissionCenter";
import {KqMissionFocusProvider} from "@/components/placard/KqPinnedMission";
import {KqTutorialApiProvider,createKqTutorialApi} from "@/components/placard/KqTutorialApiContext";
import {KQ_MISSION_DEFINITIONS,type KqMissionTrack} from "@/lib/kanab-quest-missions";
import {KQ_NOTEBOOK_PRACTICE_PROOF,notebookPracticeProofKey} from "@/lib/kq-notebook-practice";
import retro from "@/components/contest/ArenaRetro.module.css";

type FixtureWindow=Window & {__mode:string;__arena:string;__reads:string[];__writes:string[];__routes:string[];__refresh:()=>void};
const w=window as unknown as FixtureWindow;
const query=new URLSearchParams(location.search),owner=query.get("owner")??"fictif-a";
w.__mode=query.get("mode")??"started";w.__arena=query.get("arena")??"open";w.__reads=[];w.__writes=[];w.__routes=[];
if(query.get("proof")==="yes")localStorage.setItem(notebookPracticeProofKey(owner),KQ_NOTEBOOK_PRACTICE_PROOF);
if(query.get("training")==="yes")localStorage.setItem(`kq:loic:dice:proof:v1:${encodeURIComponent(owner)}`,"loic-v9:fiction-123");
const missions=()=>KQ_MISSION_DEFINITIONS.map(d=>{
 const claimed=w.__mode==="started"&&d.code==="first-online-sale", started=w.__mode==="started"&&d.code==="online-two";
 return {...d,claimed,unlocked:d.step===1||started,claimable:w.__mode==="reward"&&d.code==="finance-one",
  progress:w.__mode==="reward"&&d.code==="finance-one"||started?1:0,rewardAvailable:true,cardCount:0,entitlementId:null,packAvailable:false};
});
const request:typeof fetch=async(url,init={})=>{
 if(init.method&&init.method!=="GET"){w.__writes.push(String(url));return Response.json({error:"Écriture interdite"},{status:403});}
 w.__reads.push(String(url));
 const objectiveHeaders: Record<string,string>=query.get("legacy")==="yes"?{}:{"X-Kq-Objective-Owner":query.get("switched")==="yes"?"other":owner};
 const accountRead=(data:unknown)=>Response.json(data,{headers:objectiveHeaders});
 if(String(url)==="/api/arena/placard/missions")return w.__mode==="error"?Response.json({error:"Lecture indisponible"},{status:503}):accountRead({missions:missions(),collectionActive:true});
 if(String(url)==="/api/arena/placard/objectives-arena")return w.__arena==="error"?Response.json({error:"Lecture indisponible"},{status:503}):accountRead({days:4,buddies:3,wins:2,powers:2,podium:null});
 if(String(url).includes("competition-v8?action=pulse"))return w.__arena==="error"?Response.json({error:"Lecture indisponible"},{status:503}):accountRead({day:"2026-12-24",now:1766500000000,total:w.__arena==="complete"?3:null});
 if(String(url)==="/api/account/missions")return Response.json({missions:[],pendingRewards:[]});
 return Response.json({error:"Non prévu"},{status:404});
};
const api=createKqTutorialApi(request);api.isTutorial=query.get("tutorial")==="1";w.__refresh=()=>api.notify("kq:missions-updated");
function App(){
 const [view,setView]=useState<"quarter"|"objectives"|"mission"|"arena">("quarter");
 const [track,setTrack]=useState<KqMissionTrack|"all">("all");
 const openMission=(value?:KqMissionTrack)=>{setTrack(value??"all");w.__routes.push("missions:"+(value??"all"));setView("mission");};
 return <KqTutorialApiProvider api={api}><KqMissionFocusProvider ownerId={owner}>
 <div className={retro.surface} data-recipe><nav className="fixture-nav"><button onClick={()=>setView("objectives")}>Objectif</button><button onClick={()=>setView("quarter")}>Quartier</button></nav>
 <main className="fixture-main">
 <div hidden data-existing-carnet-cover><ContestNotebookCoverFace decorative /></div>
 {view==="quarter"?<><h1>Mon quartier</h1><p>Recette privée · compte fictif</p></>:view==="objectives"?<>
 <section className="fixture-resume"><strong>Reprendre ma partie</strong><p>Le suivi prioritaire existant reste au-dessus des suggestions.</p></section>
 <KqPersonalObjectives owner={owner} onMission={openMission} onArena={complete=>{w.__routes.push(complete?"competition:duels":"competition:play");setView("arena");}}/>
 </>:view==="mission"?<KqMissionCenter initialTrack={track} focusInitialTrack={track!=="all"} onOpen={(destination,code)=>w.__routes.push(destination+":"+code)}/>:<h2>Arène · destination de recette</h2>}
 </main></div></KqMissionFocusProvider></KqTutorialApiProvider>;
}
createRoot(document.getElementById("root")!).render(<App/>);
