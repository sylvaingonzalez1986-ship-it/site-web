# Relevés plus légers à l’ouverture du bac

- La coupe ouverte lit le serveur immédiatement. Ensuite, elle actualise à **3 minutes environ** (entre 2 min 45 et 3 min 15). Le léger décalage évite de relancer tous les appareils au même instant.
- En arrière-plan, pas de minuterie ni d’appel passif. Revenir après moins de 90 secondes depuis la dernière demande n’impose pas de nouveau relevé. Après une vraie absence, le retour fait une seule lecture, même si les notifications de visibilité et de focus se succèdent. Un appel déjà en cours ne se double pas.
- Les gestes de jeu gardent leurs propres lectures et confirmations immédiates. Aucun changement de rythme de l’horloge de jeu, de la croissance, du coût des interventions, du rendu local ou du registre d’actions. Aucun retrait de protection anti-abus.
- Sur deux visites de dix minutes, le cas sans retour au premier plan passe de 14 à 8 relevés enrichis environ. Les actes explicites et réouvertures rapprochées ne sont pas inclus dans la comparaison.

## Recette
`npx vitest run src/lib/kq-bed-passive-refresh.test.ts src/lib/kq-pbi-withdraw.test.ts src/lib/kq-bed-observation-clock.test.ts src/lib/kq-bed-nutrient-route.test.ts`
`KQ_TEST_PASSIVE_ONLY=1 CHROME_PATH=/chemin/chromium node scripts/audit-kq-active-bed-worms.mjs`

Le test navigateur monte le vrai composant de la coupe avec une sauvegarde et un transport fictifs. L’horloge s’accélère exclusivement dans le banc de test. Mobile Chromium portrait et paysage ; Safari sur appareil réel et disponibilité hébergée non testés. Aucun déploiement.
