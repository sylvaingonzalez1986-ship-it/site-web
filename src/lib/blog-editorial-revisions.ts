import type { BlogPost } from "@/types/store";

export const CBD_PRICE_ARTICLE_SLUG =
  "cbd-naturel-et-pas-cher-en-2026-pourquoi-les-fleurs-et-r-sines-deviennent-la-meilleure-alternative-apr-s-l-interdiction-des-produits-alimentaires";
export const CBD_PRICE_ARTICLE_HREF = `/blog/${CBD_PRICE_ARTICLE_SLUG}`;
const reviewedAt = "2026-12-21T17:30:00Z";

export const cbdPriceArticleSections = [
  {
    title: "Comparer le prix au gramme, puis le total livré",
    body: "Pour comparer deux formats de fleurs, divisez le prix TTC par le poids net en grammes. Un sachet fictif de 5 g à 15 € revient à 3 €/g ; un sachet de 10 g à 28 € revient à 2,80 €/g. Le second coûte moins cher au gramme, mais demande de dépenser davantage. Comparez ensuite le total, livraison comprise. Ne comparez pas le poids d’un produit et une teneur en CBD exprimée en milligrammes.",
    href: "/cbd-pas-cher",
    label: "Comparer les formats et prix actuellement affichés",
  },
  {
    title: "« Naturel » ne remplace ni l’origine ni la composition",
    body: "Le prix ne dit pas où le chanvre a été cultivé. Cherchez d’abord le nom du producteur et l’origine annoncée sur la fiche. Une sélection vendue par Les Chanvriers Bretons n’est pas nécessairement cultivée en Bretagne. Pour un produit transformé, comparez aussi les ingrédients et l’usage indiqué : ce n’est pas un équivalent d’une fleur au seul motif qu’il contient du CBD.",
    href: "/cbd-breton",
    label: "Distinguer notre production bretonne des sélections partenaires",
  },
  {
    title: "Ouvrir l’analyse et comparer le numéro de lot",
    body: "Un rapport doit être relié au bon lot ou au bon échantillon. Comparez son identifiant à celui du produit lorsqu’il est affiché, puis regardez les substances effectivement mesurées. Un résultat sur les cannabinoïdes ne prouve pas l’absence de substances que le laboratoire n’a pas recherchées. Sans rapport public ou sans correspondance démontrée, considérez cette information comme non vérifiée.",
    href: "/analyse-laboratoire-cbd",
    label: "Lire un rapport de laboratoire",
  },
  {
    title: "Ne pas déduire la sécurité ou l’usage de la catégorie",
    body: "Une fleur ou une résine n’est pas une alternative recommandée à un produit alimentaire, et le mot « naturel » n’est pas une garantie de sécurité. L’Anses signale que certains produits au CBD ont été associés à des effets inattendus, notamment lorsque la composition réelle différait de celle annoncée. Ne comparez que des produits destinés au même usage ; ce guide d’achat ne donne ni conseil de consommation ni avis médical.",
    href: "/cbd-naturel",
    label: "Comprendre le terme CBD naturel",
  },
] as const;

export const cbdPriceArticleSources = [
  { href: "https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/linformation-sur-les-prix", label: "DGCCRF : l’information sur les prix et les unités de comparaison" },
  { href: "https://www.anses.fr/fr/content/augmentation-des-intoxications-causees-par-des-produits-base-de-cbd-contenant-dautres", label: "Anses : vigilance sur la composition réelle des produits au CBD" },
] as const;

const revisedTitle = "CBD naturel et pas cher : comparer le prix, l’origine et le lot";
const revisedContent = cbdPriceArticleSections.map(({ title, body }) => `${title}\n\n${body}`).join("\n\n");

export function hasCbdPriceEditorialRevision(post: BlogPost): boolean {
  return post.published && post.slug === CBD_PRICE_ARTICLE_SLUG &&
    post.title === revisedTitle && post.content === revisedContent;
}

export function withPublicBlogEditorialRevision(post: BlogPost): BlogPost {
  if (post.published && post.slug === CBD_PRICE_ARTICLE_SLUG &&
    post.content.includes("Depuis le 15 mai 2026, la France a durci ses contrôles") &&
    post.content.includes("Une conformité légale totale")) {
    // Match the old prose rather than updatedAt: a CMS cover or category edit
    // must not restore these claims, but a new editorial text takes precedence.
    return {
      ...post,
      title: revisedTitle,
      excerpt: "Comparez le prix au gramme et le total livré, puis vérifiez le producteur et le rapport du lot. Un exemple simple pour lire les fiches sans vous fier aux slogans.",
      content: revisedContent,
      updatedAt: Date.parse(post.updatedAt) > Date.parse(reviewedAt) ? post.updatedAt : reviewedAt,
    };
  }
  const title = post.title.replace(/^#{1,6}\s+/, "");
  return title === post.title ? post : { ...post, title };
}
