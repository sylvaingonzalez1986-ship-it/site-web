"use client";

import { useEffect, useRef, useState } from "react";
import { AppDialog } from "@/components/ui/AppDialog";
import { KQ_GAME_DAY_MS } from "@/lib/kanab-quest-business";
import { formatKqFarmDate } from "@/lib/kanab-quest-farm-calendar";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import Image from "next/image";
import Link from "next/link";
import { getKqCareProductArtwork } from "@/lib/kanab-quest-care-artwork";
import { getKqWarehouseInputPack, KQ_ENTRANCE_AIRLOCK_PREVENTION_PERCENT, KQ_WAREHOUSE_PREPARATION_CATALOG as catalog, type KqWarehouseCleaningRecord, type KqWarehousePreparationItem, type KqWarehousePreparations, type KqWarehouseInputCode } from "@/lib/kanab-quest-warehouse-preparations";
import { useWarehousePreparations } from "./useWarehousePreparations";
import { KqWarehouseInputCatalog } from "./KqWarehouseInputCatalog";
import { formatKqCareDelivery } from "@/lib/kq-care-delivery";
import { KqProgressMeter } from "./KqVisuals";
import styles from "./KqWarehouseSupplies.module.css";

const airlockCode = "SIM-HYGIENE-03";
export const doseCount = (quantity: number) => `${quantity.toLocaleString("fr-FR")} dose${quantity > 1 ? "s" : ""}`;
const provisions = ["WAREHOUSE-PBI", "WAREHOUSE-MAINTENANCE"] as const;
const descriptions: Record<string,string> = {
  "WAREHOUSE-VACUUM": "Retire les débris avant le lavage. Un seul aspirateur équipe tout l’entrepôt.",
  "WAREHOUSE-MOP": "Lave le sol après le passage de l’aspirateur. Réutilisable dans tout l’entrepôt.",
};
export function preparationDate(value: string, state: KqWarehousePreparations) {
  const time = new Date(value);
  if (!Number.isFinite(+time)) return "Date indisponible";
  const origin = "calendarOrigin" in state && typeof state.calendarOrigin === "string" && state.calendarOrigin;
  const date = time.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  if (!origin) return date;
  return `${formatKqFarmDate(origin, +time)} en jeu (${date}, heure réelle)`;
}

export type KqWarehousePreparationRegister = ReturnType<typeof useWarehousePreparations>;
type Register = KqWarehousePreparationRegister;
type OpenShop = (code?: string) => void;

const cleaningTools = {
  vacuum: { code: "WAREHOUSE-VACUUM", label: "Aspirer", action: "Passer l’aspirateur · ½ h de jeu" },
  mop: { code: "WAREHOUSE-MOP", label: "Laver le sol", action: "Passer la serpillière · 1 h de jeu" },
} as const;
const cleaningSteps = ["vacuum", "mop"] as const;

function usePreparationClock(state: KqWarehousePreparations | null) {
  const reference = state?.serverNow;
  const pending = Boolean(state?.cleaning.vacuum.pending || state?.cleaning.mop.pending);
  const hasValidPass = !!state && !!reference && Object.values(state.cleaning).some(pass => Date.parse(pass.expiresAt ?? "") > Date.parse(reference));
  const [clock, setClock] = useState<{ reference: string; elapsedMs: number }>();
  useEffect(() => {
    if (!reference || (!pending && !hasValidPass)) return;
    const start = performance.now();
    const timer = window.setInterval(() => setClock({ reference, elapsedMs: performance.now() - start }), pending ? 1_000 : 15_000);
    return () => window.clearInterval(timer);
  }, [reference, pending, hasValidPass]);
  return Date.parse(reference ?? "") + (clock?.reference === reference ? clock?.elapsedMs ?? 0 : 0);
}

function gameDuration(ms: number) {
  const totalMinutes = Math.max(0, Math.ceil(ms / (KQ_GAME_DAY_MS / 1440)));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor(totalMinutes % 1440 / 60);
  if (days > 0) return `${days} j ${hours} h de jeu`;
  if (hours > 0) return `${hours} h ${totalMinutes % 60} min de jeu`;
  return `${totalMinutes} min de jeu`;
}

