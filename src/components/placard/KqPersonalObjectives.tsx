"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { KQ_OBJECTIVE_OWNER_HEADER } from "@/lib/kq-objective-owner";
import { loicDiceProofKey, LOIC_TABLE_RETURN_URL } from "../../../public/kanab-quest/arene-v9/loic-session-v1.mjs";
import { ArrowRight, RefreshCw } from "lucide-react";
import { KQ_MISSION_COPY, type KqMissionTrack } from "@/lib/kanab-quest-missions";
import { getKqPersonalSimulationObjective, getKqSimulationFamilies, getKqArenaGoalRows, parseKqPersonalArenaObjective } from "@/lib/kq-personal-objectives";
import { KQ_NOTEBOOK_PRACTICED } from "@/lib/kq-notebook-practice";
import { KQ_NOTEBOOK_LEARNING_ROUTE, KQ_NOTEBOOK_LEARNING_CHANGED, readNotebookLearningProgress } from "@/lib/kq-notebook-learning";
import { useKqPinnedMissionCode } from "./KqPinnedMission";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import type { KqWorldLifeSource } from "@/lib/kq-world-life";
import { KqGestureArt } from "./KqGestureArt";
import { missionArt, missionCue } from "./kq-mission-cue";
import { KqPrintedArt } from "./KqPrintedArt";
import { ContestNotebookIllustration } from "@/components/contest/ContestNotebookIllustration";
import { KqProgressMeter } from "./KqVisuals";
import "./kq-estran.css";
import "./kq-typography.css";
import styles from "./KqPersonalObjectives.module.css";

type Path = "simulation" | "arena" | "notebook";
type Readings = { owner: string; missions: unknown; arena: unknown; loading: boolean; stale?: boolean };
const objectivePaths = [
  { id: "simulation", name: "Simulation", art: "warehouse" },
  { id: "arena", name: "Arène", art: "arena" },
  { id: "notebook", name: "Carnet" },
] as const;

