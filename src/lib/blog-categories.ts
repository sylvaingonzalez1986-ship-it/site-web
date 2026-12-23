import type { BlogCategory, BlogPost } from "@/types/store";

export const BLOG_CATEGORY_LABELS: Record<BlogCategory, string> = {
  guide: "Guide",
  actualite: "Actualite",
  "bien-etre": "Bien-etre",
  legislation: "Legislation",
  chronique: "Chronique d'un chanvrier",
  miam: "Miam",
};

const journalLabels = {
  ...BLOG_CATEGORY_LABELS,
  chronique: "Chronique",
  actualite: "Actualité",
  "bien-etre": "Bien-être",
  legislation: "Législation",
};

const episodeSuffix = /\s+[—–-]\s+épisode\s+(\d+)\s*$/iu;
type JournalPost = Pick<BlogPost, "category" | "title" | "excerpt">;

export function getJournalLabel(post: JournalPost): string {
  const episode = post.title.match(episodeSuffix)?.[1];
  const label = post.category === "chronique" && /(?:^|\n)\s*fiction\b/iu.test(post.excerpt)
    ? "Fiction"
    : journalLabels[post.category];
  return episode ? `${label} · Ép. ${episode}` : label;
}

export function getJournalHeadline(post: JournalPost) {
  // The ink label already carries the episode number. Keep the full title on the article.
  const title = post.title.replace(episodeSuffix, "").trim();
  const firstLine = post.excerpt.trim().split("\n")[0].trim();
  const intro = episodeSuffix.test(post.title) && firstLine === firstLine.toLocaleUpperCase("fr")
    ? firstLine.toLocaleLowerCase("fr").replace(/(^|[.!?]\s+)(\p{L})/gu, (word) => word.toLocaleUpperCase("fr"))
    : firstLine;
  return { title: title || post.title, intro };
}

export const BLOG_CATEGORY_SHOP_LINKS: Record<BlogCategory, Array<{ href: string; label: string }>> = {
  guide: [
    { href: "/boutique/fleurs-cbd", label: "Decouvrir nos Fleurs CBD" },
    { href: "/boutique/huiles-cbd", label: "Voir nos Huiles CBD" },
    { href: "/boutique/tisane-cbd", label: "Explorer nos Tisanes CBD" },
  ],
  actualite: [
    { href: "/boutique", label: "Voir toute la boutique CBD" },
    { href: "/boutique/fleurs-cbd", label: "Nouveautes Fleurs CBD" },
  ],
  "bien-etre": [
    { href: "/boutique/huiles-cbd", label: "Huiles CBD bien-etre" },
    { href: "/boutique/tisane-cbd", label: "Tisanes chanvre relaxation" },
    { href: "/boutique/cosmetiques-cbd", label: "Cosmetiques CBD" },
  ],
  legislation: [
    { href: "/boutique/fleurs-cbd", label: "Fleurs CBD conformes" },
    { href: "/boutique/resines-cbd", label: "Resines CBD analysees" },
  ],
  chronique: [
    { href: "/boutique", label: "Decouvrir notre boutique" },
    { href: "/boutique/fleurs-cbd", label: "Nos Fleurs CBD" },
  ],
  miam: [
    { href: "/boutique/alimentaire-cbd", label: "Decouvrir nos produits gourmands" },
    { href: "/boutique/tisane-cbd", label: "Voir nos tisanes pour recettes" },
    { href: "/boutique/huiles-cbd", label: "Explorer nos huiles CBD culinaires" },
  ],
};