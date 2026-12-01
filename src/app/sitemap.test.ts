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
  it("includes the guide and local pages on an isolated Vercel preview", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");

    const entries = await sitemap();

    expect(entries).toEqual(expect.arrayContaining([
      expect.objectContaining({ url: `${CANONICAL_SITE_URL}/analyse-laboratoire-cbd` }),
      expect.objectContaining({ url: `${CANONICAL_SITE_URL}/cbd-rennes` }),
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
