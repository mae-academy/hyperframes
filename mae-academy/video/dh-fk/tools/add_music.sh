#!/bin/bash
# usage: tools/add_music.sh [bed]     no argument: the score from tools/music.py; bed: the track laid by tools/music_bed.py
# Puts the sound track on the finished 4K master. The picture is copied bit for bit: nothing is rendered again.
set -e
cd "$(dirname "$0")/.."
I=output/dh_forward_kinematics_FINAL_MASTER.mp4; O=output/dh_forward_kinematics_FINAL_MASTER_MUSIC.mp4; A=assets/audio/master_mix_music.wav
[ "$1" = bed ] && { O=output/dh_forward_kinematics_FINAL_MASTER_BED.mp4; A=assets/audio/master_mix_bed.wav; }
ffmpeg -v error -y -i $I -i $A -map 0:v -map 1:a -c:v copy -c:a aac -profile:a aac_low -b:a 320k -ar 48000 -ac 2 -t 391.365 -movflags +faststart $O
h() { ffmpeg -v error -i "$1" -map 0:v -c copy -f md5 -; }
a=$(h $I); b=$(h $O); [ "$a" = "$b" ] && echo "picture identical: $a" || { echo "ABORT: the picture changed"; exit 1; }
ffprobe -v error -show_entries stream=codec_name,width,height,avg_frame_rate,nb_frames,sample_rate,channels,duration -of csv=p=0 $O
