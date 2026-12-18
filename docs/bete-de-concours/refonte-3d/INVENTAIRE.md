# Kanab Quest — Refonte 3D, lot de qualification
Base du dépôt : `ef9556cf314f79e5908cdf5e4e3fa33f66db9918`. Ce document est un suivi d'exécution, pas un certificat de livraison.

## Ce qui ne doit pas bouger
Bac en coupe Canvas 2D (`KqBedEcosystem.tsx`, `kq-bed-ecosystem-render.ts`), cartes, carnet, écrans d'illustration et chemins de repli : même représentation et mêmes contrôles. Aucune modification des règles, API, configurations de session, migrations, profils, sauvegardes ni scores. Plusieurs jeux de dés cohabitent : les faces CSS dans la compétition et un rendu facultatif de dés physiques Three ailleurs. Ne jamais en substituer un à l'autre.

## Périmètre actif et état
Chemins relatifs à `src/components/placard` sauf mention contraire.

| Surface | Rendu et ressources | Contrat à préserver | Traitement / reste |
|---|---|---|---|
| Quartier / ferme / façades | `world/VillageCanvas.tsx`, `village-buildings.ts`, `village-surfaces.ts`, géométrie et pigments générés, Fiber à la demande | Position, portes, pivots, pancartes, saison, météo et jour/nuit | Première passe façades, matériaux et lanternes. Sol, mer, végétation et profondeur globale : passe dédiée restante |
| PNJ, animaux et atelier avatar | `world/village-*-art.ts`, `kq-grow-worker-model.ts`, `src/components/contest/chanvrier-workshop-renderer.ts` | Identités et poses, choix persistés, ancres, horaires et continuité des interactions | Inventoriés, pas de refonte d'identité ; comparaison détaillée restante |
| Intérieurs civiques | `world/BuildingRoom.tsx` → `building-isometric-renderer.ts`, `interior-art.ts`, décors et affiches WebP ; banque, personnel, marché, missions, jury, boutique | Stations, navigation, pointeur/clavier, affiche de repli, éclairage, résidents | Inventoriés ; finition par salle et recette restantes |
| Séchoir et stockage | Même renderer, états et meubles alimentés par `interior-rooms.ts` | Équipement posé réellement possédé, états et actions des lots | Inventoriés ; refaire les familles de matériel sans toucher à leur empreinte |
| Arène (hall) | `KqCompetitionHall.tsx` → salle `competition`, plan `interior-art.ts`, granit WebP | Table, tableau, entrées, focus, boutons de secours ; décor de partie illustré inchangé | Lot table/chaises/tableau distinct |
| Dés | `KqGameDie` : cube CSS dans la compétition ; `KqPhysicsDice.tsx` → `kq-dice-table.ts` : Three et textures procédurales, chargement différé | Style et faces conservés, résultat autoritatif, mouvement réduit | Inventoriés ; vérifier les deux chemins, pas de nouvelle physique |
| Bibliothèque et salles historiques | `KqSchoolEncyclopedia` → `KqQuizzShowScene mode=library` → `quizzshow-renderer.ts`, `quizzshow-set.ts` | Recherche directe, ancres ; aucune réouverture d'anciennes inscriptions | Première passe chêne et globe ; test parcours et contrôles historiques restants |
| Entrepôt et équipements de culture | `KqGrowRoomIsometric` → `KqGrowRoomRenderer.ts`, `KqGrowRoomGeometry.ts`, textures procédurales | Cellules, fantôme, pose, orientation, sauvegarde et plan SVG de secours | Première passe matériaux ; preuve de poses à refaire et détails des équipements à traiter |
| Atelier et étagère d'intrants | `KqTrimRoomRenderer.ts`, `KqTrimRoomArt.ts`, `KqCareShelfScene.ts` | Gestes, circulation, familles de produits et stock | Première passe sur matériaux d'étagère. Scène de manucure à traiter |
| FPS d'expérience | `world/InteriorExperience.tsx` et `InteriorCanvas.tsx` | Aucun consommateur actif repéré au commit de base | Hors périmètre de livraison ; le test isolé n'en fait pas une scène jouée |

## Référence artistique et fabrication

Conserver la silhouette, l'échelle et les couleurs bretonnes. Chaux mate, granit à grain court, chêne à fibres longues, ardoise à veinage peu contrasté, métal brut aux reflets diffus, verre de fenêtre moins métallique. La lanterne est une petite ferrure verticale avec vitrage chaud, pas une sphère lumineuse. Ses quatre faces ont la même trame même si ImageGen ne la rend pas cohérente sur le profil ; on ne reproduit ni ses vis ni les détails indétectables à distance. Les noms et les scores viennent de l'interface, pas d'une texture.

- Capture de référence existante : `docs/bete-de-concours/quartier-cartoon/village.webp` (planche jour/nuit d'une itération précédente ; pas la mesure du présent lot).
- Planche ImageGen conservée dans `references/`, hors `public` et hors des imports du jeu. Sans carte de normales synthétique. Le modèle utilisé par l'outil d'image n'a pas été identifié par l'API.
- Blender 4.3.2 : `blender -b -t 2 --python-exit-code 1 -P scripts/art/lanterne-quartier.py -- "$PWD" /tmp/kq-atelier`. Régénère les profils de lanterne et la source .blend. Le navigateur réutilise les sections paramétriques et les fusionne avec les matériaux existants, sans ouvrir de .blend ni downloader un GLB.
- Les pigments de façade conservent leur atlas procédural de 128 px et un nombre borné de familles. Aucun nouveau fichier image au chargement du jeu. Aucun besoin de Draco, Meshopt, KTX2 ou décodeur pour des profils simples et des pigments produits localement ; réévaluer sur les premiers objets complexes.
- Three 0.187.0, Fiber 9.8.1, Next 16.4.6 confirmés dans le fichier verrouillé. Pas de nouveau moteur.

## Recette
- `node scripts/audit-village-3d.mjs --competition` : parcours quartier → arène/bibliothèque (distinct du clic du hall).
- `node scripts/audit-kq-competition.mjs` : vrai hall, sélection, classement, partie à résultat fictif et secours.
- `node scripts/audit-placard-navigation.mjs --building-rooms` et `--building-rooms-night` : recette des salles.
- `audit-culture-room.mjs`, `audit-warehouse-cell-scenarios.mjs`, `audit-warehouse-bed-destination.mjs`, `audit-kq-care-mobile-layout.mjs` : entrepôt, bac et étagère.
- Comparaison Vite locale avec données synthétiques ; le panneau de mesures sépare le débit de ce banc et un chargement réel de production. Aucune validation Safari iPhone physique à déduire du moteur Chromium logiciel.
