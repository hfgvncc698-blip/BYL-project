# Direction artistique et interactions BYL

> **État courant validé — repère de coordination, 27 novembre 2026.** Les sections ci-dessous retracent plusieurs essais ; les choix les plus récents priment. Palette active noire (`src/styles/actionPalette.js`) ; petits + et Ajouter une séance translucides noir 10 %, contour 22 %, texte sombre ; autres actions principales pleines, secondaires neutres, catégories/statuts colorés. Police Inter/Segoe UI ; titre 900, métriques/actions 600 (`src/styles/typography.js`, `src/theme.js`). Titres/flèches consultent, + crée ; descriptions non tronquées ; flèches avec feedback au survol/focus ; textes cliquables soulignés, sauf marque de navigation et entrées du menu (feedback/focus conservés) ; sept langues couvertes pour les nouveaux libellés. Références finales : « Référence en ligne et ajouts translucides », « Clarté du dashboard », « Survol des flèches et traductions », « Retour visuel des liens textuels ». Cet encadré consolide les décisions existantes, sans refonte nouvelle. Les captures historiques ne sont pas des fixtures anonymisées.


Révision du 23 novembre 2026. Le dashboard coach et les composants `src/components/ui/AppPrimitives.jsx` définissent le socle des écrans authentifiés. Les références Apple HIG et apple-design sont adaptées à React/Chakra UI et aux usages du web, sans prétendre reproduire une application iOS native.

## Intention et identité

Faire ressortir la prochaine action utile et la progression sportive/nutritionnelle. Conserver l’identité BYL, les visuels publics et les accents métier : bleu général, vert activité, turquoise nutrition, violet programmes. Un bandeau d’accueil peut être expressif ; les données et formulaires restent sur des surfaces solides. Ne pas ajouter de décoration sans fonction.

## Couleurs et surfaces

| Rôle | Clair | Sombre | Contraste mesuré |
| --- | --- | --- | --- |
| Fond | `#F6F9FC` | `#0B1120` | — |
| Surface | `#FFFFFF` | `#111827` | — |
| Tuile | `#F3F6FA` | `#1B2535` | — |
| Texte principal | `#111827` | `#F8FAFC` | — |
| Texte secondaire | `#526176` | `#B8C4D4` | 6,31:1 sur blanc ; 10,04:1 sur la surface sombre |
| Action principale | `#111827` + blanc | identique | 17,74:1 |
| Focus | `#1D4ED8` | `#93C5FD` | 9,84:1 en sombre |
| Contour des champs | `#7C8899` | `#738197` | 3,60:1 sur blanc |

Ces chiffres concernent les couples exacts ci-dessus, pas l’ensemble des couleurs locales du site. Le thème expose des rôles sémantiques ; `useAppTheme` conserve son API pour les pages existantes. Surfaces arrondies de 22 px, contrôles de 14 px, ombres légères. Aucun flou dans les cartes de contenu ; la translucidité est réservée à la navigation et aux couches flottantes, avec alternative opaque si demandée par le système.

## Typographie et composition

Police système, puis Inter/Segoe UI ; dimensionnement optique. Texte courant 1 rem, sous-texte usuel 0,875 rem et interligne 1,5. Titres en graisse 600 (semi-gras), sans surcharges locales à 850/900 ; hiérarchie portée par la taille, l’espacement et un interlettrage discret. Chiffres de métriques tabulaires, 2 rem, graisse 600 comme les titres : la taille et la position portent leur priorité, pas une graisse 900/950. Les pages historiques peuvent encore posséder des styles locaux plus forts : la revue ne certifie pas leur conformité exhaustive.

Mobile : en-tête → prochaine action → sections empilées → navigation inférieure avec marge de sécurité. Ordinateur : en-tête → synthèse → grille de sections. Les actions d’en-tête peuvent revenir à la ligne ; aucune information essentielle ne dépend d’un survol.

## Clic, clavier et navigation

- Utiliser un lien pour changer de page, un bouton pour agir. Pas de contrôle interactif imbriqué dans un autre.
- Focus visible de 2 px, décalé de 3 px ; lien d’évitement vers le contenu principal.
- Retour de page et flèche de navigation : cible de 44 × 44 px. Les contrôles Chakra tactiles ont un minimum de 44 px ; ne pas réduire les cibles par des valeurs locales.
- Retour visuel dès l’appui, action lors du clic. Ne pas déplacer les cartes de contenu au survol.
- Les onglets de navigation indiquent la page active (`aria-current`), conservent les liens natifs et prennent en compte les zones de sécurité mobiles.
- Un pictogramme décoratif est masqué aux lecteurs d’écran ; une action à pictogramme seul a un nom accessible.
- La réduction des mouvements s’applique aux transitions CSS et Framer Motion. Les gestes existants conservent leur logique ; pas de nouvelle animation obligatoire.

## Chargements, formulaires et erreurs

