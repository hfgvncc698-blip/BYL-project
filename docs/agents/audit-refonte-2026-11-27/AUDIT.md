# BYL — audit graphique global, phase 1

27 novembre 2026. Proposition à validation humaine ; aucune réalisation autorisée par ce document.

## 1. Diagnostic et portée

**Appréciation : socle solide, cohérence à renforcer.** La refonte recommandée conserve BYL et donne davantage de priorité à la prochaine action utile. Elle améliore la composition, la lisibilité et les interactions, sans remplacer les parcours ni les bibliothèques.

Inventaire syntaxique actuel : **76 déclarations de route, 70 motifs distincts dans App.jsx ; 224 modules JS/JSX dans pages/components parsés sans erreur**. Les routes club internes et les variantes SEO complètent cet inventaire. Les fichiers JSON joints assurent la traçabilité. Une présence dans l’inventaire n’équivaut pas à une inspection visuelle de tous les états.

Cette phase comprend une revue statique transversale, des lectures ciblées des écrans et composants par quatre spécialistes, une concertation et des contrôles indépendants. Un complément synthétique a ensuite exercé le Dashboard Coach sur émulateurs locaux, avec captures qualifiées à 1440/768/390/320 px. **Elle ne certifie pas le rendu intégral actuel sur tous les appareils et rôles.** Ce complément limité a révélé un défaut tablette ; il ne remplace pas la baseline répétée froid/chaud, les autres rôles, le clavier, le lecteur d’écran, le sombre et le RTL. Voir RUNTIME_REPORT.md. Les preuves historiques ne remplacent pas une référence actuelle.

Référence : HEAD `5719c9cf31922dc50fa6ba1277fb0e9723bab05c`, branche `codex/firebase-performance-audit`, nombreux changements locaux antérieurs conservés. La photographie de 1 297 fichiers hors documentation/audits/secrets complète HEAD. Aucun fichier applicatif modifié pour cet audit.

### À conserver

- Identité BYL, images publiques et marque ; palette noire active, secondaires neutres, raccourcis + et Ajouter une séance gris translucide.
- Couleurs de catégories et statuts, avec libellés : sport/activité, nutrition, programmes ; rouge réservé aux opérations destructives.
- Famille Inter/Segoe actuelle et poids titre 900 issu du dernier choix utilisateur, métriques/actions 600. Les anciennes recommandations à 600 ne remplacent pas cette décision.
- Primitives de surface, liens de consultation séparés des créations, flèches de 44 px, soulignement des liens au survol/focus.
- Labels persistants et protection de soumission déjà présents dans les formulaires revus ; informations conservées lors de l’actualisation.
- Chakra UI, mécanismes responsive, navigation propre à chaque rôle, lazy loading, caches et scopes.

### Constats prioritaires vérifiés dans le code

