"""V4, part 1: puts the re-recorded Clip #5 into the narration and re-orders it.
  take (DeepFilterNet3, 18 dB) -> micro-timing -> tone match to Clips #4 and #6 -> compression -> loudness
  master_vo_v4.wav = S1 + S2 (to Clip #4) | new Clip #5 | Scene 3 | Clip #6 (zero pose) | Scene 4 ... Close
Every original piece is moved by a whole number of video frames and is otherwise bit-identical to master_vo.wav.
usage: python3 tools/clip5_v4.py take_pre.wav take_denoised.wav vo16_denoised.wav   (all 48 kHz mono)
writes assets/audio/{clip5_v4,master_vo_v4}.wav and qa/clip5_v4.json (cuts, levels, retiming table)"""
import json, os, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.optimize import least_squares
from scipy.signal import resample_poly, sosfilt, sosfiltfilt, sosfreqz, butter, welch
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SR, FPS, HOP = 48000, 60, 800  # HOP = samples per frame
A = "assets/audio/"
db = lambda x: 20 * np.log10(np.maximum(x, 1e-9))
lin = lambda d: 10 ** (d / 20)
rms = lambda x: np.sqrt((x ** 2).mean())
S = lambda t: int(round(t * SR))
LU = lambda x: pyln.Meter(SR).integrated_loudness(x)
tp = lambda x: db(np.abs(resample_poly(x, 4, 1)).max())
old, sr = sf.read(A + "master_vo.wav"); assert sr == SR
man = json.load(open(A + "timeline_v35.json"))
blk = {b["block"]: b for b in man["blocks"]}
t0 = lambda b: blk[b]["speech_t0"]
t1 = lambda b: blk[b]["speech_t1"]

# ---- 1. micro-timing: voiced edges measured on the denoised take (10 ms envelope) ------------------------------------
take, _ = sf.read(sys.argv[2])
SEG = [("z i minus one", 1.040, 2.530), ("lies ... minus one.", 2.945, 4.905), ("x ... axis i.", 5.840, 9.330),
       ("y i minus one", 10.255, 11.512), ("follows ... rule.", 11.950, 13.155), ("ninety ... ends.", 13.905, 16.045)]
GAP = [2.945 - 2.530, 0.30, 0.30, 11.950 - 11.512 - 0.150, 0.60]  # voiced edge to voiced edge; hesitation -150 ms
PAD, F = S(0.030), S(0.012)  # 30 ms natural pre-roll and tail, 12 ms equal-power fades
def zero_x(i):  # nearest rising zero crossing within 3 ms
    w = take[i - 144:i + 144]; z = np.where((w[:-1] <= 0) & (w[1:] > 0))[0]
    return i if len(z) == 0 else i - 144 + int(z[np.abs(z - 144).argmin()])
ramp = np.sin(np.linspace(0, np.pi / 2, F))
pos, at, n = [], S(0.030), 0
for k, (_, a, b) in enumerate(SEG):
    pos.append(at); at += S(b) - S(a) + (S(GAP[k]) if k < len(GAP) else 0)
speech = np.zeros(at + S(0.030)); active = np.zeros(len(speech), bool); cuts = []
for (name, a, b), p in zip(SEG, pos):
    ia, ib = zero_x(S(a) - PAD), zero_x(S(b) + PAD)
    x = take[ia:ib].copy(); x[:F] *= ramp; x[-F:] *= ramp[::-1]
    o = p - (S(a) - ia); lo = max(0, -o); hi = min(len(x), len(speech) - o)
    speech[o + lo:o + hi] += x[lo:hi]; active[p:p + S(b) - S(a)] = True
    cuts.append(dict(part=name, take=[a, b], clip=[round(p / SR, 4), round((p + S(b) - S(a)) / SR, 4)]))

# ---- 2. tone match: parametric EQ fitted to the long-term spectrum of Clips #4 and #6 --------------------------------
def voiced(x):
    e = db(np.sqrt(np.maximum(uniform_filter1d(x ** 2, 960), 0))); return x[e > np.percentile(e, 90) - 22]
ref = np.concatenate([voiced(old[S(t0(b)):S(t1(b))]) for b in ("4:S2b", "6:S2d")])
FC = 1000 * 2 ** (np.arange(-10, 12) / 3)  # third octaves, 100 Hz to 12.7 kHz
def ltas(x):
    f, P = welch(x, SR, nperseg=8192); L = np.array([10 * np.log10(P[(f >= c * 2 ** (-1 / 6)) & (f < c * 2 ** (1 / 6))].mean() + 1e-20) for c in FC])
    return L
