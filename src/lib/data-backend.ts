import "server-only";

import { withPublicBlogEditorialRevision } from "@/lib/blog-editorial-revisions";

import { revalidateTag, unstable_cache } from "next/cache";
import { readPreviewStore } from "@/lib/storefront-preview-data";
import { isReadOnlyStorefrontPreview } from "@/lib/storefront-preview-mode";

import {
  getBlogPostBySlugFromSupabase,
  getPublishedBlogPostsFromSupabase,
  readPublicStoreFromSupabase,
  readStoreFromSupabase,
  writeStoreToSupabase,
} from "@/lib/supabase/store-backend";
import type { AdminStoreRevision, BlogPost, CmsStore, PublicStoreResponse } from "@/types/store";

export const PUBLIC_STORE_CACHE_TAG = "public-store";
export const BLOG_POSTS_CACHE_TAG = "blog-posts";

const readPublicStoreCached = unstable_cache(
  async () => readPublicStoreFromSupabase(),
  ["read-public-store"],
  {
    revalidate: 60,
    tags: [PUBLIC_STORE_CACHE_TAG],
  },
);

const getPublishedBlogPostsCached = unstable_cache(
  async () => getPublishedBlogPostsFromSupabase(),
  ["get-published-blog-posts"],
  {
    revalidate: 300,
    tags: [BLOG_POSTS_CACHE_TAG],
  },
);

const getBlogPostBySlugCached = unstable_cache(
  async (slug: string) => getBlogPostBySlugFromSupabase(slug),
  ["get-blog-post-by-slug"],
  {
    revalidate: 300,
    tags: [BLOG_POSTS_CACHE_TAG],
  },
);

export async function readStoreByBackend(includeAdminRevision = false): Promise<CmsStore> {
  return readStoreFromSupabase(includeAdminRevision);
}

export async function readPublicStoreByBackend(): Promise<PublicStoreResponse> {
  const store = await (isReadOnlyStorefrontPreview() ? readPreviewStore() : readPublicStoreCached());
  return { ...store, blog: store.blog.map(withPublicBlogEditorialRevision) };
}

export async function writeStoreByBackend(nextStore: CmsStore, expected: AdminStoreRevision): Promise<CmsStore> {
  return writeStoreToSupabase(nextStore, expected);
}

export async function getPublishedBlogPostsByBackend(): Promise<BlogPost[]> {
  if (isReadOnlyStorefrontPreview()) {
    return (await readPublicStoreByBackend()).blog.filter((post) => post.published);
  }
  return (await getPublishedBlogPostsCached()).map(withPublicBlogEditorialRevision);
}

export async function getBlogPostBySlugByBackend(slug: string): Promise<BlogPost | null> {
  if (isReadOnlyStorefrontPreview()) {
    const store = await readPublicStoreByBackend();
    return store.blog.find((post) => post.published && post.slug === slug) ?? null;
  }
  const post = await getBlogPostBySlugCached(slug);
  return post ? withPublicBlogEditorialRevision(post) : null;
}

export function invalidatePublicStoreCache(): void {
  // Admin catalog updates must be visible on the very next storefront request.
  // The `max` profile uses stale-while-revalidate, which can serve the previous
  // product list once (or longer when traffic is low) after a successful save.
  revalidateTag(PUBLIC_STORE_CACHE_TAG, { expire: 0 });
}

export function invalidateBlogPostsCache(): void {
  revalidateTag(BLOG_POSTS_CACHE_TAG, "max");
}
