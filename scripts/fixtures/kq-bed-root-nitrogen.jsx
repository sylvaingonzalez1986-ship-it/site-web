import React from "react";
import {createRoot} from "react-dom/client";
import {KqBedNutritionLedger} from "@/components/placard/KqBedNutritionLedger";
import "@/components/placard/kq-estran.css";
import styles from "@/components/placard/KqBedEcosystem.module.css";

const report=window.kqRootWitness.find(x=>x.mode==="comfrey-root-only").history.at(-1);
createRoot(document.getElementById("root")).render(
 <main data-kq-skin="estran" style={{maxWidth:"34rem",margin:"auto",padding:"1rem"}}>
  <h1>Nutrition du bac</h1>
  <section data-cutaway-action-panel className={styles.actionPanel} style={{padding:".65rem",maxHeight:"none"}}>
   <KqBedNutritionLedger bed={{nitrogen:report.account}} readings={{n:report.n,p:report.p,k:report.k}} />
  </section>
 </main>
);
