import { pageShareMetadata } from "@/lib/page-share-metadata";
import type { Metadata } from "next";
import { BlogPostGrid } from "@/components/blog/BlogPostGrid";
import { BlogBuyingGuides } from "@/components/blog/BlogBuyingGuides";
import { CustomSection } from "@/components/CustomSection";
import Image from "next/image";
import { computeReadingTimeMinutes } from "@/lib/reading-time";
import { BreadcrumbJsonLd } from "@/components/JsonLd";
import { readPublicStoreByBackend } from "@/lib/data-backend";
import { getSiteUrl } from "@/lib/site-url";
import type { BlogPageSection } from "@/types/store";
import styles from "@/components/blog/Journal.module.css";

export const revalidate = 120;

export const metadata: Metadata = {
  title: "Journal du CBD : guides, producteurs et culture",
  description:
    "Guides sur l’origine, les analyses et les prix du CBD, actualités du chanvre et récits de producteurs. Le journal des Chanvriers Bretons.",
  alternates: {
    canonical: "https://www.leschanvriersbretons.com/blog",
  },
  ...pageShareMetadata({
    title: "Journal du CBD — Les Chanvriers Bretons",
    description:
      "Origine, analyses et prix du CBD : des guides pratiques pour choisir, avec les actualités du chanvre et de ses producteurs.",
    url: "https://www.leschanvriersbretons.com/blog",
  }),
};

export default async function BlogPage() {
  const store = await readPublicStoreByBackend();
  const posts = store.blog
    .filter((post) => post.published)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(({ id, slug, title, createdAt, coverImage, category, excerpt, content }) => ({
      id, slug, title, createdAt, coverImage, category, excerpt,
      minutes: computeReadingTimeMinutes(content),
    }));
  const { title, description } = store.content.blog;
  const journalTitle = !title || /^le blog cbd$/i.test(title.trim()) ? "Le Journal." : title;
  const subtitle = !description || /^journal de bord\s*\.?$/i.test(description.trim())
    ? "Actus, guides et opinions"
    : description;
  const visibleSections = store.sections.blog;
  const baseUrl = getSiteUrl();

  const renderBlogSection = (section: BlogPageSection, index: number) => {
    const spacingClass = index === 0 ? "" : "mt-8";

    switch (section.type) {
      case "header":
        return (
          <header key={section.id} className={`${styles.mast} ${spacingClass}`}>
            <div className={styles.banner}>
              <Image
                src="/journal-lcb-v2.webp"
                alt=""
                fill
                sizes="(max-width: 1390px) 100vw, 1390px"
                loading="eager"
                fetchPriority="high"
              />
              <div className={styles.mastText}>
                <h1 className={journalTitle === "Le Journal." ? styles.name : undefined}>{journalTitle}</h1>
                <p>{subtitle}</p>
              </div>
            </div>
          </header>
        );
      case "posts":
        return (
          <div key={section.id} className={styles.shell}>
            <BlogPostGrid
              posts={posts}
              readMoreLabel={store.content.blog.postsReadMoreLabel}
              emptyLabel={store.content.blog.postsEmptyMessage}
            />
          </div>
        );
      case "custom":
        return (
          <CustomSection
            key={section.id}
            id={section.id}
            custom={section.custom}
            variant="card"
            className={`${styles.shell} ${spacingClass}`}
          />
        );
      default:
        return null;
    }
  };

  return (
    <section className={styles.page}>
      <BreadcrumbJsonLd
        items={[
          { name: store.content.blog.breadcrumbHomeLabel, url: baseUrl },
          { name: store.content.blog.breadcrumbBlogLabel, url: `${baseUrl}/blog` },
        ]}
      />
      {visibleSections.map(renderBlogSection)}
      <div className={styles.shell}>
        <BlogBuyingGuides />
      </div>
    </section>
  );
}
