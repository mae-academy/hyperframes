"""V4 sync manifest: assets/audio/timeline_sync.json and silences.json for master_vo_v4.wav.
New Clip #5: words come from a fresh forced alignment on the new master. Every other clip was moved by a whole number of
frames without touching a sample, so its word times are the original ones plus that exact shift; a fresh alignment and
the waveform itself are used to check them (qa/sync_v4.json).
usage: python3 tools/sync_v4.py"""
import json, os, re, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
import numpy as np, soundfile as sf
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, "..", "script")]; os.chdir(os.path.join(H, ".."))
from align import align
from vo_script import BLOCKS
A, SR, FPS = "assets/audio/", 48000, 60
o = json.load(open(A + "timeline_v35.json")); c5 = json.load(open("qa/clip5_v4.json")); sil = json.load(open(A + "silences_v35.json"))
x, _ = sf.read(A + "master_vo_v4.wav"); old, _ = sf.read(A + "master_vo.wav")
D = c5["shift_frames"]; NEW = "5:S2c"
def shift(b):
    n = int(b.split(":")[0]); return 0 if n < 5 else D["zero_pose"] if n == 6 else D["scene3"] if n <= 10 else D["scene4_on"]
fr = lambda t: int(round(t * FPS + 1e-9))
r4 = lambda t: round(t, 5)
def moved(e, keys, d):
    e = dict(e)
    for k in keys:
        if k in e: e[k] = r4(e[k] + d / FPS)
    for k in ("start_frame", "end_frame"):
        if k in e: e[k] += d
    return e
def job(b):  # forced alignment of one block on the new master
    name, text, a, z = b; f = tempfile.mktemp(suffix=".wav"); a = max(0, a - 0.35); sf.write(f, x[int(a * SR):int((z + 0.35) * SR)], SR)
    ws, sg = align(f, text); os.remove(f)
    return name, [(re.sub(r"\(\d+\)$", "", s), a + p, a + q) for s, p, q in sg if not s.startswith("<")]
