"""Every frame of two masters of the same film against each other (480x270 luma, 30 px tiles).
usage: python3 tools/compare_masters.py a.mp4 b.mp4   -> qa/compare_masters.json"""
import json, subprocess, sys
import numpy as np
from concurrent.futures import ThreadPoolExecutor
A, B = sys.argv[1:3]; n = 480*270
N = int(subprocess.run(["ffprobe","-v","error","-select_streams","v","-show_entries","stream=nb_frames","-of","csv=p=0",A],capture_output=True,text=True).stdout)
def rd(f, k0, c): return subprocess.Popen(["ffmpeg","-v","error","-threads","2","-ss",f"{max(k0-.5,0)/60:.6f}","-i",f,"-frames:v",str(c),"-vf","scale=480:270:flags=area,format=gray","-f","rawvideo","-"],stdout=subprocess.PIPE)
def part(r):
    k0, k1 = r; p, q = rd(A, k0, k1-k0), rd(B, k0, k1-k0); out = []
    for k in range(k0, k1):
        a, b = p.stdout.read(n), q.stdout.read(n)
        if len(a) < n or len(b) < n: raise SystemExit(f"short read at frame {k}")
        d = np.abs(np.frombuffer(a, np.uint8).astype(np.int16) - np.frombuffer(b, np.uint8)).reshape(9, 30, 16, 30)
        out.append((round(float(d.mean((1, 3)).max()), 2), k))
    return out
e = np.linspace(0, N, 5).astype(int)
with ThreadPoolExecutor(4) as P: R = sorted(sum(P.map(part, zip(e, e[1:])), []), key=lambda x: -x[0])
v = np.array([x[0] for x in R]); r = dict(frames=len(R), median=float(np.median(v)), worst=[[a, round(int(k)/60, 3)] for a, k in R[:5]], frames_over_6=int((v > 6).sum()))
json.dump(r, open("qa/compare_masters.json", "w"), indent=1); print(json.dumps(r))
