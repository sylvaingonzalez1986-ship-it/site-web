# Dépendances d’habillage ardoise et estran

| Famille | Classification | Décision |
| --- | --- | --- |
| Modèles du Quartier, du bac et illustrations du trio ; portraits de Buddies et cartes | Créations originales existantes | Conserver. Ce sont des repères d’identité et parfois de la donnée (lot, carte, personnage), pas un habillage temporaire. |
| Gravures et marqueurs culture/soins | Nouveau : tracés propres au jeu | Gravure du bac (terre, racines et chanvre) et repère du soin (racines et eau) en SVG de code. Masqués aux lecteurs d’écran lorsque le texte suffit. Pas d’image chargée ni de nouveau pack ou modèle. |
| `/placard/ui/control-*`, `/placard/ui/panel-*` | Ancien habillage, encore utilisé hors peau Estran et dans des composants partagés | Conserver les fichiers. Tester leur blocage dans le jeu, ne jamais les supprimer par un comptage de recherches. Les variables de repli du Carnet public et de l’Arène commerciale appartiennent à leur contexte. |
| Illustrations d’aide et de navigation de `KqPrintedArt` | Replis conditionnels et créations existantes mélangés | Remplacer par des gravures uniquement dans le contexte de jeu lorsque l’objet a un usage précis. Conserver le contexte marchand et ses outils d’aide. |
| `lucide-react` | Pictogrammes préfabriqués historiques | Pas de nouvel import pour les deux repères. Conserver les symboles fonctionnels connus déjà utilisés, sans les décrire comme des créations maison. |
| Fichiers supposés morts | À prouver | Aucun fichier supprimé sur la base de cette recette. Requêtes constatées, import statique, chemin dynamique et contexte marchand doivent être vérifiés avant retrait. |

Recette : sur le jeu à données fictives, bloquer à la source les familles de plaques `control-*` et panneaux `panel-*`, vérifier chaque route et inspecter les contrôles critiques. Le test de composant compare aussi trois gravures au contexte non-Estran et vérifie que ce dernier continue à produire le visuel historique. Cela ne constitue pas un audit complet des écrans d’achat publics, ni une suppression générale d’images.
