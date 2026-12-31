"use client";

import Image from "next/image";
import { ArrowRight, Check } from "lucide-react";
import { buyerArt, shopFrontSrc } from "./kq-shop-front";
import { useKqSceneMotion } from "./useKqSceneMotion";
import styles from "./KqPostHarvestActionScene.module.css";
import { KQ_CHANNELS, type KqSalesChannel } from "@/lib/kanab-quest-commerce";
import { KQ_HARVEST_LOT_ART, KQ_HARVEST_COMMERCE_ART } from "./KqPostHarvestArtwork";

const lotArt = KQ_HARVEST_LOT_ART;
const storageArt = "/placard/ui/navigation/warehouse-v2.webp";
const commerceArt = KQ_HARVEST_COMMERCE_ART;
const workshopArt = "/placard/ui/navigation/help-workshop-v2.webp";
const dryingArt = "/placard/warehouse-v3/flower-drying-room.webp";
export type PostHarvestAction = "transfer" | "placement" | "preparation" | "sale";
export type PostHarvestActionPhase = "preview" | "confirmed" | "recovered";

export function postHarvestActionArt(action: PostHarvestAction, transformed = false, containerArt?: string, channel?: KqSalesChannel) {
  switch (action) {
    case "transfer": return { from: dryingArt, to: storageArt, fromLabel: "Séchoir", toLabel: "Stockage" };
    case "placement": return { from: lotArt, to: containerArt ?? storageArt, fromLabel: "Ton lot", toLabel: "Contenant" };
    case "preparation": return { from: lotArt, to: transformed ? workshopArt : commerceArt, fromLabel: "Ton lot", toLabel: transformed ? "Atelier" : "Commerce" };
    case "sale": return { from: lotArt, to: channel ? KQ_CHANNELS[channel].image : commerceArt, fromLabel: "Ton lot", toLabel: channel === "cbd-shop" ? "Boutique" : channel === "online" ? "En ligne" : channel === "wholesale" ? "Grossiste" : "Vendu" };
  }
}

/** Visual representation of an existing decision or receipt; independent of all game mutations. */
export function KqPostHarvestActionScene({ action, phase, transformed = false, containerArt, channel, shopId, label, showCoins = false }: {
  action: PostHarvestAction; phase: PostHarvestActionPhase; transformed?: boolean; containerArt?: string; channel?: KqSalesChannel; shopId?: string | null; label?: string; showCoins?: boolean;
}) {
  const { ref, status } = useKqSceneMotion<HTMLDivElement>();
  const art = postHarvestActionArt(action, transformed, containerArt, channel);
  const front = action === "sale" && channel === "cbd-shop" ? shopFrontSrc(shopId) : undefined;
  const destination = front ?? (action === "sale" && channel === "wholesale" ? buyerArt.wholesale
    : action === "sale" && channel === "online" ? buyerArt.online : art.to);
  const completed = phase !== "preview";
  return <div ref={ref} className={styles.scene} data-postharvest-action={action} data-action-phase={phase} data-motion-state={status} data-postharvest-receipt-art={completed ? (action === "transfer" ? "storage" : action === "sale" ? "commerce" : undefined) : undefined}
    aria-label={label ?? (completed ? "Action confirmée" : "Aperçu avant confirmation")}>
    <div className={styles.stage} aria-hidden="true">
      <div className={styles.bench} />
      <div className={styles.origin}><Image src={art.from} alt="" width={76} height={76} unoptimized /></div>
      <span className={styles.track}><ArrowRight size={19} /></span>
      <div className={styles.destination} data-action-destination><Image src={destination} data-shop-front={front ? shopId : undefined} alt="" width={84} height={84} unoptimized /></div>
      {completed ? <>
        <div className={styles.parcel} data-action-parcel><Image src={lotArt} alt="" width={50} height={50} unoptimized /></div>
        <span className={styles.contact} data-action-contact><Check size={16} /></span>
        {action === "sale" && showCoins && <span className={styles.coins} data-action-coins><i/><i/><i/></span>}
      </> : <span className={styles.previewMark}>?</span>}
    </div>
    <div className={styles.labels}><span>{art.fromLabel}</span><b>{label ?? (completed ? "Confirmé" : "Aperçu")}</b><span>{art.toLabel}</span></div>
  </div>;
}
