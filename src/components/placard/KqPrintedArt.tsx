"use client";

import { createContext, useContext, type ComponentProps, type ReactNode } from "react";
import { KqEmblem } from "./KqEmblem";
import { KqHempPrint } from "./KqHempPrint";
import Image from "next/image";
import styles from "./KqPrintedArt.module.css";
import { KQ_HARVEST_LOT_ART, KQ_HARVEST_COMMERCE_ART } from "./KqPostHarvestArtwork";

export type KqPrintedArtKind = "school" | "quarter" | "culture" | "harvest" | "warehouse" | "commerce" | "social" | "accounts" | "staff" | "collection" | "missions" | "card-shop" | "buddies-pack" | "buddies-cards" | "album-rewards" | "achievements" | "mailbox"
  | "help-team" | "help-plan" | "help-time" | "help-culture" | "help-workshop" | "help-travel" | "help-social" | "help-accounts" | "help-training" | "help-rest" | "help-care" | "help-quality" | "producer-support" | "culture-desk" | "mission-levels" | "mission-rewards" | "staff-production" | "school-library"
  | "culture-tab-play" | "culture-tab-care" | "culture-tab-cards" | "culture-tab-harvest" | "culture-tab-journal" | "culture-tab-rules"
  | "arena" | "menu" | "game-summary" | "field-guide" | "newspaper" | "village-farm" | "harbour-sign";

// Only enabled by the game. The shop and the account album keep their own art.
// React context also follows help/dialog portals outside the world element.
const EstranArt = createContext(false);
export function KqEstranArt({ children }: { children: ReactNode }) {
  return <EstranArt.Provider value={true}>{children}</EstranArt.Provider>;
}

const marks: Partial<Record<KqPrintedArtKind, ComponentProps<typeof KqEmblem>["kind"]>> = {
  quarter: "hub", school: "school", culture: "livingBed", harvest: "harvests", warehouse: "workshop",
  commerce: "market", social: "social", accounts: "treasury", staff: "staff", collection: "shop",
  missions: "missions", "card-shop": "shop", achievements: "award", mailbox: "mailbox",
  "help-team": "staff", "help-plan": "plan", "help-time": "watch", "help-culture": "livingBed",
  "help-workshop": "atelier", "help-travel": "plan", "help-social": "social", "help-accounts": "treasury",
  "help-training": "school", "help-rest": "rest", "help-care": "rootCare", "help-quality": "award",
  "producer-support": "staff", "mission-rewards": "award", "culture-tab-play": "dice",
  "culture-tab-care": "rootCare", "culture-tab-cards": "shop", "culture-tab-harvest": "harvests",
  "culture-tab-journal": "school", "culture-tab-rules": "plan", arena: "arena", menu: "menu", "game-summary": "missions",
};

const menuDestinations = new Set<KqPrintedArtKind>([
  "quarter", "culture", "harvest", "commerce", "warehouse", "accounts",
  "staff", "social", "school", "missions", "card-shop", "help-workshop",
]);

// Versioned ImageGen originals, cropped and encoded without redrawing.
const destinationIllustrations = new Set<KqPrintedArtKind>([
  "quarter", "harvest", "warehouse", "commerce", "help-workshop", "accounts",
  "staff", "social", "missions", "school", "card-shop", "field-guide", "arena", "harbour-sign",
]);

/** Decorative printed vignettes. Labels, amounts and actions stay in accessible HTML. */
export function KqPrintedArt({ kind, className = "", sizes = "(max-width: 600px) 96px, 160px", variant }: {
  kind: KqPrintedArtKind;
  className?: string;
  sizes?: string;
  variant?: "menu" | "destination";
}) {
  const estran = useContext(EstranArt);
  // The validated harbour uses the existing potted hemp artwork, not the
  // dice icon of the culture game's play tab.
  if (kind === "village-farm") return <span className={`${styles.art} ${styles.menuArt} ${className}`} aria-hidden="true">
    <Image src="/placard/ui/navigation/culture-v1.webp" alt="" width={112} height={112} unoptimized />
  </span>;
  const harvestArt = kind === "harvest" ? KQ_HARVEST_LOT_ART : kind === "commerce" ? KQ_HARVEST_COMMERCE_ART : undefined;
  if (kind === "field-guide" || kind === "newspaper" || (variant === "destination" && destinationIllustrations.has(kind))) {
    return <span className={`${styles.art} ${styles.menuArt} ${className}`} aria-hidden="true">
      <Image src={harvestArt ?? `/placard/ui/navigation/${kind}-v2.webp`} alt="" width={112} height={112} unoptimized />
    </span>;
  }
  if (estran && (kind === "culture-desk" || kind === "school-library" || kind === "staff-production")) {
    return <span className={`${styles.art} ${styles.hempPrint} ${className}`} aria-hidden="true"><KqHempPrint kind={kind} /></span>;
  }
  const mark = estran && marks[kind];
  if (mark) {
    return <span className={`${styles.art} ${styles.engraving} ${variant === "menu" ? styles.menuArt : ""} ${className}`} aria-hidden="true">
      <KqEmblem kind={mark} />
    </span>;
  }
  if (kind === "arena" || kind === "menu" || kind === "game-summary" || (variant === "menu" && menuDestinations.has(kind))) {
    return <span className={`${styles.art} ${styles.menuArt} ${className}`} aria-hidden="true">
      <Image src={harvestArt ?? (kind === "help-workshop" ? "/placard/ui/help-workshop-v1.webp" : `/placard/ui/navigation/${kind}-v1.webp`)} alt="" width={112} height={112} unoptimized />
    </span>;
  }
  if (kind === "school-library") return <span className={`${styles.art} ${className}`} aria-hidden="true">
    <Image src="/placard/school/isometric/library.webp" alt="" width={980} height={690} sizes={sizes} />
  </span>;
  if (kind === "buddies-pack") return <span className={`${styles.art} ${styles.squareArt} ${className}`} aria-hidden="true">
    <Image src="/app/lottery/sealed-booster-pack-sylvain-v3.webp" alt="" fill sizes={sizes} />
  </span>;
  if (kind === "buddies-cards") return <span className={`${styles.art} ${styles.squareArt} ${styles.cardFan} ${className}`} aria-hidden="true">
    {[0, 1, 2].map(index => <Image key={index} src="/app/lottery/tcg-card-back-sylvain-v2.webp" alt="" width={1024} height={1536} sizes={sizes} />)}
  </span>;
  if (kind === "album-rewards") return <span className={`${styles.art} ${className}`} aria-hidden="true">
    <Image src="/placard/shop-item-gift-v2.webp" alt="" width={1254} height={1254} sizes={sizes} />
  </span>;
  const height = kind.startsWith("culture-tab-") ? 256 : 512;
  const width = kind === "culture-desk" || kind === "staff-production" ? 1536 : kind === "mission-levels" ? 768 : height;
  return <span className={`${styles.art} ${className}`} aria-hidden="true">
    <Image src={harvestArt ?? `/placard/ui/${kind}-${kind === "school" ? "v4" : kind === "culture" || kind === "culture-desk" || kind === "mission-rewards" ? "v2" : "v1"}.webp`} alt="" width={width} height={height} sizes={sizes} />
  </span>;
}
