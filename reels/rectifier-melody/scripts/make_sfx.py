#!/usr/bin/env python3
"""Generate assets/sfx.wav (48 kHz stereo, 16-bit) for the rectifier-melody loop from assets/sched.json, plus the stems of the sound.

The sound IS the firing sequence: every gate pulse plays one note of an ORIGINAL six-note hook, one note per thyristor
(T1..T6 = D5 F#5 A5 B5 A5 F#5, a D major pentatonic arch) over the chords D Bm G A G A (the last A leads back to the first D).
  melody   the hook on a soft music box; from the 3rd cycle a second voice (a third below) on T1 T3 T5
  harmony  a soft bass on T1 and T4 (nothing below 120 Hz), and a slow pad on the chord of the cycle
Pads are tuned to whole cycles of the loop, everything is placed and convolved on a circle: the loop is gapless, no note on the seam.

Extras written to out/stems/ so the sound can be swapped or reused (a trend, another song, another tempo):
  melody.wav, harmony.wav (each with its own room), firing_times.csv (every pulse: n, thyristor, time, note), hook.mid (the notes at 120 bpm)
"""
import json, math, pathlib, struct, wave
import numpy as np

SR = 48000
root = pathlib.Path(__file__).resolve().parent.parent
sched = json.loads((root / "assets" / "sched.json").read_text())
DUR = float(sched["dur"])
MEL = sched["mel"]            # 6 pitches, one per thyristor
n = int(round(SR * DUR))
t = np.arange(n) / SR
rng = np.random.default_rng(2026)
CYCLE = 3.0
NAMES = ["D5", "F#5", "A5", "B5", "A5", "F#5"]
BASS = [146.83, 123.47, 196.00, 220.00, 196.00, 220.00]          # D3 B2 G3 A3 G3 A3
PADS = [[293.67, 369.99, 440.00], [246.94, 293.67, 369.99], [246.94, 293.67, 392.00],
        [277.18, 329.63, 440.00], [246.94, 293.67, 392.00], [277.18, 329.63, 440.00]]
THIRD_BELOW = {0: 493.88, 2: 739.99, 4: 739.99}                  # B4, F#5, F#5 under T1, T3, T5

stems = {k: {"dry": np.zeros((2, n)), "send": np.zeros(n)} for k in ("melody", "harmony")}

def place(stem, t0, sig, gain=1.0, pan=0.0, wet=0.2):
    i = int(round(t0 * SR)) % n
    idx = (np.arange(len(sig)) + i) % n
    s = sig * gain
    l = np.cos((pan + 1) * np.pi / 4)
    r = np.sin((pan + 1) * np.pi / 4)
    np.add.at(stems[stem]["dry"][0], idx, s * l * 1.414)
    np.add.at(stems[stem]["dry"][1], idx, s * r * 1.414)
    np.add.at(stems[stem]["send"], idx, s * wet)

def music_box(f0, length=0.8):
    k = int(SR * length)
    tt = np.arange(k) / SR
    ph = rng.uniform(0, 2 * np.pi, 3)
    s = (np.sin(2 * np.pi * f0 * tt + ph[0]) + 0.22 * np.sin(2 * np.pi * 2 * f0 * tt + ph[1]) * np.exp(-tt / 0.08)
         + 0.08 * np.sin(2 * np.pi * 3 * f0 * tt + ph[2]) * np.exp(-tt / 0.05))
    s *= np.exp(-tt / 0.2) * np.minimum(1, tt / 0.004)
    return s

def bass_pluck(f0, length=3.4):
    # a soft, bowed bass: slow attack, long overlapping tails, so the low band swells instead of thumping
    k = int(SR * length)
    tt = np.arange(k) / SR
    s = np.sin(2 * np.pi * f0 * tt) + 0.5 * np.sin(2 * np.pi * 2 * f0 * tt) * np.exp(-tt / 0.6)
    s *= np.exp(-tt / 1.6) * (0.5 - 0.5 * np.cos(np.pi * np.minimum(1, tt / 0.25)))
    return s

NOTES = sched["NOTES"]       # [time, thyristor, cycle]
for te, thy, cyc in NOTES:
    pan = -0.4 if thy % 2 == 0 else 0.4          # the upper group (T1 T3 T5) left, the lower group right
    place("melody", te, music_box(MEL[thy]), 0.05, pan=pan, wet=0.3)
    if cyc >= 2 and thy in THIRD_BELOW:
        place("melody", te + 0.004, music_box(THIRD_BELOW[thy]), 0.022, pan=-0.15, wet=0.3)
    if thy in (0, 3):
        place("harmony", te, bass_pluck(BASS[cyc]), 0.03, pan=0.0, wet=0.12)

