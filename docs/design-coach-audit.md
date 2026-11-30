# Revue design — espaces coach, club et administration

Date : 23 novembre 2026. Périmètre : React/Chakra UI sur le web, mobile et ordinateur. Les principes HIG sont adaptés au web ; aucune conformité native iOS n’est revendiquée.

## Synthèse

Le socle BYL existant fournit déjà une structure cohérente : surfaces, navigation de retour, couleurs par domaine et états de chargement. Cette passe harmonise les surfaces et corrige des interactions concrètes sans modifier les règles métier. La signature conservée est le suivi sportif/nutritionnel organisé autour de données lisibles et d’actions explicites.

Évaluation : améliorations apportées, validation exhaustive encore nécessaire sur les comptes admin/club et sur les données réelles. La revue de code ne prouve pas l’absence de débordements ou de défauts dans tous les états conditionnels.

## Corrections

- **Critique — clavier et contrôles imbriqués.** Les cartes de clients actifs dans les statistiques deviennent des boutons natifs. Les cartes synthétiques du dashboard coach contenant déjà des actions deviennent des surfaces non interactives avec titre/lien ou bouton explicite ; les boutons Ajouter et flèches sont indépendants. Les statistiques sans action enfant restent accessibles au clavier. Dans l’équipe du club, le nom du professionnel est un bouton de sélection avec `aria-pressed`.
- **Élevé — enregistrement et suppression des offres.** Un verrou synchrone empêche les doubles envois. Indicateur d’activité, champs désactivés et fermeture du dialogue protégée pendant l’opération. Une erreur de sauvegarde reste visible dans le formulaire. Les actions sur le catalogue attendent le chargement des données.
- **Élevé — confirmation des e-mails administrateur.** Le dialogue natif est remplacé par `AlertDialog`, avec focus initial sur « Conserver l’envoi », erreur locale persistante, indicateur d’activité et prévention d’un second envoi. Aucun e-mail réel envoyé ou annulé pendant les vérifications.
- **Moyen — surfaces.** Le dashboard coach adopte les couleurs sémantiques communes. Suppression des flous décoratifs des cartes du dashboard, fiches clients, liste clients, banque et constructeur d’exercices. Le journal nutrition coach utilise le fond partagé et réserve l’espace de navigation mobile.
- **Moyen — stabilité.** Suppression des déplacements verticaux au survol dans le dashboard coach, les statistiques, la sélection de programmes et les cartes admin. Les contours et fonds fournissent le retour d’interaction.
- **Moyen — cibles et libellés.** Boutons de suppression d’offre, ajout rapide et aperçu admin portés à 44 px ; filtres d’e-mails dotés de labels persistants ; zone de tableau défilante accessible au clavier ; états de chargement annoncés ; progression d’activité nommée.
- **Élevé — formulaires client en cours.** Les dialogues d’assignation, de désassignation et de modification de fiche conservent désormais leur contexte pendant l’opération : Échap, clic sur le fond, fermeture et annulation sont protégés par l’état d’activité existant. Le sélecteur de programme dans la liste clients a un libellé accessible et devient indisponible pendant l’assignation.
- **Élevé — noms accessibles confirmés en navigateur.** Après le contrôle à 320 px par l’agent principal, les recherches clients/exercices reçoivent un nom accessible. La banque autonome reçoit un titre `h1` compact. Les six filtres de banque ont des labels liés aux sélecteurs ; le bouton de filtres expose son état ouvert. Les boutons de filtre clients exposent leur sélection. Les champs de création d’exercice sont également nommés.

## Références consultées

- `accessibility.md › Speech` : « Let people use the keyboard alone to navigate and interact with your app. »
- `accessibility.md › Mobility` : cibles confortables et alternatives aux gestes.
- `buttons.md › Best practices` : « Always include a press state for a custom button. »
- `buttons.md › Platform considerations` : indicateur d’activité pour une action qui ne se termine pas immédiatement.
- `loading.md › Best practices` : « Show something as soon as possible. »
- `liquid-glass.md › Where the material belongs` : « Don't use Liquid Glass in the content layer. »
- `layout.md`, `typography.md`, `color.md`, `feedback.md`, `modality.md`, `designing-for-ios.md`, `references/cross-platform.md`, `references/code-audit.md`.
- `apple-design/SKILL.md` : retour immédiat, continuité spatiale, réduction des mouvements et hiérarchie typographique.

Les choix d’ombres, de rayons et de couleurs suivent le socle BYL piloté par l’agent principal ; il s’agit d’une adaptation de design, pas de valeurs normatives Apple.

## Couverture des routes

