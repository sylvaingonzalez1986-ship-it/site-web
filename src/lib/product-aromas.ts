import type { Product } from "@/data/products";

export const MAX_PRODUCT_AROMAS = 3;

export const AROMA_GROUPS: readonly [name: string, choices: readonly [id: string, label: string][]][] = [
  ["Agrumes", [
    ["agrumes", "Agrumes"], ["citron", "Citron"], ["citron-vert", "Citron vert"],
    ["citron-confit", "Citron confit"], ["mandarine", "Mandarine"], ["orange", "Orange"],
    ["orange-sanguine", "Orange sanguine"], ["pamplemousse", "Pamplemousse"],
  ]],
  ["Fruits", [
    ["fruite", "Fruité"], ["fruits", "Fruits"], ["baies", "Baies"], ["cerise", "Cerise"],
    ["fraise", "Fraise"], ["fruits-des-bois", "Fruits des bois"], ["myrtille", "Myrtille"],
    ["pomme", "Pomme"], ["pomme-verte", "Pomme verte"], ["raisin", "Raisin"],
    ["fruits-tropicaux", "Fruits tropicaux"], ["ananas", "Ananas"], ["banane", "Banane"],
    ["kiwi", "Kiwi"], ["mangue", "Mangue"],
  ]],
  ["Notes gourmandes", [
    ["sucre", "Sucré"], ["acidule", "Acidulé"], ["miel", "Miel"], ["creme", "Crème"],
    ["caramel", "Caramel"], ["chocolat", "Chocolat"], ["cafe", "Café"], ["cookie", "Cookie"],
    ["bonbon-cannelle", "Bonbon à la cannelle"], ["pomme-confite", "Pomme confite"],
  ]],
  ["Fleurs et plantes", [
    ["floral", "Floral"], ["lavande", "Lavande"], ["mimosa", "Mimosa"],
    ["vegetal", "Végétal"], ["menthe", "Menthe"], ["pin", "Pin"],
  ]],
  ["Bois et épices", [
    ["bois", "Boisé"], ["sous-bois", "Sous-bois"], ["terre", "Terreux"], ["epices", "Épices"],
    ["poivre", "Poivre"], ["anis", "Anis"], ["cannelle", "Cannelle"], ["gingembre", "Gingembre"],
  ]],
  ["Autres notes", [
    ["diesel", "Diesel"], ["encens", "Encens"], ["musque", "Musqué"], ["truffe", "Truffe"],
    ["fromage", "Fromage"], ["ail", "Ail"], ["oignon", "Oignon"],
  ]],
];

const aromaLabels = new Map<string, string>(AROMA_GROUPS.flatMap(([, choices]) => choices));

export function normalizeAromaIds(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const ids = new Set<string>();
  for (const id of value) {
    if (typeof id === "string" && aromaLabels.has(id)) ids.add(id);
    if (ids.size === MAX_PRODUCT_AROMAS) break;
  }
  return [...ids];
}

export type AromaProduct = Pick<Product, "id" | "description" | "category" | "isPack" | "aromaIds" | "source">;

export function canPickProductAromas(product: AromaProduct) {
  return !product.isPack && product.category !== "accessoires" && product.source !== "printful";
}

type AromaNote = Readonly<{ icon: string; label: string; evidence: string }>;

