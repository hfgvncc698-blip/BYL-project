# Plan par route — proposition

Inventaire AST de App.jsx :70 motifs uniques,76 déclarations. Éléments de route et gardes locales visibles dans route-inventory.json ; préserver également les gardes globales (App.jsx:754–761, ProtectedRoute et autres wrappers). Six routes sont aussi déclarées dans la branche paywall. Une famille « Public » décrit la finalité de la page, pas une garantie d’accès indépendante de l’état de session. Couverture ici = inventaire et plan ; aucune certification runtime. Chaque lot exige les états définis dans QA_REPORT.md, les langues et les rôles autorisés.

| Route | Espace / lot | Source App.jsx | Évolution proposée et garde |
| --- | --- | --- | --- |
| `/plans/professionnel` | Public | 816 | Comparer les offres et modules clairement ; sélection, prix, périodes et souscription inchangés. |
| `/checkout/:productId` | Paiement | 829 | Récapitulatif et état de redirection explicites ; même produit et parcours Stripe. |
| `/success` | Retour paiement | 832 | État confirmé/attente/erreur et prochaine étape ; serveur autoritaire, tentatives et redirections conservés. |
| `/payment-success` | Retour paiement | 836 | État confirmé/attente/erreur et prochaine étape ; serveur autoritaire, tentatives et redirections conservés. |
| `/cancel` | Retour paiement | 835 | Annulation et sortie explicite ; garder règle actuelle de fermeture, vérifier repos dans fixture isolée. |
| `/payment-cancel` | Retour paiement | 837 | Annulation et sortie explicite ; garder règle actuelle de fermeture, vérifier repos dans fixture isolée. |
| `/` | Public | 803 | Accueil : conserver imagerie, mieux rythmer promesse/preuves/action ; cadrage mobile et contraste sur image. |
| `/tarifs` | Alias | 806 | Redirection vers catalogue à conserver ; vérifier arrivée et retour. |
| `/pricing` | Alias | 810 | Même redirection catalogue ; aucune nouvelle page tarifaire implicite. |
| `/client-dashboard` | Alias | 817 | Conserver LegacyClientDashboardRoute et ses règles de destination. |
| `/:slug` | Public | 818 | Gabarit SEO : lecture éditoriale, titres, liens, preuves et CTA ; conserver métadonnées et contenu propre à chaque slug. |
| `/programmes-premium` | Catalogue protégé | 821 | Cartes : objectif, fréquence, durée et prix bien séparés ; détails et obtention distincts ; conserver protection et transactions. |
| `/programmes-premium/success` | Retour paiement | 833 | État confirmé/attente/erreur et prochaine étape ; serveur autoritaire, tentatives et redirections conservés. |
| `/questionnaire/success` | Retour paiement | 834 | État confirmé/attente/erreur et prochaine étape ; serveur autoritaire, tentatives et redirections conservés. |
| `/account/billing` | Compte | 839 | État abonnement et action portail clairement séparés ; garde et contrat inchangés. |
| `/about` | Public | 849 | Hiérarchie éditoriale, largeur de lecture, images et crédibilité BYL. |
| `/contact` | Public | 850 | Formulaire sobre, aide/erreurs/confirmation persistantes ; aucun envoi de test réel. |
| `/legal` | Alias | 851 | Conserver redirection et query string ; recette des liens juridiques. |
| `/privacy` | Public | 852 | Lecture longue : sommaire si utile, titres et largeur ; aucun changement juridique. |
| `/terms` | Public | 853 | Même présentation documentaire, texte contractuel inchangé. |
| `/sales-policy` | Public | 854 | Même présentation documentaire, détails de vente conservés. |
| `/oauth/tiktok/callback` | Technique | 855 | Préserver relais et états techniques ; aucune refonte fonctionnelle. |
| `/login` | Compte | 858 | Labels, focus, mot de passe, aide et erreur cohérents ; mêmes modes de connexion. |
| `/register` | Compte | 859 | Groupes identité/compte/rôle/consentement lisibles ; mêmes champs conditionnels et validations. |
| `/activate-account` | Compte | 860 | Étapes et état de validation lisibles ; conserver tokens et confirmations. |
| `/reset-password` | Compte | 861 | Même composant activation ; garder saisie, erreur et validation de lien. |
| `/verify-email` | Compte | 862 | État de vérification et suite explicite ; ne pas modifier les règles de validation. |
| `/coach/offers` | Coach sensible | 864 | Offres/clients/renouvellements structurés ; dialogues de contrat/paiement isolés et comportements conservés. |
| `/coach-dashboard` | Pilote | 867 | Journée/action, synthèse, outils et historique ; responsive sans déplacement des hooks. Calendrier métier hors réalisation du pilote. |
| `/club-dashboard/*` | Club | 875 | Voir matrice des sous-vues dans COMPONENT_PLAN.md ; contexte club/admin conservé. |
| `/mes-packs` | Alias client | 883 | Conserver redirection réelle vers /profile?tab=suivi ; pas de nouvelle page indépendante. |
| `/user-dashboard` | Client | 886 | Prochaine séance/reprise puis progression ; historique et autres domaines accessibles. |
| `/messages` | Transversal | 894 | Liste de contacts, conversation et saisie adaptatives ; statut d’envoi, clavier virtuel, isolation intacte. |
| `/profile` | Client | 904 | Identité, suivi/packs et édition organisés ; brouillon/publication conservés. |
| `/mes-programmes` | Client | 912 | Parcours, cycle courant puis bibliothèque ; consultation et reprise distinctes. |
| `/nutrition` | Client | 920 | Consultation plan et saisie distinguées ; unités/portions/états lisibles. |
| `/nutrition/journal` | Client | 928 | Chronologie journalière et action enregistrer ; conserver édition et données historiques. |
| `/statistiques` | Client | 936 | Période, unités, résumé et graphiques ; légendes accessibles et RTL. |
| `/settings` | Client | 944 | Préférences regroupées, langue claire, contact support pour opération existante ; pas de nouvelle suppression de compte. |
| `/coach/profile` | Coach | 954 | Identité professionnelle/logo/édition lisibles ; confirmation et verrou sauvegarde conservés. |
| `/settings-coach` | Coach | 962 | Préférences et opérations sensibles séparées ; comportements existants conservés. |
| `/statistics-coach` | Coach | 970 | Synthèse et comparaisons lisibles, filtres explicites ; mêmes calculs. |
| `/nutrition-coach` | Coach nutrition | 978 | Liste patients, métriques et filtres ; supprimer compression typographique9px via composition. |
| `/exercise-bank` | Coach sport | 988 | Recherche/filtres et résultats, actions clairement nommées ; virtualisation et sélection intactes. |
| `/exercise-bank/program-builder/:programId` | Éditeur | 998 | Organisation outils/contenu/tableaux ; sauvegarde/conflit/drag-drop conservés. |
| `/clients/:clientId/programmes/:programId/program-builder` | Éditeur | 1006 | Même grammaire avec identité client persistante ; même contexte et droits. |
| `/clients` | Coach | 1016 | Recherche/filtres, ligne identité/statut/actions, adaptation mobile sans perte de colonnes utiles. |
| `/clients/:clientId` | Coach | 1024 | Synthèse dossier puis programmes/nutrition/suivi ; états et contexte client visibles. |
| `/clients/:clientId/nutrition-journal` | Coach nutrition | 1032 | Journal contextualisé, période et consultation/édition distinctes ; même autorisation. |
| `/clients/:clientId/nutrition/:assessmentId` | Coach nutrition | 1042 | Bilan groupé par tâche, labels/aides/erreurs ; calculs et sauvegarde inchangés. |
| `/clients/:clientId/nutrition/:assessmentId/food-survey` | Coach nutrition | 1052 | Enquête progressive, questions lisibles et saisie préservée ; aucun champ métier supprimé. |
| `/clients/:clientId/nutrition/:assessmentId/ration` | Coach nutrition | 1062 | Ration : tableau/éditeur/résumé hiérarchisés ; unités, calculs et export intacts. |
| `/clients/:clientId/nutrition/:assessmentId/menu` | Coach nutrition | 1072 | Modes auto/manuel et repas structurés ; outils de recherche et résumé lisibles. |
| `/programmes` | Coach sport | 1082 | Bibliothèque : filtres, cards/lignes, créer/consulter/dupliquer distincts. |
| `/programmes/:id` | Coach sport | 1090 | Résumé et semaines/séances structurés ; détails et actions de programme conservés. |
| `/clients/:clientId/programmes/:programId` | Programme partagé | 1100 | Même détail contextualisé client ; protection existante et visibilité inchangées. |
| `/auto-program-preview/:programId` | Programme auto | 1110 | Aperçu et prochaine action claire ; aucune modification génération. |
| `/auto-program-preview/:clientId/:programId` | Programme partagé | 1118 | Même aperçu avec contexte client, accès et actions conservés. |
| `/clients/:clientId/programmes-auto/:programId` | Programme partagé | 1126 | Alias de présentation AutoProgramPreview ; conserver URL et contexte. |
| `/auto-program-questionnaire` | Questionnaire coach | 1134 | Étapes, champs conditionnels, récapitulatif et erreurs lisibles ; même moteur. |
| `/questionnaire` | Questionnaire protégé | 1142 | Même composant sous garde distincte ; ne pas fusionner les permissions. |
| `/programmes/:id/session/:sessionIndex/play` | Séance | 1152 | Exercice en cours/action de séance/paramètres ; timers/reprise et sauvegarde intacts. |
| `/clients/:clientId/programmes/:programId/session/:sessionIndex/play` | Séance contextualisée | 1160 | Même lecteur avec identité client ; mêmes autorisations et données. |
| `/admin` | Admin | 1170 | Recherche et sélection sûre ; vues clients/coachs/exercices, détails et actions sensibles hiérarchisés. |
| `/admin/geo` | Admin | 1178 | Filtres période/mesure, carte et tableaux ; préserver enrichissement et paramètres, aucune visite réelle de test. |
| `/admin/emails` | Admin | 1186 | Planning, recherche/type/période, état et annulation ; traduire labels et formats sans changer envois. |
| `/admin/client/:id` | Admin | 1194 | Résumé/programmes/Stripe/e-mails/données brutes ; identité persistante, actions financières isolées. |
| `/admin/client-preview/:clientId` | Admin | 1202 | Conserver aperçu client et indicateur de contexte ; mêmes droits, aucun faux compte client. |
| `/admin/coach/:id` | Admin | 1210 | Résumé/clients/programmes/actions/Stripe/e-mails/données brutes/capacité : hiérarchie et accès mobile. |
| `*` | Fallback | 1219 | Conserver retour accueil ; ne pas introduire nouvelle logique de routage pendant refonte. |

## Variantes SEO sous /:slug

Les huit pages éditoriales référencées dans src/seo/seoConfig.js et SeoLandingPage partagent le gabarit mais nécessitent une recette individuelle des titres, contenus, liens et traductions :

- `/logiciel-coach-sportif` : conserver contenu/SEO, vérifier composition et CTA dans chaque langue.
- `/application-coach-sportif` : conserver contenu/SEO, vérifier composition et CTA dans chaque langue.
- `/logiciel-suivi-client-coach` : conserver contenu/SEO, vérifier composition et CTA dans chaque langue.
- `/application-coaching-nutrition` : conserver contenu/SEO, vérifier composition et CTA dans chaque langue.
- `/logiciel-nutritionniste` : conserver contenu/SEO, vérifier composition et CTA dans chaque langue.
- `/logiciel-coach-sportif-nutrition` : conserver contenu/SEO, vérifier composition et CTA dans chaque langue.
- `/logiciel-club-sport` : conserver contenu/SEO, vérifier composition et CTA dans chaque langue.
- `/logiciel-salle-de-sport` : conserver contenu/SEO, vérifier composition et CTA dans chaque langue.
