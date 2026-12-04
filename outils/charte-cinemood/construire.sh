#!/usr/bin/env bash
# Construit le carrousel Instagram de la charte CinéMood (5 images 2160 × 2700, PNG),
# la charte complète en PDF (A4 paysage) et le mockup 4K.
# Usage : bash outils/charte-cinemood/construire.sh [dossier de sortie]
# Prérequis : Python 3 (Pillow, pypdf) et Node avec Playwright (NODE_PATH="$(npm root -g)" si installé globalement).
set -euo pipefail

ICI="$(cd "$(dirname "$0")" && pwd)"
PDF="$(cd "$ICI/../pdf" && pwd)"
SORTIE="${1:-$PWD}"
TRAVAIL="$(mktemp -d)"
trap 'rm -rf "$TRAVAIL"' EXIT

# 1. carrousel Instagram : rendu en 4x, réduit à 2160 × 2700 (2x la taille Instagram), légère accentuation, PNG sans perte
node "$ICI/carrousel.mjs" "$ICI" "$TRAVAIL/carrousel" 4
python3 -c "
import glob, os
from PIL import Image, ImageFilter
for f in sorted(glob.glob('$TRAVAIL/carrousel/brut-*.png')):
    im = Image.open(f).convert('RGB').resize((2160, 2700), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=0.8, percent=35, threshold=2))
    im.save('$SORTIE/CineMood-charte-' + os.path.basename(f)[5:7] + '.png', optimize=True)"

# 2. mockup : PNG 4K à livrer, version A4 pour la page 18
node "$ICI/mockup.mjs" "$ICI" "$SORTIE/Mockup-CineMood-4K.png"
python3 -c "
from PIL import Image
Image.open('$ICI/visuels/mockup-a4.png').convert('RGB').save('$ICI/visuels/mockup-a4.jpg', 'JPEG', quality=94, subsampling=0, optimize=True)"
rm "$ICI/visuels/mockup-a4.png"

# 3. charte complète en PDF
node "$PDF/rendu.mjs" "$ICI" "$TRAVAIL/rendu.pdf" "$TRAVAIL/signets.json" charte.html
python3 "$PDF/finalise.py" "$TRAVAIL/rendu.pdf" "$TRAVAIL/signets.json" "$SORTIE/Charte-graphique-CineMood.pdf" \
  "Charte graphique CinéMood" "Identité visuelle de cinem00d.com : logo, couleurs, typographie, interface, ton"
