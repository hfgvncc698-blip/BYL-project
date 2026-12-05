# Correction ciblée nutrition et connexion

Trois demandes : expliciter la vigilance, accepter la virgule dans les mesures de l'étape 2, rendre le bouton login lisible la nuit.

Correction mineure exécutée par root (login) et développeur (éditeur nutrition), avec revue QA indépendante selon AGENTS.md. Branche existante non principale, aucun déploiement ni mutation de données réelles.

Accord QA : saisie décimale avec brouillon local conservant le séparateur, valeur enregistrée numérique/null ; conversions et sauvegardes inchangées. Exclure les marqueurs « Aucune » de l'affichage, ne pas modifier les données médicales stockées. Root arbitre explicitement que le compteur correspond aux entrées effectivement affichées dans la carte existante : pathologies, un bloc allergies, exclusions. Aucun nouveau diagnostic ou seuil médical ajouté.

Login : surcharge _dark locale du bouton submit, tokens gris clair/texte sombre et états hover/active. Couleurs jour et handlers d'authentification inchangés. Réutilisation des principes de contraste HIG déjà consultés ; pas de refonte globale.