| ID / priorité | Preuve actuelle | Diagnostic et évolution proposée |
| --- | --- | --- |
| A01 Haute | `src/components/ui/AppPrimitives.jsx:136` | Un Heading devient Link lorsqu’il est navigable. Garder un vrai h2/h3 contenant son lien ; contrôler la hiérarchie sans modifier la destination. |
| A02 Haute | `src/pages/CoachNutritionPage.jsx:462`, 468, 474 | Compteurs avec libellés mobiles à 9 px. Recomposer les colonnes plutôt que réduire le texte. |
| A03 Haute | `CoachMobileNav.jsx:276`, `ClientMobileNav.jsx:91`, `ClubMobileNav.jsx:56` | Labels 11–12 px et une ligne : risque langues longues/zoom. Préserver les destinations et donner de l’espace aux libellés. |
| A04 Haute | `dashboard/ClubMobileCalendar.jsx:52` | Sept jours à adapter : 7 × 44 + 6 × 4 = 332 px avant marges. Une règle globale de taille ne résout pas un viewport 320 px ; conserver callbacks et sélection avec présentation adaptée. |
| A05 Moyenne | `AppPrimitives.jsx:196`, 199 | Titres et descriptions tronqués à deux lignes. Reflow pour information essentielle ; aperçu tronqué seulement avec accès explicite au contenu complet. |
| A06 Moyenne | `theme.js:96`, 247 ; `appTheme.js:55` | Rayons de contrôle 18, 14 et 16 px selon entrée. Formaliser les rôles, puis migrer les usages sans remplacement aveugle. |
| A07 Moyenne | `CoachMobileNav.jsx:101` | Ombre bleue sur action noire. Raccorder l’ombre au rôle action neutre. |
| A08 À vérifier visuellement | `actionPalette.js:4`, `appTheme.js:5` | Action noire et surface sombre identiques, contraste des fonds 1:1. Le texte reste lisible ; évaluer contour/élévation avant de conclure à un défaut d’identification. |
| A09 Haute pour couverture multilingue | `src/pages/AdminEmails.jsx:48`, 68, 269 ; `AdminCoach.jsx:1079` | Libellés français et format fr-FR locaux. Étendre la traduction sans changer type d’e-mail, dates stockées ou opérations. |
| A10 Moyenne | `StatisticsPageClient.jsx:503` | Positions gauche/droite malgré dir dynamique : traiter propriétés logiques et sens des éléments en arabe. |
| A11 Moyenne | `ProgramBuilder.jsx:2050`, 2105, 2576 | Tableaux min-width 320/360/560 px. Conserver comparaison desktop, défilement local nommé et accès clavier ; adaptation mobile sans suppression de champs. |
| A12 Moyenne | `AdminClient.jsx:899`, `AdminCoach.jsx:847` | Confirmations natives de facture différentes du reste. Harmonisation future isolée, même confirmation et même handler, sans changer une règle financière. |
| A13 Risque, non défaut démontré | `theme.js:179` | overflowX clip peut masquer un dépassement. Mesurer les éléments et leur visibilité, pas seulement scrollWidth du document. |
| A14 Haute — confirmé sur fixture | `CoachDashboard.jsx` autour de 8470 ; `coach-qualified-768.png` | À768 px, Aujourd’hui se décompose lettre par lettre, Séances à venir et son action sont coupées. QA FAIL responsive sur ce scénario. Grille deux colonnes/hauteur automatique recommandée ; préserver montages/données/handlers. |
| A15 À vérifier | `CoachNutritionPage.jsx:670` | Rouge local sur fond translucide : calcul théorique 3,133:1 sur blanc, pas mesure du fond rendu. Recalculer toutes compositions avant validation. |
| A16 Risque de régression | `ClubDashboard.jsx:351`, 553 ; `useClubCalendarPeriod.js:8` | Thème local et chargement liés à la vue. Harmoniser la présentation sans provoquer remontage ou nouveaux abonnements. |
| A17 Moyenne — confirmé sur fixture | `CoachDashboard.jsx:7669–7693` ; `coach-qualified-1440.png` | Ajouter une séance reste noir plein dans l’état vide. Harmoniser aussi cette branche avec le gris translucide validé, sans modifier son action. |

Les numéros de ligne décrivent l’arbre audité, non une version future. Les constats runtime A14/A17 se limitent aux fixtures observées ; les autres preuves restent statiques. Le logo absent dans le banc synthétique est un asset non copié, pas un défaut applicatif établi.

### Lecture par espace

**Public et acquisition.** Conserver l’imagerie et l’expression plus ample de l’accueil (`HomePage.jsx:235–302`), avec une action dominante et des preuves lisibles. Adapter le cadrage mobile, les longs titres, le contraste sur image et la densité des sections. Authentification/contact possèdent déjà labels, erreurs et soumission protégée ; harmoniser leur largeur et les en-têtes. Catalogue : séparer visuellement objectif/fréquence/durée/prix et achat, sans toucher catalogue ni Stripe. Attention : `/tarifs` et `/pricing` redirigent aujourd’hui vers `/programmes-premium`, qui est protégé ; ne pas reprendre l’ancienne cartographie comme vérité actuelle.

