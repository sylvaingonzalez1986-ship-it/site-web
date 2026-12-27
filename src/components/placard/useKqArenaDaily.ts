"use client";
import {useEffect,useState} from "react";
import {KQ_OBJECTIVE_OWNER_HEADER} from "@/lib/kq-objective-owner";
import {parseArenaDaily,parseArenaClosedBoard,type ArenaDaily,type ArenaClosedBoard} from "@/lib/kq-arena-daily";
import {useKqTutorialApi} from "./KqTutorialApiContext";
const base="/api/arena/placard/competition-v8";
export function useKqArenaDaily(owner:string|undefined,withResults:boolean,generation?:string) {
  const api=useKqTutorialApi();
  const scope=owner&&!api.isTutorial?JSON.stringify([owner,generation??"initial"]):null;
  const [snapshot,setSnapshot]=useState<{scope:string;state:ArenaDaily;board:ArenaClosedBoard|null;boardStatus:"loading"|"unavailable"|"confirmed"}|null>(null);
  const [revision,setRevision]=useState(0);
  const own=snapshot?.scope===scope?snapshot:null;
  const daily: ArenaDaily = scope?(own?.state??{kind:"loading"}):{kind:"unavailable"};
  useEffect(()=>{
    if(!owner||!scope)return;
    const controller=new AbortController();let serial=0;let timer:ReturnType<typeof setTimeout>|undefined;
    let pending=false;let followUp=false;let lastStart=-Infinity;
    let lastBoard:ArenaClosedBoard|null=null;let boardDay:string|null=null;
    const refresh=async(force=false,reason:"entry"|"resume"|"progress"|"rollover"="resume")=>{
      if(document.hidden)return;
      // Coalesce focus/pageshow/visibility bursts (not a polling loop). A
      // progress event during a read schedules at most one follow-up.
      if(pending){if(force)followUp=true;return;}
      if(!force&&performance.now()-lastStart<1500)return;
      pending=true;lastStart=performance.now();
      const token=++serial;clearTimeout(timer);
      setSnapshot({scope,state:{kind:"loading"},board:null,boardStatus:"loading"});
      let state:ArenaDaily={kind:"unavailable"};
      let board:ArenaClosedBoard|null=null;
      try{
        const response=await api.request(base+"?action=pulse",{cache:"no-store",headers:{[KQ_OBJECTIVE_OWNER_HEADER]:owner},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});
        if(response.ok&&response.headers.get(KQ_OBJECTIVE_OWNER_HEADER)===owner)state=parseArenaDaily(await response.json());
      }catch{/* No inferred state on failure. */}
      if(controller.signal.aborted||serial!==token)return;
      const live=state.kind==="open"||state.kind==="deposited"?state:null;
      const readBoard=!!live&&withResults&&(reason!=="progress"||boardDay!==live.day);
      if(!live||boardDay!==live.day){lastBoard=null;boardDay=null;}
      const prior=live&&lastBoard?.liveDay===live.day?lastBoard:null;
      setSnapshot({scope,state,board:readBoard?null:prior,boardStatus:readBoard?"loading":prior?"confirmed":"unavailable"});
      if(live){
        // Anchored to the server's reading, not the phone's clock.
        timer=setTimeout(()=>void refresh(true,"rollover"),Math.max(100,Math.min(live.endsAt-live.now+250,2147483647)));
        if(readBoard){
          try{
            const response=await api.request(base+"?action=board",{cache:"no-store",headers:{[KQ_OBJECTIVE_OWNER_HEADER]:owner},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});
            if(response.ok&&response.headers.get(KQ_OBJECTIVE_OWNER_HEADER)===owner)board=parseArenaClosedBoard(await response.json(),live.day,live.now);
          }catch{/* Unknown until a fresh read confirms it. */}
          boardDay=live.day;lastBoard=board;
        }else board=prior;
      }
      if(controller.signal.aborted||serial!==token)return;
      pending=false;
      setSnapshot({scope,state,board,boardStatus:board?"confirmed":"unavailable"});
      if(followUp){followUp=false;void refresh(true,"progress");}
    };
    void refresh(true,"entry");
    const unsub=api.subscribe(["focus","pageshow"],()=>void refresh());
    const progress=api.subscribe(["arena:progress-updated"],()=>void refresh(true,"progress"));
    const visible=()=>{if(!document.hidden)void refresh();};document.addEventListener("visibilitychange",visible);
    return()=>{controller.abort();clearTimeout(timer);unsub();progress();document.removeEventListener("visibilitychange",visible);};
  },[api,owner,scope,revision,withResults]);
  const board=withResults&&own&&own.board?.liveDay===(daily.kind==="open"||daily.kind==="deposited"?daily.day:null)?own.board:null;
  return {daily,previousResult:board?.latest?.day??null,weekDays:board?.days??null,closedResult:board?.latest??null,latestClosure:board?.latestDay??null,
    resultsStatus:withResults?(own?.boardStatus??"loading"):"unavailable",retry:()=>setRevision(r=>r+1)} as const;
}
