import Link from "@/components/navigation/NavigationLink";
import { ArrowRight, BookOpen, CalendarDays, Gamepad2 } from "lucide-react";
import { HomeBadgePromoBand } from "./HomeBadgePromoBand";
import styles from "./HomeRewardsSection.module.css";

export function HomeRewardsSection({ gameOpen, seasonPrizesOpen }: { gameOpen: boolean; seasonPrizesOpen: boolean }) {
  return (
    <section id="ticket-grattage-home" className={styles.section} aria-labelledby="bonus-title" data-tutorial="ticket-promo-band">
      <div className="retro-container">
        <header className={styles.heading}>
          <p className={styles.kicker}>Le Quartier</p>
          <h2 id="bonus-title">Jeux &amp; avantages</h2>
          <p className={styles.lead}>Une porte pour jouer, une autre pour retrouver les avantages de tes commandes.</p>
        </header>
        <div className={styles.activities}>
          <article className={styles.card} aria-labelledby="home-game-title">
            <Gamepad2 className={styles.gameEmblem} size={44} strokeWidth={1.6} aria-hidden="true" />
            <h3 id="home-game-title">Jouer dans L’Arène</h3>
            <p>Dans Kanab Quest, cultive tes fleurs, relève des défis et fais grandir ton entreprise virtuelle.</p>
            <div className={styles.cardActions}>
              <Link href={gameOpen ? "/arene/placard" : "/arene"} className={styles.action}>{gameOpen ? "Entrer dans le Quartier" : "Découvrir l’Arène"} <ArrowRight size={17} aria-hidden="true" /></Link>
              <Link href="/arene?vue=classement" className={styles.textLink}>Voir le classement</Link>
            </div>
            {seasonPrizesOpen && (
              <div className={styles.pot}>
                <strong>Pot de la Canopée · 100 g de base à partager</strong>
                <p>90 % pour le Top 10 éligible. Les 10 % restants vont à la Fleur Surprise, tirée au sort hors Top 10.</p>
                <details>
                  <summary>Comment sont attribués les lots ?</summary>
                  <p>Pour être éligible : au moins trois duels humains dans la saison ou une fleur achetée avec un avis validé pendant la saison. Le dé collectif hebdomadaire est accessible sans achat avec un profil de jeu.</p>
                  <Link href="/reglement-jeu-promo#pot-de-la-canopee" className={styles.textLink}>Voir le règlement du Pot</Link>
                </details>
              </div>
            )}
          </article>

          <article className={styles.card} aria-labelledby="home-customer-title">
            <h3 id="home-customer-title">Ce que mes commandes débloquent</h3>
            <div className={styles.benefits}>
              <div className={styles.benefit}>
                <BookOpen size={20} aria-hidden="true" />
                <div>
                  <h4 id="home-album-title">Mon Album</h4>
                  <p>Des boosters avec tes commandes payées. Page Légendaire complète&nbsp;: <strong>un bon de 50 € par mois pendant 12 mois</strong>, hors frais de port.</p>
                  <div className={styles.miniActions}>
                    <Link href="/profil/collection">Ouvrir mon album</Link>
                    <Link href="/reglement-jeu-promo#cartes-a-collectionner">Règles de l’Album</Link>
                  </div>
                </div>
              </div>
              <div className={styles.benefit}>
                <CalendarDays size={20} aria-hidden="true" />
                <div>
                  <h4 id="home-draw-title">Tirage mensuel des clients</h4>
                  <p><strong>Un bon pour 10 g à gagner.</strong> Dès le 1<sup>er</sup> janvier 2027, une commande admissible dans les six derniers mois calendaires te fait participer automatiquement, sans avis à déposer. Le bon s’utilise avec une commande payée.</p>
                  <div className={styles.miniActions}><Link href="/reglement-jeu-promo#tirage-mensuel">Conditions du tirage</Link></div>
                </div>
              </div>
              <HomeBadgePromoBand compact />
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
