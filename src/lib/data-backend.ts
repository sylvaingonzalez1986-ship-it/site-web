import "server-only";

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
  return isReadOnlyStorefrontPreview() ? readPreviewStore() : readPublicStoreCached();
}

export async function writeStoreByBackend(nextStore: CmsStore, expected: AdminStoreRevision): Promise<CmsStore> {
  return writeStoreToSupabase(nextStore, expected);
}

export async function getPublishedBlogPostsByBackend(): Promise<BlogPost[]> {
  return getPublishedBlogPostsCached();
}

export async function getBlogPostBySlugByBackend(slug: string): Promise<BlogPost | null> {
  return getBlogPostBySlugCached(slug);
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
