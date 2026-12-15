# Basilic : premier effet ciblé candidat

**Scénario fictif uniquement :** la recette injecte explicitement un plan d’arrivée de puceron vert du pêcher après les trois migrations candidates. Aucun semis normal n’écrit ce plan, même en présence de l’ancien paramètre expérimental. Un semis déjà enregistré ne change pas. Le joueur ne voit ni la graine ni son tirage futur.

## Conditions et portée

- Seul un scénario explicitement typé puceron vert du pêcher reçoit cet effet. Les tirages `APHIDS` restent indéterminés et gardent leurs règles et le catalogue PBI. Aucun taux d’arrivée intérieur ou plein air n’est déduit d’un essai sur poivron.
- Au moment de cette arrivée, la base garde un seul relevé. Un basilic doit déjà être installé dans la bonne zone, vivant, en croissance ou en fleurs, et avoir au moins 30 points de biomasse, avec une réserve mesurée dans la plage retenue. Un plant localisé en bac utilise la couche de ses racines ; un pot garde sa réserve propre. L’historique non exploitable donne « pas de protection », jamais un effet déduit du bac d’aujourd’hui.
- La prévention existante garde la priorité. Puis un seul tirage distinct, 15 % chez les cas éligibles, coefficient fictif. Ni protection de la propagation, ni soin, ni dégâts effacés. En cas d’effet, le journal du bac reçoit une ligne lors du règlement confirmé. La date est la frontière de simulation de l’arrivée, sans faux relevé de faune ou d’humidité joint.
- Une intervention déjà programmée dans l’arrosage est rattrapée avant la lecture d’arrivée ; les changements natifs et les commandes de compagnes préservent les faits disponibles avant d’avancer leurs curseurs. Rollback et écritures concurrentes sont couverts sur PostgreSQL natif en base isolée ; aucune activation sur une partie réelle n’en découle.

## Rejouer

```sh
node_modules/.bin/vitest run src/lib/supabase/kq-living-beds.test.ts src/lib/kanab-quest-incident-schedule.test.ts src/lib/kanab-quest-incidents.test.ts src/lib/kq-bed-timeline-reading.test.ts
npm run check:supabase-grants
```

Argument de conception : [Ben Issa et al.](https://doi.org/10.1111/eea.12473) ont mesuré des effets avec basilic vivant, puceron vert du pêcher et poivron dans un autre système. Le résultat ne mesure ni l’efficacité sur chanvre, ni un taux de 15 %. Le jeu retient uniquement une transposition préventive. Thym, autres pucerons et autres ravageurs ne reçoivent aucun effet. L’alysson, l’œillet d’Inde et leurs auxiliaires restent des lots distincts.

Recette du journal sur le vrai Canvas avec reçu fictif : `CHROME_PATH=/chemin/chromium node scripts/audit-kq-bed-warehouse-immersion.mjs --basil-receipt`. Vérifiée à 320×640, 390×844 et 844×390. Aucun accès aux données en ligne et aucune écriture du navigateur.

## PostgreSQL natif isolé

La recette existante peut utiliser PostgreSQL 17 plutôt que PGlite. Démarrer un serveur de test jetable sur `127.0.0.1:55439`, avec le compte local `postgres` et le répertoire `output/placard-reliability/postgres/data` sous la racine du dépôt. Le harnais refuse un autre serveur/répertoire et supprime sa propre base aléatoire après exécution. Ne jamais diriger cette recette vers une base partagée.

```sh
TZ=UTC KQ_TEST_POSTGRES_NATIVE=1 KQ_TEST_POSTGRES_CLIENT=/chemin/local/postgres/src/index.js \
  node_modules/.bin/vitest run src/lib/supabase/kq-living-beds.test.ts
```

La commande d’achat et la taille sont rejouées sur une seconde connexion. Le règlement est d’abord annulé par une transaction de test : aucune ligne du journal ni nouvelle révision ne subsiste. Deux sessions distinctes règlent ensuite le même événement ; la seconde attend réellement le verrou de la première et doit refuser le reçu obsolète, avec un seul événement visible.

**Résultat du 15 décembre :** 52/52 sur PostgreSQL 17.12, dont l’achat et la taille simultanés (un seul prix et un seul apport de matière), l’annulation du règlement sans trace et le règlement concurrent avec attente confirmée, une seule validation et une seule ligne au journal. 43/43 sur le calendrier des incidents, le moteur et le journal ; typage, ESLint et contrôle des accès réussis. Reçu fictif relu sur le Canvas Chromium à 320×640, 390×844 et 844×390. Pas d’iPhone physique, aucune mise en ligne.
