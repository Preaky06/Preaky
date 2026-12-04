#!/usr/bin/env bash
# Construit le portfolio PDF à partir du gabarit outils/pdf/portfolio.html et des visuels outils/pdf/visuels/.
# Usage : bash outils/pdf/construire.sh [sortie.pdf]
# Prérequis : Python 3 (pypdf) et Node avec Playwright
# (si Playwright est installé globalement : NODE_PATH="$(npm root -g)").
set -euo pipefail

ICI="$(cd "$(dirname "$0")" && pwd)"
SORTIE="${1:-$PWD/Portfolio-Mael-Gillet-Preaky.pdf}"
TRAVAIL="$(mktemp -d)"
trap 'rm -rf "$TRAVAIL"' EXIT

node "$ICI/rendu.mjs" "$ICI" "$TRAVAIL/rendu.pdf" "$TRAVAIL/signets.json"
python3 "$ICI/finalise.py" "$TRAVAIL/rendu.pdf" "$TRAVAIL/signets.json" "$SORTIE"
