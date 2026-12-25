"""Phase 1: ingest -> clean -> align -> crop at silent gaps -> enforce pause architecture -> stitch -> loudness -> sync manifest."""
import os, re, sys, json, subprocess, math, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "script"))
from vo_script import BLOCKS
from align import align, FIX
SR = 48000; FPS = 60
SRC = sys.argv[1]; OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..")); WORK = os.environ.get("WORK", "/tmp/dhfk_work"); os.makedirs(WORK, exist_ok=True)
PAUSE = {"|": 0.30, "||": 0.80, "◆": 0.90}   # ◆ = 0.30 s hold + 0.60 s silent snap window
EXCISE = {16: [(3.51, 3.74)]}   # clip 16 (SCARA intro): stray fricative 'six' between 'links' and 'four'
SNAP = 0.60; G_SAME, G_NEW = 0.80, 1.20; LEAD, TAIL = 0.50, 1.00
def sh(*a): return subprocess.run(a, capture_output=True, text=True, check=True)

def tokens(text):
    t = text
    for a, b in FIX: t = t.replace(a, b)
    return re.findall(r"\|\||\||◆|[A-Za-z']+", t)
def db(x): return 20 * np.log10(np.maximum(x, 1e-9))
def env(x, hop=SR // 200):  # 5 ms RMS
    n = len(x) // hop; return db(np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1)))

clips, stats = [], []
for i, (scene, name, text) in enumerate(BLOCKS, 1):
    src = f"{SRC}/vo {i}.m4a"; w = f"{WORK}/c{i}.wav"
    sh("ffmpeg", "-y", "-v", "error", "-i", src, "-af", "pan=mono|c0=0.5*c0+0.5*c1,highpass=f=80", "-ar", str(SR), "-c:a", "pcm_f32le", w)
    x, _ = sf.read(w, dtype="float32")
    for (a0, b0) in EXCISE.get(i, []):   # remove stray non-speech/mis-spoken material (V2 audio repair), replaced by local room tone, 15 ms crossfades
        ia, ib = int(a0 * SR), int(b0 * SR); n = ib - ia; xf = int(0.015 * SR)
        tone = x[ib + xf: ib + xf + n].copy()   # room tone from the silent stretch right after the excised span (must contain no speech)
        assert float(np.sqrt((tone ** 2).mean())) < 3 * float(np.sqrt((x[:int(0.3 * SR)] ** 2).mean())) + 1e-3, "tone source is not silent"
        ramp = np.linspace(0, 1, xf, dtype=np.float32); tone[:xf] = x[ia:ia + xf] * (1 - ramp) + tone[:xf] * ramp; tone[-xf:] = tone[-xf:] * (1 - ramp) + x[ib - xf:ib] * ramp
        x[ia:ib] = tone
    e = env(x); nf = float(np.percentile(e, 10)); 
    j = json.loads(re.search(r"\{.*\}", sh("ffmpeg", "-i", w, "-af", "ebur128=peak=true", "-f", "null", "-").stderr.split("Summary:")[0][-0:] or "{}", re.S).group(0)) if False else None
    ebur = sh("ffmpeg", "-nostats", "-i", w, "-af", "ebur128=peak=sample", "-f", "null", "-").stderr
    lufs = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", ebur)[-1]); pk = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", ebur)[-1])
    ws, segs = align(w, text)
    sw = [(re.sub(r"\(\d+\)$", "", s), a, b) for s, a, b in segs if not s.startswith("<")]
    assert len(sw) == len(ws), (i, len(sw), len(ws))
    clips.append(dict(i=i, scene=scene, name=name, text=text, x=x, e=e, nf=nf, words=sw))
    stats.append(dict(clip=i, block=name, scene=scene, dur=round(len(x) / SR, 3), lufs=lufs, peak_dbfs=pk, noise_floor_db=round(nf, 1), n_words=len(ws)))
    print(f"clip {i:2d} {name:5s} {len(x)/SR:6.2f}s  LUFS {lufs:6.1f}  peak {pk:5.1f}  floor {nf:6.1f} dB  words {len(ws)}", flush=True)

