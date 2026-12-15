# Réserve commune : première phase d’installation

## Règle jouable

Pendant les 12 premiers jours de jeu après une **nouvelle** plantation, une compagne en bac puise dans la même réserve que la culture. Un pot garde sa réserve et son geste d’arrosage distincts. Un retrait termine la demande à sa date réelle ; relire la fiche ne consomme rien. Aucun rattrapage n’invente la demande de plantations antérieures à la migration.

- Le paramètre de jeu vaut la moitié du débit fictif de la même plante en pot, divisé par la surface du bac. Par exemple, le thym demande 1 point d’indice par jour de jeu sur 1 m². Ce ne sont ni des litres ni une mesure de transpiration. La culture est déjà incluse dans la courbe de dessèchement de départ ; seul le prélèvement supplémentaire est pris en compte.
- La commande qui réussit inscrit une fenêtre datée sous le verrou propriétaire existant. Les fenêtres sont indexées par bac et date de fin. Le retrait réduit la fenêtre mais ne réécrit pas le passé. Plantation et retrait n’avancent pas la date du dernier apport ; la même source est lue par Soins et la coupe. Le calcul conserve l’ordre du remplissage et du changement de phase. La fenêtre traverse les visites sans écriture au rendu.
- En culture, le prélèvement est borné par le plancher historique de la réserve. L’olla conserve sa propre progression calendaire et le nouveau calcul découpe avant/après la fin de la diffusion. Au repos, le modèle conserve les pas existants de 36 h et reprend les fractions par cumul de points entiers entre vrais apports ; il n’invente pas de fraction dans une couche affichée arrondie.
- La première version ne simule ni les variations de transpiration à maturité, ni des puits racinaires par couche. Les fenêtres échues restent consultables techniquement tant que le bac existe ; l’index limite la lecture à la période pertinente, mais la compaction d’un historique très dense reste à mesurer avant activation large. Aucun effet de santé, d’arôme, de récolte ou de marché n’est ajouté indépendamment de la courbe d’eau.

## Rejouer

```sh
node_modules/.bin/vitest run src/lib/supabase/kq-living-beds.test.ts
npm run check:supabase-grants
CHROME_PATH=/chemin/vers/chromium node scripts/audit-kq-bed-warehouse-immersion.mjs --companions
```

Même suite SQL en PostgreSQL natif avec l’isolat indiqué dans [la recette basilic](recette-basilic.md). Les témoins utilisent des réserves fractionnaires : culture seule, thym en bac, thym en pot et retrait après un jour, puis arrosage par la vraie commande serveur, changement de phase et retour tardif au repos. Deux connexions refont la même plantation ; la fenêtre et le reçu restent uniques. Les captures Chromium utilisent des données fictives et vérifient la présentation du choix et du devis, pas la persistance serveur. Pas d’iPhone physique. Pas de production.

Résultats de la première recette : 54/54 sous PGlite. Sur le cas témoin de 1 m², le thym en bac retire 1 point après un jour, 2 après deux jours sans geste ; le pot donne le même résultat que le témoin sans compagne. L’arrosage remet la réserve à la consigne à sa date, sans déduire une seconde fois la veille. Trois pas au repos donnent la même humidité en une reprise ou après une lecture intermédiaire ; l’écart cumulé est de 4 points entiers pour le thym. Choix bac/pot et devis annulé sans écriture sur Chromium tactile émulé à 320×640, 390×844 et 844×390.
