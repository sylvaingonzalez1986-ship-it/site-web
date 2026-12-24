# Bac vivant V3 — laboratoire privé

## Limites du modèle
Les quantités sont des **points de jeu**, non des masses ou des doses agronomiques. Le solde historique
V2 distingue réserve disponible/lente, plant, export, cumul de prélèvements des compagnes et N immobilisé.
Les entrées V2 comprennent déjà des recyclages internes : ce ne sont pas uniquement des achats. Une
égalité comptable n'est pas une analyse de tissu ni une preuve que chaque compartiment biologique est
suivi. Les racines, le stockage/réemploi en réserve des tissus récoltés, et le retour P/K/Mg par les
compagnes ne disposent pas encore d'une provenance minérale indépendante. Ne pas les créditer par défaut.

## V3
- Paillage : recette canonique de deux matériaux, 25/50/75 % pour un total de 100 %. Devis basé sur la
  surface réelle, achats d'unités entières, fraction restante en stock. Une couche unique; appoint
  d'une couche mélangée non disponible. L'illustration conserve le matériau principal.
- Compagnes : conserver en vie, couper et laisser dans le bac, couper et sortir, retirer. Les pots
  indépendants ne participent pas aux réserves. Les nouveaux ordres explicites suivent le N organique
  identifié, sans assigner de contenu à une ancienne biomasse; les anciennes commandes restent valides.
- Résidus de la culture : **pilote privé**, migration sans activation. L'inscription interne
  `kq_bed_recycling_v3_enroll` exige une zone au repos et sans apport en attente. Un reçu lors du
  transfert au séchoir n'est possible que pour une nouvelle culture admissible, hors pilote Mg historique.
  Le serveur calcule une fraction nominale des éléments déjà débités, sans inventer des points.
  Retirer définitivement les résidus ne les ajoute pas au stock réutilisable générique du pilote.
  Garder les résidus ouvre six contrôles progressifs de jeu; un contrôle nécessitant eau/air favorables
  peut ne rien restituer. L'ancien indicateur grossier de recyclage ne crée pas un second crédit.
- Le retour débite la destination export du grand livre et augmente le disponible. Ni achat ni entrée
  nouvelle. Les reçus privés sont verrouillés et uniques par cycle. La projection et le règlement
  utilisent le même plan pur, la suppression d'une couche scelle d'abord les échéances admissibles
  et respecte les ouvertures de bilan racinaire. Aucun calcul rétroactif des tissus.
- Le panneau Nutrition indique les quantités encore à traiter (sous-compte des sorties), le cumul
  revenu, et le prochain contrôle, sans le présenter comme garanti. Les anciens bacs conservent leurs
  affichages et règles.

La recette complète, les témoins et les CSV sont livrés séparément avec le laboratoire V3.
Aucun déploiement, accès à un compte réel ni activation globale ne fait partie de cette modification.
