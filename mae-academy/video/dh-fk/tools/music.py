#!/usr/bin/env python3
"""Composes the background score from the film's own timing and mixes it under the finished sound track.

No generative audio: the notes are written here and played on recorded instruments (a sampled concert grand, a string
section and a harp). The seed is fixed, so the score is reproducible. Voice-over and effects are not touched.
  harmony  C major, chosen because the film's three marimba chimes are C-G-C, D-A-D and C-E-G-C
  form     chords change on a grid that is stretched to land exactly on every scene cut
  piano    answers in the pauses of the narration; under speech it plays at most one quiet note per chord
  levels   under speech / in a pause / opening and ending: see LV (LUFS); slow ramps so that nothing pumps
usage: tools/music.py [soundfont.sf2]     needs mido, pyloudnorm and (apt) fluidsynth, musescore-general-soundfont-lossless
  licences: the grand piano samples are public domain, the ensemble strings CC0, the rest of the sound font MIT
Output: assets/audio/music.wav (score only, mixed level), assets/audio/master_mix_music.wav, qa/music_mix.json"""
import json, os, subprocess, sys, tempfile
import mido, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import butter, sosfiltfilt, fftconvolve, resample_poly
SF2 = sys.argv[1] if len(sys.argv) > 1 else "/usr/share/sounds/sf2/MuseScore_General_Full.sf2"
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SR = 48000; rng = np.random.default_rng(391); db = lambda x: 10 ** (x / 20)
mix, sr = sf.read("assets/audio/master_mix.wav"); assert sr == SR and mix.shape[1] == 2
N = len(mix); DUR = N / SR
words = [(w["t0"], w["t1"]) for w in json.load(open("assets/audio/timeline_sync.json"))["words"]]
gaps = [(0.0, words[0][0])] + [(a[1], b[0]) for a, b in zip(words, words[1:]) if b[0] - a[1] >= .7] + [(words[-1][1], DUR)]
LV = dict(speech=-38.5, pause=-33.0, feature=-28.0)
sos = lambda x, f, k, n=2: sosfiltfilt(butter(n, f, k, fs=SR, output="sos"), x, axis=0)

# ---------------------------------------------------------------- harmony: (bass, four inner voices), voice-led by hand
CH = {"C": (36, [52, 55, 62, 64]), "C/E": (40, [55, 60, 62, 67]), "G/B": (35, [50, 55, 62, 67]), "G": (43, [50, 55, 59, 62]), "Gs": (43, [50, 55, 60, 62]),
      "Am": (45, [52, 55, 60, 64]), "F": (41, [48, 55, 57, 64]), "Dm": (38, [53, 57, 60, 64]), "Em": (40, [55, 59, 62, 66 - 2]), "Cend": (36, [48, 55, 64, 67])}
TONES = {"C": [0, 2, 4, 7], "C/E": [0, 2, 4, 7], "G/B": [2, 7, 11], "G": [2, 7, 9, 11], "Gs": [0, 2, 7], "Am": [0, 4, 7, 9], "F": [0, 4, 7, 9], "Dm": [2, 4, 5, 9], "Em": [2, 4, 7, 11], "Cend": [0, 4, 7]}
# start, chords (two grid units each), harp on/off, string colour 0..1
FORM = [(0.0, ["Am", "F"], 0, .5), (9.1, ["C", "G/B"], 1, .9), (17.25, ["Am", "F", "C"], 0, .45), (29.0, ["F", "C/E"], 0, .4), (37.1, ["Am", "Em", "F", "Gs"], 0, .5), (51.1, ["C", "G/B", "Am"], 0, .5),
        (63.45, ["F", "C/E", "Dm", "Gs", "Am", "F", "C", "G/B", "Am", "Em"], 0, .5), (102.75, ["F", "C", "Dm", "Gs"], 0, .45), (119.3, ["C", "G/B", "Am", "F", "C/E", "Dm", "F", "Gs", "Am"], 1, .5), (155.45, ["F", "G"], 1, .55), (164.5, ["C", "G/B", "Am"], 1, .6),
        (177.4, ["Am", "F", "C", "G/B", "Am", "Em", "F", "C/E", "Dm", "Am", "F", "C", "Gs"], 0, .5), (230.1, ["Am", "Dm", "F", "Em", "Am", "F", "Dm", "Gs", "Am", "Em", "F", "C/E", "Dm", "Am", "F", "Gs"], 0, .6),
        (294.1, ["C", "G/B", "Am", "F", "C/E", "Dm", "Gs"], 1, .5), (320.5, ["F", "G/B"], 0, .6), (326.35, ["Am"], 0, .6), (331.45, ["F"], 0, .6), (335.65, ["C/E"], 0, .65), (340.3, ["F", "C", "Dm", "Gs"], 1, .65),
        (357.6, ["F", "G", "Am"], 1, .75), (369.4, ["Dm", "F", "Gs"], 1, .8), (379.4, ["F", "Gs"], 1, 1.0), (388.4, ["Cend"], 0, 1.0)]
