import { Suspense } from "react";
import { ShopProductLink } from "@/components/boutique/ShopProductLink";
import { ShopResultsRestore } from "@/components/boutique/ShopResultsRestore";
import Link from "@/components/navigation/NavigationLink";
import { PRODUCT_CULTURE_LABELS, type Product } from "@/data/products";
import { formatEuro, getFlowerPriceComparison } from "@/lib/product-discovery";
import { resolveProductProducer } from "@/lib/own-producer";
import { shopCardId, type ShopOrigin } from "@/lib/shop-origin";
import type { Producer } from "@/types/store";

const COMPARISON_TITLE_ID = "prix-fleurs-title";

export function FlowerPriceComparison({ products, producers, ownProducer }: {
  products: Product[];
  producers: Producer[];
  ownProducer: Producer;
}) {
  const rows = getFlowerPriceComparison(products);
  const producersById = new Map(producers.map(producer => [producer.id, producer]));
  return (
    <section id="prix-au-gramme" className="cartoon-border min-w-0 mt-8 scroll-mt-28 bg-white p-5 sm:p-8" aria-labelledby={COMPARISON_TITLE_ID} data-price-comparison>
      <Suspense fallback={null}>
        <ShopResultsRestore fallbackHeadingId={COMPARISON_TITLE_ID} />
      </Suspense>
      <h2 id={COMPARISON_TITLE_ID} tabIndex={-1} className="font-display text-3xl text-ink">Fleurs CBD pas chères : comparer le prix au gramme</h2>
      {rows.length > 0 ? (
        <>
          <p className="mt-3 max-w-3xl text-charcoal">Pour chaque fleur en stock, voici le format au prix par gramme le plus bas. Le prix du format est le montant à payer pour ce conditionnement, hors livraison. Un plus grand format peut coûter moins cher au gramme tout en demandant un budget plus élevé.</p>
          <div className="mt-5 overflow-x-auto" role="region" aria-label="Comparatif des fleurs en stock" tabIndex={0} data-shop-horizontal-scroll>
            <table className="w-full min-w-[620px] table-fixed text-left text-sm text-ink">
              <caption className="mb-3 text-left text-xs text-charcoal">Prix TTC du catalogue, triés par €/g croissant. Formats indisponibles et poids non renseignés exclus. Faites défiler le tableau horizontalement sur mobile.</caption>
              <thead className="border-b-2 border-ink bg-mint">
                <tr>
                  <th scope="col" className="sticky left-0 z-10 w-[145px] bg-mint p-3">Fleur / producteur</th>
                  <th scope="col" className="w-[105px] p-3">Prix / g</th>
                  <th scope="col" className="p-3">Format</th>
                  <th scope="col" className="p-3">Prix du format</th>
                  <th scope="col" className="p-3">Culture</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ product, format }) => {
                  const origin: ShopOrigin = { surface: "comparison", selection: "by-price", entry: product.id };
                  return (
                    <tr key={product.id} id={shopCardId(origin)} className="scroll-mt-28 border-b border-ink/15">
                      <th scope="row" className="sticky left-0 z-10 bg-white p-3 font-normal">
                        <ShopProductLink
                          className="font-bold underline underline-offset-4"
                          href={`/boutique/fleurs-cbd/${product.id}`}
                          origin={origin}
                          control="title"
                        >
                          {product.name}
                        </ShopProductLink>
                        <span className="mt-1 block text-xs text-charcoal">{resolveProductProducer(product, producersById, ownProducer)?.name ?? "Producteur non renseigné"}</span>
                      </th>
                      <td className="p-3 whitespace-nowrap font-bold">{formatEuro(format.pricePerGram)} / g</td>
                      <td className="p-3 whitespace-nowrap">{format.label}</td>
                      <td className="p-3 whitespace-nowrap">{formatEuro(format.price)}</td>
                      <td className="p-3">{product.cultureMode ? PRODUCT_CULTURE_LABELS[product.cultureMode] : "Non renseignée"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="mt-3 text-charcoal">Aucune fleur en stock avec un poids renseigné pour le moment.</p>
      )}
      <p className="mt-4 text-sm text-charcoal">Le prix ne renseigne pas à lui seul sur la composition. Consultez l’origine et les <Link href="/analyse-laboratoire-cbd" className="font-bold underline">analyses disponibles</Link> sur chaque fiche. <Link href="/boutique/fleurs-cbd" className="font-bold underline">Voir toutes les fleurs CBD</Link>.</p>
      <p className="mt-2 text-sm text-charcoal">
        Pour vérifier où le chanvre a été cultivé, consultez notre{" "}
        <Link href="/cbd-breton" className="font-bold underline">guide sur l’origine du CBD breton</Link>.
      </p>
    </section>
  );
}
