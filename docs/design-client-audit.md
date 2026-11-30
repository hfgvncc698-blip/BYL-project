# Revue design — parcours client et messagerie

Date : 23 novembre 2026. Périmètre : application React/Chakra UI, mobile et ordinateur. Analyse du code et tests existants ; aucune prétention de validation visuelle de tous les comptes ou états authentifiés.

## Direction retenue

Le client doit identifier sa prochaine action, retrouver son programme et comprendre son avancement. Les rôles de couleur de BYL sont conservés : bleu général, accents métier existants. Les surfaces de contenu sont solides, les fonds et textes reprennent `useAppTheme`. Les dégradés de progression des cartes de parcours ont été retirés pour éviter de concurrencer les données. Les bandeaux d’accueil existants restent distinctifs.

## Couverture des routes

| Route | Revue et changements |
| --- | --- |
| `/user-dashboard`, `/client-dashboard` (alias) | `Clientdashboard` : couleurs partagées, cartes sans flou, actions de carte adaptables et 44 px, boutons réellement désactivés pendant le chargement, suppression des déplacements décoratifs au survol. Prochaines séances accessibles au clavier. |
| `/mes-programmes` | `ClientJourneyPage` et `MyPrograms` : surfaces partagées, onglets de 44 px, progression sobre, état de chargement nommé. Parcours, reprise et bibliothèque préservés. |
| `/nutrition` | Fond partagé, sélection du bilan passée de `Box` cliquable à bouton natif, état sélectionné exposé, rubriques de 44 px avec `aria-pressed`. |
| `/nutrition/journal` | Fond partagé, statut d’enregistrement annoncé, chargement nommé, jauge nommée, action « tout cocher » de 44 px et en-tête mobile pouvant revenir à la ligne. |
| `/statistiques` | Couleurs partagées, progression sans dégradé, historique avec chargement nommé et erreur explicite accompagnée d’une action Réessayer. |
| `/programmes/:id/session/:sessionIndex/play` | Réduction des mouvements respectée pour les changements d’exercice ; difficulté et énergie exposent leur sélection aux technologies d’assistance. |
| `/clients/:clientId/programmes/:programId/session/:sessionIndex/play` | Même lecteur et mêmes améliorations. |
| `/messages` | Recherche nommée, sélection de l’annuaire et des conversations annoncée, conversation structurée comme journal accessible, état d’erreur et de chargement, texte saisi protégé pendant l’envoi. |
| `/messages?mode=club` | Conversation structurée comme journal accessible, chargement nommé, sélection du contact annoncée ; aucune modification du protocole d’envoi. |
| `/mes-packs` | Redirection vers `/profile?tab=suivi` conservée ; profil traité par l’agent pages publiques/comptes. |

Composants inspectés : `ClientCycleTimeline`, `ClientWeekSessions`, `ClientJourneyHistory`, `ClientCurrentProgress`, `ClientMeasurementCharts`, `CycleSessionList`, `SportViewPreference`, `ClientDashboardCalendar`, `ClientAddSessionModal`, `MessagingContactList`, `MessagingThread`, `ClubMessagingPanel`. `TrainingCycles` est un éditeur coach malgré son emplacement sous `client/` ; signalé à l’agent coach. Les formulaires et graphiques continuent d’hériter du socle commun.

## Corrections d’interaction

- **Critique corrigé** : sélection d’un bilan nutrition auparavant uniquement à la souris, maintenant bouton natif activable par Entrée/Espace.
- **Élevé corrigé** : accès à la suppression d’une conversation mobile auparavant dépendant du balayage ; bouton visible de 44 px en complément du geste, confirmation conservée. Annulation tactile remet le geste à zéro.
- **Élevé corrigé** : nouvelle saisie dans la messagerie pendant un envoi pouvait être effacée par la remise à zéro du brouillon ; champ conservé à l’écran et désactivé uniquement durant l’envoi.
- **Moyen corrigé** : mouvement latéral du lecteur malgré la préférence de réduction des animations ; transition statique lorsque cette préférence est activée.
- **Moyen corrigé** : boutons de planning visuellement disponibles pendant la récupération des données ; état natif `disabled` et `aria-busy`.
- **Moyen corrigé** : formulaire d’ajout de séance modifiable/dismissible pendant l’enregistrement ; champs et sorties temporairement désactivés, soumission en cours toujours visible.
- **Moyen corrigé** : timestamps de conversation 10 px et opacité réduite ; taille `xs` et opacité pleine, bulle sortante `blue.600` pour améliorer le contraste du texte blanc.

