"use client";

import { useEffect, useRef, useState } from "react";
import { KqEmblem } from "./KqEmblem";
import { KqPrintedArt } from "./KqPrintedArt";
import type { createBuildingIsometricRenderer } from "./world/building-isometric-renderer";
import type { InteriorRoom } from "./world/interior-types";
import styles from "./KqCompetition.module.css";

const stations = [
  { id: "competition-table", label: "Table de dés", detail: "Choisir un mode" },
  { id: "competition-board", label: "Classement des duels", detail: "Consulter les scores" },
] as const;
type Station = typeof stations[number]["id"];
const room: InteriorRoom = {
  id: "competition", name: "L’Arène", width: 7.8, depth: 6.4, height: 3.2, spawn: [0,2.8],
  objects: [
    { id: "competition-table", kind: "cards", label: "Table de dés", href: "#table", x: 0, z: .20, width: 2.45, depth: 1.22, rotation: 0 },
    { id: "competition-board", kind: "board", label: "Classement des duels", href: "#classement", x: 2.68, z: -1.90, width: 1.82, depth: .70, rotation: 0 },
  ],
};

export function KqCompetitionHall({ onChoose }: { onChoose: (station: Station) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef<HTMLDivElement>(null);
  const runtime = useRef<ReturnType<typeof createBuildingIsometricRenderer> | null>(null);
  const [paused, setPaused] = useState(false);
  const playback = useRef(true);
  useEffect(() => {
    playback.current = !paused;
    runtime.current?.setMotion(!paused);
  }, [paused]);
  const choose = useRef(onChoose);
  useEffect(() => { choose.current = onChoose; }, [onChoose]);
  useEffect(() => {
    const node = canvas.current, surface = target.current;
    if (!node || !surface) return;
    let active = true;
    const unavailable = () => { surface.dataset.hallScene = "fallback"; };
    void import("./world/building-isometric-renderer").then(({ createBuildingIsometricRenderer }) => {
      if (!active) return;
      runtime.current = createBuildingIsometricRenderer(node, room, {
        ready: () => { surface.dataset.hallScene = "live"; },
        unavailable,
        hover: id => { surface.dataset.hallHover = id ?? ""; },
        choose: id => { if (id === "competition-table" || id === "competition-board") choose.current(id); },
      });
      runtime.current.setMotion(playback.current);
    }).catch(() => { if (active) unavailable(); });
    return () => { active = false; runtime.current?.dispose(); runtime.current = null; };
  }, []);
  return <div ref={target} className={styles.hall} data-hall-scene="loading">
    <div className={styles.hallStage}>
      <canvas ref={canvas} role="img" aria-label="Arène isométrique à ciel ouvert : deux chaises face à face autour d’une table de dés, avec le tableau de classement sur le côté." />
      <div className={styles.hallIllustration}>
        <button type="button" className={styles.hallHotspot} data-hall-hotspot="competition-table" aria-label="Table de dés dans l’illustration" onClick={() => onChoose("competition-table")} />
        <button type="button" className={styles.hallHotspot} data-hall-hotspot="competition-board" aria-label="Tableau des scores dans l’illustration" onClick={() => onChoose("competition-board")} />
      </div>
    </div>
    <div className={styles.hallSigns} aria-label="Les deux espaces de l’Arène">
      {stations.map(station => <button key={station.id} type="button" data-arena-station={station.id}
        data-sylvain-target={station.id === "competition-table" ? "arena-table" : "arena-board"}
        onFocus={() => runtime.current?.setFocus(station.id)} onBlur={() => runtime.current?.setFocus(null)}
        onClick={() => onChoose(station.id)}>
        <span className={styles.hallSignArt} aria-hidden="true">{station.id === "competition-table" ? <KqEmblem kind="dice" /> : <KqPrintedArt kind="arena" variant="destination" />}</span>
        <span><strong>{station.label}</strong><small>{station.detail}</small></span>
      </button>)}
    </div>
    <button type="button" className={styles.hallMotion} aria-pressed={paused} onClick={() => setPaused(value => !value)}>Pause des animations</button>
  </div>;
}
