"use client";
import {useEffect,useState} from "react";
import {HeartPulse} from "lucide-react";
import {createKqScopedRequest,getKqRemoteActiveRun} from "@/lib/kanab-quest-api";
import {getKqCultureFollowup,getKqCultureHealthGauge} from "@/lib/kanab-quest-culture-followup";
import {useKqTutorialApi} from "./KqTutorialApiContext";
import styles from "./KqBedEcosystem.module.css";

type Reading = {scope:string; gauge:ReturnType<typeof getKqCultureHealthGauge>|null; label:string};
export function KqBedHealthBadge({runId,zoneId,refreshKey,onOpen,disabled,paused=false}:{
 runId:string;zoneId:string;refreshKey:string;onOpen:()=>void;disabled?:boolean;paused?:boolean;
}){
 const api=useKqTutorialApi();
 const scope=JSON.stringify([runId,zoneId]);
 const [reading,setReading]=useState<Reading>();
 useEffect(()=>{
  if(paused)return;
  let current=true;
  const request=createKqScopedRequest("player",api.request);
  void getKqRemoteActiveRun(request,{runId,zoneId}).then(({activeRun})=>{
   if(!current)return;
   const followup=activeRun?.runId===runId&&activeRun.zoneId===zoneId?getKqCultureFollowup(activeRun.state):null;
   if(!followup||!Number.isFinite(followup.vitality)){setReading({scope,gauge:null,label:"À vérifier"});return;}
   setReading({scope,gauge:getKqCultureHealthGauge(followup.vitality),label:followup.label});
  }).catch(()=>{if(current)setReading({scope,gauge:null,label:"À vérifier"});});
  return ()=>{current=false;};
 },[api.request,runId,zoneId,scope,refreshKey,paused]);
 const result=reading?.scope===scope?reading:undefined;
 const gauge=result?.gauge;
 const value=gauge?`${gauge.value}/100`:result?"À vérifier":"Lecture…";
 return <button type="button" className={styles.bedHealthBadge} data-bed-open-care data-bed-health-badge
  data-health-tone={gauge?.tone} data-health-value={gauge?.value} aria-label={`Santé de la culture : ${value}.${gauge?(" "+result?.label+"."):""} Examiner la plante`}
  disabled={disabled} onClick={onOpen}>
  <span><HeartPulse size={15} aria-hidden="true"/><strong>Santé {value}</strong></span>
  {gauge&&<span className={styles.bedHealthTrack} aria-hidden="true"><i style={{width:`${gauge.value}%`}}/></span>}
  <small>{gauge&&result?.label!=="En forme"?"Suivi · Examiner":"Examiner"} ›</small>
 </button>;
}
