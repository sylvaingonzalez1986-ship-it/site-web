# Plante, lumière et conduite — 18 décembre 2026

## Demande

Sylvain demande une reprise complète par des spécialistes explicitement sélectionnés sur `gpt-6.3-astra`, avec audit, corrections, références vidéo, ImageGen et commits pour Léon. Les gestes doivent modifier une structure cohérente : bourgeon axillaire présent avant le geste, débourrement progressif, rameau attaché, inflorescence après développement et phase appropriée. Les conséquences sur la production doivent être compréhensibles et vérifiées. Le bac et la plante restent en 2D.

## Base et autorisation

Base locale `bf22ab27de1afa5cb21c6d278261540baae3811a`, branche publique autorisée `astra/ecosysteme-bac-2026-12-18`, tête publique observée `f4e29edf268f03cc1132a906cd202fcc472213c5`. Le 18 décembre, `master` a été relue à `ef9556cf314f79e5908cdf5e4e3fa33f66db9918`. Vérifier de nouveau avant publication. Le mandat couvre réalisation et commits, avec publication sur cette branche déjà autorisée ; aucune application de migration, réinitialisation de comptes ou mise en production dans ce lot.

## Constats de départ

- `kq-four-study.ts` pilote seulement une maquette locale ; les deux départs après coupe partagent une même attache et ne représentent pas des bourgeons préexistants complets.
- Le bac jouable ne fournit pas les drapeaux `visual*Trial`. Ses gestes de conduite expérimentaux sont des états React sans persistance serveur.
- Le serveur calcule déjà les conséquences du bac, des incidents et du matériel, mais ne connaît pas la géométrie des feuilles/branches de cette maquette.
- Le détail de récolte peut perdre la décomposition des pertes du matériel ; un profil de bac incohérent peut être accepté à la reprise.

## Acceptation

| ID | Résultat requis | Preuve attendue |
| --- | --- | --- |
| B1 | Nœuds et bourgeons stables avant toute coupe ; connexions parents/enfants conservées sous palissage. | Tests géométriques avant/après, captures identiques données. |
| B2 | Palisser peut éclairer et réveiller un latéral sans sectionner l'apex ; pas de tige/fleur créée instantanément. | Témoin et scénario progressif à horloge identique. |
| B3 | Effeuiller retire une feuille, pas son bourgeon ; la lumière gagnée est confrontée à la captation perdue. | Retrait partiel/total, ombre/lumière, invariants de budget. |
| B4 | Taille et suppression d'un latéral retirent uniquement les organes concernés, avec coût et récupération graduelle. | Descendance, perte d'inflorescences, sauvegarde et reprise. |
| B5 | Développement végétatif, mise en fleur et grossissement distincts ; formation des fleurs sur des sites attachés, jamais sur feuilles ou axes supprimés. | Tests de phase, chronologie et rendu rapproché. |
| B6 | Un moteur pur commun est utilisé par la maquette et l'intégration de conduite. | Imports et tests d'intégration, absence de seconde règle divergente. |
| B7 | Commandes de conduite validées côté serveur, liées au compte/culture/zone, persistées, bornées et protégées contre doubles requêtes/conflits. | Route, RPC locale, CAS, reprise et permissions. |
| B8 | Développement dérivé d'une horloge fixe avec rattrapage ; l'ouverture et les requêtes répétées ne donnent aucun gain. | Temps court/long, reconnexion, replay, limites de phase. |
| B9 | Effets de production distincts et bornés, appliqués une seule fois ; comparaison avec témoin de même âge/conditions. | Récolte, sérialisation, panne et séchage, pas de bonus chimique automatique. |
| B10 | Gestes accessibles dans la culture jouable, aperçu explicite des pertes et de la lumière, états attente/erreur/conflit. | Fixture du vrai composant, tactile/clavier, 320 px et bureau. |
| B11 | Sources primaires et vidéos identifiées ; référence ImageGen originale, sans image scientifique présentée comme une mesure. | Dossier de provenance, image inspectée, code procédural léger. |
| B12 | Livrable commité, vérifications reliées aux fichiers exacts, instructions de reprise pour Léon. | TypeScript/lint/tests ciblés, manifestes, Git propre, publication vérifiée. |

## Limites annoncées

Simulation de jeu inspirée de la botanique, non modèle agronomique validé. Les coefficients d'exposition, croissance, blessures et production sont des réglages de jeu. Aucun taux de cannabinoïdes, de terpènes ou de flavonoïdes ne peut être déduit de la couleur, de la taille ou de l'éclairage d'une fleur. La lumière 2D, le spectre, les réserves nocturnes et la signalisation hormonale restent des approximations explicites. Les cultures historiques et les duels conservent leurs contrats. Tout reste destiné à la revue de Léon avant déploiement.
