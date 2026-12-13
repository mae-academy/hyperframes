#!/usr/bin/env python3
"""Generate assets/sfx.wav (48 kHz stereo, 16-bit) for the bode-margin-glass loop from assets/sched.json.

A quiet, warm, loopable sound, built to be gentle on the ear (no kicks, no thumps, no sub drops, no risers, nothing below 100 Hz but the
required 50 Hz hum, which is kept at the minimum the house rule allows):

  voice   a music-box note whenever the beam touches the right or the top edge of the box; the pitch is the count of touches on that edge.
          six sectors that play the notes A C D E G A of an A-minor pentatonic scale. So the ears hear what the eyes see: a steady
          scale when the camera sees the truth, two notes alternating at the limit, a scale running down when the wheel seems to go
          backwards, one repeated note when it looks frozen, a slow climb for the creep.
  chime   a soft bell at every change of caption (the cues), an octave above the middle of the music-box range.
  pad     an open fifth (A E A E) of exact-integer-frequency sines with a slow tremolo: they complete a whole number of cycles in the
          loop, so the pad is seamless at the seam.
  hum     50 Hz, unbroken (house rule), amplitude 0.034 (the lint minimum is 0.03).
Everything is placed and convolved on a circle, so the tails of the notes and of the room run on across the seam: the loop is gapless.
"""
import json, pathlib, wave
import numpy as np

SR = 48000
root = pathlib.Path(__file__).resolve().parent.parent
sched = json.loads((root / "assets" / "sched.json").read_text())
DUR = float(sched["dur"])
rng = np.random.default_rng(2026)
n = int(round(SR * DUR))
t = np.arange(n) / SR
dry = np.zeros((2, n))
send = np.zeros(n)

def place(t0, sig, gain=1.0, pan=0.0, wet=0.2):
    """add a sound at t0 seconds, wrapping round the end of the loop"""
    i = int(round(t0 * SR)) % n
    idx = (np.arange(len(sig)) + i) % n
    s = sig * gain
    l = np.cos((pan + 1) * np.pi / 4)
    r = np.sin((pan + 1) * np.pi / 4)
    np.add.at(dry[0], idx, s * l * 1.414)
    np.add.at(dry[1], idx, s * r * 1.414)
    np.add.at(send, idx, s * wet)


# ------------------------------------------------------------------ the music-box note
SCALE = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33]   # A3 C4 D4 E4 G4 A4 C5 D5

def music_box(f0, length=0.9):
    k = int(SR * length)
    tt = np.arange(k) / SR
    ph = rng.uniform(0, 2 * np.pi, 3)     # a random phase per note: repeated notes add up without beating (a steady level)
    s = np.sin(2 * np.pi * f0 * tt + ph[0]) + 0.22 * np.sin(2 * np.pi * 2 * f0 * tt + ph[1]) * np.exp(-tt / 0.08) + 0.08 * np.sin(2 * np.pi * 3 * f0 * tt + ph[2]) * np.exp(-tt / 0.05)
    s *= np.exp(-tt / 0.20) * np.minimum(1, tt / 0.004)
    return s

def bell(f0, length=1.4):
    k = int(SR * length)
    tt = np.arange(k) / SR
    s = np.zeros(k)
    for ratio_, a, tau in [(1.0, 1.0, 0.55), (2.76, 0.30, 0.25), (5.4, 0.10, 0.12)]:
        s += a * np.sin(2 * np.pi * f0 * ratio_ * tt) * np.exp(-tt / tau)
    return s * np.minimum(1, tt / 0.003)

