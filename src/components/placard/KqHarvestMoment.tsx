"use client";

import { KqEarnedMission } from "./KqEarnedMission";
import Image from "next/image";
import { ArrowRight, Scale, Sprout } from "lucide-react";
import { useId } from "react";
import type { KqOfficialFlower } from "@/lib/kanab-quest-api";
import { getKqRunProjection, type KqGameState } from "@/lib/kanab-quest-game";
import { getKqHarvestMoment } from "@/lib/kanab-quest-harvest-moment";
import { KqBedFlowerContribution } from "./KqBedFlowerContribution";
import { KqHarvestCompositionSummary } from "./KqHarvestCompositionSummary";
import styles from "./KqHarvestMoment.module.css";
import { KQ_DRYING_METHODS } from "@/lib/kq-drying-method";

export type KqHarvestMomentProps = {
  state: KqGameState;
  flowers?: readonly KqOfficialFlower[];
  runId?: string | null;
  artwork?: { src: string; alt: string };
  /** True only for a completion received in this visit, never a restored run. */
  fresh: boolean;
  onContinue?: () => void;
  transferPending?: boolean;
};

const number = (value: number) => value.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

/** Replaces the harvest hero; the detailed campaign and card sheets stay below. */
export function KqHarvestMoment({ state, flowers, runId, artwork, fresh, onContinue, transferPending }: KqHarvestMomentProps) {
  const titleId = useId();
  const result = getKqHarvestMoment(state, flowers, runId);
  if (!result) return null;
  const alive = result.outcome === "harvest";
  const lost = result.outcome === "dead" || result.outcome === "empty";
  const campaign = !!state.campaign;
  const harvestedZone = !campaign && state.warehouse?.version === 2 && state.warehouse.zoneId
    ? state.warehouse.zones.find(zone => zone.id === state.warehouse?.zoneId)
    : undefined;
  const quality = result.qualityRange;
  const soloTier = alive && !campaign && quality && Number.isFinite(state.quality)
    ? getKqRunProjection(state).tier
    : null;
  const qualityText = quality
    ? quality.min === quality.max ? number(quality.min) : `${number(quality.min)}–${number(quality.max)}`
    : "—";
  const illustration = artwork ?? {
    src: lost ? "/app/kanab-quest/reactions/stages-v3/recolte-dead.webp" : "/app/kanab-quest/stages/sylvain-recolte-v1.webp",
    alt: lost ? "" : "Loïc présente la récolte",
  };
  const reserveConfirmed = alive && result.confirmedFlowers === result.rows.length;
  const soloAdjustments = !campaign ? result.rows[0].adjustments : [];
  const savedFlower = !campaign ? flowers?.find(item => item.id === result.rows[0].flowerId) : undefined;
  const storedStage = savedFlower?.storage?.stage;
  const dryingMethod = state.cultureCycle?.dryingMethod;
  const recordedLoss = soloAdjustments.find(adjustment => adjustment.label === "Santé et incidents" && adjustment.grams < 0);
  const postHarvest = transferPending
    ? { label: "Au Séchoir", detail: "L’affinage commencera après le transfert. Vérifie la place au Stockage depuis le Séchoir.", action: "Voir le lot au Séchoir" }
    : storedStage === "curing"
      ? { label: "Affinage en cours", detail: "Le lot est au Stockage. Tu peux faire le trim à l’Atelier pendant l’attente.", action: "Suivre l’affinage" }
      : storedStage === "ready"
        ? { label: "Affinage terminé", detail: "Ouvre le lot pour voir les actions disponibles.", action: "Voir le lot au Stockage" }
        : campaign
          ? { label: "Suivi par lot", detail: "Chaque bac garde son lot. Ouvre celui que tu veux suivre.", action: "Voir les lots de la campagne" }
          : { label: "Stockage à vérifier", detail: "La quantité récoltée ne confirme pas que le lot est rangé.", action: "Vérifier le Stockage" };
  return <section
    className={styles.moment}
    data-harvest-moment
    data-outcome={result.outcome}
    data-guide-harvest-confirmed={reserveConfirmed || undefined}
    data-guide-flower-id={alive && !campaign ? result.rows[0].flowerId ?? undefined : undefined}
    data-loic-lot-run={!campaign ? runId : undefined}
    data-loic-lot-zone={harvestedZone?.id}
    data-fresh={fresh && alive || undefined}
    aria-labelledby={titleId}
  >
    <div className={styles.illustration}>
      <Image src={illustration.src} alt={illustration.alt} width={280} height={280}
        sizes="(max-width: 480px) 110px, (max-width: 760px) 150px, 230px" />
    </div>
    <div className={styles.content}>
      <span className={styles.eyebrow}>{campaign ? `${result.rows.length} Buddies · campagne terminée` : "Culture terminée"}</span>
      <h1 id={titleId}>{alive ? "La récolte est là." : lost ? "Aucune récolte cette fois." : "Le temps du bilan."}</h1>
      {soloTier ? <p className={styles.identity} data-harvest-identity>
        {result.rows[0].varietyName} · <strong>{soloTier}</strong>
        {harvestedZone && <><br /><small data-harvest-origin>{harvestedZone.name} · {state.warehouse!.activeAreaM2} m²</small></>}
      </p> : null}
      {!lost ? <dl className={styles.metrics}>
        <div>
          <dt><Scale aria-hidden="true" />{campaign ? "Total récolté" : "Récolté"}</dt>
          <dd>{result.totalGrams === null ? "—" : <>{number(result.totalGrams)} <small>g</small></>}</dd>
          {result.totalGrams === null ? <span>Quantité indisponible</span> : null}
        </div>
        <div>
          <dt><Sprout aria-hidden="true" />Qualité de culture{campaign ? " par variété" : ""}</dt>
          <dd>{qualityText}{quality ? <small> points</small> : null}</dd>
          {!quality ? <span>Qualité indisponible</span> : null}
        </div>
      </dl> : null}
      {lost && <p>Regarde où la culture s’est arrêtée avant de préparer le prochain semis.</p>}
      {!alive && !lost && <p>Les valeurs de cette récolte ne sont pas encore disponibles.</p>}
      {reserveConfirmed && onContinue && <KqEarnedMission harvest key={runId} />}
      {alive && onContinue && <>
        <p data-harvest-location><strong>{postHarvest.label}</strong> · {postHarvest.detail}</p>
        <button type="button" className={styles.continue} onClick={onContinue}>
          {postHarvest.action} <ArrowRight aria-hidden="true" />
        </button>
      </>}
      {alive && !campaign && dryingMethod && <p data-harvest-drying-method>
        <strong>{KQ_DRYING_METHODS[dryingMethod.code].title}</strong>
        {state.care && <> · Effet du séchage : jusqu’à −{dryingMethod.aromaLoss} pts sur le potentiel aromatique simulé.</>}
        {dryingMethod.code === "rack-wet-trim" ? " Trim déjà fait." : ""}
      </p>}
      {alive && !campaign && state.cultureCycle?.dryingAir?.humidity && <p data-harvest-drying-rh>
        Prévision au chargement · Humidité de l’air · Pic {state.cultureCycle.dryingAir.humidity.peak} % · Fin {state.cultureCycle.dryingAir.humidity.end} %
      </p>}
      {alive && !campaign && state.cultureCycle?.spoiledDryGrams !== undefined && <p data-harvest-spoilage>
        <strong>{state.cultureCycle.spoiledDryGrams ? `−${number(state.cultureCycle.spoiledDryGrams)} g au Séchoir` : "Aucune perte au Séchoir"}</strong>
        {!!state.cultureCycle.spoiledDryGrams && " · Ces pertes sont déjà retirées du total."}
      </p>}
      {recordedLoss && <p data-harvest-recorded-loss><strong>−{number(-recordedLoss.grams)} g</strong> · Pertes de culture déjà déduites. Elles ne viennent pas du Stockage.</p>}
      {alive && !campaign && (result.potentialGrams !== null || soloAdjustments.length > 0) && <details className={styles.yieldDetails}>
        <summary>Comprendre le rendement</summary>
        <ul>
          {result.potentialGrams !== null && <li>Potentiel matériel · {number(result.potentialGrams)} g</li>}
          {soloAdjustments.map(adjustment => <li key={adjustment.label}>{adjustment.label} · {adjustment.grams > 0 ? "+" : ""}{number(adjustment.grams)} g</li>)}
        </ul>
      </details>}
      {alive && !campaign && <KqBedFlowerContribution profile={state.livingBedFlowerProfile} />}
      {alive && !campaign && (savedFlower?.cannabinoidReport || savedFlower?.terpeneReport) && <details className={styles.yieldDetails}>
        <summary>Composition du lot</summary>
        <KqHarvestCompositionSummary grams={result.totalGrams}
          cannabinoids={savedFlower.cannabinoidReport ? { ...savedFlower.cannabinoidReport, basis: "unspecified" } : null}
          terpenes={savedFlower.terpeneReport ? { report: savedFlower.terpeneReport, basis: "unspecified" } : null} />
      </details>}

    </div>
  </section>;
}
