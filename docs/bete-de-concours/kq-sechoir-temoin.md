# Séchoir : le coût du temps d’attente · 12 décembre 2026

**Décision à prendre avant de modifier les règles : faut-il affecter ce salarié ailleurs pendant le séchage ?** Le circuit dédié ci-dessous ne finance pas trois paies avec le nouveau rythme. Ce résultat porte sur la trésorerie du jeu, pas sur la marge comptable ni sur la viabilité de toutes les exploitations.

## Rejouer sans réseau

Depuis la racine, dépendances installées :

```sh
node_modules/.bin/vitest run --maxWorkers=1 src/lib/kanab-quest-staff-production.test.ts src/lib/kq-drying-live-loss.test.ts src/lib/kq-dryer-airflow.test.ts src/lib/kanab-quest-drying-climate.test.ts
```

Le bloc « Séchoir · témoin de trésorerie et de masse » fixe le départ au 2 novembre 2026 à 08:00 UTC, horloge standard, sans tirage. Les essais exécutent les modules TypeScript, pas de requête à la base de données. Le test d’exposition manuelle porte sur la masse, pas sur les ventes d’une seconde entreprise.

## Même ferme, une seule différence

Maël en CDI 35 h, 5 m² équipés, circuit automatique fleurs 7 h par jour ouvré, 10 000 € du jeu, plafond quotidien 1 000 €, réserve nulle. Séchoir : brassage actif, pas de chauffage. Consultation chaque jour, paie de 2 743,65 € toutes les 30 journées. Vente encaissée moins TVA, coûts de production et **paies effectivement réglées**. Ni stock final valorisé, ni investissement initial à racheter, ni autre revenu. Une trajectoire déterministe par règle.

- V3 : pas de consigne enregistrée. Pour 875 g sur 2 000 g, 360 minutes de base, soit 1,5 jour de jeu.
- V5 : consigne de jeu enregistrée à 18 °C. Pour cette même charge, 3 840 minutes de base, soit 16 jours. C’est la présence du réglage qui change la règle, pas une hausse de température.

| Règle | Jour | Cycles lancés | Récoltés | Équivalent vendu | Trésorerie |
|---|---:|---:|---:|---:|---:|
| V3 | 30 | 4 | 3 500 g | 2 625 g | 9 689,47 € |
| V5 | 30 | 2 | 1 750 g | 875 g | 7 860,66 € |
| V3 | 90 | 13 | 10 500 g | 9 625 g | 11 207,34 € |
| V5 | 90 | 5 | 3 500 g | 2 625 g | 3 892,07 € |

Le circuit réserve de la capacité pour la culture suivante : 875 g en séchage + 1 250 g potentiels dépassent les 2 000 g disponibles. L’équipe attend, mais les salaires courent. À J90 en V5, les ventes nettes de TVA moins les coûts de production dégagent 2 123,02 € avant 8 230,95 € de paies. Il manque 6 107,93 € pour retrouver la trésorerie initiale. La comparaison dans le Séchoir isole le réglage à charge et équipement identiques ; ce n’est ni un engagement de livraison ni un bilan de l’exploitation.

**Reprise conditionnelle.** À 0 € avec 500 g commerciaux déjà prêts, une heure de culture ne lance rien. Un créneau de vente de deux heures libère de quoi financer le cycle suivant, puis une heure de culture le lance une seule fois. Le test vérifie l’effet d’un second passage à la même heure. Ce n’est pas une solution pour un compte sans stock ni une garantie de financer la prochaine paie.

## Manuel et Personnel : quel climat compte ?

À la récolte de l’équipe, le Séchoir enregistre le climat, la charge des lots de l’équipe et la capacité globale. Durée et effet qualité sont fixés pour ce lot. Un lot historique sans climat conserve son délai fixe. En manuel, les zones du support et l’exposition interviennent aussi dans la perte de masse. Le test utilise deux demi-périodes d’exposition égales ; aucune commande de déplacement en salle verrouillée n’est supposée possible.

| Situation V5, lot brut de 875 g | Perte manuelle projetée | Masse de l’équipe à l’entrée du trim | Durée équipe |
|---|---:|---:|---:|
| Brassage couvrant le support | 0 g | 875 g | 16 j |
| Brassage trop éloigné | 133 g | 875 g | 16 j |
| Brassage coupé | 133 g | 875 g | 17,5 j |
| Brassage éloigné puis couvrant à mi-parcours | 66,5 g | 875 g | 16 j |

Le changement de pièce injecté dans un instantané ultérieur ne réécrit pas le lot engagé. Le test vérifie aussi le passage V3 vers V5 pendant l’attente. **Pas de journal supplémentaire recommandé pour l’instant** : le climat initial suffit à expliquer le calcul de l’équipe. Si l’on décide un jour d’appliquer des pertes spatiales à ce circuit, tester d’abord le suivi d’exposition par lot et l’absence de double pénalité. Aucun coefficient, échéance ni stock réel modifié ici.
