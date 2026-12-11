"use client";
import {useEffect,useId,useRef,useState} from "react";
import {BUILDING_TUTORIALS,type BuildingTutorialId,type BuildingMove} from "@/lib/kq-building-tutorial";
import styles from "./KqBuildingTutorial.module.css";

function candidates(step:BuildingMove,room:boolean){
 const selector=room&&step.room?`[data-building-object="${step.room}"]`:step.target;
 return selector?Array.from(document.querySelectorAll<HTMLElement>(`#placard-content :is(${selector})`)):[];
}
export function KqBuildingTutorial({lesson,room=false,onNavigate}:{lesson:BuildingTutorialId;room?:boolean;onNavigate:(href:string)=>void}){
 const config=BUILDING_TUTORIALS[lesson];
 const title=useId(),help=useId();
 const [open,setOpen]=useState(false),[step,setStep]=useState(0),[message,setMessage]=useState("");
 const marker=useRef<HTMLElement|null>(null);
 const active:BuildingMove=config.moves[step]??config.moves[0];
 function clear(){marker.current?.removeAttribute("data-kq-building-target");marker.current=null;}
 useEffect(()=>()=>{marker.current?.removeAttribute("data-kq-building-target");},[]);
 function point(){
  clear();
  const element=candidates(active,room).find(x=>x.getClientRects().length>0&&!x.closest("[inert],[hidden],[aria-hidden=true]")&&!x.matches(':disabled,[aria-disabled="true"]'));
  if(element){
   marker.current=element;
   element.setAttribute("data-kq-building-target","");
   if(element.tabIndex<0)element.setAttribute("tabindex","-1");
   element.scrollIntoView({block:"center",behavior:"instant"});
   element.focus({preventScroll:true});
   setMessage("Repère visible. C’est toi qui choisis d’agir.");
  }else if(active.href){
   const url=new URL(active.href,location.href);
   if(url.search!==location.search)onNavigate(active.href);
   else setMessage("Tu es dans le bon écran. Si le contrôle manque, vérifie les prérequis.");
  }else setMessage("Ce contrôle n’est pas encore disponible dans cette partie. Aucun geste n’a été lancé.");
 }
 return <aside aria-labelledby={title} className={styles.guide} data-kq-building-tutorial={lesson}>
  <div className={styles.brief}><div><h2 id={title}>{config.name} <small>• Guide</small></h2><p>{config.purpose}</p></div>
   <button type="button" className={styles.toggle} aria-controls={help} aria-expanded={open} onClick={()=>{clear();setMessage("");setOpen(!open);}}>{open?"Fermer le guide":"Me montrer"}</button></div>
  {open&&<div className={styles.detail} id={help}>
   <ol className={styles.steps} aria-label="Gestes à découvrir">
    {config.moves.map((move,i)=><li key={move.label}><button type="button" aria-current={i===step?"step":undefined} onClick={()=>{clear();setMessage("");setStep(i);}}><b>{i+1}.</b> {move.label}</button></li>)}
   </ol>
   <p>{active.tip}</p><button type="button" className={styles.action} onClick={point}>Me guider dans ce lieu</button>
   <p role="status" hidden={!message}>{message}</p>
  </div>}
 </aside>;
}
