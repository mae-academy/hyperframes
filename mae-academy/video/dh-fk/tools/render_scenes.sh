#!/bin/bash
# usage: [SCALE=2 REPS=1] [FPS=60] [DIR=renders_v4] [GATE=1] tools/render_scenes.sh [scene ...]
# Scene names and start times come from the audio manifest ("cuts"): 01 02a 02b 03 03b 04 ... 11.
# Renders each scene with its slice of the mix. Existing files are kept (resumable); a scene appears under its final name only when complete.
# Aborts if the every-frame connectivity assertion fails. GATE=1 also sends each finished scene to the Gemini scene gate.
cd "$(dirname "$0")/.."
FPS=${FPS:-60}; DIR=${DIR:-renders_v4}; mkdir -p "$DIR"
[ -n "$NOCONN" ] || node tools/qa_v3.mjs conn 60 || { echo "ABORT: kinematic connectivity failed"; exit 1; }
CUTS=$(python3 -c "
import json,math
m=json.load(open('assets/audio/timeline_sync.json'));c=m['cuts']+[['end',m['total_sec']]];F=$FPS
for (n,a),(_,b) in zip(c,c[1:]):
    i,j=math.ceil(a*F-1e-4),math.ceil(b*F-1e-4);print(n,i/F,j/F,(j-i)/F)")
gate() { f=$1
  ffmpeg -v error -y -i "$DIR/scene_$f.mp4" -vf scale=1280:-2 -c:v libx264 -preset veryfast -crf 22 -c:a copy "$DIR/p_$f.mp4"
  python3 scripts/gemini_qa.py scene "$DIR/p_$f.mp4" --scene $f > "$DIR/g_$f.log" 2>&1; echo "gate $f exit $?"; }
for f in ${@:-$(echo "$CUTS" | cut -d' ' -f1)}; do
  read -r _ s e d < <(echo "$CUTS" | grep "^$f ")
  if [ ! -s "$DIR/scene_$f.mp4" ]; then
    node tools/capture.mjs $s $e $FPS "$DIR/v_$f.mp4" 4 || { echo "FAIL $f"; continue; }
    ffmpeg -v error -y -i "$DIR/v_$f.mp4" -ss $s -t $d -i assets/audio/master_mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -ac 2 -ar 48000 "$DIR/t_$f.mp4" && mv "$DIR/t_$f.mp4" "$DIR/scene_$f.mp4" && rm "$DIR/v_$f.mp4"
  fi
  echo "scene $f ready $(date +%T)"
  [ -n "$GATE" ] && gate $f &
done
wait; echo ALLDONE
