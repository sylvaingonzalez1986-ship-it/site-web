"use client";
import { Droplets, Wind, Sprout, Worm } from "lucide-react";
import { useId, useState } from "react";
import styles from "./KqContextCourse.module.css";

const lenses = [
  { id: "water", label: "Eau", Icon: Droplets, ingredient: "Vermiculite", effect: "Retient l’eau plus longtemps." },
  { id: "air", label: "Air", Icon: Wind, ingredient: "Perlite", effect: "Laisse plus de place à l’air autour des racines." },
  { id: "reserve", label: "Réserve", Icon: Sprout, ingredient: "Lombricompost", effect: "Enrichit la réserve de nutriments du bac." },
  { id: "life", label: "Vie du sol", Icon: Worm, ingredient: "Vers de terre", effect: "Dans le jeu, ils transforment les résidus au fil du temps." },
] as const;
const points = [[78,102],[146,114],[202,98],[281,108],[109,144],[239,154],[293,151],[70,173],[177,180],[263,187]];

export function KqSubstrateCutaway({ title }: { title?: string } = {}) {
  const pattern = useId();
  const [selected, setSelected] = useState<(typeof lenses)[number]["id"]>("water");
  const layer = lenses.find(layer => layer.id === selected) ?? lenses[0];

  return <figure className={styles.cutaway} data-substrate-cutaway={selected}>
    <figcaption className={styles.cutawayTitle}>{title ? <span>{title}</span> : <><strong>Le bac en coupe</strong><span>Ajouts mélangés au terreau</span></>}</figcaption>
    <svg viewBox="0 0 360 207" aria-hidden="true" focusable="false" className={styles.bedDrawing}>
      <defs><pattern id={pattern} width="46" height="32" patternUnits="userSpaceOnUse">
        <path d="M4 13l4-3 5 1m13 12 4 2 6-2m4-18 3 2M0 27l4 2m17-18 3 2" fill="none" stroke="#542f25" strokeWidth="1.5" opacity=".62"/>
        <path d="M9 24l4-2m18-9 5-2m-20-5 3 1" stroke="#be8250" strokeWidth="2" strokeLinecap="round"/>
      </pattern></defs>
      <ellipse cx="180" cy="199" rx="157" ry="7" fill="#28483b" opacity=".13"/>
      <path d="M35 79l25-13h241l24 13v108l-18 10H45l-10-10z" fill="#946036" stroke="#27352a" strokeWidth="3" strokeLinejoin="round"/>
      <path d="M45 87h262v98H45z" fill="#855438"/>
      <path d="M45 87h262v98H45z" fill={`url(#${pattern})`}/>
      <path d="M35 79l25-13h241l24 13-18 10H45z" fill="#ad8955" stroke="#27352a" strokeWidth="2"/>
      <path d="M62 76l15-3 10 2 12-4 17 4 16-2 14 2 24-3 20 2m35 1 21-4 13 3 17-2 15 3" fill="none" stroke="#6d512f" strokeWidth="2"/>
      <path d="M33 87l13 3v96h262V90l18-9v108l-17 9H44l-12-10z" fill="#bc8a54" stroke="#27352a" strokeWidth="2.5" strokeLinejoin="round"/>
      <path d="M49 191h255m9-73 7-5m-8 43 7-5M37 112v17m0 22v20" stroke="#6c482e" strokeWidth="2" strokeLinecap="round"/>
      {lenses.filter(({id}) => id !== "life").map(({id}) => <g key={id} opacity={id===selected?1:.32}>
        {points.map(([x,y],i) => {
          const cx = x + (id==="air"?12:id==="reserve"?-9:0), cy = Math.min(179, y + (id==="air"?7:id==="reserve"?-9:0));
          return id==="water" ? <path key={i} d={`M${cx} ${cy-6}q-11 13 0 12q11 1 0-12z`} fill="#81d3e4" stroke="#203d46" strokeWidth="1.4"/>
          : id==="air" ? <path key={i} d={`M${cx-5} ${cy-2}l5-4 6 5-2 6h-7z`} fill="#fff3cd" stroke="#514137" strokeWidth="1.3"/>
          : <path key={i} d={`M${cx-5} ${cy}q2-7 8-4q6 4 0 9q-7 2-8-5z`} fill="#f3a450" stroke="#53382c" strokeWidth="1.4"/>;
        })}
      </g>)}
      <g opacity={selected === "life" ? 1 : .28} strokeLinecap="round" fill="none">
        <path d="M92 159q8-11 20-6t16-8m102-5q12-9 19 2t18-6" stroke="#442d28" strokeWidth="9"/>
        <path d="M92 159q8-11 20-6t16-8m102-5q12-9 19 2t18-6" stroke="#e9a485" strokeWidth="5"/>
        <path d="M97 155l3 5m12-7 1 4m126-17-1 5m14 2 4-2" stroke="#914c3c" strokeWidth="1.3"/>
        <path d="M83 74l9-7 15 2-11 5zm165 2 8-7 16 3-10 5z" fill="#dbb955" stroke="#5d422b" strokeWidth="1.5"/>
      </g>
      <g fill="none" stroke="#f9da9e" strokeLinecap="round">
        <path d="M178 78c-4 21 9 23 3 45s-2 36 4 60m-6-88q-21 7-31 31l-16 13m48-40q23 10 33 32l19 11m-51-17q-22 8-30 41m31-29 16 16 7 19" strokeWidth="2.7"/>
        <path d="M155 118l-15 3-12 9m18-3-3 15m65-20 18 2 12 9m-19 2 4 18m-65-6-13 6-10 15m30-13 2 16m28-21 16 6m-15 2 1 14" strokeWidth="1.3"/>
      </g>
      <g stroke="#254b34" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M178 78c7-21-1-38 2-65" fill="none" strokeWidth="3"/>
        <path d="M180 31q-17-10-19-24 19 1 19 24q4-18 25-21-5 18-25 21zM181 48q-21 1-39-21 28-2 39 21q9-22 40-20-11 20-40 20zM181 64q-24 2-38-11 24-7 38 11q12-15 34-10-14 14-34 10z" fill="#7fa061"/>
        <path d="M179 46l-20-11m23 12 22-12m-24 28-19-7m22 7 18-6" fill="none" strokeWidth="1.4"/>
      </g>
    </svg>
    <div className={styles.lenses} role="group" aria-label="Explorer le mélange">
      {lenses.map(({ id, label, Icon }) => <button key={id} type="button" aria-pressed={id === selected}
        data-cutaway-lens={id} onClick={() => setSelected(id)}><Icon aria-hidden="true" size={18}/>{label}</button>)}
    </div>
    <p className={styles.lensEffect} aria-live="polite"><layer.Icon aria-hidden="true" size={17}/><strong>{layer.ingredient}</strong><span>{layer.effect}</span></p>
  </figure>;
}
