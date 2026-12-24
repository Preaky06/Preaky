#!/bin/bash
# ./encode.sh <dossier d'images> <son.wav> <sortie.mp4> : H.264 haute qualité, bt709, AAC 256 kbit/s
ffmpeg -v error -y -framerate 30 -i "$1/f%05d.jpg" -i "$2" -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset ${PRESET:-medium} -crf ${CRF:-19} -maxrate 12M -bufsize 24M -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a aac -b:a 256k -aac_pns 0 -aac_is 0 -ar 48000 -shortest -movflags +faststart "$3"
