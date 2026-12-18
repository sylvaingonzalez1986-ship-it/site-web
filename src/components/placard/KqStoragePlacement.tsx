"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import { Check, ChevronDown, PackageCheck } from "lucide-react";
import type { KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { isKqHarvestBeforeJury } from "@/lib/kanab-quest-harvests";
import { getKqStorageContainer, isKqStorageCapacity } from "@/lib/kanab-quest-storage";
import { getKqStoragePlacementAvailability } from "@/lib/kanab-quest-storage-placement";
import { KQ_STORAGE_CONTAINER_ARTWORK } from "@/lib/kanab-quest-storage-artwork";
import { useKqPlayerActionTime } from "./KqPlayerActionTime";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import styles from "./KqStoragePlacement.module.css";

const quality = (value: number) => value.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "/10";
const grams = (units: number) => `${(units / 10).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g`;
type Confirmation = { code: string; units: number; quantity: number; previousAllocation: string };

/** Open the requested lot's editor without choosing a model or submitting a placement. */
export function openKqStoragePlacement(root: ParentNode | null | undefined, flowerId: string): boolean {
  const editor = Array.from(root?.querySelectorAll<HTMLDetailsElement>('[data-storage-placement]') ?? [])
    .find(element => element.dataset.storagePlacement === flowerId);
  if (!editor) return false;
  editor.open = true;
  const control = editor.querySelector<HTMLElement>('input:checked:not(:disabled)') ?? editor.querySelector<HTMLElement>('summary');
  control?.focus({ preventScroll: true });
  editor.scrollIntoView({ block: 'start', behavior: 'instant' });
  return true;
}

/** A placement reserves installed containers for this harvest only, with no purchase. */
export function KqStoragePlacement({ snapshot, flowerId, disabled = false, storageError, onPlace, onRetry }: {
  snapshot: KqStorageSnapshot;
  flowerId: string;
  disabled?: boolean;
  storageError?: string;
  onPlace: (flowerId: string, containerCode: string) => Promise<boolean>;
  onRetry?: () => void;
}) {
  const id = useId();
  const api = useKqTutorialApi();
  const time = useKqPlayerActionTime("storage", "place");
  const insufficient = time.hours !== null && time.remainingHours !== null && time.remainingHours + 1e-8 < time.hours;
  const cost = <strong>0 € · {time.hours === null ? time.label : `${Math.round(time.hours * 60)} min de ta journée`}</strong>;
  const [failedSnapshot, setFailedSnapshot] = useState<KqStorageSnapshot | null>(null);
  const details = useRef<HTMLDetailsElement>(null);
  const confirmationPanel = useRef<HTMLElement>(null);
  const inFlight = useRef(false);
  const [selectedCode, setSelectedCode] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const stale = failedSnapshot === snapshot;
  const message = storageError || (stale ? error || "Actualise le stockage avant de réessayer." : "")
    || (insufficient ? "Temps de travail insuffisant. Libère du temps ou attends la prochaine journée de jeu."
      : time.requiresVerification ? "Durée du rangement à vérifier avant de confirmer." : "");
  const recovery = message ? <>
    <p className={styles.warning} role="alert">{message}</p>
    <button type="button" disabled={pending} onClick={() => { api.notify("kq:player-work-updated"); onRetry?.(); }}>Actualiser les disponibilités</button>
  </> : null;
  const lot = Array.isArray(snapshot.lots) ? snapshot.lots.find(item => item.flowerId === flowerId) : undefined;
  const capacity = lot?.projection?.capacity;
  const allocations = Array.isArray(capacity?.allocations) ? capacity.allocations : null;
  const { inventory } = getKqStoragePlacementAvailability(snapshot, flowerId);
  const options = inventory?.filter(item => item.ownedQuantity > 0) ?? [];
  const units = capacity?.totalUnits;
  const knownUnits = Number.isSafeInteger(units) && Number(units) >= 0;
  const currentCode = allocations?.length === 1 ? allocations[0].containerCode : undefined;
  const jars = options.find(item => item.code === "GLASS-1L");
  const suggestJars = knownUnits && units! > 500 && units! <= 1000 && jars && jars.freeQuantity >= 2
    && (currentCode === "CURTEC-60L" || (!allocations?.length && options.some(item => item.code === "CURTEC-60L" && item.freeQuantity)));
  const preferredCode = suggestJars ? "GLASS-1L" : currentCode ?? options.find(item => knownUnits && Math.ceil(units! / item.capacityUnits) <= item.freeQuantity)?.code ?? options[0]?.code;
  const container = options.find(item => item.code === selectedCode) ?? options.find(item => item.code === preferredCode);
  const quantity = container && knownUnits ? Math.ceil(units! / container.capacityUnits) : null;
  const reusable = container ? allocations?.find(item => item.containerCode === container.code)?.quantity ?? 0 : 0;
  const enough = container && quantity !== null && quantity > 0 && quantity <= container.freeQuantity;
  const alreadyPlaced = Boolean(container && currentCode === container.code && allocations?.[0].storedUnits === units && allocations?.[0].quantity === quantity);
  const locked = disabled || pending;
  const canPlace = Boolean(inventory && enough && !alreadyPlaced && !locked && !message);
  const forecast = lot?.placementForecast;
  const projected = container && enough ? forecast?.scores[container.code] : undefined;
  const current = lot?.projection?.conditionScore;
  const allocationFingerprint = JSON.stringify([allocations, current, projected]);
  const outlook = lot && typeof current === "number" && Number.isFinite(current) ? <p className={styles.scope} data-placement-quality>
    {isKqHarvestBeforeJury(lot) ? "Qualité indicative avant jury" : "Qualité commerciale"} · <strong>{quality(current)}</strong>.
    {forecast && Number.isFinite(projected) && <> Avec ce contenant, estimation au <time dateTime={forecast.at}>{new Date(forecast.at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time> · <strong>{quality(projected!)}</strong>.</>}
    {" "}Sous 6,50/10, les CBD shops refusent la fleur entière et la reprise grossiste est réduite. Le devis confirme le prix et le quota.
  </p> : null;
  const confirmationCurrent = Boolean(confirmation && container && confirmation.code === container.code && confirmation.units === units && confirmation.quantity === quantity && confirmation.previousAllocation === allocationFingerprint && enough && !alreadyPlaced);
  const currentPlacement = !isKqStorageCapacity(capacity) ? "Rangement à confirmer"
    : !allocations?.length ? "Aucun contenant attribué"
      : allocations.map(item => `${item.quantity} × ${getKqStorageContainer(item.containerCode)?.name ?? item.containerCode}`).join(" · ");

  async function confirmPlacement() {
    if (!confirmationCurrent || !container || !canPlace || inFlight.current) return;
    inFlight.current = true; setPending(true); setError("");
    try {
      const placed = await onPlace(flowerId, container.code);
      if (placed) {
        setConfirmation(null);
        if (details.current) {
          details.current.open = false;
          details.current.querySelector("summary")?.focus({ preventScroll: true });
        }
      } else {
        setFailedSnapshot(snapshot);
        setError("Rangement non confirmé. Actualise les disponibilités avant de réessayer.");
      }
    } catch (reason) {
      setFailedSnapshot(snapshot);
      setError(reason instanceof Error ? reason.message : "Le rangement est indisponible. Réessaie après actualisation du stockage.");
    } finally { inFlight.current = false; setPending(false); }
  }

  return <details ref={details} className={styles.placement} data-storage-placement={flowerId} onToggle={event => { if (!event.currentTarget.open && !pending) { setConfirmation(null); setError(""); } }}>
    <summary><PackageCheck size={18} aria-hidden="true" /><span className={styles.summaryCopy}><strong>{allocations?.length ? "Changer de contenant" : "Choisir un contenant"}</strong><small>{currentPlacement}</small></span><ChevronDown size={17} aria-hidden="true" /></summary>
    <div className={styles.editor}>
      {!lot || !knownUnits || !inventory ? <><p className={styles.notice}>La quantité du lot ou les réservations sont indisponibles. Actualise le stockage avant de choisir un contenant.</p>{onRetry ? <button type="button" disabled={pending} onClick={onRetry}>Actualiser les disponibilités</button> : null}</>
        : units === 0 ? <p className={styles.notice}>Ce lot ne contient plus de stock à ranger.</p>
          : !options.length ? <p className={styles.notice}>Aucun contenant installé. Installe les contenants dans ta zone de stockage, puis reviens ranger ce lot.</p>
            : container && quantity !== null ? <>
              <div hidden={Boolean(confirmation)}>
                <p id={`${id}-scope`} className={styles.scope}><strong>{lot.varietyName} · {grams(units!)}</strong> à ranger · Aucun achat<br />{cost}</p>
                {!confirmation && recovery}
                {suggestJars && <p className={styles.help}>Deux bocaux de 1 L suffisent. Le fût reste disponible pour un lot de 3 kg.</p>}
                <fieldset className={styles.models} disabled={locked} aria-describedby={`${id}-scope`}>
                  <legend>Modèle pour ce lot</legend>
                  {options.map(item => {
                    const art = KQ_STORAGE_CONTAINER_ARTWORK[item.code];
                    const needed = Math.ceil(units! / item.capacityUnits);
                    const occupied = allocations?.find(allocation => allocation.containerCode === item.code)?.quantity ?? 0;
                    const free = Math.max(0, item.freeQuantity - occupied);
                    return <label className={styles.model} key={item.code}>
                      <input type="radio" name={`${id}-container`} value={item.code} checked={container.code === item.code} onChange={event => { setSelectedCode(event.target.value); setConfirmation(null); setError(""); }} />
                      {art && <Image src={art.src} alt="" width={42} height={48} className={styles.art} />}
                      <span><strong>{item.name}</strong><small>{grams(item.capacityUnits)} par contenant · {free} libre{free !== 1 ? "s" : ""}</small>
                        {occupied > 0 && <small>{occupied} utilisé{occupied > 1 ? "s" : ""} par ce lot</small>}
                        {needed > item.freeQuantity && <small>Pas assez pour ce lot</small>}
                      </span>
                    </label>;
                  })}
                </fieldset>
                <p className={styles.help}>{quantity} contenant{quantity > 1 ? "s" : ""} nécessaire{quantity > 1 ? "s" : ""} · {grams(quantity * container.capacityUnits)} réservés{reusable > 0 ? " (contenants actuels inclus dans le choix)" : ""}.</p>
                <p className={styles.help}>Surplus avec ce modèle : {grams(Math.max(0, units! - container.freeQuantity * container.capacityUnits))}{enough ? ` · ${grams(quantity * container.capacityUnits - units!)} de place non partageable.` : " · aucun rangement partiel."}</p>
                {!confirmation && outlook}
                {!enough ? <p className={styles.warning} role="status">Il manque {Math.max(0, quantity - container.freeQuantity)} contenant{quantity - container.freeQuantity > 1 ? "s" : ""} de ce modèle pour ranger tout le lot. Choisis un autre modèle ou installe davantage de contenants.</p>
                  : alreadyPlaced ? <p className={styles.help}><Check size={16} aria-hidden="true" />Ce lot est déjà rangé dans {quantity} contenant{quantity > 1 ? "s" : ""} de ce modèle.</p> : null}
              </div>
              {!confirmation ? <button type="button" className={styles.primary} disabled={!canPlace} onClick={() => { setError(""); setConfirmation({ code: container.code, units: units!, quantity, previousAllocation: allocationFingerprint }); requestAnimationFrame(() => { const panel = confirmationPanel.current; panel?.focus({ preventScroll: true }); panel?.scrollIntoView({ block: "nearest", behavior: "instant" }); }); }}>Ranger ce lot</button> : <section ref={confirmationPanel} className={styles.confirmation} aria-labelledby={`${id}-confirm`} tabIndex={-1}>
                <h4 id={`${id}-confirm`}>Confirmer le rangement</h4>
                <p><strong>{grams(confirmation.units)}</strong> de {lot.varietyName} seront rangés dans <strong>{confirmation.quantity} × {getKqStorageContainer(confirmation.code)?.name ?? confirmation.code}</strong>.</p>
                <p>{cost} · Aucun achat</p>
                {recovery}
                {confirmationCurrent && outlook}
                <p>Les anciens contenants sont libérés. Le début de l’affinage et les autres lots restent inchangés.</p>
                {!confirmationCurrent ? <p className={styles.warning} role="status">Le stock ou les disponibilités ont changé. Reviens au choix du contenant pour vérifier le nouveau rangement.</p> : null}
                <div className={styles.actions}><button type="button" disabled={pending} onClick={() => { setConfirmation(null); setError(""); requestAnimationFrame(() => details.current?.querySelector<HTMLInputElement>("input:checked")?.focus()); }}>Revenir au choix</button><button type="button" className={styles.primary} disabled={!canPlace || !confirmationCurrent} onClick={() => void confirmPlacement()}>{pending ? "Rangement…" : "Confirmer le rangement"}</button></div>
              </section>}
            </> : null}
    </div>
  </details>;
}
