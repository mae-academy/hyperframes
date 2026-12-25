#!/bin/bash
# Final master: joins ${DIR:-renders_4k}/scene_01..11 (video stream copied) and muxes the full VO + SFX mix.
# H.264 High 5.2, CRF 16, yuv420p, 3840x2160 at 60 fps, AAC-LC 320 kbps 48 kHz stereo, faststart.
set -e
cd "$(dirname "$0")/.."
[ -s assets/brand/cover.webp ] || { echo "ABORT: assets/brand/cover.webp (real book cover) is missing"; exit 1; }
O=output/dh_forward_kinematics_FINAL_MASTER.mp4
mkdir -p output ${DIR:-renders_4k}/_v
: > ${DIR:-renders_4k}/list.txt
for n in 01 02 03 04 05 06 07 08 09 10 11; do
  b=${DIR:-renders_4k}/_v/scene_$n.mp4
  ffmpeg -v error -y -i ${DIR:-renders_4k}/scene_$n.mp4 -an -c:v copy $b
  echo "file '$(pwd)/$b'" >> ${DIR:-renders_4k}/list.txt
done
ffmpeg -v error -y -f concat -safe 0 -i ${DIR:-renders_4k}/list.txt -i assets/audio/master_mix.wav -map 0:v -map 1:a \
  -c:v copy -c:a aac -profile:a aac_low -b:a 320k -ar 48000 -ac 2 -t 391.365 -movflags +faststart $O
ffprobe -v error -count_packets -show_entries stream=codec_name,profile,level,pix_fmt,width,height,avg_frame_rate,nb_read_packets,sample_rate,channels,bit_rate,duration -of default=nw=1 $O
