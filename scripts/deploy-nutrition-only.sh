#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
package="$root/audits/nutrition-release"
mode="${1:---check}"
if [[ "$mode" != --check && "$mode" != --deploy ]]; then
  echo 'Usage: bash scripts/deploy-nutrition-only.sh [--check|--deploy]'; exit 2
fi
[[ $# -le 1 ]] || exit 2
cd "$root"
node scripts/checkSecrets.mjs --repo
(cd "$package" && shasum -a 256 -c package.sha256)
stage="$(mktemp -d "${TMPDIR:-/tmp}/byl-nutrition.XXXXXXXXXX")"
trap 'rm -rf -- "${stage:?}"' EXIT
cp -P "$package/"{nutrition-overlay.tgz,expected-production.sha256,overlay.sha256,package.sha256} "$root/scripts/releases/nutrition/publish-remote.sh" "$stage/"
package="$stage"
(cd "$package" && shasum -a 256 -c package.sha256)
mkdir "$stage/content"
tar -xzf "$stage/nutrition-overlay.tgz" -C "$stage/content"
node scripts/checkSecrets.mjs "$stage"
if [[ "$mode" == --check ]]; then
  echo 'Paquet nutrition vérifié localement. Aucun accès serveur ni déploiement.'
  exit 0
fi
host="tom@141.94.244.26"
echo 'Publication du frontend nutrition uniquement. Ancienne release conservée.'
echo 'Le serveur refusera si la version active a changé depuis la qualification.'
read -r -p 'Saisir PUBLIER NUTRITION pour continuer : ' answer
[[ "$answer" == 'PUBLIER NUTRITION' ]] || { echo 'Annulé.'; exit 1; }
remote="/tmp/byl-nutrition-$(date +%s)-$$"
ssh "$host" "umask 077; mkdir '$remote'"
scp "$package/nutrition-overlay.tgz" "$package/expected-production.sha256" "$package/overlay.sha256" "$package/package.sha256" "$stage/publish-remote.sh" "$host:$remote/"
ssh -t "$host" "sudo bash '$remote/publish-remote.sh' '$remote'"
