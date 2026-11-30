# Decisions

AUDIT-01 v1 : lecture seule du code ; propositions uniquement, aucune implementation. Preferences validees dans UI_DIRECTION conservees.

## AUDIT-02 v1 — direction et plan proposés

| ID | Proposition et alternatives examinées | Avis des spécialistes | Décision proposée / critères |
| --- | --- | --- | --- |
| D1 | Clarté active BYL, noir/neutres/accents métier ; alternative nouvelle identité/police globale écartée | Designer, architecte, développeur, QA : ACCORD SOUS CONDITIONS | Conserver identité et poids courant ; mesurer police réellement rendue, contrastes et mode sombre avant changement ; validation utilisateur requise |
| D2 | Tokens puis adaptateurs locaux ; alternatives CSS massif/extraction générale/navigation unique écartées | Quatre rôles : ACCORD SOUS CONDITIONS | Propriétaire unique socle ; mêmes hooks, clés, montages, routes, scopes, paramètres et préchargements ; RTL ciblé, jamais miroir global |
| D3 | Pilote Dashboard Coach borné à présentation ; alternative refonte simultanée écartée | Quatre rôles : ACCORD SOUS CONDITIONS | Même données/destinations ; titres/liens, hiérarchie et responsive ; calendrier métier et paiements hors réalisation pilote ; accord humain avant code |
| D4 | Baseline et recette synthétiques avant/après ; preuves historiques seules écartées | Quatre rôles : ACCORD SOUS CONDITIONS | Arbre local photographié et branche dédiée ; mêmes fixtures froid/chaud ; aucune hausse attribuable des lectures/listeners ; QA indépendant et validation humaine |
| D5 | Calendrier compact ≥24 px avec espacement ou rail local de dates | Designer/QA soutiennent grille conditionnelle ; développeur propose rail ; architecte exige contrats intacts | Choix visuel NON TRANCHÉ. Accord sur critères et lot séparé : commandes semaine44 px, aucun débordement document, clavier, sélection/périodes/handlers identiques. Comparaison dédiée future, non bloquante pour audit/pilote borné |

Tâches affectées : S0–S15 de COMPONENT_PLAN ; D5 seulement S8. Les conditions ci-dessus sont critères d’acceptation futurs, pas vérifications runtime réussies. Aucun changement applicatif autorisé tant que l’utilisateur n’a pas validé le pilote.

## AUDIT-02 v2 — D3 révisée après observation synthétique

Élément nouveau : captures qualified768 et1440. QA confirme FAIL responsive tablette et incohérence du bouton d’ajout dans l’état vide. Les quatre spécialistes ont rendu un ACCORD SOUS CONDITIONS explicite à une grille tablette deux colonnes/hauteur automatique et à l’alignement local de l’ajout sur le gris validé. Le rail reste alternative, pas choix recommandé pour le pilote.

Gardes supplémentaires : ne modifier que la disposition CSS du groupe tablette, mêmes branches/ordre/clés/renderers/handlers, conserver layout="tablet" de DashboardOfferAlerts ; aucune condition JavaScript liée à la largeur qui remonterait des composants. Ne pas changer globalement shortcutPrimaryButtonProps, également utilisé par d’autres actions : cibler branches d’ajout vide avec/sans habitude. Recette 768/820/1024 px, langues longues/zoom, variantes vide/habitude/renseignée/nutrition seule, aucun nouveau montage ou abonnement lors du redimensionnement. Source CoachDashboard.jsx:8467–8484,7660,7680.

Le FAIL reste ouvert jusqu’à une correction autorisée et une nouvelle recette. L’audit est livrable ; aucune correction engagée. D5 concerne le calendrier de dates et reste distinct de cette grille de cartes du Dashboard.
