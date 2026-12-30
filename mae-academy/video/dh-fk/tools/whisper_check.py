"""Second, independent alignment: Whisper word timestamps on the master, sequence-matched to the manifest words.
Outputs assets/audio/whisper_words.json and whisper_check.json (transcript diff vs script + per-parameter timing deltas)."""
import json, re, difflib, os, sys
from faster_whisper import WhisperModel
O = os.path.join(os.path.dirname(__file__), "..", "assets", "audio"); M = json.load(open(f"{O}/timeline_sync.json"))
model = sys.argv[1] if len(sys.argv) > 1 else "medium"
cache = f"{O}/whisper_words.json"
if os.path.exists(cache) and "--redo" not in sys.argv: ww = json.load(open(cache))
else:
    import subprocess, numpy as np
    w = WhisperModel(model, device="cpu", compute_type="int8")
    audio = np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f"{O}/master_vo_v4.wav","-ac","1","-ar","16000","-f","f32le","-"],capture_output=True).stdout, dtype=np.float32)
    seg, _ = w.transcribe(audio, language="en", word_timestamps=True, beam_size=5, vad_filter=False, condition_on_previous_text=False,
        initial_prompt="Modified Denavit-Hartenberg parameters: alpha, a, d, theta, SCARA, PUMA, revolute, prismatic, kinematics.")
    ww = [dict(w=x.word.strip(), s=round(x.start, 3), e=round(x.end, 3)) for s in seg for x in s.words]
    json.dump(ww, open(cache, "w"), indent=0)
import statistics
ONES="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(); TENS="_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()
def n2w(n): return ONES[n] if n < 20 else (TENS[n//10] + (ONES[n%10] if n%10 else "") if n < 100 else " ".join(ONES[int(c)] for c in str(n)))
def expand(t):
    t = t.lower().replace("π", "pi").replace("−", " minus ").replace("°", " degrees ")
    t = re.sub(r"(\d+)\.(\d+)", lambda m: m.group(1) + " point " + " ".join(m.group(2)), t)
    t = re.sub(r"\d+", lambda m: " " + n2w(int(m.group())) + " ", t)
    return re.sub(r"[^a-z]", "", t)
# character streams with owner-word maps
def stream(words, key):
    chars, own = [], []
    for k, x in enumerate(words):
        e = expand(x[key]); chars += list(e); own += [(k, j, len(e)) for j in range(len(e))]
    return chars, own
SC, so = stream(M["words"], "word"); WC, wo = stream(ww, "w")
# Whisper drops spoken "minus" before subscripts (writes a_{i-1}); also hyphen/"d h" spacing: strip 'minus' from both streams for the match
def strip_minus(ch, own):
    s = "".join(ch); keep = [True] * len(s)
    for m in re.finditer("minus", s):
        for q in range(m.start(), m.end()): keep[q] = False
    return [c for c, k in zip(ch, keep) if k], [o for o, k in zip(own, keep) if k]
SC2, so2 = strip_minus(SC, so); WC2, wo2 = strip_minus(WC, wo)
sm = difflib.SequenceMatcher(None, SC2, WC2, autojunk=False); mp = {}
diffs = []
for op, i1, i2, j1, j2 in sm.get_opcodes():
    if op == "equal":
        for k in range(i2 - i1): mp[i1 + k] = j1 + k
    else:
        sw = M["words"][so2[i1][0]]["word"] if i1 < len(so2) else ""; 
        diffs.append(dict(op=op, script="".join(SC2[i1:i2]), whisper="".join(WC2[j1:j2]), t_script=M["words"][so2[min(i1, len(so2)-1)][0]]["t0"], block=M["words"][so2[min(i1, len(so2)-1)][0]]["block"]))
ratio = sm.ratio()
def wtime(j, which):          # time of char j within whisper word, interpolated uniformly
    k, jj, L = wo2[j]; x = ww[k]; d = x["e"] - x["s"]
    return x["s"] + d * (jj + (0 if which == "s" else 1)) / L
# first char index of each script word in SC2
first = {}; last = {}
for q, (k, jj, L) in enumerate(so2): first.setdefault(k, q); last[k] = q
rows = []
for p in M["parameters"]:
    idx = [k for k, x in enumerate(M["words"]) if p["start_sec"] - 0.001 <= x["t0"] and x["t1"] <= p["end_sec"] + 0.001 and k in first]
    cs = [mp[q] for k in idx for q in range(first[k], last[k] + 1) if q in mp]
    if not cs: rows.append(dict(block=p["block"], spoken=p["spoken"], matched=False)); continue
    ws, we = wtime(cs[0], "s"), wtime(cs[-1], "e"); cover = len(cs) / sum(last[k] - first[k] + 1 for k in idx)
    rows.append(dict(block=p["block"], spoken=p["spoken"], matched=True, cover=round(cover, 2), ps_start=p["start_sec"], ps_end=p["end_sec"], wh_start=round(ws, 3), wh_end=round(we, 3), d_start=round(ws - p["start_sec"], 3), d_end=round(we - p["end_sec"], 3)))
m = [r for r in rows if r["matched"] and r["cover"] >= 0.8]
print(f"whisper[{model}] chars match ratio {ratio:.4f}; differing spans {len(diffs)}")
print(f"parameters with >=80% char coverage {len(m)}/{len(rows)};  |d_start|<=50ms {sum(abs(r['d_start'])<=0.05 for r in m)}  |d_end|<=50ms {sum(abs(r['d_end'])<=0.05 for r in m)}  median d_start {statistics.median(r['d_start'] for r in m):+.3f} d_end {statistics.median(r['d_end'] for r in m):+.3f}")
json.dump(dict(model=model, ratio=ratio, diffs=diffs, params=rows), open(f"{O}/whisper_check.json", "w"), indent=1)
for d in diffs[:50]: print(" DIFF", d["block"], f"{d['t_script']:.1f}s", d["op"], "script:", d["script"], "| whisper:", d["whisper"])
