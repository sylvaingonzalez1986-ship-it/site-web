import type { KqCommerceStock } from "@/lib/kanab-quest-commerce";
import type { KqOnlineBusinessTab } from "./KqOnlineBusiness";

/** Existing bookmarks keep their meaning; new social destinations live in Commerce. */
export const KQ_MARKET_SECTIONS = ["overview", "demands", "sales", "dashboard", "showcase", "management", "prospecting", "networks", "partnerships"] as const;
export type KqMarketSection = typeof KQ_MARKET_SECTIONS[number];
export type KqCommerceSpace = "home" | "prospecting" | "boutique" | "studio" | "collections" | "communication";

export function isKqMarketSection(value: string | null): value is KqMarketSection {
  return value !== null && (KQ_MARKET_SECTIONS as readonly string[]).includes(value);
}

export function getKqCommerceSpace(section: KqMarketSection, business: KqOnlineBusinessTab): KqCommerceSpace {
  if (section === "overview") return "home";
  if (section === "prospecting") return "prospecting";
  if (section === "networks" || section === "partnerships") return "communication";
  if (section !== "management" || business === "site") return "boutique";
  if (business === "brand") return "studio";
  if (business === "merch") return "collections";
  return "communication";
}

export function getKqCommerceDestination(space: KqCommerceSpace): { section: KqMarketSection; business?: KqOnlineBusinessTab } {
  switch (space) {
    case "home": return { section: "overview" };
    case "prospecting": return { section: "prospecting" };
    case "boutique": return { section: "showcase" };
    case "studio": return { section: "management", business: "brand" };
    case "collections": return { section: "management", business: "merch" };
    case "communication": return { section: "networks" };
  }
}

export function resolveKqMarketSection({ section, hasListing, hasLot, legacyManagement }: { section: string | null; hasListing: boolean; hasLot: boolean; legacyManagement: boolean }): KqMarketSection {
  if (legacyManagement) return "management";
  if (isKqMarketSection(section)) return section;
  if (!section && hasListing) return "dashboard";
  return hasLot ? "sales" : "overview";
}

/** The tutorial retains the historic destinations used in its guided steps. */
export function tutorialKqMarketSection(section: KqMarketSection, tutorial: boolean): KqMarketSection {
  return tutorial && (section === "prospecting" || section === "networks" || section === "partnerships") ? "overview" : section;
}

export function hasWorkPending(stock: Pick<KqCommerceStock, "processingWork" | "processingReadyAt">, now?: number) {
  return stock.processingWork ? stock.processingWork.status !== "completed"
    : !!stock.processingReadyAt && (now === undefined || Date.parse(stock.processingReadyAt) > now);
}
