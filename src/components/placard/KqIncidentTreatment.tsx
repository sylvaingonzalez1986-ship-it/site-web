"use client";
import { KqGameLoading } from "./KqGameLoading";
import Image from "next/image";
import { Bug, FlaskConical, ChevronRight } from "lucide-react";
import { useId, useRef, useState } from "react";
import { canApplyKqCareProduct, KQ_CARE_PRODUCTS } from "@/lib/kanab-quest-care";
import { formatKqCareDelivery, hasKqCareDelivery, isKqSoilPreparationProduct, KQ_CARE_DELIVERY_HOURS } from "@/lib/kq-care-delivery";
import { getKqWarehouseInputPack } from "@/lib/kanab-quest-warehouse-preparations";
import { getKqLivingInterventionDelay } from "@/lib/kanab-quest-incident-delays";
import { getKqCareProductArtwork } from "@/lib/kanab-quest-care-artwork";
import { getKqCareSectorLabel, getKqCareZoneStock, type KqCareReserveSnapshot } from "@/lib/kanab-quest-care-reserve";
import { getKqCareSectors, sectorKey, type KqCareSector } from "@/lib/kanab-quest-care-spatial";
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

// Select an explicit square or the exact whole cultivated zone, never an implicit partial selection.
export function KqReserveInputAction({ state, zoneId, code, reserve, disabled, onChoose }: {
  state: KqGameState; zoneId: string; code: string; reserve: KqCareReserveSnapshot; disabled: boolean;
  onChoose: (sector: KqCareSector, coverage?: number) => void;
}) {
  const [picked, setPicked] = useState("");
  const sectors = getKqCareSectors(state).filter(cell => cell.zoneId === zoneId);
  const stock = getKqCareZoneStock(reserve, code, zoneId);
  const eligible = stock > 0 ? sectors.filter(cell => canApplyKqCareProduct(state, code, cell).allowed) : [];
  const selected = eligible.length === 1 ? eligible[0] : eligible.find(cell => sectorKey(cell) === picked);
  const area = sectors.length;
  const wholeAllowed = state.incidentVersion === 1 && !state.campaign && area > 1 && area <= 100;
  const wholeReady = wholeAllowed && eligible.length === area && stock >= area;
  const wholeReason = wholeAllowed && !wholeReady
    ? stock < area ? `Stock insuffisant · ${area} charges nécessaires, ${stock} disponibles.`
      : `${area - eligible.length} case(s) indisponible(s) pour ce soin. Choisis une case disponible.`
    : undefined;
  const reason = stock < 1 ? "Aucune charge disponible dans ce bac."
    : !sectors.length ? "Aucune case cultivée disponible dans ce bac."
      : !eligible.length ? canApplyKqCareProduct(state, code, sectors[0]).reason : undefined;
  return <div data-reserve-input-action={code} className={styles.reserveInputAction}>
    {eligible.length > 1 && <label>Un carré · 1 m² <select aria-label={`Case à traiter avec ${KQ_CARE_PRODUCTS.find(p => p.code === code)?.name ?? code}`}
      value={selected ? sectorKey(selected) : ""} disabled={disabled} onChange={event => setPicked(event.target.value)}>
      <option value="">Choisir une case</option>
      {eligible.map(cell => <option key={sectorKey(cell)} value={sectorKey(cell)}>{getKqCareSectorLabel(state, cell)}</option>)}
    </select></label>}
    {eligible.length === 1 && <small>{getKqCareSectorLabel(state, eligible[0])}</small>}
    <button type="button" className={styles.qualityLink} data-reserve-use={code} disabled={disabled || !selected}
      onClick={() => { if (!disabled && selected && stock > 0 && canApplyKqCareProduct(state, code, selected).allowed) onChoose(selected); }}>
      Utiliser · 1 charge
    </button>
    {wholeAllowed && <button type="button" className={styles.reserveWholeZone} data-reserve-whole={code}
      disabled={disabled || !wholeReady} onClick={() => { if (!disabled && wholeReady) onChoose(sectors[0], area); }}>
      Toute la zone · {area} m² <small>{area} charges</small>
    </button>}
    {wholeReason && <small data-reserve-whole-reason>{wholeReason}</small>}
    {reason && <small data-reserve-use-reason>{reason}</small>}
  </div>;
}