def fade(a, n=int(0.012 * SR)):
    a = a.copy(); n = min(n, len(a) // 2)
    if n > 0: r = np.linspace(0, 1, n, dtype=np.float32); a[:n] *= r; a[-n:] *= r[::-1]
    return a
def runs_below(e, lo, hi, thr):  # frame indices
    best = (0, None, None); cur = None
    for k in range(lo, hi):
        if e[k] < thr:
            cur = k if cur is None else cur
            if k - cur + 1 > best[0]: best = (k - cur + 1, cur, k)
        else: cur = None
    return best
issues = []
def segment_clip(c):
    """-> list of segments: dict(a,b (sec in source), words[...], marker_after) + lead/trail markers"""
    toks = tokens(c["text"]); wi = 0; groups = []; cur = []; mk = []; lead = None; pending = None
    seq = []
    for t in toks:
        if t in PAUSE: seq.append(("m", t))
        else: seq.append(("w", wi)); wi += 1
    # group words between markers
    segs = []; cur = []; marker_after = []
    lead_m = []; i = 0
    while i < len(seq) and seq[i][0] == "m": lead_m.append(seq[i][1]); i += 1
    while i < len(seq):
        if seq[i][0] == "w": cur.append(seq[i][1]); i += 1
        else:
            ms = []
            while i < len(seq) and seq[i][0] == "m": ms.append(seq[i][1]); i += 1
            segs.append((cur, ms)); cur = []
    if cur: segs.append((cur, []))
    return lead_m, segs
def pick(ms): return max(ms, key=lambda m: PAUSE[m]) if ms else None

out = [np.zeros(int((LEAD - 0.04) * SR), dtype=np.float32)]; t_out = LEAD - 0.04  # seconds cursor
words_out, pauses, blocks_out = [], [], []
def add_silence(sec):
    global t_out
    n = int(round(sec * SR)); out.append(np.zeros(n, dtype=np.float32)); t_out += n / SR
def add_audio(a):
    global t_out
    out.append(a); t_out += len(a) / SR

prev_scene = None; prev_end_pad = 0.0; prev_trail = None
for c in clips:
    x, e, nf, W = c["x"], c["e"], c["nf"], c["words"]; thr = max(nf + 8.0, -62.0)
    lead_m, segs = segment_clip(c)
    n_snap_lead = "◆" in lead_m
    # gap before this block
    if prev_scene is None: gap = 0.0
    else:
        gap = G_NEW if c["scene"] != prev_scene else G_SAME
        if n_snap_lead: gap = max(gap, PAUSE["◆"])
        if prev_trail: gap = max(gap, PAUSE[prev_trail])
    # start edge: first frame above thr near first word, minus 30 ms
    fs = W[segs[0][0][0]][1]
    k0 = int(max(0, fs - 0.20) * 200); k1 = int((fs + 0.08) * 200)
    ks = next((k for k in range(k0, k1) if e[k] >= thr), int(fs * 200)); start_src = max(0.0, ks / 200 - 0.030 - 0.04)
    # per-segment source spans
    spans = []
    for si, (idx, ms) in enumerate(segs):
        s_first, s_last = W[idx[0]][1], W[idx[-1]][2]
        a = start_src if si == 0 else None; b = None
        spans.append([a, b])
    cutinfo = {}
    for si in range(len(segs) - 1):
        l_last = W[segs[si][0][-1]][2]; r_first = W[segs[si + 1][0][0]][1]
        lo = int(max(0, l_last - 0.10) * 200); hi = int(min(len(e), (r_first + 0.10) * 200))
        n, ra, rb = runs_below(e, lo, hi, thr)
        if n >= 3:
            L = (rb - ra + 1) / 200; tail = min(0.04, 0.3 * L); head = min(0.08, 0.6 * L)   # >=40 ms pre-roll so fricative onsets ('Fr') survive; word times are invariant to head/tail
            spans[si][1] = ra / 200 + tail; spans[si + 1][0] = (rb + 1) / 200 - head
            cutinfo[si] = (tail, head, ra / 200, (rb + 1) / 200)
        else:
            m = lo + int(np.argmin(e[lo:hi])); spans[si][1] = spans[si + 1][0] = m / 200
            cutinfo[si] = (0.0, 0.0, m / 200, m / 200)
            issues.append(f"clip {c['i']}: no silent gap between segment {si} and {si+1} (cut at energy minimum {m/200:.2f}s)")
    le = W[segs[-1][0][-1]][2]; k0 = int(max(0, le - 0.08) * 200); k1 = min(len(e) - 1, int((le + 0.35) * 200))
    ke = max([k for k in range(k0, k1) if e[k] >= thr] or [int(le * 200)]); end_src = min(len(x) / SR, ke / 200 + 0.080)
    spans[-1][1] = end_src
    head_pad = ks / 200 - start_src; tail_pad = end_src - ke / 200
    # place: gap before block (account for the pads already inside audio)
    if prev_scene is not None:
        add_silence(max(0.0, gap - prev_end_pad - head_pad))
        gs, ge = t_out - 0, t_out
    block_start_t = t_out
    segt = []
    for si, (idx, ms) in enumerate(segs):
        a, b = spans[si]; seg_audio = fade(x[int(a * SR): int(b * SR)])
        off = t_out
        add_audio(seg_audio)
        for wi in idx:
            w, s, en = W[wi]; words_out.append(dict(block=c["name"], scene=c["scene"], word=w, t0=round(off + (s - a), 4), t1=round(off + (en - a), 4)))
        last_end = off + (W[idx[-1]][2] - a)
        if si < len(segs) - 1:
            m = pick(ms); need = PAUSE[m]
            tail_kept, head_kept, vend_src, _vs = cutinfo[si]
            add_silence(max(0.0, need - tail_kept - head_kept))
            g0 = off + (vend_src - a)   # voiced end of the left segment in the master timeline
            pauses.append(dict(block=c["name"], kind=m, markers=ms, t0=round(g0, 4), t1=round(g0 + need, 4), snap=(["◆"] if "◆" in ms else [])))
            if "◆" in ms: pauses[-1]["snap_t0"] = round(g0 + need - SNAP, 4); pauses[-1]["snap_t1"] = round(g0 + need, 4)
        else:
            trail_m = pick(ms) if ms else None
        segt.append((off, t_out))
    block_end_t = t_out
    # block markers (lead snap): window = last 0.6 s of the gap before the first speech
    first_speech = block_start_t + head_pad
    last_voiced = off + (ke / 200 - a)
    if n_snap_lead:
        pauses.append(dict(block=c["name"], kind="◆", markers=["◆"], t0=round(first_speech - gap, 4) if prev_scene else round(first_speech - 0.9, 4), t1=round(first_speech, 4), snap=["◆"], snap_t0=round(first_speech - SNAP, 4), snap_t1=round(first_speech, 4), lead=True))
    trail = pick(segs[-1][1]) if segs[-1][1] else None
    blocks_out.append(dict(block=c["name"], scene=c["scene"], speech_t0=round(first_speech, 4), speech_t1=round(last_voiced, 4), trailing_marker=trail, text=c["text"]))
    prev_scene = c["scene"]; prev_end_pad = tail_pad
    prev_trail = trail
add_silence(TAIL)
mix = np.concatenate(out); total = len(mix) / SR
raw_path = f"{WORK}/stitched_f32.wav"; sf.write(raw_path, mix, SR, subtype="FLOAT")
# --- broadcast cleanup: light de-ess, then 2-pass loudnorm to -16 LUFS / -1.5 dBTP
base = "deesser=i=0.3:m=0.5:f=0.5:s=o"
p1 = sh("ffmpeg", "-nostats", "-i", raw_path, "-af", f"{base},loudnorm=I=-16:TP=-1.5:LRA=7:print_format=json", "-f", "null", "-").stderr
m = json.loads(p1[p1.rindex("{"):])
ln = f"loudnorm=I=-16:TP=-1.5:LRA=7:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true"
os.makedirs(f"{OUT}/assets/audio", exist_ok=True)
sh("ffmpeg", "-y", "-v", "error", "-i", raw_path, "-af", f"{base},{ln}", "-ar", "48000", "-c:a", "pcm_s24le", f"{OUT}/assets/audio/master_vo.wav")
sh("ffmpeg", "-y", "-v", "error", "-i", f"{OUT}/assets/audio/master_vo.wav", "-c:a", "libmp3lame", "-b:a", "192k", f"{OUT}/assets/audio/master_vo.mp3")
fin = sh("ffmpeg", "-nostats", "-i", f"{OUT}/assets/audio/master_vo.wav", "-af", "ebur128=peak=true", "-f", "null", "-").stderr
final_lufs = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", fin)[-1]); final_tp = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", fin)[-1])
# --- sync manifest
fr = lambda t: int(round(t * FPS))
def span(t0, t1): return dict(start_sec=round(t0, 3), end_sec=round(t1, 3), start_frame=fr(t0), end_frame=fr(t1))
# parameters
IDX = {"zero": "0", "one": "1", "two": "2", "three": "3", "four": "4", "five": "5", "six": "6", "i": "i", "n": "N"}
SYM = {"a": "a", "alpha": r"\alpha", "d": "d", "theta": r"\theta"}
params = []
for k, w in enumerate(words_out):
    if w["word"] in SYM and k + 1 < len(words_out) and words_out[k + 1]["block"] == w["block"] and words_out[k + 1]["word"] in IDX:
        if w["word"] == "a" and words_out[k + 1]["word"] in ("true",): continue
        idx = IDX[words_out[k + 1]["word"]]; end = k + 1
        if idx in ("i", "N") and k + 3 < len(words_out) and words_out[k + 2]["word"] == "minus" and words_out[k + 3]["word"] == "one":
            idx = idx + "-1"; end = k + 3
        params.append(dict(symbol=f"{SYM[w['word']]}_{{{idx}}}", spoken=" ".join(x["word"] for x in words_out[k:end + 1]), block=w["block"], **span(w["t0"], words_out[end]["t1"])))
