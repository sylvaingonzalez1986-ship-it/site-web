import {Droplet,Wind} from "lucide-react";
import type {KqBedHabitat} from "@/lib/kq-medium-recipes";
import styles from "./KqBedHabitatPanel.module.css";

export function KqBedHabitatPanel({habitat:h}:{habitat:KqBedHabitat}){
 const alert=h.pressure!=="none";
 const recover=alert&&h.balanced===1;
 const dry=h.pressure==="dry"||h.dry>0&&h.pressure==="none";
 const bad=h.dry||h.air;
 const title=recover?"Retour à l’équilibre":h.pressure==="dry"?"Sol sec depuis plusieurs relevés":
  h.pressure==="air"?"Peu d’air depuis plusieurs relevés":
  bad?(dry?"Le bac commence à sécher":"L’air diminue dans le sol"):h.samples===0?"Historique en cours":"Sol équilibré";
 const dryNow=h.dryNow;
 const airNow=h.airNow;
 const text=!h.active?"Bilan du dernier cycle. Les relevés reprennent avec la prochaine culture.":
  dryNow?"Vérifie le prochain arrosage de ce bac.":airNow?(h.structure<30?
   "La structure laisse peu de place à l’air. À revoir au prochain cycle.":"Laisse le bac se ressuyer avant le prochain apport d’eau."):
  recover?"Encore un relevé équilibré pour rétablir les bénéfices de la faune.":
  alert?"L’eau et l’air sont revenus dans la bonne plage. Attends les deux prochains relevés avant d’intervenir à nouveau.":
  "Le bac est suivi toutes les 6 h de jeu, même hors connexion.";
 return <div className={styles.habitat} data-bed-habitat={h.pressure} data-habitat-active={h.active}>
  <div className={styles.metrics}>
   <span><Droplet size={17} aria-hidden="true"/><span>Eau du bac</span><strong>{h.water===null?"—":`${h.water} %`}</strong></span>
   <span><Wind size={17} aria-hidden="true"/><span>Air aux racines <small>indice de jeu</small></span><strong>{h.airIndex===null?"—":`${h.airIndex}/100`}{(h.wormAirBonus??0)>0&&<small style={{fontWeight:400}}>+{h.wormAirBonus} grâce aux galeries</small>}</strong></span>
  </div>
  <div className={styles.readout} data-warning={alert||bad>0||undefined}>
   <strong>{title}</strong>
   <p>{text}</p>
   {(alert||bad>0)&&<span className={styles.steps} aria-label={recover?"Rétablissement":"Relevés du bac"}>
    {recover?`${h.balanced}/2 relevés équilibrés`:`${bad}/4 relevés défavorables de suite`}
    <span aria-hidden="true">{Array.from({length:recover?2:4},(_,i)=><i key={i} data-marked={i<(recover?h.balanced:bad)}/>)}</span>
   </span>}
  </div>
 </div>;
}
