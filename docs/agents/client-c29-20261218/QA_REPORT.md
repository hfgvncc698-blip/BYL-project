# C29 — Recette locale

Sélecteur commun extrait de AutoProgramPreview, réutilisé dans ProgramView. Durée sur ligne séparée. Libellé du lecteur partagé et infobulles en sept langues. Les entrées convergent déjà sur SessionPlayer, SessionOpening et byl-session-ready.

- Chrome local, composants réels du bandeau et du sélecteur avec sauvegarde et lancement simulés, /private/tmp/c29.cjs. Largeurs 360, 533, 1150 et 390 px, activation du bouton, absence de débordement horizontal du document, déplacement dans les deux sens et présence du palmier. À 390 px contrôle des animations de 400 ms désactivées en mouvement réduit.
- Node sur les gestionnaires extraits avec navigation simulée. Séance sélectionnée identique pour les trois entrées, exercice et série conservés à la reprise, nouvelle séance réinitialisée. Sept langues vérifiées.
- Tests Node scripts/test{SessionResume,RecentProgramTranslations,VisibleVideoPlayback,ClientJourney}.mjs, ESLint ciblé, git diff --check et npm run build réussis.
- Pas de parcours authentifié complet, de téléphone physique ni de déploiement.
