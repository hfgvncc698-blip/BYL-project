# Plan par composants et sous-vues

Proposition AUDIT-02 v1, sans implémentation. Les inventaires ne certifient ni rendu ni tous les embranchements. Aucun changement de route, schéma, permission, paiement ou requête n’est prévu.

## Composants partagés : ordre et propriétaire

| Lot | Fichiers / familles | Évolution proposée | Contrôles indispensables |
| --- | --- | --- | --- |
| S0 Référence | thème, UI_DIRECTION, scripts de fixtures | Photographier arbre sale, préparer branche dédiée, qualifier fixtures actuelles | Empreintes, sources non suivies transférées, aucune donnée réelle |
| S1 Tokens | theme.js, styles/appTheme.js, typography.js, actionPalette.js | Rôles cohérents d’espacement/densité/rayon/état ; conserver couleurs et typographie validées initialement | Un seul propriétaire ; aucun changement global avant pilote validé |
| S2 Primitives | ui/AppPrimitives, PageBackButton, button | Titres sémantiques, liens, focus, reflow des métriques, flèches RTL ciblées | Aucun contrôle imbriqué, nom accessible, bouton natif distinct de Chakra pris en compte |
| S3 Navigation | Navbar, Footer, Coach/Client/ClubMobileNav, NavbarBrandProfileCard | Même langage visuel, labels plus lisibles, placement/safe areas | Destinations, rôles, paramètres, contexte club/admin conservés ; pas de navigation universelle |
| S4 États | AppLoading, PageLoadingStatus, UnavailablePlanModule, ErrorBoundary | Dimensions/texte cohérents pour initial/actualisation/vide/erreur | Pas de faux zéro/succès, cache visible, annonces accessibles non répétitives |
| S5 Collections | Clients, ProgramCard, ExerciseCard/List, tableaux admin/club | Barre outils, lignes/cards, sélection/action distinctes | Tri, filtres, pagination/virtualisation, toutes actions préservées |
| S6 Formulaires | profils, paramètres, ClientCreation, nutrition | Labels/aides/erreurs, sections, barre d’action, densité | Validation, brouillon, handlers, fieldset/aria-busy et fermeture inchangés |
| S7 Dialogues | dashboard/*Modal/Dialog, offers/*Modal, session/*Modal, PaymentResultModal | Structure, largeur, scroll interne, sortie et restitution du focus | Rejouer chaque sauvegarde/erreur/annulation ; ne pas injecter une règle unique de fermeture |
| S8 Calendriers | calendar/StableCalendar, ClubMobileCalendar, wrappers/événements/cancellation | Légende, sélection, toolbar et adaptation mobile | Identité wrappers, DnD, périodes, fuseau/locale, accès clavier ; aucun nouveau listener |
| S9 Éditeurs sport | ProgramBuilder, ExerciseBank, SessionPlayer, AutoProgram* | Outils/contenu mieux séparés, conflits/sauvegarde visibles | Pas d’extraction massive, mêmes clés React/timers/reprise/calculs/exports |
| S10 Nutrition | NutritionWorkflowBar, bilans, FoodSurvey, ration, MenuJournalier* | Progression tâche et unités lisibles, mobile, résumés | Calculs et modes auto/manuel intacts, recherche et enregistrements protégés |
| S11 Graphiques | StatisticsPage*, client/*Charts, stats/MeasurementReference | Période/unités/légende et chiffres associés | Calculs inchangés, pas de couleur seule, RTL, données nulles ou manquantes |
| S12 Messagerie | MessagingPage, MessagingThread, ContactList, ClubMessagingPanel, bubble | Contact/conversation/saisie adaptatifs, statut d’envoi | Contexte autorisé, abonnements, focus, clavier virtuel, brouillon |
| S13 Paiements | CoachOffersPage, offers/*, AccountBilling, Checkout/Success/Cancel | Lecture et hiérarchie seulement ; états/confirmations explicites | Même contrat/montant/devise/handler ; aucun appel réel ni modification Stripe |
| S14 Admin | AdminDashboard, AdminClient/Coach/Emails/Geo, admin/* | Densité de travail, contexte sélection, recherche, diagnostics et actions séparés | Gardes/adminPreview, opérations sensibles et contenu technique conservés |
| S15 Public | HomePage, pages éditoriales/auth/légales, seoConfig | Composition, largeur de lecture, cadrage, formulaires et rythme | SEO/aliases/contenu légal/activation intacts, aucun changement de contrats |

Root attribuera un propriétaire unique aux fichiers partagés après validation humaine. Les lots peuvent avoir des sous-tâches, mais pas deux auteurs concurrents sur le même fichier. La liste complète des modules est dans MODULE_COVERAGE.md et component-inventory.json ; les helpers et exports sans interface autonome restent recensés sans refonte arbitraire.

## Sous-vues Club

Sélection actuelle par chemin et paramètres dans ClubDashboard.jsx:293,403 ; ne pas inventer de nouvelles routes React. Préfixe `/club-dashboard` conservé.

| Sous-vue / suffixe existant | Proposition | Contrat à préserver |
| --- | --- | --- |
| accueil, `/create`, paramètres `section` | Synthèse courte et accès par activité | Comportement create, overview et paramètres historiques |
| `/team` | Annuaire comparatif, recherche et sélection explicites | Invitations, limites, identité et statut professionnel |
| `/clients` | Identité/statut/référent/actions alignés ; présentation mobile complète | Adhérents, anciens membres, import et administration |
| `/programmes` | Bibliothèque contextualisée | Propriétaire, référent et destinations |
| `/nutrition` | Liste de suivi sobre, objectif/état/activité | Confidentialité et permissions |
| `/statistiques` | Synthèse puis comparaisons et détail | Calculs/périodes/sources |
| `/calendrier` | Date/vue/filtres et événements lisibles | Sélection, DnD, inscriptions/annulations et StableCalendar |
| `/offres` | Offres et inscriptions collectives distinguées | Contrats, tarifs et Stripe |
| `/journal` | Période et chronologie regroupée | Historique et regroupements existants |
| `/objectifs` | Objectif/réalisé/période alignés | Formules et enregistrement |
| `/exports` | Périmètre/format/état de génération explicites | Formats, colonnes, droits et contenu |
| `/actions-groupees`, `/alertes`, `/audit` | Finalité et risque de l’action visibles | Aliases et confirmations existantes |
| `/settings` | Identité/langue/abonnement/sécurité regroupés | Upload, reset, portail et éligibilité |
| Messagerie et dialogues | Grammaire commune, contexte visible | Contacts autorisés et abonnements |

## Variantes à recetter dans chaque lot

Listes vides/chargées/volumineuses ; filtres sans résultat ; champs invalides ; texte long ; état non autorisé ; données absentes/partielles ; chargement initial/actualisation/erreur ; mutation en cours/réussie/échouée ; dialogue ouvert puis fermé ; clair/sombre ; clavier/tactile ; langues et RTL. Conserver les variantes existantes et ne pas créer un écran métier manquant au seul titre de la refonte.

## Arbitrage non clos : calendrier compact

Accord sur les contraintes, **pas sur une variante finale**. Designer/QA proposent une grille compacte avec exception documentée de cibles au moins 24 px et espacement vérifié ; développeur propose un rail de dates défilant localement. Commandes semaine à 44 px, pas de débordement du document, accès clavier et sélection claire dans les deux cas. Comparaison dans un lot calendrier dédié, hors pilote Coach. Cette exception est une proposition BYL à vérifier en contexte, pas une certification d’accessibilité.
