#!/usr/bin/env python3
"""Soundtrack of the saddle reel, built only from RECORDED sounds (sources and licences: CREDITS.md). Nothing is synthesised:
piano = Salamander Grand Piano, strings / timpani / bass drum / woodblock = VSCO 2 Community Edition, effects = Freesound clips.
The music is an original arrangement in D major written against the picture timeline (assets/sched.json); no whistle, sweep or ticking loop.

usage: python3 sound.py          -> assets/sfx.wav, out/audio_master.mp4   (-14 LUFS, true peak <= -1.5 dBFS, seamless loop)
"""
import json, pathlib, re, shutil, subprocess, sys, tarfile, tempfile, urllib.request
from fractions import Fraction

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

ROOT = pathlib.Path(__file__).resolve().parent
SAMPLES = ROOT / "out" / "samples"
SR = 48000
sched = json.loads((ROOT / "assets" / "sched.json").read_text())
DUR, T = float(sched["dur"]), sched["T"]
N = int(round(DUR * SR))

NPM = ["@audio-samples/piano-velocity5", "@audio-samples/piano-velocity8", "@minicut/music-samples-1", "@minicut/music-samples-2"]
FSD = {  # FSD50K clip id (= Freesound id) -> split
    "415137": "dev", "418527": "dev", "255648": "dev", "255651": "dev", "255652": "dev", "255624": "dev",
}


def fetch():
    SAMPLES.mkdir(parents=True, exist_ok=True)
    for pkg in NPM:
        dest = SAMPLES / pkg.split("/")[1]
        if dest.exists():
            continue
        name = subprocess.run(["npm", "pack", pkg, "--silent"], cwd=SAMPLES, capture_output=True, text=True, check=True).stdout.split()[-1]
        dest.mkdir()
        with tarfile.open(SAMPLES / name) as tar:
            tar.extractall(dest, filter="data")
        (SAMPLES / name).unlink()
    for clip, split in FSD.items():
        path = SAMPLES / f"{clip}.wav"
        if not path.exists():
            urllib.request.urlretrieve(f"https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/{split}/{clip}.wav", path)


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype="<f4").reshape(-1, 2).astype(np.float64)


def trim_start(x, rel=0.02, pre=0.004):
    """cut the silence before the attack so a note lands exactly on its picture event"""
    a = np.abs(x).max(axis=1)
    i = int(np.argmax(a > rel * a.max()))
    return x[max(0, i - int(pre * SR)) :]


def fade(x, fin=0.003, fout=0.05):
    x = x.copy()
    a, b = max(1, int(fin * SR)), max(1, min(len(x), int(fout * SR)))
    x[:a] *= np.linspace(0, 1, a)[:, None]
    x[-b:] *= (0.5 + 0.5 * np.cos(np.linspace(0, np.pi, b)))[:, None]
    return x


def shift(x, semitones):
    if abs(semitones) < 1e-3:
        return x
    fr = Fraction(2 ** (-semitones / 12)).limit_denominator(600)
    return resample_poly(x, fr.numerator, fr.denominator, axis=0)


NAMES = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}


def midi(name):
    m = re.fullmatch(r"([A-G]#?)(-?\d)", name)
    return 12 * (int(m.group(2)) + 1) + NAMES[m.group(1)]


def pitch_of(x):
    """fundamental (MIDI) by autocorrelation on a steady second; used because the string library's file names are not in scientific pitch"""
    mono = x.mean(axis=1)
    s = mono[int(1.0 * SR) : int(2.0 * SR)]
    s = s - s.mean()
    ac = fftconvolve(s, s[::-1], mode="full")[len(s) - 1 :]
    lo, hi = int(SR / 1400), int(SR / 30)
    seg = ac[lo:hi]
    peaks = [i for i in range(1, len(seg) - 1) if seg[i] >= seg[i - 1] and seg[i] >= seg[i + 1] and seg[i] > 0.82 * seg.max()]
    lag = lo + (peaks[0] if peaks else int(np.argmax(seg)))
    y0, y1, y2 = ac[lag - 1], ac[lag], ac[lag + 1]
    lag += 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2)
    return 69 + 12 * np.log2(SR / lag / 440)


fetch()
dry = np.zeros((N, 2))
send = np.zeros((N, 2))


