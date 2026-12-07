"use client";

import { AppDialog } from "@/components/ui/AppDialog";
import { getKqCareProduct } from "@/lib/kanab-quest-care";
import { getKqLivingInterventionDelay } from "@/lib/kanab-quest-incident-delays";
import styles from "./KqCultureCare.module.css";

export type CareConfirmation = {
  title: string;
  target: string;
  cost: string;
  timing: string;
  limits?: string;
};

export function describeKqLivingCare(code: string, target: string, spatial: boolean): CareConfirmation {
  const product = getKqCareProduct(code);
  const days = getKqLivingInterventionDelay(code);
  return {
    title: product?.name ?? "Confirmer le soin",
    target: spatial ? `${target} · 1 m²` : target,
    cost: spatial ? "1 charge de ta réserve · aucun nouveau paiement" : "1 passage de ta réserve · aucun nouveau paiement",
    timing: `${product?.kind === "pbi" ? "Dépôt d’auxiliaires" : "Application sur place"} · ${typeof days === "number" && days > 0
      ? `effet à vérifier dans ${days} jour${days > 1 ? "s" : ""} de jeu` : "effet évalué au fil du temps de jeu"}`,
    limits: "Un bon lancer peut aider un soin adapté, pas corriger un mauvais choix. Si tu récoltes avant son effet, il ne comptera pas.",
  };
}

export function KqCareConfirmation({ choice, busy, onCancel, onConfirm }: {
  choice: CareConfirmation | null;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!choice) return null;
  return <AppDialog open onClose={onCancel} title={choice.title} closeLabel="Annuler l’intervention"
    closeOnBackdrop={false} className={styles.careConfirmDialog} dialogProps={{ "data-care-confirmation": true }}
    footer={<div className={styles.careConfirmActions}>
      <button type="button" disabled={busy} onClick={onCancel}>Annuler</button>
      <button type="button" data-care-confirm-apply disabled={busy} onClick={onConfirm}>{busy ? "Enregistrement…" : "Confirmer"}</button>
    </div>}>
    <dl className={styles.careConfirmSummary}>
      <div><dt>Cible</dt><dd>{choice.target}</dd></div>
      <div><dt>Coût</dt><dd data-care-confirm-cost>{choice.cost}</dd></div>
      <div><dt>Effet</dt><dd>{choice.timing}</dd></div>
    </dl>
    {choice.limits ? <p>{choice.limits}</p> : null}
  </AppDialog>;
}