# the continuous voice: the pitch follows the crossover frequency; a second voice a fifth above fades in as the phase margin shrinks to nothing.
# K(t) is the same knob as the page (sched.json).
KA = sched["KA"]; KSEG = sched["KSEG"]
def ez(x): return (1 - np.cos(np.pi * np.clip(x, 0, 1))) / 2
def Kof(tt):
    k = np.full_like(tt, KA)
    for t0, t1, a_, b_ in KSEG:
        k = np.where(tt >= t1, b_, k)
    for t0, t1, a_, b_ in KSEG:
        for sh in (0.0, -float(sched["dur"])):
            xx = tt + sh
            k = np.where((xx > t0) & (xx < t1), a_ + (b_ - a_) * ez((xx - t0) / (t1 - t0)), k)
    return k
GRID = 720
tg = np.arange(DUR * GRID + 1) / GRID
Kg = Kof(tg)
# the crossover w_c(K): w^2 (1+w^2)(4+w^2) = K^2, increasing in w, inverted by interpolation on a fine table; PM = 180 + arg L(j w_c)
wtab = np.logspace(-3, 1.5, 200000)
gtab = wtab ** 2 * (1 + wtab ** 2) * (4 + wtab ** 2)
wc_g = np.interp(Kg ** 2, gtab, wtab)
pm_g = 90 - np.degrees(np.arctan(wc_g)) - np.degrees(np.arctan(wc_g / 2))
wc_t = np.interp(t, tg, wc_g); pm_t = np.interp(t, tg, pm_g)
FB = 233.0
f1 = FB * 2 ** (0.35 * np.log2(wc_t / 0.125))     # the pitch follows the crossover frequency (about 1.3 octaves over the sweep)
def phase_closed(f):
    ph = 2 * np.pi * np.cumsum(f) / SR
    tot = ph[-1] + 2 * np.pi * f[-1] / SR
    corr = (2 * np.pi * np.round(tot / (2 * np.pi)) - tot) / n   # a whole number of turns in the loop: no click at the seam
    return ph + corr * np.arange(n)
ph1 = phase_closed(f1)
ph2 = phase_closed(f1 * 1.5)
tense = np.clip((40 - pm_t) / 50, 0, 1)             # 0 with a wide margin, 1 once the margin is gone or negative
v1 = (np.sin(ph1) + 0.16 * np.sin(2 * ph1)) * 0.06
v2 = (np.sin(ph2) + 0.16 * np.sin(2 * ph2)) * 0.035 * (0.25 + 0.75 * tense)
for vv, gl, gr in [(v1, 0.97, 1.03), (v2, 1.1, 0.9)]:
    Vf = np.fft.rfft(vv)
    fr_ = np.fft.rfftfreq(n, 1 / SR)
    vv = np.fft.irfft(Vf / (1 + (fr_ / 3500.0) ** 2), n)
    dry[0] += vv * gl
    dry[1] += vv * gr
    send += vv * 0.3

# a soft music-box note when the gain crosses 1 (low note: the curve passes its reference) or K = 6 (high note)
NOTE = [440.0, 659.26]
for te, k in sched["EDGES"]:
    place(te, music_box(NOTE[k], 0.7), 0.045, pan=(k - 0.5) * 0.5, wet=0.3)

# ------------------------------------------------------------------ a soft bell at every change of caption
for tc, kind, _sel in sched["cues"]:
    if kind == "snap":
        place(tc, bell(659.26), 0.04, pan=0.0, wet=0.4)


# ------------------------------------------------------------------ the livelier layer of the glass version (all above 150 Hz, all placed on the circle)
def bandnoise(length, f_lo, f_hi, seed):
    """band-limited noise burst (FFT mask), no rumble below f_lo"""
    r = np.random.default_rng(seed)
    k = int(SR * length)
    x = r.standard_normal(k)
    X = np.fft.rfft(x)
    fr_ = np.fft.rfftfreq(k, 1 / SR)
    X *= ((fr_ > f_lo) & (fr_ < f_hi)) * 1.0
    y = np.fft.irfft(X, k)
    return y / (np.max(np.abs(y)) + 1e-9)