function CleaningProgress({ record, state, now }: {
  record: KqWarehouseCleaningRecord; state: KqWarehousePreparations; now: number;
}) {
  const expiresAt = Date.parse(record.expiresAt ?? "");
  const completedAt = Date.parse(record.completedAt ?? "");
  if (record.pending) {
    const { startsAt, endsAt, workChoice } = record.pending;
    const assignee = workChoice === "player" ? "Toi" : workChoice.startsWith("employee:") ? "Un salarié" : "Affectation automatique";
    const end = Date.parse(endsAt);
    const start = Date.parse(startsAt);
    return <>
      <p role="status">En cours · {assignee} · fin prévue le <time dateTime={endsAt}>{preparationDate(endsAt, state)}</time></p>
      {Number.isFinite(now) && end > start && <KqProgressMeter label="Avancement du passage" value={Math.min(end, now) - start} max={end - start}
        valueLabel={now < end ? `${gameDuration(end - now)} restantes` : "Validation en cours"} tone="gold" />}
      {record.expiresAt && now < expiresAt && <p className={styles.note}>Le passage précédent reste valable jusqu’au {preparationDate(record.expiresAt, state)}.</p>}
    </>;
  }
  if (!record.expiresAt) return <p>Aucun passage validé.</p>;
  if (!Number.isFinite(now)) return <p>Échéance · <time dateTime={record.expiresAt}>{preparationDate(record.expiresAt, state)}</time></p>;
  if (expiresAt <= now) return <p className={styles.intervention}>À renouveler · précédent passage expiré le {preparationDate(record.expiresAt, state)}</p>;
  return <>
    <p>{expiresAt - now <= KQ_GAME_DAY_MS ? "À renouveler bientôt" : "Valide"} · jusqu’au <time dateTime={record.expiresAt}>{preparationDate(record.expiresAt, state)}</time></p>
    {expiresAt > completedAt && <KqProgressMeter label="Validité restante" value={expiresAt - now} max={expiresAt - completedAt} valueLabel={gameDuration(expiresAt - now)}
      tone={expiresAt - now <= KQ_GAME_DAY_MS ? "gold" : "teal"} />}
  </>;
}

