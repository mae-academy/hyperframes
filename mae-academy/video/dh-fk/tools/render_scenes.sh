#!/bin/bash
# usage: [SCALE=2 REPS=1] [FPS=60] [DIR=renders_v3] [GATE=1] tools/render_scenes.sh [scene ...]
# Renders each scene with its voice-over slice. Existing files are kept (resumable); a scene appears under its final name only when complete.
# Aborts if the every-frame connectivity assertion fails. GATE=1 also sends each finished scene to the Gemini scene gate.
cd "$(dirname "$0")/.."
FPS=${FPS:-60}; DIR=${DIR:-renders_v3}; mkdir -p "$DIR"
B=(0 17.25 63.45 119.3 155.45 177.4 230.1 294.1 320.5 357.6 379.4 391.365)
node tools/qa_v3.mjs conn 60 || { echo "ABORT: kinematic connectivity failed"; exit 1; }
gate() { f=$1; n=$2
  ffmpeg -v error -y -i "$DIR/scene_$f.mp4" -vf scale=1280:-2 -c:v libx264 -preset veryfast -crf 22 -c:a copy "$DIR/p_$f.mp4"
  python3 scripts/gemini_qa.py scene "$DIR/p_$f.mp4" --scene $n > "$DIR/g_$f.log" 2>&1; echo "gate $n exit $?"; }
for n in ${@:-1 2 3 4 5 6 7 8 9 10 11}; do
  f=$(printf %02d $n); a=${B[$((n-1))]}; b=${B[$n]}
  if [ ! -s "$DIR/scene_$f.mp4" ]; then
    node tools/capture.mjs $a $b $FPS "$DIR/v_$f.mp4" 4 || { echo "FAIL $n"; continue; }
    s=$(python3 -c "import math;print(math.ceil($a*$FPS-1e-6)/$FPS)"); d=$(python3 -c "import math;print((math.ceil($b*$FPS-1e-6)-math.ceil($a*$FPS-1e-6))/$FPS)")
    ffmpeg -v error -y -i "$DIR/v_$f.mp4" -ss $s -t $d -i assets/audio/master_mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -ac 2 -ar 48000 "$DIR/t_$f.mp4" && mv "$DIR/t_$f.mp4" "$DIR/scene_$f.mp4" && rm "$DIR/v_$f.mp4"
  fi
  echo "scene $n ready $(date +%T)"
  [ -n "$GATE" ] && gate $f $n &
done
wait; echo ALLDONE
