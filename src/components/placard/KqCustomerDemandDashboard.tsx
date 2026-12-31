"use client";

import Link from "next/link";
import { useId } from "react";
import { ArrowRight, Check, Clock3, Globe2, Leaf, PackageOpen, RefreshCw, Sprout, Star, Store, Truck } from "lucide-react";
import { KQ_FLAVORS } from "@/lib/kanab-quest-buddie-flavors";
import { getKqCommerceStockQuality, isKqCommerceStockMature, type KqCommerceSnapshot, type KqSalesChannel } from "@/lib/kanab-quest-commerce";
import { getKqCustomerDemandFlavorMatch, getKqOnlineFlowerReferenceCents, isKqCustomerDemandProduct, type KqCustomerDemandRequest } from "@/lib/kanab-quest-customer-demand";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { KqBuddieFlavors } from "./KqBuddieFlavors";
import { KqAllocationBar, KqBarChart, KqProgressMeter } from "./KqVisuals";
import { KqHelpGrid, KqHelpNote } from "./KqHelpDashboard";
import { getDemandTiming } from "./kq-commerce-demand-timing";
import styles from "./KqCustomerDemandDashboard.module.css";

const grams = (units: number) => `${(units / 10).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g`;
const profileName = (request: KqCustomerDemandRequest) => request.flavorCodes.map(code => KQ_FLAVORS[code].label).join(" · ");
const percent = (value: number) => value.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const circuits = [
  { code: "online", name: "En ligne", icon: Globe2, description: "Ton prix reste libre" },
  { code: "cbd-shop", name: "Shops", icon: Store, description: "Reprise professionnelle" },
  { code: "wholesale", name: "Grossistes", icon: Truck, description: "Du volume, à tarif réduit" },
] as const;

