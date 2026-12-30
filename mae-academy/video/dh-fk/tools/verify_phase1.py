import json, numpy as np, soundfile as sf, os, sys
O = os.path.join(os.path.dirname(__file__), "..", "assets", "audio")
m = json.load(open(f"{O}/timeline_sync.json")); x, sr = sf.read(f"{O}/master_vo_v4.wav"); x = x.astype(np.float32)
hop = sr // 200; n = len(x) // hop; e = 20 * np.log10(np.maximum(np.sqrt((x[:n*hop].reshape(n, hop) ** 2).mean(1)), 1e-9))
fl = float(np.percentile(e[e > -100], 5)); speech = e > fl + 9.0   # voiced = 9 dB over the room-tone floor
bad = 0; res = []
# 1) snap windows must be fully silent; every pause must contain a silent run >= its nominal length (minus 40 ms tolerance)
for p in m["pauses"]:
    if "snap_t0" in p:
        a, b = int(p["snap_t0"] * 200), int(p["snap_t1"] * 200); act = speech[a:b].mean()
        if act > 0.0: bad += 1; res.append(f"SNAP NOT SILENT {p['block']} {p['snap_t0']}-{p['snap_t1']} activity {act:.2f}")
    need = {"|": 0.30, "||": 0.80, "◆": 0.90}[p["kind"]]
    a, b = int((p["t0"] - 0.15) * 200), int((p["t1"] + 0.15) * 200); run = best = 0
    for v in speech[a:b]: run = 0 if v else run + 1; best = max(best, run)
    if best / 200 < need - 0.04 and not p.get("lead"): bad += 1; res.append(f"SHORT PAUSE {p['block']} {p['kind']} silent {best/200:.2f} < {need}")
# 2) every word must sit on voiced energy (alignment sanity): >=55% of its frames above floor
weak = []
for w in m["words"]:
    a, b = int(w["t0"] * 200), max(int(w["t0"] * 200) + 1, int(w["t1"] * 200)); frac = speech[a:b].mean()
    if frac < 0.55: weak.append((w["block"], w["word"], w["t0"], round(float(frac), 2)))
dur = [(w["block"], w["word"], round(w["t1"] - w["t0"], 3)) for w in m["words"] if (w["t1"] - w["t0"]) < 0.05 or (w["t1"] - w["t0"]) > 1.3]
print("pauses", len(m["pauses"]), "snaps", sum(1 for p in m["pauses"] if "snap_t0" in p), "| violations", bad)
for r in res: print(" ", r)
print("words on weak energy:", len(weak), "of", len(m["words"])); 
for w in weak[:25]: print("  ", w)
print("odd durations:", dur[:15])
# 3) clipping / clicks: max sample, largest sample-to-sample jump at cut points
print("peak", float(np.abs(x).max()), "max |dx|", float(np.abs(np.diff(x)).max()))
