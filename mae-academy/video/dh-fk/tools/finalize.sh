#!/bin/bash
# concat video-only segments, mux master_vo.wav (H.264 High yuv420p, AAC 192k 48 kHz)
cd "$(dirname "$0")/.."
mkdir -p output renders/_v
: > renders/list.txt
for f in $(ls renders/seg_*.mp4 | sort); do
  b=renders/_v/$(basename $f)
  ffmpeg -v error -y -i $f -an -c:v copy $b
  echo "file '$(pwd)/$b'" >> renders/list.txt
done
ffmpeg -v error -y -f concat -safe 0 -i renders/list.txt -i assets/audio/master_vo.wav -map 0:v -map 1:a \
  -c:v copy -c:a aac -b:a 192k -ar 48000 -t 391.365 -movflags +faststart output/dh_forward_kinematics_final.mp4
ffprobe -v error -show_entries stream=codec_name,profile,pix_fmt,width,height,r_frame_rate,avg_frame_rate,sample_rate,bit_rate,duration -of default=nw=1 output/dh_forward_kinematics_final.mp4
