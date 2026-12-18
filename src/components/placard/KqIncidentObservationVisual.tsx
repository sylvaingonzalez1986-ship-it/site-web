"use client";

import { useId, useState } from "react";
import { observationClue, type ClueDrawing } from "./kq-incident-observation-visual";
import styles from "./KqIncidentObservationVisual.module.css";

type Props = { symptoms: readonly string[]; observationId: string; disabled?: boolean };

function MagnifiedSign({ sign }: { sign: ClueDrawing }) {
  switch (sign) {
    case "flies":
    case "larvae":
    case "roots":
    case "wet":
      return <>
        <path d="M17 49Q30 42 46 48T83 49A33 33 0 0 1 17 49" fill="#946345" />
        <path d="M26 56l6 2m25 14 5-2m4-15 6 2m-34 11 4 2" stroke="#573e2b" strokeWidth="4" />
        {sign === "flies" && [32, 63].map(x => <g key={x} transform={`translate(${x} ${x === 32 ? 36 : 28})`}>
          <path d="M0 0Q-14-14-10-2L0 0Q8-16 10-5Z" fill="#b5eeeb" stroke="#173f37" />
          <path d="M-3-3L3 5" stroke="#172923" strokeWidth="5" />
        </g>)}
        {sign === "larvae" && [28, 53].map(x => <g key={x} transform={`translate(${x} 48)`}>
          <path d="M0 0q6-13 11-2l6 4" fill="none" stroke="#ffeeba" strokeWidth="7" />
          <circle cx="17" cy="2" r="4" fill="#142526" />
        </g>)}
        {sign === "roots" && <>
          <path d="M50 20V48" stroke="#5d8b40" strokeWidth="6" />
          <path d="M50 48L36 59L32 56M50 48L52 64L45 69M50 48L65 61M53 70L56 75" stroke="#ffedc5" strokeWidth="4" fill="none" />
        </>}
        {sign === "wet" && <path d="M50 20Q25 54 50 55Q75 54 50 20Z" fill="#46baca" stroke="#174c53" strokeWidth="3" />}
      </>;
    case "slow":
    case "droop":
    case "bent":
    case "curl":
      return <g stroke="#245232" strokeWidth="3" fill="#8bb449">
        <path d="M50 77Q43 48 52 34" fill="none" />
        {sign === "slow" ? <>
          <path d="M48 53Q22 57 22 33Q45 33 48 53M50 43Q47 21 68 19Q72 39 50 43" />
          <path d="M64 49V67M74 49V67" stroke="#945019" strokeWidth="6" />
        </> : sign === "droop" ?
          <path d="M50 34Q22 20 24 65Q43 62 50 34Q78 20 76 65Q57 62 50 34Z" /> :
          <path d="M48 53Q12 54 28 31Q39 23 37 39L32 38Q33 46 48 43M49 42Q64 41 59 27Q55 21 51 30Q44 19 61 19Q84 29 66 44L69 49L49 55Z" />}
      </g>;
  }

  const edge = sign === "edge" || sign === "dry" || sign === "inward";
  const veins = sign === "contrast" || sign === "veins";
  const tissue = sign === "yellow" ? "#efd04e" : sign === "pale" || sign === "contrast" ? "#ece885" :
    sign === "veins" ? "#b5d46d" : "#79aa55";
  const outline = "M50 14L64 32L60 31L71 48L66 46L71 60L66 58Q65 72 50 77Q35 72 34 58L29 60L34 46L29 48L40 31L36 32Z";
  return <g transform="rotate(29 50 50)">
    <path d={outline} fill={tissue} stroke="#23492e" strokeWidth="2.5" />
    {edge && <path d={outline} transform="translate(5 5) scale(.9)" fill="none"
      stroke={sign === "dry" ? "#94431e" : "#ffe884"} strokeWidth={sign === "inward" ? 9 : 5} />}
    <path d="M50 84V23M50 48L42 36M50 48L58 36M50 60L36 46M50 60L64 46M50 70L37 58M50 70L63 58"
      stroke={veins ? "#16552e" : "#355f33"} strokeOpacity={veins ? 1 : .45} strokeWidth={veins ? 4 : 2} fill="none" />
    {sign === "patch" && <path fill="#fff49c" d="M41 33Q53 37 54 51Q32 47 41 33M56 46Q71 57 55 68Q47 60 56 46M36 52L48 59L44 68Q35 65 36 52" />}
    {(sign === "marks" || sign === "spread") && <path d="M44 41l4 4m9 9 2 4m-18 2 2 1" stroke="#314428" strokeWidth={sign === "spread" ? 10 : 6} />}
    {(sign === "powder" || sign === "dust" || sign === "specks") &&
      Array.from({ length: 28 }, (_, i) => <circle key={i} cx={38 + i * 7 % 25} cy={38 + i * 13 % 29}
        r={sign === "specks" ? 1.4 : sign === "powder" ? 3 : 5} fill="#fffce7" opacity=".85" />)}
    {(sign === "tip" || sign === "deposit") && <path d="M50 16L61 31L54 28L48 34L40 30Z" fill="#91431a" />}
    {sign === "deposit" && <path d="M38 52l5 2m10 4 7 3m-9 5 1 1" stroke="#fff9cd" strokeWidth="5" />}
    {sign === "web" && <path d="M25 42L69 63L41 31L29 62L69 41L42 71L59 32" fill="none" stroke="white" strokeWidth="2" />}
    {(sign === "streak" || sign === "stripes") && <path d="M43 40L38 53M52 44L47 63M61 49L58 58" stroke="#e9f4f7" strokeWidth="5" />}
    {sign === "moving" && <path d="M32 44h7m3 13h8m-19 6h4" stroke="#fff3b1" strokeWidth="2" />}
    {(["dots", "group", "moving", "stripes", "slender"] as ClueDrawing[]).includes(sign) &&
      [[44,44],[55,57],[40,63],[51,39]].map(([x,y]) => <g key={x} transform={`translate(${x} ${y})`} fill="#182e26">
        {sign === "group" && <path d="M-5-3L5 3M5-3L-5 3M-5 0H5" stroke="#182e26" strokeWidth="2" />}
        <ellipse rx={sign === "slender" ? 1.8 : 3} ry={sign === "slender" ? 7 : sign === "group" ? 5 : 3} />
      </g>)}
  </g>;
}

