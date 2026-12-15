"use client";

import { KqGameLoading } from "./KqGameLoading";
import { useEffect, useState } from "react";
import { getKqWorkshopJobResults, getKqWorkshopProducts } from "@/lib/kanab-quest-workshop-results";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import styles from "./KqWorkshopMachineResults.module.css";

const format = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
type JobResults = NonNullable<ReturnType<typeof getKqWorkshopJobResults>>;

export function KqWorkshopMachineResults({ code, level, history = false }: { code: string; level: number; history?: boolean }) {
  const api = useKqTutorialApi();
  const products = getKqWorkshopProducts(code, level);
  const [results, setResults] = useState<{ code: string; rows: JobResults | null } | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!history) return;
    let active = true;
    const controller = new AbortController();
    void api.request("/api/arena/placard/commerce", { cache: "no-store", signal: controller.signal }).then(async response => {
      if (!response.ok) throw Error("Résultats indisponibles");
      const rows = getKqWorkshopJobResults(await response.json(), code);
      if (active) setResults({ code, rows });
    }).catch(() => { if (active) setResults({ code, rows: null }); });
    return () => { active = false; controller.abort(); };
  }, [api, code, history, retry]);
  if (!products.length) return null;
  const rendered = (items: typeof products) => <ul>{items.map(product => <li key={product.route}>
    <strong>{product.name}</strong>
    <span>{format(product.nominalOutput)} g de produit pour 100 g traités <small>(estimation dans le jeu)</small></span>
    <small>Jury : {format(product.jury)}/10 minimum{product.level > 1 ? ` · Machine niveau ${product.level} minimum` : ""}
      {product.partners.length ? ` · À associer avec : ${product.partners.join(", ")}` : ""}</small>
  </li>)}</ul>;
  const known = results?.code === code ? results : null;
  return <section className={styles.results} data-machine-results={code} aria-label="Résultats de transformation">
    <h4>Produits possibles</h4>
    <p>Le devis de ton lot confirme les quantités. Une machine seule ne suffit pas pour toutes les transformations.</p>
    {rendered(products.slice(0, 2))}
    {products.length > 2 ? <details><summary>Autres produits ({products.length - 2})</summary>{rendered(products.slice(2))}</details> : null}
    {history ? <section className={styles.history} data-machine-history aria-label="Derniers lots terminés">
      <h4>Derniers lots terminés</h4>
      {!known ? <KqGameLoading>Lecture des résultats…</KqGameLoading> : known.rows === null ? <p>Résultats indisponibles. <button type="button" onClick={() => { setResults(null); setRetry(value => value + 1); }}>Réessayer</button></p>
        : known.rows.length === 0 ? <p>Aucun résultat enregistré pour cette machine.</p>
        : <ul>{known.rows.map(row => <li key={row.key}><strong>{row.name}</strong>{row.lotName ? <small>{row.lotName}</small> : null}
          <span>{format(row.inputGrams)} g traités sur le lot · {row.productGrams === null ? "quantité produite à confirmer" : `${format(row.productGrams)} g de produit obtenus`}</span></li>)}</ul>}
    </section> : null}
  </section>;
}
