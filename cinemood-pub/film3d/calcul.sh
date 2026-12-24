#!/bin/bash
# ./calcul.sh <page> <l> <h> <dossier> <images> : deux navigateurs en parallèle, reprise possible
cd "$(dirname "$0")"; P=$1 W=$2 H=$3 D=$4 F=$5; mkdir -p $D; pids=()
for k in 0 1; do nice -n 10 node rendu.mjs film $P $W $H $D 0 $((F*k/2)) $((F*(k+1)/2)) > $D/log$k.txt 2>&1 & pids+=($!); done; wait "${pids[@]}"; ls $D/*.jpg | wc -l
