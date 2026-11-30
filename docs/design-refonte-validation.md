# Refonte BYL — intégration et validation

23 novembre 2026. Travail local, non publié. Les modifications qui préexistaient dans le dépôt ont été conservées. Le périmètre couvre les familles de routes publiques, compte, client, coach, club et administration par revue du code, harmonisation du socle et corrections ciblées. Cela ne signifie pas que toutes les variantes conditionnelles ont été exercées visuellement.

## Collaboration

Trois agents responsables des parcours client/messagerie, coach/club/admin et public/compte ont échangé directement leurs constats. Relectures croisées : coach → client, client → public, public → coach. Le coordinateur possède le thème, les primitives, la navigation et l’intégration. Une seconde revue indépendante du socle a corrigé une base flex inadaptée aux en-têtes en colonne et une bordure de champ trop faible au survol.

## Changements transversaux

- Surfaces solides, ombres réduites, texte secondaire plus lisible, police système et hiérarchie commune.
- Actions principales bleues, actions destructives rouges, focus visible, appui immédiat, cibles tactiles de 44 px.
- Navigation mobile avec liens natifs, page active annoncée, libellés agrandis et zones de sécurité.
- En-têtes adaptatifs, lien d’évitement fonctionnel vers `main-content`.
- Réduction des mouvements CSS et Framer Motion ; préférences de contraste et de transparence prises en compte dans les composants partagés.
- Chargement nommé et non décoratif ; erreur d’actualisation du cache visible hors diagnostic.
- Formulaires conservés pendant les sauvegardes concernées, labels permanents, erreurs locales, prévention des doubles actions.
- Corrections détaillées et couverture de chaque famille dans les trois rapports de domaine.

## Vérifications navigateur réalisées

Serveur local existant, compte coach déjà connecté, sans sauvegarde de données métier. Observations DOM et captures en largeur 320 px ; vues complémentaires à 390 px et sur ordinateur.

| Pages | Résultat observé |
| --- | --- |
| Connexion, inscription, contact | Rendu à 320 px sans débordement du document ; champs nommés ; connexion : contrôles 44–48 px, erreur locale en l’absence d’e-mail sans envoi ; lien d’évitement déplace le focus vers le contenu |
| À propos, mentions/CGV, confidentialité, CGU | Rendu à 320 px sans débordement du document ni contrôle interactif imbriqué |
| Plans professionnels et programmes premium | Rendu à 320 px sans débordement du document ni contrôle imbriqué ; aucun achat/obtention déclenché |
| Dashboard coach | Rendu ordinateur, 390 et 320 px ; suppression des liens/boutons imbriqués vérifiée ; navigation mobile expose la page active ; document sans débordement |
| Clients, programmes, statistiques coach, nutrition coach, offres, profil coach, paramètres coach, messagerie | Vues initiales rendues à 320 px sans débordement du document ni contrôle imbriqué ; pas de mutation réelle |
| Banque d’exercices | Contrôle visuel à 320 px ; titre et recherche nommée ajoutés après observation ; liste défilante conservée |
| Annulation de paiement | Dialogue visible et bouton de sortie présent ; scripts de retour paiement réussis. Voir réserve ci-dessous sur l’observation au repos |

Une inspection ciblée ne remplace pas une vérification de chaque champ conditionnel. Le champ de fichier masqué du logo coach n’est pas directement interactif : son bouton de déclenchement est nommé. Les contrôles de recherche non nommés constatés dans les listes clients/exercices ont été corrigés après la première passe.

Capture sans donnée personnelle : `audits/design-refonte/login-mobile.jpg`.

## Vérifications automatisées

- Compilation de production et contrôle des budgets : réussis ; dernier journal `/tmp/byl-design-build-final.log`.
- ESLint des fichiers JS/JSX modifiés : 0 erreur, 7 avertissements de variables inutilisées dans Clients, CoachDashboard et ProgramBuilder. Contrôle des espaces du diff : réussi.
- Tests existants des domaines : voir les rapports ; parcours client/calendrier/journal/lecteur, coach/club/offres, paiement et activation couverts par les suites exécutées.
- `test:loading` : réussi après réparation d’un banc VM obsolète. Les modules privés réels remplacent les faux exports incomplets ; les assertions comportementales restent actives. Aucun changement du code de stockage/autorisation.
- `testMessagingLargeInbox` non exécuté jusqu’au bout : émulateurs Auth/Firestore exigés par ses préconditions et absents.

## Limites et points à reprendre

