#!/usr/bin/env python3
"""Verification of the exported 4K master of the loop.
    python3 check-final.py out/wagon-wheel_4k60_FINAL.mp4

 - the streams: H.264 2160x3840 at 60 fps, exactly 1440 frames, the audio as long as the picture
 - the picture closes: the step from the last frame to the first is no bigger than the other photo-instant steps (the export adds a little
   temporal noise to every frame, so the comparison is between pairs of the same file)
 - the sound: check-audio.py on the mastered track (loudness, true peak, no thump, no click at the seam)
"""
import json, subprocess, sys
import numpy as np

path = sys.argv[1]
fails = []
def must(ok, msg):
    print(("ok    " if ok else "FAIL  ") + msg)
    if not ok:
        fails.append(msg)

probe = json.loads(subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-show_entries", "stream=codec_name,width,height,r_frame_rate,nb_read_frames,duration,codec_type", "-of", "json", path], capture_output=True, text=True, check=True).stdout)
v = [s for s in probe["streams"] if s["codec_type"] == "video"][0]
a = [s for s in probe["streams"] if s["codec_type"] == "audio"][0]
must(v["codec_name"] == "h264" and v["width"] == 2160 and v["height"] == 3840, f"video {v['codec_name']} {v['width']}x{v['height']}")
must(v["r_frame_rate"] == "60/1", f"frame rate {v['r_frame_rate']}")
must(int(v["nb_read_frames"]) == 1440, f"{v['nb_read_frames']} frames (1440 = 24 s at 60 fps)")
dv, da = float(v["duration"]), float(a["duration"])
print(f"      video {dv:.3f} s, audio {da:.3f} s")
must(abs(dv - 24.0) < 0.02, "the picture is 24.00 s")
must(abs(da - dv) < 0.12, "the audio is as long as the picture (within an AAC frame or two)")

# ---- the picture at the seam: frames around the loop point and around the first photo instant, at a quarter of the width
def frame(i):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"select=eq(n\\,{i}),scale=540:960", "-vsync", "0", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.uint8).reshape(960, 540, 3).astype(np.float64)
# photo instants are (k + 1/2) / 6 s = frames 5, 15, 25 ...: the step 4 -> 5 is one; the loop point (1439 -> 0) is an ordinary step
pairs = {"ordinary 2->3": (2, 3), "ordinary 12->13": (12, 13), "ordinary 52->53": (52, 53), "photo 4->5": (4, 5), "photo 14->15": (14, 15), "photo 24->25": (24, 25)}
fr = {}
def get(i):
    if i not in fr:
        fr[i] = frame(i)
    return fr[i]
res = {}
for name, (i, j) in pairs.items():
    res[name] = float(np.mean(np.abs(get(i) - get(j))))
    print(f"      {name}: mean abs difference {res[name]:.3f}")
loop = float(np.mean(np.abs(get(1439) - get(0))))
print(f"      loop 1439->0: mean abs difference {loop:.3f}")
photo_max = max(res[k] for k in res if k.startswith("photo"))
ordinary_max = max(res[k] for k in res if k.startswith("ordinary"))
must(loop < 1.25 * ordinary_max + 0.2, "the step that closes the loop is an ordinary step (no bigger than the ordinary steps elsewhere)")
must(photo_max > ordinary_max * 0.9, "(sanity) the photo-instant pairs are the bigger steps, as designed")

# ---- the sound of the master
r = subprocess.run([sys.executable, __file__.replace("check-final.py", "check-audio.py"), path, "--final"])
must(r.returncode == 0, "check-audio.py on the mastered track")
print("FINAL CHECK " + ("FAILED: " + "; ".join(fails) if fails else "PASSED"))
sys.exit(1 if fails else 0)
