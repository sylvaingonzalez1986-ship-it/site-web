import { getKqHarvestComposition, type KqHarvestCompositionInput } from "@/lib/kq-harvest-composition";

const pct = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

export function KqHarvestCompositionSummary({ cannabinoids, terpenes, grams }: {
  cannabinoids?: KqHarvestCompositionInput["cannabinoids"];
  terpenes?: KqHarvestCompositionInput["terpenes"];
  grams?: number | null;
}) {
  const values = getKqHarvestComposition({ status: "final", cannabinoids, terpenes });
  const cbd = values.cannabinoids?.families.find(entry => entry.code === "cbd");
  const rate = (n: number | null | undefined) => n == null ? "Non documenté" : `${pct.format(n)} % simulés`;
  return <details data-kq-harvest-composition>
    <summary>Voir les quatre résultats de la récolte</summary>
    <dl>
      <div><dt>Rendement du lot</dt><dd>{grams == null ? "Non documenté" : `${pct.format(grams)} g récoltés dans le jeu`}</dd></div>
      <div><dt>Cannabinoïdes</dt><dd>{cbd ? `CBD ${rate(cbd.neutral.percent)} · CBDA ${rate(cbd.acid.percent)}` : "Profil non documenté"}</dd></div>
      <div><dt>Flavonoïdes</dt><dd>Non simulés pour ce lot</dd></div>
      <div><dt>Terpènes</dt><dd>{rate(values.terpenes?.concentration.percent)}{values.terpenes?.sensoryNotes.length ? ` · ${values.terpenes.sensoryNotes.join(", ")}` : ""}</dd></div>
    </dl>
    <p>Les taux antérieurs n’indiquent pas la base d’humidité. Ils ne sont pas convertis en quantité totale. La masse fraîche et la masse sèche vendable ne sont pas documentées séparément ici.</p>
  </details>;
}
