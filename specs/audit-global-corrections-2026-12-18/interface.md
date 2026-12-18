# Parcours et commandes du Quartier

Lot du 18 décembre 2026 sur la base `caf1218`. Recette locale sur profil fictif et données en mémoire. Aucun changement de prix, de simulation, de sauvegarde ou de validation serveur.

## Changements

- **F16.** Le village et le menu indiquent Entrepôt. L’École annonce l’Encyclopédie. La Table de dés de l’Arène et le Jury des récoltes disposent de repères différents. Le Jury ne cible aucun bâtiment, y compris si un autre était sélectionné. La parcelle historique `arena` reste celle de l’Encyclopédie. La destination `competition` cible `collection`. L’Arène intégrée conserve son titre de chapitre et le retour global du Quartier. Le bouton local de l’Entrepôt garde ses conditions de blocage pendant les travaux. L’ouverture depuis un bâtiment, un lien ou le menu conserve le point de retour du clavier.
- **F17 et F18.** Ferme, Table et Carnet sélectionnent une fiche unique. Son bouton lance le parcours. La Ferme est sélectionnée par défaut. La preuve courte de Loïc précède la prochaine consigne. Les fiches, la démonstration et la reprise de partie restent disponibles.
- **F19 et F23.** Les commandes de chaque lot reprennent le libellé visible, la variété, la référence et, dans le registre, le numéro de ligne. Deux lignes restent distinguables même avec le même préfixe. Les unités figurent dans les définitions. Les lignes Rangement et Surplus sont distinctes. Les archives de l’École restent accessibles dans un volet secondaire. Le panneau de l’activité et le bilan du Quartier sont des sections dans le contenu principal du site.
- **F20.** La taille des compagnes dépend de la biomasse et l’arrosage en pot du niveau d’eau. Les seuils figurent au geste. La conduite prévient du risque de perte de récolte si le retrait de feuilles fait passer la lumière captée de positive à nulle. L’annulation vide la sélection sans envoyer de geste.
- **F24.** La recette de Loïc distingue présentation du devis, lecture humaine et confirmation du semis. « Main légère » reste limité à la reprise des anciens contrats.

## Vérifications

Chromium headless 158.0.8127.0 sur Linux, Vite et Puppeteer. WebGL désactivé pour la navigation et la post-récolte. Le test vérifie l’identifiant envoyé à la scène et la navigation de secours. Il ne valide ni le rendu du surlignage 3D ni la fluidité.

- `node scripts/audit-placard-journey-continuity.mjs --loic --loic-invite-mobile` avec Chromium lancé avec `--disable-webgl`. En 320 × 568, les trois commandes de parcours commencent à 142 px. En 568 × 320, elles commencent à 150 px, contre 224, 410 et 597 px pour les anciens boutons de lancement. Hauteur de 44 px et centre atteignable sur les cinq formats, dont 390 × 844, 844 × 390 et 1440 × 900. Détails au clavier avec caractères à 150 %. En 320 et 1440 px, retour du focus après le volet d’archives, la sortie de l’École, l’Encyclopédie et le lien de l’Arène. Aucun POST de partie.
- `KQ_LOIC_CYCLE=1 node scripts/audit-placard-journey-continuity.mjs --postharvest-chain` avec le même repli. En 320 × 710, 390 × 844 et 1280 × 900, le refus sur 120 g pour 100 g libres annonce les 20 g excédentaires et le maintien du lot entier. Après libération de place, double activation contrôlée, preuve visible sans défilement à 100 et 150 %, même lot jusqu’au Commerce et au retour, aucune vente, trésorerie identique.
- `node scripts/audit-kq-plant-care.mjs --last-leaf` avec les formats mobiles précédents et 1250 × 940. Rejeu du journal de la plante, retrait de l’avant-dernière feuille, palissage, avertissement de la dernière feuille et annulation par Tab puis Entrée. Un seul retrait envoyé, retour à la liste puis au bouton Conduire.
- 67 tests Vitest réussis sur six fichiers avec deux workers, dont biomasse 34/35, eau 64/65 et absente, sénescence, lots homonymes, inventaire incomplet, observations de Loïc, village et simulation botanique.
- Contrôle complémentaire axe-core 4.14.1 sur copie locale de la recette avec le conteneur principal de `src/app/layout.tsx`. Plus d’alerte sur les listes de définitions aux deux états du Séchoir. Aucune alerte sur les deux ouvertures du guide en 320 et 568 px. Les mesures de contraste simulées par axe prennent le fond abricot derrière la feuille imprimée. La correction du repère principal du Commerce est portée par le lot économie.

### Retour au clavier et niveaux de titres

Au Stockage, « Plan du stockage » suivait le titre de chapitre de niveau 2 avec un niveau 4. Le plan est désormais de niveau 3 et la case de niveau 4. Les trois contrôles axe-core au Stockage ne relèvent plus de saut de niveau. Le Séchoir conserve sa hiérarchie distincte.

Au Commerce en 320 × 710, « Retour aux lots » était entièrement visible à l’ouverture. Après centrage de la fiche du lot puis Maj+Tab depuis « Préparer ma récolte », seuls 7,8 des 44 px restaient visibles sous l’en-tête fixe. La commande avait le focus mais son centre était masqué. Le panneau se recale maintenant juste assez pour dégager la commande lorsqu’elle reçoit le focus clavier. Les 44 px et le contour sont visibles, avec 5,8 px entre le bouton et l’en-tête. Le contrôle `target-size` est passé dans cet état. La recette post-récolte vérifie le focus, le dégagement et le point central. Les deux suites de navigation post-récolte et de récoltes en entrepôt totalisent 39 tests réussis.

Les essais restent automatisés. Safari sur iPhone, appareil Android réel, lecteur d’écran, compréhension humaine et arbre accessible de production restent à vérifier.
