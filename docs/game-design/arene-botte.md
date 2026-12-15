# Botte du Chanvrier : contrat de la première version express

Base historique auditée : `d05e277`. Les 42 identifiants historiques sont conservés sans recréditer les copies brûlées, sans modifier la boutique, les boosters, les acquisitions, ni les Buddies. Le catalogue exploitable de la nouvelle arène est `KQ_COMPETITION_CARD_CATALOG` : pour chaque carte il porte catégorie, marque lisible sans couleur, rareté, fenêtre, coût XP, effet, contrepartie, situations et étapes admissibles. Les règles exactes restent celles du moteur éprouvé (version historique 2 et pas de `cultureCycle`).

| Codes | Ancien usage | Arène express |
|---|---|---|
| 001, 007–009 | Substrats passifs, retirés de la Botte jouable | Archives du carnet, aucun effet passif invisible ni conversion automatique |
| 002, 010–012, 022–023 | Auxiliaires PBI, remplacés par des soins durables dans l’exploitation actuelle | Réserve optionnelle issue des cartes possédées ; nécessitent un ravageur identifié et une cible compatible. Une fois par tentative. |
| 004, 025 | Diagnostics avant les dés, remplacés par le suivi de santé en simulation longue | Réactivés dans la main de départ ; ouvrent la réserve. Préparation et coût distincts. |
| 003, 005–006, 013–021, 024, 026–042 | Préparations, relances et réactions historiques | À choisir parmi 6 cartes uniques (main vide autorisée). Les cartes à condition ne sont jamais présentées comme universelles. Une préparation et une réaction par étape ; une épique par partie. |

Le coût XP a un vrai rôle, mais les copies ne sont **pas brûlées** par une action d’arène : leur utilisation dans la tentative est enregistrée. C’est une différence explicite avec `rpc_kq_play_support_card` de la ferme, qui consomme une instance et écrit un reçu de brûlage, et est aujourd’hui enveloppé par le budget de travail. Ne pas réutiliser cette mutation. Le serveur lit l’inventaire réel ; le moteur pur utilise le snapshot des droits introduit à la création. Conserver les anciens reçus et toutes les copies restées dans les albums ; aucune remise de copie pour l’historique.

Pour lire la possession, utiliser les méthodes de collection existantes pour les Buddies (`getKqPlayerOwnedBuddies`/ `getKqPlayerOwnedBuddieCodes`). Le lecteur existant `getKqPlayerCollectionSnapshot` **filtre** les 8 codes remplacés par les soins et les substrats : utiliser le catalogue des définitions de la collection concernée, puis `rpc_kq_card_copy_counts` avec leurs IDs et mapper les résultats vers les codes, si l’on veut ouvrir les anciennes réserves admises. Ne pas filtrer les archives rétroactivement du carnet. Les droits ne proviennent jamais du navigateur.

Réutilisation Buddy sans modification : `HH2026-001` légendaire +4 XP au départ ; 002–004 épique +3 ; 005–009 or +2 ; 010–019 argent +1 ; 020+ commun +0. Le moteur ajoute l’avantage à 1 XP de base. La rareté de carte Botte (commune, peu commune, rare, épique) est indépendante. La rotation Buddy existante demande deux Buddies distincts avant de reprendre une carte ; ne pas écrire l’historique de rotation de la ferme lors d’une tentative indépendante.

Axes d’équilibrage à vérifier avant lancement de saison : Main verte universelle vs carte de niche mieux rémunérée sur sa fenêtre ; diagnostic seul moins utile sans copie PBI compatible ; avantage d’avoir plus de droits réactivés à mesurer. La condition d’utilisation est un contrôle de disponibilité, pas une preuve d’équilibrage. Préparations de départ dont l’effet dépend d’une face ne garantissent pas que cette face sortira.
