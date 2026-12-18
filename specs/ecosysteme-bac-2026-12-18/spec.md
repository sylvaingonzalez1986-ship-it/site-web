# Écosystème persistant du bac

## Mandat

Le 18 décembre 2026, Sylvain demande de réaliser ici les corrections de l'audit du 17 décembre, avec GPT-6.3 Astra, pour que Léon récupère ensuite le code sans devoir utiliser ce modèle. La source privée est le commit `3fe18569eea0bb8bc97818ce341f6760fd8dd145`, complété par le paquet Astra déjà vérifié, restauré au commit `280650108559b00434ae836e7bddc203d5d4571a`.

Après la préparation privée, Sylvain a explicitement demandé « Met en public ». La publication de la branche `astra/ecosysteme-bac-2026-12-18` sur le dépôt public est autorisée. Les migrations de test et preuves restent locales ; aucune fusion dans `master` ni migration de production n'est demandée. Le déploiement Vercel automatique de cette branche est désactivé. La reprise par Léon doit préserver les évolutions de sa copie depuis l'export.

## Résultats attendus

- R1 — Chaque livraison d'azote consommée est comptabilisée exactement une fois, y compris plusieurs doses entre relevés, les deux ordres base/Mg et le rejeu d'une commande.
- R2 — Une action sur un habitant conserve l'état projeté complet du bac à l'instant de l'action, notamment les mycorhizes.
- R3 — N/P/K/Mg disponibles et réserves lentes persistent entre relevés et cultures. Les historiques sont distincts du disponible ; un semis ne crée pas un nouveau stock.
- R4 — Les anciennes capacités sur plusieurs cultures sont représentées par une préallocation finie à l'ouverture, avec transferts explicitement débités. Les réamendements payés constituent des entrées identifiées.
- R5 — Paillis, apports organiques et litière alimentent les ressources alimentaires appropriées ; leur transformation dépend de l'état du milieu. Les voies soluble et organique restent distinctes.
- R6 — Les champignons et la faune disposent d'un budget alimentaire fini. Croissance, entretien, consommation, dormance, morts et déjections ont une destination explicite dans le bilan de carbone de jeu.
- R7 — Les mycorhizes dépendent du carbone de l'hôte. Un éventuel transfert P prélève une réserve existante et ne crée pas une nouvelle demande artificielle.
- R8 — Les auxiliaires consomment une ressource de proies persistante, avec déclins possibles. Les effets des compagnes restent ceux effectivement déclenchés par le jeu.
- R9 — La projection directe et le calcul par tranches suivent le même calendrier d'actions. Les duplications de commandes ne doublent ni les consommations ni les apports.
- R10 — La coupe reste en 2D et permet de consulter les états calculés sans afficher une mesure manquante comme zéro. La maquette de taille demeure isolée.
- R11 — Publication de la branche autorisée par Sylvain, commits importables, fichiers vérifiables, résultats des contrôles et limites exactes. Aucun secret ou état de production n'est inclus ; `master` reste inchangée.

## Unités et limites de conception

Les coefficients sont des paramètres de jeu, non des doses agricoles. Le carbone organique et les nutriments minéraux ont des bilans distincts. La version minimale suit le carbone de la biomasse ; elle ne prétend pas simuler toute la stœchiométrie N/P/K/Mg des microbes et des animaux. Les échanges d'accès au phosphore mycorhizien utilisent une réserve minérale finie.

La réserve historique R n'est pas une mesure de masse. Sa conversion est déclarée et appliquée une seule fois. La migration des parties actives doit prendre en compte leurs prélèvements et restitutions déjà enregistrés. La présence d'un indicateur à l'écran n'est pas une preuve d'effet sur la récolte.

## Critères observables

Deux doses de base donnent deux crédits ; base puis Mg conserve N. Un déplacement à heure constante conserve la mycorhize. P/K libérés avant le premier relevé restent mobilisables sur les nouveaux états suivis. Plusieurs cultures épuisent une réserve finie. Un apport organique compatible nourrit le circuit sans double crédit minéral. Le jeûne et les mauvaises conditions peuvent conduire au déclin ; les morts transfèrent leur carbone. La mycorhize ne transfère aucun P inexistant. Les deux modes temporels convergent sur les scénarios définis. Les anciennes sauvegardes se lisent sans données inventées.
