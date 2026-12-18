# Kanab Quest · La plante dans la coupe 2D
Vue d'essai : ouvrir la coupe, puis **Conduire**. Les trois outils ont des cibles distinctes. Les cercles permettent de toucher la plante ; la liste permet la même action sans précision tactile. Choisir ne coupe rien : « Couper » ou « Attacher » confirme le geste.

- **Feuille** : retire le groupe foliaire sélectionné sans créer de départ ni couper le rameau. Le dessin du rameau reste en place.
- **Tuteur** : planter le support d'un côté, puis attacher un rameau du même côté. La base du pied ne bouge pas. Le tuteur est dessiné dans le bac et le nœud d'attache est visible.
- **Pointe** : la pointe disparaît et la coupe reste visible. Deux pousses latérales apparaissent dans le scénario de reprise puis s'allongent aux deux relevés fictifs suivants. Le témoin avance le temps fictif de la scène, pas celui d'une partie enregistrée.
- Le bac, le paillage et les racines restent gérés par leur rendu distinct. L'essai garde la plante éditable avec ses feuilles dessinées en Canvas ; il ne substitue pas un nouveau modèle 3D ni une image artificielle de gameplay.

L'étirement est une progression visuelle liée à l'état de croissance transmis au moteur du bac. Aucun geste du témoin n'écrit de partie, de coût, de rendement ni de donnée SQL. Contrôle du navigateur en Chromium tactile 320×640, 390×844, 844×390 par le vrai composant ; pas de Safari iPhone physique. Pas de publication. Les interactions d'essai sont absentes du composant normal si l'option `visualTrainingTrial` n'est pas passée.

**À brancher avant production :** état persistant par zone et par cycle, droits de jeu et coût à valider côté serveur, progression et reprise dépendantes des relevés confirmés, et retour après rechargement. Le contrôle CSS leave/return de la coupe ne suffit pas pour garantir la persistance d'une vraie intervention.

Reconstruction du code : base Git `ef9556c`, appliquer le correctif intégral du candidat privé Bac `c0b919f`, puis le patch de la conduite `a396607`, enfin le patch visuel joint à ce dossier. `CHROME_PATH=… node scripts/audit-kq-bed-training.mjs` ; générer l'essai autonome par `node scripts/bundle-kq-bed-training.mjs`. Deux alertes ESLint de pureté de l'ancien composant, autour des lectures d'horloge, préexistaient dans la base privée.
