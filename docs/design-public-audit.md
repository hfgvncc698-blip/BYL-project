# Refonte BYL — pages publiques, compte et profils

Date : 23 novembre 2026. Revue du code React/Chakra et corrections locales ; les captures et vérifications navigateur sont centralisées par l’agent coordinateur. Ce document ne constitue pas une certification d’accessibilité ni une validation des services réels.

## Direction retenue

Conserver les images et l’identité BYL ; aligner les formulaires et états de compte sur les surfaces opaques, les couleurs sémantiques et les actions du thème partagé. L’accent général reste bleu, l’activité verte et la nutrition turquoise. Une refonte des messages métier ou de l’authentification n’est pas nécessaire pour améliorer la lisibilité et le retour des actions.

## Références appliquées

Les références locales `apple-hig/references/hig` ont été consultées pour les fondations (accessibility, layout, typography, color, designing-for-ios), les formulaires (entering-data, text-fields) et le retour des actions (loading, feedback), avec `cross-platform.md`. Les conventions natives sont adaptées au web, sans imposer une navigation native à une application React.

- `text-fields.md › Best practices` : « Because placeholder text disappears when people start typing » ; étiquettes permanentes et associées aux champs, autofill, ordre de tabulation natif.
- `loading.md › Best practices` : « Show something as soon as possible. » ; conserver les formulaires montés pendant la sauvegarde, afficher l’état sur l’action concernée.
- `feedback.md › Best practices` : « Consider integrating status feedback into your interface. » ; retour persistant dans le formulaire de contact.
- `accessibility.md › Cognitive` : « Minimize use of time-boxed interface elements. » ; suppression de la fermeture automatique du résultat d’annulation de paiement.
- `apple-design › Response / Reduced motion & accessibility` : retour immédiat et respect de la préférence de mouvement réduit, notamment pour les défilements programmatiques.

## Couverture des routes

| Route/famille | Fichier principal | Revue et résultat |
| --- | --- | --- |
| `/` | HomePage | Revue des CTA, défilement et hero ; retrait du déplacement au survol des CTA ; défilement respecte mouvement réduit ; travail visuel préexistant conservé. |
| `/tarifs`, `/pricing`, `/plans/professionnel` | PlanProfessionnel | Variantes annoncent leur sélection ; cibles 44 px ; choix et autres paiements verrouillés pendant une demande ; surfaces simplifiées ; titre h1 et défilement adapté. |
| `/programmes-premium` | PremiumPrograms | Achat/récupération gratuite : verrou immédiat partagé, spinner sur l’action, autres actions désactivées ; modal ne se ferme pas pendant l’envoi ; suppression du déplacement des cartes non cliquables au survol. |
| `/checkout/:productId` | Checkout | Hiérarchie h1 ; thème partagé ; comportement de lien historique conservé sans paiement simulé. |
| `/success`, `/payment-success`, `/programmes-premium/success`, `/questionnaire/success` | Success | Surface partagée et titre h1 ; vérification serveur, tentatives et redirection après confirmation inchangées. |
| `/cancel`, `/payment-cancel` | Cancel / PaymentResultModal | Suppression des deux temporisations de sortie ; action explicite ; titre de dialogue accessible, couleur secondaire adaptée au thème, retrait des animations de secousse/rebond. |
| `/login` | Login | Carte cohérente, labels persistants, contrôles de 44–48 px, espace pour bouton mot de passe, navigation clavier, garde de double soumission. |
| `/register` | Register | Labels persistants de tous les champs, date native, autofill, nom accessible du rôle, actions explicites, navigation clavier, carte responsive. |
| `/activate-account`, `/reset-password`, `/verify-email` | ActivateAccount | Surface partagée ; étapes avec h1 ; chargement annoncé ; champs conservés mais désactivés pendant sauvegarde ; actions de vérification exclusives ; bouton mot de passe accessible et traduit. Modifications préexistantes conservées. |
| `/contact` | ContactPage | Confirmation/erreur persistante ; garde de soumission ; saisie conservée lors d’échec ; zone de message agrandie. |
| `/about` | AboutPage | Revue structurelle : h1/h2 et thème partagé déjà présents ; pas de changement spécifique. |
| `/privacy`, `/terms`, `/sales-policy`, redirection `/legal` | LegalDocumentPage et wrappers | Corps mobile à taille md et largeur de lecture 80ch ; contenu légal inchangé. |
| `/account/billing` | AccountBilling | Garde de requête ; titre h1 ; bouton responsive avec libellé long et statut de redirection. |
| `/profile` | ProfilePageClient | Séparation chargement initial / sauvegarde ; formulaire visible pendant l’envoi, fieldset verrouillé pour éviter les saisies concurrentes ; brouillon et publication existants conservés. |
| `/coach/profile` | ProfilePageCoach | Même séparation ; sauvegarde/confirmation d’identité reste montée ; champs et fermeture du dialogue protégés pendant l’envoi ; titre responsive h1 ; actions logo non concurrentes. |
| `/settings`, `/settings-coach` | SettingsPageClient / Coach | Labels de langue associés ; actions du dialogue à 44 px ; suppression du faux message « compte supprimé », remplacé par explication et lien support réel. |
| `/:slug` public SEO | SeoLandingPage | Structure h1/h2/h3, liens React et thème inspectés ; présentation éditoriale conservée. Pas de validation visuelle de chaque slug/langue. |
| `/oauth/tiktok/callback` | TikTokOAuthRelay | Route technique de relais local inspectée ; comportement de transfert conservé, hors refonte de parcours utilisateur. |

