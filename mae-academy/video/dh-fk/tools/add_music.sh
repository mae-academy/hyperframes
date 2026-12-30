#!/bin/bash
# usage: tools/add_music.sh <master.mp4> <out.mp4> [mix.wav]
# mix: assets/audio/master_mix_bed.wav (tools/music_bed.py, default) or master_mix_music.wav (tools/music.py).
# Puts a sound track with music on a finished master. The picture is copied bit for bit: nothing is rendered again.
set -e
cd "$(dirname "$0")/.."
I=$1; O=$2; A=${3:-assets/audio/master_mix_bed.wav}
T=$(python3 -c "import json;print(json.load(open('assets/audio/timeline_sync.json'))['total_sec'])")
ffmpeg -v error -y -i "$I" -i "$A" -map 0:v -map 1:a -c:v copy -c:a aac -profile:a aac_low -b:a 320k -ar 48000 -ac 2 -t $T -movflags +faststart "$O"
h() { ffmpeg -v error -i "$1" -map 0:v -c copy -f md5 -; }
a=$(h "$I"); b=$(h "$O"); [ "$a" = "$b" ] && echo "picture identical: $a" || { echo "ABORT: the picture changed"; exit 1; }
ffprobe -v error -show_entries stream=codec_name,profile,level,width,height,avg_frame_rate,nb_frames,sample_rate,channels,duration -of csv=p=0 "$O"
