"use client";

import { useEffect } from "react";
import Link from "next/link";
import type { KqCampaignParticipant } from "@/lib/kanab-quest-campaign";
import { getKqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import { getKqWarehousePreparationEffects } from "@/lib/kanab-quest-warehouse-preparations";
import { preparationDate, RegisterStatus } from "./KqWarehouseSupplies";
import { useWarehousePreparations } from "./useWarehousePreparations";
import styles from "./KqWarehouseSupplies.module.css";

export function KqWarehouseLaunchSupplies({ members, onReady }: {
  members: KqCampaignParticipant[];
  onReady: (key: string | null) => void;
}) {
  const register = useWarehousePreparations();
  const { state } = register;
  const cleaningActive = (step: "vacuum" | "mop") => Date.parse(state?.cleaning[step].expiresAt ?? "") > Date.parse(state?.serverNow ?? "");
  const quoteKey = !register.busy && !register.error ? state?.quoteKey ?? null : null;
  const items = state?.items.filter(item => item.kind === "consumable").filter(item => !item.code.startsWith("WAREHOUSE-NUTRITION-"));
  const stockKnown = !!items?.length && items.every(item => [item.availableQuantity, item.reservedQuantity]
    .every(quantity => Number.isSafeInteger(quantity) && quantity >= 0));
  const inStock = items?.filter(item => item.availableQuantity > 0 || item.reservedQuantity > 0 || (item.legacyPassQuantity ?? 0) > 0) ?? [];
  useEffect(() => { onReady(quoteKey); return () => onReady(null); }, [quoteKey, onReady]);
  return <section className={styles.panel} aria-label="Préparation des zones" data-launch-supplies>
    <h3>Préparation au semis</h3><RegisterStatus register={register} />
    {state && <>
      <p>Tu peux semer sans intrants. Pendant la culture, ouvre Irrigation &amp; nutrition pour arroser ou préparer un apport.</p>
      {stockKnown && !register.error ? <details className={styles.sheet} data-sylvain-supplies-ready={quoteKey && members.length > 0 || undefined}>
        <summary data-sylvain-target="supplies">Doses avant le semis{inStock.length === 0 ? " · aucune dose" : ""}</summary>
        {inStock.length > 0 && <p>Les soins ciblés et les fournitures de prévention utilisent le stock accessible au semis.</p>}
        {inStock.length ? <ul className={styles.launchStock}>{inStock.map(item => <li key={item.code}>
          <strong>{item.name}</strong> · {item.availableQuantity.toLocaleString("fr-FR")} libres · {item.reservedQuantity.toLocaleString("fr-FR")} réservées
          {item.legacyPassQuantity ? ` · ${item.legacyPassQuantity.toLocaleString("fr-FR")} traitement(s) de zone en réserve` : ""}
        </li>)}</ul> : <p>Aucune dose en stock. Tu peux semer dès que le reste est prêt.</p>}
      </details> : !register.busy && !register.error ? <p>Les quantités par produit sont indisponibles.</p> : null}
      {typeof state.entranceAirlock === "boolean" && <p>{state.entranceAirlock ? "Sas installé à la porte sud · toutes les zones sont protégées." : "Aucun sas installé à la porte sud."}</p>}
      <Link href="/arene/placard?view=workshop&section=irrigation">Ouvrir Irrigation &amp; nutrition</Link>
      {members.map(member => {
        const { zoneId } = member;
        const zone = state.coverage.find(z => z.zoneId === zoneId);
        const hygieneM2 = zone?.stations.filter(s => s.kind === "hygiene").reduce((sum, s) => sum + s.servedM2, 0) ?? 0;
        const effects = getKqWarehousePreparationEffects(member.warehouse.activeAreaM2, {
          used: {},
          vacuum: cleaningActive("vacuum"), mop: cleaningActive("mop"), entranceAirlock: state.entranceAirlock, hygieneM2, irrigatedM2: 0,
        });
        return <section className={styles.sheet} key={zoneId}><h4>{getKqZoneIdentity(member.warehouse.sourceState, zoneId)?.label ?? zoneId} · {member.warehouse.activeAreaM2} m²</h4>
          <p>Risques d’infection, de ravageurs et de virus au semis · réduction de {effects.preventionPercent.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %.</p>
          </section>;
      })}
      <div>{(["vacuum", "mop"] as const).map(step => {
        const record = state.cleaning[step];
        return <p key={step}>{step === "vacuum" ? "Aspiration" : "Lavage"} · {record.expiresAt && cleaningActive(step) ? `valide jusqu’au ${preparationDate(record.expiresAt, state)}` : "sans protection au départ"}</p>;
      })}</div>
    </>}
  </section>;
}
