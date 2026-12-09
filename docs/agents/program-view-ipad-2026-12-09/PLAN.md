# Program View en multitâche iPad

HEAD ccc4d725, branche codex/firebase-performance-audit ; worktrees inspectés et inchangés. Changements précédents préservés. Empreinte initiale ProgramView.jsx ff46b16b50c983023e8286ca64e8c56f1d007ddd62cb09d5c98abe0da5fd0ed9.

Symptôme rapporté : défilement bloqué et contenu absent lors alternance Builder/Program View. Cause matérielle non reproduite sur iPad. Facteurs vérifiés : double préchargement manuel des médias, images toutes eager/high, vidéos toutes autoplay/preload auto sans garde visibilité. Corriger ces facteurs de charge, sans changer programme, données ou permissions.
