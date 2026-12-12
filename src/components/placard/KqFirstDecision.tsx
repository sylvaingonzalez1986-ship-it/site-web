"use client";
import { useId, useRef, useState } from "react";
import { Dices, X, Sparkles } from "lucide-react";
import { createKqFirstCulture, reduceKqFirstCulture } from "@/lib/kanab-quest-first-culture";
import { previewKqResolution } from "@/lib/kanab-quest-game";
import styles from "./KqFirstDecision.module.css";

export function KqFirstDecision({ label = "Essayer les dés · 1 min" }: { label?: string }) {
  const id = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<"keep" | "card" | null>(null);
  const first = reduceKqFirstCulture(createKqFirstCulture(), "roll");
  const shown = choice === "card" ? reduceKqFirstCulture(first, "support") : first;
  const verdict = previewKqResolution(shown);
  function close() { dialog.current?.close(); opener.current?.focus(); }
  return <div className={styles.entry} data-kq-first-decision>
    <button ref={opener} data-kq-first-decision-open type="button" onClick={() => { setChoice(null); dialog.current?.showModal(); }}><Dices size={17} aria-hidden="true" />{label}</button>
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={id} onCancel={e => { e.preventDefault(); close(); }}>
      <header><div><small>Essai sans enjeu</small><h2 id={id}>À toi de jouer</h2></div>
        <button type="button" aria-label="Fermer l’essai" onClick={close}><X size={20} aria-hidden="true" /></button></header>
      <p>Le même lancer pour les deux choix. Ton bac, tes cartes et tes récompenses ne changent pas.</p>
      <ul className={styles.dice} aria-label="Dés visibles">{shown.dice?.map((die, i) => <li data-success={die >= 4} key={i}><strong>{die}</strong><small>{die === 6 ? "Étincelle" : die >= 4 ? "Réussite" : die === 1 ? "Danger" : "Neutre"}</small></li>)}</ul>
      {choice ? <div role="status" className={styles.feedback} data-kq-first-decision-result>
        <strong>{verdict?.total} réussites · objectif {verdict?.target}</strong>
        <p>{choice === "card" ? "La carte prêtée change le dé neutre en 6. C’est l’effet de la carte, pas un nouveau tirage." : "Tu gardes le tirage et la carte reste disponible pour un lancer plus difficile."}</p>
      </div> : <p>{verdict?.target} {verdict?.target === 1 ? "réussite demandée" : "réussites demandées"}. Dès 4, un dé compte comme une réussite.</p>}
      <footer>
        {!choice ? <><button type="button" data-kq-first-decision-keep onClick={() => setChoice("keep")}>Garder le lancer</button><button type="button" data-kq-first-decision-card onClick={() => setChoice("card")}><Sparkles size={16} aria-hidden="true" />Jouer la carte prêtée</button></> :
        <><button type="button" data-kq-first-decision-replay onClick={() => setChoice(choice === "card" ? "keep" : "card")}>Essayer l’autre choix</button><button type="button" onClick={close}>Revenir à ma partie</button></>}
      </footer>
    </dialog>
  </div>;
}
