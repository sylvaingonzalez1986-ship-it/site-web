"use client";

import { KqLanguageSwitch } from "@/components/placard/KqLanguage";
import { useCallback, useId, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Gift } from "lucide-react";
import { AppDialog } from "@/components/ui/AppDialog";
import { dismissBetaNotice, hasDismissedBetaNotice } from "@/lib/arena-beta-notice";
import { KQ_LIVING_BED_BETA_GENERATION } from "@/lib/kq-beta-generation";
import { KqChapterHeading } from "./KqChapterHeading";
import styles from "./KqBetaWelcome.module.css";

const changed = "kq:beta-notice-dismissed";
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback); window.addEventListener(changed, callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener(changed, callback); };
}
const serverSnapshot = () => true;
const unavailableStorage = { getItem: () => null, setItem: () => {} };
function storage() { try { return window.localStorage; } catch { return unavailableStorage; } }

export function KqBetaWelcome({ ownerId, connectionKey, enabled = true, notice = "welcome", children }: { ownerId: string; connectionKey?: string | null; enabled?: boolean; notice?: "welcome" | "reset"; children?: ReactNode }) {
  const titleId = useId();
  const snapshot = useCallback(() => !connectionKey || hasDismissedBetaNotice(ownerId, connectionKey, storage(), notice), [ownerId, connectionKey, notice]);
  const dismissed = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const close = () => {
    if (connectionKey) dismissBetaNotice(ownerId, connectionKey, storage(), notice);
    window.dispatchEvent(new Event(changed));
  };
  if (!enabled || dismissed) return children ?? null;
  if (notice === "reset") return createPortal(<AppDialog open onClose={close} labelledBy={titleId} closeLabel="Fermer l’avis de remise à zéro" closeOnBackdrop={false} className={styles.dialog} bodyClassName={styles.body} dialogProps={{ "data-beta-reset-notice": true }}
    footer={<button type="button" className={styles.play} onClick={close}>Reprendre ma partie</button>}>
    <KqLanguageSwitch />
    <KqChapterHeading title="Ta partie repart de zéro" titleId={titleId} compact />
    {connectionKey === KQ_LIVING_BED_BETA_GENERATION ? <>
      <p>Le bac vivant et la croissance des plantes fonctionnent désormais ensemble.</p>
      <p>Pour cette mise à jour, toutes les parties repartent à zéro avec <strong>10 000 € de jeu</strong>. Ton carnet de dégustation est conservé.</p>
    </> : connectionKey === "beta-reset-20261218" ? <>
      <p><strong>Le 18 décembre 2026, ta ferme a redémarré avec 10 000 € de jeu.</strong></p>
      <p>Tu gardes ton Carnet de dégustation, ton personnage et tes cartes. Tes cultures, ton matériel de ferme et ton épargne ont été remis à zéro.</p>
      <details className={styles.resetDetails}>
        <summary>Le détail de ma reprise</summary>
        <p>Les 10 000 € correspondent au capital de départ. Le solde du Quartier tient compte des opérations effectuées depuis.</p>
        <p>Le bac vivant tient désormais compte des habitants du sol, de la décomposition et de la nutrition.</p>
      </details>
    </> : <p>Ta partie a été réinitialisée pendant la bêta. Retrouve ton solde et l’état de ta ferme dans le Quartier.</p>}
    <p>Ton compte reste le même. D’autres remises à zéro sont possibles en bêta.</p>
  </AppDialog>, document.body);
  return createPortal(<AppDialog open onClose={close} labelledBy={titleId} closeLabel="Fermer l’accueil bêta" className={styles.dialog} bodyClassName={styles.body} dialogProps={{ "data-beta-welcome": true }}
    footer={<button type="button" className={styles.play} onClick={close}>C’est compris, je joue !</button>}>
    <KqLanguageSwitch />
    <KqChapterHeading title="Le jeu est en bêta" titleId={titleId} compact />
    <p>Le quartier se construit avec toi. Un bug, une difficulté ou une idée ? <strong>Tes retours sont importants pour améliorer le jeu.</strong></p>
    <p>Sur la carte du quartier, ouvre la <strong>boîte aux lettres</strong> pour écrire à l’équipe.</p>
    <p className={styles.reward}><Gift size={24} aria-hidden="true" /><span>Les contributions utiles peuvent être récompensées par des <strong>packs Botte du Chanvrier</strong>, après validation de l’équipe.</span></p>
  </AppDialog>, document.body);
}
