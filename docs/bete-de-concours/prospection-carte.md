# Carte de prospection

Les 17 destinations se choisissent sur une seule carte, en Commerce comme
dans Personnel. Les repères nominatifs utilisent les mêmes coordonnées
que le suivi des tournées. Là où des villes sont proches, le panneau est
décalé et relié à son point. La carte défile horizontalement au toucher,
aux flèches du clavier ou avec les deux boutons latéraux. Les tarifs et
conditions de réservation restent inchangés.

Le marché local, les frais détaillés et le déroulé sont repliés par défaut.
Le prix total, le nombre de rendez-vous, l’hôtel si nécessaire et le bouton
de réservation restent visibles. Aucune migration de données.

## Illustrations

- `public/placard/ui/prospection-mer.webp` : fond papier maritime et
  petites voiles, ImageGen le 4 décembre 2026. Décor seul, sans labels,
  contours ni emplacements générés.
- `public/placard/ui/prospection-tournee.webp` : fourgonnette bretonne
  détourée, ImageGen le 4 décembre 2026. Décor de la destination choisie.
- Contours de Bretagne et références géographiques : jeu de données et
  attribution existants (IGN, ODbL). Les régions voisines sont dessinées
  schématiquement, pas adaptées à la navigation réelle.

## Recette reproductible

```sh
node scripts/audit-placard-staff-ui.mjs --commerce-prospecting
node scripts/audit-placard-staff-ui.mjs --prospecting-only
```

## Planificateur de tournée

Les boutons 1/2/3 modifient le nombre de rendez-vous. La jauge d’enveloppe
est un repère local (250 € par défaut, au maximum la trésorerie disponible
et 500 €, borne d’affichage de la jauge), pas un paiement ni un paramètre
de la commande serveur. Le prix exact emploie toujours le devis existant.
Si l’enveloppe est trop courte, le planificateur propose d’abord un hôtel
moins cher avec le même nombre de rendez-vous, puis moins de rendez-vous,
puis une ville plus proche. Un autre projet de tournée n’est jamais appliqué
sans appui ; aucun débit jusqu’à la confirmation habituelle.

La frise reprend l’ordre des étapes réellement planifiées, pause incluse.
Elle affiche les chances par rendez-vous, pas la probabilité garantie d’un
contrat. Le choix d’hôtel disparaît si la tournée ne comporte aucune nuit.
Si seul le retour est prévu après la nuit, les hôtels supérieurs ne
procurent aucun bonus. Les horaires détaillés se déplient sur demande.

`public/placard/ui/prospection-hotels.webp` : planche des trois hôtels
fictifs, créée avec ImageGen le 4 décembre 2026 ; les libellés, prix, états
sélectionnés et pourcentages restent de vrais textes HTML.
