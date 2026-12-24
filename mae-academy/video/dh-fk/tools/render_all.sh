#!/bin/bash
# renders the film in 30 s segments (resumable); final mux happens in tools/finalize.sh
cd "$(dirname "$0")/.."
export HYPERFRAMES_RENDER_LOCK=off HYPERFRAMES_RENDER_DETACHED=1
for s in $(seq 0 30 390); do
  e=$((s+30)); [ $e -gt 392 ] && e=392
  f=renders/seg_$(printf %03d $s).mp4
  [ -s $f ] && continue
  npx hyperframes render . -o $f --fps 60 -w 3 --start $s --end $e --quiet >> renders/render.log 2>&1 || echo "FAIL $s" >> renders/render.log
done
echo ALLDONE >> renders/render.log