## Problème de retour trompeur corrigé

Les deux pages de paramètres affichaient un toast de suppression réussie sans appeler aucun service de suppression. Elles expliquent maintenant que la demande doit être adressée au support et proposent un lien vers `/contact`. Aucun compte n’est supprimé par cette modification. L’implémentation d’une suppression autonome relève d’un travail métier/backend distinct.

## Coordination et revue croisée

- Propriété des profils/paramètres convenue avec les agents client et coach.
- Revue de Login/Register et des profils par l’agent client : ajout suite à cette revue d’un fieldset désactivé pendant l’envoi et de 48 px de réserve pour le bouton de mot de passe.
- Revue du diff CoachOffers par l’agent public : verrou de mutation, fieldset, erreurs dans les dialogues et fermeture protégée cohérents ; aucun défaut bloquant repéré dans ce périmètre.
- Couleurs, textes traduits, navigation et primitives partagées centralisés chez le coordinateur.

## Vérifications exécutées

- ESLint des 17 fichiers JS/JSX modifiés : succès. Sept fichiers `common.json` complètent les textes de résultat de paiement ; un fichier de suivi documente ce périmètre (25 fichiers au total).
- `git diff --check` : succès.
- `scripts/testPaymentReturn.mjs` : succès (état serveur autoritaire, routes, tentatives finies, accès).
- `scripts/testPaymentReturnI18n.mjs` : succès (22 clés × 7 langues).
- `scripts/testAccountActionRoutes.mjs` : succès.
- `scripts/testClientProfilePublication.mjs` : succès.

## Limites explicites

La revue du code ne vérifie pas VoiceOver réel, tous les états réseau, le rendu sur appareil physique, ni le paiement/la modification de compte réels. Aucun achat, inscription, suppression, changement de profil ou envoi de contact réel n’a été effectué. Les textes métier, les règles de paiement et les contenus juridiques préexistants sont conservés. Les pages héritant du thème ont été inventoriées ; cela ne signifie pas que chaque variante, langue et compte a été parcouru visuellement. Le coordinateur complète les observations navigateur et la validation de compilation.

## Vérification complémentaire du résultat de paiement

Après observation navigateur d’un départ inattendu de `/cancel`, inspection du code source et du chunk compilé : aucune temporisation ni effet de navigation restant dans Cancel/PaymentResultModal. Les seules sorties du composant étaient le bouton et `Modal.onClose`. Le dialogue refuse désormais la fermeture par clic sur l’arrière-plan ou Échap ; le bouton visible reste la sortie explicite. La cause exacte de l’observation pendant les mises à jour à chaud n’est pas établie par l’analyse du code. Le coordinateur vérifie une navigation fraîche sans modification de fichier pendant l’attente.

Le texte de succès par défaut indique désormais une continuation explicite dans les sept langues, sans annoncer de redirection automatique. Les tests de retour de paiement, traductions et ESLint passent après ce changement.
