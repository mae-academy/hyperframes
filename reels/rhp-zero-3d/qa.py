#!/usr/bin/env python3
"""Frame integrity and motion smoothness of a rendered MP4:  python3 qa.py out/final_rhp_zero_1080p30.mp4"""

import subprocess
import sys

FPS, FRAMES, W, H = 30, 420, 108, 192


def run(*cmd):
    r = subprocess.run(cmd, capture_output=True, check=True)
    return r.stdout, r.stderr.decode()


path = sys.argv[1]
pts = [float(x.strip(",")) for x in run("ffprobe", "-v", "error", "-select_streams", "v", "-show_entries",
                                        "frame=pts_time", "-of", "csv=p=0", path)[0].decode().split()]
gaps = sum(abs(b - a - 1 / FPS) > 2e-4 for a, b in zip(pts, pts[1:]))
errors = run("ffmpeg", "-v", "error", "-i", path, "-f", "null", "-")[1].strip()
md5 = run("ffmpeg", "-v", "error", "-i", path, "-map", "0:v", "-f", "framemd5", "-")[0].decode()
hashes = [line.split(",")[-1].strip() for line in md5.splitlines() if not line.startswith("#")]
repeated = sum(a == b for a, b in zip(hashes, hashes[1:]))

# motion on a small grey copy (averages the film grain out); index 419 is the step across the loop seam
raw = run("ffmpeg", "-v", "error", "-i", path, "-vf", f"scale={W}:{H}:flags=area,format=gray", "-f", "rawvideo", "-")[0]
f = [raw[i: i + W * H] for i in range(0, len(raw), W * H)]
d = [sum(abs(x - y) for x, y in zip(f[k], f[(k + 1) % len(f)])) / (W * H) for k in range(len(f))]
n = len(d)
spikes = [k for k in range(n) if d[k] > 1.6 * max(d[k - 1], d[(k + 1) % n]) + 0.2]
dips = [k for k in range(n) if d[k] < 0.5 * min(d[k - 1], d[(k + 1) % n]) - 0.05]

print(f"frames {len(pts)}/{FRAMES}, irregular timestamps {gaps}, repeated frames {repeated}, decode errors {len(errors)}")
print(f"one-frame jumps {[round(k / FPS, 2) for k in spikes]}  one-frame stalls {[round(k / FPS, 2) for k in dips]}")
print(f"loop seam step {d[-1]:.2f} (neighbours {d[-2]:.2f}, {d[0]:.2f}); largest step {max(d):.2f} at {d.index(max(d)) / FPS:.2f} s")
ok = len(pts) == FRAMES and not (gaps or repeated or errors or spikes or dips)
print("PASS" if ok else "FAIL")
sys.exit(0 if ok else 1)