# pads: one soft chord per cycle, cross-faded with raised cosines; every tone has a whole number of cycles in the loop
pad = np.zeros(n)
for c in range(int(round(DUR / CYCLE))):
    tc = (c + 0.5) * CYCLE
    d = np.abs(((t - tc) + DUR / 2) % DUR - DUR / 2)
    w = np.where(d < CYCLE, 0.5 * (1 + np.cos(np.pi * d / CYCLE)), 0.0)
    for f0 in PADS[c]:
        f = round(f0 * DUR) / DUR
        pad += 0.012 * w * np.sin(2 * np.pi * f * t + 0.7 * c)
stems["harmony"]["dry"][0] += pad * 0.95
stems["harmony"]["dry"][1] += pad * 1.05
stems["harmony"]["send"] += pad * 0.25

def make_ir(seed, sec=1.4):
    r = np.random.default_rng(seed)
    m = int(SR * sec)
    tt = np.arange(m) / SR
    x = r.standard_normal(m) * np.exp(-tt / 0.3)
    X = np.fft.rfft(x)
    fr = np.fft.rfftfreq(m, 1 / SR)
    g = 1 / (1 + (250 / np.maximum(fr, 1)) ** 4) / (1 + (fr / 6500) ** 4)
    x = np.fft.irfft(X * g, m) * (1 - np.exp(-tt / 0.012))
    return x / np.sqrt(np.sum(x * x))

def circ_conv(sig, ir):
    full = np.zeros(n)
    full[: len(ir)] = ir
    return np.fft.irfft(np.fft.rfft(sig) * np.fft.rfft(full), n)

IR1, IR2 = make_ir(1), make_ir(2)
rendered = {}
for k, v in stems.items():
    rendered[k] = np.stack([v["dry"][0] + 0.5 * circ_conv(v["send"], IR1), v["dry"][1] + 0.5 * circ_conv(v["send"], IR2)])
mix = rendered["melody"] + rendered["harmony"]
peak = float(np.max(np.abs(mix)))
assert peak < 0.45, f"the loop must stay quiet: peak {peak:.3f}"
step_seam = float(np.max(np.abs(mix[:, 0] - mix[:, -1])))
step_typ = float(np.median(np.abs(np.diff(mix[0]))))
assert step_seam < 6 * max(step_typ, 1e-4) + 0.01, f"seam step {step_seam} against typical {step_typ}"

def write_wav(path, arr):
    pcm = (np.clip(arr.T, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(pcm.tobytes())

write_wav(root / "assets" / "sfx.wav", mix)
stem_dir = root / "out" / "stems"
stem_dir.mkdir(parents=True, exist_ok=True)
for k, v in rendered.items():
    write_wav(stem_dir / f"{k}.wav", v)
with open(stem_dir / "firing_times.csv", "w") as fh:
    fh.write("pulse,thyristor,time_s,note\n")
    for i, (te, thy, cyc) in enumerate(NOTES):
        fh.write(f"{i},T{thy + 1},{te:.3f},{NAMES[thy]}\n")

# a Standard MIDI file of the hook at 120 bpm (480 ticks per quarter: 1 s = 960 ticks): the melody, the second voice and the bass
def vlq(x):
    out = [x & 0x7F]
    x >>= 7
    while x:
        out.append((x & 0x7F) | 0x80)
        x >>= 7
    return bytes(reversed(out))
def midi_note(f):
    return int(round(69 + 12 * math.log2(f / 440.0)))
ev = []
for te, thy, cyc in NOTES:
    tk = int(round(te * 960))
    ev.append((tk, 0x90, midi_note(MEL[thy]), 84)); ev.append((tk + 380, 0x80, midi_note(MEL[thy]), 0))
    if cyc >= 2 and thy in THIRD_BELOW:
        ev.append((tk, 0x91, midi_note(THIRD_BELOW[thy]), 56)); ev.append((tk + 380, 0x81, midi_note(THIRD_BELOW[thy]), 0))
    if thy in (0, 3):
        ev.append((tk, 0x92, midi_note(BASS[cyc]), 70)); ev.append((tk + 700, 0x82, midi_note(BASS[cyc]), 0))
ev.sort(key=lambda e: (e[0], e[1] & 0xF0 == 0x90))
trk = bytearray()
trk += vlq(0) + b"\xff\x51\x03" + (500000).to_bytes(3, "big")
last = 0
for tk, st, a, b in ev:
    trk += vlq(tk - last) + bytes([st, a, b])
    last = tk
trk += vlq(0) + b"\xff\x2f\x00"
(stem_dir / "hook.mid").write_bytes(b"MThd" + struct.pack(">IHHH", 6, 0, 1, 480) + b"MTrk" + struct.pack(">I", len(trk)) + bytes(trk))

mono = mix.mean(axis=0)
rms = float(np.sqrt(np.mean(mono ** 2)))
print(f"sfx.wav: {len(NOTES)} gate-pulse notes, peak {peak:.3f}, rms {20*np.log10(rms):.1f} dBFS, {DUR:.1f} s, seam step {step_seam:.5f}; stems in out/stems/")
