# Ajustement du dock mobile

Correction visuelle mineure et isolée, exécutée directement avec revue QA ciblée conformément à AGENTS.md. L'utilisateur valide de descendre légèrement la navigation, de garder la zone de sécurité et de placer la messagerie au-dessus.

Règle partagée mobileDock.js : navigation à max(8px, safe-area), plutôt que safe-area + 12px. Messagerie à 96px au-dessus de ce bord, soit environ 18px au-dessus d'une barre nominale de 78px. Les trois navigations coach/client/club partagent la règle. Hauteur du panneau adaptée au viewport dynamique et aux zones de sécurité. Desktop inchangé.

Référence utilisée : skill apple-hig, layout.md › Adaptability : respecter les zones de sécurité et s'adapter aux tailles d'écran. Aucun changement métier ou Firebase.

ESLint ciblé et git diff --check PASS ; build et budgets PASS. Pas de validation sur iPhone physique ; la hauteur nominale n'est pas une garantie pour tous les réglages de très grands caractères.

## Distinction en mode nuit

À la demande de l'utilisateur, surface de navigation nuit plus claire (#1E293B), contour et sélection plus visibles (#64748B), contour « Nouveau » #94A3B8. Messagerie gris clair adouci (#CBD5E1), icône sombre (#0F172A), survol et pression adaptés. Palette centralisée dans mobileDock.js ; valeurs jour et géométrie conservées. Référence HIG dark-mode.md : surfaces surélevées et contraste suffisant, blanc adouci.

Compilation/budgets, ESLint ciblé et diff check PASS. Aucun changement de fonctionnalité ni de données.
