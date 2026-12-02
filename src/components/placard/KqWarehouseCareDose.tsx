"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { Minus, Plus, X } from "lucide-react";
import { KQ_BUDDIES } from "@/lib/kanab-quest-game";
import { KQ_WAREHOUSE_MANUAL_DOSE_LIMIT, type KqWarehouseCareCommand, type KqWarehouseCareNeed, type KqWarehouseCareQuote } from "@/lib/kanab-quest-warehouse-care";
import type { KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import { getKqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import type { KqCareSceneTarget } from "./KqGrowRoomWarehouseEditor";
import { KqCareProductThumbnail, type KqCareShelfArt } from "./KqCareShelf";
import type { KqWarehouseCultureSummary } from "./KqWarehouseCulture";
import { careProductExplanation, type StockArticle } from "./KqWarehouseCareStock";
import { irrigationAmount, irrigationKey } from "./KqWarehouseStationLinks";
import type { useWarehouseCareOrders } from "./useWarehouseCareOrders";
import styles from "./KqWarehouseCareOrders.module.css";

export function nutritionNeedReason(need: KqWarehouseCareNeed | undefined) {
  if (!need) return "Choisis une culture en phase de soins.";
  if (need.nutritionStatus === "recent") return "La culture a reçu un apport récemment. Suis son évolution.";
  if (need.status === "excess") return "Le substrat est trop humide. Vérifie le drainage.";
  if (need.nutritionStatus !== "due") return "L’apport est indisponible pour ce stade.";
  return null;
}

type Props = {
  product: StockArticle;
  artRef: RefObject<KqCareShelfArt | null>;
  target: KqCareSceneTarget;
  plan: KqWarehouseState;
  runs: readonly KqWarehouseCultureSummary[];
  orders: ReturnType<typeof useWarehouseCareOrders>;
  disabled: boolean;
  onClose: () => void;
  onSuccess: (zoneId: string) => void;
  onRestock: (code: string) => void;
};

export function KqWarehouseCareDose({ product, artRef, target, plan, runs, orders, disabled, onClose, onSuccess, onRestock }: Props) {
  const prompt = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [pickedZone, setPickedZone] = useState(target.kind === "zone" ? target.id : "");
  const [viaNetwork, setViaNetwork] = useState(target.kind === "station" || product.quantity === 0 && !!orders.state?.network.zones.some(
    link => link.zoneId === target.id && link.status === "connected" && orders.state?.network.stations.some(
      tank => tank.stationId === link.stationId && tank.productCode === product.recipe && tank.status === "ready")));
  const [quantity, setQuantity] = useState("1");
  const [actorId, setActorId] = useState("player");
  const [quote, setQuote] = useState<KqWarehouseCareQuote | null>(null);
  const { state, request, error, retry, busy } = orders;
  const zone = plan.zones.find(candidate => candidate.id === pickedZone);
  const area = zone ? zone.width * zone.height : 0;
  const run = runs.find(candidate => candidate.zoneId === pickedZone);
  const variety = KQ_BUDDIES.find(item => item.code === run?.buddieCode)?.name;
  const link = state?.network.zones.find(item => item.zoneId === pickedZone && item.status === "connected");
  const station = state?.network.stations.find(item => item.stationId === (target.kind === "station" ? target.id : link?.stationId));
  const networkTargets = target.kind === "station" ? plan.zones.filter(item => state?.network.zones.some(candidate =>
    candidate.zoneId === item.id && candidate.stationId === target.id && candidate.status === "connected")) : [];
  const need = state?.needs.find(item => item.zoneId === pickedZone);
  const awaitingCycle = station?.status === "ready" && station.recipe === "nutrition" && station.productCode === product.recipe;
  const activeCycle = state?.network.cycles.some(item => item.zoneId === pickedZone && (item.status === "queued" || item.status === "running"));
  const stationReason = !station || !zone ? "Choisis une zone raccordée." :
    station.status === "unpowered" ? "La centrale est hors tension. Choisis l’apport manuel." :
      activeCycle ? "Un cycle est déjà engagé sur cette zone." :
        awaitingCycle ? station.remainingLitres < area ? "Le reliquat est insuffisant pour cette zone. Consulte la cuve." : null :
          station.status === "cleaning" || station.remainingLitres > 0 ? "La cuve contient déjà une préparation ou doit être rincée. Consulte la centrale ou choisis l’apport manuel." :
            area > station.capacityLitres ? "La surface dépasse la capacité de la cuve. Choisis l’apport manuel." : null;
  const stock = product.recipe ? state?.network.nutritionStock[product.recipe] ?? product.quantity : product.quantity;
  const maxDose = Math.min(KQ_WAREHOUSE_MANUAL_DOSE_LIMIT, stock, area, quote?.targets[0]?.maxInputDoses ?? Infinity);
  const doses = Number(quantity);
  const validDose = Number.isInteger(doses) && doses >= 1 && doses <= maxDose;
  const reason = product.recipe && zone ? nutritionNeedReason(need) ?? (viaNetwork ? stationReason : null) : null;
  const duration = quote?.durationSeconds ?? 0;
  const time = duration > 60 ? `≈ ${Math.ceil(duration / 60)} min réelles` : `${duration} s réelles`;
  const zoneName = zone ? getKqZoneIdentity(plan, zone.id)?.label ?? zone.name : null;
  const canAct = !!zone && !disabled && !busy && !retry && !reason;

  useEffect(() => {
    const dialog = prompt.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
  }, []);

  function changeQuantity(next: string) {
    setQuantity(next);
    setQuote(null);
  }

  async function send(command: KqWarehouseCareCommand) {
    const result = await request(command);
    if (!result) {
      setQuote(null);
      return;
    }
    if (command.action === "quote") setQuote(result.quote ?? null);
    if (command.action === "enqueue") onSuccess(pickedZone);
  }

  const quoteCommand = product.recipe && { action: "quote" as const, kind: "nutrition" as const, zoneIds: [pickedZone],
    inputDoses: viaNetwork ? 1 : doses, actorId: viaNetwork ? "player" : actorId, productCode: product.recipe,
    ...(viaNetwork && station ? { stationId: station.stationId } : {}) };
  const accepted = quote?.targets.find(item => item.zoneId === pickedZone && item.accepted);
  const canQuote = !!quoteCommand && canAct && (viaNetwork ? !!station && (awaitingCycle || stock > 0) : validDose);
  const withdrawal = accepted?.inputDoses;

  return <dialog ref={prompt} className={`${styles.palette} ${styles.doseDialog}`} data-care-dose-dialog aria-labelledby={`${id}-heading`}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) {
      const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) onClose();
    } }}>
    <header className={styles.paletteHeader}>
      <h3 id={`${id}-heading`}>Préparer l’apport</h3>
      <button type="button" className={styles.close} aria-label="Fermer la préparation" onClick={onClose}><X size={18} aria-hidden="true" /></button>
    </header>
    <p data-care-dose-target><strong>{zoneName ?? "Centrale"}</strong>{variety ? ` · ${variety}` : ""}{zone && zone.name !== zoneName ? ` · ${zone.name}` : ""}
      {run && <small>Lot démarré le {new Date(run.startedAt).toLocaleDateString("fr-FR")}</small>}
    </p>
    {target.kind === "station" && <label>Zone à desservir <select value={pickedZone} onChange={event => {
      setPickedZone(event.target.value); setQuote(null);
    }}>
      <option value="">Choisir une zone</option>
      {networkTargets.map(item => <option key={item.id} value={item.id}>{getKqZoneIdentity(plan, item.id)?.label ?? item.name} · {item.name}</option>)}
    </select></label>}
    <div className={styles.recipe}>
      <KqCareProductThumbnail product={product} artRef={artRef} />
      <div><strong>{product.name}</strong><small>{product.recipe ? viaNetwork ? "Application par le réseau raccordé" : "Apport manuel au pied" : product.method}</small>
        {product.problem && <small>{product.problem}</small>}
      </div>
    </div>
    {target.kind === "zone" && station && <label>Application <select value={viaNetwork ? "network" : "manual"} onChange={event => {
      setViaNetwork(event.target.value === "network"); setQuote(null);
    }}><option value="manual">Manuelle au pied</option><option value="network">Via la centrale</option></select></label>}
    {reason && <p className={styles.notice}>{reason}</p>}
    {!!product.recipe && viaNetwork && <div className={styles.stack}>
      <p>{station ? <><b>{irrigationAmount(station.remainingLitres)} / {irrigationAmount(station.capacityLitres)} L</b> en cuve
        {station.remainingLitres > 0 && ` · ${station.recipe === "water" ? "Eau" : "Solution nutritive"}`}</> : "Aucune centrale raccordée"}</p>
      {zone && <p>{irrigationAmount(area)} m² · Préparation commune pour le passage de {zoneName}.</p>}
    </div>}
    {!!product.recipe && !viaNetwork && !reason && maxDose > 0 && <>
      <div className={styles.doseControl}>
        <label htmlFor={`${id}-dose`}>Doses de jeu</label>
        <div>
          <button type="button" aria-label="Retirer une dose" disabled={busy || doses <= 1} onClick={() => changeQuantity(String(Math.max(1, doses - 1)))}><Minus size={16} aria-hidden="true" /></button>
          <input type="range" min={1} max={maxDose} value={validDose ? quantity : 1} disabled={busy || maxDose < 2}
            aria-label="Régler les doses de jeu" onChange={event => changeQuantity(event.target.value)} />
          <button type="button" aria-label="Ajouter une dose" disabled={busy || doses >= maxDose} onClick={() => changeQuantity(String(Math.min(maxDose, doses + 1)))}><Plus size={16} aria-hidden="true" /></button>
          <input type="number" id={`${id}-dose`} min={1} max={maxDose} step={1} value={quantity}
            data-care-dose-input disabled={busy} onChange={event => changeQuantity(event.target.value)} />
        </div>
      </div>
      {state?.operators && state.operators.length > 1 && <label>Intervenant <select value={actorId} onChange={event => {
        setActorId(event.target.value); setQuote(null);
      }}>{state.operators.map(actor => <option key={actor.actorId} value={actor.actorId}>{actor.name}</option>)}</select></label>}
    </>}
    {accepted && <p data-care-dose-water><b>{irrigationAmount(accepted.waterLitres)} L {viaNetwork ? "de solution" : "d’eau"}</b> · {irrigationAmount(quote?.workHours ?? 0)} h de travail en jeu
      {duration > 0 && ` · ${time}`}</p>}
    {!!quote?.preparedInputDoses && <p>{quote.preparedInputDoses} dose de jeu dans la solution servie.</p>}
    {quote && !accepted && <p className={styles.notice} role="status">{quote.targets[0]?.reason ?? "Apport indisponible"}</p>}
    <dl className={styles.doseCosts}>
      <div><dt>Stock disponible</dt><dd>{product.recipe ? `${stock} dose${stock === 1 ? "" : "s"}` : product.stockLabel}</dd></div>
      {product.recipe && !!zone && <div><dt>Prélèvement · reste libre</dt><dd>{withdrawal ?? (!viaNetwork && validDose ? doses : "—")} · {withdrawal !== undefined ? stock - withdrawal : !viaNetwork && validDose ? stock - doses : "—"} doses</dd></div>}
    </dl>
    {error && <p className={styles.notice} role="alert">{error}</p>}
    <div className={`${styles.actions} ${styles.doseActions}`}>
      <p className={styles.dosePrice}>Coût immédiat <strong>0 €</strong></p>
      {retry ? <button type="button" disabled={busy} onClick={() => void send(retry)}>Vérifier le même ordre</button>
        : quoteCommand && (accepted ? <button type="button" data-primary data-care-dose-confirm disabled={!canQuote}
            onClick={() => void send({ ...quoteCommand, action: "enqueue", expectedQuoteKey: quote!.quoteKey, ...irrigationKey() })}>{viaNetwork ? "Lancer le passage" : "Engager l’apport"}</button>
            : <button type="button" data-primary data-care-dose-preview disabled={!canQuote}
              onClick={() => void send(quoteCommand)}>Voir le devis</button>)}
      {!stock && !(viaNetwork && awaitingCycle) && <button type="button" onClick={() => onRestock(product.id)}>Réapprovisionner</button>}
      <button type="button" onClick={onClose}>Fermer</button>
    </div>
    <details className={styles.help}><summary>Usage du produit</summary><p>{careProductExplanation(product.id)}</p>
      {!viaNetwork && <p>Une dose marque l’apport comme récent pendant 4 h. Chaque dose supplémentaire prolonge ce suivi de 30 min.</p>}
    </details>
  </dialog>;
}