export function KqWarehouseCleaningPanel({ register, airlockInstalled, onOpenShop, onInspectAirlock }: {
  register: Register; airlockInstalled: boolean; onOpenShop?: OpenShop; onInspectAirlock?: () => void;
}) {
  const [worker, setWorker] = useState<"player" | "auto">("player");
  const { state, busy, uncertain } = register;
  const now = usePreparationClock(state);
  const inProgress = state?.cleaning.vacuum.pending ?? state?.cleaning.mop.pending;
  const installed = state?.entranceAirlock ?? airlockInstalled;
  const cleaningKnown = !!state && !busy && !register.error && !uncertain;
  const vacuumExpiry = Date.parse(state?.cleaning.vacuum.expiresAt ?? "");
  const vacuumOwned = !!state?.items.find(item => item.code === cleaningTools.vacuum.code && item.availableQuantity > 0);
  return <div className={`${styles.panel} ${styles.inline}`} data-warehouse-cleaning data-sylvain-target="cleaning"
    data-sylvain-seen={cleaningKnown && Object.values(state.cleaning).some(record => !!record.completedAt) ? "cleaning" : undefined}
    data-sylvain-cleaning-renew={cleaningKnown && vacuumOwned && !inProgress && vacuumExpiry <= now || undefined} tabIndex={-1}>
    <RegisterStatus register={register} />
    {state && <>
      <label>Qui s’en charge ? <select value={worker} disabled={!!inProgress || busy || uncertain} onChange={event => setWorker(event.target.value === "auto" ? "auto" : "player")}>
        <option value="player">Moi</option><option value="auto">Affectation automatique</option>
      </select></label>
      {cleaningSteps.map(step => {
        const record = state.cleaning[step];
        const { code, label, action } = cleaningTools[step];
        const item = state.items.find(candidate => candidate.code === code);
        const owned = Boolean(item?.availableQuantity);
        const block = !owned ? `Achète ${step === "vacuum" ? "l’aspirateur" : "la serpillière"} dans le rayon Nettoyage.`
          : inProgress ? "Un nettoyage est en cours."
          : step === "mop" && (!Number.isFinite(vacuumExpiry) || Number.isFinite(now) && vacuumExpiry < now + KQ_GAME_DAY_MS / 24)
            ? "Une aspiration doit rester valide jusqu’à la fin du lavage." : "";
        return <section key={step} className={styles.registerLine}
          data-sylvain-cleaning-pending={cleaningKnown && record.pending ? step : undefined}>
          <h4>{label}</h4>
          <CleaningProgress record={record} state={state} now={now} />
          <p className={styles.note}>{item?.name ?? catalog[code].name} · {owned ? "Possédé" : "À acquérir"}</p>
          {!record.pending && block && <p className={styles.note}>{block}</p>}
          <div className={styles.actions}>
            <button type="button" data-primary data-warehouse-clean-step={step} disabled={!!block || busy || uncertain}
              onClick={() => register.act({ action: "clean", step, workChoice: worker })}>{action}</button>
            {!owned && onOpenShop && <button type="button" onClick={() => onOpenShop(code)}>Voir l’outil en boutique</button>}
          </div>
        </section>;
      })}
    </>}
    <section className={styles.registerLine}>
      <h4>Sas d’entretien</h4>
      <p>{installed ? "Installé au seuil sud" : "À installer au seuil sud"} · {KQ_ENTRANCE_AIRLOCK_PREVENTION_PERCENT} % de réduction du risque sanitaire restant au prochain semis.</p>
      <div className={styles.actions}>
        {installed && onInspectAirlock && <button type="button" onClick={onInspectAirlock}>Localiser le sas</button>}
        {!installed && onOpenShop && <button type="button" onClick={() => onOpenShop(airlockCode)}>Voir le sas en boutique</button>}
      </div>
    </section>
    <details><summary>Effet des passages au semis</summary>
      <p className={styles.note}>L’aspiration réduit le risque sanitaire de 5 %, le lavage de 10 %. Chaque passage reste valable sept jours de jeu et leurs effets s’ajoutent quand les deux sont valides au semis. Le sas protège tout l’entrepôt.</p>
    </details>
  </div>;
}
function CleaningTool({ item, register, targeted }: {
  item: Extract<KqWarehousePreparationItem, { kind: "equipment" }>; register: Register; targeted: boolean;
}) {
  const owned = item.availableQuantity > 0;
  const affordable = !!register.state && item.priceCents <= register.state.cashCents;
  const art = getKqCareProductArtwork(item.code);
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!targeted) return;
    card.current?.scrollIntoView({ block: "start", behavior: "instant" });
    card.current?.focus({ preventScroll: true });
  }, [targeted]);
  return <article className={`${styles.sheet} ${styles.productCard}`} ref={card} tabIndex={-1}
    data-warehouse-supply={item.code} data-warehouse-shop-product={item.code}>
    {art && <Image src={art.src} alt="" width={80} height={80} style={{ objectFit: "contain" }} />}
    <h4>{item.name}</h4><p>{descriptions[item.code]}</p>
    <strong>{owned ? "Possédé" : "À acquérir"}</strong>
    <span>{formatKqCash(item.priceCents)} / {item.unit}</span>
    {!owned && <button type="button" disabled={!affordable || register.busy || register.uncertain}
      onClick={() => register.act({ action: "purchase", code: item.code, quantity: 1, expectedCents: item.priceCents })}>
      Acheter · {formatKqCash(item.priceCents)}
    </button>}
    {!owned && !affordable && <p className={styles.note}>Trésorerie insuffisante pour cet achat.</p>}
  </article>;
}

export function RegisterStatus({ register }: { register: Register }) {
  return <div aria-live="polite">{register.error ? <div className={styles.row}><p role="alert" className={styles.error}>{register.error}</p>
    <button type="button" disabled={register.busy} onClick={register.refresh}>{register.uncertain ? "Vérifier l’opération" : "Relire le registre"}</button></div>
    : register.busy ? <p>{register.state ? "Actualisation du registre…" : "Lecture du registre…"}</p> : null}</div>;
}

export function KqWarehouseCleaning({ open, onClose }: { open: boolean; onClose: () => void }) {
  const register = useWarehousePreparations(undefined, open);
  return <AppDialog open={open} onClose={onClose} title="Nettoyer l’entrepôt" bodyClassName={styles.cleaningPanel}>
    <KqWarehouseCleaningPanel register={register} airlockInstalled={!!register.state?.entranceAirlock} />
  </AppDialog>;
}

