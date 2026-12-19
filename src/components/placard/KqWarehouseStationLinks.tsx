import { useId, useRef, useState } from "react";
import Image from "next/image";
import { CircleHelp, Droplet, Droplets, FlaskConical, Play, Wrench } from "lucide-react";
import { createClientRequestKey } from "@/lib/client-request-key";
import { getKqCareProductArtwork } from "@/lib/kanab-quest-care-artwork";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import type { KqWarehouseCareCommand, KqWarehouseCareKind, KqWarehouseCareNeed, KqWarehouseIrrigationNetwork, KqWarehouseNutritionCode } from "@/lib/kanab-quest-warehouse-care";
import type { KqWarehouseZone } from "@/lib/kanab-quest-warehouse";
import type { useWarehousePreparations } from "./useWarehousePreparations";
import { hasActiveIrrigationCare, irrigationNeedSummary, nutritionNeedReason, tankNutritionBlock } from "@/lib/kq-warehouse-care-presentation";
import { getKqIrrigationNextPasses, getKqIrrigationRinseImpact } from "@/lib/kq-irrigation-next-passes";
import { nutritionProducts } from "./KqWarehouseCareStock";
import styles from "./KqWarehouseCareOrders.module.css";

type Network = KqWarehouseIrrigationNetwork;
type Station = Network["stations"][number];
export const irrigationKey = () => ({ requestKey: createClientRequestKey() });
export const irrigationAmount = (value: number) => value.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
export const irrigationUses = (value: number) => `${irrigationAmount(value)} utilisation${value === 1 ? "" : "s"}`;
export const irrigationDate = (value: string) => new Date(value).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const baseNutrition = "WAREHOUSE-NUTRITION-BASE";
function runtimeLabel(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  const seconds = Math.floor(value * 6); // 4 normalized clock hours = 24 game hours.
  const hours = Math.floor(seconds/3600), minutes = Math.floor(seconds/60)%60;
  if (hours > 0) return `${irrigationAmount(hours)} h ${minutes} min`;
  return minutes>0 ? `${minutes} min ${seconds%60} s` : `${seconds} s`;
}
const productCodes = Object.keys(nutritionProducts) as KqWarehouseNutritionCode[];

export function IrrigationProducts({ network, product, compatible = true, onChange, onRestock }: {
  network: Network;
  product: KqWarehouseNutritionCode;
  compatible?: boolean;
  onChange: (code: KqWarehouseNutritionCode) => void;
  onRestock: (code: KqWarehouseNutritionCode) => void;
}) {
  return <>
    <div className={styles.products} role="group" aria-label="Produits pour l’apport">
      {productCodes.map(code => {
        const artwork = getKqCareProductArtwork(code);
        const stock = network.nutritionStock[code];
        const reserved = network.nutritionReserved[code];
        return <button type="button" key={code} aria-pressed={product === code} onClick={() => onChange(code)}>
          {artwork && <Image src={artwork.src} width={44} height={38} alt="" />}
          <span>{nutritionProducts[code]}<small>{!compatible && "Indisponible · "}{irrigationUses(stock)} libres{reserved > 0 && ` · ${reserved} en réserve pour un soin`}</small></span>
        </button>;
      })}
    </div>
    <div className={styles.actions}>
      <button type="button" data-irrigation-restock onClick={() => onRestock(product)}>Réapprovisionner</button>
    </div>
    <details className={styles.help}>
      <summary><CircleHelp size={15} aria-hidden="true" /> Compatibilité</summary>
      <p>Un produit racinaire par préparation. Amendements, auxiliaires et produits foliaires s’appliquent séparément.</p>
      {!compatible && <p>Vérifie les zones ciblées. Un apport peut attendre la croissance, un meilleur drainage ou le délai depuis le dernier apport.</p>}
    </details>
  </>;
}

export function IrrigationTargetChoices({ options, selected, onChange }: {
  options: readonly { id: string; label: string; reason?: string; detail?: string }[];
  selected: readonly string[];
  onChange: (next: string[]) => void;
}) {
  return <div className={styles.targets}>
    {options.map(option => <label key={option.id} className={styles.target}>
      <input type="checkbox" checked={selected.includes(option.id)} disabled={!!option.reason}
        onChange={event => onChange(event.target.checked ? [...selected, option.id] : selected.filter(id => id !== option.id))} />
      <span>{option.label}{(option.detail || option.reason) && <small>{option.reason || option.detail}</small>}</span>
    </label>)}
  </div>;
}

