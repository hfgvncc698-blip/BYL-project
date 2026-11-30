# QA — assignation depuis le builder

Verdict : PASS sur le périmètre contrôlé. 2026-11-30.

## Revue indépendante
builder_qa a relu le delta contre le snapshot local et exécuté indépendamment testBuilderPublication, testBuilderSaveConfirmation, testBuilderInteractionCaching et testConfirmedProgramWrites : PASS. Tests additionnels indépendants du helper réel : erreur assignation/reprise avec une seule création, double soumission, sauvegarde non confirmée, version modifiée, bibliothèque sans assignation : PASS.
Source finale ProgramBuilder SHA-256 : 0e88fc2e6484cb2c15264c93410c5ac185ca197dcf014119c8f7b5a5ca557880.
Corrections QA intégrées et revérifiées : contexte client tardif, rafraîchissement roster après ajout client, recherche noms internationaux, annulation présélection différée au submit.
Développeur : tests ci-dessus et ProgramAssignmentSync PASS ; lint zéro erreur, un avertissement préexistant. Root : testBuilderPublication et diff check PASS.

## Recette navigateur réelle — root
Exclusivement fixture locale 5174, Firebase demo-byl-performance et émulateurs, données synthétiques. Aucun programme réel créé ou assigné dans la production.
- Nouveau programme « Essai assignation directe — fictif » : choix assignation, recherche0000, Synthetic0000 sélectionné, placement Ajouter séparément. Création puis assignation abouties, dashboard affiche1client assigné et activité correspondante.
- Contrôles désactivés pendant écriture observés.
- Nouveau programme « Essai bibliothèque seule — fictif » : choix bibliothèque par défaut, sauvegarde aboutie, dashboard affiche0client assigné.
- Réouverture via fiche programme puis Modifier : actions Assigner et Enregistrer les modifications distinctes.
- Modale existante : sélection client, viewport390x844, défilement montrant sélecteur et aide entièrement accessibles. Option prochain cycle sélectionnable. Annuler ferme la modale sans assignation.
- Viewport restauré après tests.

## Revue visuelle
builder_design : PASS captures desktop/mobile, hiérarchie claire, CTA noir, actions secondaires grises, client visible, footer empilé, pas de débordement horizontal apparent. Réserve sur placement partiellement visible dans capture initiale levée par défilement réel et capture placement-mobile.jpg.
Captures : assign-desktop.jpg, assign-mobile.jpg, placement-mobile.jpg.

## Limites
QA indépendant a exécuté les tests et revu le code, mais pas piloté le navigateur. Les parcours navigateur ont été réalisés par root. Pannes réseau/reprise vérifiées par tests du helper, pas par injection de panne navigateur. Pas de benchmark chiffré Firebase ou performance ; primitives transactionnelles existantes conservées, absence de nouvelle requête globale vérifiée au code. Pas de recette exhaustive de toutes les langues dans le navigateur. Présélection contextuelle supportée si le parcours appelant fournit le client ; aucun nouveau raccourci de page client ajouté. Aucun push, merge ou déploiement.