if __name__ == "__main__":
    ob = {b["block"]: b for b in o["blocks"]}; blocks = []
    for sc, name, text in BLOCKS:
        b = moved(ob[name], ("speech_t0", "speech_t1"), 0 if name == NEW else shift(name)); b["scene"], b["text"] = sc, text
        if name == NEW: b["speech_t0"], b["speech_t1"] = r4(c5["clip5"][0] + 0.030), r4(c5["clip5"][1])
        blocks.append(b)
    with ProcessPoolExecutor(4) as ex: al = dict(ex.map(job, [(b["block"], b["text"], b["speech_t0"], b["speech_t1"]) for b in blocks]))
    words, sents, params, pauses, dev = [], [], [], [], []
    for b in blocks:
        n, sc = b["block"], b["scene"]; d = shift(n)
        if n == NEW:
            base = c5["clip5"][0]; edge = [[base + e for e in c["clip"]] for c in c5["cuts"]]
            ws = [dict(block=n, scene=sc, word=w, t0=r4(p), t1=r4(q)) for w, p, q in al[n]]
            for w in ws: w.update(start_frame=fr(w["t0"]), end_frame=fr(w["t1"]))
            for (p, q), kind in zip([(edge[1][1], edge[2][0]), (edge[2][1], edge[3][0]), (edge[4][1], edge[5][0])], "||◆"):
                e = dict(block=n, kind=kind, markers=[kind], t0=r4(p), t1=r4(q), snap=["◆"] if kind == "◆" else [], start_frame=fr(p), end_frame=fr(q))
                if kind == "◆": e.update(snap_t0=r4(q - 0.6), snap_t1=r4(q))
                pauses.append(e)
            k = 0
            for part in ("Z i minus one lies on joint axis i minus one; X i minus one is perpendicular toward axis i; Y i minus one follows the right-hand rule.", "Ninety degrees at both ends."):
                m = len(re.findall(r"[A-Za-z']+", part)); s, e = ws[k]["t0"], ws[k + m - 1]["t1"]; k += m
                sents.append(dict(block=n, scene=sc, text=part, start_sec=s, end_sec=e, start_frame=fr(s), end_frame=fr(e)))
            assert k == len(ws)
        else:
            ws = [dict(moved(w, ("t0", "t1"), d), scene=sc) for w in o["words"] if w["block"] == n]
            for w, (v, p, q) in zip(ws, al[n], strict=True): assert w["word"] == v; dev.append((n, v, p - w["t0"], q - w["t1"]))
            sents += [dict(moved(s, ("start_sec", "end_sec"), d), scene=sc) for s in o["sentences"] if s["block"] == n]
            params += [moved(s, ("start_sec", "end_sec"), d) for s in o["parameters"] if s["block"] == n]
            pauses += [moved(s, ("t0", "t1", "snap_t0", "snap_t1"), d) for s in o["pauses"] if s["block"] == n]
        words += ws
    total = len(x) / SR; names = list(dict.fromkeys(b["scene"] for b in blocks)); scenes = []; edge = 0.0
    sp = lambda a, b: dict(start_sec=round(a, 4), end_sec=round(b, 4), start_frame=fr(a), end_frame=fr(b))
    for i, s in enumerate(names):
        bs = [b for b in blocks if b["scene"] == s]; nx = next((b["speech_t0"] for b in blocks if i + 1 < len(names) and b["scene"] == names[i + 1]), None)
        e = total if nx is None else (bs[-1]["speech_t1"] + nx) / 2
        scenes.append(dict(scene=s, **sp(edge, e), speech=sp(bs[0]["speech_t0"], bs[-1]["speech_t1"]), blocks=[b["block"] for b in bs])); edge = e
    f = lambda t, k: (t * FPS + k) / FPS
    s3, s4 = D["scene3"], D["scene4_on"]
    # picture cuts: id, start. V3.5 times + the shift of the clip they lead into
    cuts = [["01", 0.0], ["02a", 17.25], ["02b", 37.1], ["03", f(63.45, s3)], ["03b", f(119.3, s3)]] + [[i, f(t, s4)] for i, t in
        (("04", 119.3), ("05", 155.45), ("06", 177.4), ("07", 230.1), ("08", 294.1), ("09", 320.5), ("10", 357.6), ("11", 379.4))]
    L = c5["loudness"]
    m = {**{k: o[k] for k in ("fps", "width", "height", "sample_rate")}, "total_sec": round(total, 5), "total_frames": int(np.ceil(total * FPS - 1e-6)), "loudness_lufs": -16.0, "true_peak_dbfs": L["true_peak"],
         "aligner": o["aligner"], "pause_rules": {**o["pause_rules"], "clip 5": "0.30 | 0.30 | 0.60 snap"}, "shift_frames": {"S1": 0, "S2": 0, "S3": s3, "S3B": D["zero_pose"], **{s: s4 for s in names[4:]}},
         "cuts": [[i, round(t, 6)] for i, t in cuts], "scenes": scenes, "blocks": blocks, "sentences": sents, "parameters": params, "pauses": pauses, "words": words}
    json.dump(m, open(A + "timeline_sync.json", "w"), indent=1, ensure_ascii=False)
    # silences: the measured ones move with their audio; inside and around Clip #5 they are measured again
    seg = [(0, 36.95, 0), (63.0, 119.2, s3), (51.0, 63.3, D["zero_pose"]), (119.4, 1e9, s4)]; S = []
    for a, b, d in seg: S += [[p + d / FPS, q + d / FPS] for p, q in sil if p >= a and q <= b]
    h = SR // 100; e = 20 * np.log10(np.sqrt((x[: len(x) // h * h].reshape(-1, h) ** 2).mean(1)) + 1e-9); q = e < -47; i = 0
    have = np.zeros(len(q) + 1, bool)
    for a, b in S: have[int(a * 100):int(b * 100) + 1] = True
    while i < len(q):
        j = i
        while j < len(q) and q[j]: j += 1
        near = lambda t: 36.6 < t < f(64.3, s3) or f(118.5, s3) < t < f(120, s4)
        if j - i >= 25 and near(i / 100) and not have[i:j].any(): S.append([i / 100 + 0.01, j / 100 - 0.01])
        i = max(j, i + 1)
    S.sort(); json.dump([[r4(a), r4(b)] for a, b in S], open(A + "silences.json", "w"))
    # ---- drift: is every sample of Scenes 4 .. Close at its old place + 46 frames? ----
    a = int(119.45 * SR); lag = s4 * 800; nw, od = np.round(x[a + lag:] * 2 ** 23), np.round(old[a:] * 2 ** 23); df = np.flatnonzero(nw != od); P = c5["links_patch"]
    inside = bool(len(df) == 0 or ((df + a + lag) / SR >= P[0] - .001).all() and ((df + a + lag) / SR <= P[1] + .001).all())
    v = np.array([[p, q] for _, _, p, q in dev]); late = np.array([[p, q] for n, _, p, q in dev if int(n.split(":")[0]) >= 11])
    rep = dict(words=len(words), scene4_to_close=dict(samples_compared=len(od), samples_changed=int(len(df)), changed_only_in_links_patch=inside, drift_frames=0 if inside else None, shift_frames=s4),
        realignment=dict(words=len(dev), median_ms=round(float(np.median(v)) * 1000, 1), within_20ms_pct=round(float((abs(v) <= .0201).mean()) * 100, 1), scene4_to_close_median_ms=round(float(np.median(late)) * 1000, 1), scene4_to_close_within_20ms_pct=round(float((abs(late) <= .0201).mean()) * 100, 1),
            worst=[[n, w, round(p, 3), round(q, 3)] for n, w, p, q in sorted(dev, key=lambda r: -max(abs(r[2]), abs(r[3])))[:6]]),
        order=[b["block"] for b in blocks], cuts=m["cuts"], total_frames=m["total_frames"])
    json.dump(rep, open("qa/sync_v4.json", "w"), indent=1); print(json.dumps(rep, indent=0)); print([(w["word"], w["t0"], w["t1"]) for w in words if w["block"] == NEW]); print([s for s in S if 36 < s[0] < 53 or 105 < s[0] < 121])
