#!/bin/bash
# Aperçu : ./apercu.sh <film> <l> <h> <N> <planche.jpg> <colonnes> t1 t2 …
F=$1 W=$2 H=$3 N=$4 O=$5 C=$6; shift 6; cd "$(dirname "$0")"; npx esbuild src/$F.js --bundle --format=esm --outfile=dist/$F.js --log-level=error || exit 1; sed "s#FILM#dist/$F.js#" page.html > $F.html
D=$(mktemp -d); node rendu.mjs photos $F.html $W $H $D $N "$@" 2>&1 | grep -v "^prêt" | awk '{printf "%s ",$0} END{print ""}'; ffmpeg -v error -y -pattern_type glob -i "$D/*.jpg" -vf "tile=${C}x$(( ($#+C-1)/C )):padding=6" -frames:v 1 $O; rm -r $D
