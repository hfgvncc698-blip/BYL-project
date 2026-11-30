# PASS ciblé — banque autonome
SHAad6e5013947795bf4b350d3422908a1c9285314f6202f8fe413d1bd1eb583b22.
QA indépendant : eslint/diffcheck0, AST logique nonJSX identique ;56attributs comportementaux/refs identiques, JSXExerciseCard identique. Branchesbuildertrue évaluées inchangées, modal/scrollheight/observer intacts.
Designer+QA inspectent captures360/768/1280 : PASS. Contrôles44 concernent barre recherche/filtres uniquement ; boutonsDétails et composition ExerciseCard partagés restent hérités (~38px).
Root navigateur : fixture6exercices créés exclusivement sur émulateur127.0.0.1:8180 demo-byl-performance, aucune donnée réelle. FiltreDos6→3, reset6 ; rechercheintrouvable→étatvide,Effacer→6 ; détailsSquat ouverts/fermés ; ajoutmodalouvert/annulé sans enregistrement. Aucun débordement360/768. Consoleerror[] dernier contrôle. Aucune fonction métier changée.
Limites : pagination (6fixtures), runtimebuilder, médias, sombre, langues longues, benchmark/performance/Firebase non testés. Pas buildglobal. Interactions root non rejouées parQA. Avantcapturecataloguevide, aprèsfixtureenrichie : pas comparaisonperformance équivalente. Aucun push/merge/deploy.
Preuves : before-desktop.jpg, after-desktop.jpg1280, after-mobile.jpg360, after-tablet.jpg768.

## Correction ciblée : bouton Retour
Demande utilisateur : ajouter retour comme autrespages. PageBackButton partagé ajouté dans header autonome, label common.back traduit, fallback coach-dashboard. Petite correction exécutée directement selon AGENTS. ESLintPASS. Clic navigateur retourne coach-dashboard, forward rétablit banque. Capture with-back-button.jpg. Builderinchangé. Empreinte précédente correspond avantcette correction.
