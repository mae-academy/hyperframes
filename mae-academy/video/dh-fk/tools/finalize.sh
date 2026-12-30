#!/bin/bash
# Final master: joins the scene files of $DIR in manifest order (video stream copied) and muxes the full VO + SFX mix.
# H.264 High, CRF 16, yuv420p, 60 fps, AAC-LC 320 kbps 48 kHz stereo, faststart.
# usage: [DIR=renders_v4] [O=output/dh_forward_kinematics_FINAL_V4.mp4] tools/finalize.sh
set -e
cd "$(dirname "$0")/.."
[ -s assets/brand/cover.webp ] || { echo "ABORT: assets/brand/cover.webp (real book cover) is missing"; exit 1; }
D=${DIR:-renders_v4}; O=${O:-output/dh_forward_kinematics_FINAL_V4.mp4}; M=assets/audio/timeline_sync.json
mkdir -p output $D/_v
: > $D/list.txt
for n in $(python3 -c "import json;print(*[c[0] for c in json.load(open('$M'))['cuts']])"); do
  ffmpeg -v error -y -i $D/scene_$n.mp4 -an -c:v copy $D/_v/scene_$n.mp4
  echo "file '$(pwd)/$D/_v/scene_$n.mp4'" >> $D/list.txt
done
ffmpeg -v error -y -f concat -safe 0 -i $D/list.txt -i assets/audio/master_mix.wav -map 0:v -map 1:a \
  -c:v copy -c:a aac -profile:a aac_low -b:a 320k -ar 48000 -ac 2 -t $(python3 -c "import json;print(json.load(open('$M'))['total_sec'])") -movflags +faststart $O
ffprobe -v error -count_packets -show_entries stream=codec_name,profile,level,pix_fmt,width,height,avg_frame_rate,nb_read_packets,sample_rate,channels,bit_rate,duration -of default=nw=1 $O
