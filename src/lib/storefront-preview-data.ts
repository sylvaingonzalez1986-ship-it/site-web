import "server-only";

import type { CmsPage } from "@/types/cms-pages";
import type { PublicStoreResponse } from "@/types/store";

import { CANONICAL_SITE_URL } from "@/lib/site-url";

async function readPublishedData(path: "/api/public/store" | "/api/public/pages"): Promise<unknown> {
  const response = await fetch(CANONICAL_SITE_URL + path, {
    headers: { Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(6000),
    next: { revalidate: 60 },
  });
  if (!response.ok) throw new Error(`Catalogue d’aperçu indisponible (${response.status}).`);
  return response.json();
}

export async function readPreviewStore(): Promise<PublicStoreResponse> {
  const store = await readPublishedData("/api/public/store") as PublicStoreResponse | null;
  if (!store?.content?.home || !store.content.boutique || !Array.isArray(store.sections?.home) ||
      !Array.isArray(store.products) || !Array.isArray(store.producers) || !Array.isArray(store.blog)) {
    throw new Error("Réponse du catalogue d’aperçu invalide.");
  }
  return store;
}

export async function readPreviewCmsPages(): Promise<CmsPage[]> {
  const data = await readPublishedData("/api/public/pages") as { pages?: CmsPage[] } | null;
  if (!Array.isArray(data?.pages)) throw new Error("Réponse des pages publiques d’aperçu invalide.");
  return data.pages;
}
