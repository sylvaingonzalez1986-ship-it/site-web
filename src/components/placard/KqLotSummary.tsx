import type { ReactNode } from "react";
import { getKqLotSummary, type KqLotSummarySource } from "@/lib/kanab-quest-lot-summary";
import { KqProgressMeter } from "./KqVisuals";
import { KqBuddieFlavors } from "./KqBuddieFlavors";
import styles from "./KqLotSummary.module.css";
import { postHarvestPassport, postHarvestReference } from "@/lib/kq-postharvest-passport";
import { KqPostHarvestRibbon, type KqPostHarvestStage } from "./KqPostHarvestRibbon";

const number = (value: number) => value.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const dateLabel = (value: string) => new Date(value).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** A shared, unframed lot sheet. Screen-specific decisions stay beside their own costs. */
export function KqLotSummary({ source, level = 3, artwork, selected = false, compact = false, lotReference, lead, primaryAction, children, journey, postHarvest }: {
  source: KqLotSummarySource; level?: 3 | 4; artwork?: ReactNode; selected?: boolean; compact?: boolean; lotReference?: string; lead?: ReactNode; primaryAction?: ReactNode; children?: ReactNode;
  journey?: { state?: string; notice?: ReactNode; primary?: ReactNode; alternatives?: ReactNode; stage?: KqPostHarvestStage };
  postHarvest?: { sharedDetails?: boolean; stage: KqPostHarvestStage; state?: string; action?: ReactNode; container?: ReactNode; containerFirst?: boolean; preparation?: ReactNode; result?: ReactNode };
}) {
  const lot = getKqLotSummary(source);
  const passport = postHarvestPassport(source);
  const varietyCode = source.kind === "product" ? source.stock.varietyCode : source.kind === "raw" ? source.lot.varietyCode : undefined;
  const Heading = level === 4 ? "h4" : "h3";
  const ordinary = source.kind === "harvest" && (!source.row.drying || !!source.row.lot);
  const zone = source.kind === "harvest" && source.row.lot?.origin?.zoneName;
  const facts = <dl className={styles.facts} data-harvest-facts>
    <div>
      <dt>{lot.quantity.label}</dt>
      <dd>{lot.quantity.grams === null ? "À confirmer" : <>
        {number(lot.quantity.grams)} g{lot.quantity.equivalent && <small>{journey ? "équiv. fleurs" : "équivalent fleurs"}</small>}
      </>}</dd>
    </div>
    <div data-lot-quality>
      <dt>{lot.quality.label}</dt>
      <dd>{lot.quality.value === null ? "À confirmer" : <>{number(lot.quality.value)} <span>{lot.quality.unit}</span></>}</dd>
    </div>
  </dl>;
  if (journey) return <div className={styles.journeySheet} data-lot-summary={lot.flowerId}>
    <div>
    <header className={styles.journeyHeader}>
      {artwork ? <div className={styles.journeyArt} aria-hidden="true">{artwork}</div> : null}
      <div><Heading>{lot.name}</Heading>
      <strong className={styles.journeyState} data-lot-state data-curing-status>{journey.state ?? lot.state}</strong>
      <p className={styles.reference}>{ordinary ? <>
        {zone && <>{zone} · </>}{lot.harvestedAt ? <time dateTime={lot.harvestedAt}>{dateLabel(lot.harvestedAt)}</time> : "Date à confirmer"}
      </> : <>Lot {lot.flowerId.slice(0, 8)}</>}{lotReference && <> · lot {lotReference}</>}{selected ? " · sélectionné" : ""}</p></div>
    </header>
    {ordinary && facts}
    </div>
    {journey.notice && <div className={styles.journeyStatus}>{journey.notice}</div>}
    {journey.primary ? <div className={styles.journeyPrimary}>{journey.primary}</div> : null}
    <details className={styles.journeyDetails} data-harvest-lot-details>
      <summary>{journey.alternatives ? "Actions et détails" : "Détails du lot"}</summary>
      {journey.alternatives}
      {journey.stage && <KqPostHarvestRibbon stage={journey.stage} label={journey.state ?? lot.state} {...passport} />}
      {ordinary ? <p>Référence du lot : {lotReference ?? lot.flowerId.slice(0, 8)}</p> : lot.harvestedAt && <p>Récolté le <time dateTime={lot.harvestedAt}>{dateLabel(lot.harvestedAt)}</time></p>}
      {!ordinary && facts}
      {lot.progress !== null ? <div className={styles.progress} data-curing-progress><KqProgressMeter label="Affinage" value={lot.progress} max={100} valueLabel={`${Math.floor(lot.progress)} %`} /></div> : null}
      {lot.quantity.equivalent ? <p className={styles.scope}>Hors paquets déjà emballés dans Commerce.</p> : null}
    </details>
  </div>;
  const details = <>
    {compact ? <p className={styles.reference}>Lot {lot.flowerId.slice(0, 8)}{lot.productId ? ` · produit ${lot.productId.slice(0, 8)}` : ""}{lot.harvestedAt ? <> · récolté le <time dateTime={lot.harvestedAt}>{dateLabel(lot.harvestedAt)}</time></> : " · date de récolte à confirmer"}</p> : null}
    {!lead ? <p className={styles.next}>{lot.next}</p> : null}
    {children ? <div className={styles.actions}>{children}</div> : null}
    {lot.juryScore !== undefined ? compact ? <p className={styles.next}>Note du jury : {number(lot.juryScore)} / 10 au verdict. La conservation peut faire évoluer la qualité actuelle.</p> : <details className={styles.details}><summary>Note du jury</summary><p>{number(lot.juryScore)} / 10 au verdict. La conservation peut faire évoluer la qualité actuelle.</p></details> : null}
  </>;
  if (postHarvest) return <div className={styles.postHarvest} data-lot-summary={lot.flowerId} data-postharvest-lot>
    <header className={styles.postIdentity}>
      {artwork && <div className={styles.artwork} aria-hidden="true">{artwork}</div>}
      <div><Heading>{lot.name}</Heading>{lotReference && <small className={styles.reference}>Lot {lotReference}</small>}<span className={styles.state} data-lot-state data-curing-status>{postHarvest.state??lot.state}</span>{selected && <span className={styles.selected}>Lot sélectionné</span>}</div>
    </header>
    {postHarvest.containerFirst && postHarvest.container && <div className={styles.containerAction} data-postharvest-container>{postHarvest.container}</div>}
    {facts}
    {!postHarvest.sharedDetails && <KqPostHarvestRibbon stage={postHarvest.stage} label={postHarvest.state??lot.state} {...passport} />}
    {postHarvest.sharedDetails && lot.readyAt && (lot.progress ?? 0) < 100 && <p className={styles.reference}>
      Fin d’affinage prévue le <time dateTime={lot.readyAt}>{dateLabel(lot.readyAt)}</time>
    </p>}
    {!postHarvest.preparation && lot.progress !== null && <div className={styles.progress} data-curing-progress><KqProgressMeter label="Affinage" value={lot.progress} max={100} valueLabel={`${Math.floor(lot.progress)} %`} /></div>}
    {postHarvest.preparation}
    {postHarvest.sharedDetails && !postHarvest.preparation && source.kind === "storage" && source.lot.trim?.status === "in-progress" && <p className={styles.reference}>{lot.next}</p>}
    {postHarvest.result}
    {lot.exposedGrams !== null && lot.exposedGrams > 0 && <p className={styles.warning}>{number(lot.exposedGrams)} g équiv. fleurs sans contenant · à ranger.</p>}
    {postHarvest.action && <div className={styles.nextAction} data-postharvest-next-action>{postHarvest.action}</div>}
    {!postHarvest.containerFirst && postHarvest.container && <div className={styles.containerAction} data-postharvest-container>{postHarvest.container}</div>}
    {children && <div className={styles.postNotes}>{children}</div>}
    {!postHarvest.sharedDetails && <details className={styles.details}><summary>Informations du lot</summary>
      <p>Lot {lotReference ?? lot.flowerId.slice(0, 8)}{lot.harvestedAt && <> · récolté le <time dateTime={lot.harvestedAt}>{dateLabel(lot.harvestedAt)}</time></>}</p>
      {lot.quantity.equivalent && <p>Hors paquets déjà emballés dans Commerce.</p>}
      {lot.readyAt && <p>Fin d’affinage le <time dateTime={lot.readyAt}>{dateLabel(lot.readyAt)}</time></p>}
      <p>{lot.next}</p>
    </details>}
  </div>;
  return <div className={styles.sheet} data-lot-summary={lot.flowerId}>
    <header className={styles.identity}>
      {artwork ? <div className={styles.artwork} aria-hidden="true">{artwork}</div> : null}
      <div><Heading>{lot.name}</Heading>{!compact ? <p className={styles.reference}>Lot {lotReference ?? lot.flowerId.slice(0, 8)}{lot.harvestedAt ? <> · récolté le <time dateTime={lot.harvestedAt}>{dateLabel(lot.harvestedAt)}</time></> : " · date de récolte à confirmer"}</p> : null}
        {compact && <small className={styles.compactPassport} data-passport-lot={lot.flowerId}>Lot {postHarvestReference(lot.flowerId)}</small>}
        {lot.productName ? <p className={styles.product}>{lot.productName}{lot.productId ? ` · produit ${lot.productId.slice(0, 8)}` : ""}</p> : null}
        {selected ? <span className={styles.selected}>Lot sélectionné</span> : null}
      </div>
    </header>
    {varietyCode ? <KqBuddieFlavors varietyCode={varietyCode} compact /> : null}
    <div className={styles.state} data-lot-state data-curing-status>{lot.state}</div>
    {lead}
    {primaryAction}
    {facts}
    {lot.quantity.equivalent ? <p className={styles.scope}>Hors paquets déjà emballés dans Commerce.</p> : null}
    {lot.progress !== null ? <div className={styles.progress} data-curing-progress><KqProgressMeter label="Affinage" value={lot.progress} max={100} valueLabel={`${Math.floor(lot.progress)} %`} /></div> : null}
    {lot.readyAt && !lead ? <p className={styles.timing}>{source.kind === "product" && source.stock.processingReadyAt === lot.readyAt ? "Fin de préparation" : "Fin d’affinage"} le <time dateTime={lot.readyAt}>{dateLabel(lot.readyAt)}</time></p> : null}
    {lot.exposedGrams !== null && lot.exposedGrams > 0 ? <p className={styles.warning}>{number(lot.exposedGrams)} g équivalent fleurs sans contenant · à ranger.</p> : null}
    {compact ? <details className={styles.details}><summary>Détails du lot et stockage</summary>{details}</details> : details}
  </div>;
}