seg = []  # (t0, t1, chord, harp, colour, grid unit)
for k, (t0, chords, harp, col) in enumerate(FORM):
    t1 = FORM[k + 1][0] if k + 1 < len(FORM) else DUR; n = len(chords); units = max(n, round((t1 - t0) / 2.0)); u = (t1 - t0) / units
    share = [units // n + (i >= n - units % n) for i in range(n)]; t = t0
    for c, s in zip(chords, share): seg.append((t, t + s * u, c, harp, col, u)); t += s * u
in_gap = lambda t, a=.04, b=.10: next(((g0, g1) for g0, g1 in gaps if g0 - a <= t <= g1 - b), None)
pick = lambda chord, near, lo=67, hi=84: min([p for p in range(lo, hi + 1) if p % 12 in TONES[chord] and all((p - q) % 12 != 1 for q in CH[chord][1])], key=lambda p: (abs(p - near), p))

piano, harp_n, str_n = [], [], []  # (t, dur, pitch, velocity 0..1)
MOTIF = [67, 72, 74, 76]  # G C D E: stated at the title, answered in the pauses, completed at the end
near = 72; turn = 0; last_t = -9
for i, (a, b, c, h, col, u) in enumerate(seg):
    bass, v = CH[c]
    for p, vel in [(bass, .55)] + list(zip(v, [.5, .46, .5, .44])): str_n.append((a - .12 + rng.uniform(0, .06), b - a + .45, p, vel * (.75 + .25 * col)))
    piano.append((a + rng.uniform(0, .012), b - a + .3, bass + 12, .30)); piano.append((a + .02 + rng.uniform(0, .015), b - a + .2, v[1], .20))
    beat = u / 2; k = 0; t = a
    while t < b - .05:  # eighth-note grid: answers fall inside the pauses only
        g = in_gap(t)
        if g and g[1] - g[0] >= .85 and t - last_t > beat * .45:
            off = [0, 2, 3, 2, 0, -2][turn % 6] if turn else 0
            near = float(np.clip(near + off, 69, 81)); p = pick(c, near)
            if piano and any(abs(t - q[0]) < .02 and q[2] == p for q in piano): p = pick(c, near + 3)
            piano.append((t + rng.normal(0, .008) + .01, 2.4, p, .34 + .06 * rng.random())); near = p; turn += 1; last_t = t
            if g[1] - g[0] < 1.05: last_t = t + beat  # a short pause takes one note, not a run
        t += beat / 2 if g and g[1] - g[0] > 1.25 else beat
        k += 1
        if near > 79: near = 72
    if h:  # harp: slow broken chord, very soft, never in the low register
        ar = [v[1] + 12, v[2] + 12, v[3] + 12, v[2] + 12]
        for j in range(int(round((b - a) / beat))): harp_n.append((a + j * beat + rng.normal(0, .006) + .01, 1.8, ar[j % 4], .30 + .05 * (j % 4 == 0)))
for j, p in enumerate(MOTIF): piano.append((9.1 + .55 + j * .52, 3.0, p, .40))
for j, p in enumerate(MOTIF[:3] + [79, 76]): piano.append((386.0 + j * .5 + (.4 if j > 2 else 0), 3.2, p, .36 + .02 * j))
for j, p in enumerate([48, 55, 64, 72]): piano.append((388.4 + j * .03, 3.0, p, .40))

# ---------------------------------------------------------------- instruments
def clean(notes, tie):
    """One key cannot sound twice: a repeated pitch is tied (strings) or released just before it is struck again."""
    out, open_ = [], {}
    for t, d, p, v in sorted(notes):
        t = max(t, .01); o = open_.get(p)
        if o is not None and o[0] + o[1] > t - .02:
            if tie: o[1] = max(o[1], t + d - o[0]); continue
            o[1] = max(.05, t - .02 - o[0])
        open_[p] = [t, d, p, v]; out.append(open_[p])
    return out
def fluid(notes, prog, cc=(), tie=False):
    notes = clean(notes, tie)
    m = mido.MidiFile(ticks_per_beat=960); tr = mido.MidiTrack(); m.tracks.append(tr); ev = [(0, mido.Message("program_change", program=prog))] + [(0, mido.Message("control_change", control=c, value=v)) for c, v in cc]
    for t, d, p, v in notes: s = max(t, .01); ev += [(s, mido.Message("note_on", note=int(p), velocity=int(np.clip(v * 127, 1, 127)))), (s + d, mido.Message("note_off", note=int(p)))]
    ev.sort(key=lambda e: (e[0], e[1].type == "note_on")); now = 0  # 120 bpm: 1920 ticks per second
    for t, msg in ev: k = int(round(t * 1920)); tr.append(msg.copy(time=k - now)); now = k
    with tempfile.TemporaryDirectory() as d:
        m.save(d + "/a.mid"); subprocess.run(["fluidsynth", "-ni", "-q", "-r", str(SR), "-g", "0.6", "-R", "0", "-C", "0", "-O", "s24", "-F", d + "/a.wav", SF2, d + "/a.mid"], check=True, capture_output=True); x, _ = sf.read(d + "/a.wav")
    x = x[:N]; return np.pad(x, ((0, N - len(x)), (0, 0)))
lufs = lambda x: pyln.Meter(SR).integrated_loudness(x)
P = sos(fluid([(t, d + .3, p, v) for t, d, p, v in piano], 0), 5200, "low", 1); S = sos(sos(fluid(str_n, 49, [(1, 0), (11, 100)], tie=True), 2800, "low", 1), 45, "high"); H = sos(fluid(harp_n, 46), 3000, "low", 1)
colour = np.interp(np.arange(N) / SR, [s[0] for s in seg], [s[4] for s in seg])[:, None]
dry = [P * db(-24 - lufs(P)), S * (.6 + .4 * colour) * db(-25.5 - lufs(S)), H * db(-33 - lufs(H))]
# hall: decorrelated noise tail that darkens as it decays, 22 ms pre-delay
n = int(2.6 * SR); t = np.arange(n)[:, None] / SR; w = rng.standard_normal((n, 2))
ir = sos(w, [180, 1200], "band") * 10 ** (-3 * t / 2.3) + .5 * sos(w, [1200, 4500], "band") * 10 ** (-3 * t / 1.1); ir = np.r_[np.zeros((int(.022 * SR), 2)), ir * np.minimum(1, t / .012)]; ir /= np.sqrt((ir ** 2).sum(0))
send = dry[0] * .9 + dry[1] * .5 + dry[2] * 1.2; wet = np.c_[fftconvolve(send[:, 0], ir[:, 0])[:N], fftconvolve(send[:, 1], ir[:, 1])[:N]]
music = sum(dry) + .42 * wet
low = sos(music, 150, "low"); music = music - low + low.mean(1, keepdims=True)  # mono bass

# ---------------------------------------------------------------- level: measured, then ridden slowly
f = 200; T = np.arange(int(DUR * f) + 2) / f; target = np.full(len(T), LV["speech"]); talk = np.zeros(len(T))
for a, b in words: talk[(T >= a) & (T < b)] = 1
for a, b in gaps:
    if b - a >= .85: target[(T >= a - .05) & (T <= b - .12)] = LV["pause"] if b - a >= 1.1 else (LV["pause"] + LV["speech"]) / 2
target[T < words[0][0]] = LV["feature"]; target[T >= words[-1][1] - .15] = LV["feature"] + 1; target[(T >= 8.5) & (T < 9.5)] = LV["feature"]
smooth = lambda x, s: np.convolve(np.pad(x, int(3 * s * f), "edge"), (lambda k: k / k.sum())(np.exp(-.5 * (np.arange(-int(3 * s * f), int(3 * s * f) + 1) / (s * f)) ** 2)), "valid")
ride = smooth(target, .22); pw = sos(music, [60, 8000], "band", 1); e = (pw ** 2).sum(1); c = np.cumsum(np.r_[0, e]); half = 2 * SR
ix = np.clip((T * SR).astype(int), 0, N - 1); st = 10 * np.log10((c[np.minimum(ix + half, N)] - c[np.maximum(ix - half, 0)]) / (np.minimum(ix + half, N) - np.maximum(ix - half, 0)) + 1e-9) - .7
fix = np.clip(smooth(-np.maximum(st, -45), 1.0), 10, 45)  # evens out the arrangement over 4 s so the targets hold
gain = np.interp(np.arange(N) / SR, T, ride + fix)[:, None]; music = music * db(gain)
sp = np.interp(np.arange(N) / SR, T, smooth(talk, .15))[:, None]; music = music - (1 - db(-5)) * sp * sos(music, [900, 3800], "band", 1)  # room for consonants
fade = np.minimum(1, np.arange(N) / (.5 * SR)) * np.clip((DUR - .03 - np.arange(N) / SR) / 1.0, 0, 1) ** 1.2; music *= fade[:, None]
out = mix + music; g = db(-16 - lufs(out)); tp = lambda x: 20 * np.log10(max(np.abs(resample_poly(x[:, k], 4, 1)).max() for k in (0, 1))); g = min(g, g * db(-1.5 - tp(out * g))); out *= g; music *= g
sf.write("assets/audio/music.wav", music, SR, subtype="PCM_24"); sf.write("assets/audio/master_mix_music.wav", out, SR, subtype="PCM_24")
m = np.zeros(N, bool)
for a, b in words: m[int(a * SR):int(b * SR)] = True
q = np.zeros(N, bool)
for a, b in gaps:
    if b - a >= 1.1: q[int((a + .3) * SR):int((b - .3) * SR)] = True
r = lambda x, k: 10 * np.log10((x[k] ** 2).mean() + 1e-12); mid = lambda x: sos(x, [500, 4000], "band")
rep = dict(notes=dict(piano=len(piano), harp=len(harp_n), strings=len(str_n)), chords=len(seg), pauses_answered=sum(any(a - .05 <= p[0] <= b for p in piano if p[2] >= 67) for a, b in gaps if b - a >= .85), pauses=sum(b - a >= .85 for a, b in gaps),
    lufs=round(lufs(out), 2), true_peak_dbtp=round(tp(out), 2), original_track_gain_db=round(20 * np.log10(g), 2), speech_minus_music_db=round(r(mix * g, m) - r(music, m), 1), speech_minus_music_db_500_4000=round(r(mid(mix * g), m) - r(mid(music), m), 1), music_pause_minus_speech_db=round(r(music, q) - r(music, m), 1), samples=N)
json.dump(rep, open("qa/music_mix.json", "w"), indent=1); print(json.dumps(rep))
