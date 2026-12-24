# Mémoire du bac — recette privée de la V4

## Contrat et limite

Le journal d'activité d'origine conserve 16 événements (arrosages regroupés). La mémoire distingue jusqu'à 48 repères de début/fin enregistrés, indépendamment de ce journal, sans simuler ni dater des événements manquants. Ce n'est pas nécessairement 24 cycles complets : un relevé ancien peut être partiel. Les anciens journaux sont repris sans réécriture systématique; leurs repères encore présents sont conservés au premier événement suivant. Aucune reconstitution à partir d'une récolte ou d'un état actuel.

- Le chemin de clôture/semis autoritatif conserve l'identifiant fictif de la culture et son horodatage. Un événement tardif, y compris hors du journal court, reste visible sans mesure d'habitants/eau si celle-ci n'a pas été prise au moment du repère.
- Le journal quotidien reste inchangé. L'archive est bornée, privée à la zone et au propriétaire, supprimée avec le bac physique. La lecture de l'archive ne provoque aucune écriture; l'enregistrement accompagne la transaction existante.
- Les dates de fin désignent une fin de culture, pas une preuve de récolte. L'eau est un indice du jeu sur 100; les habitants sont les individus suivis lorsque le relevé est présent, non des points de capacité. Un zéro mesuré n'est pas une donnée absente.
- Le nouveau composant est accessible depuis Mon bac → Journal. Les données plus anciennes sont repliées; les mesures absentes des deux bornes sont nommées sans lignes vides.
- Aucun changement des recettes, intrants, distributions d'aléas, qualité, coût, calculs de récolte ou classement. Pas de nouveau seuil agronomique ni de changement d'horloge.

## Recette

`vitest run src/lib/kq-bed-cycle-memory.test.ts src/components/placard/KqBedCycleMemory.test.ts src/lib/supabase/kq-bed-cycle-memory.test.ts`
`vitest run src/lib/supabase/kq-living-beds.test.ts` (suite séquentielle, inclut le vrai RPC et ses migrations de test; quatre cas natifs uniquement dans le lot V4).
`npm run check:supabase-grants`

L'aperçu du composant réel utilise des relevés fabriqués par le moteur de partie fictive, enregistrés à partir de la recette `KQ_TIMELINE_FIXTURE`. L'identifiant de compte HTTP et la réponse de session sont simulés; aucune écriture autorisée. Les fichiers de recette sont dans `scripts/kq-v4-memory-fixture`. WebKit Linux en mode mobile tactile et Chromium sont des émulations, pas un vrai iPhone.

La distribution des événements expérimentaux V4 est vérifiée en laboratoire, mais le jeu en production conserve ses règles actuelles. La trace minérale V4 indépendante n'est toujours pas globale et aucun pilote n'a été activé. La présentation de 20 cycles dans un explorateur hors jeu est une lecture de mesures du moteur précédent; elle ne simule pas de nouveau scénario et n'est pas une nouvelle mécanique.

Pour créer un témoin interactif hors connexion depuis le composant (sur le poste de recette) : `node scripts/kq-v4-memory-fixture/bundle.mjs`. Le script de vérification `test-offline.mjs` utilise Playwright (modules WebKit et Chromium installés localement, variables `KQ_PLAYWRIGHT_MODULE`, `KQ_CHROME_MODULE`). Le fichier est limité à la consultation : aucun écrit serveur, pas d'accès à une partie réelle.
