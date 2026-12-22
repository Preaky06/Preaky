#!/bin/sh
# Assemble build/frames + bande-son → sneaky-film.mp4, sneaky-film-sans-voix.mp4 et la couverture.
set -e
cd "$(dirname "$0")"
# le grain coûte très cher en débit : léger débruitage temporel, puis débit plafonné pour lire sur un téléphone
V="hqdn3d=1.2:1.2:4:4,scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p"
ffmpeg -y -loglevel error -framerate 30 -i build/frames/%04d.jpg -i build/mix.wav -vf "$V" -c:v libx264 -preset medium -crf 20 -maxrate 11M -bufsize 16M -profile:v high \
  -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -ar 48000 -t 20 -movflags +faststart sneaky-film.mp4
ffmpeg -y -loglevel error -i sneaky-film.mp4 -i build/mix-sans-voix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -ar 48000 -t 20 -movflags +faststart sneaky-film-sans-voix.mp4
ffmpeg -y -loglevel error -i build/frames/0585.jpg -q:v 2 sneaky-film-couverture.jpg
