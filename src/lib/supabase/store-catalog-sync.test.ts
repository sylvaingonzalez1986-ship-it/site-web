import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultStore } from "@/data/default-store";

const mocks = vi.hoisted(() => ({ fetch: vi.fn<typeof fetch>(), resolve: vi.fn(), sync: vi.fn() }));
vi.mock("./admin", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient("https://store.test", "test-service-key", {
    auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: mocks.fetch },
  });
  return { createSupabaseServiceClient: () => client };
});
vi.mock("./contest-backend", () => ({
  syncContestBadgeRewardsForCustomer: vi.fn(), resolveContestSeason: mocks.resolve, syncContestEntriesForShopFlowers: mocks.sync,
}));
import { readPublicStoreFromSupabase, writeStoreToSupabase } from "./store-backend";

const revision = { store:"2026-12-07T08:00:00+00:00", products:{} };
const season = { id: "season", isActive: true, isArchived: false };
let storedProducts: Record<string, unknown>[];
let storedContent: Record<string, unknown>;
beforeEach(() => {
  vi.clearAllMocks();
  storedProducts = [];
  storedContent = {};
  mocks.resolve.mockResolvedValue(season);
  mocks.sync.mockResolvedValue(undefined);
  mocks.fetch.mockImplementation(async (input, init) => {
    const table = new URL(String(input)).pathname.split("/").at(-1);
    if (init?.method === "POST" && table === "rpc_admin_save_store") {
      const { products, content } = JSON.parse(String(init.body)).p_payload;
      storedProducts = products;
      storedContent = content;
    }
    if (table === "products") return Response.json(storedProducts.map((p) => ({...p,updated_at:"2026-12-07T08:00:00+00:00"})));
    if (table === "site_content") return Response.json([{...storedContent,id:1,updated_at:"2026-12-07T08:00:00+00:00"}]);
    return Response.json([]);
  });
});

describe("shop save synchronizes Arena flowers", () => {
  const store = () => ({ ...structuredClone(defaultStore), producers: [], blog: [], products: [{
    id: "indoor-new", name: "Nouvelle Indoor", category: "fleurs" as const, cultureMode: "indoor" as const,
    price: 7, weightGrams: 1, description: "Une fleur", image: "/product_flower.jpg",
  }] });

  it("synchronizes the active catalogue after the new flower is persisted", async () => {
    mocks.sync.mockImplementation(async target => {
      expect(target).toEqual(season);
      expect(storedProducts).toEqual([expect.objectContaining({ id: "indoor-new", category: "fleurs", culture_type: "indoor" })]);
    });
    await writeStoreToSupabase(store(),revision);
    expect(mocks.sync).toHaveBeenCalledExactlyOnceWith(season);
  });

  it("round-trips ordered aroma choices by product without exposing the raw catalogue index", async () => {
    const draft = store();
    const flower = draft.products[0]!;
    const saved = await writeStoreToSupabase({ ...draft, products: [
      { ...flower, aromaIds: ["agrumes", "../invalid", "agrumes", "pin", "citron", "fraise"] },
      { ...flower, id: "withdrawn", withdrawnFromSale: true, aromaIds: ["fraise"] },
    ] }, revision);
    const expected = ["agrumes", "pin", "citron"];
    expect(storedContent.boutique).toMatchObject({
      productAromasById: { [flower.id]: expected, withdrawn: ["fraise"] },
    });
    expect(saved.products.map((product) => product.aromaIds)).toEqual([expected, ["fraise"]]);
    expect(saved.content.boutique).not.toHaveProperty("productAromasById");
    const storefront = await readPublicStoreFromSupabase();
    expect(storefront.products.map((product) => product.aromaIds)).toEqual([expected]);
    expect(storefront.content.boutique).not.toHaveProperty("productAromasById");
    expect(storefront.content.boutique.title).toBe(draft.content.boutique.title);
  });

  it("distinguishes hidden aromas from a return to the original notes", async () => {
    const draft = store();
    const flower = draft.products[0]!;
    const hidden = await writeStoreToSupabase({ ...draft, products: [{ ...flower, aromaIds: [] }] }, revision);
    expect(hidden.products[0]?.aromaIds).toEqual([]);
    expect((await readPublicStoreFromSupabase()).products[0]?.aromaIds).toEqual([]);
    const restored = await writeStoreToSupabase({ ...hidden, products: [{ ...flower, aromaIds: null }] }, revision);
    expect(storedContent.boutique).toHaveProperty("productAromasById", {});
    expect(restored.products[0]?.aromaIds).toBeUndefined();
    expect((await readPublicStoreFromSupabase()).products[0]?.aromaIds).toBeUndefined();
  });

  it("retains a withdrawn product for admins but excludes it from public checkout and catalogue reads", async () => {
    const draft = store();
    Object.assign(draft.products[0]!, { withdrawnFromSale: true, trackStock: true, stockQuantity: 3 });
    expect((await writeStoreToSupabase(draft,revision)).products).toEqual([
      expect.objectContaining({id:"indoor-new", withdrawnFromSale:true, stockQuantity:3}),
    ]);
    expect((await readPublicStoreFromSupabase()).products).toEqual([]);
  });

  it("reports a synchronization warning without claiming the committed write failed", async () => {
    mocks.sync.mockRejectedValue(new Error("catalogue sync unavailable"));
    expect(await writeStoreToSupabase(store(),revision)).toMatchObject({adminSaveWarning:expect.stringContaining("Catalogue enregistré")});
    expect(storedProducts).toHaveLength(1);
  });
});
