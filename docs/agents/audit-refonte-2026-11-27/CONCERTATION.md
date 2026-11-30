# Concertation réelle — phase 1

Les rôles ont été chargés explicitement par lecture des profils TOML, l’outil de délégation du chat n’exposant pas agent_type. Aucun avis ci-dessous n’est simulé. Tous les spécialistes ont travaillé sans écrire de fichier. Root seul consolide.

## Tour 1 — propositions indépendantes

- `/root/audit_designer` : diagnostic coach/client et système visuel, onze références HIG et Apple Design ; propose Clarté active BYL et pilote Coach de présentation.
- `/root/audit_architect` : clubs, navigation, dépendances et données ; propose tokens puis adaptateurs, préservation des montages/scopes et baseline synthétique.
- `/root/audit_qa` : critères indépendants dès conception, vérification source/contrastes et test de chargement simulé ; refuse de certifier le runtime à partir du code.
- `/root/audit_developer`, vague suivante : faisabilité primitives/états/RTL/dialogues/éditeurs ; refuse extraction générale des monolithes et changement de librairie.

## Tour 2 — revue croisée directe

Architecte↔designer : accord sur identité noire/neutre et pilote ; objection architecte à fusionner les navigations et à déplacer les hooks. Designer accepte une grammaire partagée avec configurations par rôle.

Architecte↔QA : accord conditionnel ; QA exige mesures froid/chaud et distinction entre shell/contenu utile, lectures mesurées/facturées. Architecte accepte et documente qu’un GET club réel peut déclencher un traitement métier.

Designer↔QA : QA objecte aux corrections globales CSS et à l’affirmation de conformité depuis quelques tokens. Designer accepte corrections sémantiques/locales, preuves sur fonds réels, clavier/reflow et conservation de données en actualisation.

Développeur↔designer↔QA, vague 2 : accords explicites D1–D4. Développeur ajoute objection au miroir RTL global et à l’extraction des grands composants. Designer et QA acceptent RTL ciblé navigation/propriétés logiques, médias/icônes métier intacts, StableCalendar préservé et aucune police téléchargée implicitement.

## Tour 3 — résolution

Accord sous conditions des quatre spécialités sur direction conservant l’identité, migration par présentation, pilote Coach borné et preuves synthétiques nécessaires. Ces accords sont des avis de conception, pas une validation humaine du pilote.

Le calendrier reste un choix ouvert : grille compacte avec cibles ≥24 px et espacement (designer/QA) ou rail interne de dates (développeur). Accord unanime sur critères et traitement hors pilote ; aucune unanimité inventée sur la variante visuelle.

## Tours 4 et 5

Tour 4 de code exclu par demande utilisateur. Seuls documents d’audit et inventaires écrits. Tour 5 limité à la recette indépendante des preuves, de la couverture et de la préservation ; il ne vaut pas recette d’une refonte non réalisée. Résultat dans QA_REPORT.md.

## Vagues

1. Root + designer + architecte + QA : quatre actifs maximum.
2. Architecte terminé, développeur lancé ; reprise courte designer et QA pour revue directe, toujours au plus quatre actifs.
3. Spécialistes terminés, QA relancé seul pour relecture finale des livrables.

Les retours ont été reçus et contrôlés. Deux tests locaux de source/mémoire ont été exécutés : testCoachDashboardLoading par QA et testPlayerSettingsLayout par développeur. Aucun navigateur connecté à un compte réel, aucune mutation réelle et aucun test Stripe.

## Revue ciblée après preuves nouvelles — AUDIT-02 v2

Root a qualifié le harness synthétique actuel en copies temporaires. Après rejet d’une première capture mobile au viewport incorrect, quatre captures qualifiées ont été produites. Designer et QA les ont lues indépendamment : écrasement/coupure des cartes à768 px, ajout plein dans état vide1440. QA rend FAIL responsive sur ce scénario, sans bloquer la remise de l’audit.

Designer propose grille tablette2colonnes hauteur automatique. Architecte et développeur relancés donnent leur accord conditionnel après revue du code : mêmes montages, ordre, conditions, handlers ; pas de branche JavaScript sur largeur. Développeur objecte à modifier globalement shortcutPrimaryButtonProps pour corriger l’ajout : solution retenue locale aux branches concernées. Tous acceptent D3v2 comme proposition, pas autorisation de code. Aucun faux accord sur D5 calendrier, qui reste ouvert dans son lot distinct.

Reprises limitées à trois spécialistes en parallèle, les précédents terminés avant remplissage des slots. Preuves et limites : RUNTIME_REPORT.md ; décision versionnée : DECISIONS.md.
