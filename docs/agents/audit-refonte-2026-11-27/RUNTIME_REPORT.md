# Complément synthétique — preuves et limites

## Méthode

Source de départ : scripts/runCoachStartupBenchmark.cjs et measureCoachLot8B.cjs. Trois copies de runner dans /tmp, aucune modification des scripts ou fichiers applicatifs du projet. Les runners archivent HEAD dans un répertoire temporaire, reprennent les changements et copient src actuel en entier ; backend/node_modules et autres dépendances existantes réutilisés. Le harness instrumente sa copie temporaire. Auth/Firestore utilisent exclusivement le projet demo-byl-performance et les émulateurs loopback, comptes @fixture.invalid. Aucun compte réel utilisé.

Le Java par défaut ne trouvait pas de runtime ; OpenJDK21 installé a été trouvé et utilisé via PATH de cette commande. Une première tentative sandbox a échoué sur listen EPERM, et non une occupation démontrée des ports. Relance autorisée pour les ports locaux. Les trois exécutions suivantes se terminent exit0 et arrêtent émulateurs/Chrome. Aucun déploiement, installation de dépendance ou changement de configuration persistante.

Scénario réduit à coach12h1 ; retours navigation/warm désactivés dans la copie du runner. Il ne constitue pas une mesure tous rôles ni un protocole de benchmark complet. Source actuelle et état initial se rapportent à baseline.json.

## Essai 1 — mesure froide instrumentée

Fichier : synthetic-coach-baseline.json. Mode développement, viewport1440, un seul échantillon.

| Mesure | Résultat |
| --- | --- |
| Shell | environ765 ms |
| Premier contenu utile | environ1261 ms |
| Données primaires | environ1713 ms |
| Stabilisation observée | environ4501 ms |
| État | ready=true, confirmedCountPassed=true |
| API | 8 requêtes,6 terminées, dont1 réponse404 |
| Listeners au relevé | 5 navigateur,2 backend ; cleanup non démontré par ce compteur |
| Lectures | estimation navigateur68 ; actualBilledReads=null, pas de facturation déduite |
| Écritures | 2 confirmées côté navigateur sur données synthétiques ; compteur backend0 ne signifie pas zéro écriture totale |

Mesure de qualification partielle du harness seulement. Les requêtes non montées et l’instrumentation limitent la comparaison avec l’application complète. Pas d’affirmation de performance premium ou de gain. Les valeurs des essais de captures ne sont pas mélangées à celles-ci.

## Essai 2 — première capture rejetée comme preuve mobile

Fichier synthetic-coach-visual-run.json et coach-*.png sans qualified. Le HTML minimal du harness n’incluait pas meta viewport : les consignes390/320 donnaient innerWidth980. Diagnostic dashboardPerf et tutoriel présents. **Ne pas utiliser ces captures comme preuve responsive mobile ni attribuer ce défaut à BYL.** Elles restent conservées pour traçabilité.

## Essai 3 — captures qualifiées, portée limitée

Fichier synthetic-coach-visual-qualified.json. Le seul HTML temporaire du harness reçoit meta viewport ; route sans paramètre dashboardPerf. Capture du premier lancement conservée, puis clics synthétiques sur Tout refuser et Passer. Aucune opération métier déclenchée par l’auditeur ; les effets applicatifs automatiques restent confinés aux émulateurs.

| Consigne / innerWidth | Largeur document | Imbrications détectées par sélecteur ciblé | Capture |
| --- | --- | --- | --- |
| 1440 /1440 |1425|0|coach-qualified-1440.png|
| 768 /768 |753|0|coach-qualified-768.png|
| 390 /390 |390|0|coach-qualified-390.png|
| 320 /320 |320|0|coach-qualified-320.png|

Ces chiffres ne prouvent pas que tout contenu reste visible : overflowX clip peut masquer des problèmes, et le sélecteur d’imbrication ne teste pas toute l’accessibilité. Captures limitées au premier viewport de1000 px de haut, pas à toutes les sections ou dialogues. Famille calculée Inter/Segoe et poids900 observés : le nom CSS ne prouve pas quelle police a réellement fourni les glyphes.

## Constats visuels revus indépendamment

- **Haute,768 px :** Aujourd’hui se décompose lettre par lettre ; Séances à venir et son action sont coupées. Designer et QA confirment ; QA FAIL responsive sur ce scénario. Recommandation grille tablette2colonnes et hauteur automatique, mêmes données/montages/handlers. Alternative rail seulement avec cartes non écrasables et continuation perceptible.
- **Moyenne,1440 px :** Ajouter une séance est plein noir dans l’état vide, alors que le gris translucide est validé. Couvrir toutes ses branches lors du pilote.
- **390 px :** journée puis applications lisibles sur le premier écran. Proximité bulle de messagerie/navigation et hiérarchie entre Nouveau/Accueil actif à tester au toucher ; pas de panne fonctionnelle affirmée.
- **320 px :** capture examinée par root, sans débordement global mesuré ; ne constitue pas une certification page entière, clavier ou texte agrandi.
- **Exclusion :** logo cassé dans le harness lié aux assets publics non copiés ; ne pas l’enregistrer comme défaut applicatif prouvé.

## Recette restante avant PASS du pilote

Corriger le défaut tablette après autorisation, puis refaire captures et interactions indépendantes. Compléter fixture avec assets locaux, rôles et états requis, scénarios froid/chaud répétés, comparaison avant/après à environnement égal, focus/clavier/zoom, sombre, RTL et listes longues. Aucun PASS global de l’interface à l’issue de ce complément.
