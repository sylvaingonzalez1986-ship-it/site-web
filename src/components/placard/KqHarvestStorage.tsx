"use client";

import type { KqHarvestMarketSection } from "@/lib/kanab-quest-harvests";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, RefreshCw, Warehouse } from "lucide-react";
import type { KqStorageLotLocation } from "@/lib/kq-storage-cell-view";
import type { KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { confirmedIndividualJury } from "@/lib/kq-postharvest-passport";
import { createClientRequestKey } from "@/lib/client-request-key";
import { startArenaVisiblePolling } from "@/lib/arena-visible-polling";
import { getKqStorageRefreshDelay, KQ_STORAGE_REFRESH_MS } from "@/lib/kanab-quest-storage-refresh";
import { KqWarehouseHarvests } from "./KqWarehouseHarvests";
import { KqDryerDisclosureHeading } from "./KqDryerDisclosureHeading";
import postHarvestStyles from "./KqWarehousePostHarvest.module.css";
import { KqStorageInventory } from "./KqStorageInventory";
import { openKqStoragePlacement } from "./KqStoragePlacement";
import { useKqOverflowSale } from "./useKqOverflowSale";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import styles from "./KqHarvestStorage.module.css";

function isStorageSnapshot(value: KqStorageSnapshot | null): value is KqStorageSnapshot {
  return !!value && Array.isArray(value.lots) && Number.isFinite(Date.parse(value.serverNow))
    && !!value.capacity && [value.capacity.totalUnits, value.capacity.reservedUnits].every(Number.isFinite);
}

/** Shared stock manager, whether entered from a harvest or from the warehouse. */
export function KqHarvestStorage({ initialFlowerId, initialJuryId, runByFlowerId, focusRequest, onReturnToStorageCell, lotLocations, onLocateStorageCell, onOpenMarket, onOpenArena, onOpenOverview, onOpenWarehouse, juryReturnView = "harvests", showOverviewLink = true, showWarehouseLink = true, compactInventory = false, disabled = false, onBusyChange, onStorageChange, onErrorChange, onStored }: {
  initialFlowerId?: string;
  initialJuryId?: string;
  runByFlowerId?: Readonly<Record<string, string>>;
  focusRequest?: number;
  onReturnToStorageCell?: () => void;
  lotLocations?: readonly KqStorageLotLocation[];
  onLocateStorageCell?: (id: string) => void;
  onOpenMarket: (flowerId?: string, section?: KqHarvestMarketSection) => void;
  onOpenArena?: (flowerId?: string) => void;
  onOpenOverview: (flowerId?: string) => void;
  onOpenWarehouse?: (flowerId?: string) => void;
  juryReturnView?: "harvests" | "workshop";
  showOverviewLink?: boolean;
  showWarehouseLink?: boolean;
  compactInventory?: boolean;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onStorageChange?: (storage: KqStorageSnapshot) => void;
  onErrorChange?: (error: string) => void;
  onStored?: (receiptId: string) => void;
}) {
  const api = useKqTutorialApi();
  const root = useRef<HTMLDivElement>(null);
  const [storage, setStorage] = useState<KqStorageSnapshot | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [freshJury,setFreshJury] = useState<{flowerId:string;judgedAt:string}|null>(null);
  const poll = useRef<ReturnType<typeof startArenaVisiblePolling> | null>(null);
  const current = useRef<{ storage: KqStorageSnapshot; received: number } | null>(null);
  const failed = useRef(false);
  const mounted = useRef(false);
  const version = useRef(0);
  const mutation = useRef(false);
  const request = useRef<{ fingerprint: string; key: string } | null>(null);
  const callbacks = useRef({ onBusyChange, onStorageChange });
  useEffect(() => { callbacks.current = { onBusyChange, onStorageChange }; }, [onBusyChange, onStorageChange]);
  useEffect(() => { onErrorChange?.(error); }, [error, onErrorChange]);

  function accept(value: KqStorageSnapshot) {
    current.current = { storage: value, received: performance.now() };
    failed.current = false;
    setStorage(value); setError("");
    callbacks.current.onStorageChange?.(value);
  }

  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    const stop = startArenaVisiblePolling(async () => {
      if (mutation.current || controller.signal.aborted) return;
      const readVersion = ++version.current;
      try {
        const response = await api.request("/api/arena/placard/storage", { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]) });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Le stockage est momentanément indisponible.");
        if (!isStorageSnapshot(body)) throw new Error("Les informations de conservation sont incomplètes.");
        if (!controller.signal.aborted && readVersion === version.current && !mutation.current) accept(body);
      } catch (reason) {
        if (!controller.signal.aborted && readVersion === version.current && !mutation.current) {
          failed.current = true;
          setError(reason instanceof Error ? reason.message : "Lecture du stockage impossible.");
        }
      }
    }, () => failed.current || mutation.current ? KQ_STORAGE_REFRESH_MS : getKqStorageRefreshDelay(current.current?.storage ?? null, current.current ? performance.now() - current.current.received : 0));
    poll.current = stop;
    const unsubscribe = api.subscribe(["kq:storage-updated", "kq:equipment-updated", "arena:progress-updated"], () => void stop.refresh());
    return () => { mounted.current = false; version.current += 1; controller.abort(); stop(); unsubscribe(); poll.current = null; callbacks.current.onBusyChange?.(false); };
  }, [api]);

  async function act(action: { action: "individual-jury"; flowerId: string } | { action: "place"; flowerId: string; containerCode: string }): Promise<boolean> {
    const before = current.current?.storage;
    const lot = before?.lots.find(lot => lot.flowerId === action.flowerId);
    if (disabled || mutation.current || failed.current || !lot || !before) return false;
    mutation.current = true; version.current += 1;
    callbacks.current.onBusyChange?.(true);
    setPending(true); setError(""); setNotice("");
    const fingerprint = JSON.stringify(action);
    const retry = request.current?.fingerprint === fingerprint;
    if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, key: createClientRequestKey() };
    try {
      const response = await api.request("/api/arena/placard/storage", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...action, requestKey: request.current.key }), signal: AbortSignal.timeout(20_000),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "La modification du stockage est indisponible.");
      if (!isStorageSnapshot(body)) throw new Error("Le reçu est incomplet. Actualise le stockage avant de réessayer.");
      const jury = action.action === "individual-jury" ? confirmedIndividualJury(before,body,action.flowerId,retry) : null;
      if(action.action==="individual-jury"&&!jury) {
        if(mounted.current) accept(body);
        throw new Error("Note de ce lot non reçue. Actualise le stockage avant de réessayer.");
      }
      if (mounted.current) {
        accept(body);
        if(jury) setFreshJury(jury.fresh?{flowerId:action.flowerId,judgedAt:jury.receipt.judgedAt}:null);
        setNotice(action.action === "place" ? `${lot.varietyName} : rangement enregistré. Les autres lots restent dans leurs contenants.` : "");
      }
      if (mounted.current && request.current && action.action === "place") onStored?.(request.current.key);
      request.current = null;
      api.notify("kq:storage-updated"); api.notify("kq:equipment-updated");
      return true;
    } catch (reason) {
      failed.current = true;
      if (mounted.current) setError(reason instanceof Error ? reason.message : "Modification impossible.");
      return false;
    } finally {
      mutation.current = false;
      callbacks.current.onBusyChange?.(false);
      if (mounted.current) setPending(false);
      poll.current?.reschedule();
    }
  }

  const sale = useKqOverflowSale(storage, {
    lock: mutation, disabled: disabled || !!error,
    begin() { version.current += 1; callbacks.current.onBusyChange?.(true); setPending(true); setNotice(""); },
    end() { callbacks.current.onBusyChange?.(false); if (mounted.current) setPending(false); poll.current?.reschedule(); },
    accept(data) { if (mounted.current) accept(data); },
  });
  const warehouseHref = (flowerId?: string) => `/arene/placard?view=workshop&section=storage&configure=storage&from=harvests&fromSection=storage${flowerId ? `&flower=${encodeURIComponent(flowerId)}&fromFlower=${encodeURIComponent(flowerId)}` : ""}`;
  function openLot(flowerId: string) {
    if (openKqStoragePlacement(root.current, flowerId)) return;
    const target = Array.from(root.current?.querySelectorAll<HTMLElement>("[data-conservation-lot]") ?? [])
      .find(lot => lot.dataset.conservationLot === flowerId);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start", behavior: "instant" });
  }
  const directJury = !!initialJuryId && initialJuryId === initialFlowerId && !api.isTutorial;
  const hasOverflow = (storage?.stockBreakdown?.bulkOverflowUnits ?? 0) > 0
    || storage?.lots.some(lot => (lot.projection.capacity?.overflowUnits ?? 0) > 0);
  const inventory = <KqStorageInventory snapshot={storage} selectedFlowerId={initialFlowerId} onOpenLot={openLot} embeddedInDisclosure={compactInventory && !hasOverflow} />;
  return <div ref={root} data-harvest-storage data-sylvain-target="storage"
    data-sylvain-seen={storage && !pending && !error ? "storage" : undefined} tabIndex={-1}>
    {!directJury && (!compactInventory || hasOverflow) && inventory}
    {!directJury && <div className={styles.storageTools}>
      <div>
        {showWarehouseLink && (onOpenWarehouse ? <button type="button" data-harvest-open-warehouse disabled={pending || disabled} onClick={() => onOpenWarehouse(initialFlowerId)}><Warehouse size={16} aria-hidden="true" />Augmenter la capacité<ArrowRight size={16} aria-hidden="true" /></button>
          : <Link data-harvest-open-warehouse aria-disabled={pending || disabled || undefined} onClick={event => { if (pending || disabled) event.preventDefault(); }} href={warehouseHref(initialFlowerId)}><Warehouse size={16} aria-hidden="true" />Augmenter la capacité<ArrowRight size={16} aria-hidden="true" /></Link>)}
        <button type="button" aria-label="Actualiser le stockage" disabled={pending} onClick={() => void poll.current?.refresh()}><RefreshCw size={16} aria-hidden="true" /></button>
      </div>
    </div>}
    {notice ? <p className={styles.storageNotice} role="status">{notice}</p> : null}
    {sale.dialog}
    <KqWarehouseHarvests initialJuryId={directJury ? initialJuryId : undefined} freshJury={freshJury} storage={storage} initialFlowerId={initialFlowerId} runByFlowerId={runByFlowerId} focusRequest={focusRequest} onReturnToStorageCell={onReturnToStorageCell} lotLocations={lotLocations} onLocateStorageCell={onLocateStorageCell} disabled={pending || disabled} error={error} showOverviewLink={showOverviewLink} showCapacityDetails={!compactInventory && !directJury}
      onRetry={() => void poll.current?.refresh()} onOpenHarvests={onOpenOverview}
      onOpenWorkshop={onOpenMarket} onOpenArena={onOpenArena} onIndividualJury={flowerId => act({ action: "individual-jury", flowerId })} juryReturnView={juryReturnView} onSellOverflow={sale.review}
      onPlace={(flowerId, containerCode) => act({ action: "place", flowerId, containerCode })}
      onProtectOverflow={onOpenWarehouse} warehouseHref={warehouseHref} />
    {!directJury && compactInventory && !hasOverflow && <details className={`${postHarvestStyles.dryerDetails} ${postHarvestStyles.dryerUtility}`} data-storage-inventory-fold>
      <KqDryerDisclosureHeading kind="equipment" title="Stock et contenants" />
      {inventory}
    </details>}

  </div>;
}
