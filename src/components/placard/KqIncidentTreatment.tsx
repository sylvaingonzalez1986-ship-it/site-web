"use client";
import { KqGameLoading } from "./KqGameLoading";
import Image from "next/image";
import { Bug, FlaskConical, ChevronRight } from "lucide-react";
import { useId, useRef, useState } from "react";
import { canApplyKqCareProduct, KQ_CARE_PRODUCTS } from "@/lib/kanab-quest-care";
import { formatKqCareDelivery, hasKqCareDelivery, KQ_CARE_DELIVERY_HOURS } from "@/lib/kq-care-delivery";
import { getKqWarehouseInputPack } from "@/lib/kanab-quest-warehouse-preparations";
import { getKqCareProductArtwork } from "@/lib/kanab-quest-care-artwork";
import { getKqCareZoneStock, type KqCareReserveSnapshot } from "@/lib/kanab-quest-care-reserve";
import type { KqCareSector } from "@/lib/kanab-quest-care-spatial";
import type { KqGameState } from "@/lib/kanab-quest-game";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { createClientRequestKey } from "@/lib/client-request-key";
import { describeKqLivingCare } from "./KqCareConfirmation";
import styles from "./KqCultureCare.module.css";

type Category = "pbi" | "input";
const useLabels: Record<string, string> = {
  sciarides: "larves de sciarides", aphids: "pucerons", mites: "tétranyques", thrips: "thrips", THRIPS: "suivi des thrips", IRON: "carence en fer",
  nutrition: "nutrition", roots: "sol et racines", ROOTS: "aération du sol", stress: "soutien face au stress",
  HEAT: "excès de chaleur", NITROGEN: "azote", PHOSPHORUS: "phosphore", POTASSIUM: "potassium",
  MAGNESIUM: "magnésium", CALCIUM: "calcium", MILDEW: "oïdium", SALTS: "stress salin",
};
const productUse = (targets: readonly string[]) => targets.map(key => useLabels[key]).filter(Boolean).join(", ");
const countLabel = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"}`;
const stockLabel = (count: number, kind: Category) => countLabel(count, kind === "pbi" ? "lâcher" : "charge");
const categories = [{ kind: "pbi", name: "Auxiliaires (PBI)", icon: Bug }, { kind: "input", name: "Intrants", icon: FlaskConical }] as const;