- Les pages des rôles client, club propriétaire et administrateur ont été inspectées dans le code ; toutes leurs variantes n’ont pas été visitées avec ces rôles.
- Pas de validation réelle VoiceOver, clavier virtuel sur appareil physique, zoom 200 %, mode sombre ou réduction des mouvements au niveau du système. Les règles de thème correspondantes sont implémentées, mais ce document ne les certifie pas visuellement.
- Les parcours Stripe, les envois, les suppressions et les modifications de profils/dossiers n’ont pas été exercés sur les données réelles.
- Sur `/cancel`, la session navigateur a quitté le dialogue entre observations. Une trace temporaire a identifié un événement React déclenchant le gestionnaire de sortie ; aucun timer n’existe dans les modules servis ni le bundle. Le scénario d’absence d’interaction n’est donc pas certifié par cette observation. Les traces ont été retirées ; sortie explicite par bouton et fermeture overlay/Escape désactivées. Rejouer le contrôle au repos dans une session de recette isolée.
- Des parcours admin conservent certaines confirmations natives ; le tiroir mobile historique du constructeur a une gestion de focus spécifique qui nécessite une recette de ses sélections imbriquées avant modification.
- Une suppression autonome de compte n’a pas été implémentée : les paramètres dirigent maintenant honnêtement vers le support, au lieu d’afficher un succès fictif.

## Documents

- `UI_DIRECTION.md` : règles communes, rôles de couleur et contrastes mesurés.
- `design-client-audit.md` : client et messagerie.
- `design-coach-audit.md` : coach, club, administration et éditeurs.
- `design-public-audit.md` : pages publiques, compte et profils.

## Harmonisation typographique — reprise du 27 novembre 2026

- Hiérarchie commune : corps 400, libellés 500, titres/actions/chiffres 600. La taille, l’espacement et la position portent la priorité visuelle ; les chiffres ne sont plus systématiquement plus gras que les titres.
- Règles partagées dans `src/styles/typography.js` et thème Chakra ; remplacement des surcharges excessives dans les pages et composants. Identité du logo conservée.
- Styles des exports PDF préservés après relecture ; sélection de série active distinguée à 600 contre 500 pour une série inactive.
- Compilation de production et budgets de performance réussis après ces corrections (`/tmp/byl-type-resume-build.log`). ESLint : 0 erreur, 7 avertissements préexistants. `git diff --check` réussi.
- Vérification navigateur lors de la reprise : titre Nutrition calculé à 600 ; viewport temporaire réinitialisé. Capture de la passe précédente : `audits/design-refonte/typography-balanced.jpg`.

## Retrait du programme similaire

- Copie `Igak5jxFir61ceS1dKEi` retirée du catalogue par archivage (`isActive: false`) ; original `apr993aerfhY54doUKbD` conservé.
- La vérification enregistrée dans `audits/premium-catalogue/retirement-verification.json` confirme une seule version active, le contenu de l’original intact et l’affectation client existante préservée.
- Sauvegarde de retour arrière et précontrôles conservés dans `audits/premium-catalogue/`. Aucun effacement définitif.

## Actions principales noires — 27 novembre 2026

- Thème commun et helpers : noir #111827, survol #1F2937, pression #030712 ; variantes secondaires neutres et actions destructives rouges conservées.
- Surcharges corrigées dans le catalogue premium, les créations mobiles coach/club et la messagerie flottante.
- Vérification DOM : les 20 boutons « Obtenir gratuitement » ont un fond rgb(17,24,39) et un texte blanc ; « Voir les détails » conserve son fond neutre. Bulle de messagerie noire confirmée sur le dashboard.
- ESLint ciblé sans erreur, compilation et budgets de performance réussis ; journal /tmp/byl-black-actions-build.log. Aucun achat ni création de donnée déclenché pendant le contrôle.

## Exceptions bleues des boutons — 27 novembre 2026

- Correction des raccourcis ration/programme/séance et de leurs états hover/active, des raccourcis sombres, des actions texte du dashboard, des boutons de compte, du retour et des sélections nutrition.
- Palette actionPalette.js centralisant aussi les variantes discrètes et leur texte.
- Audit syntaxique des surcharges bleues directes sur Button/IconButton dans src : aucune occurrence restante parmi les motifs contrôlés. Cet audit ne couvre pas toutes les couleurs calculées à travers des variables.
- Dashboard : couleurs calculées vérifiées sur les boutons Chakra rendus ; actions noires/neutres et suppressions rouges. « Faire une ration », « Créer un programme » et « Ajouter une séance » : fond #111827 et texte blanc.
- Capture : audits/design-refonte/black-actions-dashboard.jpg. Aucun bouton de création n’a été activé pendant le contrôle.
- ESLint ciblé : 0 erreur, 4 avertissements préexistants du dashboard.

## Variante bleue — 27 novembre 2026

- Référence noire archivée avant modifications ; palette noire conservée avec la bleue dans actionPalette.js.
- Navbar, raccourcis ration/programme/séance et messagerie : couleurs calculées #1D4ED8 / blanc confirmées dans le navigateur ; capture enregistrée au même viewport que la version noire.
- Compilation et budgets réussis (/tmp/byl-blue-actions-build.log). ESLint : aucune erreur ; avertissements préexistants du dashboard. Import devenu inutile retiré de NavbarBrandProfileCard.
