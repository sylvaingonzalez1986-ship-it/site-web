"use client";
import {useEffect,useState} from "react";
import {KQ_OBJECTIVE_OWNER_HEADER} from "@/lib/kq-objective-owner";
import {parseArenaDaily,parseArenaHistory,type ArenaDaily} from "@/lib/kq-arena-daily";
import {useKqTutorialApi} from "./KqTutorialApiContext";
const base="/api/arena/placard/competition-v8";
export function useKqArenaDaily(owner:string|undefined,withResults:boolean) {
  const api=useKqTutorialApi();
  const [snapshot,setSnapshot]=useState<{owner:string;state:ArenaDaily}|null>(null);
  const [closed,setClosed]=useState<{owner:string;liveDay:string;day:string|null;days:number}|null>(null);
  const [revision,setRevision]=useState(0);
  const enabled=!!owner&&!api.isTutorial;
  const daily: ArenaDaily = enabled?(snapshot&&snapshot.owner===owner?snapshot.state:{kind:"loading"}):{kind:"unavailable"};
  useEffect(()=>{
    if(!owner||api.isTutorial)return;
    const controller=new AbortController();let serial=0;let timer:ReturnType<typeof setTimeout>|undefined;
    const refresh=async()=>{
      const token=++serial;clearTimeout(timer);setSnapshot({owner,state:{kind:"loading"}});
      let state:ArenaDaily={kind:"unavailable"};
      try{const response=await api.request(base+"?action=pulse",{cache:"no-store",headers:{[KQ_OBJECTIVE_OWNER_HEADER]:owner},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});
        if(response.ok&&response.headers.get(KQ_OBJECTIVE_OWNER_HEADER)===owner)state=parseArenaDaily(await response.json());
      }catch{/* No inferred state on failure. */}
      if(controller.signal.aborted||serial!==token)return;
      setSnapshot({owner,state});
      // The timeout is anchored to the server's reading, not the phone's clock.
      if(state.kind==="open"||state.kind==="deposited")timer=setTimeout(()=>void refresh(),Math.max(100,Math.min(state.endsAt-state.now+250,2147483647)));
    };
    void refresh();
    const unsub=api.subscribe(["focus","pageshow","arena:progress-updated"],()=>void refresh());
    const visible=()=>{if(!document.hidden)void refresh();};document.addEventListener("visibilitychange",visible);
    return()=>{controller.abort();clearTimeout(timer);unsub();document.removeEventListener("visibilitychange",visible);};
  },[api,owner,revision]);
  const liveDay=daily.kind==="open"||daily.kind==="deposited"?daily.day:null;
  useEffect(()=>{
    if(!owner||api.isTutorial||!withResults||!liveDay)return;
    setClosed(null);const controller=new AbortController();
    void (async()=>{
      try{const response=await api.request(base+"?action=board",{cache:"no-store",headers:{[KQ_OBJECTIVE_OWNER_HEADER]:owner},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});
        if(!response.ok||response.headers.get(KQ_OBJECTIVE_OWNER_HEADER)!==owner)return;
        const valid=parseArenaHistory(await response.json(),liveDay);
        if(valid&&!controller.signal.aborted)setClosed({owner,liveDay,day:valid.last,days:valid.days});
      }catch{/* Results not established. */}
    })();
    return()=>controller.abort();
  },[api,owner,withResults,liveDay,revision]);
  const ownHistory=withResults&&closed&&closed.owner===owner&&closed.liveDay===liveDay?closed:null;
  return {daily,previousResult:ownHistory?.day??null,weekDays:ownHistory?.days??null,retry:()=>setRevision(r=>r+1)};
}
