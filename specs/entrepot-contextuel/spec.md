# Aménager et soigner depuis l’entrepôt

Le parcours de référence part de la Ferme, dans l’entrepôt joué à `/arene/placard?view=workshop`. Les deux pièces jointes sont les critères de livraison. Le plan, les achats, les préparations, la journée du joueur et les cultures utilisent leurs sources serveur existantes.

| Parcours | Résultat observable |
| --- | --- |
| 1. Arroser sans centrale | Une alerte regroupe les zones en culture. Un ordre précise les cibles, l’outil, les ressources et la durée. Le personnage les dessert successivement sur le plan enregistré. La file, la consigne et le résultat survivent au rechargement. |
| 2. Aménager sur téléphone | Un toucher sélectionne le sol ou l’objet. L’arc et sa liste clavier offrent les mêmes actions. Un mouvement de caméra laisse le plan intact. L’aperçu présente l’empreinte, l’orientation et les obstacles. Confirmer remplit le brouillon. |
| 3. Partager une centrale | Une centrale occupe une case et dessert les zones choisies, dans les limites existantes de 20 m² et de six pas, avec priorité au système local. Une ancienne centrale garde son service historique. La zone indique les centrales qui la desservent. |
| 4. Préparer un apport | Le registre distingue les deux produits de mélange, l’injecteur, les soins directs et les fournitures. La réservation, le débit effectif et le semis éligible sont identifiables. Les ordres et le plan conservent les contrôles de concurrence. |
| 5. Enregistrer | Réserve, déplacements, rangements et achat net figurent au devis. Un échec ou un changement de révision préserve le brouillon. Un rejeu garde le même débit. |
| 6. Reconnaître et vérifier | Les modèles partagent leur identité entre la scène et le catalogue. Captures comparables, détails de la station, contrôles clavier, gestes, petites fenêtres, temps mesurés et tests PostgreSQL locaux documentent les parcours. |

L’arrosage emploie l’arrosoir de base du personnage. Les seuils de besoin et les durées sont des paramètres du jeu. Les programmes nutritionnels déjà enregistrés gardent leur règle de consommation au semis. Les preuves et les écarts observés seront consignés dans la recette de ce dossier.