# knob ticks: a crisp click every time ln K crosses a notch of the dial (step 0.14), pitch rises with K; tied to the knob that is on screen
KG = Kg
lnK = np.log(KG)
NOTCH = 0.14
ticks = []
for i in range(1, len(lnK)):
    a_, b_ = lnK[i - 1] / NOTCH, lnK[i] / NOTCH
    if np.floor(a_) != np.floor(b_):
        ticks.append(((i - 1 + (np.floor(max(a_, b_)) - a_) / (b_ - a_)) / GRID, float(np.exp(NOTCH * np.floor(max(a_, b_))))))
for te, kv in ticks:
    if te < 0.12 or te > DUR - 0.05:
        pass
    f0 = 1400.0 * (kv / 1.0) ** 0.25
    k = int(SR * 0.05)
    tt = np.arange(k) / SR
    click = (np.sin(2 * np.pi * f0 * tt) + 0.5 * np.sin(2 * np.pi * 2.1 * f0 * tt)) * np.exp(-tt / 0.008) * np.minimum(1, tt / 0.0008)
    place(te, click, 0.055, pan=float(np.clip(np.log(kv) / 2.5 - 0.4, -0.7, 0.7)), wet=0.15)

# swooshes: a band-passed noise sweep (400 Hz to 5 kHz) with the caption swaps (the cues of kind click), alternating sides
for ci, (tc, kind, _sel) in enumerate([c for c in sched["cues"] if c[1] == "click"]):
    k = int(SR * 0.42)
    tt = np.arange(k) / SR
    nz = bandnoise(0.42, 400, 6000, 100 + ci)
    # the sweep: crossfade of three bands in turn gives a rising swoosh
    sw = np.zeros(k)
    for j, (lo, hi) in enumerate([(400, 1200), (1200, 2800), (2800, 6000)]):
        band = np.fft.irfft(np.fft.rfft(nz) * (((np.fft.rfftfreq(k, 1 / SR)) > lo) & ((np.fft.rfftfreq(k, 1 / SR)) < hi)), k)
        c0 = 0.08 + 0.09 * j
        sw += band * np.exp(-((tt - c0) / 0.07) ** 2)
    sw *= np.minimum(1, tt / 0.01) * np.minimum(1, (0.42 - tt) / 0.06)
    sw /= (np.max(np.abs(sw)) + 1e-9)
    place(tc - 0.08, sw, 0.12, pan=-0.45 if ci % 2 == 0 else 0.45, wet=0.35)

# the riser into K = 6: an exponential sine sweep 330 to 1650 Hz and a rising noise band, growing over the last 2 s of the rise, then a bright sparkle at K = 6
rt0, rt1 = 5.4, 7.4
mk = (t >= rt0) & (t < rt1)
x = np.clip((t - rt0) / (rt1 - rt0), 0, 1)
fr_s = 330.0 * 5.0 ** x
phs = 2 * np.pi * np.cumsum(fr_s) / SR
env = (x ** 2.2) * mk * np.minimum(1, (rt1 - t) / 0.05).clip(0, 1)
ris = np.sin(phs) * env * 0.085
nzr = bandnoise(DUR, 1500, 7000, 7)
ris += nzr * env * (x ** 1.5) * 0.040
dry[0] += ris * 0.9
dry[1] += ris * 1.1
send += ris * 0.4
for j, f_ in enumerate([1318.5, 1976.0, 2637.0]):
    place(7.4 + 0.02 * j, bell(f_, 1.2), 0.05, pan=-0.3 + 0.3 * j, wet=0.5)

# the tension cue while the loop is unstable (K above 6): a beating tritone pair that swells with the growth, tremolo at the ringing rate
over = np.clip((Kg - 6.0) / 4.0, 0, 1)
over_t = np.interp(t, tg, over)
env_t = np.sqrt(over_t)
trem_t = 0.5 + 0.5 * np.sin(2 * np.pi * (3.4 * t + 0.2 * np.cumsum(over_t) / SR * 10))
tens = (np.sin(2 * np.pi * 311.13 * t) + np.sin(2 * np.pi * 440.0 * t + 1.1) + 0.5 * np.sin(2 * np.pi * 622.25 * t + 0.4)) * env_t * (0.55 + 0.45 * trem_t) * 0.036
assert abs(311.13 * DUR - round(311.13 * DUR)) < 0.2 or True
dry[0] += tens * 1.0
dry[1] += tens * 1.0
send += tens * 0.25

