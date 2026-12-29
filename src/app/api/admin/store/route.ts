import { readRequestBody } from "@/lib/body-size-guard";
import { after, NextResponse } from "next/server";
import { denyIfNotAdminApi } from "@/lib/admin-guard";
import { logAuditEvent } from "@/lib/audit-log";
import {
  invalidateBlogPostsCache,
  invalidatePublicStoreCache,
  readStoreByBackend,
  writeStoreByBackend,
} from "@/lib/data-backend";
import { ADMIN_STORE_STALE_MESSAGE, isAdminStoreRevision } from "@/lib/admin-store-revision";
import { collectChangedStorefrontPaths, notifyIndexNow } from "@/lib/indexnow";
import { countReplacementCharacters } from "@/lib/text-encoding-repair";
import { normalizeMarketShelf } from "@/lib/market-shelf";
import type { CmsStore } from "@/types/store";

export const runtime = "nodejs";

function isPrintfulProduct(product: { id?: string; source?: unknown } | null | undefined): boolean {
  if (!product) {
    return false;
  }

  const id = typeof product.id === "string" ? product.id : "";
  if (id.startsWith("printful-p-")) {
    return true;
  }

  const source = typeof product.source === "string" ? product.source.trim().toLowerCase() : "";
  return source === "printful";
}

export async function GET() {
  const denied = await denyIfNotAdminApi();
  if (denied) {
    return denied;
  }

  const store = await readStoreByBackend(true);
  return NextResponse.json(store);
}

export async function PUT(request: Request) {
  const denied = await denyIfNotAdminApi();
  if (denied) {
    return denied;
  }

  try {
    const boundedBody = await readRequestBody(request, 4 * 1024 * 1024);
    if (!boundedBody.ok) return boundedBody.response;
    const payload = (await boundedBody.body.json()) as CmsStore | null;
    if (!payload || !Array.isArray(payload.products) || !Array.isArray(payload.producers) ||
      !Array.isArray(payload.blog) || !payload.content || !payload.sections) {
      return NextResponse.json({ error: "Les données de la boutique sont incomplètes." }, { status: 400 });
    }
    const replacementCharacterCount = countReplacementCharacters({
      blog: payload.blog,
      content: payload.content,
      producers: payload.producers,
      products: payload.products,
    });
    if (replacementCharacterCount > 0) {
      return NextResponse.json(
        {
          error:
            `Texte invalide: ${replacementCharacterCount} caractère(s) � détecté(s). ` +
            "Ces caractères indiquent que les accents sont déjà perdus avant sauvegarde.",
        },
        { status: 400 },
      );
    }

    if (!isAdminStoreRevision(payload.adminRevision)) {
      return NextResponse.json({ code: "stale_store", error: ADMIN_STORE_STALE_MESSAGE }, { status: 409 });
    }

    const current = await readStoreByBackend();
    const currentAromas = new Map(current.products.map((product) => [product.id, product.aromaIds]));
    const editableProducts = payload.products.filter((product) => !isPrintfulProduct(product)).map((product) => {
      // Older editors omit this field. Only explicit null restores the inherited notes.
      const previous = currentAromas.get(product.id);
      return product.aromaIds === undefined && previous !== undefined
        ? { ...product, aromaIds: previous }
        : product;
    });
    const preservedPrintfulProducts = current.products.filter((product) =>
      isPrintfulProduct(product as unknown as { id?: string; source?: unknown }),
    );
    const saved = await writeStoreByBackend({
      ...payload,
      content: { ...payload.content, boutique: {
        ...payload.content.boutique,
        // Older Admin tabs that omit the new CMS control cannot erase a saved selection.
        marketShelf: normalizeMarketShelf(payload.content.boutique?.marketShelf ?? current.content.boutique.marketShelf),
      } },
      orders: current.orders,
      products: [...editableProducts, ...preservedPrintfulProducts],
    }, payload.adminRevision);

    logAuditEvent({ eventType: "update_store", metadata: { productsCount: saved.products.length, producersCount: saved.producers.length, blogCount: saved.blog.length } });

    // A media upload can already be in a different admin's unsaved draft.
    // Do not sweep globally on save; on-demand maintenance handles orphans.
    invalidatePublicStoreCache();
    invalidateBlogPostsCache();

    const changedPublicPaths = collectChangedStorefrontPaths(current, saved);
    if (changedPublicPaths.length > 0) {
      after(() => notifyIndexNow(changedPublicPaths));
    }

    return NextResponse.json(saved);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Payload invalide.";
    if (message.includes("admin_store_product_removal_protected")) {
      return NextResponse.json({ code: "product_removal_protected", error: "Rien n’a été enregistré. Une fiche produit enregistrée ne peut pas être supprimée ou renommée : utilise « Retirer de la vente » pour conserver son historique." }, { status: 409 });
    }
    if (message.includes("admin_store_producer_removal_protected")) {
      return NextResponse.json({ code: "producer_removal_protected", error: "Rien n’a été enregistré. Ce producteur est lié à des produits ou à des dégustations et doit être conservé." }, { status: 409 });
    }
    if (/admin_store_(revision|inventory)_conflict/.test(message)) {
      return NextResponse.json({ code: "stale_store", error: ADMIN_STORE_STALE_MESSAGE }, { status: 409 });
    }
    console.error("Erreur PUT /api/admin/store:", error);
    return NextResponse.json({ error: "Impossible de confirmer la sauvegarde. Recharge les données pour vérifier l’état avant de réessayer." }, { status: 503 });
  }
}