- Afficher immédiatement une structure ou un statut de chargement nommé ; ne pas afficher de pourcentage fictif.
- Garder les données déjà disponibles pendant une actualisation. Une erreur d’actualisation reste visible, même hors mode diagnostic.
- Sur une mutation, montrer l’activité sur l’action concernée, empêcher les doubles soumissions et préserver le formulaire en cas d’erreur.
- Les champs ont un label persistant, un type et une indication d’autocomplétion appropriés. Le placeholder ne remplace pas le label.
- Une erreur doit permettre de comprendre la suite ; les messages de succès doivent correspondre à une opération réelle.
- Les dialogues ont un titre, une sortie claire, le focus géré par Chakra et une protection contre la fermeture pendant une sauvegarde non interruptible. Les protections sont explicites dans les formulaires corrigés, pas injectées automatiquement dans tous les dialogues.
- Les confirmations de suppression sont réservées aux actions qui le nécessitent. Ne pas modifier les droits ni les règles métier au nom du design.

## Références et vérification

`apple-hig/references/hig/loading.md › Best practices` : « Show something as soon as possible. »
`feedback.md › Best practices` : « Consider integrating status feedback into your interface. »
`motion.md › Best practices` : « Make motion optional. »
`modality.md › Best practices` : « Always give people an obvious way to dismiss a modal view. »
`apple-design/SKILL.md` : Response, Reduced motion & accessibility, Typography.

Rapports détaillés : `design-client-audit.md`, `design-coach-audit.md`, `design-public-audit.md`. Vérifications globales et limites : `design-refonte-validation.md`.

## Échelle de graisse commune

Le fichier `src/styles/typography.js` centralise les rôles : corps 400, libellé 500, titre/métrique/action 600, emphase ponctuelle 700. Les anciennes surcharges 700–950 des composants et pages ont été ramenées à 600 ; les états actif/inactif qui s’appuyaient sur un texte normal conservent leur différence. La marque de navigation garde sa graisse propre. Les textes secondaires gardent leur contraste lisible ; la hiérarchie repose aussi sur la taille, l’interligne, l’espace et le placement. Les chiffres ne doivent plus avoir une graisse supérieure au titre voisin.

### Boutons — préférence du 27 novembre 2026

Les actions principales utilisent un fond noir `#111827` et un libellé blanc, avec survol `#1F2937` et pression `#030712`. Les actions secondaires utilisent les variantes neutres outline/ghost. Le rouge reste réservé aux actions destructives ; les accents métier, liens et repères de focus conservent leur rôle distinct. Les couleurs communes passent par les tokens action/actionHover/actionPressed et primaryButtonProps.

La palette des actions est centralisée dans `src/styles/actionPalette.js` : fond, survol, pression, texte et fonds discrets. Les raccourcis de création du dashboard (ration, programme, séance) utilisent les mêmes tokens que les actions principales ; aucune teinte bleue locale ne doit les remplacer. Les variantes texte/contour restent neutres pour préserver la hiérarchie. Une future comparaison bleue doit modifier cette palette, sans changer les comportements des boutons.

## Comparaison visuelle conservée — 27 novembre 2026

Préférence en cours d’évaluation : boutons noirs puis boutons bleus, avec la même disposition et la même typographie (corps 400, libellés 500, titres/chiffres/actions 600). La version active est maintenant bleue #1D4ED8, texte blanc, survol #1E40AF, pression #1E3A8A. Les actions secondaires restent discrètes et les suppressions rouges.

Les deux palettes sont conservées dans src/styles/actionPalette.js. Changer activeActionPalette en "black" restaure la palette noire pour les actions centralisées ; "blue" sélectionne la comparaison actuelle. Les anciennes couleurs locales des actions principales ont été raccordées à ces tokens, y compris Nouveau, les profils, paramètres, lecteurs et éditeurs.

Références persistantes :
- audits/design-refonte/black-actions-dashboard.jpg : référence noire.
- audits/design-refonte/blue-actions-dashboard.jpg : comparaison bleue au même viewport.
- audits/design-refonte/black-reference-source.tar.gz : archive exacte de src et docs avant la comparaison bleue. Ne pas l’extraire par-dessus le travail courant ; l’utiliser uniquement comme référence pour une restauration ciblée.

La demande de conservation de l’utilisateur est satisfaite par ces fichiers du projet, sans dépendre de la mémoire du chat. Les changements restent locaux tant qu’un déploiement n’est pas demandé.

## Choix retenu après comparaison — 27 novembre 2026

L’utilisateur retient la palette noire : actions principales noires, boutons secondaires gris, couleurs conservées pour les catégories et statuts. Exception volontaire : les petits boutons + des cartes Nutrition et Programmes utilisent actionTint (gris clair à 6 %) avec actionInk (icône sombre), contour borderAccent et survol actionTintHover. Ils restent 44 × 44 px. Nouveau et Ajouter une séance restent pleins. activeActionPalette est maintenant "black" ; la comparaison bleue reste disponible dans le fichier et les captures précédentes sont conservées. Référence actuelle : audits/design-refonte/black-soft-actions-dashboard.jpg.

