import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readStore: vi.fn(), writeStore: vi.fn(), after: vi.fn(), notifyIndexNow: vi.fn(),
}));
vi.mock("next/server", async (importOriginal) => ({
  ...await importOriginal<typeof import("next/server")>(), after: mocks.after,
}));
vi.mock("@/lib/admin-guard", () => ({ denyIfNotAdminApi: async () => null }));
vi.mock("@/lib/audit-log", () => ({ logAuditEvent: vi.fn() }));
vi.mock("@/lib/data-backend", () => ({
  readStoreByBackend: mocks.readStore, writeStoreByBackend: mocks.writeStore,
  invalidatePublicStoreCache: vi.fn(), invalidateBlogPostsCache: vi.fn(),
}));
vi.mock("@/lib/indexnow", () => ({
  collectChangedStorefrontPaths: () => ["/boutique"], notifyIndexNow: mocks.notifyIndexNow,
}));
vi.mock("@/lib/blog-image-storage", () => ({ cleanupUnusedBlogUploads: vi.fn() }));
vi.mock("@/lib/product-image-storage", () => ({ cleanupUnusedProductUploads: vi.fn() }));
vi.mock("@/lib/producer-image-storage", () => ({ cleanupUnusedProducerUploads: vi.fn() }));
vi.mock("@/lib/product-analysis-storage", () => ({ cleanupUnusedProductAnalyses: vi.fn() }));
vi.mock("@/lib/product-video-storage", () => ({ cleanupUnusedProductVideoUploads: vi.fn() }));
vi.mock("@/lib/product-media-cleanup", () => ({
  cleanupUnusedProductAnalyses: vi.fn(), cleanupUnusedProductVideoUploads: vi.fn(),
}));

import { PUT } from "@/app/api/admin/store/route";

const store = {
  products: [], producers: [], blog: [], orders: [{ id: "existing-order" }],
  content: { home: {}, boutique: { ownProducer: { image: "" } } },
  sections: {},
  adminRevision: { store: "2026-12-07T08:00:00.123456+00:00", products: {} },
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Unexpected network access in store test"); }));
  mocks.readStore.mockResolvedValue(store);
  mocks.writeStore.mockImplementation(async (payload) => payload);
});
afterEach(() => vi.unstubAllGlobals());

describe("admin store write safeguards", () => {
  it("rejects unrecoverable text before writing or cleaning media", async () => {
    const response = await PUT(new Request("http://localhost/api/admin/store", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...store, blog: [{ title: "F\uFFFDvrier" }] }),
    }));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining("Texte invalide") });
    expect(mocks.readStore).not.toHaveBeenCalled();
    expect(mocks.writeStore).not.toHaveBeenCalled();
  });

  it("requires a fresh revision and does not write or schedule effects without one", async () => {
    const response = await PUT(new Request("http://localhost/api/admin/store", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...store, adminRevision: undefined }),
    }));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({code:"stale_store"});
    expect(mocks.readStore).not.toHaveBeenCalled();
    expect(mocks.writeStore).not.toHaveBeenCalled();
    expect(mocks.after).not.toHaveBeenCalled();
  });

  it.each(["revision", "inventory"])("turns a database %s conflict into a save refusal", async (kind) => {
    mocks.writeStore.mockRejectedValue(new Error(`[supabase:save admin store] admin_store_${kind}_conflict`));
    const response = await PUT(new Request("http://localhost/api/admin/store", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(store),
    }));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({code:"stale_store",error:expect.stringContaining("Rien n’a été enregistré")});
    expect(mocks.after).not.toHaveBeenCalled();
  });

  it.each(["product", "producer"])("explains a protected %s without reporting a stale view", async (kind) => {
    mocks.writeStore.mockRejectedValue(new Error(`[supabase:save admin store] admin_store_${kind}_removal_protected`));
    const response = await PUT(new Request("http://localhost/api/admin/store", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(store),
    }));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({code:`${kind}_removal_protected`,error:expect.stringContaining("Rien n’a été enregistré")});
    expect(mocks.after).not.toHaveBeenCalled();
  });

  it("preserves orders and schedules public page notification after a valid save", async () => {
    const response = await PUT(new Request("http://localhost/api/admin/store", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...store, orders: [] }),
    }));

    expect(response.status).toBe(200);
    expect(mocks.writeStore).toHaveBeenCalledWith(expect.objectContaining({ orders: store.orders }), store.adminRevision);
    expect(mocks.after).toHaveBeenCalledOnce();
    const notify = mocks.after.mock.calls[0]?.[0] as () => Promise<void>;
    await notify();
    expect(mocks.notifyIndexNow).toHaveBeenCalledWith(["/boutique"]);
  });

  it("keeps a saved weekly shelf when an older editor omits it and accepts a deliberate manual choice", async () => {
    const savedShelf = { enabled: true, mode: "weekly", productIds: ["a", "b", "c"], producerId: null };
    mocks.readStore.mockResolvedValue({ ...store, content: { ...store.content, boutique: { ...store.content.boutique, marketShelf: savedShelf } } });
    const old = await PUT(new Request("http://localhost/api/admin/store", { method:"PUT", body:JSON.stringify(store) }));
    expect(old.status).toBe(200);
    expect(mocks.writeStore.mock.calls[0][0].content.boutique.marketShelf).toEqual(savedShelf);
    const changed = await PUT(new Request("http://localhost/api/admin/store", { method:"PUT", body:JSON.stringify({ ...store, content:{...store.content,boutique:{...store.content.boutique,marketShelf:{enabled:true,mode:"manual",productIds:["b","a","b"],producerId:null}}} }) }));
    expect(changed.status).toBe(200);
    expect(mocks.writeStore.mock.calls[1][0].content.boutique.marketShelf).toEqual({enabled:true,mode:"manual",productIds:["b","a"],producerId:null});
    expect(mocks.writeStore.mock.calls[1][0].orders).toEqual(store.orders);
  });

  it("keeps aroma choices from older editors but accepts explicit replacement, hiding and reset", async () => {
    mocks.readStore.mockResolvedValue({ ...store, products: [
      { id: "saved", aromaIds: ["pin"] }, { id: "hidden", aromaIds: [] },
      { id: "reset", aromaIds: ["citron"] }, { id: "replace", aromaIds: ["pin"] },
      { id: "hide", aromaIds: ["pin"] },
    ] });
    const products = [
      { id: "hidden" }, { id: "saved", name: "Nouveau nom" }, { id: "new" },
      { id: "reset", aromaIds: null }, { id: "replace", aromaIds: ["agrumes"] }, { id: "hide", aromaIds: [] },
    ];
    const response = await PUT(new Request("http://localhost/api/admin/store", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...store, products }),
    }));
    expect(response.status).toBe(200);
    expect(mocks.writeStore.mock.calls[0][0].products).toEqual([
      { id: "hidden", aromaIds: [] }, { id: "saved", name: "Nouveau nom", aromaIds: ["pin"] },
      ...products.slice(2),
    ]);
  });
});