// Notes relevées le 3 décembre 2026 dans les fiches du Marché.
// Les sources du jeu et des sélectionneurs ne sont pas des preuves du profil d’un lot vendu.
const PRODUCT_AROMAS: Readonly<Record<string, readonly AromaNote[]>> = {
  // White CBG
  "product-1788597425269": [
    { icon: "lavande", label: "Lavande", evidence: "lavande" },
    { icon: "pamplemousse", label: "Pamplemousse", evidence: "pamplemousse" },
  ],
  // Pink Indica
  "product-1778010711652": [
    { icon: "fruite", label: "Fruité", evidence: "fruit" },
    { icon: "acidule", label: "Acidulé", evidence: "acidul" },
  ],
  // Cake Brulée
  "product-1784378769542": [
    { icon: "baies", label: "Baies", evidence: "baie" },
    { icon: "creme", label: "Crème", evidence: "creme" },
  ],
  // Black Berserker
  "product-1791486846758": [
    { icon: "terre", label: "Terreux", evidence: "terre" },
    { icon: "diesel", label: "Diesel", evidence: "gaz" },
    { icon: "epices", label: "Épices", evidence: "epic" },
  ],
  // Legendary Platinium
  "product-1785789994800": [
    { icon: "terre", label: "Terreux", evidence: "terre" },
    { icon: "bois", label: "Boisé", evidence: "bois" },
    { icon: "epices", label: "Épices", evidence: "epic" },
  ],
  // Suver Haze
  "product-1773870609046": [
    { icon: "agrumes", label: "Agrumes", evidence: "agrum" },
    { icon: "pin", label: "Pin", evidence: "pin" },
    { icon: "bois", label: "Boisé", evidence: "bois" },
    { icon: "poivre", label: "Poivre", evidence: "poivr" },
  ],
  // Skunk
  "product-1788596868038": [
    { icon: "pomme", label: "Pomme", evidence: "pomme" },
    { icon: "baies", label: "Fruits rouges", evidence: "fruits rouges" },
    { icon: "pin", label: "Pin", evidence: "pins" },
  ],
  // Shiva’s Nectar
  "product-1773871822760": [
    { icon: "ail", label: "Ail", evidence: "ail" },
    { icon: "diesel", label: "Diesel", evidence: "diesel" },
    { icon: "cannelle", label: "Cannelle", evidence: "cannelle" },
    { icon: "bonbon-cannelle", label: "Bonbon à la cannelle", evidence: "bonbon" },
  ],
  // Sour RNA
  "product-1773870065552": [
    { icon: "agrumes", label: "Agrumes", evidence: "agrum" },
    { icon: "acidule", label: "Acidulé", evidence: "acidul" },
    { icon: "fruite", label: "Fruité", evidence: "fruit" },
    { icon: "diesel", label: "Diesel", evidence: "gazeu" },
  ],
  // Strawnana OG
  "product-1784378979737": [
    { icon: "fraise", label: "Fraise", evidence: "fraise" },
    { icon: "banane", label: "Banane", evidence: "banane" },
    { icon: "creme", label: "Crème", evidence: "creme" },
    { icon: "agrumes", label: "Agrumes", evidence: "agrum" },
    { icon: "vegetal", label: "Végétal", evidence: "vegetal" },
  ],
  // Caramelo
  "product-1787247334187": [
    { icon: "caramel", label: "Caramel", evidence: "caramel" },
    { icon: "cookie", label: "Biscuit doré", evidence: "biscuit" },
  ],
  // Pineapple Mimosa
  "product-1795269223044": [
    { icon: "ananas", label: "Ananas", evidence: "ananas" },
    { icon: "citron-confit", label: "Citron confit", evidence: "citron confit" },
    { icon: "mimosa", label: "Fleur de mimosa", evidence: "mimosa" },
    { icon: "cookie", label: "Biscuit", evidence: "biscuit" },
    { icon: "creme", label: "Crème", evidence: "creme" },
  ],
  // Shaolin
  "product-1790013054742": [
    { icon: "diesel", label: "Diesel", evidence: "gazy" },
    { icon: "floral", label: "Floral", evidence: "floral" },
  ],
  // Sour Space Candy
  "product-1773870383362": [
    { icon: "citron-vert", label: "Citron vert", evidence: "citron vert" },
    { icon: "agrumes", label: "Agrumes", evidence: "agrum" },
  ],
  // Blood Lime
  "product-1775333135261": [
    { icon: "citron", label: "Citron", evidence: "citron" },
    { icon: "orange-sanguine", label: "Orange sanguine", evidence: "orange sanguine" },
    { icon: "creme", label: "Crème", evidence: "creme" },
    { icon: "diesel", label: "Diesel", evidence: "gazz" },
  ],
  // Lemon Flambé
  "product-1793171523177": [
    { icon: "citron", label: "Citron", evidence: "citron" },
    { icon: "cookie", label: "Cookie", evidence: "cookie" },
    { icon: "fruite", label: "Fruité", evidence: "fruit" },
  ],
  // Heaven
  "product-1782391212934": [
    { icon: "floral", label: "Floral", evidence: "floral" },
    { icon: "fruite", label: "Fruité", evidence: "fruit" },
    { icon: "sucre", label: "Légèrement sucré", evidence: "sucre" },
  ],
  // Pink Pineapple
  "product-1785787553459": [
    { icon: "ananas", label: "Ananas", evidence: "ananas" },
    { icon: "fruits-tropicaux", label: "Fruits tropicaux", evidence: "fruits tropicaux" },
  ],
};

function fold(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();
}

function originalAromas(product: AromaProduct) {
  if (product.category !== "fleurs" || !product.description || !Object.hasOwn(PRODUCT_AROMAS, product.id)) return [];
  const description = ` ${fold(product.description)}`;
  return PRODUCT_AROMAS[product.id].filter(({ evidence }) => description.includes(` ${evidence}`));
}

export function getProductAromas(product: AromaProduct, limit = MAX_PRODUCT_AROMAS): { icon: string; label: string }[] {
  if (!canPickProductAromas(product)) return [];
  const original = originalAromas(product);
  const selected = normalizeAromaIds(product.aromaIds);
  if (!selected) return original.slice(0, limit);

  // Some lots use a more precise label for a shared icon (e.g. "Biscuit doré").
  return selected.slice(0, limit).map((icon) => ({
    icon,
    label: original.find((note) => note.icon === icon)?.label ?? aromaLabels.get(icon)!,
  }));
}