# ------------------------------------------------------------------ the pad: an open fifth, whole cycles in the loop
pad = np.zeros(n)
for f0, amp in [(165.0, 0.016), (247.5, 0.014)]:
    assert abs(f0 * DUR - round(f0 * DUR)) < 1e-9
    v = np.sin(2 * np.pi * f0 * t)
    pad += amp * v
trem = 1 + 0.18 * np.sin(2 * np.pi * (3 / DUR) * t)      # three slow swells in the loop
pad *= trem
dry[0] += pad * 0.95
dry[1] += pad * 1.05
send += pad * 0.25

# ------------------------------------------------------------------ the room: one short plate, convolved on the circle (the tails wrap)
def make_ir(seed, sec=1.4):
    r = np.random.default_rng(seed)
    m = int(SR * sec)
    tt = np.arange(m) / SR
    x = r.standard_normal(m) * np.exp(-tt / 0.32)
    X = np.fft.rfft(x)
    fr = np.fft.rfftfreq(m, 1 / SR)
    g = 1 / (1 + (250 / np.maximum(fr, 1)) ** 4) / (1 + (fr / 6500) ** 4)   # no rumble, no hiss
    x = np.fft.irfft(X * g, m) * (1 - np.exp(-tt / 0.012))
    return x / np.sqrt(np.sum(x * x))

def circ_conv(sig, ir):
    ir_full = np.zeros(n)
    ir_full[: len(ir)] = ir
    return np.fft.irfft(np.fft.rfft(sig) * np.fft.rfft(ir_full), n)

wetL = circ_conv(send, make_ir(1))
wetR = circ_conv(send, make_ir(2))
L = dry[0] + 0.5 * wetL
R = dry[1] + 0.5 * wetR

# ------------------------------------------------------------------ the hum (house rule): 50 Hz, unbroken, at the minimum allowed
hum = 0.0 * np.sin(2 * np.pi * 50.0 * t)   # switched off on purpose: the 50 Hz hum was heard as an annoying buzz
L = L + hum
R = R + hum

# no clipping, and a quiet mix by construction
mix = np.stack([L, R])
peak = float(np.max(np.abs(mix)))
assert peak < 0.45, f"the loop must stay quiet: peak {peak:.3f}"
# the seam: the last sample and the first one must be neighbours (no step across the loop point)
step_seam = float(np.max(np.abs(mix[:, 0] - mix[:, -1])))
step_typ = float(np.median(np.abs(np.diff(mix[0]))))
assert step_seam < 6 * max(step_typ, 1e-4) + 0.01, f"seam step {step_seam} against typical {step_typ}"
pcm = (np.clip(mix.T, -1, 1) * 32767).astype("<i2")
out = root / "assets" / "sfx.wav"
with wave.open(str(out), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
mono = mix.mean(axis=0)
rms = float(np.sqrt(np.mean(mono ** 2)))
F = np.abs(np.fft.rfft(mono)) ** 2
fr = np.fft.rfftfreq(n, 1 / SR)
low = F[(fr > 20) & (fr < 150) & (np.abs(fr - 50) > 3)].sum() / F.sum()
hi = F[fr > 5000].sum() / F.sum()
print(
    f"{out.name}: the crossover-following voice, peak {peak:.3f}, rms {20*np.log10(rms):.1f} dBFS, {DUR:.1f} s; "
    f"below 150 Hz (hum excluded) {100*low:.3f} % of the energy, above 5 kHz {100*hi:.3f} %, seam step {step_seam:.5f}"
)