export function KqIncidentObservationVisual(props: Props) {
  return <Observation key={props.observationId} {...props} />;
}

function Observation({ symptoms, disabled }: Props) {
  const [selected, setSelected] = useState<string>();
  const detail = useId();
  const index = Math.max(0, symptoms.findIndex(text => text === selected));
  const sentence = symptoms[index];
  if (!sentence) return null;
  const clues = symptoms.map(observationClue);
  const { drawing, zone } = clues[index];

  return <div className={styles.visual} data-incident-observation-visual="">
    <div className={styles.scene} role="img" aria-label={drawing ? "Schéma du signe sélectionné à la loupe" : "Silhouette de la plante"}>
      {zone && <span className={styles.marker} data-zone={zone} />}
      {drawing && <svg className={styles.lens} viewBox="0 0 100 100" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
        <path d="M75 75L92 92" stroke="#16352e" strokeWidth="15" />
        <path d="M75 75L92 92" stroke="#efa62e" strokeWidth="8" />
        <circle cx="50" cy="50" r="42" stroke="#173e34" strokeWidth="5" fill="#fff9dd" />
        <circle cx="50" cy="50" r="38" stroke="#ffc65b" strokeWidth="4" fill="#fff9dd" />
        <MagnifiedSign sign={drawing} />
      </svg>}
    </div>
    <div className={styles.buttons} role="group" aria-label="Signes observés">
      {clues.map(({ label }, i) => <button type="button" className={styles.clue} key={i}
        data-incident-clue="" disabled={disabled} aria-pressed={i === index} aria-controls={detail}
        onClick={() => setSelected(symptoms[i])}>{label}</button>)}
    </div>
    <div className={styles.detail} id={detail} data-incident-clue-detail="" aria-live="polite" aria-atomic="true">{sentence}</div>
  </div>;
}
