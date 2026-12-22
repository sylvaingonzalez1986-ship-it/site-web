import { describe, expect, it } from "vitest";
import type { BlogPost } from "@/types/store";
import { CBD_PRICE_ARTICLE_SLUG, cbdPriceArticleSections, cbdPriceArticleSources, hasCbdPriceEditorialRevision, withPublicBlogEditorialRevision } from "./blog-editorial-revisions";

const post = {
  slug: CBD_PRICE_ARTICLE_SLUG, id: "original", published: true,
  title: "Ancien titre", excerpt: "Ancienne accroche", content: "Depuis le 15 mai 2026, la France a durci ses contrôles.\n\nUne conformité légale totale",
  createdAt: "2026-07-18T12:00:00Z", updatedAt: "2026-07-18T12:00:00Z",
  coverImage: "/cover.png", category: "guide",
} as BlogPost;

describe("verified public blog revision", () => {
  it("keeps the existing URL, identifier, and publication date across all public consumers", () => {
    const actual = withPublicBlogEditorialRevision(post);
    expect(actual).toMatchObject({ slug: post.slug, id: post.id, createdAt: post.createdAt });
    expect(hasCbdPriceEditorialRevision(actual)).toBe(true);
    expect(actual.title).toBe("CBD naturel et pas cher : comparer le prix, l’origine et le lot");
    expect(actual.content).not.toContain(post.content);
    for (const section of cbdPriceArticleSections) expect(actual.content).toContain(section.body);
    expect(cbdPriceArticleSources.every(({href}) => href.startsWith("https://"))).toBe(true);
  });

  it("does not override a newer CMS publication, unpublished post or another slug", () => {
    for (const overrides of [{ updatedAt: "2026-12-22T00:00:00Z", content: "Article revu depuis le CMS" }, { slug: "autre" }, { published: false }]) {
      const other = { ...post, ...overrides };
      expect(withPublicBlogEditorialRevision(other)).toBe(other);
      expect(hasCbdPriceEditorialRevision(other)).toBe(false);
    }
  });

  it("does not restore the unsupported prose after a cover-only CMS edit", () => {
    const updatedAt = "2026-12-22T12:00:00Z";
    const actual = withPublicBlogEditorialRevision({ ...post, updatedAt, coverImage: "/new-cover.png" });
    expect(hasCbdPriceEditorialRevision(actual)).toBe(true);
    expect(actual).toMatchObject({ updatedAt, coverImage: "/new-cover.png" });
  });

  it("removes stray Markdown prefixes from titles without rewriting the content", () => {
    const original = { ...post, slug: "histoire", title: "# Un titre" };
    expect(withPublicBlogEditorialRevision(original)).toEqual({ ...original, title: "Un titre" });
  });
});
