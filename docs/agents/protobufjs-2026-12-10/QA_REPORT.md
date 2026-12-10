# Recette
Audit npm initial : protobufjs <=7.6.5 signalé, GHSA-vr58-973w-rrxh et GHSA-85hq-9rm8-3w8q. Registre npm confirme patch7.6.6.
- npm --prefix backend audit --omit=dev --audit-level=moderate : PASS, 0 vulnérabilité après patch.
- npm run test:backend-package : PASS.
- npm run test:deploy : PASS, 19 protections.
- Smoke local protobuf encode/decode message fictif et chargement modules Firestore/Firebase Admin : PASS. Aucun réseau ni compte réel utilisé pour ce smoke.
QA cycle_qa indépendant : PASS ciblé. Diff trois champs uniquement ; npm ls confirme toutes branches dédupliquées sur7.6.6. Tests backend-package, deploy19protections et diff--check réexécutés PASS. Audit réseau validé par root, non relancé par QA. Aucun déploiement, tests Firebase réels non exécutés.