scene_names = []; 
for b in blocks_out:
    if b["scene"] not in scene_names: scene_names.append(b["scene"])
scenes = []
for si, s in enumerate(scene_names):
    bs = [b for b in blocks_out if b["scene"] == s]
    t0 = 0.0 if si == 0 else (prev_last + bs[0]["speech_t0"]) / 2
    nxt = [b for b in blocks_out if b["scene"] == scene_names[si + 1]][0]["speech_t0"] if si + 1 < len(scene_names) else None
    t1 = total if nxt is None else (bs[-1]["speech_t1"] + nxt) / 2
    prev_last = bs[-1]["speech_t1"]
    scenes.append(dict(scene=s, **span(t0, t1), speech=span(bs[0]["speech_t0"], bs[-1]["speech_t1"]), blocks=[b["block"] for b in bs]))
sent = []
for b in blocks_out:
    ws_b = [w for w in words_out if w["block"] == b["block"]]
    # sentence = split at '.' (and ':' kept inside); recover by token counting in the text
    parts = [p for p in re.split(r"(?<=[.?!])\s*(?:\|\||\||◆)?\s*", re.sub(r"\s*◆\s*", " ◆ ", b["text"])) if p.strip(" |◆")]
    k = 0
    for p in parts:
        n = len(re.findall(r"[A-Za-z']+", re.sub(r"D-H|D–H", "d h", re.sub(r"Post-multiply", "post multiply", re.sub(r"Chapter 3", "chapter three", p)))))
        if n == 0: continue
        sent.append(dict(block=b["block"], scene=b["scene"], text=p.replace("|", "").replace("◆", "").strip(), **span(ws_b[k]["t0"], ws_b[k + n - 1]["t1"]))); k += n
for w in words_out: w.update(start_frame=fr(w["t0"]), end_frame=fr(w["t1"]))
for p in pauses: p.update(start_frame=fr(p["t0"]), end_frame=fr(p["t1"]))
manifest = dict(fps=FPS, width=1920, height=1080, sample_rate=48000, total_sec=round(total, 3), total_frames=fr(total), loudness_lufs=final_lufs, true_peak_dbfs=final_tp,
                aligner="pocketsphinx forced alignment (word timing resolution 10 ms)", pause_rules={"|": 0.3, "||": 0.8, "◆": "0.3 hold + 0.6 silent snap window"},
                scenes=scenes, blocks=blocks_out, sentences=sent, parameters=params, pauses=pauses, words=words_out)
json.dump(manifest, open(f"{OUT}/assets/audio/timeline_sync.json", "w"), indent=1, ensure_ascii=False)
json.dump(dict(clips=stats, issues=issues), open(f"{OUT}/assets/audio/ingest_report.json", "w"), indent=1)
print(f"\nTOTAL {total:.2f}s  frames {fr(total)}  LUFS {final_lufs}  TP {final_tp}  scenes {len(scenes)} params {len(params)} pauses {len(pauses)} issues {len(issues)}")
for s in issues: print("ISSUE", s)
