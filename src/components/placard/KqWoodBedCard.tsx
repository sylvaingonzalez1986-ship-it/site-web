"use client";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { KQ_WOOD_BED, KQ_WOOD_BED_CODE } from "@/lib/kq-wood-bed";
import styles from "./KqWarehouseShop.module.css";

export function KqWoodBedCard({priceCents,stock,locked,onChoose}:{priceCents:number;stock:number;locked:boolean;onChoose:()=>void}) {
 return <article className={styles.product} tabIndex={-1} data-warehouse-shop-product={KQ_WOOD_BED_CODE}>
  <div className={styles.productArt}><Image src={KQ_WOOD_BED.artwork} alt="Bac carré en pin à parois épaisses et doublure noire" width={512} height={512} className={styles.productImage}/></div>
  <div className={styles.productHeading}>
   <small>{KQ_WOOD_BED.model} · {KQ_WOOD_BED.dimensions}</small>
   <h4>{KQ_WOOD_BED.name}</h4>
   <p className={styles.price}><strong data-warehouse-shop-price={priceCents}>{formatKqCash(priceCents)}</strong><span> / module de 1 m² · prix de jeu, hors pose</span></p>
  </div>
  <p className={styles.usage}>250 L de sol vivant par m² dans le jeu. Remplis le bac après l’avoir posé ; le sol reste entre les récoltes.</p>
  {stock>0&&<p className={styles.stock}>{stock} m² en réserve.</p>}
  <div className={styles.productActions}><button type="button" disabled={locked} data-warehouse-shop-choose={KQ_WOOD_BED_CODE} data-sylvain-target="install-support" onClick={onChoose}>{stock>0?"Placer":"Choisir et placer"}<ArrowRight size={16} aria-hidden="true"/></button></div>
  <details className={styles.fittingCosts}><summary>Référence du fabricant</summary><p>Le fabricant affiche 149 € TTC. Le prix et le volume utile affichés au rayon sont ceux du jeu. Le fabricant affiche 310 L dans le titre et 340 L dans les caractéristiques.</p><a href={KQ_WOOD_BED.source} target="_blank" rel="noreferrer">Fiche Jardiflo</a></details>
 </article>;
}
