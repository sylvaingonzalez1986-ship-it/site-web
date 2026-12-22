import {KqProgressMeter} from "./KqVisuals";
import styles from "./KanabQuestDicePrototype.module.css";
import {KQ_ROOT_N_LABEL,type KqRootNitrogen,type KqRootMineral} from "@/lib/kq-root-nitrogen";

export function KqRootNitrogenStatus({reading,compact=false,mineral="n",visual=false}:{reading:KqRootNitrogen|KqRootMineral;compact?:boolean;visual?:boolean;mineral?:"n"|"p"|"k"|"mg"}){
 const fromSoil=mineral==="n"&&"surfaceTaken" in reading?reading.surfaceTaken:undefined;
 const name={n:"azote",p:"phosphore",k:"potassium",mg:"magnésium"}[mineral];
 const label=mineral==="n"?KQ_ROOT_N_LABEL[reading.status]:KQ_ROOT_N_LABEL[reading.status].replace(/d’azote/g,"de "+name).replace("Azote",name[0].toUpperCase()+name.slice(1));
 const explanation = <>
   <p>{reading.status==="access-limited"?"Vérifie l’état de l’eau et de l’air avant d’ajouter un apport."
     :reading.status==="short"||reading.status==="deficient"?(mineral==="n"?(fromSoil===undefined?"Un apport de base réellement distribué pourra compter au prochain relevé.":"Un dépôt libère de l’azote en se décomposant. Les racines en prélèvent au relevé."):mineral==="mg"?"Un complément de nutrition compte après sa distribution dans ce bac, pas à l’achat.":"Regarde ce que le paillage libère. Sa restitution compte au prochain relevé, pas dès la pose.")
     :reading.status==="recovering"?"Le besoin est à nouveau couvert. Le manque des relevés précédents reste dans le journal."
     :"La réserve à portée des racines couvre ce stade."}</p>
   <details><summary>Détails du prélèvement</summary>
    <p>{reading.availableBefore} en réserve + {reading.credited} d’apport reconnu{fromSoil!==undefined&&<> + {fromSoil} du sol vivant</>} − {reading.taken} prélevés = {reading.remaining} restants.</p>
    <small>{mineral==="n"?(fromSoil===undefined?"Ce bilan ne reprend pas les points du paillage utilisés à la récolte.":"Ce que les racines ont absorbé n’est plus disponible à la récolte."):mineral==="mg"?"Le jeu ne mesure pas de restitution de magnésium par le paillage.":"Ce bilan compte seulement la nouvelle restitution du paillage. Elle n’est pas doublée par la mycorhize."}</small>
   </details>
 </>;
 return <div className={visual?styles.farmMineralAlert:undefined} data-root-nitrogen-status={mineral==="n"?reading.status:undefined} data-root-mineral={mineral} data-root-mineral-status={reading.status}>
  {visual ? <><div className={styles.farmMineralHeading}><span aria-hidden="true">{mineral==="mg"?"Mg":mineral.toUpperCase()}</span><strong>{label}</strong></div>
    <KqProgressMeter label="Prélevé" value={reading.taken} max={reading.demand} valueLabel={`${reading.taken}/${reading.demand} points de jeu`} tone={reading.taken<reading.demand?"gold":"teal"} />
  </> : <><strong>{label}</strong>
  <div>{name[0].toUpperCase()+name.slice(1)} prélevé : {reading.taken}/{reading.demand} points de jeu.</div></>}
  {!compact&&(visual?<details className={styles.farmMineralDetails}><summary>Comprendre le relevé</summary>{explanation}</details>:explanation)}
 </div>;
}
