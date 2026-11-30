# D1 — Lecture cohérente de l'identité

Suite à shared-client-fields, même branche non principale et changements locaux préservés.

Architecte et QA : ACCORD pour lecture canonique des noms, présence/vide explicite respectés. Planning projeté depuis les clients autorisés déjà chargés par identifiant de document, sans nouvelle lecture ni réécriture des événements. Préserver titres personnalisés et groupes. Date uniquement formatée à l'affichage selon la langue ; input et stockage ISO inchangés.

Root : helpers date/identité, ClientView, Clients, tri/recherche, nutritionCalendarHistory, tests. Développeur : CoachDashboard. Architecte : diagnostic lecture seule. QA : recette indépendante.

Constat : administration privilégie firstName/lastName ; client et dashboard donnaient priorité à prenom/nom ; événements mémorisent clientName. Une divergence éventuelle entre documents users/clients distincts ne peut pas être conclue depuis les captures. Aucun rapprochement par email, aucune migration automatique de données.