def place(x, t0, gain, pan=0.0, wet=0.25):
    """add a clip on the circle (everything that rings past the end continues at the start: the loop has no seam)"""
    g = gain * np.array([min(1.0, 1 - pan), min(1.0, 1 + pan)])
    i0 = int(round(t0 * SR)) % N
    y = x * g
    pos = 0
    while pos < len(y):
        start = (i0 + pos) % N
        k = min(len(y) - pos, N - start)
        dry[start : start + k] += y[pos : pos + k]
        send[start : start + k] += wet * y[pos : pos + k]
        pos += k


# ---- piano
PIANO = {}
for vel in (5, 8):
    for p in (SAMPLES / f"piano-velocity{vel}" / "package" / "audio").glob("*.ogg"):
        PIANO[(vel, midi(p.stem.split("v")[0]))] = p
_cache = {}


def piano_sample(vel, note):
    if (vel, note) not in _cache:
        root = min((m for v, m in PIANO if v == vel), key=lambda m: abs(m - note))
        _cache[(vel, note)] = shift(trim_start(load(PIANO[(vel, root)])), note - root)
    return _cache[(vel, note)]


def piano(t0, name, gain=1.0, hold=2.6, vel=5, wet=0.3):
    note = midi(name)
    x = piano_sample(vel, note)
    length = min(len(x), int((hold + 0.9) * SR))
    x = x[:length].copy()
    r0 = int(hold * SR)
    if r0 < length:  # damper: the key is released, the note dies away
        x[r0:] *= np.exp(-np.arange(length - r0) / (0.28 * SR))[:, None]
    place(fade(x, 0.001, 0.08), t0, gain, pan=max(-0.35, min(0.35, (note - 64) / 70)), wet=wet)


# ---- sustained strings (recorded sections); long notes are extended by crossfading the recording's own middle
STRINGS = {}
base2 = SAMPLES / "music-samples-2" / "package" / "VSCO-2-CE" / "Strings"
for section, pattern in (("cello", "Cello Section/susvib/*_v1_1.wav"), ("violins", "Violin Section/susVib/*_v1.wav")):
    STRINGS[section] = []
    for p in sorted(base2.glob(pattern)):
        x = trim_start(load(p))
        STRINGS[section].append((pitch_of(x), x))


def sustain(x, seconds):
    need = int(seconds * SR)
    if len(x) >= need + SR:
        return x[:need]
    a, b, xf = int(1.0 * SR), len(x) - int(0.8 * SR), int(0.5 * SR)
    out = x[:b].copy()
    ramp = np.linspace(0, 1, xf)[:, None]
    while len(out) < need:
        piece = x[a:b]
        out[-xf:] = out[-xf:] * np.sqrt(1 - ramp) + piece[:xf] * np.sqrt(ramp)
        out = np.concatenate([out, piece[xf:]])
    return out[:need]


