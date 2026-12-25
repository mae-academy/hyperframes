"""Surgical repair of the voice-over. Word timing is untouched (every sample keeps its place).
1. isolated clicks in pauses: only the band above 300 Hz is replaced, for click length + 12 ms, by room tone taken next to it
2. light broadband denoise: Wiener gain, at most 12 dB, smoothed in time and frequency (no gate)
3. the digital-silence holes left by the earlier edit are filled with matching room tone
4. loudness: -16 LUFS integrated, -1.5 dBTP ceiling
usage: python3 tools/audio_repair.py  (reads assets/audio/master_vo_v3.wav, writes assets/audio/master_vo.wav)"""
import json, subprocess, re
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfiltfilt, stft, istft
from scipy.ndimage import median_filter, uniform_filter1d

A = "assets/audio/"
rng = np.random.default_rng(7)
x, sr = sf.read(A + "master_vo_v3.wav")
words = json.load(open(A + "timeline_sync.json"))["words"]
ms = sr // 1000
db = lambda v: 20 * np.log10(np.maximum(v, 1e-7))
env = lambda s: np.sqrt((s[: len(s) // ms * ms].reshape(-1, ms) ** 2).mean(1) + 1e-14)
dead0 = env(x) < 10 ** (-100 / 20)

# ---- 1. clicks -------------------------------------------------------------------------------------------------
def find(x):
    h = sosfiltfilt(butter(4, 2000, "hp", fs=sr, output="sos"), x)
    e, b = env(h), env(x)
    r = db(e) - np.maximum(db(median_filter(e, 61)), -78)
    ev, i = [], 0
    while i < len(e):
        if r[i] > 12 and db(e[i]) > -66:
            j = i
            while j < len(e) and r[j] > 6:
                j += 1
            rms = lambda a, c: db(np.sqrt((b[max(a, 0) : c] ** 2).mean()))
            pre, post = rms(i - 25, i - 6), rms(j + 8, j + 28)
            t0, t1 = i / 1000, j / 1000
            after = min([t0 - w["t1"] for w in words if w["t1"] <= t0] or [9])
            before = min([w["t0"] - t1 for w in words if w["t0"] >= t1] or [9])
            inside = any(w["t0"] < t1 and w["t1"] > t0 for w in words)
            # isolated = floor on both sides, clear of word ends (final consonants) and onsets
            if not inside and pre < -36 and post < -36 and after > 0.11 and before > 0.02 and j - i < 20:
                ev.append((i, j))
            i = j + 5
        else:
            i += 1
    return ev

lp = lambda s: sosfiltfilt(butter(4, 300, "lp", fs=sr, output="sos"), s)
log = []
for _ in range(3):  # a second pass catches the tail a louder click was hiding
    ev = find(x)
    if not ev:
        break
    low = lp(x)
    high = x - low
    e = env(high)
    clean = ~dead0
    for i, j in ev:
        a, c = (i - 5) * ms, (j + 9) * ms
        n = c - a
        # quietest live stretch within 250 ms as the room-tone donor
        best = None
        for s in range(max(i - 250, 0), min(j + 250, len(e) - (j - i + 14))):
            k = s + j - i + 14
            if (s < j + 9 and k > i - 5) or not clean[s:k].all():
                continue
            v = e[s:k].max()
            best = (v, s) if best is None or v < best[0] else best
        if best is None:
            continue
        don = high[best[1] * ms : best[1] * ms + n]
        f = min(3 * ms, n // 2)
        w = np.ones(n)
        w[:f] = 0.5 - 0.5 * np.cos(np.pi * np.arange(f) / f)
        w[-f:] = w[:f][::-1]
        high[a:c] = high[a:c] * (1 - w) + don * w
        log.append(round((i + j) / 2000, 3))
    x = low + high
print("clicks replaced:", len(set(log)), sorted(set(log)))

# ---- 2. denoise ------------------------------------------------------------------------------------------------
x = sosfiltfilt(butter(2, 60, "hp", fs=sr, output="sos"), x)
N, H = 2048, 512
f, tt, S = stft(x, sr, nperseg=N, noverlap=N - H)
P = np.abs(S) ** 2
b = env(x)
lvl = db(b)
speech = np.zeros(len(b), bool)
for w in words:
    speech[int(w["t0"] * 1000) - 60 : int(w["t1"] * 1000) + 120] = True
idx = np.minimum((tt * 1000).astype(int), len(b) - 1)
half = N * 1000 // sr // 2 + 2
near_dead = uniform_filter1d(dead0.astype(float), 2 * half + 1) > 1e-6
room = ~speech[idx] & ~near_dead[idx]
Nz = np.median(P[:, room], axis=1) / np.log(2)
Nz = uniform_filter1d(Nz, 5)
print("room-tone frames used:", int(room.sum()))
snr = uniform_filter1d(uniform_filter1d(P, 5, axis=0), 3, axis=1) / Nz[:, None]
gmin = 10 ** (-12 / 20)
G = np.clip(1 - 1.6 / np.maximum(snr, 1e-9), gmin, 1)
G = uniform_filter1d(uniform_filter1d(G, 3, axis=0), 3, axis=1)
_, y = istft(S * G, sr, nperseg=N, noverlap=N - H)
y = y[: len(x)]

# ---- 3. room tone in the holes -----------------------------------------------------------------------------------
W = rng.standard_normal(len(x))
_, _, SW = stft(W, sr, nperseg=N, noverlap=N - H)
SW *= (np.sqrt(Nz) * gmin / np.sqrt((np.abs(SW) ** 2).mean()))[:, None]
_, tone = istft(SW, sr, nperseg=N, noverlap=N - H)
tone = tone[: len(x)]
hole = np.repeat(dead0, ms)
hole = np.concatenate([hole, np.full(len(x) - len(hole), hole[-1])]).astype(float)
k = 24 * ms
m = np.clip(uniform_filter1d(hole, k) * 2, 0, 1)  # equal-power edges reaching 12 ms into the live floor
y = y * np.sqrt(1 - m) + tone * np.sqrt(m)

# ---- 3b. click tails: the denoise lowers the floor, so what is left around each repaired click is replaced as well ---
def allowed(i):
    t = i / 1000
    after = min([t - w["t1"] for w in words if w["t1"] <= t] or [9])
    before = min([w["t0"] - t for w in words if w["t0"] >= t] or [9])
    return after > 0.1 and before > 0.012 and not any(w["t0"] < t < w["t1"] for w in words)

low = lp(y)
high, th = y - low, tone - lp(tone)
floor_hf = np.sqrt((sosfiltfilt(butter(4, 2000, "hp", fs=sr, output="sos"), tone) ** 2).mean())
e2, b2 = env(sosfiltfilt(butter(4, 2000, "hp", fs=sr, output="sos"), y)), env(y)
mask = np.zeros(len(b2))
for c in sorted(set(log)):
    c = int(c * 1000)
    for i in range(c - 90, c + 90):
        if e2[i] > floor_hf * 2.2 and b2[max(i - 15, 0) : i + 15].max() < 10 ** (-38 / 20) and allowed(i):
            mask[i - 5 : i + 6] = 1
m = np.clip(uniform_filter1d(np.repeat(mask, ms), 4 * ms), 0, 1)
m = np.concatenate([m, np.zeros(len(y) - len(m))])
y = low + high * np.sqrt(1 - m) + th * np.sqrt(m)
print("tail repair, ms:", int(mask.sum()))

# ---- 4. loudness -------------------------------------------------------------------------------------------------
def measure(path):
    o = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    s = o[o.rindex("Summary:") :]
    return float(re.search(r"I:\s+(-?[\d.]+) LUFS", s)[1]), float(re.search(r"Peak:\s+(-?[\d.]+) dBFS", s)[1])

g = 1.0
for _ in range(4):
    z = y * g
    lim = 10 ** (-1.9 / 20)
    pk = np.maximum(np.abs(z), 1e-9)
    from scipy.ndimage import maximum_filter1d
    gr = np.minimum(1, lim / maximum_filter1d(pk, 2 * 2 * ms + 1))
    z = z * np.minimum(uniform_filter1d(gr, 2 * ms), 1)
    sf.write(A + "master_vo.wav", z, sr, subtype="PCM_24")
    I, TP = measure(A + "master_vo.wav")
    print(f"  I {I} LUFS, true peak {TP} dBFS")
    if abs(I + 16) < 0.06:
        break
    g *= 10 ** ((-16 - I) / 20)
assert len(z) == len(x)
json.dump({"clicks_removed_s": sorted(set(log)), "lufs": I, "true_peak": TP, "samples": len(z)}, open("qa/audio_repair.json", "w"), indent=1)
