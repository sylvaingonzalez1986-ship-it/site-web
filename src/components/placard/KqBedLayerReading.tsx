import {Droplets, Wind} from "lucide-react";
import {describeKqBedWaterContrast,formatKqBedWaterIndex,KQ_BED_WATER_LAYER_NAMES,type getKqBedWaterProfile} from "@/lib/kq-bed-water-reading";
import css from "./KqBedLayerReading.module.css";

type Props={
 profile:ReturnType<typeof getKqBedWaterProfile>;
 water:number|null;
 air:number|null;
 layer:number|null;
 selectLayer:(layer:number)=>void;
};

/** A read-only view of the three recorded layer averages, not a local soil probe. */
export function KqBedLayerReading({profile,water,air,layer,selectLayer}:Props){
 const mean=formatKqBedWaterIndex(water), ventilation=formatKqBedWaterIndex(air);
 const contrast=describeKqBedWaterContrast(profile);
 return <section className={css.reading} aria-label="Humidité par profondeur">
  <p className={css.summary}>
   <span><Droplets aria-hidden="true" size={18}/> Eau moyenne : <b>{mean??"non relevée"}</b></span>
   {" · "}
   <span><Wind aria-hidden="true" size={18}/> Air du bac : <b>{ventilation??"non relevé"}</b></span>
  </p>
  <div className={css.layers} data-bed-water-profile>
   {KQ_BED_WATER_LAYER_NAMES.map((name,i)=>{
    const value=profile?.[i], label=formatKqBedWaterIndex(value);
    return <button key={name} type="button" className={css.layer} aria-pressed={layer===i}
     data-bed-layer={i} data-measured={label!==null} onClick={()=>selectLayer(i)}
     aria-label={name+" : "+(label===null?"humidité non relevée":label+" sur 100")+". Observer la couche"}>
     <span>{name} <b>{label??"—"}</b></span>
     <span className={css.track} aria-hidden="true">{label!==null&&<i style={{width:value+"%"}}/>}</span>
    </button>;
   })}
  </div>
  <small>{profile?"Humidité par couche · indices sur 100":"Pas encore de relevé par couche."}</small>
  {profile&&<small>La teinte de la terre suit ces trois relevés.</small>}
  {contrast&&<p className={css.contrast}>{contrast}</p>}
  {layer!==null&&<small>Relevé de la couche entière. Les détails horizontaux sont illustrés.</small>}
 </section>;
}
