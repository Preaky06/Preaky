#!/bin/bash
# ./planches.sh <dossier d'images du film> : extrait l'image clé de chaque plan
mkdir -p plans; i=1
for t in 2.0 5.8 10.9 14.5 16.9 21.9 24.4 28.0; do
  ffmpeg -v error -y -i "$1/$(printf 'f%05d.jpg' $(python3 -c "print(round($t*30))"))" -vf scale=540:-1:flags=lanczos -q:v 4 plans/p$i.jpg; i=$((i+1))
done
