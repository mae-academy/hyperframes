#!/usr/bin/env python3
"""Synthesises the film's sound effects from qa/sfx_events.json and mixes them under the voice-over.

No samples and no generative audio: every sound is a small physical model (filtered air noise, damped wooden /
marimba modes, servo hum), seeded, so the mix is reproducible.
  levels: speech loudness is -16 LUFS; each effect's RMS (its loudest 50 ms) sits 26..32 dB below the speech RMS
  duck:   a further -6 dB while the voice is active
  ticks:  never on a spoken parameter / subscript; moved to the next gap within 0.5 s or dropped
Output: assets/audio/master_mix.wav (48 kHz, 24-bit, stereo) and qa/sfx_mix.json"""
import json, os
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import butter, sosfiltfilt, resample_poly
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SR = 48000
vo, sr = sf.read("assets/audio/master_vo_v4.wav"); assert sr == SR and vo.ndim == 1
ev = json.load(open("qa/sfx_events.json")); man = json.load(open("assets/audio/timeline_sync.json"))
words = [(w["t0"], w["t1"]) for w in man["words"]]; par = [(p["start_sec"], p["end_sec"]) for p in man["parameters"]]
rng = np.random.default_rng(35)
db = lambda x: 10 ** (x / 20)
bp = lambda x, a, b: sosfiltfilt(butter(2, [a, b], "bandpass", fs=SR, output="sos"), x)
lp = lambda x, f: sosfiltfilt(butter(4, f, "lowpass", fs=SR, output="sos"), x)
tt = lambda d: np.arange(int(d * SR)) / SR
def peak_rms(x, w=0.05):
    k = min(len(x), int(w * SR)); c = np.cumsum(np.r_[0, x ** 2]); return np.sqrt(np.max(c[k:] - c[:-k]) / k)
# speech reference: RMS over spoken words only
act = np.zeros(len(vo), bool)
for a, b in words: act[int(a * SR):int(b * SR)] = True
REF = np.sqrt(np.mean(vo[act] ** 2))
def swell(d):  # soft low-passed air / paper, 120-900 Hz
    t = tt(d); u = t / d; n = bp(rng.standard_normal(len(t) + 9600), 120, 900)[4800:4800 + len(t)]
    return n * np.sin(np.pi * u ** 0.75) ** 2
def tick():  # muted wooden tick, 40 ms
    t = tt(0.04); x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / tau) for f, a, tau in [(410, 1, .009), (980, .45, .005), (1720, .15, .003)])
    x *= np.minimum(1, t / 0.0015) * np.minimum(1, (0.04 - t) / 0.008); return lp(np.r_[x, np.zeros(480)], 2600)
def marimba(f, d=1.9):  # bar modes 1 : 3.93 : 9.2 with fast-decaying partials and a soft mallet
    t = tt(d); x = sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t / tau) for m, a, tau in [(1, 1, .55), (3.93, .16, .14), (9.2, .03, .04)])
    return lp(x * np.minimum(1, t / 0.004) * np.minimum(1, (d - t) / 0.2), 3200)
def servo(d, slide):  # hum whose pitch follows the eased joint speed (or slide friction for the prismatic joint)
    t = tt(d); v = np.sin(np.pi * t / d); n = bp(rng.standard_normal(len(t) + 9600), 180, 700)[4800:4800 + len(t)]
    if slide: return n * v
    ph = 2 * np.pi * np.cumsum(110 + 70 * v) / SR
    return lp((np.sin(ph) + .35 * np.sin(2 * ph) + .12 * np.sin(3 * ph)) * v + 1.5 * n * v, 900)
bus, stereo, log = np.zeros(len(vo) + SR * 3), np.zeros((len(vo) + SR * 3, 2)), []
def put(t, x, lev, kind, pan=0.0):
    x = x * (REF * db(lev) / peak_rms(x)); i = int(round(t * SR))
    if i < 0 or i + len(x) > len(stereo): return
    th = (pan + 1) * np.pi / 4; stereo[i:i + len(x), 0] += x * np.cos(th) * np.sqrt(2); stereo[i:i + len(x), 1] += x * np.sin(th) * np.sqrt(2)
    log.append(dict(t=round(t, 3), kind=kind, level_db=lev))
