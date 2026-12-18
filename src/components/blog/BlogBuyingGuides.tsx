import Link from "@/components/navigation/NavigationLink";
import styles from "./Blog.module.css";

const guides = [
  {
    href: "/cbd-naturel",
    label: "CBD naturel : les informations à vérifier",
    description: "Producteur, composition et documents disponibles sur la fiche.",
  },
  {
    href: "/cbd-breton",
    label: "CBD breton : comprendre l’origine",
    description: "Distinguer le lieu de culture, la transformation et l’expédition.",
  },
  {
    href: "/analyse-laboratoire-cbd",
    label: "Comment lire une analyse de laboratoire ?",
    description: "Retrouver le rapport et le comparer au lot indiqué sur le sachet.",
  },
  {
    href: "/cbd-pas-cher",
    label: "Comparer les prix au gramme",
    description: "Comparer les formats disponibles et tenir compte des frais de livraison.",
  },
] as const;

export function BlogBuyingGuides() {
  return (
    <section className={`mt-8 ${styles.panel}`} aria-labelledby="blog-buying-guides-title" data-ui-shape="panel">
      <h2 id="blog-buying-guides-title" className={styles.panelTitle}>Des repères pour choisir vos fleurs</h2>
      <nav aria-label="Guides pour choisir ses fleurs de CBD">
        <ul className="mt-4 grid gap-5 md:grid-cols-2">
          {guides.map((guide) => (
            <li key={guide.href} className="min-w-0">
              <Link href={guide.href} className="inline-flex min-h-11 items-center font-bold text-ink underline underline-offset-4">
                {guide.label}
              </Link>
              <p className="mt-1 text-sm leading-relaxed text-charcoal">{guide.description}</p>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
