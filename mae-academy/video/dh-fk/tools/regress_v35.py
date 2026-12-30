"""Untouched scenes: every frame of a V4 scene file against the approved V3.5 master, shifted by whole frames (480x270 luma).
usage: python3 tools/regress_v35.py <v3.5 master.mp4> <renders dir> <scene>=<shift frames> ...  -> qa/regress_v35.json"""
import json, math, subprocess, sys
import numpy as np
from concurrent.futures import ThreadPoolExecutor
old, D, *S = sys.argv[1:]
m = json.load(open("assets/audio/timeline_sync.json")); c = m["cuts"] + [["end", m["total_sec"]]]
F = {n: (math.ceil(a*60-1e-4), math.ceil(b*60-1e-4)) for (n, a), (_, b) in zip(c, c[1:])}
def gray(f, k0, n):
    q = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{max(k0-.5,0)/60:.6f}", "-i", f, "-frames:v", str(n), "-vf", "scale=480:270:flags=area,format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
    return np.frombuffer(q, np.uint8).reshape(-1, 270, 480).astype(np.int16)
def one(a):
    s, sh = a.split("="); k0, k1 = F[s]; worst = []; done = 0
    for k in range(k0, k1, 600):
        n = min(600, k1-k); d = np.abs(gray(f"{D}/scene_{s}.mp4", k-k0, n) - gray(old, k-int(sh), n))
        # mean over 30x30 px tiles: a changed label or a moved part stands out, compression noise does not
        t = d.reshape(n, 9, 30, 16, 30).mean((2, 4)).max((1, 2)); done += n
        worst += [(round(float(v), 2), round((k+i)/60, 2)) for i, v in enumerate(t)]
    w = sorted(worst, reverse=True); bad = [x for x in w if x[0] > 6]
    return s, {"frames": done, "worst_tile_mean_abs": w[:3], "frames_over_6": len(bad), "span": [min(b[1] for b in bad), max(b[1] for b in bad)] if bad else None}
with ThreadPoolExecutor(2) as p: R = dict(p.map(one, S))
json.dump(R, open("qa/regress_v35.json", "w"), indent=1); print(json.dumps(R, indent=1))
