"use client";

import Link from "@/components/navigation/NavigationLink";

type HomeTicketPromoBandProps = {
  zIndex?: number;
};

export function HomeTicketPromoBand({ zIndex }: HomeTicketPromoBandProps) {
  return (
    <section
      id="ticket-grattage-home"
      data-tutorial="ticket-promo-band"
      className="home-editorial-promo home-editorial-promo--ticket section-band bg-cream py-6 md:py-8"
      style={typeof zIndex === "number" ? { zIndex } : undefined}
    >
      <div className="retro-container">
        <div className="home-editorial-promo__panel cartoon-border-sm p-4 md:p-6">
          <p className="home-editorial-promo__eyebrow">Booster promo</p>
          <h2 className="home-editorial-promo__title mt-2 font-display text-3xl text-ink md:text-5xl">
            600 euros de bon d&apos;achat a gagner
          </h2>
          <p className="home-editorial-promo__description mt-3 max-w-4xl text-sm leading-relaxed text-charcoal md:text-base">
            &Agrave; chaque commande pay&eacute;e, tu cumules des packs (1 pack pour 5 &euro; TTC). Retrouve tes boosters
            &agrave; ouvrir dans Mon Album pour tenter le gros lot et d&eacute;crocher d&apos;autres r&eacute;compenses :
            12 bons d&apos;achat de 50 &euro;, &eacute;mis &agrave; raison d&apos;un par mois pendant 12 mois, hors frais de port.
          </p>
          <div className="home-editorial-promo__benefits mt-4 flex flex-wrap items-center gap-2">
            <span className="pill-cartoon bg-white px-3 py-1 text-xs uppercase tracking-[0.06em] text-ink">
              1 pack / 5 EUR TTC
            </span>
            <span className="pill-cartoon bg-white px-3 py-1 text-xs uppercase tracking-[0.06em] text-ink">
              50 EUR / mois x 12
            </span>
            <span className="pill-cartoon bg-white px-3 py-1 text-xs uppercase tracking-[0.06em] text-ink">
              Hors frais de port
            </span>
            <span className="pill-cartoon bg-white px-3 py-1 text-xs uppercase tracking-[0.06em] text-ink">
              Autres lots a gagner
            </span>
            <Link
              href="/reglement-jeu-promo#cartes-a-collectionner"
              className="btn-cartoon btn-secondary inline-flex h-9 items-center justify-center px-3 text-xs leading-none"
            >
              Voir le reglement
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
