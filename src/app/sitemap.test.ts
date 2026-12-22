import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { CANONICAL_SITE_URL } from "@/lib/site-url";

const { readPosts, readCmsPages, readStore } = vi.hoisted(() => ({
  readPosts: vi.fn(),
  readCmsPages: vi.fn(),
  readStore: vi.fn(),
}));

vi.mock("@/lib/cms-pages-backend", () => ({
  readPublishedCmsPagesByBackend: readCmsPages,
}));

vi.mock("@/lib/data-backend", () => ({
  getPublishedBlogPostsByBackend: readPosts,
  readPublicStoreByBackend: readStore,
}));

const supabaseSettings = {
  NEXT_PUBLIC_SUPABASE_URL: "https://supabase.example.test",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
};
const backendError = new Error("Backend unavailable");

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", undefined);
  for (const name of Object.keys(supabaseSettings)) {
    vi.stubEnv(name, undefined);
  }
  readPosts.mockRejectedValue(backendError);
  readCmsPages.mockRejectedValue(backendError);
  readStore.mockRejectedValue(backendError);
});

afterEach(() => vi.unstubAllEnvs());

describe("sitemap metadata", () => {
  it("keeps the attested guide review dates when the catalog is older", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    readPosts.mockResolvedValue([]);
    readCmsPages.mockResolvedValue([]);
    readStore.mockResolvedValue({
      products: [{ id: "fleur-test", category: "fleurs", createdAt: "2026-09-11" }],
    });

    const entries = await sitemap();

    expect(entries).toEqual(expect.arrayContaining([
      expect.objectContaining({
        url: `${CANONICAL_SITE_URL}/cbd-breton`,
        lastModified: new Date("2026-12-06T00:00:00.000Z"),
      }),
      expect.objectContaining({
        url: `${CANONICAL_SITE_URL}/cbd-naturel`,
        lastModified: new Date("2026-11-19T00:00:00.000Z"),
      }),
      expect.objectContaining({
        url: `${CANONICAL_SITE_URL}/glossaire-cbd`,
        lastModified: new Date("2026-08-23T00:00:00.000Z"),
      }),
      expect.objectContaining({
        url: `${CANONICAL_SITE_URL}/analyse-laboratoire-cbd`,
        lastModified: new Date("2026-08-22T00:00:00.000Z"),
      }),
    ]));
  });

  it.each([
    { createdAt: "2026-12-10T09:00:00.000Z", updatedAt: "2026-12-12T10:00:00.000Z", expected: "2026-12-12T10:00:00.000Z" },
    { createdAt: "2026-12-10T09:00:00.000Z", updatedAt: undefined, expected: "2026-12-10T09:00:00.000Z" },
  ])("retains newer catalog dates ($expected) for collection pages", async ({ createdAt, updatedAt, expected }) => {
    vi.stubEnv("VERCEL_ENV", "production");
    readPosts.mockResolvedValue([]);
    readCmsPages.mockResolvedValue([]);
    readStore.mockResolvedValue({
      products: [{ id: "fleur-test", category: "fleurs", createdAt, updatedAt }],
    });

    const entries = await sitemap();

    for (const path of ["/boutique", "/cbd-naturel", "/cbd-pas-cher", "/boutique/fleurs-cbd", "/boutique/fleurs-cbd/fleur-test"]) {
      expect(entries.find(({ url }) => url === `${CANONICAL_SITE_URL}${path}`)?.lastModified)
        .toEqual(new Date(expected));
    }
    expect(entries.find(({ url }) => url === `${CANONICAL_SITE_URL}/cbd-breton`)?.lastModified)
      .toEqual(new Date("2026-12-06T00:00:00.000Z"));
  });

  it("includes the guide and local pages on an isolated Vercel preview", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");

    const entries = await sitemap();

    expect(entries).toEqual(expect.arrayContaining([
      expect.objectContaining({
        url: `${CANONICAL_SITE_URL}/analyse-laboratoire-cbd`,
        lastModified: new Date("2026-08-22T00:00:00.000Z"),
      }),
      expect.objectContaining({
        url: `${CANONICAL_SITE_URL}/cbd-breton`,
        lastModified: new Date("2026-12-06T00:00:00.000Z"),
      }),
      expect.objectContaining({
        url: `${CANONICAL_SITE_URL}/cbd-naturel`,
        lastModified: new Date("2026-11-19T00:00:00.000Z"),
      }),
      expect.objectContaining({
        url: `${CANONICAL_SITE_URL}/glossaire-cbd`,
        lastModified: new Date("2026-08-23T00:00:00.000Z"),
      }),
      ...["cbd-rennes", "cbd-quimper", "cbd-brest"].map((slug) => expect.objectContaining({
        url: `${CANONICAL_SITE_URL}/${slug}`, lastModified: new Date("2026-12-21T00:00:00.000Z"),
      })),
      expect.objectContaining({ url: `${CANONICAL_SITE_URL}/cbd-vannes`, lastModified: new Date("2026-08-23T00:00:00.000Z") }),
    ]));
    expect(entries.find(({ url }) => url === `${CANONICAL_SITE_URL}/boutique`)?.lastModified)
      .toBeUndefined();
    expect(entries.some(({ url }) => url.startsWith(`${CANONICAL_SITE_URL}/boutique/`)))
      .toBe(false);
    expect(readPosts).not.toHaveBeenCalled();
    expect(readCmsPages).not.toHaveBeenCalled();
    expect(readStore).not.toHaveBeenCalled();
  });

  it.each(Object.entries(supabaseSettings))(
    "propagates backend errors on a preview with only %s configured",
    async (name, value) => {
      vi.stubEnv("VERCEL_ENV", "preview");
      vi.stubEnv(name, value);

      await expect(sitemap()).rejects.toBe(backendError);
    },
  );

  it("propagates backend errors on a connected Vercel preview", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    for (const [name, value] of Object.entries(supabaseSettings)) {
      vi.stubEnv(name, value);
    }

    await expect(sitemap()).rejects.toBe(backendError);
  });

  it.each(["production", "development", undefined])(
    "propagates backend errors in %s without Supabase settings",
    async (environment) => {
      vi.stubEnv("VERCEL_ENV", environment);

      await expect(sitemap()).rejects.toBe(backendError);
    },
  );
});