export function KqWarehouseSupplies({ onPaid, initialCode }: { onPaid?: (cashCents: number) => void; initialCode?: string }) {
  const register = useWarehousePreparations(onPaid);
  return <div className={styles.panel} data-warehouse-supplies="hygiene">
    <RegisterStatus register={register} />
    {register.state && <div className={styles.cards}>{register.state.items.filter(item => item.kind === "equipment").map(item =>
      <CleaningTool key={item.code} item={item} register={register} targeted={initialCode === item.code} />)}</div>}
  </div>;
}
export function WarehouseRunSupplies({ runs, locked = false }: { runs: { runId: string; name: string }[]; locked?: boolean }) {
  const register = useWarehousePreparations();
  return <div className={styles.panel}><Link href="/arene/placard?view=workshop&section=irrigation">Ouvrir Irrigation &amp; nutrition</Link><RegisterStatus register={register} />{register.state && runs.map(({ runId, name }) => {
    const record = register.state!.runs.find(r => r.runId === runId);
    const available = record?.available ?? record?.reserved ?? {};
    const usable = provisions.filter(code => (available[code] ?? 0) > 0);
    return <section className={styles.sheet} key={runId}><h4>{name}</h4>
      {usable.length ? usable.map(code => {
        return <div className={styles.row} key={code}><span>{getKqWarehouseInputPack(code)?.name ?? catalog[code].name} · {doseCount(available[code] ?? 0)} dans le stock utilisable ici</span>
          <button type="button" data-warehouse-use={code} disabled={locked || register.busy || register.uncertain} onClick={() => register.act({ action: "use", runId, quantities: { [code]: 1 } })}>Utiliser une dose</button>
        </div>;
      })
        : <p>Aucune provision générale du stock présent au semis ne reste disponible pour cette zone.</p>}
      {Object.entries(available).some(([code, quantity]) => code.startsWith("CARE-") && quantity > 0) && <p>Pour traiter un problème sur une case de cette zone, ouvre Santé → Produits de soin.</p>}
      {record && Object.entries(record.consumed).filter(([, count]) => count > 0).map(([code, count]) => <p className={styles.note} key={code}>{getKqWarehouseInputPack(code)?.name ?? catalog[code as KqWarehouseInputCode].name} · consommation de {doseCount(count)}</p>)}
    </section>;
  })}</div>;
}

export function WarehouseStockRegister({ onPaid }: { onPaid: (cashCents: number) => void }) {
  const [showCatalog, setShowCatalog] = useState(false);
  const register = useWarehousePreparations(onPaid);
  const items = register.state?.items.filter(i => i.availableQuantity + i.reservedQuantity > 0 || (i.kind === "consumable" && ((i.legacyPassQuantity ?? 0) > 0 || !!i.deliveryAt))) ?? [];
  return <section className={styles.panel} aria-label="Stock des intrants et des outils"><h3>Stock des intrants et des outils</h3>
    <RegisterStatus register={register} />
    {register.state && <div className={styles.sheet}>
      <button type="button" data-warehouse-input-catalog aria-expanded={showCatalog} disabled={register.busy}
        onClick={() => setShowCatalog(!showCatalog)}>{showCatalog ? "Fermer le rayon" : "Acheter des intrants"}</button>
      {showCatalog && <KqWarehouseInputCatalog register={register} />}
      {!items.length && <p>Réserve vide. Tes achats apparaîtront ici.</p>}
      {items.map(i => <div className={styles.row} key={i.code}><strong>{getKqWarehouseInputPack(i.code)?.name ?? i.name}</strong>
        {i.kind === "equipment" ? <span>Possédé · tout l’entrepôt</span> : <span>{i.availableQuantity.toLocaleString("fr-FR")} utilisations en stock{i.reservedQuantity > 0 && ` · ${i.reservedQuantity} déjà affectées en plus`}{!!i.legacyPassQuantity && ` · ${i.legacyPassQuantity} traitement(s) de zone en réserve`}{i.deliveryAt && ` · En livraison, arrivée le ${formatKqCareDelivery(i.deliveryAt)}`}</span>}
      </div>)}
      {!!register.state.injectors?.length && <p>Injecteurs · {register.state.injectors.length} possédés, dont {register.state.injectors.filter(i => i.stationId === null).length} en réserve.</p>}
    </div>}
  </section>;
}