## Référence en ligne et ajouts translucides — 27 novembre 2026

Dernier choix utilisateur : Ajouter une séance doit avoir le même gris translucide que les petits +. Les trois raccourcis ont désormais un fond noir à 10 %, contour à 22 % et texte/icône sombre, équivalents neutres des opacités bleues mesurées en production. Nouveau conserve le fond plein.

Comparaison DOM réelle sur https://boostyourlife.coach/coach-dashboard/ : logo et Nutrition utilisent Inter, Segoe UI, sans-serif, poids 900 ; le local employait la police système Apple (logo 900, titre 600), d’où un rendu différent malgré les valeurs numériques. Police commune restaurée à celle de la référence et token title à 900 ; tracking des headings -0.02em. Ce choix remplace les consignes précédentes sur la famille système et le poids 600 des titres. Les autres rôles typographiques restent inchangés.

Capture actuelle : audits/design-refonte/black-reference-matched-dashboard.jpg. Modifications locales uniquement ; aucune modification du site de production pendant la comparaison.

## Clarté du dashboard — 27 novembre 2026

Les titres et flèches des cartes servent à consulter ; les + servent à créer. Les cartes statistiques exposent un titre activable et une flèche nommée « Consulter … », sans rendre le conteneur interactif ni imbriquer des contrôles. Les flèches Nutrition/Programmes sont de vrais liens vers les mêmes destinations que les titres.

Clients actifs : activité au cours des 30 derniers jours. Tous les clients : ensemble des clients accompagnés. Les descriptions des métriques et statistiques ne sont plus tronquées. Nutrition indique « Suivis nutrition enregistrés » (nombre de dossiers) et Programmes « Programmes de votre bibliothèque », pour distinguer le sens du chiffre de l’action de création du +. Libellés français et anglais mis à jour.

Référence : audits/design-refonte/dashboard-clarified.jpg. Compilation/budgets réussis, ESLint sans erreur (4 avertissements préexistants). Vérification mobile 390 px : aucun débordement du document, aucun bouton/lien interactif imbriqué. Destinations des liens de consultation vérifiées sans créer de donnée.

## Survol des flèches et traductions — 27 novembre 2026

AppNavigationArrow partage un fond actionTint au survol et au focus clavier, actionTintHover à l’appui, avec curseur pointer et transition de couleur 140 ms sans déplacement. La cible reste de 44 px et le contour de focus reste visible.

Les sept libellés introduits pour clarifier le dashboard sont traduits en fr/en/de/es/it/ru/ar : stats_active_30, active_period_hint, all_clients_label, all_clients_hint, view_section, nutrition_records_hint, program_library_hint. Présence des clés vérifiée après fusion des fichiers de traduction complémentaires, avec interpolation {{section}} conservée. ESLint ciblé et compilation/budgets réussis.

## Retour visuel des liens textuels — 27 novembre 2026

Les liens textuels se soulignent au survol et au focus clavier, avec un décalage de soulignement 0.18em. Les boutons de variante link partagent cette règle ; les boutons pleins/contour gardent leurs états de fond. Les titres de section n’annulent plus le soulignement.

Les titres des derniers programmes et des programmes les plus utilisés ouvrent désormais le même programme que la flèche via un vrai bouton textuel, accessible au clavier. Les titres non interactifs restent du texte. Les contrôles d’assignation, suppression et duplication restent distincts.

## Finition conservatrice du Dashboard — 27 novembre 2026

La composition actuelle est conservée suite au rejet du pilote. Ajustements locaux : bandeau empilé jusqu’à lg ; rail tablette maintenu avec cartes non rétractables et défilement perceptible ; ajouts de séance gris translucides dans toutes leurs branches et dans le calendrier ; cibles de dépliage/Copilote/programmes à44px ; badges clients pouvant revenir à la ligne ; dates mobiles nommées intégralement et séances à venir utilisables au clavier. Police, graisses, palette, ordre desktop et comportements métier inchangés. Référence : docs/agents/dashboard-finition-2026-11-27/.

### Lisibilité des actions sombres — 2 décembre 2026

À la demande utilisateur, les actions principales restent noires en mode clair et deviennent ardoise en sombre (#475569, survol#526176, appui#334155), texte blanc et contour#94A3B8. Les actions secondaires sombres ont fond#1B2535 et contour#738197. Timer conserve sa couleur de phase et actions destructives leur rouge. Correction de contraste, composition inchangée. Recette ciblée : docs/agents/dark-actions-stepup-2026-12-02/QA_REPORT.md.

### Accueil public — 2 décembre 2026

La marque en navigation est noire le jour, blanche la nuit. Après essai monochrome puis sable rejeté par l’utilisateur, l’accueil conserve des touches bleu clair légères : surfaces blanches/bleutées, promo blanc vers #EAF3FD, CTA noir contrasté ; ardoise et bleu doux en mode nuit. Photos et composition conservées. Référence D3 : docs/agents/home-monochrome-2026-12-02/DECISIONS.md.
