import { describe, it, expect, vi } from "vitest";
import { pageShareMetadata } from "./page-share-metadata";
import { buildCmsStaticPageMetadata } from "./cms-static-pages";
import { getSiteUrl } from "./site-url";

const load = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/cms-pages-backend", () => ({ getPublishedCmsPageBySlugByBackend: load }));

describe("social previews independent from the home page", () => {
  it.each(["cgv", "mentions-legales", "politique-confidentialite", "politique-cookies"])(
    "keeps the canonical address and fallback text of %s without CMS content", async slug => {
      load.mockResolvedValueOnce(null);
      const page = await buildCmsStaticPageMetadata({
        slug, canonicalPath: "/" + slug, fallbackTitle: slug, fallbackDescription: "Détails",
      });
      const url = getSiteUrl() + "/" + slug;
      expect(page.alternates?.canonical).toBe(url);
      expect(page.openGraph).toMatchObject({ title: slug, description: "Détails", url, images: [{ url: "/og-default.png" }] });
      expect(page.twitter).toMatchObject({ title: slug, description: "Détails", images: ["/og-default.png"] });
    },
  );
  it("uses the editorial title and description when present", async () => {
    load.mockResolvedValueOnce({ title: "Légal", seoTitle: " Titre ", seoDescription: " Texte " });
    const data = await buildCmsStaticPageMetadata({
      slug: "cgv", canonicalPath: "/cgv", fallbackTitle: "CGV", fallbackDescription: "Défaut",
    });
    expect(data.openGraph).toMatchObject({ title: "Titre", description: "Texte", type: "article" });
    expect(data.twitter).toMatchObject({ title: "Titre", description: "Texte" });
  });
  it("uses the requested title, URL and existing image for a city", () => {
    const url = getSiteUrl() + "/cbd-quimper";
    const data = pageShareMetadata({ title: "Quimper", url, description: "Local" });
    expect(data.openGraph).toMatchObject({ title: "Quimper", url, type: "website", images: [{ width: 1200, height: 630 }] });
    expect(data.twitter).toMatchObject({ title: "Quimper", card: "summary_large_image" });
  });
});