## Références appliquées

Références locales lues dans `apple-hig/references/` : accessibility, layout, typography, color, designing-for-ios, loading, feedback, buttons, motion, cross-platform et code-audit. Principes transposés au web, sans imposer la navigation native iOS.

- `accessibility.md › Mobility` : « Offer sufficiently sized controls. » Application : cibles de 44 px et alternative explicite au balayage.
- `accessibility.md › Speech` : « Let people use the keyboard alone to navigate and interact with your app. » Application : éléments interactifs natifs.
- `loading.md › Best practices` : « Show something as soon as possible. » Application : indicateurs existants conservés et nommés, contenu maintenu pendant les actions locales.
- `feedback.md › Best practices` : « Consider integrating status feedback into your interface. » Application : statut d’enregistrement du journal et erreurs contextualisées.
- `motion.md › Best practices` : « Make motion optional. » Application : lecteur respectant la préférence système.
- `apple-design › Response`, `Reduced motion & accessibility`, `Typography` : retour local immédiat, pas de déplacement décoratif des cartes, hiérarchie de texte conservée.

## Validation

ESLint ciblé sans erreur sur les fichiers modifiés. Tests existants réussis : `testClientJourney`, `testClientCycleTimeline`, `testCycleSessionNavigation`, `testClientMobileCalendar`, `testStatisticsSave`, `testNutritionJournalEditing`, `testNutritionDailyLog`, `testPlayerSettingsLayout`, `testSessionResume`, `testConfirmedCalendarEvent`, `testClubMessaging`, `testMessagingPlanAccess`.

`testMessagingLargeInbox` n’a pas pu être exécuté : ses préconditions exigent les émulateurs locaux Auth et Firestore. Aucun message réel envoyé. Les interactions de messagerie ont été relues sans accès à un compte client connecté.

Relecture croisée : l’agent coach a revu les changements client et signalé des déplacements résiduels au survol ainsi qu’un risque de largeur dans l’en-tête des repas ; ces points ont été corrigés. L’agent client a relu les changements d’authentification/profil de l’agent public et demandé protection des champs pendant la sauvegarde et espacement des boutons de mot de passe.

## Limites restant à valider

Revue visuelle en compte client réel à 320/390 px, à 200 % de zoom, modes clair/sombre et lecteur d’écran. Vérification du clavier virtuel dans le composeur de messages. La messagerie conserve sa mécanique de balayage tactile existante ; l’alternative visible garantit l’accès sans ce geste mais ne constitue pas une réécriture du geste en ressort interruptible. Les demandes client/coach réelles, paiements, envois et modifications de données n’ont pas été déclenchés pour cette revue.

## Ajustement du banc de tests lors de l’intégration

`npm run test:loading` échouait avant toute assertion : le chargeur VM de `testGlobalLoading.mjs` ne connaissait pas les exports de `privateSession.js`, déjà importés par `api.js` avant la refonte. Le chargeur des caches ignorait aussi `privateStorage.js`. Le banc charge maintenant les vrais modules privés, admet explicitement son compte synthétique et compte les écritures du stockage de session ; il vérifie en plus qu’aucune donnée privée ne rejoint le `localStorage` natif simulé. Le code applicatif n’a pas été modifié pour ce correctif.

Une assertion statique ancienne exigeait ensuite une restauration disque dans `Clients.jsx`, alors que la version HEAD utilise déjà `source.roots.read('clients')` puis le cache de session. L’assertion vérifie maintenant ce chemin réel ; les gardes de navigation, fin de chargement et revalidation restent contrôlées. Résultat : `npm run test:loading` réussi, y compris coalescence, isolation, expiration du corps HTTP, concurrence et restauration tardive.
