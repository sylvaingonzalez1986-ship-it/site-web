# Mon commerce · scène marchande V7

Les six postes du décor V4 sont de vrais objets sélectionnables, pas des pastilles numérotées. La scène de vente utilise une émission dorée par groupe de matériaux de l'objet ; survol, focus et activation sont raccordés à l'étiquette HTML. Les matériaux retrouvent leurs valeurs d'origine lorsque le focus quitte l'objet. La scène conserve le rendu à la demande ; la rotation de 45° par pas et le niveau de zoom sont propres au commerce. Les accès texte restent visibles en cas de perte du contexte WebGL, y compris les six destinations sur un écran étroit.

## Provenance des secours

Les six images `public/placard/building-rooms/market-*.webp` (hors ancien `market-night.webp`) proviennent **des captures du véritable prototype V5/V7 validé**, et non de nouveaux visuels inventés. Version source du Site privé Kanab Quest · Mon commerce 3D `d14b7a15753ada9dce414a0f4386a494735b949d`, répertoire `dist/room-fallback-0.png` à `dist/room-fallback-5.png`, ordre `Accueil`, `Prospection`, `Boutique`, `Studio`, `Collections`, `Communication` établi dans son `dist/fallback.js`. Conversion WebP qualité 90, sans ajout ni retrait visuel. Ces captures sont de jour ; le fallback porte explicitement cette mention, même si la partie se trouve de nuit. La vraie scène reste soumise au calendrier et à l'occupation jour/nuit du jeu.

## Recette

- `vitest run src/components/placard/world/interior-rooms.test.ts src/components/placard/world/interior-visuals.test.ts src/components/placard/world/building-room-activity.test.ts` : routes et isolations de matériaux, lecture de la géométrie par raycasting Three.js sans WebGL, 6/6 silhouettes accessibles à la projection par défaut, tour complet du cadrage et zoom.
- `node scripts/art/audit-commerce-room.mjs` : recette interactive à rejouer sur Chromium opérationnel, via le composant `BuildingRoom` réel, sans session joueur. Les quatre dimensions 320×568, 390×844, 844×390 et 1440×1000, sélection directe et repli illustré sont définis dans cette recette. Limite de ce poste de travail : le lanceur Chromium présent ne dispose pas de son binaire, téléchargement officiel bloqué. Cette recette navigateur n'est pas déclarée réussie. Le précédent prototype privé avait été vérifié séparément ; cette preuve ne se substitue pas au test navigateur du jeu intégré.
