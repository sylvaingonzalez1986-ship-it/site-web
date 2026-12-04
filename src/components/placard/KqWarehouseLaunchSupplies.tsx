"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ChevronDown, FlaskConical, ShieldCheck } from "lucide-react";
import type { KqCampaignParticipant } from "@/lib/kanab-quest-campaign";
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
  const member = members[0];
  const zone = state?.coverage.find(item => item.zoneId === member?.zoneId);
  const hygieneM2 = zone?.stations.filter(s => s.kind === "hygiene").reduce((sum, s) => sum + s.servedM2, 0) ?? 0;
  const vacuumActive = cleaningActive("vacuum");
  const mopActive = cleaningActive("mop");
  const hygieneLabel = !quoteKey || !state || !member ? "À vérifier"
    : state.entranceAirlock ? "Sas installé"
      : vacuumActive && mopActive ? "Nettoyage à jour"
        : vacuumActive ? "Aspiration à jour"
          : mopActive ? "Lavage à jour"
            : hygieneM2 > 0 ? "Poste d’hygiène en place"
              : state.entranceAirlock === undefined ? "À vérifier" : "Rien d’actif";
  useEffect(() => { onReady(quoteKey); return () => onReady(null); }, [quoteKey, onReady]);
  return <section className={styles.launchChecklist} aria-label="Préparation de la zone" data-launch-supplies>
    <dl className={styles.launchTiles}>
      <div><ShieldCheck size={19} aria-hidden="true" /><dt>Hygiène</dt><dd>{hygieneLabel}</dd></div>
      <div><FlaskConical size={19} aria-hidden="true" /><dt>Intrants</dt><dd>Facultatifs</dd></div>
    </dl>
    {(register.busy || register.error) && <RegisterStatus register={register} />}
    {!register.busy && !register.error && !quoteKey && <p role="status">Préparation à vérifier. <button type="button" onClick={register.refresh}>Actualiser</button></p>}
    <details className={styles.launchDetails} data-sylvain-supplies-ready={quoteKey && !!member || undefined}>
      <summary data-sylvain-target="supplies">Détails de préparation <ChevronDown size={16} aria-hidden="true" /></summary>
      {state && <div>
        {stockKnown ? inStock.length ? <ul className={styles.launchStock}>{inStock.map(item => <li key={item.code}>
          <strong>{item.name}</strong> · {item.availableQuantity.toLocaleString("fr-FR")} libres · {item.reservedQuantity.toLocaleString("fr-FR")} réservées
          {item.legacyPassQuantity ? ` · ${item.legacyPassQuantity.toLocaleString("fr-FR")} traitement(s) de zone en réserve` : ""}
        </li>)}</ul> : <p>Aucune dose en stock. Tu peux semer sans intrants.</p> : <p>Les quantités par produit sont indisponibles.</p>}
        {typeof state.entranceAirlock === "boolean" && <p>Sas à la porte sud : {state.entranceAirlock ? "installé" : "non installé"}.</p>}
        {hygieneM2 > 0 && <p>Surface desservie par les postes d’hygiène : {hygieneM2.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} m².</p>}
        {(["vacuum", "mop"] as const).map(step => {
          const record = state.cleaning[step];
          return <p key={step}>{step === "vacuum" ? "Aspiration" : "Lavage"} · {record.expiresAt && cleaningActive(step) ? `valide jusqu’au ${preparationDate(record.expiresAt, state)}` : "aucun passage en cours de validité"}</p>;
        })}
        <Link href="/arene/placard?view=workshop&section=irrigation">Ouvrir Irrigation &amp; nutrition</Link>
      </div>}
    </details>
  </section>;
}