type TreatmentTarget = { sector: KqCareSector; target: string; onApply: (code: string, sector: KqCareSector, key: string) => Promise<void>; zoneId?: never }
  | { sector?: never; target?: never; onApply?: never; zoneId: string };

export function KqIncidentTreatment({ state, sector, target, zoneId, reserve, loading, reserveError, disabled, onLoad, onApply, onOrder, onPendingChange, onOpenPbi, inputShortcut = false, onApplyReserve }: TreatmentTarget & {
  state: KqGameState; reserve: KqCareReserveSnapshot | null;
  loading: boolean; reserveError: string; disabled: boolean; onLoad: () => void;
  onOrder?: (code: string, key: string, price: number) => Promise<void>;
  onPendingChange?: (pending: boolean) => void;
  onOpenPbi?: () => void;
  inputShortcut?: boolean;
  onApplyReserve?: (code: string, sector: KqCareSector, key: string, coverage?: number) => Promise<void>;
}) {
  const reserveOnly = !sector;
  const inputsOnly = reserveOnly && inputShortcut && !!onOpenPbi;
  // The cutaway can point to the front row or the whole zone. Keep the
  // exact observed sector available even when it is hidden behind that row.
  const exactSector = sector && (state.warehouse?.activeAreaM2 ?? 1) > 1;
  const [kind, setKind] = useState<Category | null>(null);
  const [choice, setChoice] = useState<{ code: string; key: string; sector?: KqCareSector; coverage?: number } | null>(null);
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
  const stockOf = (code: string) => reserve ? getKqCareZoneStock(reserve, code, sector?.zoneId ?? zoneId!) : 0;
  const products = KQ_CARE_PRODUCTS.filter(product => !isKqSoilPreparationProduct(product.code));
  const items = products.filter(product => stockOf(product.code) > 0);
  const categoryProducts = products.filter(product => product.kind === kind)
    .sort((a, b) => Number(stockOf(b.code) > 0) - Number(stockOf(a.code) > 0));
  const canOrder = (code: string) => !!onOrder && state.incidentVersion === 1 && hasKqCareDelivery(code);
  const orderStock = async () => {
    if (!order || !onOrder || lock.current || disabled) return;
    lock.current = true; setSending(true); setError(""); onPendingChange?.(true);
    try {
      await onOrder(order.code, order.key, order.price);
      setOrder(null);
      moveFocus(`[data-incident-delivery="${order.code}"]`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Commande à vérifier avant de réessayer.");
      setOrder({...order,retry:true});
      moveFocus("[data-incident-treatment-error]");
    } finally { lock.current = false; setSending(false); onPendingChange?.(false); }
  };
  const chosenSector = choice?.sector ?? sector;
  const coverage = choice?.coverage ?? 1;
  const chosenTarget = coverage > 1 ? `Toute la zone · ${coverage} m²` : choice?.sector ? getKqCareSectorLabel(state, choice.sector) : target;
  const quote = choice && chosenTarget && describeKqLivingCare(choice.code, chosenTarget, coverage === 1);
  const allowedChoice = !!choice && !!chosenSector && (coverage > 1
    ? state.incidentVersion === 1 && !state.campaign && getKqCareSectors(state).filter(cell => cell.zoneId === chosenSector.zoneId).length === coverage &&
      getKqCareSectors(state).filter(cell => cell.zoneId === chosenSector.zoneId).every(cell => canApplyKqCareProduct(state, choice.code, cell).allowed)
    : canApplyKqCareProduct(state, choice.code, chosenSector).allowed);
  const chosenArtwork = choice ? getKqCareProductArtwork(choice.code) : undefined;
  const chosenUse = productUse(KQ_CARE_PRODUCTS.find(product => product.code === choice?.code)?.targets ?? []);
  const pending = sector && state.incidentView?.pendingSectors.some(cell => cell.zoneId === sector.zoneId && cell.x === sector.x && cell.y === sector.y);
  const categoryLabel = (value: Category, name: string) => {
    if (value === "pbi") return onOpenPbi ? "Auxiliaires sur cette case" : name;
    if (sector) return onOpenPbi ? "Intrants sur cette case" : name;
    if (kind === value) return "Masquer les intrants";
    return inputsOnly ? "Intrants du bac" : "Choisir un intrant";
  };
  const apply = async () => {
    const submit = reserveOnly ? onApplyReserve : onApply;
    if (!choice || !chosenSector || !submit || disabled || lock.current || (!error && (!allowedChoice || stockOf(choice.code) < coverage))) return;
    lock.current = true; setSending(true); setError(""); onPendingChange?.(true);
    try {
      if (reserveOnly) await onApplyReserve!(choice.code, chosenSector, choice.key, choice.coverage);
      else await onApply!(choice.code, chosenSector, choice.key);
      setChoice(null); setKind(null);
      moveFocus("[data-incident-treatment-title]");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Résultat indisponible. Réessaie sans nouvelle consommation.");
      moveFocus("[data-incident-treatment-error]");
    } finally { lock.current = false; setSending(false); onPendingChange?.(false); }
  };
  return <section ref={panel} className={styles.incidentTreatment} aria-labelledby={id} data-incident-treatment={!reserveOnly || undefined} data-care-stock-only={reserveOnly || undefined}>
    <h4 id={id} tabIndex={-1} data-incident-treatment-title className={inputsOnly ? styles.targetForReader : undefined}>{reserveOnly ? "Réserve de soins" : "Choisir un soin"}</h4>
    {reserveOnly && !onOpenPbi && <p>{onApplyReserve ? "Choisis un intrant disponible, puis un carré ou toute la zone. Le nombre de charges est affiché avant confirmation." : "Les commandes rejoignent la réserve commune. Aucun soin n’est appliqué depuis cette liste."}</p>}
    {pending && !choice ? <p role="status">Soin en cours sur cette case. Le bilan indiquera si le problème a ralenti ou s’il est maîtrisé.</p> : <>
      {!choice && <div className={styles.incidentTreatmentChoices} data-bed-treatment={inputsOnly ? "inputs" : onOpenPbi ? exactSector ? "multi" : "simple" : undefined}>
        {onOpenPbi && !inputsOnly && <button type="button" data-bed-care-pbi className={styles.qualityLink}
          disabled={disabled || sending || !!order} onClick={onOpenPbi}>Placer des auxiliaires</button>}
        {categories.filter(c => !onOpenPbi || c.kind !== "pbi" || exactSector).map(({ kind: value, name, icon: Icon }) => <button key={value} data-incident-category={value} type="button" className={styles.qualityLink}
          aria-expanded={kind === value} aria-controls={kind === value ? id + "-products" : undefined} disabled={disabled || sending || !!order}
          onClick={() => { setKind(kind === value ? null : value); if (kind !== value && !reserve && !loading) onLoad(); }}>
          {!onOpenPbi && <Icon size={18} aria-hidden="true" />}<span>{categoryLabel(value, name)}{reserve ? <small>{countLabel(items.filter(p => p.kind === value).length, "produit")} en réserve</small> : null}</span>
        </button>)}
      </div>}
      {kind && !choice && <div id={id + "-products"}>
        {loading ? <KqGameLoading>Chargement de la réserve…</KqGameLoading> : reserveError ? <p role="status">{reserveError} <button type="button" className={styles.basicCare} onClick={onLoad}>Réessayer</button></p> : reserve ? <>
          <ul className={styles.incidentTreatmentList} aria-label={kind === "input" ? "Intrants du bac" : "Auxiliaires du bac"}>
          {categoryProducts.map(p => {
            const stock = stockOf(p.code);
            const delay = p.kind === "pbi" ? getKqLivingInterventionDelay(p.code) : undefined;
            const timing = delay && <small data-pbi-delay>Bilan {delay} jour{delay > 1 ? "s" : ""} de jeu après le lâcher</small>;
            const price = reserve.prices[p.code];
            const delivery = reserve.deliveries?.[p.code];
            const art = getKqCareProductArtwork(p.code);
            const pack = getKqWarehouseInputPack(p.code);
            const isSciarid = p.code === "CARE-STRATIOLAELAPS";
            const orderable = canOrder(p.code) && Number.isSafeInteger(price) && price > 0;
            const permission = stock > 0 && sector ? canApplyKqCareProduct(state, p.code, sector) : null;
            return <li key={p.code} data-incident-stock-row={p.code}>
              {stock > 0 && order?.code !== p.code ? <>
                {reserveOnly ? <div className={styles.incidentTreatmentUnavailable}>
                  {art && <Image src={art.src} alt="" width={42} height={42} />}
                  <div className={styles.incidentTreatmentIdentity}><strong>{p.name}</strong>
                    <small>{productUse(p.targets) || "Usage polyvalent"}</small>
                    <small className={styles.incidentTreatmentStock}>{stockLabel(stock, p.kind)} en réserve</small>{timing}
                    {onApplyReserve && p.kind === "input" && zoneId && <KqReserveInputAction state={state} zoneId={zoneId} code={p.code} reserve={reserve}
                      disabled={disabled || sending || !!order} onChoose={(cell, coverage) => { setError(""); setChoice({ code: p.code, key: createClientRequestKey(), sector: cell, coverage }); moveFocus("[data-incident-treatment-quote]"); }} />}
                  </div>
                </div> : <button type="button" data-incident-product={p.code} disabled={disabled || !!order || !permission?.allowed} onClick={() => {
                  setError(""); setChoice({ code: p.code, key: createClientRequestKey() }); moveFocus("[data-incident-treatment-quote]");
                }}>
                  {art && <Image src={art.src} alt="" width={42} height={42} />}
                  <span className={styles.incidentTreatmentIdentity}><strong>{p.name}</strong><small>{productUse(p.targets) || "Usage polyvalent"}</small>
                    {p.pbi && <small>{p.pbi.role}</small>}
                    <small className={styles.incidentTreatmentStock}>{stockLabel(stock, p.kind)} en réserve</small>{timing}
                    {permission && !permission.allowed && <small>{permission.reason}</small>}
                  </span>{permission?.allowed && <ChevronRight size={17} aria-hidden="true" />}
                </button>}
                {delivery && <small tabIndex={-1} data-incident-delivery={p.code}>Réapprovisionnement en cours · arrivée le {formatKqCareDelivery(delivery)} (heure locale)</small>}
              </> : <div className={order?.code === p.code ? styles.incidentTreatmentQuote : styles.incidentTreatmentUnavailable}>
                {art && order?.code !== p.code && <Image src={art.src} alt="" width={42} height={42} />}
                <div className={styles.incidentTreatmentIdentity}>
                  <strong>{p.name}</strong>
                  <small>{productUse(p.targets) || "Usage polyvalent"}</small>
                  {timing}
                  {delivery && <><p role="status" tabIndex={-1} data-incident-delivery={p.code}>En livraison · arrivée le {formatKqCareDelivery(delivery)} (heure locale)</p>
                    <button type="button" className={styles.basicCare} disabled={disabled || sending} onClick={onLoad}>Actualiser la réserve</button></>}
                  {!delivery && order?.code !== p.code && <small>{canOrder(p.code) && !orderable ? "Hors stock · tarif à vérifier" : "Hors stock"}</small>}
                  {!delivery && orderable && order?.code !== p.code && <button type="button" className={styles.qualityLink}
                    aria-label={`Commander ${p.name} · ${formatKqCash(price)} · ${KQ_CARE_DELIVERY_HOURS} h de jeu`}
                    data-sciarid-order={isSciarid || undefined} data-incident-order={p.code}
                    disabled={disabled || !!order || reserve.cashCents < price} onClick={() => {
                      setError(""); setOrder({code:p.code,key:createClientRequestKey(),price}); moveFocus("[data-incident-order-quote]");
                    }}>Commander · {formatKqCash(price)} · {KQ_CARE_DELIVERY_HOURS} h de jeu</button>}
                  {!delivery && orderable && reserve.cashCents < price && <small>Trésorerie insuffisante.</small>}
                  {order?.code === p.code && <>
                    <dl data-incident-order-quote data-sciarid-order-quote={isSciarid || undefined} tabIndex={-1}>
                      <div><dt>Commande</dt><dd>1 {isSciarid ? "lot" : "conditionnement"}{pack ? ` · ${stockLabel(pack.chargesPerPack, p.kind)} de jeu` : ""}</dd></div>
                      <div><dt>Coût</dt><dd>{formatKqCash(order.price)} virtuels</dd></div>
                      <div><dt>Livraison</dt><dd>{KQ_CARE_DELIVERY_HOURS} h de jeu · retour dans la réserve</dd></div>
                    </dl>
                    <p>{isSciarid && !reserveOnly ? "En attendant, le foyer peut s’étendre. Tu peux isoler le bac." : "Aucun soin lancé à l’achat."}</p>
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
                </div>
              </div>}
            </li>;
          })}
          </ul>
        </> : null}
      </div>}
      {quote && chosenSector && <div className={styles.incidentTreatmentQuote}>
        <div className={styles.incidentTreatmentProduct}>
          {chosenArtwork && <Image src={chosenArtwork.src} alt="" width={42} height={42} />}
          <div>
            <strong tabIndex={-1} data-incident-treatment-quote>{quote.title}</strong>
            {chosenUse && <small className={styles.incidentTreatmentUse} data-incident-expected-use>Usage dans le jeu : {chosenUse}</small>}
          </div>
        </div>
        <dl><div><dt>Cible</dt><dd>{quote.target}</dd></div><div><dt>Coût</dt><dd>{kind === "pbi" ? "1 lâcher" : stockLabel(coverage, "input")} · 0 € à payer</dd></div><div><dt>Suivi</dt><dd>{quote.timing}</dd></div></dl>
        {coverage > 1 && <p>Les {coverage} carrés seront traités ensemble. Si un carré ou le stock devient indisponible, aucune charge ne sera utilisée.</p>}
        <p>Effet non garanti. Les pertes déjà subies restent.</p>
        {error && <p role="alert" tabIndex={-1} data-incident-treatment-error>{error}{coverage > 1 && " Vérifie cette même demande avant de relancer un soin."}</p>}
        <div className={styles.incidentTreatmentChoices}>
          <button type="button" className={styles.basicCare} disabled={sending} onClick={() => {
            setChoice(null); setError(""); moveFocus(reserveOnly ? `[data-reserve-use="${choice?.code}"]` : `[data-incident-product="${choice?.code}"]`);
          }}>{error && coverage > 1 ? "Fermer le suivi" : "Annuler"}</button>
          <button type="button" data-incident-treatment-confirm className={styles.qualityLink}
            disabled={sending || disabled || !choice || (!error && (!allowedChoice || stockOf(choice.code) < coverage))} onClick={() => void apply()}>
            {sending ? "Enregistrement…" : error ? "Vérifier l’application" : coverage > 1 ? "Confirmer toute la zone" : "Confirmer le soin"}
          </button>
        </div>
      </div>}
    </>}
  </section>;
}
