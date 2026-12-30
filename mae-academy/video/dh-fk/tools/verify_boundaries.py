"""Second method (independent of the forced aligner): check each parameter word boundary against the waveform.
start boundary verified  <=> a spectral-flux onset peak (or a silence->voiced rise) lies within +-50 ms
end boundary verified    <=> a voiced->quiet fall (energy offset) or flux peak lies within +-50 ms
otherwise: 'unverified' (continuous speech gives no acoustic edge to test)."""
import json, numpy as np, soundfile as sf, os
O = os.path.join(os.path.dirname(__file__), "..", "assets", "audio")
m = json.load(open(f"{O}/timeline_sync.json")); x, sr = sf.read(f"{O}/master_vo_v4.wav"); x = x.astype(np.float32)
H = sr // 100; N = 1024  # 10 ms hop
win = np.hanning(N); fr = np.stack([x[i:i + N] * win for i in range(0, len(x) - N, H)]); S = np.abs(np.fft.rfft(fr, axis=1))
S = np.log1p(S * 50); flux = np.maximum(S[1:] - S[:-1], 0).sum(1); flux = np.concatenate([[0], flux])
e = 20 * np.log10(np.maximum(np.sqrt((fr ** 2).mean(1)), 1e-9)); fl = np.percentile(e[e > -100], 5); voiced = e > fl + 9
thr = np.median(flux) + 2.0 * np.std(flux)
def onset_near(t, tol=0.05):
    k = int(round(t * 100)); a, b = max(1, k - int(tol * 100)), min(len(flux) - 1, k + int(tol * 100))
    rise = any((not voiced[j - 1]) and voiced[j] for j in range(a, b))
    peak = any(flux[j] > thr and flux[j] >= flux[j - 1] and flux[j] >= flux[j + 1] for j in range(a, b)) 
    return rise or peak
def offset_near(t, tol=0.05):
    k = int(round(t * 100)); a, b = max(1, k - int(tol * 100)), min(len(flux) - 1, k + int(tol * 100))
    fall = any(voiced[j - 1] and (not voiced[j]) for j in range(a, b))
    peak = any(flux[j] > thr and flux[j] >= flux[j - 1] and flux[j] >= flux[j + 1] for j in range(a, b))
    return fall or peak
rows = []; ok = unv = 0
for p in m["parameters"]:
    s_ok = onset_near(p["start_sec"]); e_ok = offset_near(p["end_sec"])
    rows.append(dict(symbol=p["symbol"], spoken=p["spoken"], block=p["block"], t0=p["start_sec"], t1=p["end_sec"], start_verified=bool(s_ok), end_verified=bool(e_ok)))
    if s_ok and e_ok: ok += 1
    else: unv += 1
json.dump(rows, open(f"{O}/boundary_check.json", "w"), indent=1)
print(f"parameters {len(rows)}: both boundaries verified {ok}, at least one unverified {unv}")
print(f"start verified {sum(r['start_verified'] for r in rows)}/{len(rows)}  end verified {sum(r['end_verified'] for r in rows)}/{len(rows)}")
for r in rows:
    if not (r["start_verified"] and r["end_verified"]): print(f"  UNVERIFIED {r['block']:6s} {r['spoken']:28s} {r['t0']:8.3f}-{r['t1']:8.3f}  start={r['start_verified']} end={r['end_verified']}")
