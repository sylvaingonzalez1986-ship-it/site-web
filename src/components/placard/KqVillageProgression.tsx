"use client";
import {useEffect,useState} from "react";
import {parseChanvrierProfile,type ChanvrierProfile} from "@/lib/arena-chanvrier";
import type {ChanvrierProgress} from "@/lib/chanvrier-progress";
import {KqRank} from "../contest/KqRank";
import {KqCareerVillage,KqCareerMemories} from "./KqCareerHonours";
import {useKqTutorialApi} from "./KqTutorialApiContext";
import styles from "./KqFirstDecision.module.css";
export function KqVillageProgression({owner,onDuel,onShop}:{owner:string;onDuel:()=>void;onShop:(code?:string)=>void}) {
 const api=useKqTutorialApi();
 const [progress,setProgress]=useState<ChanvrierProgress|null>(null);
 const [profile,setProfile]=useState<ChanvrierProfile|null>(null);
 useEffect(()=>{
  if(api.isTutorial)return;
  const controller=new AbortController();
  async function load(){
   try{
    const r=await api.request("/api/arena/chanvrier/progress",{cache:"no-store",signal:controller.signal});
    if(!r.ok)return;
    const data=await r.json();
    if(data?.showcase && Array.isArray(data.badges) && !controller.signal.aborted)setProgress(data);
   }catch{}
  }
  void load();
  void (async()=>{try{const r=await api.request("/api/arena/tutorial",{cache:"no-store",signal:controller.signal});if(r.ok){const q=await r.json();if(!controller.signal.aborted)setProfile(parseChanvrierProfile(q.chanvrier));}}catch{}})();
  const unsubscribe=api.subscribe(["arena:progress-updated","kq:missions-updated","kq:equipment-updated"],()=>void load());
  return()=>{unsubscribe();controller.abort();};
 },[api]);
 if(api.isTutorial)return null;
 return <section className={styles.village} aria-label="Carrière et compétition">
    <KqCareerVillage career={progress?.career} progress={progress} profile={profile} ownerId={owner} onOpenShop={onShop} />
    {progress&&<KqCareerMemories progress={progress}/>}
    <div><KqRank onDuel={onDuel}/></div>
 </section>;
}
