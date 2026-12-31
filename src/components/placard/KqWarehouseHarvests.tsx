"use client";

import { KqLoadingSprout } from "./KqGameLoading";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CircleAlert, Clock3, MapPin, Package, RefreshCw, ShieldCheck, Swords } from "lucide-react";
import type { KqStorageLotLocation } from "@/lib/kq-storage-cell-view";
import type { KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { getKqHarvestStep, getKqStorageHarvestOverview, isKqHarvestBeforeJury, type KqHarvestMarketSection } from "@/lib/kanab-quest-harvests";
import { getKqTrimHref, getKqTrimPresentation } from "@/lib/kanab-quest-jury-readiness";
import { KQ_STORAGE_CONTAINER_ARTWORK } from "@/lib/kanab-quest-storage-artwork";
import { getOverflowQuote } from "@/lib/kq-overflow-sale";
import { getKqStorageLotIdentities } from "@/lib/kq-storage-lot-identity";
import { getKqStoragePlacementAvailability } from "@/lib/kanab-quest-storage-placement";
import { KqProgressMeter } from "./KqVisuals";
import { KqStoragePlacement } from "./KqStoragePlacement";
import { KqHarvestActionArt } from "./KqHarvestActionArt";
import { KqLotSummary } from "./KqLotSummary";
import { KqIndividualJuryScene, KqJuryPreparation } from "./KqIndividualJuryScene";
import { readKqIndividualJuryReceipt } from "@/lib/kanab-quest-storage";
import { postHarvestPassport, readLotPreparation } from "@/lib/kq-postharvest-passport";
import { KqPostHarvestRibbon, postHarvestStage } from "./KqPostHarvestRibbon";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import styles from "./KqWarehouseHarvests.module.css";

const known = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const mass = (grams: number) => grams >= 1_000
  ? `${(grams / 1_000).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} kg`
  : `${grams.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g`;
const score = (value: number) => value.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const dateLabel = (value: string) => Number.isFinite(Date.parse(value))
  ? new Date(value).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" })
  : null;

type Props = {
  storage: KqStorageSnapshot | null;
  freshJury?:{flowerId:string;judgedAt:string}|null;
  stockGrams?: number | null;
  storageReservedGrams?: number | null;
  storageCapacityGrams?: number | null;
  initialFlowerId?: string;
  initialJuryId?: string;
  runByFlowerId?: Readonly<Record<string, string>>;
  focusRequest?: number;
  onReturnToStorageCell?: () => void;
  lotLocations?: readonly KqStorageLotLocation[];
  onLocateStorageCell?: (id: string) => void;
  disabled?: boolean;
  error?: string;
  onRetry?: () => void;
  onOpenWorkshop: (flowerId: string, section?: KqHarvestMarketSection) => void;
  onOpenArena?: (flowerId: string) => void;
  onIndividualJury?: (flowerId: string) => Promise<boolean>;
  juryReturnView?: "harvests" | "workshop";
  onSellOverflow: (flowerId: string) => void;
  onPlace?: (flowerId: string, containerCode: string) => Promise<boolean>;
  onProtectOverflow?: (flowerId: string) => void;
  onOpenHarvests?: (flowerId?: string) => void;
  warehouseHref?: (flowerId: string) => string;
  showOverviewLink?: boolean;
  showCapacityDetails?: boolean;
};

export function KqWarehouseHarvests({ freshJury, storage, stockGrams, storageReservedGrams, storageCapacityGrams, initialFlowerId, initialJuryId, runByFlowerId, focusRequest = 0, onReturnToStorageCell, lotLocations, onLocateStorageCell, disabled = false, error, onRetry, onOpenWorkshop, onOpenArena, onIndividualJury, juryReturnView = "harvests", onSellOverflow, onPlace, onProtectOverflow, onOpenHarvests, warehouseHref, showOverviewLink = true, showCapacityDetails = true }: Props) {
  const api = useKqTutorialApi();
  // Only an explicit "Présenter au jury" action may open the preview.
  // Never perform a mutation on mount. Revalidate eligibility on the storage snapshot.
  const directJury = !api.isTutorial && !!initialJuryId && initialJuryId === initialFlowerId;
  const [juryOffer, setJuryOffer] = useState<string | null>(directJury ? initialJuryId : null);
  const section = useRef<HTMLElement>(null);
  const selectionNotice = useRef<HTMLDivElement>(null);
  const requestedFlower = useRef({ id: initialFlowerId, request: focusRequest });
  const focusedFlower = useRef<string | null>(null);
  const focusedVerdict = useRef<string | null>(null);
  // Container reservations and global stock are different quantities. Neither
  // substitutes for a lot's remaining stock when that information is missing.
  const capacity = storage ? storage.capacity.totalUnits / 10 : storageCapacityGrams;
  const reserved = storage ? storage.capacity.reservedUnits / 10 : storageReservedGrams;
  const hasCapacity = known(capacity) && known(reserved);
  const free = hasCapacity ? Math.max(0, capacity - reserved) : null;
  const { lots } = getKqStorageHarvestOverview(storage);
  const lotIdentities = useMemo(() => getKqStorageLotIdentities(storage?.lots ?? []), [storage]);
  const actionsDisabled = disabled || Boolean(error);
  const lotMass = lots.every(lot => known(lot.projection.capacity?.totalUnits))
    ? lots.reduce((sum, lot) => sum + lot.projection.capacity!.totalUnits / 10, 0) : null;
  const readyCount = lots.filter(lot => lot.projection.stage === "ready").length;
  const curingCount = lots.filter(lot => lot.projection.stage === "curing").length;
  const overflow = lots.reduce((sum, lot) => sum + (lot.projection.capacity?.overflowUnits ?? 0) / 10, 0);
  const selectedLot = initialFlowerId ? lots.find(lot => lot.flowerId === initialFlowerId) : undefined;
  const selection = !initialFlowerId ? "none" : error ? "unavailable" : !storage ? "loading" : selectedLot ? "selected" : "missing";

  useEffect(() => {
    if (requestedFlower.current.id !== initialFlowerId || requestedFlower.current.request !== focusRequest) {
      requestedFlower.current = { id: initialFlowerId, request: focusRequest };
      focusedFlower.current = null;
    }
    if (!initialFlowerId || selection === "loading" || focusedFlower.current === initialFlowerId) return;
    const frame = requestAnimationFrame(() => {
      const target = selection === "selected"
        ? Array.from(section.current?.querySelectorAll<HTMLElement>("[data-conservation-lot]") ?? []).find(node => node.dataset.conservationLot === initialFlowerId)
        : selectionNotice.current;
      if (!target) return;
      focusedFlower.current = initialFlowerId;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [initialFlowerId, focusRequest, selection, storage]);

  useEffect(() => {
    if(!freshJury)return;
    const key=`${freshJury.flowerId}:${freshJury.judgedAt}`;
    if(focusedVerdict.current===key)return;
    const frame=requestAnimationFrame(()=>{
      const target=Array.from(section.current?.querySelectorAll<HTMLElement>("[data-individual-jury-receipt]")??[]).find(n=>n.dataset.individualJuryReceipt===freshJury.flowerId);
      if(!target)return;
      focusedVerdict.current=key;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:"center",behavior:"instant"});
    });
    return ()=>cancelAnimationFrame(frame);
  },[freshJury,storage]);

  function retrySelection() {
    // An explicit retry may move back to the requested lot; routine polling
    // must never take focus away from a quantity, button or equipment choice.
    focusedFlower.current = null;
    onRetry?.();
  }

  return <section ref={section} className={styles.section} aria-label="Récoltes en conservation" data-conservation-summary data-sylvain-target="harvest"
    data-sylvain-seen={!api.isTutorial && storage && !error && !disabled && lots.length > 0 ? "harvest" : undefined} tabIndex={-1}>
    {!directJury && <header className={styles.heading}>
      <div><h3>Mes fleurs stockées</h3>
        {storage && lots.length > 0 && <div className={styles.counts} aria-label="État des lots">
          {known(lotMass) && <span><Package size={14} aria-hidden="true" /><b>{mass(lotMass)}</b></span>}
          <span><Check size={14} aria-hidden="true" /><b>{readyCount}</b> {readyCount > 1 ? "lots affinés" : "lot affiné"}</span>
          <span><Clock3 size={14} aria-hidden="true" /><b>{curingCount}</b> en affinage</span>
          {overflow > 0 && <span data-warning><CircleAlert size={14} aria-hidden="true" /><b>{mass(overflow)}</b> sans contenant</span>}
        </div>}
      </div>
      {showOverviewLink && (onOpenHarvests ? <button type="button" onClick={() => onOpenHarvests(initialFlowerId)}>Toutes mes récoltes <ArrowRight size={16} aria-hidden="true" /></button> : <Link href={`/arene/placard?view=harvests${initialFlowerId ? `&flower=${encodeURIComponent(initialFlowerId)}` : ""}`}>Toutes mes récoltes <ArrowRight size={16} aria-hidden="true" /></Link>)}
    </header>}

    {error && !initialFlowerId && <div className={styles.error} role="alert"><CircleAlert size={18} aria-hidden="true" /><span>{error}</span>{onRetry && <button type="button" disabled={disabled} onClick={onRetry}><RefreshCw size={15} aria-hidden="true" /> Réessayer</button>}</div>}
    {initialFlowerId && selection !== "selected" ? <div ref={selectionNotice} className={styles.selectionNotice} data-storage-selection={selection} tabIndex={-1} role={selection === "unavailable" ? "alert" : "status"}>
      <div><strong>Lot {initialFlowerId.slice(0, 8)}</strong><p>{selection === "loading" ? "Recherche dans le stockage…" : selection === "missing" ? "Ce lot n’apparaît plus dans le stockage. Il a pu être vendu ou transformé." : "Impossible de vérifier ce lot pour le moment."}</p>{selection === "unavailable" && error ? <small>{error}</small> : null}</div>
      {onRetry && selection !== "loading" ? <button type="button" data-storage-selection-retry disabled={disabled} onClick={retrySelection}><RefreshCw size={15} aria-hidden="true" /> Réessayer</button> : null}
    </div> : null}

    <div className={styles.lots}>
      {lots.map(lot => {
        if (directJury && lot.flowerId !== initialFlowerId) return null;
        const { projection } = lot;
        const juryReceipt=readKqIndividualJuryReceipt(lot.individualJury);
        const juryPreparation=readLotPreparation(lot,storage?.serverNow);
        const ready = projection.stage === "ready";
        const beforeJury = !juryReceipt && isKqHarvestBeforeJury(lot);
        const step = getKqHarvestStep(juryReceipt?"burned":lot.flowerStatus, projection, lot.trim);
        const trim = getKqTrimPresentation(lot.trim);
        const needsTrim = !juryReceipt && lot.flowerStatus === "available" && trim.status !== "ready";
        const inDuel = step === "duel" || step === "queued";
        const juryLabel = inDuel ? "Suivre le duel" : "Présenter au jury";
        const juryHref = `/arene/placard?view=arena&flower=${encodeURIComponent(lot.flowerId)}&from=${juryReturnView}&fromSection=storage&fromFlower=${encodeURIComponent(lot.flowerId)}`;
        const lotCapacity = projection.capacity;
        const total = known(lotCapacity?.totalUnits) ? lotCapacity.totalUnits / 10 : null;
        const surplus = lotCapacity?.overflowUnits ?? 0;
        const protectedGrams = known(lotCapacity?.protectedUnits) ? lotCapacity.protectedUnits / 10 : null;
        const readyDate = dateLabel(projection.readyAt);
        const allocations = lotCapacity?.allocations ?? [];
        const representative = [...allocations].sort((a, b) => b.storedUnits - a.storedUnits)[0];
        const artwork = representative ? KQ_STORAGE_CONTAINER_ARTWORK[representative.containerCode] : null;
        const containerCount = allocations.reduce((sum, item) => sum + item.quantity, 0);
        const placement = getKqStoragePlacementAvailability(storage, lot.flowerId);
        const canChooseContainer = Boolean(storage && onPlace && step !== "empty");

        const lotReference = lotIdentities.get(lot.flowerId)?.reference;
        const selected = selection === "selected" && lot.flowerId === initialFlowerId;
        const reviewing = juryOffer === lot.flowerId && juryPreparation.eligible;
        const compactPlacement = !api.isTutorial && !reviewing && !directJury && canChooseContainer
          && known(total) && total > 0 && lotCapacity?.overflowUnits === 0 && protectedGrams === total
          && allocations.length > 0 && (step === "jury" || step === "ready" || (step === "curing" && !beforeJury));
        const container = !reviewing && !(directJury && juryReceipt) && storage && onPlace && canChooseContainer ? <KqStoragePlacement compact={compactPlacement} storageError={error} snapshot={storage} flowerId={lot.flowerId} disabled={actionsDisabled} onPlace={onPlace} onRetry={onRetry} /> : null;
        const pastVerdict = !!juryReceipt && lots.length > 1 && !selected && !directJury && !api.isTutorial && freshJury?.flowerId !== lot.flowerId;
        const verdict = juryReceipt ? <div data-individual-jury-receipt={lot.flowerId} data-guide-jury-verdict="true" data-guide-flower-id={lot.flowerId} data-sylvain-target="individual-jury" role="status" tabIndex={-1}><KqIndividualJuryScene flowerId={lot.flowerId} receipt={juryReceipt} animate={freshJury?.flowerId===lot.flowerId && freshJury.judgedAt===juryReceipt.judgedAt} offerUnits={selected || freshJury?.flowerId===lot.flowerId ? known(lotCapacity?.totalUnits) ? lotCapacity.totalUnits : null : undefined}/></div> : undefined;
        const lotActions = <div className={styles.lotAction}>
              {needsTrim && <>
                {!api.isTutorial && <Link className={canChooseContainer ? styles.protect : styles.action} data-open-trim={lot.flowerId} href={getKqTrimHref(lot.flowerId, juryReturnView, "storage")} aria-disabled={actionsDisabled || undefined} onClick={event => { if (actionsDisabled) event.preventDefault(); }}><KqHarvestActionArt gesture="trim" />{trim.buttonLabel}<ArrowRight size={16} aria-hidden="true" /></Link>}
                {trim.status === "unknown" && onRetry && <button type="button" className={styles.protect} data-refresh-trim={lot.flowerId} disabled={disabled} onClick={onRetry}><RefreshCw size={16} aria-hidden="true" />Actualiser</button>}
              </>}
              {step === "storage" ? onRetry ? <button type="button" className={styles.action} disabled={actionsDisabled} onClick={onRetry}>Vérifier le lot <RefreshCw size={16} aria-hidden="true" /></button> : <span>État du lot à vérifier</span> : beforeJury ? step === "jury" || inDuel ? <>
                {!inDuel&&onIndividualJury&&!api.isTutorial ? <>
                  {surplus > 0 ? <p>Range tout le lot avant le jury individuel.</p> : !juryPreparation.eligible ? <>
                    <p>Le rangement du lot reste à confirmer.</p>
                    {onRetry && <button type="button" className={styles.protect} disabled={disabled} onClick={onRetry}>Vérifier le lot</button>}
                  </> : reviewing ? <>
                    <KqIndividualJuryScene flowerId={lot.flowerId} />
                    <button type="button" className={styles.protect} disabled={disabled} onClick={() => { setJuryOffer(null); if (directJury) onOpenHarvests?.(lot.flowerId); }}>Annuler</button>
                    <button type="button" className={styles.action} data-confirm-individual-jury={lot.flowerId} data-sylvain-target="individual-jury" disabled={actionsDisabled || !juryPreparation.eligible} onClick={async()=>{if(await onIndividualJury(lot.flowerId))setJuryOffer(null);}}>Calculer la note</button>
                  </> : <button type="button" className={styles.action} data-open-individual-jury={lot.flowerId} data-sylvain-target="individual-jury" disabled={actionsDisabled || !juryPreparation.eligible} onClick={()=>setJuryOffer(lot.flowerId)}><KqHarvestActionArt gesture="jury" />Présenter au jury <ArrowRight size={16} aria-hidden="true"/></button>}
                </> : !api.isTutorial ? <div role="status" data-legacy-jury-waiting={inDuel ? lot.flowerId : undefined}><p>{inDuel ? "Ancienne rencontre à libérer. Ton stock est conservé ; aucune nouvelle participation n’est demandée." : "Le jury individuel est momentanément indisponible."}</p>{onRetry && <button type="button" className={styles.protect} disabled={disabled} onClick={onRetry}>Vérifier le lot</button>}</div> : onOpenArena ? <button type="button" className={styles.action} data-open-jury={lot.flowerId} disabled={actionsDisabled} onClick={() => onOpenArena(lot.flowerId)}><Swords size={16} aria-hidden="true" />{juryLabel}<ArrowRight size={16} aria-hidden="true" /></button>
                  : <Link className={styles.action} data-open-jury={lot.flowerId} href={juryHref} aria-disabled={actionsDisabled || undefined} onClick={event => { if (actionsDisabled) event.preventDefault(); }}><Swords size={16} aria-hidden="true" />{juryLabel}<ArrowRight size={16} aria-hidden="true" /></Link>}
              </> : null : surplus > 0 ? null : <>
                <button type="button" className={styles.action} data-open-workshop={lot.flowerId} data-open-commerce={lot.flowerId} disabled={actionsDisabled} onClick={() => onOpenWorkshop(lot.flowerId, step === "empty" ? "dashboard" : "sales")}><KqHarvestActionArt gesture="market" />{step === "empty" ? "Voir mon stock en vente" : ready ? juryReceipt ? "Voir les offres" : "Préparer la vente" : "Voir l’offre grossiste"}<ArrowRight size={16} aria-hidden="true" /></button>
              </>}
            </div>;
        return <article key={lot.flowerId} className={styles.lot} data-conservation-lot={lot.flowerId} data-ready={ready && lotCapacity?.overflowUnits === 0}
          data-guide-flower-id={lot.flowerId} data-loic-jury-history={lot.flowerStatus === "burned" && !juryReceipt ? lot.flowerId : undefined} data-loic-lot-run={runByFlowerId?.[lot.flowerId]} data-loic-lot-zone={lot.origin?.zoneId} data-guide-storage-step={step} data-guide-storage-surplus={surplus > 0 || undefined}
          data-guide-curing-ready={ready || undefined}
          data-guide-lot-protected={known(total) && total > 0 && known(protectedGrams) && protectedGrams >= total && lotCapacity?.overflowUnits === 0 || undefined}
          data-selected={selected || undefined} data-storage-selection={selected ? "selected" : undefined} aria-label={`Lot ${lot.varietyName} · ${lotReference ?? lot.flowerId.slice(0, 8)}`} tabIndex={-1}>
          <div className={styles.lotSheet}>
            {selected && onReturnToStorageCell && <button type="button" className={styles.protect} data-storage-return-cell onClick={onReturnToStorageCell}>
              <ArrowLeft size={16} aria-hidden="true" /> Retour à la case
            </button>}
            {selected && !error && onLocateStorageCell && lotLocations && lotLocations.length > (onReturnToStorageCell ? 1 : 0) &&
              <div className={styles.lotAction} role="group" aria-label="Emplacements du lot sur le plan">
                {lotLocations.map(({ id, x, y, units }) => <button key={id} type="button" className={styles.protect}
                  data-storage-locate-cell={id} disabled={disabled} onClick={() => onLocateStorageCell(id)}>
                  <MapPin size={16} aria-hidden="true" /> {lotLocations.length === 1 ? "Voir sur le plan" : `Case ${x + 1} · ${y + 1} · ${mass(units / 10)}`}
                </button>)}
              </div>}
            <KqLotSummary source={{ kind: "storage", lot }} level={directJury ? 3 : 4} selected={selected} lotReference={lotReference} artwork={artwork ? <Image src={artwork.src} alt="" width={64} height={64} sizes="48px" /> : <Package size={30} />}
              postHarvest={{ sharedDetails: true, stage: postHarvestStage(surplus > 0 ? "overflow" : step), state: step==="jury" && surplus===0 && onIndividualJury && !api.isTutorial && !juryPreparation.eligible ? "Protection à confirmer" : undefined, preparation: !reviewing && beforeJury && lot.flowerStatus==="available" && onIndividualJury && !api.isTutorial ? <KqJuryPreparation lot={lot} serverNow={storage?.serverNow}/> : undefined, result: pastVerdict && juryReceipt ? <p className={styles.pastVerdict}>Note du jury · <b>{score(juryReceipt.scoreTenths / 10)} / 10</b></p> : verdict,
                action: lotActions, containerFirst: surplus > 0 || step !== "ready", container: compactPlacement ? null : container }}>
            </KqLotSummary>
          </div>

          {surplus > 0 && <div className={styles.overflow}>
            <div><strong>{mass(surplus / 10)} {beforeJury ? "à protéger avant le jury" : "à stocker ou à vendre"}</strong><p>{beforeJury ? "Range les fleurs pour les affiner. Vente après le jury." : "Seul le surplus sera vendu."}</p>
              {placement.status === 'insufficient' ? <p>Aucun modèle installé n’a assez de contenants disponibles pour ranger ce lot entier.</p> : placement.status === 'unknown' ? <p>La disponibilité des contenants reste à confirmer.</p> : null}
              {!beforeJury && lotCapacity?.overflowDeadlineAt && dateLabel(lotCapacity.overflowDeadlineAt) && <p data-overflow-deadline>Vente automatique le {dateLabel(lotCapacity.overflowDeadlineAt)}.</p>}
            </div>
            <div className={styles.overflowActions}>
              {placement.status === 'insufficient' ? onProtectOverflow ? <button type="button" className={styles.action} data-protect-overflow={lot.flowerId} disabled={actionsDisabled} onClick={() => onProtectOverflow(lot.flowerId)}><KqHarvestActionArt gesture="storage" />Ajouter des contenants<ArrowRight size={17} aria-hidden="true" /></button> : warehouseHref ? <Link className={styles.action} data-protect-overflow={lot.flowerId} aria-disabled={actionsDisabled || undefined} onClick={event => { if (actionsDisabled) event.preventDefault(); }} href={warehouseHref(lot.flowerId)}><KqHarvestActionArt gesture="storage" />Ajouter des contenants<ArrowRight size={17} aria-hidden="true" /></Link> : null : null}
              {!beforeJury && lot.overflowOffer && getOverflowQuote(storage, lot.flowerId) ? <>
              <button type="button" className={canChooseContainer || onProtectOverflow || warehouseHref ? styles.protect : styles.action} data-sell-overflow={lot.flowerId} disabled={actionsDisabled} onClick={() => onSellOverflow(lot.flowerId)}><KqHarvestActionArt gesture="market" />Vendre le surplus · {mass(lot.overflowOffer.units / 10)} <ArrowRight size={17} aria-hidden="true" /></button>
              <small>{formatKqCash(lot.overflowOffer.payoutCents)} TTC · environ {formatKqCash(lot.overflowOffer.netPayoutCents)} nets après TVA et charges. Montant recalculé à la vente, selon le quota grossiste.</small>
            </> : !beforeJury ? <small>Aucune offre de reprise disponible pour le moment.</small> : null}</div>
          </div>}

          <div className={compactPlacement ? styles.secondary : undefined}>
          {compactPlacement && container}
          <details className={styles.lotDetails} data-lot-details>
            <summary data-sylvain-target={!actionsDisabled?"storage-details":undefined}><span>{compactPlacement ? "Détails" : "Détails du lot"}</span>{!compactPlacement && <small>{known(protectedGrams) ? <><ShieldCheck size={13} aria-hidden="true" />{mass(protectedGrams)} en contenant</> : "Répartition à confirmer"}</small>}</summary>
            {pastVerdict && verdict}
            <div className={styles.detailsBody}>
              <div>
                {beforeJury && lot.flowerStatus === "available" && onIndividualJury && !api.isTutorial && trim.status === "in-progress" && <p>{trim.description}</p>}
                {projection.harvestedAt && <p>Récolté le {dateLabel(projection.harvestedAt)}.</p>}
                <KqPostHarvestRibbon stage={postHarvestStage(surplus > 0 ? "overflow" : step)} {...postHarvestPassport({ kind: "storage", lot })} />
                {lot.dryingTransfer && <p data-kq-storage-transfer-history>Transféré du Séchoir le {dateLabel(lot.dryingTransfer.transferredAt)} · {mass(lot.dryingTransfer.units / 10)}</p>}
                {known(projection.qualityLoss) && known(projection.terpeneRetentionPercent) && projection.terpeneRetentionPercent <= 100 && <div data-storage-lot-aging>
                  <strong>Conservation du lot</strong>
                  <p>{projection.methodName}{known(projection.elapsedGameDays) ? <> · {projection.elapsedGameDays.toLocaleString("fr-FR")} jours de jeu au Stockage.</> : ""}</p>
                  <p><strong>{projection.terpeneRetentionPercent.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %</strong> de l’indice aromatique conservés
                    {projection.qualityLoss > 0 ? <> · Vieillissement : −{projection.qualityLoss.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} pt sur 10.</> : <> · Aucune perte de qualité comptabilisée pour l’instant.</>}</p>
                </div>}
              </div>
              <div><strong>{projection.methodName}</strong><p>{total === 0 ? "Aucun vrac à ranger" : containerCount > 0 ? `${containerCount} contenant${containerCount > 1 ? "s" : ""} occupé${containerCount > 1 ? "s" : ""}` : "Contenants à attribuer"} · Lot {lotReference ?? lot.flowerId.slice(0, 8)}</p>
                <p>Récolte initiale : {known(lot.harvestGrams) ? mass(lot.harvestGrams) : "à confirmer"}.{!known(total) && " Quantité restante à confirmer."}</p>
                {!ready && <><p>{readyDate ? <>Maturité prévue le <time dateTime={projection.readyAt}>{readyDate}</time>.</> : "Date de maturité à confirmer."}</p><p>{beforeJury ? "L’affinage avance aussi hors connexion. Le jury demande un affinage terminé et un trim validé ; la vente vient après le verdict." : "L’affinage avance aussi hors connexion. Les boutiques attendent sa fin ; le grossiste peut reprendre plus tôt, selon son quota."}</p></>}
              </div>
              <div className={styles.detailMeters}>
                {known(total) && known(protectedGrams) && total > 0 && <KqProgressMeter label="Fleurs en contenant" value={protectedGrams} max={total} valueLabel={`${mass(protectedGrams)} / ${mass(total)}`} tone={surplus > 0 ? "gold" : "teal"} />}
                {projection.postHarvest && <p>Séchage <b>{projection.postHarvest.dryingQualityBonus >= 0 ? "+" : ""}{score(projection.postHarvest.dryingQualityBonus)}</b> · Affinage acquis <b>+{score(projection.postHarvest.curingQualityBonus)}</b></p>}
              </div>
            </div>
          </details>
          </div>
        </article>;
      })}
    </div>
    {!lots.length && !initialFlowerId && <div className={styles.empty} role="status">{!storage && !error ? <KqLoadingSprout compact /> : <Package size={28} aria-hidden="true" />}<strong>{storage ? "Aucune récolte en conservation" : error ? "Les lots ne sont pas disponibles" : "Chargement des récoltes…"}</strong><p>{storage ? "Tes prochaines récoltes apparaîtront ici : choisis leurs contenants, suis leur affinage et leur trim, puis obtiens leur note de vente au jury individuel." : error ? "Réessaie pour retrouver leur état de conservation." : "Le stock et l’avancement de chaque lot arrivent ici."}</p></div>}

    {!showCapacityDetails && hasCapacity && reserved > capacity && <p role="status">Capacité dépassée : agrandis le stockage.</p>}
    {showCapacityDetails && <details className={styles.storageDetails} data-storage-summary-details>
      <summary data-sylvain-target="storage-overview"><span>Stock et capacité</span><small>{known(free) ? `${mass(free)} de capacité disponible` : "Capacité à confirmer"}</small></summary>
      <div className={styles.detailsBody}>
        {stockGrams !== undefined ? <div><span className={styles.label}>Stock de l’entrepôt</span><strong className={styles.stockValue}>{known(stockGrams) ? mass(stockGrams) : "À confirmer"}</strong><p>Le total inclut les autres produits stockés. Quantités en équivalent fleurs après transformation.</p></div> : <div><strong>Une place réservée pour chaque lot</strong><p>La capacité réservée inclut les contenants partiellement remplis et les autres produits stockés. Elle diffère du poids de fleurs restant.</p></div>}
        <div data-conservation-capacity data-full={hasCapacity && reserved > capacity}>
          {hasCapacity && capacity > 0 ? <KqProgressMeter label="Capacité réservée" value={reserved} max={capacity} valueLabel={`${mass(reserved)} / ${mass(capacity)}`} tone={reserved > capacity ? "red" : "teal"} /> : <strong>{hasCapacity ? "Aucun contenant installé" : "Capacité à confirmer"}</strong>}
          <p>{hasCapacity && reserved > capacity ? "Capacité dépassée : agrandis le stockage." : "La capacité de l’entrepôt accueille les contenants réservés aux lots et les paquets déjà préparés pour Commerce. Un contenant entamé reste réservé à son lot."}</p>
        </div>
      </div>
    </details>}
  </section>;
}