export function KqPersonalObjectives({owner, onMission, onArena, onMissionReading}: {
  owner: string; onMissionReading?: (reading: KqWorldLifeSource["missions"], omitKeys: string[]) => void; onMission: (track?: KqMissionTrack) => void; onArena: (complete: boolean) => void;
}) {
  const api = useKqTutorialApi();
  const pinned = useKqPinnedMissionCode();
  const [path,setPath] = useState<Path>("simulation");
  const [reading,setReading] = useState<Readings | null>(null);
  const [proof,setProof] = useState<{owner:string; value:ReturnType<typeof readNotebookLearningProgress>}|null>(null);
  const [training,setTraining] = useState<{owner:string;value:boolean|null}|null>(null);
  const [history,setHistory] = useState<{owner:string;value:unknown;loading:boolean;stale?:boolean}|null>(null);
  const [revision,setRevision] = useState(0);
  useEffect(() => {
    if (api.isTutorial || !owner) return;
    const controller = new AbortController();
    let version = 0;
    async function read(url: string) {
      try {
        const response = await api.request(url, {cache:"no-store",headers:{[KQ_OBJECTIVE_OWNER_HEADER]:owner},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10_000)])});
        const echoed=response.headers.get(KQ_OBJECTIVE_OWNER_HEADER);
        const stale=response.status===409 || (response.ok && echoed!==null && echoed!==owner);
        return {value:response.ok&&echoed===owner ? await response.json() as unknown : null,stale};
      } catch { return {value:null,stale:false}; }
    }
    const refresh = async () => {
      const current = ++version;
      setReading(previous=>({owner,missions:null,arena:null,loading:true,stale:previous?.owner===owner&&previous.stale}));
      const [missions,arena] = await Promise.all([read("/api/arena/placard/missions"),read("/api/arena/placard/competition-v8?action=pulse")]);
      if (!controller.signal.aborted && current === version) {
        setReading({owner,missions:missions.value,arena:arena.value,loading:false,stale:missions.stale||arena.stale});
        const data = missions.stale || arena.stale ? null : missions.value as KqWorldLifeSource["missions"];
        // These simulation paths already have their own claimable reward display.
        const families = getKqSimulationFamilies(data);
        onMissionReading?.(data, families?.flatMap(family => family.missions.flatMap(m => ["mission:" + m.code, "claimed:" + m.code])) ?? []);
      }
    };
    void refresh();
    const unsub = api.subscribe(["focus","pageshow","arena:progress-updated","kq:missions-updated","kq:storage-updated","kq:market-updated","kq:commerce-updated","kq:staff-updated","kq:treasury-updated"], () => void refresh());
    return () => { controller.abort(); unsub(); onMissionReading?.(null, []); };
  },[api,owner,revision,onMissionReading]);
  // History can be heavier than the day's pulse. Only read it when the
  // player opens this specific tab, never from Quartier or another tab.
  useEffect(() => {
    if (api.isTutorial || !owner || path!=="arena") return;
    const controller = new AbortController();
    let version = 0;
    const refresh = async () => {
      const currentVersion = ++version;
      setHistory(previous=>({owner,value:null,loading:true,stale:previous?.owner===owner&&previous.stale}));
      let value:unknown=null,stale=false;
      try {
        const response=await api.request("/api/arena/placard/objectives-arena", {cache:"no-store",headers:{[KQ_OBJECTIVE_OWNER_HEADER]:owner},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10_000)])});
        const echoed=response.headers.get(KQ_OBJECTIVE_OWNER_HEADER);
        stale=response.status===409||(response.ok&&echoed!==null&&echoed!==owner);
        if(response.ok&&echoed===owner) value=await response.json();
      } catch { /* No inferred history. */ }
      if (!controller.signal.aborted && version===currentVersion) setHistory({owner,value,loading:false,stale});
    };
    void refresh();
    const unsub=api.subscribe(["focus","pageshow","arena:progress-updated"],()=>void refresh());
    return ()=>{controller.abort();unsub();};
  },[api,owner,path,revision]);
  useEffect(() => {
    if (api.isTutorial || !owner) return;
    const read = () => {
      setProof({owner,value:readNotebookLearningProgress(owner)});
      let value:boolean|null=null;
      try {value=/^loic-v9:[a-z0-9-]{8,64}$/i.test(window.localStorage.getItem(loicDiceProofKey(owner))??"");} catch { /* local storage unavailable */ }
      setTraining({owner,value});
    };
    read();
    window.addEventListener("storage",read);
    window.addEventListener(KQ_NOTEBOOK_PRACTICED,read);
    window.addEventListener(KQ_NOTEBOOK_LEARNING_CHANGED,read);
    window.addEventListener("pageshow",read);
    window.addEventListener("focus",read);
    return () => { window.removeEventListener("storage",read); window.removeEventListener(KQ_NOTEBOOK_PRACTICED,read); window.removeEventListener(KQ_NOTEBOOK_LEARNING_CHANGED,read); window.removeEventListener("pageshow",read);window.removeEventListener("focus",read); };
  },[api,owner]);
  if (api.isTutorial || !owner) return null;
  const current = reading?.owner === owner ? reading : null;
  if(current?.stale || (history?.owner===owner&&history.stale)) return <section className={styles.panel} data-kq-skin="estran" data-kq-signage="current" data-personal-objectives>
    <h2>Compte changé</h2><p role="alert">Recharge le jeu pour retrouver les objectifs de ton compte. Les progressions ne sont pas mélangées.</p>
    <button className={styles.action} type="button" onClick={()=>window.location.reload()}>Recharger le jeu</button>
  </section>;
  const simulation = getKqPersonalSimulationObjective(current?.missions,pinned);
  const arena = parseKqPersonalArenaObjective(current?.arena);
  const notebook = proof?.owner === owner && proof.value.available ? proof.value : null;
  const families=getKqSimulationFamilies(current?.missions);
  const ownHistory=history?.owner===owner ? history : null;
  const arenaRows=getKqArenaGoalRows(ownHistory?.value);
  const nextNotebook=notebook?.stages.find(stage=>!stage.done);
  const trainingDone=training?.owner===owner?training.value:null;
  const nextArena=arenaRows?.find(row=>row.current!==null&&row.current<row.target);
  const waiting = !current || current.loading;
  const mission = simulation.kind === "active" || simulation.kind === "ready" ? simulation.mission : null;
  const copy = mission ? KQ_MISSION_COPY[mission.code] : null;
  const pathStatus = { simulation: waiting ? "Lecture…" : simulation.kind === "ready" ? "Récompense" : simulation.kind === "active" ? "Défi actif" : simulation.kind === "complete" ? "Terminé" : "À vérifier", arena: waiting ? "Lecture…" : arena === "complete" ? "Déposée" : arena === "open" ? "À jouer" : "À vérifier", notebook: notebook ? `${notebook.count} / 6` : "À vérifier" };
  return <section className={styles.panel} data-kq-skin="estran" data-kq-signage="current" aria-labelledby="personalObjectiveTitle" data-personal-objectives>
    <div className={styles.heading}><div><h2 id="personalObjectiveTitle">Mes prochains défis</h2></div><button type="button" className={styles.refresh} onClick={() => setRevision(v=>v+1)} disabled={waiting} aria-label="Actualiser mes défis"><RefreshCw size={18}/></button></div>
    <div className={styles.paths} role="group" data-kq-palette="choices" aria-label="Choisir un parcours">
      {objectivePaths.map(item => <button key={item.id} type="button" data-objective-path={item.id} aria-pressed={path===item.id} onClick={()=>setPath(item.id)}>{item.id === "notebook" ? <ContestNotebookIllustration decorative className={styles.notebookArt} sizes="44px"/> : <KqPrintedArt kind={item.art} variant="destination"/>}<strong>{item.name}</strong><small>{pathStatus[item.id]}</small></button>)}
    </div>
    <div className={styles.detail} aria-live="polite">
      {path === "simulation" ? <>{waiting ? <p>Lecture de tes défis…</p> : mission && copy ? <>
        <div className={styles.currentTask}>
          <KqGestureArt kind={missionArt[mission.track]} size={48} />
          <div><span className={styles.status} data-state={simulation.kind}>{simulation.kind==="ready"?"Récompense disponible":simulation.kind==="active"&&simulation.reason==="pinned"?"Ton objectif épinglé":simulation.kind==="active"&&simulation.reason==="started"?"Défi commencé":"À découvrir"}</span>
          <h3>{copy.title}</h3></div>
        </div>
        <KqProgressMeter label={copy.progressLabel} value={mission.progress} max={mission.target} valueLabel={`${mission.progress.toLocaleString("fr-FR")} / ${mission.target.toLocaleString("fr-FR")}`} tone={simulation.kind==="ready"?"gold":"teal"} />
        {simulation.kind !== "ready" && <p>{missionCue(mission)}</p>}
        <button type="button" className={styles.action} onClick={()=>onMission(mission.track)}>{simulation.kind==="ready"?"Voir ma récompense":"Voir ce défi"}<ArrowRight size={18}/></button>
      </> : <><h3>{simulation.kind==="complete"?"Parcours de simulation terminé":"Défis à vérifier"}</h3><p>{simulation.kind==="complete"?"Retrouve tes étapes et tes récompenses acquises.":"Tes données ne sont pas confirmées. Aucun progrès n’est déduit."}</p><button className={styles.action} type="button" onClick={()=>onMission()}>Voir mes missions<ArrowRight size={18}/></button></>}
        {families && <details className={styles.more}><summary>Les 10 parcours de simulation</summary>
          <ul className={styles.steps}>{families.map(f=><li key={f.track}><div className={styles.stepHead}><KqGestureArt kind={missionArt[f.track]} size={36} /><strong>{f.label}</strong><small>{f.claimed} / {f.total} paliers</small></div>
          {f.state==="complete"?<p>Parcours terminé.</p>:f.current?<><p>{KQ_MISSION_COPY[f.current.code].title} · {f.state==="locked"?"Verrouillé":f.state==="unavailable"?"Récompense indisponible":f.state==="ready"?"Récompense disponible":`${f.current.progress} / ${f.current.target}`}</p><p>{f.guidance}</p></>:null}
          <button type="button" onClick={()=>onMission(f.track)}>Voir {f.label}</button></li>)}</ul>
        </details>}
      </> : path === "arena" ? waiting ? <p>Lecture de la journée…</p> : <>
        <span className={styles.status} data-state={arena}>{arena==="complete"?"Partie déposée":arena==="open"?"Journée en cours":"État non confirmé"}</span>
        <h3>{arena==="complete"?"Retrouver les duels du jour":arena==="open"?"La partie du jour":"Découvrir l’Arène"}</h3>
        <p>{arena==="complete"?"Partie classée enregistrée.":arena==="open"?"Partie classée ou entraînement libre.":"Vérifie ta partie dans l’Arène."}</p>
        {nextArena&&<div data-arena-next-objective><small>Prochaine distinction Arène</small><KqProgressMeter label={nextArena.title} value={nextArena.current!} max={nextArena.target} tone="teal"/></div>}
        <button type="button" className={styles.action} onClick={()=>onArena(arena==="complete")}>{arena==="complete"?"Voir mes duels":"Ouvrir l’Arène"}<ArrowRight size={18}/></button>
        <details className={styles.more}><summary>Parcours duelliste</summary>
          <p>Distinctions de progression, sans nouveau gain.</p>
          <ul className={styles.steps}>
            <li><div className={styles.stepHead}><strong>Premiers dés avec Loïc</strong><small data-done={trainingDone===true}>{trainingDone===true?"✓ Essai fait":trainingDone===false?"À essayer":"Non confirmé"}</small></div><p>Essai sur cet appareil, hors classement.</p><Link prefetch={false} className={`${styles.action} ${styles.secondary}`} href={LOIC_TABLE_RETURN_URL}>{trainingDone===true?"Revoir l’exercice":"Jouer les six étapes"}</Link></li>
            {!ownHistory||ownHistory.loading?<li><p>Lecture du championnat…</p></li>:arenaRows?arenaRows.map(row=><li key={row.id}><div className={styles.stepHead}><strong>{row.title}</strong><small data-done={row.current===row.target}>{row.current===null?"Non confirmé":row.current===row.target?"✓ Accompli":`${row.current} / ${row.target}`}</small></div>{row.current===row.target&&<p>{row.emblem}</p>}</li>):<li><p>Historique non confirmé. Aucun progrès n’est déduit.</p></li>}
          </ul>
        </details>
        <button type="button" className={`${styles.action} ${styles.secondary}`} onClick={()=>onMission("collection")}>Mes défis de collection<ArrowRight size={18}/></button>
        <button type="button" className={`${styles.action} ${styles.secondary}`} onClick={()=>onMission("jury")}>Jury des lots<ArrowRight size={18}/></button>
      </> : <>
        <span className={styles.status} data-state={notebook?.count===6?"complete":"practice"}>{notebook?"Exercice gratuit · sur cet appareil":"Historique local indisponible"}</span>
        <h3>{notebook?.count===6?"Parcours de découverte terminé":nextNotebook?.title??"Découvrir le Carnet"}</h3>
        {notebook&&<KqProgressMeter label="Découvertes du Carnet" value={notebook.count} max={6}/>}
        <p>Exercices fictifs sur cet appareil, sans achat, avis public ni gain.</p>
        <Link prefetch={false} className={styles.action} href={KQ_NOTEBOOK_LEARNING_ROUTE}>{notebook?.count===6?"Revoir mes exercices":"Ouvrir mes exercices"}<ArrowRight size={18}/></Link>
        {notebook&&<details className={styles.more}><summary>Les 6 étapes du Carnet</summary><ul className={styles.steps}>{notebook.stages.map(stage=><li key={stage.id}><div className={styles.stepHead}><strong>{stage.title}</strong><small data-done={stage.done}>{stage.done?"✓ Accompli":`${stage.current} / ${stage.target}`}</small></div></li>)}</ul></details>}
      </>}
    </div>
  </section>;
}