function DemandCard({ request, data, now, expired, busy, onChooseLot, onOpenCulture, onOpenListings }: {
  request: KqCustomerDemandRequest; data: KqCommerceSnapshot; now: number; expired: boolean; busy: boolean;
  onChooseLot: (id: string, channel: KqSalesChannel) => void; onOpenCulture?: () => void; onOpenListings: () => void;
}) {
  const circuit = circuits.find(item => item.code === request.channel)!;
  const Icon = circuit.icon;
  const online = request.channel === "online";
  const basePrice = online ? getKqOnlineFlowerReferenceCents(request.minimumQuality) : request.channel === "cbd-shop" ? 300 : 210;
  const bonusPrice = Math.round(basePrice * (1 + request.bonusPercent / 100));
  const fulfilled = request.remainingUnits <= 0;
  const active = !expired && !fulfilled;
  const match = (varietyCode?: string) => getKqCustomerDemandFlavorMatch(request, varietyCode);
  const matchingStocks = data.stocks.filter(stock => isKqCustomerDemandProduct(stock.route) && stock.remainingUnits > 0 && match(stock.varietyCode).matchedFlavorCount > 0)
    .sort((a, b) => match(b.varietyCode).matchedFlavorCount - match(a.varietyCode).matchedFlavorCount);
  const readyStocks = matchingStocks.filter(stock => getKqCommerceStockQuality(stock) >= request.minimumQuality
    && isKqCommerceStockMature(stock, now) && !(stock.storage?.capacity?.overflowUnits ?? 0)
    && (!online || stock.remainingUnits >= 50)
    && (stock.processingWork ? stock.processingWork.status === "completed" : !stock.processingReadyAt || Date.parse(stock.processingReadyAt) <= now));
  const readyUnits = readyStocks.reduce((sum, stock) => sum + stock.remainingUnits, 0);
  const rawLots = data.rawLots.filter(lot => lot.harvestGrams > 0 && match(lot.varietyCode).matchedFlavorCount > 0)
    .sort((a, b) => match(b.varietyCode).matchedFlavorCount - match(a.varietyCode).matchedFlavorCount);
  const rawUnits = rawLots.reduce((sum, lot) => sum + Math.round(lot.harvestGrams * 10), 0);
  const waitingUnits = matchingStocks.reduce((sum, stock) => sum + stock.remainingUnits, 0) - readyUnits;
  const choice = readyStocks[0] ?? matchingStocks[0];
  const rawChoice = rawLots[0];
  const packagedUnits = online ? (data.online?.listings ?? []).filter(listing => isKqCustomerDemandProduct(listing.route) && listing.remainingPackets > 0
    && listing.qualityScore >= request.minimumQuality && ["active", "paused", "closed"].includes(listing.status)
    && match(listing.varietyCode).matchedFlavorCount > 0).reduce((sum, listing) => sum + listing.remainingPackets * listing.formatGrams * 10, 0) : 0;
  return <article className={styles.card} data-channel={request.channel} data-active={active}>
    <header className={styles.circuit}><span className={styles.circuitIcon}><Icon size={23} aria-hidden="true" /></span><div><h3>{circuit.name}</h3><small>{circuit.description}</small></div><span className={styles.bonus}>{active ? `Jusqu’à +${request.bonusPercent} %` : expired ? "Terminée" : "Satisfaite"}</span></header>
    <div className={styles.variety}><span className={styles.eyebrow}>Arômes recherchés</span><h4>{profileName(request)}</h4><KqBuddieFlavors flavorCodes={request.flavorCodes} /></div>
    <div className={styles.price}><span>Fleurs indoor · {online ? "repère" : "tarif"} avec les deux arômes</span><strong>{formatKqCash(active ? bonusPrice : basePrice)}<small>/g</small></strong><small>Base fleurs : {formatKqCash(basePrice)}/g{active ? ` · jusqu’à +${request.bonusPercent} %` : " · tarif habituel"}</small></div>
    <dl className={styles.conditions}><div><dt><Star size={15} aria-hidden="true" />Qualité minimale</dt><dd>{request.minimumQuality.toLocaleString("fr-FR")}/10</dd></div></dl>
    <div className={styles.visual}><KqProgressMeter label={expired ? "Dernier volume communiqué" : online ? "Demande restante estimée" : "Volume encore bonifié"} value={request.remainingUnits} max={request.capacityUnits} valueLabel={`${grams(request.remainingUnits)} / ${grams(request.capacityUnits)}`} hint={expired ? "Période terminée · plus de prime sur cette période" : online ? "Volume indicatif · ventes non garanties" : undefined} tone="gold" /></div>
    <div className={styles.stock} data-ready={readyUnits > 0 || packagedUnits > 0}><span>{readyUnits > 0 || packagedUnits > 0 ? <Check size={17} aria-hidden="true" /> : <Leaf size={17} aria-hidden="true" />}<strong>{readyUnits > 0 ? `${grams(readyUnits)} en vrac compatibles` : packagedUnits > 0 ? "Des paquets correspondent à ce profil" : "Aucun lot en vrac prêt"}</strong></span>{readyStocks[0] ? <small>{readyStocks[0].name} · {match(readyStocks[0].varietyCode).matchedFlavorCount} arôme{match(readyStocks[0].varietyCode).matchedFlavorCount > 1 ? "s" : ""} commun{match(readyStocks[0].varietyCode).matchedFlavorCount > 1 ? "s" : ""}{active ? ` · +${percent(match(readyStocks[0].varietyCode).bonusPercent)} %` : ""}</small> : null}
      <details className={styles.stockDetails}><summary>Voir les stocks compatibles</summary><KqAllocationBar label="Au moins un arôme recherché" items={[
        { label: "Vrac prêt", value: readyUnits, displayValue: grams(readyUnits), tone: "teal" },
        { label: "À vérifier", value: waitingUnits, displayValue: grams(waitingUnits), tone: "red" },
        { label: "À préparer", value: rawUnits, displayValue: grams(rawUnits), tone: "gold" },
        ...(online && data.online ? [{ label: "Conditionné", value: packagedUnits, displayValue: grams(packagedUnits), tone: "ink" as const }] : []),
      ]} emptyLabel="Aucun stock correspondant" />{online && !data.online ? <p>Stock conditionné indisponible.</p> : null}{waitingUnits > 0 ? <p>À vérifier : maturité, qualité, quantité ou stockage.</p> : null}{packagedUnits > 0 ? <p>Vérifie le prix et l’état des annonces.</p> : null}<p>Tes autres lots restent vendables au tarif habituel.</p></details></div>
    <div className={styles.action}>{choice || rawChoice ? <button type="button" disabled={busy} onClick={() => onChooseLot(choice?.id ?? `raw:${rawChoice.flowerId}`, request.channel)}>{readyUnits > 0 ? online ? "Préparer une annonce" : "Voir l’offre pour mon lot" : rawChoice && !choice ? "Préparer cette récolte" : "Voir mon lot"}<ArrowRight size={17} aria-hidden="true" /></button> : packagedUnits > 0 ? <button type="button" disabled={busy} onClick={onOpenListings}>Voir mes annonces<ArrowRight size={17} aria-hidden="true" /></button> : <Link prefetch={false} href="/arene/placard?view=game" onClick={event => { if (onOpenCulture) { event.preventDefault(); onOpenCulture(); } }}><Sprout size={17} aria-hidden="true" />Voir mes cultures<ArrowRight size={17} aria-hidden="true" /></Link>}</div>
    <details className={styles.priceDetails}><summary>Comparer les prix selon les arômes</summary><div className={styles.visual}><KqBarChart title={online ? "Repère selon les arômes · prix libre" : "Prix selon les arômes"} items={[0, 1, 2].map(count => {
      const bonus = active ? request.bonusPercent * count / 2 : 0;
      const price = Math.round(basePrice * (1 + bonus / 100));
      return { label: `${count} arôme${count > 1 ? "s" : ""}${bonus ? ` · +${percent(bonus)} %` : ""}`, value: price, displayValue: `${formatKqCash(price)}/g`, tone: count === 2 ? "teal" : count === 1 ? "gold" : "ink" };
    })} /></div></details>
  </article>;
}