hit = lambda t: next((b for a, b in par if a - 0.03 < t + 0.045 and t < b + 0.03), None)
moved = dropped = 0
D4 = man["shift_frames"]["S10"] / 60  # V3.5 clock -> now
MILE = [(9.15, [261.6, 392.0, 523.3]), (369.4 + D4, [293.7, 440.0, 587.3]), (388.4 + D4, [261.6, 329.6, 392.0, 523.3])]
# 1 camera swells (one per move; cuts closer than 0.8 s to another swell are merged)
last = -9
for t, d in sorted([(c - 0.15, 0.35) for c in ev["cuts"]] + [(a, float(np.clip(b - a, .22, .35))) for a, b in ev["glides"]]):
    if t - last < 0.8: continue
    put(max(t, 0), swell(d), -28, "swell"); last = t
# 2 ticks: cards, row locks, right angles
last = -9
for t, k in sorted([tuple(x) for x in ev["cards"] + ev["locks"] + ev["right"]]):
    t0 = t
    for _ in range(4):
        b = hit(t)
        if b is None: break
        t = b + 0.04
    if hit(t) is not None or t - t0 > 0.5: dropped += 1; continue
    if t - last < 0.25 or any(abs(t - m) < 0.6 for m, _ in MILE): dropped += 1; continue
    moved += t != t0; put(t, tick(), -29, "tick"); last = t
# 3 joint motion texture
for a, b, k in ev["servo"]:
    put(a, servo(b - a, k.startswith("s3p") or k == "s9c.q3"), -32, "servo", -.35 if k.startswith("s3r") else .35 if k.startswith("s3p") else 0)
# 4 three milestones
for t, ch in MILE:
    x = np.zeros(int(2.4 * SR))
    for j, f in enumerate(ch): m = marimba(f); s = int(j * .07 * SR); x[s:s + len(m)] += m
    put(t, x, -28, "marimba")
stereo = stereo[:len(vo)]
# duck: -6 dB while the voice is active (80 ms attack look-ahead, 250 ms release)
g = np.zeros(len(vo) // 48 + 1); 
for a, b in words: g[max(0, int((a - .08) * 1000)):int((b + .12) * 1000)] = 1
k = np.exp(-1 / 60); s = 0; e = np.empty_like(g)
for i, v in enumerate(g): s = v if v > s else v + (s - v) * k; e[i] = s
e = np.convolve(e, np.hanning(41) / np.hanning(41).sum(), "same")
duck = db(-6 * np.interp(np.arange(len(vo)) / 48, np.arange(len(e)), e))
stereo *= duck[:, None]
mix = vo[:, None] + stereo
L0 = pyln.Meter(SR).integrated_loudness(mix); mix *= db(-16 - L0)
tp = lambda x: 20 * np.log10(max(np.abs(resample_poly(x[:, c], 4, 1)).max() for c in (0, 1)))
P = tp(mix)
if P > -1.5: mix *= db(-1.5 - P)
sf.write("assets/audio/master_mix.wav", mix, SR, subtype="PCM_24")
ticks = [x["t"] for x in log if x["kind"] == "tick"]
rep = dict(counts={k: sum(x["kind"] == k for x in log) for k in ("swell", "tick", "servo", "marimba")}, ticks_moved_off_subscripts=int(moved), ticks_dropped=int(dropped),
    ticks_on_spoken_parameter=sum(hit(t) is not None for t in ticks), lufs=round(pyln.Meter(SR).integrated_loudness(mix), 2), true_peak_dbtp=round(tp(mix), 2),
    speech_minus_sfx_db_under_voice=round(20 * np.log10(REF / np.sqrt(np.mean(stereo[act] ** 2) + 1e-20)), 1), samples=len(mix), events=log)
json.dump(rep, open("qa/sfx_mix.json", "w"), indent=1); print({k: v for k, v in rep.items() if k != "events"})
