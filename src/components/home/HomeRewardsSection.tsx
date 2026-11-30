import Link from "@/components/navigation/NavigationLink";
import { ArrowRight, CalendarDays, ShoppingBag } from "lucide-react";
import styles from "./HomeRewardsSection.module.css";

export function HomeRewardsSection({ gameOpen, seasonPrizesOpen }: { gameOpen: boolean; seasonPrizesOpen: boolean }) {
  return (
    <section id="ticket-grattage-home" className={styles.section} aria-labelledby="bonus-title" data-tutorial="ticket-promo-band">
      <div className="retro-container">
        <header className={styles.heading}>
          <p className={styles.kicker}>Le petit plus du Quartier</p>
          <h2 id="bonus-title">Jeux et récompenses</h2>
          <p className={styles.lead}>Retrouve le tirage mensuel, les récompenses du Quartier et les cadeaux de ton album.</p>
        </header>

        <article className={styles.draw} aria-labelledby="home-draw-title">
          <div className={styles.prize}>
            <p className={styles.grams}>10 <span>g</span></p>
            <p className={styles.prizeLabel}>de fleurs CBD à gagner</p>
            <div className={styles.calendar}><CalendarDays size={23} aria-hidden="true" /><p><strong>Chaque 1er du mois</strong><span>Un gagnant si le tirage compte des participants</span></p></div>
          </div>
          <div className={styles.drawCopy}>
            <h3 id="home-draw-title">Tirage mensuel des clients</h3>
            <p>Dès le 1er janvier 2027, une commande admissible payée au cours des six mois calendaires précédents te fait participer automatiquement. Une chance par client, sans avis à déposer.</p>
            <p className={styles.claim}><ShoppingBag size={20} aria-hidden="true" /><span>Si tu gagnes, sélectionne tes <strong>10 g offerts dans le panier, lors d’une commande.</strong></span></p>
            <Link href="/reglement-jeu-promo#tirage-mensuel" className={styles.action}>Voir le règlement du tirage <ArrowRight size={19} aria-hidden="true" /></Link>
            <details className={styles.rules}>
              <summary>Les conditions du tirage</summary>
              <p>La clôture a lieu le 1er du mois à 0 h, heure de Paris. La commande doit être payée, non annulée et non intégralement remboursée à cette date. Le tirage du 1er décembre 2026 suit encore <Link href="/reglement-jeu-promo#historique" className={styles.textLink}>les règles du tirage des avis</Link>.</p>
              <p>Le lot est à utiliser avec une commande payée : choisis le bon dans « Bon / cadeau », puis « Utiliser ». Il n’est pas cumulable avec un code promo. Les fleurs sont jointes à cette commande, sans expédition automatique.</p>
            </details>
          </div>
        </article>

        <div className={styles.activities}>
          <article className={styles.card} aria-labelledby="home-game-title">
            <header><h3 id="home-game-title">Kanab Quest, le jeu du Quartier</h3></header>
            <p>Cultive, récolte, vends et développe ton entreprise virtuelle. Tes dégustations, tes duels et ton activité font progresser ton classement.</p>
            {seasonPrizesOpen && <div className={styles.rewardLine}>
              <strong>Le Pot de la Canopée</strong>
              <p>En fin de saison, des fleurs récompensent les joueurs éligibles du Top 10 et un joueur tiré au sort parmi les éligibles hors Top 10.</p>
            </div>}
            <div className={styles.cardActions}>
              <Link href={gameOpen ? "/arene/placard" : "/arene"} className={styles.action}>{gameOpen ? "Entrer dans le Quartier" : "Découvrir l’Arène"} <ArrowRight size={19} aria-hidden="true" /></Link>
              <Link href="/arene?vue=classement" className={styles.textLink}>Voir le classement des joueurs</Link>
            </div>
            {seasonPrizesOpen && <details className={styles.rules}>
              <summary>Comment sont attribués les lots ?</summary>
              <p>Le montant des lots dépend du pot de la saison. Pour être éligible, il faut au moins une dégustation validée dans la saison ou trois duels humains. Le classement tient aussi compte du développement de ton entreprise.</p>
              <p>Après attribution, la remise des lots se fait selon les conditions de la saison. <Link href="/reglement-jeu-promo#pot-de-la-canopee" className={styles.textLink}>Voir le règlement du Pot de la Canopée</Link>.</p>
            </details>}
          </article>

          <article className={styles.card} aria-labelledby="home-album-title">
            <header><h3 id="home-album-title">Mon Album</h3></header>
            <p>Tes commandes payées te donnent des boosters de <strong>3 cartes</strong>. Complète les pages de ton album ou recycle tes doublons pour obtenir des récompenses.</p>
            <div className={styles.rewardLine}>
              <strong>Page Légendaire complète : 600 € en bons d’achat</strong>
              <p>12 bons de 50 €, à raison d’un par mois pendant 12 mois. Hors frais de port.</p>
            </div>
            <div className={styles.cardActions}>
              <Link href="/profil/collection" className={styles.action}>Ouvrir mon album <ArrowRight size={19} aria-hidden="true" /></Link>
              <Link href="/reglement-jeu-promo#cartes-a-collectionner" className={styles.textLink}>Voir le règlement des boosters</Link>
            </div>
            <details className={styles.rules}>
              <summary>Boosters, pages et doublons</summary>
              <p>Le nombre de packs reçus dépend du montant de ta commande payée, du plafond par commande et de tes éventuels bonus fidélité.</p>
              <p>Une page complète débloque sa récompense. Tu peux aussi recycler 10 doublons identiques contre une récompense proposée dans l’album. Les bons et cadeaux obtenus s’utilisent lors d’une commande, selon leurs conditions.</p>
            </details>
          </article>
        </div>
      </div>
    </section>
  );
}