export function KqWarehouseStationLinks({
  station, network, zones, needs, zoneLabel, targets, onTargets, locked, canPlace, cashCents, register, onAct, onMove, onInspect, onRestock, onPickZone, onManualWater, onManualNutrition, onKeepStation, maintenance, insideBed,
}: {
  station: Station;
  network: Network;
  zones: readonly KqWarehouseZone[];
  needs: readonly KqWarehouseCareNeed[];
  zoneLabel: (zoneId: string) => string;
  targets?: string[];
  onTargets: (targets: string[]) => void;
  locked: boolean;
  canPlace: boolean;
  cashCents: number;
  register: ReturnType<typeof useWarehousePreparations>;
  onAct: (command: KqWarehouseCareCommand) => Promise<boolean>;
  insideBed?: boolean;
  onMove: (stationId: string) => void;
  onInspect: (stationId: string) => void;
  onRestock: (code: KqWarehouseNutritionCode) => void;
  onPickZone: () => void;
  onManualWater: () => void;
  onManualNutrition: () => void;
  onKeepStation: () => void;
  maintenance?: React.ReactNode;
}) {
  const [mixTargets, setMixTargets] = useState<string[] | null>(null);
  const [mix, setMix] = useState<KqWarehouseCareKind | null>(null);
  const [product, setProduct] = useState<KqWarehouseNutritionCode>(baseNutrition);
  const [flushConfirm, setFlushConfirm] = useState(false);
  const [confirmCycle, setConfirmCycle] = useState(false);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const rinseHeading = useRef<HTMLHeadingElement>(null);
  const nutritionHelpId = useId();
  const connected = zones.filter(zone => network.zones.some(link =>
    link.stationId === station.stationId && link.status === "connected" && link.zoneId === zone.id));
  const eligible = connected.filter(zone => !nutritionNeedReason(needs.find(need => need.zoneId === zone.id)));
  const nutritionBlock = tankNutritionBlock(station, connected.length, eligible.length);
  const activeCycles = network.cycles.filter(cycle => cycle.stationId === station.stationId && (cycle.status === "running" || cycle.status === "queued"));
  const agenda = getKqIrrigationNextPasses(network, station, needs);
  const rinseImpact = flushConfirm ? getKqIrrigationRinseImpact(network, station.stationId) : [];
  const servingNutrition = mix === "nutrition" || (!mix && station.recipe === "nutrition");
  const options = connected.map(zone => {
    const need = needs.find(item => item.zoneId === zone.id);
    const cycle = activeCycles.find(item => item.zoneId === zone.id);
    const powerBlocked = network.zones.find(link => link.zoneId === zone.id && link.stationId === station.stationId)?.powerBlocked;
    const summary = irrigationNeedSummary(need);
    return {
      id: zone.id,
      label: zone.name,
      recommended: !servingNutrition && need?.status === "care",
      detail: servingNutrition ? "Apport sur demande · Raccordée" : summary,
      reason: (powerBlocked ? "Centrale hors tension pour ce bac" : cycle ? cycle.status === "running" ? "Distribution en cours" : "Distribution en attente"
        : hasActiveIrrigationCare(need) ? "Soin déjà prévu"
          : servingNutrition ? nutritionNeedReason(need) : !need || need.status === "excess" || (!mix && need.status === "good") ? summary : null) ?? undefined,
    };
  });
  const selected = ((mix ? mixTargets : targets) ?? options.filter(item => item.recommended).map(item => item.id))
    .filter(id => options.some(item => item.id === id && !item.reason));
  const selectedLabels = options.filter(option => selected.includes(option.id)).map(option => option.label);
  const cycleLabel = station.recipe === "nutrition" ? "Distribuer l’apport" : "Arroser";
  const cycleTargets = selectedLabels.length === 1 ? selectedLabels[0] : `${selectedLabels.length} cultures`;
  const canFillWater = station.status === "empty" || (station.status === "ready" && station.recipe === "water" && station.remainingLitres < station.capacityLitres);
  const canPrepare = station.status === "empty" && station.remainingLitres === 0;
  const injectorInstalled = station.injectorInstalled || !!register.state?.injectors?.some(item => item.stationId === station.stationId);
  const injectorInReserve = register.state?.injectors?.some(item => item.stationId === null) ?? network.spareInjectors > 0;
  const injectorPrice = injectorInReserve ? 0 : register.state?.injectorPriceCents;
  const injectorAffordable = typeof injectorPrice === "number" && (register.state?.cashCents ?? cashCents) >= injectorPrice;
  const prepWorkHours = injectorInstalled ? 0 : station.preparationWorkHours;
  const estimatedLitres = zones.reduce((sum, zone) => selected.includes(zone.id) ? sum + zone.width * zone.height : sum, 0);
  const canServe = connected.some(zone => needs.some(need => need.zoneId === zone.id));
  const canRun = station.status === "ready" && canServe;
  const availableForManual = needs.some(need => !hasActiveIrrigationCare(need) && need.status !== "excess");
  const availableForManualNutrition = needs.some(need => !hasActiveIrrigationCare(need) && !nutritionNeedReason(need));
  const stock = network.nutritionStock[product];
  const setMixMode = (mode: typeof mix) => {
    if (mode) onKeepStation();
    setMix(mode);
    setMixTargets(mode === "water" ? targets ?? null : null);
    setFlushConfirm(false);
    setConfirmCycle(false);
  };
  const askToFlush = () => {
    onKeepStation();
    setFlushConfirm(true);
    requestAnimationFrame(() => { rinseHeading.current?.scrollIntoView({ block: "nearest" }); rinseHeading.current?.focus({ preventScroll: true }); });
  };
  const returnToTank = () => {
    setMixMode(null);
    requestAnimationFrame(() => primary.current?.focus());
  };
  const runningTime = runtimeLabel(station.runtimeSeconds);
  return <div className={styles.stack} data-station-links={station.stationId} onKeyDown={event => {
    if (event.key === "Escape" && (mix || flushConfirm || confirmCycle)) {
      event.preventDefault();
      event.stopPropagation();
      returnToTank();
    }
  }}>
    {station.status === "broken" && <p role="status" className={styles.notice}>Centrale en panne. Les cultures restent accessibles en manuel.</p>}
    {station.status === "unpowered" && <p className={styles.notice}>Alimentation indisponible. Les cultures restent accessibles en manuel.</p>}
    {!mix && !flushConfirm && <p className={styles.tankStatus}><Droplets size={18} aria-hidden="true" /> <span>Cuve : <strong>{irrigationAmount(station.remainingLitres)} / {irrigationAmount(station.capacityLitres)} L</strong>
      {station.remainingLitres > 0 && (station.recipe === "water" ? " · Eau claire" : " · Solution nutritive")}</span></p>}
    {maintenance}
    {!mix && !flushConfirm && runningTime !== null && <small data-irrigation-runtime>Temps de marche enregistré : {runningTime} de jeu</small>}
    {!mix && !flushConfirm && !confirmCycle && <section data-irrigation-agenda aria-label="Prochains passages" className={styles.agenda}>
      <p><strong>{agenda.connected} {agenda.connected === 1 ? "zone raccordée" : "zones raccordées"}</strong>
        <span> · {agenda.passes.length > 0 ? `${agenda.passes.filter(pass => pass.phase !== "blocked").length} à suivre` : "Aucun passage prévu"}</span></p>
      {agenda.wantedLitres !== null && <p data-irrigation-volume-forecast data-low={agenda.missingLitres! > 0 || undefined}>
        <strong>{irrigationAmount(agenda.wantedLitres)} L</strong> si tous les prochains passages ont lieu
        {agenda.missingLitres! > 0 && <> · <strong>{irrigationAmount(agenda.missingLitres!)} L à prévoir</strong></>}
      </p>}
      {agenda.passes.length > 0 && <details className={styles.help} open={agenda.passes.length <= 2 || undefined}>
        <summary>Prochains passages</summary>
        <ul className={styles.rows} aria-label="Distribution">
          {agenda.passes.map(pass => {
            const status = pass.phase === "running" ? "En distribution" : pass.phase === "queued" ? "En attente" : pass.phase === "blocked" ? "Suspendu" : "Programmé";
            return <li key={pass.zoneId} data-irrigation-agenda-state={pass.phase}>
              <strong>{zoneLabel(pass.zoneId)}</strong>
              <span>{status}{pass.kind && <> · {pass.kind === "water" ? "Eau" : "Apport"}</>}
                {pass.phase !== "blocked" && pass.litres !== null && <> · {irrigationAmount(pass.litres)} L prévus</>}
                {pass.phase !== "blocked" && pass.at && Number.isFinite(Date.parse(pass.at)) && <>
                  {" · "}{pass.phase === "running" && "Fin "}<time dateTime={pass.at}>{irrigationDate(pass.at)}</time>
                </>}
                {pass.reason && <> · {pass.reason === "Recette différente dans la cuve." && station.status === "ready"
                  ? pass.kind === "nutrition" && station.recipe === "water" ? "Attend une solution nutritive"
                    : pass.kind === "water" && station.recipe === "nutrition" ? "Attend de l’eau seule" : pass.reason
                  : pass.reason}</>}
              </span>
            </li>;
          })}
        </ul>
      </details>}
    </section>}
    {flushConfirm ? <div className={styles.stack} role="group" aria-label="Confirmer le rinçage">
      <h4 ref={rinseHeading} tabIndex={-1}>Avant de rincer la cuve</h4>
      {station.status === "cleaning" && station.remainingLitres === 0
        ? <p>La cuve est vide. Rince-la avant de la remplir d’eau.</p>
        : <p><strong>{irrigationAmount(station.remainingLitres)} L</strong> seront jetés.</p>}
      {rinseImpact.length > 0 && <div className={styles.notice}>
        <strong>{rinseImpact.length} {rinseImpact.length === 1 ? "bac concerné" : "bacs concernés"}</strong>
        <ul className={styles.rows} aria-label="Bacs concernés par le rinçage">
          {rinseImpact.map(({ zoneId, phase }) => <li key={zoneId}>
            <strong>{zoneLabel(zoneId)}</strong>
            <span>{phase === "running" ? "Passage en cours interrompu" : phase === "queued" ? "Passage en attente annulé" : "Passage prévu suspendu"}</span>
          </li>)}
        </ul>
        <small>Les réglages des programmes sont conservés.</small>
      </div>}
      <div className={styles.actions}>
        <button type="button" data-primary data-irrigation-confirm-flush disabled={locked} onClick={async () => {
          if (await onAct({ action: "flush", stationId: station.stationId, ...irrigationKey() })) {
            returnToTank();
          }
        }}>Confirmer le rinçage</button>
        <button type="button" onClick={returnToTank}>{station.remainingLitres > 0 ? "Garder le contenu" : "Annuler"}</button>
      </div>
    </div> : mix ? <fieldset className={styles.stack} disabled={locked}>
      <legend id={nutritionHelpId} tabIndex={-1}>{mix === "water" ? "Remplir d’eau" : "Préparer un apport"}</legend>
      <IrrigationTargetChoices options={options} selected={selected} onChange={setMixTargets} />
      {mix === "nutrition" && <IrrigationProducts network={network} product={product}
        compatible={options.some(option => !option.reason)} onChange={setProduct} onRestock={onRestock} />}
      <div className={styles.recipe} aria-label="Aperçu de la préparation">
        <Droplets size={23} aria-hidden="true" /><div>
          <strong>{mix === "water" ? `${irrigationAmount(station.capacityLitres - station.remainingLitres)} L à ajouter`
            : selected.length ? `Eau estimée · ${irrigationAmount(estimatedLitres)} L` : "Aucune zone ciblée"}</strong>
          {mix === "nutrition" && selected.length > 0 && <small>{nutritionProducts[product]} · {irrigationUses(selected.length)}</small>}
          {mix === "nutrition" && prepWorkHours > 0 && <small>{irrigationAmount(prepWorkHours)} h de travail en jeu</small>}
        </div>
      </div>
      {!selected.length && <p className={styles.notice}>Sélectionne une culture disponible pour continuer.</p>}
      {mix === "nutrition" && selected.length > stock && <p className={styles.notice}>Stock insuffisant pour les zones choisies.</p>}
      <div className={styles.actions}>
        <button type="button" data-primary data-irrigation-fill
          disabled={!selected.length || (mix === "water" ? !canFillWater : !canPrepare || nutritionBlock !== null || selected.length > stock || register.busy || register.uncertain)}
          onClick={async () => {
            if (await onAct({ action: "fill", kind: mix, stationId: station.stationId, zoneIds: selected, productCode: mix === "nutrition" ? product : undefined, ...irrigationKey() })) {
              returnToTank();
            }
          }}>{mix === "water" ? "Confirmer le remplissage" : "Valider l’apport"}</button>
        <button type="button" onClick={returnToTank}>Revenir à la cuve</button>
      </div>
    </fieldset> : <div className={styles.actions}>
      {canRun ? <div className={styles.quickWater}>
        <fieldset className={styles.zoneChoices} disabled={locked || confirmCycle}>
          <legend>{station.recipe === "nutrition" ? "Quelles cultures nourrir ?" : "Quelles cultures arroser ?"}</legend>
          <IrrigationTargetChoices options={options} selected={selected} onChange={next => { onKeepStation(); onTargets(next); }} />
        </fieldset>
        {confirmCycle ? <div className={styles.recap} role="group" aria-label="Récapitulatif de la distribution">
          <p><strong>{selectedLabels.join(", ")}</strong> · {station.recipe === "nutrition" ? "Solution nutritive" : "Eau claire"}</p>
          <button ref={confirmButton} type="button" data-primary data-irrigation-confirm-cycle disabled={locked || !selected.length}
            onClick={async () => {
              if (await onAct({ action: "cycle", stationId: station.stationId, zoneIds: selected, ...irrigationKey() })) returnToTank();
            }}>Confirmer {station.recipe === "nutrition" ? "la distribution" : "l’arrosage"}</button>
          <button type="button" onClick={returnToTank}>Modifier les cultures</button>
        </div> : <button ref={primary} type="button" data-primary data-irrigation-cycle disabled={locked || !selected.length}
          onClick={() => { onKeepStation(); setConfirmCycle(true); requestAnimationFrame(() => confirmButton.current?.focus()); }}>
          <Play size={17} aria-hidden="true" /> {selected.length ? `${cycleLabel} · ${cycleTargets}` : "Choisis une culture"}
        </button>}
      </div>
        : (station.status === "unpowered" || station.status === "broken") && availableForManual ? <button ref={primary} type="button" data-primary disabled={locked} onClick={onManualWater}>Arroser à la main</button>
        : station.status === "cleaning" ? <button ref={primary} type="button" data-primary data-irrigation-flush disabled={locked} onClick={askToFlush}><Wrench size={17} aria-hidden="true" /> Rincer la cuve</button>
        : canPrepare && canServe ? <button ref={primary} type="button" data-primary data-irrigation-prepare-water disabled={locked} onClick={() => { setMixMode("water"); requestAnimationFrame(() => document.getElementById(nutritionHelpId)?.focus()); }}><Droplet size={17} aria-hidden="true" /> Remplir d’eau</button>
        : !canServe && <p className={styles.notice}>{connected.length > 0 ? "Aucune culture raccordée à arroser pour l’instant." : "Aucune culture raccordée à cette centrale."}</p>}
    </div>}
    {!mix && !flushConfirm && !confirmCycle && <details className={styles.help} data-irrigation-nutrition>
      <summary>Nutrition</summary>
      <div className={styles.stack}>
        {nutritionBlock
          ? <p id={nutritionHelpId} className={styles.notice}>{nutritionBlock}</p>
          : <button type="button" data-irrigation-prepare-nutrition disabled={locked || !canPrepare}
            onClick={() => { setMixMode("nutrition"); requestAnimationFrame(() => document.getElementById(nutritionHelpId)?.focus()); }}>
            <FlaskConical size={17} aria-hidden="true" /> Préparer un apport
          </button>}
        {nutritionBlock && availableForManualNutrition && <button type="button" disabled={locked} onClick={onManualNutrition}>Faire un apport à la main</button>}
      </div>
    </details>}
    {!mix && !flushConfirm && !confirmCycle && <details className={styles.help} data-irrigation-equipment>
      <summary>Gérer la centrale</summary>
      <div className={styles.stack}>
        {injectorInstalled ? <p>Injecteur installé</p> : <div className={styles.stack}>
          <button type="button" data-irrigation-injector disabled={locked || register.busy || register.uncertain || !injectorAffordable}
            onClick={() => { if (typeof injectorPrice === "number") register.act({ action: "injector", stationId: station.stationId, expectedCents: injectorPrice }); }}>
            {injectorInReserve ? "Installer l’injecteur en réserve · 0 €"
              : typeof injectorPrice === "number" ? `Installer un injecteur · ${formatKqCash(injectorPrice)}` : "Tarif de l’injecteur indisponible"}
          </button>
          {typeof injectorPrice === "number" && !injectorAffordable && <p>Trésorerie insuffisante.</p>}
        </div>}
        {register.error && <p role="alert">{register.error} <button type="button" disabled={register.busy} onClick={register.refresh}>{register.uncertain ? "Vérifier la même opération" : "Actualiser"}</button></p>}
        <div className={styles.actions}>
          {!insideBed && <>
            <button type="button" onClick={() => onInspect(station.stationId)}>Repérer sur le plan</button>
            <button type="button" disabled={locked || !canPlace} onClick={() => onMove(station.stationId)}>Déplacer</button>
          </>}
          <button type="button" data-irrigation-zone-picker disabled={locked || !zones.length} onClick={onPickZone}>Raccordements</button>
          {station.remainingLitres > 0 && (station.status === "ready" || station.status === "broken") && <button type="button" data-irrigation-flush disabled={locked} onClick={askToFlush}>Vider et rincer</button>}
          {canFillWater && station.remainingLitres > 0 && canServe && <button type="button" disabled={locked} onClick={() => setMixMode("water")}>Compléter la cuve</button>}
        </div>
      </div>
    </details>}
  </div>;
}
