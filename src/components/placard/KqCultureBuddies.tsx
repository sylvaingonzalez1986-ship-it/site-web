"use client";

import { KqGameLoading } from "./KqGameLoading";
import { getKqFirstHarvestPreparation } from "@/lib/kanab-quest-warehouse-first-plan";
import { isKqWarehouseZoneOperational } from "@/lib/kanab-quest-warehouse";
import Image from "next/image";
import Link from "@/components/navigation/NavigationLink";
import { ArrowRight, Check, Leaf, LockKeyhole, Pencil, RotateCw, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { BuddieCard } from "@/components/lottery/BuddieCard";
import { hasModernBuddieArtwork } from "@/lib/buddie-artwork";
import { createClientRequestKey } from "@/lib/client-request-key";
import type { KqRemoteActiveRun } from "@/lib/kanab-quest-api";
import { classifyKqBuddieAssignmentReceipt, getKqBuddieAssignmentRequest, type KqBuddieAssignmentSnapshot } from "@/lib/kanab-quest-buddie-assignment";
import { getKqBuddieRotationRemaining, getKqNextCampaignCapacity, type KqBuddieRotation } from "@/lib/kanab-quest-buddie-rotation";
import { getKqClientRunZoneId, type KqClientRunSelection } from "@/lib/kanab-quest-client-run-selection";
import { KQ_BUDDIES } from "@/lib/kanab-quest-game";
import { getKqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import { registerNavigationGuard } from "@/lib/navigation-guard";
import { KqBuddieCarousel } from "./KqBuddieCarousel";
import type { KqCultivationClock } from "@/lib/kanab-quest-buddie-cultivation";
import { getKqBuddieSelectionContext } from "./KqBuddieCultivationStats";
import { KqPrintedArt } from "./KqPrintedArt";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import styles from "./KqCultureBuddies.module.css";

type Props = {
  snapshot: KqBuddieAssignmentSnapshot | null;
  ownedCodes: readonly string[] | null;
  artwork: Record<string, { imageUrl: string; ownedCopies: number }>;
  rotation: KqBuddieRotation | null;
  chooseVariety?: boolean;
  preferredZoneId?: string;
  plantedOn?: string;
  clock?: KqCultivationClock;
  individual?: boolean;
  disabled?: boolean;
  loading?: boolean;
  activeRuns?: readonly KqRemoteActiveRun[];
  onOpenRun?: (selection: KqClientRunSelection) => void;
  onSeeActiveRuns?: () => void;
  onSaved: (snapshot: KqBuddieAssignmentSnapshot) => void;
  onBlockedChange: (blocked: boolean) => void;
  onOpenWarehouse: () => void;
  onOpenBuddiePacks?: () => void;
  onRefresh: () => void;
};
type AssignmentRequest = ReturnType<typeof getKqBuddieAssignmentRequest>;
type Attempt = { request: AssignmentRequest; body: string; zoneId: string; buddieCode: string | null };
type Status = "idle" | "saving" | "uncertain" | "conflict";

function getPreparationRun(activeRuns: readonly KqRemoteActiveRun[], zoneId: string): (KqClientRunSelection & { runId: string }) | undefined {
  for (const run of activeRuns) {
    if (run.state.phase === "complete" || run.state.bedReleasedForDrying) continue;
    const campaign = run.state.campaign;
    if (campaign) {
      const member = campaign.members.find(item => item.zoneId === zoneId);
      if (member) return { runId: member.runId, zoneId, campaign: true };
    } else {
      const runZoneId = getKqClientRunZoneId(run);
      if (!runZoneId || runZoneId === zoneId) return { runId: run.runId, zoneId: runZoneId };
    }
  }
}

function isPreparationZoneOccupied(snapshot: KqBuddieAssignmentSnapshot | null, activeRuns: readonly KqRemoteActiveRun[], zoneId: string) {
  return Boolean(snapshot?.legacyActiveRun || snapshot?.activeRun && !snapshot.activeRuns?.length
    || snapshot?.activeRuns?.some(run => !run.bedReleasedForDrying && (!run.zoneId || run.zoneId === zoneId)) || getPreparationRun(activeRuns, zoneId));
}

function getFreePreparationZones(snapshot: KqBuddieAssignmentSnapshot | null, activeRuns: readonly KqRemoteActiveRun[]) {
  return snapshot?.state.zones.filter(zone => zone.id !== snapshot.productionReservation?.zoneId
    && isKqWarehouseZoneOperational(zone) && !isPreparationZoneOccupied(snapshot, activeRuns, zone.id)) ?? [];
}

export function hasKqFreePreparationZone(snapshot: KqBuddieAssignmentSnapshot | null, activeRuns: readonly KqRemoteActiveRun[]) {
  return getFreePreparationZones(snapshot, activeRuns).length > 0;
}

/** Saves a single free assignment. Equipment and warehouse drafts stay untouched. */
export function KqCultureBuddies({ snapshot, ownedCodes, artwork, rotation, chooseVariety = false, preferredZoneId, plantedOn, clock, individual = false, disabled = false, loading = false,
  activeRuns = [], onOpenRun, onSeeActiveRuns, onSaved, onBlockedChange, onOpenWarehouse, onOpenBuddiePacks, onRefresh }: Props) {
  const api = useKqTutorialApi();
  const id = useId();
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const mounted = useRef(true);
  const mutating = useRef(false);
  const attempt = useRef<Attempt | null>(null);
  const requestedRefresh = useRef<{ snapshot: KqBuddieAssignmentSnapshot | null } | null>(null);
  const callbacks = useRef({ onSaved, onBlockedChange });
  const triggers = useRef(new Map<string, HTMLButtonElement>());
  const feedback = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  const focusedFirstChoice = useRef(false);
  const focusChoiceAction = useRef(false);
  const focusZone = useRef<string | null>(null);
  const blocked = status !== "idle";
  useLayoutEffect(() => { callbacks.current = { onSaved, onBlockedChange }; });
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; callbacks.current.onBlockedChange(false); };
  }, []);
  useEffect(() => { callbacks.current.onBlockedChange(blocked); }, [blocked]);
  useEffect(() => {
    if (!blocked) return;
    const unregister = registerNavigationGuard(() => {
      setNotice(status === "saving" ? "L’affectation est en cours d’enregistrement." : "Vérifie l’affectation avant de quitter cette préparation.");
      feedback.current?.focus();
    });
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", beforeUnload);
    return () => { unregister(); window.removeEventListener("beforeunload", beforeUnload); };
  }, [blocked, status]);
  useEffect(() => {
    if (!requestedRefresh.current || !snapshot || requestedRefresh.current.snapshot === snapshot) return;
    const frame = requestAnimationFrame(() => {
      requestedRefresh.current = null;
      attempt.current = null; setStatus("idle"); setError(""); setNotice("Affectations actualisées. Tu peux choisir ton Buddie.");
    });
    return () => cancelAnimationFrame(frame);
  }, [snapshot]);
  useEffect(() => {
    if (!selectedZoneId) return;
    const frame = requestAnimationFrame(() => {
      if (!focusChoiceAction.current) {
        picker.current?.focus();
        return;
      }
      focusChoiceAction.current = false;
      const action = picker.current?.querySelector<HTMLElement>("[data-buddie-select]:enabled")
        ?? picker.current?.querySelector<HTMLElement>("button:enabled") ?? picker.current;
      action?.scrollIntoView({ block: "center", behavior: "instant" });
      action?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedZoneId]);
  useEffect(() => {
    if (status !== "idle" || selectedZoneId || disabled || loading || ownedCodes === null || rotation === null || !focusZone.current) return;
    const frame = requestAnimationFrame(() => {
      const trigger = focusZone.current ? triggers.current.get(focusZone.current) : undefined;
      if (!trigger || trigger.disabled) return;
      trigger.focus(); focusZone.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [status, selectedZoneId, disabled, loading, ownedCodes, rotation, snapshot]);

  const zones = snapshot?.state.zones ?? [];
  const reservation = snapshot?.productionReservation;
  // The preparation already has a launch target when opened from a bed.
  // Never reuse the global zone switcher inside that scoped sheet.
  const scopedZoneId = individual && !api.isTutorial ? preferredZoneId : undefined;
  const scopedZone = scopedZoneId ? zones.find(zone => zone.id === scopedZoneId) : undefined;
  const scopedLabel = scopedZone && snapshot ? getKqZoneIdentity(snapshot.state, scopedZone.id)?.label ?? scopedZone.name : undefined;
  const assignedZones = zones.filter(zone => isKqWarehouseZoneOperational(zone) && zone.buddieCode && zone.id !== reservation?.zoneId);
  const assignedArea = assignedZones.reduce((area, zone) => area + zone.width * zone.height, 0);
  const selectedZone = zones.find(zone => zone.id === selectedZoneId && zone.id !== reservation?.zoneId && (!scopedZoneId || zone.id === scopedZoneId));
  const selectedIdentity = snapshot && selectedZone ? getKqZoneIdentity(snapshot.state, selectedZone.id) : null;
  const cultivationContext = snapshot && selectedZone && plantedOn
    ? getKqBuddieSelectionContext(snapshot.state, selectedZone.id, plantedOn, selectedIdentity?.label ?? "Zone sélectionnée", clock)
    : undefined;
  const occupied = (zoneId: string) => isPreparationZoneOccupied(snapshot, activeRuns, zoneId);
  const buddies = KQ_BUDDIES.filter(buddie => ownedCodes?.includes(buddie.code));
  const freeZones = getFreePreparationZones(snapshot, activeRuns);
  const displayedZones = scopedZoneId ? (scopedZone ? [scopedZone] : []) : individual ? [...freeZones, ...zones.filter(zone => !freeZones.includes(zone))] : zones;
  const reservedCodes = new Set(zones.filter(zone => !freeZones.includes(zone)).map(zone => zone.buddieCode));
  const rotationPool = buddies.map(buddy => buddy.code).filter(code => !reservedCodes.has(code));
  const plannedCodes = freeZones.flatMap(zone => zone.buddieCode ? [zone.buddieCode] : []);
  const nextCapacity = rotation && ownedCodes && freeZones.length >= 2 && plannedCodes.length > 0
    && plannedCodes.every(code => rotationPool.includes(code) && !getKqBuddieRotationRemaining(code, rotation.recentBuddieCodes))
    ? Math.min(freeZones.length, getKqNextCampaignCapacity(rotationPool, rotation.recentBuddieCodes, plannedCodes)) : null;
  const emptyCollection = ownedCodes !== null && ownedCodes.length === 0;
  useEffect(() => {
    if (!chooseVariety || focusedFirstChoice.current || !snapshot || loading || disabled || blocked) return;
    const frame = requestAnimationFrame(() => {
      const pack = section.current?.querySelector<HTMLElement>('[data-sylvain-target="prepare-packs"]');
      const firstZone = snapshot.state.zones.find(zone => {
        const trigger = triggers.current.get(zone.id);
        return trigger && !trigger.disabled && isKqWarehouseZoneOperational(zone) && (preferredZoneId ? zone.id === preferredZoneId : !zone.buddieCode);
      });
      focusedFirstChoice.current = true;
      if (firstZone) {
        focusChoiceAction.current = true;
        setSelectedZoneId(firstZone.id);
      } else {
        const action = pack ?? section.current;
        action?.scrollIntoView({ block: "center", behavior: "instant" });
        action?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [blocked, chooseVariety, disabled, emptyCollection, loading, ownedCodes, preferredZoneId, rotation, snapshot]);
  const unavailableReasons: Record<string, string> = {};
  if (selectedZone) for (const buddie of buddies) {
    const elsewhere = zones.find(zone => zone.id !== selectedZone.id && zone.buddieCode === buddie.code);
    if (elsewhere && snapshot) unavailableReasons[buddie.code] = elsewhere.id === reservation?.zoneId
      ? "Affectation conservée dans la zone autonome. Libère cette zone dans Personnel pour déplacer ce Buddie."
      : `Déjà affecté à la ${(getKqZoneIdentity(snapshot.state, elsewhere.id)?.label ?? "zone").toLowerCase()}. Retire cette affectation pour le changer de zone.`;
  }
  const restoreFocus = (zoneId: string) => { focusZone.current = zoneId; };

  async function send(current: Attempt) {
    if (mutating.current) return;
    mutating.current = true; setStatus("saving"); setError(""); setNotice("");
    try {
      const response = await api.request("/api/arena/placard/warehouse", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: current.body,
        signal: AbortSignal.timeout(20_000),
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error : "L’affectation n’a pas pu être confirmée.";
        if (response.status >= 400 && response.status < 500) {
          attempt.current = null;
          if (mounted.current) { setStatus(response.status === 409 ? "conflict" : "idle"); setError(message); }
          return;
        }
        throw new Error(message);
      }
      const receipt = classifyKqBuddieAssignmentReceipt(result, current.request);
      if (!receipt) throw new Error("Le reçu d’affectation est incomplet.");
      attempt.current = null;
      if (receipt.status === "changed") {
        if (mounted.current) {
          setStatus("conflict");
          setError("La demande a été enregistrée, puis le plan a changé. Actualise pour vérifier les affectations actuelles.");
        }
        api.notify("kq:equipment-updated");
        return;
      }
      if (mounted.current) {
        setStatus("idle"); setSelectedZoneId(null);
        const name = KQ_BUDDIES.find(buddie => buddie.code === current.buddieCode)?.name;
        setNotice(current.buddieCode ? `${name ?? "Buddie"} affecté. Tu peux poursuivre ta préparation.` : "Affectation retirée. Le Buddie reste dans ta collection.");
        callbacks.current.onSaved(receipt.snapshot); restoreFocus(current.zoneId);
      }
      api.notify("kq:equipment-updated");
    } catch (reason) {
      if (mounted.current) {
        setStatus("uncertain");
        setError(`${reason instanceof Error ? reason.message : "Réponse indisponible."} Réessaie pour vérifier la même demande.`);
      }
    } finally { mutating.current = false; }
  }
  function choose(zoneId: string, buddieCode: string | null) {
    if (!snapshot || disabled || blocked || mutating.current || scopedZoneId && zoneId !== scopedZoneId) return;
    try {
      const request = getKqBuddieAssignmentRequest(snapshot, { zoneId, buddieCode }, { ownedCodes, rotation }, createClientRequestKey());
      const current = { request, body: JSON.stringify(request), zoneId, buddieCode };
      attempt.current = current;
      void send(current);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Affectation impossible."); }
  }
  function refresh() {
    if (mutating.current || status === "uncertain") return;
    requestedRefresh.current = { snapshot };
    onRefresh();
  }

  const harvestMissing = snapshot && freeZones.length > 0 && activeRuns.length === 0 && !snapshot.activeRun && !snapshot.legacyActiveRun
    ? getKqFirstHarvestPreparation(snapshot.state).missing : [];

  return <section ref={section} tabIndex={-1} className={styles.section} data-culture-buddies data-culture-buddie-scope={scopedZoneId} aria-labelledby={`${id}-title`} aria-busy={status === "saving"}
    data-guide-saved-zone-count={snapshot?.state.zones.filter(isKqWarehouseZoneOperational).length}
    data-guide-assigned-zone-count={snapshot ? assignedZones.length : undefined}>
    <header className={styles.header}>
      <div><h2 id={`${id}-title`}>{scopedZoneId ? `Variété · ${scopedLabel ?? "Zone indisponible"}` : individual ? "Zone de culture" : "Tes Buddies"}</h2>
        {snapshot ? <p className={styles.summary} data-culture-buddie-summary>
          {scopedZoneId ? scopedZone ? `${scopedZone.width * scopedZone.height} m² · Ce bac uniquement` : "Ce bac n’est plus disponible." : individual ? <><strong>{freeZones.length}</strong> zone{freeZones.length === 1 ? " disponible" : "s disponibles"}</>
            : <><strong>{assignedZones.length}</strong> zone{assignedZones.length > 1 ? "s" : ""} affectée{assignedZones.length > 1 ? "s" : ""} · <strong>{assignedArea} m²</strong></>}
        </p> : null}
      </div>
      <button type="button" className={styles.secondary} data-preparation-edit-plan disabled={disabled || blocked}
        onClick={onOpenWarehouse}><Pencil size={15} aria-hidden="true" /> Aménager</button>
    </header>
    {harvestMissing.length > 0 && <p className={styles.intro} data-first-harvest-preparation>
      <strong>À prévoir pour la récolte :</strong> {harvestMissing.join(" et ")}. Tu peux semer sans les installer maintenant.
    </p>}
    {!individual && <p className={styles.intro}>Un Buddie par zone, les mêmes cartes pour toutes. Les zones vides ou réservées au personnel ne participent pas à la campagne.</p>}
    {individual && !scopedZoneId && snapshot && zones.length > 0 && !freeZones.length && <div className={styles.noFree}>
      <p>{zones.every(zone => occupied(zone.id))
        ? "Toutes tes zones accueillent déjà une culture."
        : "Aucune zone équipée et libre pour semer."}</p>
      {onSeeActiveRuns && activeRuns.length > 0 && <button type="button" disabled={disabled || blocked} onClick={onSeeActiveRuns}>Voir les cultures en cours <ArrowRight size={15} aria-hidden="true" /></button>}
    </div>}
    {!individual && nextCapacity !== null ? <p className={styles.intro} data-next-rotation>
      Après ce semis, ta collection permettra de préparer {nextCapacity} zone{nextCapacity > 1 ? "s" : ""} sur {freeZones.length} au cycle suivant.
      {nextCapacity < freeZones.length ? " Tu peux retirer une affectation pour semer uniquement les zones de ton choix." : " Tu pourras alterner les variétés sur toutes ces zones."}
    </p> : null}
    {emptyCollection && (!individual || (scopedZoneId ? freeZones.some(zone => zone.id === scopedZoneId) : freeZones.length > 0)) ? <div className={styles.empty} data-empty-buddie-collection>
      <p role="status"><strong>Un Buddie pour commencer</strong><br />Il te faut une carte Buddie dans ta collection pour choisir une variété. Elle est conservée pendant la culture.</p>
      {onOpenBuddiePacks ? <button type="button" data-sylvain-target="prepare-packs" disabled={disabled || blocked} onClick={onOpenBuddiePacks}>Découvrir les Packs Buddies</button>
        : !api.isTutorial ? <Link href="/arene/placard?view=shop&section=buddies&from=game" data-sylvain-target="prepare-packs" aria-disabled={disabled || blocked || undefined} onClick={event => { if (disabled || blocked) event.preventDefault(); }}>Découvrir les Packs Buddies</Link> : null}
    </div> : null}
    {!snapshot ? <div className={styles.empty}>{loading ? <KqGameLoading>Lecture des zones de culture…</KqGameLoading> : <p>Les zones de culture sont indisponibles.</p>}<button type="button" disabled={disabled || blocked || loading} onClick={onRefresh}>Actualiser</button></div>
      : !zones.length ? <p className={styles.empty}>Ajoute une zone de culture dans ton entrepôt pour accueillir un Buddie.</p>
        : <div className={styles.zones}>
          {displayedZones.map(zone => {
            const identity = getKqZoneIdentity(snapshot.state, zone.id);
            const label = identity?.label ?? "Zone";
            if (reservation?.zoneId === zone.id) return <article key={zone.id} className={styles.zone} data-culture-buddie-zone={zone.id} data-culture-production-zone={zone.id}>
              <KqPrintedArt kind="help-workshop" className={styles.illustration} sizes="72px" />
              <div className={styles.zoneContent}>
                <p className={styles.zoneName}><span className={styles.zoneNumber} style={{ backgroundColor: identity?.color }} aria-label={label} data-zone-number={identity?.number}>{identity?.number ?? "Zone"}</span><strong>{zone.width * zone.height} m²</strong></p>
                <h3>Production autonome</h3>
                <p className={styles.state}><LockKeyhole size={13} aria-hidden="true" />{reservation.enabled ? "Gérée par le personnel" : "En pause · lots ou tâches à terminer"}</p>
                <p className={styles.reservation}>Réservée au circuit autonome, hors campagne et concours.</p>
                <div className={styles.actions}>
                  <Link href={`/arene/placard?view=workshop&catalog=equipment&zone=${encodeURIComponent(zone.id)}&from=game`} data-culture-production-equipment={zone.id} aria-disabled={disabled || blocked || undefined} onClick={event => { if (disabled || blocked) event.preventDefault(); }}>Choisir le matériel</Link>
                  <Link href="/arene/placard?view=staff" className={styles.secondary} aria-disabled={disabled || blocked || undefined} onClick={event => { if (disabled || blocked) event.preventDefault(); }}>Voir le personnel</Link>
                </div>
              </div>
            </article>;
            const buddie = KQ_BUDDIES.find(item => item.code === zone.buddieCode);
            const illustration = zone.buddieCode ? artwork[zone.buddieCode] : undefined;
            const remaining = zone.buddieCode && rotation ? getKqBuddieRotationRemaining(zone.buddieCode, rotation.recentBuddieCodes) : 0;
            const busy = occupied(zone.id);
            if (busy) {
              const selection = getPreparationRun(activeRuns, zone.id);
              return <article key={zone.id} className={`${styles.zone} ${styles.occupied}`} data-culture-buddie-zone={zone.id} data-culture-occupied>
                <div className={styles.zoneContent}>
                  <h3>{label}{buddie ? ` · ${buddie.name}` : ""}</h3>
                  <p className={styles.state}><LockKeyhole size={13} aria-hidden="true" /> Occupée · {zone.width * zone.height} m²</p>
                </div>
                <div className={styles.actions}>
                  {selection ? onOpenRun ? <button type="button" disabled={disabled || blocked}
                    aria-label={`Ouvrir la culture de la ${label.toLowerCase()}`} onClick={() => onOpenRun(selection)}>
                    Ouvrir la culture <ArrowRight size={15} aria-hidden="true" />
                  </button> : <Link href={`/arene/placard?view=game&run=${encodeURIComponent(selection.runId)}${selection.zoneId ? `&zone=${encodeURIComponent(selection.zoneId)}` : ""}`}
                    aria-disabled={disabled || blocked || undefined} aria-label={`Ouvrir la culture de la ${label.toLowerCase()}`}
                    onClick={event => { if (disabled || blocked) event.preventDefault(); }}>
                    Ouvrir la culture <ArrowRight size={15} aria-hidden="true" />
                  </Link> : onSeeActiveRuns ? <button type="button" disabled={disabled || blocked} onClick={onSeeActiveRuns}>Voir les cultures</button> : null}
                </div>
              </article>;
            }
            const unavailable = disabled || blocked || !zone.active || !!scopedZoneId && !isKqWarehouseZoneOperational(zone);
            const statusLabel = !zone.active ? "Zone en pause" : !isKqWarehouseZoneOperational(zone) ? "Éclairage à équiper"
              : !zone.buddieCode ? "À choisir" : ownedCodes === null ? "Collection à vérifier"
                : !ownedCodes.includes(zone.buddieCode) ? "Absent de ta collection" : !rotation ? "Disponibilité à vérifier"
                  : remaining ? `Rotation : encore ${remaining} autre${remaining > 1 ? "s" : ""} Buddie${remaining > 1 ? "s" : ""}` : "Variété disponible";
            return <article key={zone.id} className={styles.zone} data-culture-buddie-zone={zone.id} data-open={selectedZoneId === zone.id || undefined}>
              <div className={styles.illustration} aria-hidden="true">
                {buddie && hasModernBuddieArtwork(buddie.code) ? <BuddieCard code={buddie.code} name={buddie.name} rarity={buddie.rarity} cardNumber={buddie.cardNumber} imageUrl={illustration?.imageUrl} sizes="72px" />
                  : illustration?.imageUrl ? <Image src={illustration.imageUrl} width={72} height={108} alt="" sizes="72px" />
                    : <Leaf size={32} />}
              </div>
              <div className={styles.zoneContent}>
                <p className={styles.zoneName}><span className={styles.zoneNumber} style={{ backgroundColor: identity?.color }} aria-label={label} data-zone-number={identity?.number}>{identity?.number ?? "Zone"}</span><strong>{zone.width * zone.height} m²</strong></p>
                <h3>{buddie?.name ?? (zone.buddieCode ? "Buddie à vérifier" : "Aucune variété")}</h3>
                <p className={styles.state}>{remaining ? <LockKeyhole size={13} aria-hidden="true" /> : zone.active && zone.buddieCode && rotation && ownedCodes?.includes(zone.buddieCode) ? <Check size={13} aria-hidden="true" /> : null}{statusLabel}</p>
                <div className={styles.actions}>
                  {!emptyCollection ? <button type="button" ref={node => { if (node) triggers.current.set(zone.id, node); else triggers.current.delete(zone.id); }}
                    data-culture-buddie-change={zone.id} data-sylvain-target="prepare-buddie" disabled={unavailable || ownedCodes === null || rotation === null}
                    aria-label={`${zone.buddieCode ? "Changer" : "Choisir"} la variété de la ${label.toLowerCase()}`}
                    aria-expanded={selectedZoneId === zone.id} aria-controls={selectedZoneId === zone.id ? `${id}-picker` : undefined}
                    onClick={() => { setSelectedZoneId(previous => previous === zone.id ? null : zone.id); setError(""); setNotice(""); }}>
                    {zone.buddieCode ? "Changer" : "Choisir la variété"}
                  </button> : null}
                  {zone.buddieCode ? <button type="button" className={styles.remove} data-culture-buddie-remove={zone.id}
                    disabled={unavailable || ownedCodes === null || rotation === null} aria-label={`Retirer l’affectation de ${buddie?.name ?? "ce Buddie"} à la ${label.toLowerCase()}`}
                    onClick={() => choose(zone.id, null)}>Retirer</button> : null}
                </div>
              </div>
            </article>;
          })}
        </div>}
    {snapshot && (ownedCodes === null || rotation === null) && !blocked ? <p className={styles.unavailable}>
      {loading ? "Vérification de ta collection et de la rotation…" : ownedCodes === null ? "Ta collection n’a pas pu être vérifiée." : "La rotation des Buddies n’a pas pu être vérifiée."}
      <button type="button" className={styles.secondary} disabled={disabled || loading} onClick={onRefresh}>Actualiser</button>
    </p> : null}
    <div ref={feedback} tabIndex={-1} className={styles.feedback}>
      {status === "saving" ? <p role="status">Enregistrement de l’affectation…</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {status === "uncertain" ? <button type="button" data-culture-buddie-retry onClick={() => { if (attempt.current) void send(attempt.current); }}><RotateCw size={15} aria-hidden="true" /> Réessayer la même demande</button> : null}
      {status === "conflict" ? <button type="button" data-culture-buddie-refresh onClick={refresh}><RotateCw size={15} aria-hidden="true" /> Actualiser les affectations</button> : null}
    </div>
    {selectedZone && !occupied(selectedZone.id) && !emptyCollection ? <div ref={picker} id={`${id}-picker`} tabIndex={-1} className={styles.picker} data-culture-buddie-picker={selectedZone.id}>
      <div className={styles.pickerBar}><span>{scopedZoneId && scopedLabel ? `${scopedLabel} · ` : ""}{selectedZone.width * selectedZone.height} m² · Affectation gratuite</span><button type="button" className={styles.secondary} disabled={blocked} aria-label="Fermer le choix du Buddie" onClick={() => { setSelectedZoneId(null); restoreFocus(selectedZone.id); }}><X size={15} aria-hidden="true" /> Fermer</button></div>
      <KqBuddieCarousel key={selectedZone.id} id={`${id}-choices`} title={`Un Buddie pour la ${(selectedIdentity?.label ?? "zone").toLowerCase()}`} buddies={buddies} artwork={artwork}
        selectedCode={selectedZone.buddieCode ?? ""} rotation={rotation} compactRotation cultivationContext={cultivationContext}
        disabled={disabled || blocked || !selectedZone.active || occupied(selectedZone.id) || ownedCodes === null}
        unavailableReasons={unavailableReasons} onSelect={code => choose(selectedZone.id, code)} />
    </div> : null}
  </section>;
}
