"use client";

import Image from "next/image";
import { ArrowRight, Clock3, Compass, Feather, LayoutGrid, Newspaper, Scale, Sprout, Utensils } from "lucide-react";
import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useRouter } from "@/components/navigation/NavigationFeedback";
import Link from "@/components/navigation/NavigationLink";
import { KqPrintedArt } from "@/components/placard/KqPrintedArt";
import { getJournalHeadline, getJournalLabel } from "@/lib/blog-categories";
import { BLOG_CATEGORY_OPTIONS, type BlogCategory, type BlogPost } from "@/types/store";
import styles from "./Journal.module.css";

type Story = Pick<BlogPost, "slug" | "id" | "createdAt" | "title" | "category" | "coverImage" | "excerpt"> & { minutes: number };
type GridProps = { posts: Story[]; readMoreLabel: string; emptyLabel: string };
type Filter = BlogCategory | "all";

const rubrics = {
  all: { name: "Tous", Icon: LayoutGrid },
  guide: { name: "Guides", Icon: Compass },
  chronique: { name: "Chroniques", Icon: Feather },
  actualite: { name: "Actualités", Icon: Newspaper },
  "bien-etre": { name: "Bien-être", Icon: Sprout },
  legislation: { name: "Législation", Icon: Scale },
  miam: { name: "Miam", Icon: Utensils },
};

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" });

function StoryCard({ post, featured = false, readMoreLabel }: { post: Story; featured?: boolean; readMoreLabel?: string }) {
  const { title, intro } = getJournalHeadline(post);
  const Heading = featured ? "h2" : "h3";
  return (
    <article>
      <Link href={`/blog/${post.slug}`} className={`${styles.paper} ${featured ? styles.lead : styles.story}`}>
        <div className={featured ? styles.cover : styles.thumb}>
          <Image
            src={post.coverImage}
            alt=""
            fill
            sizes={featured ? "(max-width: 649px) 96vw, (max-width: 1100px) 47vw, 490px" : "(max-width: 649px) 26vw, 130px"}
            loading={featured ? "eager" : "lazy"}
          />
          {featured && (
            <span className={styles.flag}>
              <KqPrintedArt kind="newspaper" variant="destination" />
              À la une
            </span>
          )}
        </div>
        <div className={styles.copy}>
          <div className={styles.meta}>
            <span className={styles.kicker}>{getJournalLabel(post)}</span>
            {featured && <time dateTime={post.createdAt}>{dateFormat.format(new Date(post.createdAt))}</time>}
            <span className={styles.time}>
              <Clock3 size={14} aria-hidden="true" />{post.minutes} min<span className="sr-only"> de lecture</span>
            </span>
          </div>
          <Heading>{title}</Heading>
          {featured && (
            <>
              {intro && <p>{intro}</p>}
              <span className={`${styles.control} ${styles.cta}`}>
                {readMoreLabel} <ArrowRight size={20} aria-hidden="true" />
              </span>
            </>
          )}
        </div>
        {!featured && <ArrowRight size={19} aria-hidden="true" />}
      </Link>
    </article>
  );
}

function JournalList({ posts, readMoreLabel, emptyLabel, category, onFilter }: GridProps & {
  category?: string;
  onFilter?: (category: Filter) => void;
}) {
  const categories = BLOG_CATEGORY_OPTIONS.filter((key) => posts.some((post) => post.category === key));
  const active = categories.find((key) => key === category) ?? "all";
  const filters: Filter[] = ["all", ...categories];
  const results = active === "all" ? posts : posts.filter((post) => post.category === active);
  const [lead, ...others] = results;

  return (
    <>
      <div className={styles.filters} role="group" aria-label="Filtrer les articles par rubrique">
        {filters.map((key) => {
          const { Icon, name } = rubrics[key];
          return (
            <button type="button" className={styles.control} key={key} aria-pressed={key === active}
              onClick={() => onFilter?.(key)}>
              <Icon size={18} aria-hidden="true" />{name}
            </button>
          );
        })}
      </div>
      <p className="sr-only" role="status">{results.length} article{results.length === 1 ? "" : "s"}</p>
      {lead ? (
        <div className={styles.results} key={active}>
          <StoryCard post={lead} featured readMoreLabel={readMoreLabel} />
          {others.length > 0 && (
            <>
              <h2 className={styles.rule}>{active === "chronique" ? "Autres chroniques." : "À lire aussi."}</h2>
              <div className={styles.stories}>
                {others.map((post) => <StoryCard key={post.id} post={post} />)}
              </div>
            </>
          )}
        </div>
      ) : <p className={styles.empty}>{emptyLabel}</p>}
    </>
  );
}

function FilteredJournal(props: GridProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function setCategory(next: Filter) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") params.delete("categorie");
    else params.set("categorie", next);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return <JournalList {...props} category={searchParams.get("categorie")?.trim()} onFilter={setCategory} />;
}

export function BlogPostGrid(props: GridProps) {
  return (
    <Suspense fallback={<JournalList {...props} />}>
      <FilteredJournal {...props} />
    </Suspense>
  );
}