**Coach.** Le dashboard doit distinguer journée/prochaine action, synthèse, applications et historique. Les listes clients/programmes gagnent à partager une barre d’outils, une ligne d’identité et une hiérarchie d’actions. Les éditeurs sport et nutrition demandent une densité propre ; les transformer tous en grandes cartes rendrait le travail plus lent.

**Client.** Priorité à la prochaine séance, la reprise, la progression et la saisie nutritionnelle. Clarifier consultation versus action, unités et périodes. Préserver historique, cycles, statistiques, abonnement et accès aux programmes. Les états sans données doivent guider sans fabriquer de métrique à zéro.

**Club.** Même vocabulaire visuel, mais navigation de gestion spécifique : équipe, adhérents, calendriers, offres, suivi, exports et paramètres. Préserver contexte club/adminClubId, sélection de professionnel, périodes, inscriptions et opérations groupées. Une adaptation mobile n’autorise pas à supprimer des colonnes ou actions.

**Administration.** Interface de travail dense, avec identité et contexte persistants. Séparer synthèse, actions, diagnostic, données brutes et opérations sensibles. AdminClient comporte résumé/programmes/Stripe/e-mails/données brutes ; AdminCoach ajoute clients/actions/capacité. Les vues de géographie, d’envoi et d’exercice ont leurs outils spécialisés. La priorité est la précision et la sécurité de sélection, pas la décoration.

## 2. Propositions des agents

| Spécialiste | Proposition indépendante | Condition principale |
| --- | --- | --- |
| Designer | « Clarté active BYL » : action utile, contexte, outils ; surfaces solides, hiérarchie et typographie cohérentes | Ne pas imposer une nouvelle graisse avant comparaison de la police effectivement rendue ; adapter au web |
| Architecte | Tokens puis adaptateurs de présentation ; conservation des navigations par rôle | Identités des composants, hooks, caches, scopes, paramètres et préchargements intacts |
| Développeur | Migration par primitives sous contrats stables, pas d’extraction massive des monolithes | Revue des props, handlers, états et accès clavier avant intégration de chaque lot |
| QA indépendant | Recette par route × rôle × état, preuves runtime synthétiques et comparaison de performance | Droit de blocage sur régression, couverture absente ou conclusion non étayée |

Avis détaillés et échanges : CONCERTATION.md. Les propositions ne deviennent pas une autorisation de développement.

## 3. Objections et solutions

| Objection réelle | Solution proposée retenue pour le plan |
| --- | --- |
| Une navigation uniforme masquerait les différences coach/client/club | Grammaire commune, configurations et destinations propres aux rôles |
| Une normalisation CSS globale ne répare ni titres ni clavier | Correction sémantique locale puis tokens ; aucun remplacement massif aveugle |
| Une nouvelle disposition peut remonter les hooks et relire Firebase | Garder montage, scopes et données ; mesurer mêmes scénarios froid/chaud |
| Un miroir RTL global altérerait des médias ou icônes métier | Adapter uniquement navigation directionnelle et propriétés logiques |
| Le calendrier à sept colonnes ne tient pas avec toutes cibles de 44 px à 320 px | Comparer grille compacte avec exception documentée ≥24 px et espacement, ou rail interne ; variante encore ouverte, hors pilote |
| Un thème noir peut manquer de séparation en mode sombre | Évaluer contour/élévation des actions dans le pilote, sans recoloration globale arbitraire |
| Les anciens rapports ne prouvent pas l’état actuel | Nouvelle baseline synthétique avant réalisation ; faits statiques explicitement séparés |

## 4. Direction artistique recommandée

**Une application calme, précise et active : la prochaine action se repère immédiatement, les informations restent faciles à parcourir.**

La marque et les accents métier constituent la signature BYL. Les surfaces de données restent opaques ; la translucidité se limite aux couches de navigation et aux actions discrètes déjà validées. L’effet premium vient de l’alignement, du rythme, de la qualité typographique et de la réponse des contrôles.

