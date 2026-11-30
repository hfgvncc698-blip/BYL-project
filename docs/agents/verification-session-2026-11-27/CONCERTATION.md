# Concertation — FICT-DASH-01

## Vague1 : architecte, designer, QA

Les trois agents ont reçu le même PLAN v0, HEAD et périmètre lecture seule, avec leurs profils explicitement transmis par chemin. Chacun a rendu sa proposition indépendante avant consolidation.

- Architecte : OBJECTION carte entièrement cliquable contenant + et polling5s ; alternative carte passive, lien titre/flèche, bouton séparé ; source/cache conservés. Lecture AppPrimitives et renderQuickMetricCard pour faisabilité.
- Designer : OBJECTION carte globale + rebond1.08 et polling non motivé ; alternative fond/focus/soulignement sans déplacement, cibles44px. Les deux SKILL.md Apple et références HIG buttons/motion ont été lus, pas seulement listés.
- QA : OBJECTION risques double déclenchement, focus ambigu, coût des lectures, mouvement inutile. Critères formulés indépendamment : clavier, séparation des contrôles, reduced-motion, zéro nouvelle requête/timer/listener.

Messages directs et accusés : architecte↔designer, architecte↔QA, designer↔QA. Aucun accord déduit du silence. Root a inscrit v1 dans DECISIONS.md puis QA l’a relue sur disque. Architecte et designer ont terminé leur vague pour libérer des places.

## Vague2 : développeur et QA

Le développeur a lu son profil, les décisions v1 et les composants réels. ACCORD faisabilité sans nouvelle dépendance ; objection technique supplémentaire : stopPropagation seul ne rend pas valides des contrôles interactifs imbriqués. Le QA a accepté cette précision et les contrôles natifs distincts de v1. Messages développeur↔QA bidirectionnels, accord final reçu et remonté à root. Aucune objection ouverte au contrat fictif.

## Décision reçue par QA

FICT-DASH-01v1 : carte passive ; titre/flèche liens ; + bouton nommé44px ; feedback fond/soulignement/focus ; aucun rebond/scale ; source/caches inchangés ; zéro nouveau polling, timer, listener ou lecture. Validation future par tests clavier/mobile/données fictives si un jour implémentée. Aucun développement autorisé dans cette mission.

## Limite de ces preuves

Cette réunion utilise les agents réels de ce chat avec lecture explicite des profils. Elle ne démontre pas à elle seule la sélection native ; le diagnostic CLI et son test séparé sont rapportés dans QA_REPORT.md. Les avis ci-dessus résument les messages effectivement reçus, pas des rôles simulés par root.

## Vague3 : diagnostic natif séparé

Un parent CLI éphémère a reçu une tâche de diagnostic sans les consignes détaillées des profils, avec un seul enfant natif à la fois et une sandbox lecture seule. Son rapport NATIVE_ROLE_LOAD.md atteste les quatre sélections agent_type et les réponses propres à chaque rôle, sans lecture des fichiers par les enfants. Ce test ne remplace pas la concertation des vagues1/2 : il vérifie une autre capacité. Voir la limite des traces sous code-mode dans native-execution.json.

## Vague4 : recette indépendante

Le QA a reçu les fichiers de preuve, le prompt exact du diagnostic et ses limites explicites. Il revérifie le contrat v1 et les empreintes sans modifier le lot.

## Objection de recette et résolution

Le QA a refusé de certifier le chargement natif sur le premier rapport : les quatre événements wait exportés ne contenaient pas d’identifiants enfants. Verdict BLOCKED limité à cette preuve, sans déclarer le système défaillant. Root a relancé le même diagnostic en conservant les journaux Codex (sandbox lecture seule, pas de modèle modifié, un enfant à la fois). Les traces montrent maintenant les quatre vrais appels spawn_agent, les agent_role de leurs enfants, les instructions complètes de chaque TOML dans un message developer, zéro outil utilisé par les enfants, et task_complete avant chaque lancement suivant. Ces sources sont remises au QA pour vérification directe ; voir son verdict dans QA_REPORT.md.
