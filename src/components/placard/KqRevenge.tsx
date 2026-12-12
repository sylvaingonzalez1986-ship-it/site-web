"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { KqOfficialBattle, KqOfficialFlower } from "@/lib/kanab-quest-api";
import { readRevenge, revengeLabels, revengeLots, revengeProgress, revengeProposal, revengeTarget, soloGoals,
  type RevengeBook, type RevengeGoal } from "@/lib/kq-revenge";
import { useKqStaffRecoveryOwner } from "./KqStaffRecoveryContext";
import styles from "./KqRevenge.module.css";

type Props = { flowers: readonly KqOfficialFlower[]; battles: readonly KqOfficialBattle[]; battle?: KqOfficialBattle };
const lever: Record<RevengeGoal["stat"], string> = {
  regularity: "Essaie un autre équipement de départ et compare les étapes réussies.",
  mastery: "Compare les réussites critiques et les cartes jouées sur les deux parcours.",
  appearance: "Note le résultat de la Récolte et la qualité finale de chaque lot.",
  aroma: "Compare les résultats de fin de parcours, notamment au Séchage.",
  vigor: "Compare les trois premières étapes, de la Germination à la Croissance.",
  cannabinoids: "Compare l’indice de jeu, pas les taux en pourcentage.",
};
const changed = "kq:revenge-changed";
function subscribe(refresh: () => void) {
  window.addEventListener(changed, refresh);
  window.addEventListener("storage", refresh);
  return () => { window.removeEventListener(changed, refresh); window.removeEventListener("storage", refresh); };
}
const fmt = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const signed = (n: number) => (n > 0 ? "+" : "") + fmt(n);
const code = (g: RevengeGoal) => [g.lot.id, g.stat, g.round ?? ""].join(":");
const title = (g: RevengeGoal) => g.round ? "Ma revanche" : "Record solo";
function label(goal: RevengeGoal) {
  const value = goal.lot.stats[goal.stat]!;
  return `${goal.lot.variety} · ${revengeLabels[goal.stat]} ${fmt(value)} → ${fmt(revengeTarget(value))}`;
}
function getRaw(key: string) {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function write(key: string, previous: string | null, book: RevengeBook) {
  try {
    if (getRaw(key) !== previous) return false;
    window.localStorage.setItem(key, JSON.stringify(book));
    window.dispatchEvent(new Event(changed));
    return true;
  } catch { return false; }
}

export function KqRevenge(props: Props) {
  const owner = useKqStaffRecoveryOwner();
  return owner ? <PersonalGoal key={owner} storageKey={"kq:revenge:v1:"+owner} {...props}/> : null;
}

function PersonalGoal({storageKey, flowers, battles, battle}: Props & {storageKey:string}) {
  const [choice, setChoice] = useState("");
  const [error, setError] = useState(false);
  const raw = useSyncExternalStore(subscribe, () => getRaw(storageKey), () => null);
  const {pin, earned} = useMemo(() => readRevenge(raw), [raw]);
  const lots = useMemo(() => revengeLots(flowers, battles), [flowers, battles]);
  const options = useMemo(() => {
    const proposals = (battle ? [battle] : battles).flatMap(item => {
      const goal = revengeProposal(item);
      return goal ? [goal] : [];
    });
    return [...proposals, ...soloGoals(lots)];
  }, [battle, battles, lots]);
  const goal = pin ?? options.find(item => code(item) === choice) ?? options[0];
  const comparison = pin && revengeProgress(pin, lots);
  const success = comparison?.progress.complete;
  const completed = !!(pin && earned && code(earned.goal) === code(pin));
  useEffect(() => {
    if (!pin || completed || !comparison?.progress.complete) return;
    if (!write(storageKey, raw, {pin, earned: {goal:pin, result:comparison.result}})) {
      window.dispatchEvent(new Event(changed));
    }
  }, [pin, comparison, completed, storageKey, raw]);
  const result = pin && completed && earned ? revengeProgress(pin, [earned.result]) : comparison;
  function save(next?: RevengeGoal) {
    setError(!write(storageKey, raw, {pin:next, earned}));
    setChoice("");
  }
  if (!goal && !earned) return battle ? null : <p className={styles.empty}>{lots.length ? "Tous les records disponibles sont au plafond. Essaie une autre variété." : "Record solo : termine le trim et l’affinage d’une Fleur pour choisir un défi, sans duel."}</p>;
  return <section className={styles.note} data-kq-revenge aria-label="Défi personnel">
    {goal && <>
      <h3>{title(goal)}{pin ? " · suivi" : ""}</h3>
      {!pin && options.length > 1 ? <select aria-label="Choisir mon défi personnel" value={code(goal)} onChange={e => setChoice(e.target.value)}>
        {options.map(item => <option key={code(item)} value={code(item)}>{title(item)} · {label(item)} · v{item.lot.rules} · {item.lot.id.slice(0,6)}</option>)}
      </select> : null}
      <strong>{label(goal)}</strong>
      {goal.round && <p>Manche perdue la plus serrée : {goal.round}.</p>}
      <div role="status">
        {result ? <>
          <b>{fmt(result.progress.before)} → {fmt(result.progress.after)} : {signed(result.progress.delta)}{result.progress.complete
            ? " · Distinction : Défi relevé !" : ", encore "+fmt(result.progress.remaining)}</b>
          <p>Lot {result.result.id.slice(0,8)} · {result.result.source === "solo" ? "relevé solo, avant jury" : "verdict enregistré"}</p>
          {result.progress.changes.length > 0 && <p>{result.progress.changes.map(c => c.label+" "+signed(c.delta)).join(" · ")}</p>}
        </> : <p>{pin ? "En attente d’un autre lot comparable." : "Refais cette variété avec les mêmes règles. Même une défaite compte."}</p>}
      </div>
      <details>
        <summary>Comment progresser ?</summary>
        <p>Référence : {goal.lot.id.slice(0,8)} · règles v{goal.lot.rules} · {goal.lot.source === "solo" ? "relevé en réserve" : "duel"}. Seuls les lots récoltés après celui-ci comptent. Le solo part du meilleur résultat chargé pour chaque critère.</p>
        <p>{lever[goal.stat]} Les notes des Fleurs ne comprennent pas la part de hasard du jury. Une différence ne prouve pas sa cause. Un relevé solo peut évoluer avant le verdict.</p>
        <p>Sur cet appareil, sans consommer la Fleur ni changer le classement. Dernière distinction conservée.</p>
      </details>
      <button type="button" onClick={()=>save(pin ? undefined : goal)}>{pin ? completed || success ? "Choisir un nouveau défi" : "Retirer le défi" : "Épingler ce défi"}</button>
    </>}
    {earned && !completed && <p>Dernier défi relevé · {label(earned.goal)} · obtenu : {fmt(earned.result.stats[earned.goal.stat]!)}</p>}
    {(error || (success && !completed)) && <p role="alert">Enregistrement sur cet appareil non confirmé.</p>}
  </section>;
}