Composition cible du dashboard : accueil bref et action globale ; journée et prochaines séances ; indicateurs contextualisés ; outils métier ; historique. Il s’agit d’une hiérarchie proposée, pas d’une suppression ou d’un réordonnancement métier validé. Desktop : lecture comparative. Tablette : grille réellement composée. Mobile : sections verticales, actions accessibles au toucher, détail à portée sans surcharge.

Conserver les titres actuels tant que la police réellement rendue n’est pas mesurée. Une famille déclarée Inter n’est pas une preuve de chargement : aucune déclaration @font-face ou référence woff trouvée par la recherche ciblée src/public/index.html. Évaluer les rendus avant de proposer un changement de police ou de poids ; aucune modification CSP.

## 5. Évolutions proposées du design system existant

`docs/UI_DIRECTION.md` reste la référence canonique ; cette proposition ne remplace pas son état validé et ne crée pas un DESIGN_SYSTEM concurrent.

| Domaine | Proposition concrète à valider |
| --- | --- |
| Couleurs | Conserver action #111827, secondaires translucides, focus bleu et couleurs métier ; compléter rôles destructif/état et contrastes sombres |
| Typographie | Page 24–30 px, section 20 px, corps 16 px, secondaire 14 px ; 12 px seulement auxiliaire. Interlignes adaptés, chiffres tabulaires, contenu essentiel non tronqué |
| Espacements | Échelle 4/8/12/16/24/32/48 px, exposée en unités relatives lorsque pertinent ; marges mobile 16, tablette/desktop 24–32 proposées |
| Densité | Deux modes de composition : confortable pour suivi/formulaires, compact pour tableaux métier ; cibles tactiles préservées |
| Rayons | Rôles explicites section/carte/contrôle/pill ; partir des valeurs existantes et valider la convergence dans le pilote |
| Actions | primary, secondary, tertiary, destructive ; hover, pressed, focus, loading, disabled ; une action dominante par zone fonctionnelle |
| Structures | En-tête, barre d’outils responsive, titre de section sémantique, métrique, ligne de données, région de table |
| États | Chargement initial, vide, contenu, actualisation, erreur avec contenu conservé, mutation, confirmation ; aucun pourcentage ni succès fictif |
| Formulaires | Labels/aides/erreurs associés, validation existante conservée, boutons visibles au clavier mobile, protection de soumission locale |
| Dialogues | Titre, description, actions, focus initial/restauré, sortie compatible avec sauvegarde ; aucun changement systématique des règles de fermeture |
| Mouvement | Feedback instantané ; transitions couleur courtes existantes 140 ms ; pas de rebond/translation décorative ni nouvelle dépendance |
| Accessibilité | Focus visible, noms accessibles, pas de couleur seule, zoom/reflow, réduction mouvement/transparence, propriétés logiques RTL |

## 6. Plan de refonte

Le détail de **chaque motif de route** est dans ROUTE_PLAN.md ; les 224 modules sont recensés dans component-inventory.json. Les sous-vues club et les composants transversaux sont détaillés dans COMPONENT_PLAN.md.

Ordre proposé : préparation et référence synthétique → pilote Coach → stabilisation du socle → suivi coach/client → programmes et nutrition → clubs/calendriers → public/compte → administration → recette intégrée. Les lots indépendants pourront se paralléliser seulement après stabilisation des fichiers partagés, avec un propriétaire unique et des worktrees synchronisés sur la version acceptée.

Une estimation fiable nécessite la validation du pilote et des états de recette ; les gros fichiers (CoachDashboard environ 12 500 lignes, SessionPlayer 7 250, ProgramBuilder 5 200) rendent une refonte simultanée risquée. Pas de promesse de délai fondée uniquement sur le nombre de pages.

## 7. Risques techniques et fonctionnels

