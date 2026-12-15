import {Droplet,Wind} from "lucide-react";
import {KQ_BED_GAME_HOURS_PER_STEP} from "@/lib/kq-bed-observation-clock";
import type {KqBedHabitat} from "@/lib/kq-medium-recipes";
import {KQ_BED_WATER_LAYER_NAMES,describeKqBedWaterContrast,formatKqBedWaterIndex,getKqBedWaterProfile} from "@/lib/kq-bed-water-reading";
import styles from "./KqBedHabitatPanel.module.css";

export function KqBedHabitatPanel({habitat:h}:{habitat:KqBedHabitat}){
 const alert=h.pressure!=="none";
 const recover=alert&&h.balanced===1;
 const dry=h.pressure==="dry"||h.dry>0&&h.pressure==="none";
 const bad=h.dry||h.air;
 const waterProfile=getKqBedWaterProfile(h);
 const contrast=describeKqBedWaterContrast(waterProfile);
 const waterReading=formatKqBedWaterIndex(h.waterExact)??formatKqBedWaterIndex(h.water);
 const resting=!h.active&&h.restSamples!=null;
 const title=resting?(h.dryNow?"Bac au repos · eau moyenne basse":"Bac au repos"):recover?"Retour à l’équilibre":h.pressure==="dry"?"Eau moyenne basse depuis plusieurs relevés":
  h.pressure==="air"?"Peu d’air depuis plusieurs relevés":
  bad?(dry?"Le bac commence à sécher":"L’air diminue dans le sol"):h.samples===0?"Historique en cours":"Sol équilibré";
 const dryNow=h.dryNow;
 const airNow=h.airNow;
 const text=resting?"L’eau, les galeries et les vers continuent d’évoluer sans culture. Le paillage ralentit la perte d’eau.":
  !h.active?"Bilan du dernier cycle. Les relevés reprennent avec la prochaine culture.":
  dryNow?"Vérifie le prochain arrosage de ce bac.":airNow?(h.structure<30?
   "La structure laisse peu de place à l’air. À revoir au prochain cycle.":"Laisse le bac se ressuyer avant le prochain apport d’eau."):
  recover?"Encore un relevé équilibré pour rétablir les bénéfices de la faune.":
  alert?"L’eau et l’air sont revenus dans la bonne plage. Attends les deux prochains relevés avant d’intervenir à nouveau.":
  `Un relevé toutes les ${KQ_BED_GAME_HOURS_PER_STEP} h de jeu, même hors connexion.`;
 return <div className={styles.habitat} data-bed-habitat={h.pressure} data-habitat-active={h.active}>
  <div className={styles.metrics}>
   <span><Droplet size={17} aria-hidden="true"/><span>Eau moyenne <small>indice de jeu</small></span><strong>{waterReading===null?"—":`${waterReading}/100`}</strong></span>
   <span><Wind size={17} aria-hidden="true"/><span>Air aux racines <small>indice de jeu</small></span><strong>{h.airIndex===null?"—":`${h.airIndex}/100`}{(h.wormAirBonus??0)>0&&<small style={{fontWeight:400}}>+{h.wormAirBonus} grâce aux galeries</small>}</strong></span>
  </div>
  {h.pockets && waterProfile && <details className={styles.galleries} data-bed-pockets>
   <summary>Eau et habitants par profondeur</summary>
   <dl aria-label="Dernier relevé par profondeur">
    {KQ_BED_WATER_LAYER_NAMES.map((label,i)=><div key={label}>
     <dt><strong>{label}</strong></dt>
     <dd>
      <span>Eau {waterProfile[i]}/100</span>
      <span>Vers : {h.pockets!.worms[i]}</span>
      <span>Collemboles : {h.pockets!.springtails[i]}</span>
      <span>Cloportes : {h.pockets!.woodlice[i]}</span>
     </dd>
    </div>)}
   </dl>
   <p>Dernier relevé. Eau et présence animale en indices de jeu, pas en individus comptés.</p>
  </details>}
  {h.galleries && <details className={styles.galleries}>
   <summary>Galeries du bac</summary>
   <dl aria-label="Indice des galeries par profondeur">
    {(["top","mid","deep"] as const).map((layer,index)=>{
     const label=["Surface","Milieu","Profondeur"][index], amount=h.galleries![layer];
     return <div key={layer}><dt>{label}</dt><dd><meter aria-label={label} min={0} max={24} value={amount}/><span>{amount}/24</span></dd></div>;
    })}
   </dl>
   <p>{h.active||resting?"Les galeries se développent selon l’état du bac.":"Dernier état du bac conservé pour le prochain cycle."}</p>
  </details>}
  <div className={styles.readout} data-warning={alert||bad>0||undefined}>
   <strong>{title}</strong>
   <p>{text}</p>
   {contrast&&<p>{contrast} Consulte le relevé par profondeur avant d’intervenir.</p>}
   {!resting&&(alert||bad>0)&&<span className={styles.steps} aria-label={recover?"Rétablissement":"Relevés du bac"}>
    {recover?`${h.balanced}/2 relevés équilibrés`:`${bad}/4 relevés défavorables de suite`}
    <span aria-hidden="true">{Array.from({length:recover?2:4},(_,i)=><i key={i} data-marked={i<(recover?h.balanced:bad)}/>)}</span>
   </span>}
  </div>
 </div>;
}
