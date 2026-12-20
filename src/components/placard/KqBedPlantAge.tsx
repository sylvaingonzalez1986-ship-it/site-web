import {getKqCultureAgeDays,type KqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import css from "./KqBedPlantAge.module.css";

// Match the farm timeline, including a change of game speed. The visual
// growth index, plant readings and die windows are different clocks.
export function bedPlantAge(cycle?:KqCultureCycle,now?:number){
 if(!cycle||cycle.harvestedAt||now===undefined||!Number.isFinite(now))return null;
 const planted=Date.parse(cycle.plantedAt);
 if(!Number.isFinite(planted)||now<planted)return null;
 const days=getKqCultureAgeDays(cycle,now);
 if(!Number.isFinite(days))return null;
 const harvest=Date.parse(cycle.events.find(e=>e.kind==="harvest")?.opensAt??"");
 const planned=harvest>planted?getKqCultureAgeDays(cycle,harvest):0;
 // An open harvest window is not a completed harvest. Keep counting age.
 return {days,planned:planned>0?planned:null};
}
export function KqBedPlantAge({cycle,now}:{cycle?:KqCultureCycle;now?:number}){
 const age=bedPlantAge(cycle,now);
 if(!age)return null;
 const {days,planned}=age;
 const target=planned!==null&&days<=planned?planned:null;
 const label=days+" j depuis le semis"+(planned!==null?" · récolte prévue à J"+planned:"");
 return <span className={css.age} data-bed-age={days} data-bed-cycle-days={planned??undefined} title={label} role="group" aria-label={label}>
  <span>Âge</span> <b>{days} j</b>{target!==null&&<span> / {target} j</span>}
  {planned!==null&&<span className={css.track} aria-hidden="true"><i style={{width:Math.min(100,100*days/planned)+"%"}}/></span>}
 </span>;
}
