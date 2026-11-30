# Décisions

FICT-DASH-01 v0 = hypothèse à critiquer décrite dans PLAN, non approuvée. Aucune implémentation autorisée.

## FICT-DASH-01 v1 — proposition issue de la vague1

V0 rejetée : carte entièrement interactive avec + imbriqué, rebond1.08 et polling5s. Objections réelles architecte/designer/QA : ambiguïté consultation/création, accessibilité, mouvement non motivé et coûts de données.

V1 : carte passive ; titre/flèche liens de consultation ; + bouton séparé nommé44px ; feedback fond/soulignement/focus avec tokens ; pas de scale/rebond, de timer, de listener ni de nouvelle requête. Sources/caches conservés. Conditions de future implémentation : clavier, noms accessibles, aucune interaction imbriquée ni double déclenchement, responsive, reduced-motion, fixtures uniquement. Aucun développement autorisé ici.

Architecte ACCORD, designer ACCORD sous critères vérifiables, QA avis favorable de conception ; développeur vague2 doit encore examiner v1 avant accord final.

## Accord final de conception fictive

Développeur ACCORD après lecture réelle des composants ; précision stopPropagation seul insuffisant intégrée aux critères. QA a reçu v1 sur disque et les avis directs des trois spécialistes, puis rendu PASS intermédiaire concertation. Aucun blocage ouvert sur la conception fictive. L’implémentation demeure hors périmètre.

## Verdict final de vérification — PASS

Le QA indépendant a vérifié directement le journal du second parent natif et ceux de ses quatre enfants : appels spawn_agent avec agent_type, filiation, instructions TOML complètes effectivement chargées, absence d’outils enfants et séquence sans chevauchement. Cette nouvelle preuve lève le BLOCKED initial, conservé dans l’historique. Les 925 fichiers applicatifs de référence et la configuration .codex sont inchangés. Portée : runtime CLI testé sur cette machine et concertation réelle dans ce chat ; aucune certification d’interface graphique ni de futurs clients. Voir QA_REPORT.md.
