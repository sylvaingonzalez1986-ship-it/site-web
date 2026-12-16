"use client";

import { RotateCcw } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { BuddieCard } from "@/components/lottery/BuddieCard";
import type { KqBuddie } from "@/lib/kanab-quest-game";
import { KqBuddieVarietyPopover } from "./KqBuddieVarietyPopover";
import styles from "./KqCultureRunHeader.module.css";

type Props = {
  title: string;
  zoneLabel?: string | null;
  contextLabel?: string;
  buddie?: KqBuddie;
  imageUrl?: string;
  xp: number | null;
  projectedQuality: number;
  pressure: number;
  farmObservation?: boolean;
  onReset?: () => void;
  compactStage?: string;
  priority?: ReactNode;
};

export function KqCultureRunStats({ xp, projectedQuality, pressure, farmObservation = false }: Pick<Props, "xp" | "projectedQuality" | "pressure" | "farmObservation">) {
  const number = (value: number) => value.toLocaleString("fr-FR");
  return <dl className={styles.stats} data-farm-stats={farmObservation || undefined} aria-label="Caractéristiques de la culture">
    {!farmObservation && <div><dt>XP</dt><dd>{xp === null ? <small>À vérifier</small> : number(xp)}</dd></div>}
    <div data-culture-quality><dt>Qualité estimée</dt><dd>{number(projectedQuality)} <small>pts</small></dd></div>
    {!farmObservation && <div data-pressure={pressure >= 3 ? "high" : undefined}><dt>Pression</dt><dd>{number(pressure)}<small> / 4</small></dd></div>}
  </dl>;
}

export function KqCultureRunHeader({ title, zoneLabel, contextLabel, buddie, imageUrl, xp, projectedQuality, pressure, farmObservation, onReset, compactStage, priority }: Props) {
  const panelId = useId();
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const isOpen = trigger !== null && buddie !== undefined;

  return <header className={styles.header} data-culture-run-header data-compact-zone={!!compactStage || undefined}>
    {buddie && <button type="button" className={styles.card} data-culture-variety-thumbnail
      aria-label={`Voir la fiche de ${buddie.name}`} aria-haspopup="dialog" aria-expanded={isOpen}
      aria-controls={isOpen ? panelId : undefined} onClick={event => {
        const button = event.currentTarget;
        setTrigger(current => current ? null : button);
      }}>
      <span aria-hidden="true">
        <BuddieCard code={buddie.code} name={buddie.name} rarity={buddie.rarity} cardNumber={buddie.cardNumber}
          imageUrl={imageUrl} sizes="(max-width: 760px) 57px, 76px" priority />
      </span>
    </button>}
    <div className={styles.summary}>
      {contextLabel && <p className={styles.eyebrow}>{contextLabel}</p>}
      <h1>{title}</h1>
      {compactStage ? <p className={styles.zone} data-zone-culture-stage>{compactStage}</p> : <>
        {zoneLabel && <p className={styles.zone}>{zoneLabel}</p>}
        <KqCultureRunStats xp={xp} projectedQuality={projectedQuality} pressure={pressure} farmObservation={farmObservation} />
      </>}
      {priority}
    </div>
    {onReset && <button type="button" className={styles.reset} onClick={onReset}><RotateCcw aria-hidden="true" /> Recommencer</button>}
    {trigger && buddie && <KqBuddieVarietyPopover id={panelId} buddie={buddie} imageUrl={imageUrl}
      anchor={trigger} trigger={trigger} onClose={() => setTrigger(null)} />}
  </header>;
}
