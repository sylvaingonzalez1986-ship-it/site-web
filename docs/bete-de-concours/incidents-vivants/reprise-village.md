# Reprise du village et enquêtes de culture
Le Quartier conserve son raccourci de reprise et son panneau d’objectif. Le guide de Loïc conserve l’entrée de début de partie. Le stock exposé et la dette échue gardent leur priorité ; des signes actifs à examiner passent devant une attente ou une activité de routine. Le raccourci cible le lot concerné dans l’onglet Santé et ne lance pas l’inspection ni un soin. Les enquêtes sont accessibles pendant l’attente des dés. Si une culture attend et qu’un lot séparé est prêt, le résumé propose le prochain geste possible (vente, trim ou jury) et garde l’échéance de culture disponible dans le détail. Missions et QuizzShow restent facultatifs.

Le résumé de culture est issu de l’état canonique du compte, après rattrapage normal du jeu. Il n’expose que le type d’action, le lot et, pour une attente, son échéance. Il ne révèle ni le diagnostic ni le bon intrant. En cas d’échec de la lecture facultative, la reprise habituelle reste disponible. Les incidents résolus et les interventions déjà observées dont l’effet est en attente ne sont pas annoncés comme une nouvelle urgence.

## Recette
- `./node_modules/.bin/vitest run src/lib/kanab-quest-{village-activity,hub,hub-attention,incident-schedule,incidents}.test.ts src/app/api/arena/placard/runs/route.test.ts`
- `CHROME_PATH=/chemin/vers/chromium node scripts/audit-placard-navigation.mjs --resume-activities` : navigation du vrai Quartier, destinations et API isolées. Les scènes WebGL ne sont pas évaluées dans cet essai.
- `CHROME_PATH=/chemin/vers/chromium node scripts/audit-placard-journey-continuity.mjs --resume-care` : fiche de santé réelle sur culture fictive, dés en attente, ouverture focalisée sans action ni dépense.
- `CHROME_PATH=/chemin/vers/chromium node scripts/audit-culture-care.mjs --incidents-vivants` : enquête et conséquences, avec API simulée.

Le lot dépend de la migration et de la configuration de mise en service des incidents vivants. Il ne déploie ni la migration, ni le nouveau système, ni le Quartier en production. La recette sur téléphone physique et sur une base Supabase isolée reste nécessaire avant activation.
