import type { Metadata } from "next";
import Link from "@/components/navigation/NavigationLink";
import { ARENA_CUSTOMER_REWARD_DICE_RATES, ARENA_CUSTOMER_REWARD_SLOTS } from "@/lib/arena-customer-rewards";
import { BUSINESS_IDENTITY } from "@/lib/business-identity";
import { getSiteUrl } from "@/lib/site-url";

export const metadata: Metadata = {
  title: "Règlement des jeux et récompenses",
  description: "Les règles du Tirage mensuel des clients, des cartes à collectionner et du Pot de la Canopée.",
  alternates: { canonical: `${getSiteUrl()}/reglement-jeu-promo` },
};

const titleClass = "font-display text-2xl text-ink";
const linkClass = "underline";

export default function ReglementJeuPromoPage() {
  return (
    <section className="section-band bg-cream halftone-overlay paper-grain pt-32">
      <div className="retro-container">
        <article className="cartoon-border bg-white p-6 md:p-10">
          <h1 className="section-title">Règlement des jeux et récompenses</h1>
          <p className="mt-4 text-sm text-charcoal">Version v2 · Nouvelle règle du tirage à compter du 1er janvier 2027.</p>
          <nav aria-label="Sommaire du règlement" className="mt-6">
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <li><a className={linkClass} href="#conditions-communes">Conditions communes</a></li>
              <li><a className={linkClass} href="#tirage-mensuel">Tirage mensuel des clients</a></li>
              <li><a className={linkClass} href="#cartes-a-collectionner">Cartes à collectionner</a></li>
              <li><a className={linkClass} href="#pot-de-la-canopee">Pot de la Canopée</a></li>
              <li><a className={linkClass} href="#autres-avantages">Autres avantages</a></li>
              <li><a className={linkClass} href="#historique">Historique des règles</a></li>
            </ul>
          </nav>

          <div className="mt-8 grid gap-8 text-sm leading-relaxed text-ink">
            <section id="conditions-communes" className="grid scroll-mt-32 gap-3">
              <h2 className={titleClass}>Conditions communes</h2>
              <p>Les opérations sont organisées par la SASU {BUSINESS_IDENTITY.legalName}, qui exploite {BUSINESS_IDENTITY.brandName}, SIRET {BUSINESS_IDENTITY.siret}, {BUSINESS_IDENTITY.address.streetAddress}, {BUSINESS_IDENTITY.address.postalCode} {BUSINESS_IDENTITY.address.addressLocality}, France.</p>
              <p>Chaque opération fixe ses conditions de participation et de remise. Les dates sont exprimées en heure de Paris (Europe/Paris). Connecte-toi à ton compte pour consulter tes récompenses. Une participation frauduleuse peut faire l’objet d’une vérification et être écartée.</p>
              <p>Pour une réclamation ou une difficulté à récupérer un gain, écris à <a className={linkClass} href={`mailto:${BUSINESS_IDENTITY.email}`}>{BUSINESS_IDENTITY.email}</a> en précisant l’opération et la période concernées. En cas d’incident d’affichage, le résultat enregistré et le droit au lot restent consultables. Les résultats attribués et les droits acquis restent rattachés aux règles de leur campagne.</p>
              <p>Les identifiants de compte, les informations nécessaires sur les commandes, les éléments de participation, les résultats et les états de remise servent à vérifier les conditions, attribuer et remettre les gains et justifier les opérations. Le tirage utilise aussi l’état de présentation du résultat et, pour les commandes invitées, les éléments de rattachement au compte. La <Link className={linkClass} href="/politique-confidentialite#tirage-mensuel">politique de confidentialité</Link> détaille la gestion des données et l’exercice des droits.</p>
            </section>

            <section id="tirage-mensuel" className="grid scroll-mt-32 gap-3">
              <h2 className={titleClass}>Tirage mensuel des clients</h2>
              <p><strong>Dès le 1er janvier 2027</strong>, une participation par client est enregistrée automatiquement si au moins une commande a été payée au cours des six mois calendaires précédant le 1er du mois à 0 h, heure de Paris. Le début de la période est inclus et la clôture est exclue. Pour le tirage du 1er janvier, cela va du 1er juillet à 0 h jusqu’au 1er janvier à 0 h exclu.</p>
              <p>La date retenue est celle de la confirmation du paiement enregistrée pour la commande. Son montant payé doit être positif. À la clôture, la commande doit être payée, non annulée et non intégralement remboursée. Un remboursement partiel laisse la commande admissible. Un paiement confirmé à partir de la clôture peut compter pour un tirage suivant. Un remboursement après la clôture ne modifie pas l’admissibilité ni le gain enregistrés pour cette campagne.</p>
              <p>Une commande passée en invité peut compter si elle est rattachée au compte client. Sans rattachement direct, elle compte si l’adresse e-mail de la commande correspond sans ambiguïté à celle d’un compte et si cette adresse était déjà vérifiée à la commande et l’est toujours à la clôture.</p>
              <p>Aucun avis n’est requis. Un ancien gagnant peut participer à nouveau si une commande reste admissible. Plusieurs commandes ne donnent qu’une participation pour le mois. La participation au tirage n’est pas facturée.</p>
              <p>Le serveur choisit un seul gagnant au hasard parmi les participants admissibles. Chaque participant a la même chance, soit une sur le nombre de participants. Sans participant, aucun lot n’est attribué.</p>
              <p>La pièce révèle le résultat déjà enregistré lors de la première visite avec une session authentifiée qui permet d’afficher le résultat. En cas d’interruption, retrouve ton résultat dans ton compte. L’absence du gagnant pendant le mois ne lui fait pas perdre son lot.</p>
              <p>Le gagnant reçoit un bon pour <strong>10 g de fleurs CBD</strong>. Pour recevoir les fleurs avec une commande payée, sélectionne le bon dans « Bon / cadeau », puis « Utiliser » dans le panier. Le bon ne se cumule pas avec un code promo. Les fleurs sont jointes à la commande, dont les conditions de livraison s’affichent au panier.</p>
              <p><Link className={linkClass} href="/profil#tirage-mensuel">Consulter mon tirage et mes gains</Link></p>
            </section>

            <section id="cartes-a-collectionner" className="grid scroll-mt-32 gap-3">
              <h2 className={titleClass}>Cartes à collectionner</h2>
              <p>Les Booster Packs sont réservés aux personnes majeures disposant d’un compte client valide. Les commandes payées donnent des packs par tranche de dépense selon le montant et le plafond affichés dans le compte. Des packs supplémentaires peuvent être accordés selon le badge de fidélité. Le pack de bienvenue est offert une seule fois par compte et contient trois Buddies communs différents.</p>
              <p>Un booster ordinaire s’ouvre une seule fois. Le serveur détermine les trois cartes du pack selon la collection active, comme Hemp Heroes 2026 Collection. L’album distingue les cartes communes, argent, or, épiques et légendaires. Certaines cartes bonus donnent accès aux choix affichés lors de l’ouverture.</p>
              <p>Une page complète débloque la récompense indiquée dans l’album. La page Légendaire ouvre droit à 12 bons d’achat de 50 €, à raison d’un par mois pendant 12 mois, utilisables sur l’ensemble de la boutique, hors frais de port. L’album permet aussi de recycler dix copies identiques éligibles contre l’une des récompenses proposées. Le recyclage consomme les copies sélectionnées. Les modalités de remise, de validité et de cumul des autres bons et cadeaux dépendent de l’avantage affiché.</p>
              <p>Les lots Booster Pack sont personnels, non cessibles et non échangeables contre des espèces. Le règlement Booster Pack du 4 mars 2026 prévoit une remise sous 30 jours maximum, sauf force majeure, et un calendrier mensuel propre aux bons légendaires. Les cartes du jeu du Quartier et les avantages de jeu du Carnet sont décrits dans la section <a className={linkClass} href="#autres-avantages">Autres avantages</a>.</p>
              <p><Link className={linkClass} href="/profil/collection">Ouvrir mon album</Link></p>
            </section>

            <section id="pot-de-la-canopee" className="grid scroll-mt-32 gap-3">
              <h2 className={titleClass}>Pot de la Canopée</h2>
              <p>Le Pot récompense le classement général du Quartier sur la saison annoncée dans l’Arène. Dans la formule saisonnière actuelle, il faut au moins trois duels humains dans la saison ou une fleur achetée et évaluée par un avis validé dans la saison. Le classement tient compte de la dégustation, des duels et du développement de l’entreprise virtuelle. Un profil de jeu permet de participer au dé collectif une fois par semaine, sans achat.</p>
              <p>Le Pot associe un socle de 100 g de fleurs, les reports de la saison précédente, les ajustements éventuels et le bonus calculé sur les grammes de fleurs Concours payés, hors cadeaux et commandes annulées. La moyenne des lancers de la semaine, arrondie à la face la plus proche, fixe le taux appliqué aux grammes de la semaine. Une semaine sans lancer applique le taux de 1 %.</p>
              <ul className="ml-6 list-disc">
                {ARENA_CUSTOMER_REWARD_DICE_RATES.map(rate => <li key={rate.rateBps}>Face {rate.diceResult} · {rate.ratePercent} %</li>)}
              </ul>
              <p>90 % du Pot sont réservés aux places du Top 10. La Fleur Surprise correspond aux 10 % restants, tirés au sort parmi les joueurs éligibles hors Top 10. Les parts ne se cumulent donc pas pour une même saison. Les ex æquo partagent les parts des places qu’ils occupent jusqu’à la dixième. Les gains se calculent en grammes entiers et le décompte définitif intervient après la clôture. Les parts vacantes, les fractions et la Fleur Surprise sans candidat sont reportées à la saison suivante dans la formule actuelle.</p>
              <ul className="ml-6 list-disc">
                {ARENA_CUSTOMER_REWARD_SLOTS.filter(slot => slot.kind === "ranking").map(slot => <li key={slot.code}>{slot.label} · {(slot.shareBps / 100).toLocaleString("fr-FR")} %</li>)}
              </ul>
              <p>Lorsque la saison applique cette formule, la remise du lot seul se demande dans « Mes lots », à 0 €, livraison en France métropolitaine comprise. Les lots des anciennes saisons attribués sous forme de bon restent accessibles dans le panier, avec les conditions de la saison concernée.</p>
              <p><Link className={linkClass} href="/arene?vue=classement">Voir le Pot et le classement dans l’Arène</Link> · <Link className={linkClass} href="/arene/lots">Mes lots de saison</Link></p>
            </section>

            <section id="autres-avantages" className="grid scroll-mt-32 gap-3">
              <h2 className={titleClass}>Autres avantages</h2>
              <p>Les points et badges de <Link className={linkClass} href="/fidelite">fidélité</Link> débloquent les avantages du palier affiché. Les offres actives, dont les éventuels cadeaux, remises ou packs associés aux commandes, sont détaillées dans le compte ou le panier.</p>
              <p>Le <Link className={linkClass} href="/arene/carnet/regular">Carnet de dégustation</Link> publie des avis après vérification et modération. Un avis validé peut donner des points de dégustation et contribuer à l’éligibilité et au rang dans le Pot de la Canopée. En fonction du parcours actif, les avis et commandes admissibles peuvent aussi débloquer des cartes, des packs, des badges ou des crédits du jeu.</p>
              <p>Pour un parcours producteur actif, des avis validés peuvent déverrouiller un bonus en monnaie de jeu. L’achat de toutes les fleurs du parcours ouvre, si l’offre est active, un seul tirage de Buddie par producteur. Les raretés et chances sont indiquées dans le parcours concerné.</p>
              <p>Dans le <Link className={linkClass} href="/arene/placard">Quartier</Link>, les Buddies, équipements, crédits de jeu et récompenses d’activité servent à progresser dans le jeu. Les crédits s’expriment en euros de jeu. Le compte ou le panier indique lorsqu’un avantage donne droit à un produit ou à une remise de boutique.</p>
            </section>

            <section id="historique" className="grid scroll-mt-32 gap-3">
              <h2 className={titleClass}>Historique des règles</h2>
              <details>
                <summary className="cursor-pointer font-semibold">Tirage des avis · jusqu’à la campagne du 1er décembre 2026 incluse</summary>
                <p className="mt-3">La participation mensuelle était automatique après validation d’un avis sur une fleur Regular ou Concours achetée et payée, pour une commande non annulée. L’avis devait être validé avant le 1er du mois à 0 h à Paris. Les avis anciens déjà validés comptaient. Une participation par compte, quelle que soit la note et le nombre d’avis. Le gagnant recevait un bon de 10 g de fleurs CBD à utiliser avec une commande payée, sans cumul avec un code promo.</p>
              </details>
              <p>Le tirage du 1er janvier 2027 inaugure les règles du Tirage mensuel des clients. Les résultats et lots des tirages antérieurs restent acquis sous les règles de leur campagne.</p>
              <p><Link className={linkClass} href="/reglement-jeu-promo/archives/boosters">Consulter le règlement Booster Pack du 4 mars 2026</Link></p>
            </section>
          </div>
        </article>
      </div>
    </section>
  );
}
