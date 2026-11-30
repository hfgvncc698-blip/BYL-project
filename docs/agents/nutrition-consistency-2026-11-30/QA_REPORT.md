# Recette — cohérence nutrition et accès

## Verdict
PASS ciblé des lots calendrier, projection patient/corporelle et parcours invitation, après revue indépendante programs_finish_qa. Pas de certification de données historiques réelles ni déploiement.

## Causes et corrections
- Desktop utilisait calendarSessions enrichi par nutritionCalendarHistory ; mobile utilisait sessions brutes. Source et statut désormais communs, compteurs compris.
- Formulaires et sauvegarde ne partageaient pas les aliases du profil. Projection commune des dates, langue, niveau, objectifs, taille/poids ; options historiques conservées. PATCH applique uniquement les champs présents et synchronise leurs aliases, préserve zéro et effacements explicites. Gardes propriétaire/club/admin inchangés.
- Résumé corporel reprend les valeurs manquantes depuis les bilans déjà chargés par le listener nutrition. Priorité mesures > profil > dernier bilan daté ; provenance client/acteur contrôlée, aucun point de courbe ni date inventés. Aucune nouvelle requête.
- Partage nutrition des comptes en attente envoyait un reset Firebase brut, hors fin d’activation BYL. Il passe désormais par /activate-account avec code frais et continuation strictement /nutrition. Compte activé reçoit le lien nutrition normal. Échec de génération signale une erreur plutôt qu’un faux succès.

## Preuves
- Build : PASS budgets, /tmp/byl-nutrition-consistency-build.log.
- Smoke : 53 PASS ; régressions release PASS ; contrat déploiement 19 PASS. Journaux /tmp/byl-nutrition-consistency-{smoke,regressions,deploy}.log.
- Calendrier : testNutritionMobileCalendar, NutritionCalendarHistory, NutritionAssessmentCalendar, CalendarEventAppearance et CoachCalendarLiveSync PASS. Nouveau test extrait les useMemo réels, couvre validation/brouillon/annulation/autre client/autre coach/jour.
- Profil : testClientProfileRead, testClientOptionalProfilePatch et testClientProfilePatchRoute PASS. QA a testé refus autorisation, absence d’appel Auth pour champs de profil seuls et préservation de l’identité absente. Deux revues ont complété les aliases d’effacement.
- Email : testNutritionAccessLinks, ActivationEmailFlow PASS. Parcours testNutritionInvitationJourney exécuté par développeur puis QA indépendant sur Auth 9298 + Firestore 8180, projet demo-byl-nutrition-invite, SMTP capturé en mémoire. Création, envois successifs codes distincts, vérification sans consommation, définition du mot de passe, authentification, activation serveur, destination nutrition, refus du code consommé, second partage sans reset : PASS. Nettoyage des fixtures vérifié. Journal QA /tmp/byl-qa-nutrition-invitation.log.
- Premier échec de code invalide en test expliqué : émulateur Auth partagé utilisait son projet par défaut pour les appels par apiKey. Le serveur dédié corrige ce problème de harnais ; ce n’est pas une preuve de cause de l’incident réel.
- Navigateur : aperçu fictif localhost5174 à 521 px affiche le bilan validé comme VALIDÉE ; résumé corporel affiche 22 % de masse grasse et 31 kg de masse musculaire depuis un bilan, sans mesure/profil correspondant. Fixture restaurée. Aucun compte réel ni email réel utilisé.

## Limites
La cause exacte du lien reçu par le patient réel n’a pas été analysée via son jeton et reste non démontrée. Un lien consommé ne devient pas réutilisable ; après publication, utiliser un nouvel envoi d’accès si nécessaire.
Les anciens aliases contradictoires sans horodatage par champ ne permettent pas de déduire lequel est le plus récent ; priorité canonique documentée dans clientProfileRead.js. Aucune migration silencieuse.
Le comportement préexistant d’autosave d’un ancien bilan et les trois écritures parallèles non atomiques de NutritionAssessmentEditor n’ont pas été modifiés. Ce lot protège PATCH, pas ce chemin direct Firestore.
Transition React A→B non testée visuellement ; contrôles de provenance/cleanup et tests purs effectués. Warnings de développement existants listStyle/doctype dans aperçu, pas de nouveau crash constaté.

## Livraison
Frontend ET backend nécessaires. Aucun merge, push ou déploiement. Aucun SMS/email réel, aucun reset de compte réel. L’émulateur Auth dédié est arrêté après recette.
