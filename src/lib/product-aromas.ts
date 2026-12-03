import type { Product } from "@/data/products";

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

export function getProductAromas(product: Pick<Product, "id" | "description" | "category" | "isPack">, limit = 3) {
  if (product.category !== "fleurs" || product.isPack || !product.description) return [];
  const notes = PRODUCT_AROMAS[product.id];
  if (!notes) return [];
  const description = ` ${fold(product.description)}`;
  // If the listing is rewritten for a new lot, omit notes that are no longer supported.
  return notes.filter(({ evidence }) => description.includes(` ${evidence}`)).slice(0, limit);
}
