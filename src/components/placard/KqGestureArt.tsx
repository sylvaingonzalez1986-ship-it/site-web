import Image from "next/image";
import { KQ_STORAGE_CONTAINER_ARTWORK } from "@/lib/kanab-quest-storage-artwork";
import { KQ_HARVEST_LOT_ART } from "./KqPostHarvestArtwork";
import { buyerArt } from "./kq-shop-front";

// Use the same hemp basket, jar and sales channels as in the actual workspaces.
const reused = {
  recolte: KQ_HARVEST_LOT_ART,
  affinage: KQ_STORAGE_CONTAINER_ARTWORK["GLASS-3L"].src,
  sechage: "/placard/equipment-sylvain-v1/drying-1.webp",
  partenaires: buyerArt.partners,
  "en-ligne": buyerArt.online,
} as const;

export type KqGesture = keyof typeof reused | "culture" | "qualite" | "taille" | "equipe"
  | "reseaux" | "cartes" | "jury" | "finances" | "prospection" | "des" | "enregistrer"
  | "ranger" | "trophee" | "vendre" | "studio" | "textile";

export function gestureSource(kind: KqGesture) {
  return Object.hasOwn(reused, kind) ? reused[kind as keyof typeof reused] : `/placard/gestes-v1/${kind}.webp`;
}

// Keep the label in HTML so illustrations never duplicate or replace instructions.
export function KqGestureArt({ kind, size = 48, className }: {
  kind: KqGesture; size?: number; className?: string;
}) {
  return <Image alt="" aria-hidden="true" data-kq-gesture={kind} className={className}
    src={gestureSource(kind)} width={size} height={size} unoptimized
    style={{ objectFit: "contain", flexShrink: 0 }} />;
}
