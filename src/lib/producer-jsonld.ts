import { BUSINESS_IDENTITY } from "@/lib/business-identity";
import { FRENCH_DEPARTMENTS, normalizeRegionKey } from "@/data/france-geo";
import type { Product } from "@/data/products";
import { OWN_PRODUCER_ID } from "@/lib/own-producer";
import type { Producer } from "@/types/store";

export type PublicProducer = Pick<Producer, "name"> &
  Partial<Pick<Producer, "id" | "department" | "region" | "location">>;

export type ProducerCard = { product: Product; producer?: PublicProducer };

// Only use the label actually printed by ProductCard or the detail page.
// A farm's location is not the origin of a lot or the shop's registered office.
function farmLocation(farm: PublicProducer, surface: "card" | "detail") {
  const { department, region, location } = farm;
  const label = (surface === "card"
    ? [department, region].filter(Boolean).join(", ") || location
    : location || department || region)?.trim();
  if (!label || !department?.trim() || !region?.trim()) return;
  const normalize = normalizeRegionKey;
  if (normalize(label) !== normalize(department + ", " + region)) return;
  const area = FRENCH_DEPARTMENTS.find(d => normalize(d.name) === normalize(department));
  if (!area || normalize(area.region) !== normalize(region)) return;
  const regionNode = {
    "@type": "AdministrativeArea",
    name: region.trim(),
    containedInPlace: { "@type": "Country", name: "France" },
  };
  // The Cévennes portrait and the directory disagree on Gard vs Lozère.
  // Both are in Occitanie. Keep only the shared information pending review.
  if (farm.id === "producer-1773873534114-8538" && normalize(region) === "occitanie") {
    return regionNode;
  }
  return {
    "@type": "AdministrativeArea",
    name: department.trim(),
    containedInPlace: regionNode,
  };
}

export function farmNode(baseUrl: string, { product, producer }: ProducerCard, surface: "card" | "detail") {
  if (product.category !== "fleurs" || product.isPack || product.packProductIds?.length ||
      product.source === "printful" || /^printful-[pv]-/.test(product.id)) return;
  const id = producer?.id;
  if (!producer?.name.trim() || !id || !/^[\w-]{1,160}$/.test(id)) return;
  // Legacy cards mention the house even if an explicit producer is missing.
  // A mention describes that card. It cannot certify who grew the product.
  if (surface === "detail" && !product.producerId) return;
  if (id !== (product.producerId ?? OWN_PRODUCER_ID)) return;
  if (id === OWN_PRODUCER_ID && producer.name.trim() !== BUSINESS_IDENTITY.brandName) return;
  const location = farmLocation(producer, surface);
  // A missing producerId together with the generic CMS fallback proves nothing.
  if (!product.producerId && !location) return;
  return {
    "@type": "Organization",
    "@id": baseUrl + "/#producer-" + encodeURIComponent(id),
    name: producer.name.trim(),
    ...(location && { location }),
  };
}

export function farmMentions(baseUrl: string, cards: ProducerCard[] = []) {
  const nodes = cards.map(card => farmNode(baseUrl, card, "card")).filter(node => node !== undefined);
  const farms = new Map<string, (typeof nodes)[number]>();
  const ambiguous = new Set<string>();
  for (const node of nodes) {
    const id = node["@id"];
    const previous = farms.get(id);
    if (previous && JSON.stringify(previous) !== JSON.stringify(node)) ambiguous.add(id);
    farms.set(id, node);
  }
  for (const id of ambiguous) farms.delete(id);
  return farms.size ? { mentions: Array.from(farms.values()) } : {};
}