- Le dépôt contient beaucoup de travail non commité : photographie et transfert vérifié vers branche d’intégration dédiée avant réalisation. Ne pas reconstruire le projet depuis HEAD seul.
- Les tokens partagés ont un impact transversal ; ne pas modifier simultanément thèmes/primitives et lots non stabilisés.
- Caches, listes virtualisées, composants stables de calendrier, drag/drop et état des formulaires peuvent régresser si leur identité change.
- La consultation réelle n’est pas toujours sans effet : le GET résumé club peut déclencher expiration métier (`backend/routes/clubs.js:925–930`). Pas de tests sur données réelles.
- Offres/paiements/permissions : modification de présentation uniquement ; confirmations et règles conservées, revue séparée des zones sensibles.
- Les traductions doivent couvrir sept langues et les variantes RTL ; une clé présente ne prouve pas qualité ou absence de troncature.
- Mode sombre, surfaces compositées, clavier virtuel, zoom et focus sous éléments fixes nécessitent preuve runtime.
- Exports PDF, impressions, routes techniques et aliases doivent être préservés ; aucune réécriture de leurs contenus implicite.

## 8. Critères QA

Recette bloquante : routes/sous-vues et rôles autorisés couverts ; aucune fonction disparue ; clavier/lecteur d’écran/focus ; 320/390/768/1024/1440 px ; zoom 200 % et reflow ; clair/sombre ; sept langues dont arabe RTL ; états initial/vide/erreur/actualisation/mutation ; tableaux et calendriers utilisables sans survol seul ; maintien des saisies et des confirmations.

Calculer les contrastes sur les fonds réellement composés. Quelques tokens satisfaisants ne certifient pas toute l’application. Mesurer froid/chaud sur mêmes fixtures : contenu utile, interactivité, requêtes HTTP, lectures instrumentées, listeners actifs et libérés, bundles. Delta de lectures/listeners attribuable à la présentation : zéro attendu. Une mesure instrumentée n’est pas une facture Firebase.

Le QA vérifie indépendamment chaque lot et peut rendre FAIL/BLOCKED. Aucune mise en production sans autorisation utilisateur. Les contrôles effectivement réalisés dans cet audit, leurs résultats et les non-vérifiés figurent dans QA_REPORT.md.

## 9. Page pilote recommandée

**Dashboard Coach `/coach-dashboard`.** Il concentre navigation, indicateurs, cartes, actions secondaires, planning, états de chargement et accès aux domaines ; il dispose également des préférences graphiques les plus précises de l’utilisateur.

Pilote borné : composition/hiérarchie, titres et feedback, cartes et état de chargement déjà disponibles, adaptation tablette/mobile. La correction du rail tablette écrasé et l’alignement du bouton d’ajout dans l’état vide deviennent des critères explicites. Ne pas déplacer les hooks ou changer les requêtes, compteurs, calculs, droits, destinations ou règles de calendrier. Les modales métier, l’édition de séance et les opérations financières restent hors réalisation du pilote, mais leurs accès doivent rester fonctionnels.

Avant son code : validation humaine de la direction, branche d’intégration/snapshot, fixture actuelle et captures de référence. Après : comparaison visuelle mobile/tablette/desktop, validation designer, contrôle architecte des contrats, QA indépendant et seconde validation humaine avant généralisation.

## Références Apple utilisées

Le designer a lu les deux skills installés et onze références HIG : accessibility, layout, typography, color, designing-for-ios, buttons, loading, motion, modality, lists-and-tables et cross-platform. Principes adaptés au web, sans imposer les conventions natives macOS/iOS.

- `layout.md › Visual hierarchy` : « Order content by relative importance. »
- `typography.md › Conveying hierarchy` : combiner taille, graisse et couleur ; maintenir la hiérarchie lors de l’agrandissement.
- `loading.md › Best practices` : « Show something as soon as possible. »
- `motion.md › Best practices` : « Make motion optional. »
- `buttons.md › Role`, `modality.md › Best practices` : rôle des actions et sortie claire.
- Apple Design : Response, Typography, Design foundations, Reduced motion & accessibility.

Les tailles proposées et la direction « Clarté active BYL » sont des choix de design à valider, pas des prescriptions universelles Apple. La cible BYL 44 px ne doit pas être présentée comme une équivalence normative entre pixels web et points natifs.
