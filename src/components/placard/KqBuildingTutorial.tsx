"use client";
import {KqCut} from "./KqEmblem";
import {createPortal} from "react-dom";
import {useEffect,useId,useRef,useState,useSyncExternalStore} from "react";
import {BUILDING_TUTORIALS,type BuildingTutorialId,type BuildingMove} from "@/lib/kq-building-tutorial";
import {warehouseFirstStep} from "@/lib/kq-warehouse-first-step";
import styles from "./KqBuildingTutorial.module.css";

function candidates(step:BuildingMove,room:boolean){
 const selector=room&&step.room?`[data-building-object="${step.room}"]`:step.target;
 return selector?Array.from(document.querySelectorAll<HTMLElement>(`#placard-content :is(${selector})`)):[];
}
function subscribeToWarehouse(notify:()=>void){
 const panel=document.getElementById("placard-content");
 if(!panel)return ()=>{};
 const observer=new MutationObserver(notify);
 observer.observe(panel,{subtree:true,childList:true,attributes:true,attributeFilter:["data-warehouse-first-step"]});
 return ()=>observer.disconnect();
}
const ignore=()=>()=>{};
const noStep=()=>null;
function readStep(){
 return document.querySelector<HTMLElement>("#placard-content [data-warehouse-first-step]")?.dataset.warehouseFirstStep??null;
}
const emptyPreference=()=>false;
function subscribeToStorage(notify:()=>void){
 window.addEventListener("storage",notify);
 return ()=>window.removeEventListener("storage",notify);
}
export function KqBuildingTutorial({lesson,ownerId,room=false,reopenHost,onNavigate,startCollapsed=false}:{lesson:BuildingTutorialId;ownerId?:string;startCollapsed?:boolean;room?:boolean;reopenHost?:HTMLElement|null;onNavigate:(href:string)=>void}){
 const first=warehouseFirstStep(useSyncExternalStore(lesson==="warehouse"?subscribeToWarehouse:ignore,lesson==="warehouse"?readStep:noStep,noStep));
 const base=BUILDING_TUTORIALS[lesson];
 const config=first?{...base,purpose:first.label,moves:[first,...base.moves.slice(1)]}:base;
 const title=useId(),help=useId();
 const key=`kq:building-guide:${encodeURIComponent(ownerId??"guest")}:${lesson}:closed`;
 const [override,setOverride]=useState<{key:string;dismissed:boolean}|null>(null);
 const savedDismissal=useSyncExternalStore(subscribeToStorage,()=>{
  try{return localStorage.getItem(key)==="1";}catch{return false;}
 },emptyPreference);
 const dismissed=override?.key===key?override.dismissed:startCollapsed||savedDismissal;
 const reopen=useRef<HTMLButtonElement>(null),toggle=useRef<HTMLButtonElement>(null);
 const [open,setOpen]=useState(false),[step,setStep]=useState(0),[message,setMessage]=useState("");
 const marker=useRef<HTMLElement|null>(null);
 const [previous,setPrevious]=useState(first);
 if(first!==previous){setPrevious(first);setMessage("");setStep(0);}
 const active:BuildingMove=config.moves[step]??config.moves[0];
 function clear(){marker.current?.removeAttribute("data-kq-building-target");marker.current?.classList.remove(styles.target);marker.current=null;}
 useEffect(()=>()=>{marker.current?.removeAttribute("data-kq-building-target");marker.current?.classList.remove(styles.target);},[first]);
 function dismiss(){
  clear();setMessage("");setOpen(false);setOverride({key,dismissed:true});
  try{localStorage.setItem(key,"1");}catch{/* still closes for this visit */}
  requestAnimationFrame(()=>reopen.current?.focus({preventScroll:true}));
 }
 function restore(){
  setOverride({key,dismissed:false});setOpen(true);
  requestAnimationFrame(()=>{
   toggle.current?.closest("aside")?.scrollIntoView({block:"start",behavior:"instant"});
   toggle.current?.focus({preventScroll:true});
  });
 }
 function point(){
  clear();
  const options=candidates(active,room).filter(x=>x.getClientRects().length>0
    && getComputedStyle(x).visibility==="visible"
    && !x.closest("[inert],[hidden],[aria-hidden=true],dialog:not([open])")
    && !x.matches(':disabled,[aria-disabled="true"]')
    && (x.closest("details:not([open])")?.querySelector(":scope > summary")?.contains(x)??!x.closest("details:not([open])")));
  const focusedOptions=options.filter(x=>x.closest("[data-warehouse-zone-menu]"));
  const element=focusedOptions.length===1 ? focusedOptions[0] : options.length===1 ? options[0] : undefined;
  if(element){
   marker.current=element;
   element.setAttribute("data-kq-building-target","");
   element.classList.add(styles.target);
   if(!element.hasAttribute("tabindex")&&element.tabIndex<0){
    element.setAttribute("tabindex","-1");
    element.addEventListener("blur",()=>element.removeAttribute("tabindex"),{once:true});
   }
   element.scrollIntoView({block:"center",behavior:"instant"});
   element.focus({preventScroll:true});
   setMessage("L’élément à utiliser est entouré.");
  }else if(options.length>1){
   setMessage("Sélectionne d’abord l’objet ou la zone qui t’intéresse.");
  }else if(active.href){
   const url=new URL(active.href,location.href);
   if(url.search!==location.search)onNavigate(active.href);
   else setMessage("Tu es dans le bon écran. Si le contrôle manque, vérifie les prérequis.");
  }else setMessage("Ce contrôle n’est pas encore disponible dans cette partie. Aucun geste n’a été lancé.");
 }
 if(dismissed){
  const button=<button type="button" ref={reopen} className={`${styles.toggle} ${styles.toolIcon} ${reopenHost ? styles.compactHelp : ""}`} data-kq-guide-reopen={lesson} aria-label={`Rouvrir le tutoriel : ${config.name}`} onClick={restore}><KqCut kind="guide"/> <span>Aide</span></button>;
  return reopenHost ? createPortal(button,reopenHost) : <div className={styles.dismissed}>{button}</div>;
 }
 return <aside aria-labelledby={title} className={styles.guide} data-kq-building-tutorial={lesson} onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();dismiss();}}}>
  <div className={styles.brief}><div><h2 id={title}><KqCut kind="guide"/> {config.name}</h2><p>{config.purpose}</p></div>
   <div className={styles.briefActions}>
    <button type="button" ref={toggle} className={styles.toggle} aria-controls={help} aria-expanded={open} onClick={()=>{clear();setMessage("");setOpen(!open);}}>{open?"Replier":"Me montrer"}</button>
    <button type="button" className={`${styles.toggle} ${styles.close} ${styles.toolIcon}`} data-kq-guide-close aria-label="Fermer le tutoriel" onClick={dismiss}><KqCut kind="close"/> Fermer</button>
   </div></div>
  {open&&<div className={styles.detail} id={help}>
   <ol className={styles.steps} aria-label="Gestes à découvrir">
    {config.moves.map((move,i)=><li key={move.label}><button type="button" aria-current={i===step?"step":undefined} onClick={()=>{clear();setMessage("");setStep(i);}}><b>{i+1}</b> {move.label}</button></li>)}
   </ol>
   <div className={styles.page} key={step} aria-live="polite"><p>{active.tip}</p>{active.result&&<p className={styles.result}><strong>À retenir :</strong> {active.result}</p>}<button type="button" className={styles.action} onClick={point}>Voir où agir</button>
   <p role="status" hidden={!message}>{message}</p></div>
  </div>}
 </aside>;
}