def peak(fc, g, q):
    a, w = 10 ** (g / 40), 2 * np.pi * fc / SR; al = np.sin(w) / 2 / q; a0 = 1 + al / a
    return np.array([1 + al * a, -2 * np.cos(w), 1 - al * a, a0, -2 * np.cos(w), 1 - al / a]) / a0
BAND = [(130, .9), (230, 1.0), (420, 1.0), (800, 1.0), (1500, 1.0), (2600, 1.2), (7000, .9), (11000, .9)]
PRES = (4200, 1.5, 1.2)  # presence band given by the brief: +1.5 dB, Q 1.2
sos = lambda g: np.array([peak(c, v, q) for (c, q), v in zip(BAND, g)] + [peak(*PRES)])
D = ltas(ref) - ltas(voiced(speech)); wt = np.where((FC > 110) & (FC < 9000), 1.0, 0.35)
D -= np.average(D, weights=wt); D = np.convolve(np.r_[D[0], D, D[-1]], [.25, .5, .25], "valid")
resp = lambda g: db(np.abs(sosfreqz(sos(g), FC, fs=SR)[1]))
def fit_eq(D):
    return least_squares(lambda p: np.r_[(resp(p[:-1]) + p[-1] - D) * wt, 0.12 * p[:-1]], np.zeros(len(BAND) + 1), bounds=(-6, 6)).x[:-1]

# ---- 3. compression -18 dB, 2.5:1, 10 ms / 80 ms, then loudness -------------------------------------------------------
TARGET = round((LU(old[S(t0("4:S2b")):S(t1("4:S2b"))]) + LU(old[S(t0("7:S3a")):S(t1("7:S3a"))])) / 2, 2)
ms = SR // 1000
def master(G):
    y = sosfilt(np.vstack([butter(2, 80, "hp", fs=SR, output="sos"), sos(G)]), speech); y *= lin(TARGET - LU(y))
    lvl = db(np.sqrt(np.maximum(uniform_filter1d(y ** 2, 5 * ms), 0)))[::ms]
    want = np.minimum(0, (-18 - lvl) * (1 - 1 / 2.5)); g = np.zeros_like(want); s = 0.0
    for i, v in enumerate(want): s += (v - s) * (1 - np.exp(-1 / (10 if v < s else 80))); g[i] = s
    y *= lin(np.interp(np.arange(len(y)) / ms, np.arange(len(g)), g))
    for _ in range(4):
        y *= lin(TARGET - LU(y)); gr = np.minimum(1, lin(-1.9) / maximum_filter1d(np.maximum(np.abs(y), 1e-9), 4 * ms + 1))
        y *= np.minimum(uniform_filter1d(gr, 2 * ms), 1)
    return y, g
for _ in range(3):  # the fit sees the spectrum after the compressor
    G = fit_eq(D); y, g = master(G); R = ltas(ref) - ltas(voiced(y)); D = D + 0.8 * (R - np.average(R, weights=wt))
# ---- 4. room tone from the neighbouring original pauses, -62 dBFS, under the whole clip: never digital zero ------------
src = [old[S(a):S(b)] for a, b in ((36.93, 37.50), (50.92, 51.40), (62.95, 63.95))]
rng = np.random.default_rng(5)
def tone(n):
    out, L, X = np.zeros(n + SR), S(0.30), S(0.10); w = np.ones(L); w[:X] = np.sin(np.linspace(0, np.pi / 2, X)); w[-X:] = w[:X][::-1]
    for o in range(0, n + SR - L, L - X):
        q = src[rng.integers(3)]; k = rng.integers(0, len(q) - L); out[o:o + L] += q[k:k + L] * w
    out = out[X:X + n]; return out * lin(-62) / rms(out)
TAIL = S(0.20); clip = np.r_[y, np.zeros(TAIL)] + tone(len(y) + TAIL)
sf.write(A + "clip5_v4.wav", clip, SR, subtype="PCM_24")

# ---- 5. re-order: shifts are whole frames ------------------------------------------------------------------------------
fr = lambda t: int(round(t * FPS))
c5a = S(t0("5:S2c")) - S(0.030)               # clip start in the master: speech begins where the old Clip #5 began
c5_t1 = (c5a + S(cuts[-1]["clip"][1])) / SR    # last voiced sample of "ends"
d3 = fr(c5_t1 + 1.20 - t0("7:S3a"))           # 1.2 s between scenes, as everywhere in the film
d6 = fr(t1("10:S3d") + d3 / FPS + 1.20 - t0("6:S2d"))
d4 = fr(t1("6:S2d") + d6 / FPS + 1.20 - t0("11:S4a"))
P = [  # source, first sample, last sample, shift in frames
    ("S1 to Clip #4", 0, c5a, 0), ("Scene 3", S(62.95), S(119.26), d3), ("Clip #6 (zero pose)", S(119.26) + (d3 - d6) * HOP, S(63.425), d6),
    ("Scene 4 to Close", S(63.425) + (d6 - d4) * HOP, len(old), d4)]
