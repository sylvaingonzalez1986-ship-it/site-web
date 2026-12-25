"use client";

import { KqGameLoading } from "./KqGameLoading";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowUpRight, Check, ChevronDown, Clock3, PackageCheck, RefreshCw, ShieldCheck, Wallet } from "lucide-react";
import { KQ_STORAGE_OVERFLOW_CENTS_PER_GRAM, KQ_STORAGE_CONTAINERS, KQ_STORAGE_METHODS, getKqStorageInventory } from "@/lib/kanab-quest-storage";
import { KQ_STORAGE_CONTAINER_ARTWORK } from "@/lib/kanab-quest-storage-artwork";
import type { KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { createClientRequestKey } from "@/lib/client-request-key";
import { startArenaVisiblePolling } from "@/lib/arena-visible-polling";
import { getKqStorageRefreshDelay, KQ_STORAGE_REFRESH_MS } from "@/lib/kanab-quest-storage-refresh";
import { getOverflowQuote } from "@/lib/kq-overflow-sale";
import { useKqOverflowSale } from "./useKqOverflowSale";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import { KqCannabinoidReport } from "./KqCannabinoidReport";
import { KqStorageStatus } from "./KqStorageStatus";
import { KqStorageInventory } from "./KqStorageInventory";
import { KqStoragePlacement } from "./KqStoragePlacement";
import styles from "./KqWarehouseStorage.module.css";

type StorageAction = { action: "buy"; containerCode: string; quantity: number }
  | { action: "select-default"; methodCode: string }
  | { action: "assign"; methodCode: string; flowerId: string }
  | { action: "place"; containerCode: string; flowerId: string };
const METHOD_PRESENTATION = {
  "STORAGE-GLASS": { family: "Verre à vis", protection: "Standard", level: 1, detail: "Un bocal réutilisable pour accueillir tes premières récoltes." },
  "STORAGE-GROVE": { family: "Sachet de conservation", protection: "Améliorée", level: 2, detail: "Un format souple et refermable pour préserver tes fleurs." },
  "STORAGE-BOVEDA": { family: "Verre & régulation", protection: "Régulée", level: 3, detail: "Un bocal et un sachet qui régule l’humidité dans les deux sens." },
  "STORAGE-CVAULT": { family: "Inox & régulation", protection: "Renforcée", level: 4, detail: "Un contenant opaque en inox, accompagné d’un régulateur." },
  "STORAGE-CANNATROL": { family: "Conservation contrôlée", protection: "Optimale", level: 5, detail: "Une armoire dédiée à la conservation de tes plus beaux lots." },
} as const;
const grams = (units: number) => `${(units / 10).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g`;

export function KqWarehouseStorage({ onChanged, onBusyChange }: { onChanged?: () => void; onBusyChange?: (busy: boolean) => void }) {
  const api = useKqTutorialApi();
  const heading = useRef<HTMLHeadingElement>(null);
  const [snapshot, setSnapshot] = useState<KqStorageSnapshot | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const lock = useRef(false);
  const requestVersion = useRef(0);
  const invalidateReads = useCallback(() => { requestVersion.current += 1; }, []);
  const receipt = useRef<{ fingerprint: string; key: string } | null>(null);
  const currentSnapshot = useRef<{ value: KqStorageSnapshot; receivedAt: number } | null>(null);
  const polling = useRef<ReturnType<typeof startArenaVisiblePolling> | null>(null);
  const loadFailed = useRef(false);
  const acceptSnapshot = useCallback((value: KqStorageSnapshot) => {
    currentSnapshot.current = { value, receivedAt: Date.now() };
    setSnapshot(value);
  }, []);
  const load = useCallback(async () => {
    if (lock.current) return;
    const version = ++requestVersion.current;
    try {
      const response = await api.request("/api/arena/placard/storage", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Stockage indisponible.");
      if (version === requestVersion.current) { loadFailed.current = false; acceptSnapshot(result); setError(""); }
    } catch (reason) {
      if (version === requestVersion.current) {
        loadFailed.current = true;
        setError(reason instanceof Error ? reason.message : "Stockage indisponible.");
      }
    }
  }, [api, acceptSnapshot]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    const stop = startArenaVisiblePolling(load, () => {
      if (loadFailed.current || lock.current) return KQ_STORAGE_REFRESH_MS;
      const current = currentSnapshot.current;
      return getKqStorageRefreshDelay(current?.value ?? null, current ? Date.now() - current.receivedAt : 0);
    });
    polling.current = stop;
    return () => { stop(); polling.current = null; invalidateReads(); };
  }, [load, invalidateReads]);
  const act = async (body: StorageAction): Promise<boolean> => {
    if (lock.current || loadFailed.current) return false;
    lock.current = true; invalidateReads(); onBusyChange?.(true);
    setPending(body.action === "buy" ? body.containerCode : body.action === "select-default" ? "default" : body.flowerId); setNotice(""); setError("");
    try {
      const fingerprint = JSON.stringify(body);
      if (receipt.current?.fingerprint !== fingerprint) receipt.current = { fingerprint, key: createClientRequestKey() };
      const response = await api.request("/api/arena/placard/storage", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, requestKey: receipt.current.key }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Modification du stockage impossible.");
      receipt.current = null; loadFailed.current = false; acceptSnapshot(result);
      setNotice(body.action === "buy" ? "Contenants ajoutés. La place disponible est attribuée aux lots qui en ont besoin." : body.action === "assign" || body.action === "place" ? "Rangement enregistré. Les pertes passées et les échéances restent inchangées." : "Préférence enregistrée pour les prochains lots.");
      api.notify("kq:storage-updated"); api.notify("kq:equipment-updated"); onChanged?.();
      return true;
    } catch (reason) { loadFailed.current = true; setError(reason instanceof Error ? reason.message : "Modification impossible."); return false; }
    finally { lock.current = false; setPending(null); onBusyChange?.(false); polling.current?.reschedule(); }
  };
  const sale = useKqOverflowSale(snapshot, {
    lock, disabled: !!error,
    begin() { invalidateReads(); onBusyChange?.(true); setPending("surplus"); setNotice(""); },
    end() { setPending(null); onBusyChange?.(false); polling.current?.reschedule(); },
    accept(data) { loadFailed.current = false; acceptSnapshot(data); setError(""); },
    onSold: onChanged,
  });
  const containers = snapshot?.containers ?? KQ_STORAGE_CONTAINERS;
  const nowMs = snapshot ? Date.parse(snapshot.serverNow) : undefined;
  const inventory = getKqStorageInventory(snapshot?.installedContainers ?? snapshot?.ownedContainers ?? {}, (snapshot?.lots ?? []).flatMap(lot => lot.projection.capacity?.allocations ?? []));
  const capacity = snapshot?.capacity;
  const firstOverflowDeadline = snapshot?.lots.filter(lot => (lot.projection.capacity?.overflowUnits ?? 0) > 0)
    .map(lot => lot.projection.capacity?.overflowDeadlineAt).filter((date): date is string => Boolean(date))
    .sort((left, right) => Date.parse(left) - Date.parse(right))[0];
  return <section className={styles.section} aria-labelledby="warehouse-storage-title" data-warehouse-storage>
    <header className={styles.heading}><div><h3 id="warehouse-storage-title" ref={heading} tabIndex={-1}>Stockage & affinage</h3><p>À chaque récolte, le bon contenant. Protège tes fleurs et leurs arômes jusqu’à la vente.</p></div><button type="button" onClick={() => void polling.current?.refresh()} disabled={!!pending} aria-label="Actualiser le stockage"><RefreshCw size={18} /></button></header>
    {sale.dialog}
    <KqStorageInventory snapshot={snapshot} />
    <div className={styles.timeline} aria-label="Parcours de la récolte"><span><Check size={15} /> Récolte</span><span><PackageCheck size={15} /> Rangement</span><strong><Clock3 size={15} /> Affinage</strong><span>Jury et duel</span><span>Vente</span></div>
    <p className={styles.help}>L’affinage commence <strong>au Stockage, avant le jury</strong>. L’échéance est indiquée sur chaque lot. Range tes fleurs par variété pour améliorer leur conservation. Après le verdict, un surplus sans contenant doit être stocké ou vendu dans le délai indiqué ; la reprise automatique au grossiste ne commence pas avant le jury.</p>
    {error ? <p className={styles.error} role="alert">{error}<button type="button" onClick={() => void polling.current?.refresh()} disabled={!!pending}>Réessayer</button></p> : null}
    {notice ? <p className={styles.notice} role="status">{notice}</p> : null}
    {firstOverflowDeadline ? <div className={styles.overflowDeadline}><Clock3 size={20} aria-hidden="true" /><div><strong>Première vente automatique : {new Date(firstOverflowDeadline).toLocaleString("fr-FR")}.</strong><a href="#storage-lots-title">Voir les lots et vendre le surplus <ArrowUpRight size={15} aria-hidden="true" /></a></div></div> : null}
    {capacity ? <details className={styles.capacityDetailsPanel}><summary>Place libre · {grams(capacity.freeUnits)} <span className={styles.capacityDisclosure}>· Voir le détail</span></summary><section className={styles.capacity} aria-label="Capacité de stockage" data-storage-capacity>
      <div className={styles.capacityMain}><div className={styles.capacityLabel}><PackageCheck size={18} aria-hidden="true" /> Place disponible</div><strong className={styles.availableCapacity}>{grams(capacity.freeUnits)}</strong><span className={styles.totalCapacity}>sur {grams(capacity.totalUnits)} de capacité de stockage</span><div className={styles.capacityTrack} role="progressbar" aria-label="Capacité réservée" aria-valuemin={0} aria-valuemax={Math.max(1, capacity.totalUnits)} aria-valuenow={capacity.reservedUnits} aria-valuetext={`${grams(capacity.reservedUnits)} réservés sur ${grams(capacity.totalUnits)}`}><span style={{ width: `${Math.min(100, capacity.reservedUnits / Math.max(1, capacity.totalUnits) * 100)}%` }} /></div></div>
      <dl className={styles.capacityDetails}><div><dt>Place réservée</dt><dd>{grams(capacity.reservedUnits)}</dd><small>Contenants des lots et paquets préparés</small></div><div data-alert={(snapshot?.stockBreakdown?.bulkOverflowUnits ?? 0) > 0 || undefined}><dt>Vrac sans contenant</dt><dd>{snapshot?.stockBreakdown ? grams(snapshot.stockBreakdown.bulkOverflowUnits) : "À confirmer"}</dd><small>{snapshot?.stockBreakdown ? snapshot.stockBreakdown.bulkOverflowUnits > 0 ? "À ranger ou à vendre" : "Aucun surplus de vrac" : "Répartition du stock indisponible"}</small></div></dl>
      <p className={styles.starterNote}>Deux bocaux de 1 L offerts au départ · 100 g de capacité dans le jeu.</p>
    </section></details> : null}
    <section className={styles.lots} aria-labelledby="storage-lots-title"><h4 id="storage-lots-title">Mes fleurs stockées & en affinage {snapshot ? `· ${snapshot.lots.length}` : ""}</h4>
      {!snapshot ? <KqGameLoading>Chargement des lots…</KqGameLoading> : !snapshot.lots.length ? <p className={styles.empty}>Tes fleurs arrivent ici après le Séchoir. Choisis leurs contenants, laisse-les s’affiner, puis présente-les au jury.</p> : snapshot.lots.map(lot => {
        const placement = lot.projection.capacity;
        return <article key={lot.flowerId} className={styles.lot}><header><div><h5>{lot.varietyName}</h5><small>Récolte initiale {lot.harvestGrams.toLocaleString("fr-FR")} g · lot {lot.flowerId.slice(0, 8)}</small></div><span>Expression des terpènes <b>{lot.projection.terpenes.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}/99</b></span></header><KqStorageStatus storage={lot.projection} flowerStatus={lot.flowerStatus} nowMs={nowMs} />
          {placement ? <><p><strong>{grams(placement.protectedUnits)} stockés</strong> sur {grams(placement.totalUnits)} restants.</p><ul className={styles.allocations}>{placement.allocations.map(allocation => <li key={allocation.containerCode}><span>{allocation.quantity} × {containers.find(container => container.code === allocation.containerCode)?.name ?? allocation.containerCode}</span><strong>{grams(allocation.storedUnits)}</strong></li>)}</ul>
            {placement.overflowUnits > 0 && <div className={styles.overflow} data-storage-overflow>
              <strong>{grams(placement.overflowUnits)} sans contenant</strong>
              <p>Range ce surplus pour le protéger. Le reste du lot demeure stocké.</p>
              {lot.overflowOffer && getOverflowQuote(snapshot, lot.flowerId) ? <>
                <p>Reprise du surplus · {formatKqCash(KQ_STORAGE_OVERFLOW_CENTS_PER_GRAM)} TTC/g. {capacity && Number.isSafeInteger(capacity.freeUnits) && <>Place libre · {grams(capacity.freeUnits)}.</>} Les offres ordinaires dépendent de la qualité et du quota.</p>
                <p>{formatKqCash(lot.overflowOffer.payoutCents)} TTC · environ <strong>{formatKqCash(lot.overflowOffer.netPayoutCents)} versés</strong> après TVA et charges échues. Le net est recalculé à la vente.</p>
                <button type="button" disabled={!!pending || !!error} onClick={() => sale.review(lot.flowerId)}>Vendre les {grams(lot.overflowOffer.units)} de surplus</button>
              </> : <p>Aucune offre de reprise disponible pour le moment.</p>}
            </div>}</> : null}
          <KqStoragePlacement storageError={error} onRetry={() => void polling.current?.refresh()} snapshot={snapshot} flowerId={lot.flowerId} disabled={!!pending || !!error} onPlace={(flowerId, containerCode) => act({ action: "place", flowerId, containerCode })} /><KqCannabinoidReport report={lot.projection.cannabinoidReport} /></article>;
      })}
    </section>
    <details className={styles.purchasePanel} data-storage-shop>
    <summary className={styles.catalogHeading}><span className={styles.catalogTitle}>Acheter des contenants</span><span className={styles.balance}><Wallet size={18} aria-hidden="true" /><span><small>Ton solde</small><strong>{snapshot ? formatKqCash(snapshot.cashCents) : "Chargement…"}</strong></span></span><ChevronDown className={styles.catalogChevron} size={20} aria-hidden="true" /></summary>
    <div className={styles.purchaseContent}>
    <div className={styles.catalog}>{containers.map(container => {
      const item = inventory.find(item => item.code === container.code);
      const owned = snapshot?.ownedContainers?.[container.code] ?? 0, occupied = item?.occupiedQuantity ?? 0, free = item?.freeQuantity ?? 0;
      const quantity = Number(quantities[container.code] ?? "1");
      const validQuantity = Number.isInteger(quantity) && quantity >= 1 && quantity <= 100;
      const total = validQuantity ? quantity * container.priceCents : 0;
      const presentation = METHOD_PRESENTATION[container.methodCode];
      const artwork = KQ_STORAGE_CONTAINER_ARTWORK[container.code];
      return <article key={container.code} className={styles.productCard} data-container-code={container.code} data-protection={presentation.level}>
        <div className={styles.productVisual}><Image src={artwork.src} alt={artwork.alt} fill sizes="96px" className={styles.productImage} /></div>
        <div className={styles.productBody}><span className={styles.family}>{presentation.family}</span><h5>{container.name}</h5><span className={styles.capacityBadge}><strong>{grams(container.capacityUnits)}</strong><small>par contenant</small></span><div className={styles.protection}><span><ShieldCheck size={16} aria-hidden="true" /> Protection</span><strong>{presentation.protection}</strong><span className={styles.protectionScale} role="img" aria-label={`Niveau de protection : ${presentation.level} sur 5`}>{[1, 2, 3, 4, 5].map(level => <i key={level} data-filled={level <= presentation.level || undefined} />)}</span></div><div className={styles.productMeta}><p className={styles.containerCount}><strong>{owned} possédé{owned > 1 ? "s" : ""}</strong><span>{occupied} réservé{occupied > 1 ? "s" : ""} · {free} libre{free > 1 ? "s" : ""}</span></p></div></div>
          <footer><div className={styles.purchaseRow}><div className={styles.unitPrice}><strong>{formatKqCash(container.priceCents)}</strong><small>par contenant</small></div><label className={styles.quantity}>Quantité<input aria-label={`Quantité · ${container.name}`} type="number" min="1" max="100" step="1" value={quantities[container.code] ?? "1"} disabled={!!pending} onChange={event => setQuantities(current => ({ ...current, [container.code]: event.target.value }))} /></label></div><small className={styles.purchaseCapacity}>{validQuantity ? `+ ${grams(quantity * container.capacityUnits)} de place` : "Choisis de 1 à 100 contenants."}</small><button type="button" disabled={!!pending || !snapshot || !validQuantity || snapshot.cashCents < total} onClick={() => void act({ action: "buy", containerCode: container.code, quantity })}>{pending === container.code ? "Achat…" : `Acheter${validQuantity ? ` · ${formatKqCash(total)}` : ""}`}</button>{snapshot && validQuantity && snapshot.cashCents < total ? <small className={styles.insufficientFunds}>Solde insuffisant pour cette quantité</small> : null}</footer>
      </article>;
    })}</div>
    {snapshot ? <label className={styles.defaultChoice}>Protection préférée pour les prochains lots<select value={snapshot.defaultMethodCode} disabled={!!pending} onChange={event => void act({ action: "select-default", methodCode: event.target.value })}>{KQ_STORAGE_METHODS.filter(method => snapshot.ownedMethodCodes.includes(method.code)).map(method => <option key={method.code} value={method.code}>{method.name}</option>)}</select><small>Le jeu utilise d’abord cette famille, puis les autres contenants libres. Deux récoltes différentes ne partagent pas un contenant.</small></label> : null}
    </div>
    </details>
    {snapshot?.overflowSales?.length ? <section className={styles.receipts} aria-label="Reprises de surplus"><h4>Dernières reprises au grossiste</h4><ul>{snapshot.overflowSales.map(sale => <li key={`${sale.flowerId}:${sale.soldAt}`}><span><strong>{sale.automatic ? "Vente automatique" : "Surplus vendu"} · {grams(sale.units)}</strong><small>{new Date(sale.soldAt).toLocaleString("fr-FR")} · lot {sale.flowerId.slice(0, 8)}</small></span><span><strong>{formatKqCash(sale.netPayoutCents)} versés</strong><small>{formatKqCash(sale.payoutCents)} TTC avant TVA et charges</small></span></li>)}</ul></section> : null}
  </section>;
}