def strings(section, name, t0, t1, gain, attack=0.7, release=0.9, wet=0.35):
    note = midi(name)
    root, x = min(STRINGS[section], key=lambda s: abs(s[0] - note))
    y = sustain(shift(x, note - root), t1 - t0 + release)
    env = np.ones(len(y))
    a, r = int(attack * SR), int(release * SR)
    env[:a] = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, a))
    env[-r:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, r))
    rms = np.sqrt(np.mean(y[len(y) // 4 : 3 * len(y) // 4] ** 2)) + 1e-9
    place(y * env[:, None] * (0.075 / rms), t0, gain, pan=0.22 if section == "violins" else -0.18, wet=wet)


def clip(path, start=0.0, length=None, peak=1.0):
    x = load(path)
    x = x[int(start * SR) :]
    x = trim_start(x)
    if length:
        x = x[: int(length * SR)]
    return fade(x * (peak / np.abs(x).max()), 0.002, min(0.5, 0.4 * len(x) / SR))


perc = SAMPLES / "music-samples-2" / "package" / "VSCO-2-CE"
drum = clip(perc / "VSCO 1 Percussion/drums/bass/bdrum_ff_1.wav", peak=1.0)
timp = fade(trim_start(load(perc / "Percussion/Timpani/Timpani3_Hit_v3_rr1_Sum.wav")), 0.002, 0.8)
timp = shift(timp, 12 * np.log2(146.83 / 143.0))  # measured strike tone 143 Hz, tuned up to D3
timp = timp / np.abs(timp).max()
block = clip(SAMPLES / "music-samples-1" / "package" / "VCSL/Idiophones/Struck Idiophones/Woodblock/wood_click_f_rr1.wav")
knife = clip(SAMPLES / "418527.wav", start=4.68, length=0.55)
bowl = clip(SAMPLES / "415137.wav", length=8.0)
glass = {n: clip(SAMPLES / f"{i}.wav", length=2.2) for n, i in (("D6", "255648"), ("A5", "255651"), ("F#5", "255652"), ("F#4", "255624"))}

# ================================================= the arrangement (all times from the picture)
snap, below_cut, up, up_cut, turn, turn_cut = T["snap"], T["belowCut"], T["up"], T["upCut"], T["turn"], T["turnCut"]
ruled, ruler, rods0, rods1, bare, blade, lift = T["ruled"], T["ruler"], T["rodsStart"], T["rodsEnd"], T["bare"], T["blade"], T["lift"]

# A: the question (B minor, climbing towards the middle)
piano(0.00, "B2", 0.95, 3.0, 8)
piano(0.00, "F#3", 0.6, 3.0)
piano(0.02, "D5", 0.75, 1.6, 8)
for t, n, g in [(0.62, "F#4", 0.55), (1.12, "B4", 0.62), (1.66, "C#5", 0.66)]:
    piano(t, n, g, 1.4)
piano(2.20, "G2", 0.8, 1.9, 8)
piano(2.22, "D4", 0.45, 1.9)
for t, n, g in [(2.72, "B4", 0.62), (3.20, "D5", 0.7), (3.64, "E5", 0.78)]:
    piano(t, n, g, 1.1)
piano(3.98, "A2", 0.75, 0.55, 8)
piano(3.99, "E4", 0.5, 0.5)
piano(4.14, "A4", 0.6, 0.4)
piano(4.30, "C#5", 0.7, 0.28)  # hands off just before the cut: a breath of silence in the music
strings("cello", "B2", -0.1, 2.25, 0.55, 0.4, 0.6)
strings("cello", "G2", 2.1, 3.95, 0.65, 0.5, 0.5)
strings("cello", "A2", 3.8, 4.45, 0.8, 0.45, 0.12)
strings("violins", "F#4", 0.1, 4.45, 0.42, 2.8, 0.14)

# B: the exact middle (D major lands with the cut)
place(knife, snap - 0.02, 0.30, wet=0.3)
place(drum, snap, 0.24, wet=0.4)
place(timp, snap, 0.22, wet=0.45)
place(bowl, snap + 0.01, 0.34, pan=-0.2, wet=0.3)
NOTE_I = {n: i for i, n in enumerate(["D2", "D3", "A3", "F#4", "A4", "D5", "F#5"])}
for n, g, v in [("D2", 1.0, 8), ("D3", 0.8, 8), ("A3", 0.6, 8), ("F#4", 0.7, 8), ("A4", 0.65, 8), ("D5", 0.8, 8), ("F#5", 0.7, 8)]:
    piano(snap + 0.005 + 0.011 * NOTE_I[n], n, 0.62 * g, 2.4, v, wet=0.4)  # slightly rolled, as a pianist would
strings("cello", "D2", snap, 7.6, 0.8, 0.08, 0.8)
strings("violins", "A4", snap, 7.5, 0.55, 0.15, 0.8)
strings("violins", "F#5", snap, 7.4, 0.32, 0.3, 0.8)
place(glass["D6"], snap + 1.0, 0.11, pan=0.15, wet=0.5)  # the X lands on the card
for t, n, g in [(5.75, "A5", 0.6), (6.3, "F#5", 0.55), (6.85, "E5", 0.55)]:
    piano(t, n, g, 1.4)

# C: below the middle (B minor again, the line comes down)
piano(T["below"], "B2", 0.75, 2.4, 8)
piano(T["below"] + 0.06, "F#3", 0.45, 2.4)
piano(T["below"] + 0.5, "D4", 0.5, 1.4)
place(knife, below_cut - 0.02, 0.20, wet=0.3)
piano(below_cut, "F#4", 0.65, 1.6, 8)
piano(below_cut + 0.01, "B4", 0.55, 1.6)
place(glass["F#5"], below_cut + 1.12, 0.09, pan=-0.1, wet=0.5)
for t, n, g in [(9.5, "D5", 0.62), (9.95, "C#5", 0.55), (10.4, "B4", 0.52)]:
    piano(t, n, g, 1.0)
strings("cello", "B2", T["below"] - 0.1, up + 0.1, 0.62, 0.6, 0.6)
strings("violins", "D4", T["below"], up + 0.1, 0.4, 0.8, 0.6)

# D: upright, the parabola opens up (G, the melody rises with the curve)
piano(up + 0.05, "G2", 0.8, 2.2, 8)
piano(up + 0.08, "D3", 0.5, 2.2)
place(knife, up_cut - 0.02, 0.24, wet=0.3)
for t, n, g in [(up_cut + 0.05, "G4", 0.62), (up_cut + 0.42, "B4", 0.66), (up_cut + 0.79, "D5", 0.72), (up_cut + 1.2, "G5", 0.66)]:
    piano(t, n, g, 1.3, 8 if g > 0.7 else 5)
place(glass["A5"], up_cut + 0.85, 0.09, pan=0.1, wet=0.5)
strings("cello", "G2", up, turn + 0.1, 0.65, 0.5, 0.5)
strings("violins", "B4", up, turn + 0.1, 0.36, 0.8, 0.5)

# E: the blade turns, the parabola bends down (A, the melody falls with the curve)
piano(turn + 0.05, "A2", 0.8, 1.9, 8)
piano(turn + 0.08, "E3", 0.5, 1.9)
place(knife, turn_cut - 0.02, 0.24, pan=0.2, wet=0.3)
for t, n, g in [(turn_cut + 0.05, "E5", 0.68), (turn_cut + 0.4, "C#5", 0.62), (turn_cut + 0.75, "A4", 0.58)]:
    piano(t, n, g, 1.2)
place(glass["F#4"], turn_cut + 0.85, 0.09, pan=-0.1, wet=0.5)
strings("cello", "A2", turn, ruled + 0.1, 0.68, 0.5, 0.5)
strings("violins", "C#5", turn, ruled + 0.1, 0.34, 0.7, 0.5)

# F: straight lines (the build): one stick lands, then the lattice assembles under a rising line
piano(ruled + 0.05, "G2", 0.75, 1.4, 8)
piano(ruled + 0.1, "B3", 0.45, 1.3)
land = ruler + 0.8
place(block, land, 0.34, pan=0.15, wet=0.45)
place(glass["A5"], land + 0.01, 0.16, pan=0.15, wet=0.55)
piano(land, "D4", 0.6, 1.0)
rise = ["D4", "F#4", "A4", "B4", "D5", "E5", "F#5", "A5", "B5", "D6"]
when = [0.00, 0.20, 0.37, 0.55, 0.70, 0.83, 0.97, 1.09, 1.22, 1.36]
for k, (n, dt) in enumerate(zip(rise, when)):
    piano(rods0 + 0.08 + dt, n, 0.42 + 0.034 * k, 1.6, 5 if k < 7 else 8, wet=0.45)
piano(rods0, "A2", 0.7, 1.7, 8)
strings("cello", "G2", ruled, rods0 + 0.1, 0.65, 0.5, 0.4)
strings("cello", "A2", rods0, bare + 0.05, 0.85, 0.3, 0.3)
strings("violins", "D4", ruled, bare + 0.1, 0.45, 1.6, 0.4)
strings("violins", "A4", rods0, bare + 0.1, 0.45, 1.5, 0.4)

# the surface disappears, only straight lines remain
place(drum, bare, 0.17, wet=0.45)
place(bowl, bare + 0.01, 0.22, pan=0.2, wet=0.35)
for i, (n, g) in enumerate([("D2", 0.95), ("D3", 0.7), ("A3", 0.55), ("F#4", 0.6), ("A4", 0.55), ("E5", 0.6), ("A5", 0.55)]):
    piano(bare + 0.005 + 0.012 * i, n, 0.75 * g, 1.9, 8, wet=0.45)
strings("cello", "D2", bare, blade + 0.1, 0.85, 0.1, 0.7)
strings("violins", "F#5", bare, blade, 0.45, 0.2, 0.9)
strings("violins", "A4", bare, blade, 0.45, 0.2, 0.9)
for t, n in [(19.05, "F#5"), (19.55, "E5")]:
    piano(t, n, 0.55, 1.2)

# G: back to the question (leads into the first bar)
piano(blade, "A2", 0.6, 1.6)
piano(blade + 0.04, "E4", 0.45, 1.5)
place(knife, blade + 0.3, 0.14, pan=-0.2, wet=0.35)
piano(lift, "C#5", 0.55, 1.0)
piano(lift + 0.36, "E5", 0.5, 0.8)
place(glass["D6"], T["land"] - 0.15, 0.08, wet=0.55)
piano(DUR - 0.42, "A4", 0.5, 0.45)
strings("cello", "A2", blade - 0.1, DUR + 0.15, 0.5, 0.6, 0.35)


# ================================================= room, master
def ir(seed, seconds=2.2):
    rng = np.random.default_rng(seed)
    n = int(seconds * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    low = sosfilt(butter(2, 2600, "low", fs=SR, output="sos"), noise) * np.exp(-t / 0.42)
    high = sosfilt(butter(2, 2600, "high", fs=SR, output="sos"), noise) * np.exp(-t / 0.20)
    h = sosfilt(butter(2, 180, "high", fs=SR, output="sos"), low + 0.6 * high)
    h[: int(0.018 * SR)] = 0  # pre-delay
    return h / np.sqrt(np.sum(h**2))


wet = np.zeros((N, 2))
for c in range(2):
    y = fftconvolve(send[:, c], ir(11 + c))
    k = 0
    while k < len(y):
        part = y[k : k + N]
        wet[: len(part), c] += part
        k += N
mix = dry + 0.55 * wet

f = np.fft.rfftfreq(N, 1 / SR)
shape = 1 / np.sqrt(1 + (38.0 / np.maximum(f, 1e-9)) ** 6) / np.sqrt(1 + (f / 17000.0) ** 6)
shape *= 1 + 0.26 * np.exp(-0.5 * ((np.log2(np.maximum(f, 1) / 9000)) / 0.9) ** 2)  # a little air
mix = np.stack([np.fft.irfft(np.fft.rfft(mix[:, c]) * shape, N) for c in range(2)], axis=1)
mix /= np.abs(mix).max()


def meter(sig):
    with tempfile.TemporaryDirectory() as d:
        p = pathlib.Path(d) / "m.wav"
        wavfile.write(p, SR, sig.astype(np.float32))
        r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(p), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+(-?\d+\.\d+) LUFS", r)[-1]), float(re.findall(r"Peak:\s+(-?\d+\.\d+) dBFS", r)[-1])


def limit(sig, ceil):
    """circular look-ahead limiter: 4 ms ahead, soft recovery"""
    peak = np.abs(sig).max(axis=1)
    gr = np.minimum(1.0, ceil / np.maximum(peak, 1e-9))
    gr = minimum_filter1d(gr, int(0.012 * SR), mode="wrap")
    gr = uniform_filter1d(gr, int(0.008 * SR), mode="wrap")
    return sig * gr[:, None], 20 * np.log10(gr.min())


best = None
for ceil in [0.9, 0.75, 0.62, 0.52, 0.44, 0.38, 0.33, 0.29, 0.25, 0.22]:
    z, reduction = limit(mix, ceil)
    I0, _ = meter(z)
    gain = 10 ** ((-14.0 - I0) / 20)
    I1, TP = meter(z * gain)
    if TP <= -1.8:
        best = (z * gain, ceil, reduction, I1, TP)
        break
assert best, "cannot reach -14 LUFS under the true-peak ceiling"
out, ceil, reduction, I1, TP = best
k = int(0.006 * SR)
ramp = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, k))
out[:k] *= ramp[:, None]
out[-k:] *= ramp[::-1][:, None]
print(f"{I1:.2f} LUFS, true peak {TP:.2f} dBFS, limiter ceiling {ceil} (max reduction {reduction:.1f} dB)")
(ROOT / "out").mkdir(exist_ok=True)
wavfile.write(ROOT / "assets" / "sfx.wav", SR, (np.clip(out, -1, 1) * 32767).astype("<i2"))
if (ROOT / "dist" / "assets").exists():
    shutil.copy(ROOT / "assets" / "sfx.wav", ROOT / "dist" / "assets" / "sfx.wav")
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(ROOT / "assets" / "sfx.wav"), "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-map_metadata", "-1", "-f", "mp4", str(ROOT / "out" / "audio_master.mp4")], check=True)
I2, TP2 = meter(load(ROOT / "out" / "audio_master.mp4"))
print(f"after AAC: {I2:.2f} LUFS, true peak {TP2:.2f} dBFS")