N = len(old) + d4 * HOP; out = np.zeros(N); H = S(0.0075)
def lay(x, start, first=False, last=False):  # 15 ms equal-power crossfade centred on each join
    w = np.ones(len(x)); r = np.linspace(0, np.pi / 2, 2 * H)
    if not first: w[:2 * H] = np.sin(r)
    if not last: w[-2 * H:] = np.cos(r)
    out[start:start + len(x)] += x * w
for k, (nm, a, b, d) in enumerate(P):
    lay(old[max(0, a - H):b + H], max(0, a - H) + d * HOP, k == 0, k == 3)
c5b = P[1][1] + d3 * HOP; assert len(clip) >= c5b - c5a + H, (len(clip), c5b - c5a)
pre = old[c5a - H:c5a] * 0  # the clip starts inside its own room tone
lay(np.r_[tone(H), clip[:c5b - c5a + H]], c5a - H)

# ---- 6. bonus: the "-ks" of "five links", cut out by mistake in V2, comes back from the raw take of Clip #16 ----------
raw16, _ = sf.read(sys.argv[3]); off = 176.46  # raw time + off = V3.5 master time
v = slice(S(3.30), S(3.45)); gain = rms(old[S(3.30 + off):S(3.45 + off)]) / rms(raw16[v])
a, b = S(3.505), S(3.745); ks = raw16[a:b] * gain; n = S(0.012); ks = sosfiltfilt(butter(2, 300, "hp", fs=SR, output="sos"), ks)
ks[:n] *= np.sin(np.linspace(0, np.pi / 2, n)); ks[-n:] *= np.cos(np.linspace(0, np.pi / 2, n))
i = S(3.505 + off) + d4 * HOP; out[i:i + len(ks)] += ks
patch = [i, i + len(ks)]
sf.write(A + "master_vo_v4.wav", out, SR, subtype="PCM_24")

# ---- report ------------------------------------------------------------------------------------------------------------
chk = lambda b, d: LU(out[S(t0(b)) + d * HOP:S(t1(b)) + d * HOP])
L5 = LU(out[c5a:S(c5_t1)]); L4, L3 = chk("4:S2b", 0), chk("7:S3a", d3)
D1 = ltas(ref) - ltas(voiced(y)); D1 -= np.average(D1, weights=wt); D0 = ltas(ref) - ltas(voiced(speech)); D0 -= np.average(D0, weights=wt)
same = lambda a, b, d: bool(np.array_equal(np.round(old[a:b] * 2 ** 23), np.round(out[a + d * HOP:b + d * HOP] * 2 ** 23)))
i4 = S(63.6) + 0; s4a = S(119.45)
gate = np.ones(N, bool); gate[patch[0]:patch[1]] = False
k = np.arange(s4a, len(old)); u = gate[k + d4 * HOP]
rep = dict(cuts=cuts, gaps_s=[round(x, 3) for x in GAP], eq=[dict(fc=c, q=q, db=round(float(v), 2)) for (c, q), v in zip(BAND, G)] + [dict(fc=PRES[0], q=PRES[2], db=PRES[1])],
    ltas_error_db=dict(before_rms=round(float(np.sqrt(np.average(D0 ** 2, weights=wt))), 2), after_rms=round(float(np.sqrt(np.average(D1 ** 2, weights=wt))), 2)),
    loudness=dict(clip4=round(L4, 2), clip5=round(L5, 2), scene3=round(L3, 2), master=round(LU(out), 2), true_peak=round(float(tp(out)), 2)), max_gain_reduction_db=round(float(-g.min()), 1),
    room_tone_dbfs=round(float(db(rms(clip[S(cuts[1]["clip"][1] + .05):S(cuts[2]["clip"][0] - .05)]))), 1), digital_zero_run=int(max(np.diff(np.flatnonzero(np.r_[1, out, 1]))) - 1),
    shift_frames=dict(scene3=d3, zero_pose=d6, scene4_on=d4), clip5=[c5a / SR, c5_t1], links_patch=[round(p / SR, 3) for p in patch],
    bit_identical=dict(before_clip5=same(0, c5a - H, 0), scene3=same(P[1][1] + H, P[1][2] - H, d3), zero_pose=same(P[2][1] + H, P[2][2] - H, d6),
        scene4_to_close=bool(np.array_equal(np.round(old[k][u] * 2 ** 23), np.round(out[k + d4 * HOP][u] * 2 ** 23)))), samples=N, frames=N / HOP)
json.dump(rep, open("qa/clip5_v4.json", "w"), indent=1); print(json.dumps(rep))
