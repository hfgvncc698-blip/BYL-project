# Comparatif des médias Program View / AutoProgramPreview

Mesures locales du 9 décembre 2026. macOS 26.4 arm64, Chrome headless 158.0.8127.108, fenêtre 540 × 900. Médias synthétiques locaux 960 × 540 ; 24 cartes, 12 vidéos sélectionnées et 12 images. Composants média réels extraits, pas les pages complètes, ni Firebase, ni un iPad.

5 passages par variante, premier passage exclu comme échauffement : médianes de 4 mesures. Avant : HEAD ccc4d725. Après : fichiers locaux. Le build parallèle n’a concerné que l’échauffement exclu.

| Mesure | Program View avant → après | AutoProgramPreview avant → après |
|---|---:|---:|
| Montage React des cartes (ms) | 11.3 → 11.05 | 11.2 → 13.45 |
| Chargements médias initiés à 1,8 s | 100 → 5 | 100 → 5 |
| Vidéos en lecture à 1,8 s | 12 → 2 | 12 → 2 |
| Chargements médias après défilement complet | 100 → 24 | 100 → 24 |
| Intervalle entre images p95 pendant défilement (ms) | 33.4 → 33.4 | 33.4 → 33.4 |
| Images de défilement >50 ms | 0 → 0 | 0 → 0 |
| Total des tâches longues mesurées (ms) | 0 → 0 | 0 → 0 |

## Interprétation

Les chargements médias initiaux passent de 100 à 5 (−95 %), et de 100 à 24 sur le parcours complet (−76 %). Les vidéos en lecture initiale passent de 12 à 2 (−83,3 %). Les chargements comptent les entrées Resource Timing : ils ne représentent pas nécessairement des requêtes HTTP distinctes ni des octets transférés, le cache et les plages vidéo intervenant.

Le montage React reste de l’ordre de quelques millisecondes et ne montre pas de gain global démontré ; les observers ont aussi un petit coût. Les intervalles de défilement sont identiques et aucun blocage >50 ms n’a été observé dans les deux versions sur les échantillons retenus. On ne peut donc pas chiffrer une diminution des lags iPad ni annoncer une accélération globale du site. La réduction prouvée porte sur le travail média inutile.

Aucun test simultané du vrai Builder et de la vraie page sur Safari iPad, aucune mesure mémoire GPU, aucun réseau mobile. Les images lazy retardent volontairement les médias hors écran. Les tests fonctionnels couvrent pause/reprise et nettoyage ; pas de données réelles utilisées.

Reproduction : `node scripts/measureProgramMedia.mjs` (Chrome et ffmpeg locaux requis). Résultats bruts : results.json ; synthèse : summary.json.
