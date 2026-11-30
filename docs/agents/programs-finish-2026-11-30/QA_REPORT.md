# QA — PASS ciblé
Version finale ProgramsPage.jsx : 7b71cfa722fa2b7c714f52d6d76f0f5cf77798444329584c55209ab2e76e4029.
## Vérifications indépendantes
programs_finish_qa : eslint et git diff --check exit0 ; AST pré-return identique hors breakpoint md→xl ;60 attributs comportementaux identiques à baseline. Aucun changement requête/cache/listener/guard/handler. Branche modèle supplémentaire préservée statiquement.
QA examine captures1280/768/390/360/1024 et dialogue360 : aucun blocage. Designer PASS360/390/768/1280.
## Vérifications navigateur par orchestrateur
Fixture synthétique localhost5174, aucune donnée réelle ni mutation. document.scrollWidth égale innerWidth360/390/768/1024/1280. Aucun tableau768/1024. Recherche introuvable →0 résultat et état vide, effacement rétablit7 modèles. Filtre programmes clients →étatvide. Création ouvre choix manuel/guidé, fermeture. Assignation ouvre12 clients synthétiques + placement, validation désactivée sans choix, Annuler ferme. Menu mobile affiche Dupliquer/Supprimer, Escape ferme. Logs console erreur retournés : [] (limite8).
## Preuves
before-desktop.jpg, before-mobile.jpg ; after-desktop.jpg1280, after-tablet.jpg768, after-mobile.jpg390, after-360.jpg, after-1024.jpg, assign-modal-360.jpg.
## Limites
Pas de build global, benchmark/performance ni mesure Firebase ; conservation des accès contrôlée statiquement. Pas de recette sombre, autres langues, mutations (création/assignation/duplication/suppression), ni cas programme-client avec sauvegarde modèle absent de la fixture. Les interactions ont été exécutées par root, pas rejouées par QA. Libellé long du Select placement visuellement rogné360, préexistant et composant inchangé. Validation visuelle utilisateur attendue. Aucun commit/push/merge/déploiement.