| Routes / surfaces | Revue et traitement | Limite |
| --- | --- | --- |
| `/coach-dashboard` | Thème partagé, surfaces, cartes et actions imbriquées corrigés ; chargement indépendant conservé | Vérification navigateur par l’agent principal, sans écrire dans le compte |
| `/statistics-coach` | Cartes clients au clavier, progression nommée, suppression des effets décoratifs | Données et états vides à vérifier sur différents comptes |
| `/coach/offers` | Chargement, sauvegarde, suppression, dialogues et cibles corrigés | Création/suppression réelle non effectuée |
| `/clients`, `/clients/:clientId` | Lecture structurelle, surfaces harmonisées ; chargement, tableaux et actions existants conservés | Tous les formulaires modaux n’ont pas été exercés |
| `/nutrition-coach` | Revue des listes responsive, erreurs avec réessai, actions et partage ; hérite du thème | Vérification runtime avec dossiers variés requise |
| `/clients/:clientId/nutrition-journal` | Fond et espacement mobile harmonisés ; composant de journal partagé revu par l’agent client | Historique réel non modifié |
| Routes bilan nutrition, enquête alimentaire, ration, menu | Revue structurelle des wrappers et intégration `useNutritionTheme` ; héritent du socle | Sous-formulaires et toutes les variantes alimentaires non validés visuellement |
| `/exercise-bank`, routes `program-builder` | Flou retiré de la banque et des cartes d’exercices ; commandes existantes conservées | Drag/drop et longs programmes à vérifier en interaction |
| `/programmes` | Sélection de création sans déplacement au survol ; thème partagé | Modales métier non soumises |
| Routes détail programme, aperçu automatique, questionnaire automatique | Revue structurelle du thème, du chargement et des tableaux ; lecteur partagé confié à l’agent client | Pas de génération/assignation réelle |
| `/club-dashboard/*` | Revue équipe, clients, activité, offres, calendrier, paramètres ; sélection d’un professionnel au clavier corrigée | Sous-vues réservées à un propriétaire de club non exercées |
| `/admin` | Cartes plus stables, focus explicite et cibles d’aperçu élargies | Compte administrateur requis pour QA complète |
| `/admin/emails` | Filtres, cartes, tableau, statut et confirmation corrigés | Aucun envoi annulé |
| `/admin/coach/:id`, `/admin/client/:id`, `/admin/geo` | Inspection des onglets, tableaux, chargements et actions ; héritent du thème commun | Actions Stripe, suppression de compte et carte non exercées ; confirmations natives encore présentes dans certains parcours admin |
| Profils et paramètres coach | Délégués à l’agent public/compte | Voir son rapport |

## Coordination

- L’agent principal possède thème, composants UI, navigation et documentation de direction.
- L’agent public a relu les protections des dialogues d’offres : pas de blocage identifié.
- Relecture des changements client : boutons natifs, états en attente, annonces du journal et réduction des mouvements cohérents. Les déplacements au survol résiduels et le risque de largeur du bouton de repas ont été signalés puis corrigés par l’agent client.
- Modifications préexistantes dans `ClubDashboard.jsx` et `ProgramBuilder.jsx` conservées ; pas de changement backend.

## Vérifications exécutées

- ESLint ciblé sur les fichiers modifiés : aucun échec.
- `git diff --check` ciblé : aucun échec.
- `npm run test:coach-loading` : réussi.
- `npm run test:club` : réussi, y compris isolation, calendrier, offres, traductions, crédits et référents.
- `node scripts/testCoachOffers.cjs` : réussi.
- `node scripts/testProgramDuplication.mjs` : réussi.
- `node scripts/testExerciseSearchRanking.mjs` : réussi.

Le build global et les contrôles visuels sont centralisés par l’agent principal. Ces tests ne remplacent pas une validation de chaque page en clair/sombre, à 320 px, au clavier et à 200 % de zoom.

## Relecture indépendante du socle partagé

Après le premier build, revue des changements dans `theme.js`, `appTheme.js`, `AppPrimitives`, `AppLoading`, `PageLoadingStatus`, `main.jsx`, `App.jsx` et les trois navigations mobiles.

Deux corrections apportées :

- `AppSectionHeader` utilisait un `flex-basis` de 12 rem sur le groupe titre. Avec un parent en colonne, cette valeur s’appliquait à la hauteur et risquait de créer un espace vide de 192 px. Remplacement par une base automatique, en conservant le retour à la ligne.
- Le survol de `inputProps` remplaçait la nouvelle bordure visible par une bordure très faible. La bordure de survol utilise maintenant l’accent accessible du thème.

Pas de régression bloquante identifiée dans la navigation par liens, les zones sûres, la réduction des mouvements, les messages d’actualisation échouée ou le lien d’évitement. Les modifications antérieures de routage dans `App.jsx` ont été conservées. ESLint ciblé après ces corrections : réussi. Aucun nouveau test métier redondant exécuté.
