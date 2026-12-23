import Link from "@/components/navigation/NavigationLink";
import { ArrowRight } from "lucide-react";
import styles from "./Journal.module.css";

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
    <section className={styles.guides} aria-labelledby="blog-buying-guides-title">
      <h2 id="blog-buying-guides-title" className={styles.rule}>Les repères du CBD.</h2>
      <nav aria-label="Guides pour choisir ses fleurs de CBD">
        <ul>
          {guides.map((guide) => (
            <li key={guide.href} className="min-w-0">
              <Link href={guide.href}>
                {guide.label} <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <p>{guide.description}</p>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
