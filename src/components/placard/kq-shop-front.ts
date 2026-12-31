import { KQ_SHOP_CATALOG } from "@/lib/kanab-quest-shop-catalog";

// The city and permanent shop number, never its position in the current offers.
const fronts = new Map<string, string>(KQ_SHOP_CATALOG.flatMap(({ id, names }) =>
  names.map((_, index) => [`${id}:${index + 1}`, `/placard/enseignes-v1/${id}-${index + 1}.webp`] as const),
));

export function shopFrontSrc(id?: string | null) {
  return id ? fronts.get(id) : undefined;
}

export const buyerArt = {
  network: "/placard/enseignes-v1/reseau.webp",
  wholesale: "/placard/enseignes-v1/grossiste.webp",
  online: "/placard/enseignes-v1/en-ligne.webp",
  partners: "/placard/enseignes-v1/partenaires.webp",
} as const;
