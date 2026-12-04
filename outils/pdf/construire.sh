#!/usr/bin/env bash
# Construit le portfolio PDF à partir du gabarit outils/pdf/portfolio.html.
# Usage : bash outils/pdf/construire.sh [sortie.pdf]
# Prérequis : Python 3 (Pillow, pypdf) et Node avec Playwright
# (si Playwright est installé globalement : NODE_PATH="$(npm root -g)").
set -euo pipefail

ICI="$(cd "$(dirname "$0")" && pwd)"
RACINE="$(cd "$ICI/../.." && pwd)"
SORTIE="${1:-$PWD/Portfolio-Mael-Gillet-Preaky.pdf}"
TRAVAIL="$(mktemp -d)"
trap 'rm -rf "$TRAVAIL"' EXIT

# 1. copies JPEG des images du site
mkdir -p "$TRAVAIL/jpg"
python3 - "$RACINE/assets/img" "$TRAVAIL/jpg" <<'PY'
import glob, os, sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
for f in glob.glob(os.path.join(src, '*.webp')):
    im = Image.open(f)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        fond = Image.new('RGB', im.size, (11, 12, 18))
        fond.paste(im, mask=im.split()[-1])
        im = fond
    else:
        im = im.convert('RGB')
    im.save(os.path.join(out, os.path.basename(f)[:-5] + '.jpg'), 'JPEG', quality=84, optimize=True, progressive=True)
PY

# 2. rendu des pages, puis signets et métadonnées
node "$ICI/rendu.mjs" "$RACINE" "$TRAVAIL/jpg" "$TRAVAIL/rendu.pdf" "$TRAVAIL/signets.json"
python3 "$ICI/finalise.py" "$TRAVAIL/rendu.pdf" "$TRAVAIL/signets.json" "$SORTIE"
