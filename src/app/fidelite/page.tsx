import { pageShareMetadata } from "@/lib/page-share-metadata";
import type { Metadata } from "next";
import Link from "@/components/navigation/NavigationLink";
import { LoyaltyBadgeSummary } from "@/components/account/LoyaltyBadgeSummary";
import { EditorialWorldHero } from "@/components/EditorialWorldHero";

const title = "Programme fidélité";
const description =
  "Découvre les badges fidélité Les Chanvriers Bretons : seuils, réductions et avantages par palier.";
const url = "https://www.leschanvriersbretons.com/fidelite";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  ...pageShareMetadata({ title, description, url }),
};

export default function FidelitePage() {
  const nextUrl = "/profil?tab=fidelite";
  const loginHref = `/compte/connexion?next=${encodeURIComponent(nextUrl)}`;
  const registerHref = `/compte/inscription?next=${encodeURIComponent(nextUrl)}`;
  const pageDescription =
    "Le principe est simple : 1 EUR dépensé = 1 point. Plus ton palier monte, plus tes avantages augmentent.";

  return (
    <section className="section-band bg-mint halftone-overlay paper-grain pt-36">
      <div className="retro-container grid gap-6">
        <EditorialWorldHero
          world="progress"
          eyebrow="Tes avantages"
          title="PROGRAMME FIDÉLITÉ"
          description={pageDescription}
          imageSrc="/mascots/loyalty-progress.png"
          imageAlt="Charles présente les différents paliers du programme fidélité"
        />

        <LoyaltyBadgeSummary
          title="Résumé des badges"
          description={pageDescription}
          headingLevel="h2"
        />

        <article className="cartoon-border bg-cream p-6">
          <h2 className="font-display text-3xl text-ink">Tirage mensuel des clients</h2>
          <p className="mt-3 text-sm text-charcoal">
            Dès le 1er janvier 2027, une commande admissible payée dans les six mois calendaires précédant
            la clôture te fait participer automatiquement, quel que soit ton palier. Aucun avis n’est requis.
          </p>
          <Link href="/reglement-jeu-promo#tirage-mensuel" className="mt-3 inline-block text-sm underline">
            Consulter le règlement du tirage
          </Link>
        </article>

        <article className="cartoon-border bg-cream p-6">
          <h2 className="font-display text-3xl text-ink">Aller plus loin</h2>
          <p className="mt-3 text-sm text-charcoal">
            Connecte-toi pour suivre ta progression en direct, tes points, ton palier actuel et
            tes avantages disponibles.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={loginHref} className="btn-cartoon btn-primary inline-flex h-10 items-center px-4 text-xs">
              Se connecter
            </Link>
            <Link href={registerHref} className="btn-cartoon btn-secondary inline-flex h-10 items-center px-4 text-xs">
              Creer un compte
            </Link>
          </div>
        </article>
      </div>
    </section>
  );
}
