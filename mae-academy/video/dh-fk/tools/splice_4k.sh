#!/bin/bash
# usage: tools/splice_4k.sh <scene NN> <first frame> <last frame> <patch.mp4>
# Replaces a keyframe-aligned frame range (multiples of 250) of renders_4k/scene_NN.mp4 without re-encoding the rest.
set -e
cd "$(dirname "$0")/../renders_4k"
n=$1; a=$2; b=$3; p=$(realpath "../$4"); d=$(mktemp -d ./splice.XXXX)
frames() { ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 "$1"; }
was=$(frames scene_$n.mp4)
[ "$(frames "$p")" = $((b - a)) ] || { echo "ABORT: the patch does not hold $((b - a)) frames"; exit 1; }
ffmpeg -v error -i scene_$n.mp4 -an -c:v copy -f segment -segment_frames $a,$b -reset_timestamps 1 $d/s%d.mp4
[ "$(frames $d/s0.mp4) $(frames $d/s1.mp4)" = "$a $((b - a))" ] || { echo "ABORT: the range is not keyframe aligned"; exit 1; }
printf "file '%s'\n" "$PWD/$d/s0.mp4" "$p" "$PWD/$d/s2.mp4" > $d/l.txt
ffmpeg -v error -f concat -safe 0 -i $d/l.txt -i scene_$n.mp4 -map 0:v -map 1:a -c copy $d/out.mp4
[ "$(frames $d/out.mp4)" = "$was" ] || { echo "ABORT: frame count changed"; exit 1; }
mv scene_$n.mp4 before_splice_$n.mp4; mv $d/out.mp4 scene_$n.mp4; rm -r "$d"; echo "scene $n spliced, $was frames"