export function KqCustomerDemandDashboard({ data, now, busy = false, onChooseLot, onOpenCulture, onOpenListings, onBrowseLots, onRetry }: {
  data: KqCommerceSnapshot | null; now?: number; busy?: boolean;
  onChooseLot: (id: string, channel: KqSalesChannel) => void; onOpenCulture?: () => void; onOpenListings: () => void; onBrowseLots: () => void; onRetry: () => void;
}) {
  const id = useId();
  const demand = data?.customerDemand;
  const timing = demand ? getDemandTiming(demand, now) : null;
  if (!data || !demand || !timing || timing.state === "unknown") return <section className={styles.dashboard} aria-labelledby={`${id}-title`}>
    <header className={styles.heading}><div><h2 id={`${id}-title`}>Demandes du moment</h2><p>Retrouve ici les profils recherchés en ligne, par les shops et les grossistes.</p></div></header>
    <div className={styles.unavailable} role="status"><Clock3 size={28} aria-hidden="true" /><div><h3>Les demandes sont momentanément indisponibles</h3><p>Tu peux continuer à vendre ta production et consulter tes ventes. Réessaie pour retrouver les envies des clients et leurs bonus.</p><div className={styles.recoveryActions}><button type="button" disabled={busy} onClick={onRetry}><RefreshCw size={17} aria-hidden="true" />{busy ? "Actualisation…" : "Réessayer"}</button><button type="button" disabled={busy} onClick={onBrowseLots}>Vendre ma production<ArrowRight size={17} aria-hidden="true" /></button></div></div></div>
  </section>;
  const current = timing.current;
  const expired = timing.state === "expired";
  return <section className={styles.dashboard} aria-labelledby={`${id}-title`}>
    <header className={styles.heading}><div><h2 id={`${id}-title`}>Demandes du moment</h2><button type="button" className={styles.browse} disabled={busy} onClick={onBrowseLots}><PackageOpen size={16} aria-hidden="true" />Voir mes lots<ArrowRight size={15} aria-hidden="true" /></button></div><span className={styles.timer}><Clock3 size={18} aria-hidden="true" /><strong>{timing.label}</strong><small>Fin : <time dateTime={demand.endsAt}>{timing.deadline}</time> (Paris, heure réelle)</small></span></header>
    {demand.upcoming.length > 0 && !expired ? <details className={styles.upcoming}><summary><strong>Prochaine sélection disponible</strong> · après le {timing.deadline}</summary><header><Clock3 size={18} aria-hidden="true" /><h3 id={`${id}-next`}>Prépare la prochaine période</h3><span>Après le {timing.deadline}</span></header><div className={styles.nextCards}>{demand.upcoming.map(request => <div key={request.id}><span>{circuits.find(circuit => circuit.code === request.channel)?.name} · jusqu’à +{request.bonusPercent} %</span><strong>{profileName(request)}</strong><KqBuddieFlavors flavorCodes={request.flavorCodes} compact /><small>Qualité minimale {request.minimumQuality.toLocaleString("fr-FR")}/10</small></div>)}</div></details> : <p className={styles.nextNotice}><Clock3 size={15} aria-hidden="true" />{expired ? <button className={styles.retry} type="button" disabled={busy} onClick={onRetry}>{busy ? "Actualisation…" : "Actualiser les demandes"}</button> : "La prochaine sélection n’est pas encore communiquée."}</p>}
    <div className={styles.cards}>{circuits.map(circuit => {
      const request = demand.requests.find(item => item.channel === circuit.code);
      return request ? <DemandCard key={request.id} request={request} data={data} now={current} expired={expired} busy={busy} onChooseLot={onChooseLot} onOpenCulture={onOpenCulture} onOpenListings={onOpenListings} /> : null;
    })}</div>
    <details className={styles.rules} data-tutorial-observation="customer-demand"><summary>Conditions du bonus et prix de référence</summary><KqHelpGrid items={[
      { art: "help-quality" as const, label: "Produit admissible", value: "Mûr ou transformé", detail: "Transformation terminée, qualité minimale atteinte et volume disponible." },
      { art: "harvest" as const, label: "Goûts communs", value: "1 = demi-prime · 2 = prime complète", detail: "Résines, hash et rosins gardent les goûts d’origine et leur propre tarif." },
      { art: "warehouse" as const, label: "Volume bonifié", value: "Grammes vendus", detail: "Partagé entre fleurs et produits transformés." },
      { art: "commerce" as const, label: "Prix en ligne", value: "Libre", detail: "Repère habituel après épuisement du volume." },
    ]} /><KqHelpNote>Biomasse ou aucun goût commun : tarif habituel. Prix TTC avant frais du jeu.</KqHelpNote><KqBarChart title="Repères en ligne · fleurs indoor" items={[
      { label: "Bonne qualité", value: getKqOnlineFlowerReferenceCents(6), displayValue: `${formatKqCash(getKqOnlineFlowerReferenceCents(6))}/g`, tone: "ink" },
      { label: "Premium · 8,5/10", value: getKqOnlineFlowerReferenceCents(8.5), displayValue: `${formatKqCash(getKqOnlineFlowerReferenceCents(8.5))}/g`, tone: "gold" },
      { label: "Exceptionnel · 9,5/10", value: getKqOnlineFlowerReferenceCents(9.5), displayValue: `${formatKqCash(getKqOnlineFlowerReferenceCents(9.5))}/g`, tone: "teal" },
    ]} /></details>

  </section>;
}