export function KqIncidentTreatment({ state, sector, target, reserve, loading, reserveError, disabled, onLoad, onApply, onOrder }: {
  state: KqGameState; sector: KqCareSector; target: string; reserve: KqCareReserveSnapshot | null;
  loading: boolean; reserveError: string; disabled: boolean; onLoad: () => void;
  onOrder?: (code: string, key: string, price: number) => Promise<void>;
  onApply: (code: string, sector: KqCareSector, key: string) => Promise<void>;
}) {
  const [kind, setKind] = useState<Category | null>(null);
  const [choice, setChoice] = useState<{ code: string; key: string } | null>(null);
  const [order, setOrder] = useState<{code:string; key:string; price:number; retry?:boolean} | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const moveFocus = (selector: string) => requestAnimationFrame(() => {
    const element = panel.current?.querySelector<HTMLElement>(selector);
    if (!element) return;
    if (element.hasAttribute("data-incident-treatment-quote") || element.hasAttribute("data-incident-order-quote")) {
      element.closest(`.${styles.incidentTreatmentQuote}`)?.scrollIntoView({ block: "nearest", behavior: "instant" });
      element.focus({ preventScroll: true });
    } else element.focus();
  });
  const stockOf = (code: string) => reserve ? getKqCareZoneStock(reserve, code, sector.zoneId) : 0;
  const items = KQ_CARE_PRODUCTS.filter(product => stockOf(product.code) > 0);
  const unavailablePbi = kind === "pbi" ? KQ_CARE_PRODUCTS.filter(item => item.kind === kind && stockOf(item.code) === 0) : [];
  const availableToOrder = onOrder && state.incidentVersion === 1 ? KQ_CARE_PRODUCTS.filter(p =>
    p.kind === kind && hasKqCareDelivery(p.code) && (stockOf(p.code) === 0 || !!reserve?.deliveries?.[p.code] || order?.code === p.code)
    && (reserve?.prices[p.code] !== undefined || !!reserve?.deliveries?.[p.code] || order?.code === p.code)) : [];
  const orderStock = async () => {
    if (!order || !onOrder || lock.current || disabled) return;
    lock.current = true; setSending(true); setError("");
    try {
      await onOrder(order.code, order.key, order.price);
      setOrder(null);
      moveFocus(`[data-incident-delivery="${order.code}"]`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Commande à vérifier avant de réessayer.");
      setOrder({...order,retry:true});
      moveFocus("[data-incident-treatment-error]");
    } finally { lock.current = false; setSending(false); }
  };
  const quote = choice && describeKqLivingCare(choice.code, target, true);
  const chosenArtwork = choice ? getKqCareProductArtwork(choice.code) : undefined;
  const chosenUse = productUse(KQ_CARE_PRODUCTS.find(product => product.code === choice?.code)?.targets ?? []);
  const pending = state.incidentView?.pendingSectors.some(cell => cell.zoneId === sector.zoneId && cell.x === sector.x && cell.y === sector.y);
  const apply = async () => {
    if (!choice || disabled || lock.current || !canApplyKqCareProduct(state, choice.code, sector).allowed) return;
    lock.current = true; setSending(true); setError("");
    try {
      await onApply(choice.code, sector, choice.key);
      setChoice(null); setKind(null);
      moveFocus("[data-incident-treatment-title]");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Résultat indisponible. Réessaie sans nouvelle consommation.");
      moveFocus("[data-incident-treatment-error]");
    } finally { lock.current = false; setSending(false); }
  };
  return <section ref={panel} className={styles.incidentTreatment} aria-labelledby={id} data-incident-treatment>
    <h4 id={id} tabIndex={-1} data-incident-treatment-title>Choisir un soin</h4>
    {pending && !choice ? <p role="status">Soin en cours sur cette case. Le bilan indiquera si le problème a ralenti ou s’il est maîtrisé.</p> : <>
      {!choice && <div className={styles.incidentTreatmentChoices}>
        {categories.map(({ kind: value, name, icon: Icon }) => <button key={value} data-incident-category={value} type="button" className={styles.qualityLink}
          aria-expanded={kind === value} aria-controls={kind === value ? id + "-products" : undefined} disabled={disabled || sending || !!order}
          onClick={() => { setKind(kind === value ? null : value); if (kind !== value && !reserve && !loading) onLoad(); }}>
          <Icon size={18} aria-hidden="true" /><span>{name}{reserve ? <small>{countLabel(items.filter(p => p.kind === value).length, "produit")} en réserve</small> : null}</span>
        </button>)}
      </div>}
      {kind && !choice && <div id={id + "-products"}>
        {loading ? <KqGameLoading>Chargement de la réserve…</KqGameLoading> : reserveError ? <p role="status">{reserveError} <button type="button" className={styles.basicCare} onClick={onLoad}>Réessayer</button></p> : reserve ? <>
          {items.some(p => p.kind === kind) ? <ul className={styles.incidentTreatmentList}>{items.filter(p => p.kind === kind).map(p => {
            const art = getKqCareProductArtwork(p.code);
            const intendedUse = productUse(p.targets);
            const permission = canApplyKqCareProduct(state, p.code, sector);
            return <li key={p.code}><button type="button" data-incident-product={p.code} disabled={disabled || !permission.allowed} onClick={() => {
              setError(""); setChoice({ code: p.code, key: createClientRequestKey() }); moveFocus("[data-incident-treatment-quote]");
            }}>
              {art && <Image src={art.src} alt="" width={42} height={42} />}
              <span className={styles.incidentTreatmentIdentity}><strong>{p.name}</strong><small>{intendedUse || "Usage polyvalent"}</small>{p.pbi && <small>{p.pbi.role}</small>}
                <small className={styles.incidentTreatmentStock}>{stockLabel(stockOf(p.code), p.kind)} en réserve</small>
                {!permission.allowed && <small>{permission.reason}</small>}
              </span>{permission.allowed && <ChevronRight size={17} aria-hidden="true" />}
            </button></li>;
          })}</ul> : <p>Aucun {kind === "pbi" ? "auxiliaire" : "intrant"} en réserve pour ce bac.</p>}
          {availableToOrder.filter(p => !order || order.code === p.code).map(p => {
            const price = reserve.prices[p.code];
            const delivery = reserve.deliveries?.[p.code];
            const art = getKqCareProductArtwork(p.code);
            const pack = getKqWarehouseInputPack(p.code);
            const isSciarid = p.code === "CARE-STRATIOLAELAPS";
            return <div key={p.code} className={styles.incidentTreatmentQuote}>
              <div className={styles.incidentTreatmentProduct}>
                {art && <Image src={art.src} alt="" width={42} height={42} />}
                <div><strong>{pack?.name ?? p.name}</strong><small className={styles.incidentTreatmentUse}>{productUse(p.targets)}</small></div>
              </div>
              {delivery && <><p role="status" tabIndex={-1} data-incident-delivery={p.code}>En livraison · arrivée le {formatKqCareDelivery(delivery)} (heure locale). Aucun soin lancé.</p>
                <button type="button" className={styles.basicCare} disabled={disabled || sending} onClick={onLoad}>Actualiser la réserve</button></>}
              {!delivery && !order && price !== undefined && <>
                <button type="button" className={styles.qualityLink} data-sciarid-order={isSciarid || undefined} data-incident-order={p.code}
                  disabled={disabled || reserve.cashCents < price} onClick={() => {
                    setError(""); setOrder({code:p.code,key:createClientRequestKey(),price}); moveFocus("[data-incident-order-quote]");
                  }}>Commander · {formatKqCash(price)} · {KQ_CARE_DELIVERY_HOURS} h de jeu</button>
                {reserve.cashCents < price && <p>Trésorerie insuffisante.</p>}
              </>}
              {order?.code === p.code && <>
                <dl data-incident-order-quote data-sciarid-order-quote={isSciarid || undefined} tabIndex={-1}>
                  <div><dt>Commande</dt><dd>1 {isSciarid ? "lot" : "conditionnement"}{pack ? ` · ${stockLabel(pack.chargesPerPack, p.kind)} de jeu` : ""}</dd></div>
                  <div><dt>Coût</dt><dd>{formatKqCash(order.price)} virtuels</dd></div>
                  <div><dt>Livraison</dt><dd>{KQ_CARE_DELIVERY_HOURS} h de jeu · retour dans la réserve</dd></div>
                </dl>
                <p>{isSciarid ? "En attendant, le foyer peut s’étendre. Tu peux isoler le bac." : "La culture continue d’évoluer. Cette commande ne lance aucun soin."}</p>
                {error && <p role="alert" tabIndex={-1} data-incident-treatment-error>{error}</p>}
                <div className={styles.incidentTreatmentChoices}>
                  {!order.retry && <button type="button" className={styles.basicCare} disabled={sending} onClick={() => {
                    setOrder(null); setError(""); moveFocus(`[data-incident-order="${p.code}"]`);
                  }}>Annuler</button>}
                  <button type="button" className={styles.qualityLink} data-sciarid-order-confirm={isSciarid || undefined} data-incident-order-confirm={p.code}
                    disabled={disabled || sending} onClick={() => void orderStock()}>
                    {sending ? "Enregistrement…" : order.retry ? "Vérifier la commande" : "Confirmer la commande"}
                  </button>
                </div></>}
            </div>;
          })}
          {unavailablePbi.some(p => !availableToOrder.includes(p)) && <details className={styles.basicCareDetails}>
            <summary>Autres auxiliaires hors stock</summary>
            <ul className={styles.incidentTreatmentList}>{unavailablePbi.filter(p => !availableToOrder.includes(p)).map(p => {
              const art = getKqCareProductArtwork(p.code);
              return <li key={p.code} className={styles.incidentTreatmentUnavailable}>
                {art && <Image src={art.src} alt="" width={42} height={42} />}
                <span className={styles.incidentTreatmentIdentity}><strong>{p.name}</strong><small>{productUse(p.targets)}</small>
                  <small className={styles.incidentTreatmentStock}>Aucun lâcher</small></span>
              </li>;
            })}</ul>
          </details>}
        </> : null}
      </div>}
      {quote && <div className={styles.incidentTreatmentQuote}>
        <div className={styles.incidentTreatmentProduct}>
          {chosenArtwork && <Image src={chosenArtwork.src} alt="" width={42} height={42} />}
          <div>
            <strong tabIndex={-1} data-incident-treatment-quote>{quote.title}</strong>
            {chosenUse && <small className={styles.incidentTreatmentUse} data-incident-expected-use>Usage dans le jeu : {chosenUse}</small>}
          </div>
        </div>
        <dl><div><dt>Cible</dt><dd>{quote.target}</dd></div><div><dt>Coût</dt><dd>{kind === "pbi" ? "1 lâcher" : "1 charge"} · 0 € à payer</dd></div><div><dt>Suivi</dt><dd>{quote.timing}</dd></div></dl>
        <p>Effet non garanti. Les pertes déjà subies restent.</p>
        {error && <p role="alert" tabIndex={-1} data-incident-treatment-error>{error}</p>}
        <div className={styles.incidentTreatmentChoices}>
          <button type="button" className={styles.basicCare} disabled={sending} onClick={() => {
            setChoice(null); setError(""); moveFocus(`[data-incident-product="${choice?.code}"]`);
          }}>Annuler</button>
          <button type="button" data-incident-treatment-confirm className={styles.qualityLink}
            disabled={sending || disabled || !choice || !canApplyKqCareProduct(state, choice.code, sector).allowed || (!error && stockOf(choice.code) < 1)} onClick={() => void apply()}>
            {sending ? "Enregistrement…" : error ? "Vérifier l’application" : "Confirmer le soin"}
          </button>
        </div>
      </div>}
    </>}
  </section>;
}
