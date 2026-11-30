# QA — audit de phase 1

**PASS pour la livraison de l’audit documentaire. FAIL responsive pour le scénario tablette 768 px observé.** Ce rapport ne certifie aucune interface graphique refondue. Le défaut documenté ne bloque pas la remise de l’audit, mais bloque un futur PASS du pilote tant qu’il n’est pas corrigé et revérifié.

Relecture finale indépendante `/root/audit_qa` : **PASS dossier AUDIT-02 v2**. Neuf livrables présents ; inventaires70/70 motifs et224/224 modules reproduits indépendamment ; sous-vues club vérifiées ;1 297 fichiers de référence inchangés sans ajout/retrait ; git diff --check réussi. Les preuves synthétiques, première série rejetée, limites et FAIL tablette sont explicitement séparés. Aucun blocage documentaire restant. QA confirme son accord conditionnel D3v2 et n’a écrit aucun fichier.

## Contrôles réalisés

| Contrôle | Responsable | Résultat et limite |
| --- | --- | --- |
| Inventaire AST App.jsx | Root | 76 déclarations/70 motifs ; tous les motifs repris dans ROUTE_PLAN.md |
| Analyse syntaxique pages/components | Root | 224 modules JS/JSX, aucune erreur ; inventaire et non inspection visuelle exhaustive |
| testCoachDashboardLoading.mjs | QA indépendant | PASS exit0 :126 tâches simulées, concurrence24, contraintes source/cache ; pas126 lectures réelles |
| testPlayerSettingsLayout.mjs | Développeur | PASS exit0 : assertions source JSX/CSS ; pas de test navigateur |
| Empreintes baseline1297 | QA, architecte et développeur | Aucun changement/manquant lors de leurs contrôles |
| Contrastes tokens | QA indépendant | #111827/blanc17,740:1 ; #526176/blanc6,306:1 ; #B8C4D4/#11182710,040:1 ; action/surface sombre1:1 pour fonds, texte non remis en cause |
| Concertation | Quatre spécialistes | Accords explicites sous conditions D1–D4 ; variante calendrier D5 encore ouverte |

## Complément runtime réalisé après la revue statique

Trois essais réussis en environnement démo isolé : une mesure froide coach12h1 et deux séries de captures. La première série mobile est rejetée (viewport effectif980 px faute de meta viewport dans le HTML temporaire). La série qualifiée corrige le seul harness, désactive l’affichage diagnostic et utilise les boutons du tutoriel/consentement sur compte synthétique. Résultats, limites et captures dans RUNTIME_REPORT.md.

QA a examiné indépendamment JSON et captures qualifiées1440/768/390 : défaut tablette Haute confirmé, bouton ajout plein dans état vide Moyenne confirmé. Root a également examiné320. Les mesures de document et nested0 ne valent pas certification d’accessibilité. Le logo manquant est exclu : assets publics non copiés par le harness.

Le premier run donne état ready/compteur confirmé, mais8 requêtes API dont6 terminées et1 réponse404 ; lectures facturées inconnues ;2 écritures navigateur confirmées sur données synthétiques. PASS qualification partielle seulement. Aucun déploiement ou donnée réelle. Les émulateurs et Chrome du harness ont été arrêtés normalement.

## Contrôles non réalisés

Aucune recette navigateur exhaustive de tous les rôles/pages/états, aucun lecteur d’écran réel, zoom200 %, sombre/RTL rendu, comparaison performance répétée froid/chaud ni build de production dans cette mission. Aucun test de paiement, envoi ou modification de donnée réelle. Ces contrôles ne sont pas déclarés réussis.

Les fixtures de measureCoachLot8B.cjs/measureFirebaseLot1.cjs exigent projet demo-byl-performance et émulateurs locaux ; le complément a utilisé des copies temporaires du runner startup, un scénario coach seulement. Étendre aux rôles et états nécessaires avant recette générale. Les captures historiques nominatives ne constituent pas des fixtures.

## Critères bloquants pour une future réalisation

1. Route/sous-vue/rôle/état associé à une preuve ; aucune fonction, garde ou destination supprimée.
2. 320/390/768/1024/1440 px, zoom200 %, reflow, clavier virtuel et zones sûres ; pas de contenu essentiel caché par overflow ou troncature.
3. Liens/boutons appropriés, titres sémantiques, focus visible et non masqué, noms accessibles et retour de focus des dialogues.
4. Clair/sombre, contraste sur fonds composés, état non transmis par couleur seule ; composants dynamiques inclus.
5. Sept langues fr/en/de/es/it/ru/ar, pluriels/interpolations, textes longs, dates/devises et RTL ; pas de miroir universel.
6. Initial/vide/erreur/réessai/actualisation/cache/mutation ; aucune perte de saisie, double soumission ou faux succès.
7. Tableaux/calendriers : comparaison, filtres, périodes, clavier et actions sans survol ou drag obligatoire ; mêmes handlers et StableCalendar.
8. Mouvement réduit et feedback immédiat, aucun délai artificiel ; pas de changement de disposition masquant l’information.
9. Permissions, isolations, caches, révocation et paiement inchangés ; recette sur données fictives seulement.
10. Performance avant/après même environnement/fixture, froid/chaud : premier contenu utile, interactivité, HTTP, lectures instrumentées, listeners/cleanup et poids bundles. Delta imputable au design nul pour lectures/listeners. Préserver budgets existants, notamment initial gzip490 KiB et dashboard70 KiB (à confirmer contre script au lot).
11. Branche dédiée, snapshot de l’arbre sale et propriétaire unique des fichiers partagés ; QA indépendant, validation humaine pilote et intégration.

Les tests disponibles sont à sélectionner après inspection : build/budgets, lint ciblé, loading/coach-loading/action-loading, suites domaines/club/release-regressions, règles sur émulateurs. Aucun test produisant des effets réels ne doit être lancé pour une validation visuelle.
